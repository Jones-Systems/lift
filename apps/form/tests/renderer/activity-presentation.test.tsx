import React from 'react';
import { afterEach, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo, AppState } from 'react-native';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import type { ActivityRuntimeContext } from '../../src/FormRuntime';
import type { SpeechPort } from '../../src/features/contract';
import { FormSpeechAdapter } from '../../src/native/speech';
import type { FormSpeechNative, SpeechAvailability, SpeechDraft, SpeechPermission } from '../../src/native/speech.types';
import type { Account } from '../../src/api/domain';
import { FormResources } from '../../src/api/resources';
import type { ActivityCalendar, ActivityEntry, ActivityWrite, ExerciseSnapshot } from '../../src/activity/contracts';
import { localDateAt } from '../../src/activity/drafts/dates';
import { createActivitySession } from '../../src/integration/activitySession';
import { createActivityRenderer } from '../../src/activity/presentation';
import { ActivityHomeEntry } from '../../src/activity/presentation';
import { ApiError } from '../../src/api/transport';
import type { HomeSlotContext } from '../../src/features/contract';
import App from '../../App';
import { activityPresentation } from '../../src/activity/presentation/presentation';
import { GroupActivitySummary } from '../../src/community/sharing/GroupActivitySummary';

test('group Activity counts contributors per total and keeps missing and behind members visible', async () => {
  const ready = ['Ash', 'Birch', 'Cedar', 'Elm'].map((alias, i) => ({ memberId: alias, alias, days: [
    { localDate: '2026-10-02', workout: 'recorded' as const, ...(i === 0 ? { exerciseCount: 3 } : {}) },
    { localDate: '2026-10-03', workout: 'not_recorded' as const },
  ] }));
  const member = { memberId: 'Oak', alias: 'Oak' };
  const mounted = await render(<GroupActivitySummary summary={{ status: 'ready', error: null, data: {
    summaryStatus: 'available', members: [...ready, { ...member, activityStatus: 'not_set_up', days: [] }],
  } }} />);
  expect(screen.getByText('Activity not set up')).toBeTruthy();
  expect(screen.getByText('4 workout days · 4 of 5 members')).toBeTruthy();
  expect(screen.getByText('3 exercises · 1 of 5 members')).toBeTruthy();
  await mounted.rerender(<GroupActivitySummary summary={{ status: 'ready', error: null, data: {
    summaryStatus: 'available', members: [...ready, { ...member, activityStatus: 'behind', projectionThroughDate: '2026-10-02',
      days: [{ localDate: '2026-10-02', workout: 'recorded', exerciseCount: 10 }, { localDate: '2026-10-03', workout: 'unknown' }] }],
  } }} />);
  expect(screen.getByText('Not up to date yet')).toBeTruthy();
  expect(screen.getByText('Through 2026-10-02')).toBeTruthy();
  expect(screen.getByText('4 workout days · 4 of 5 members')).toBeTruthy();
  expect(screen.getByText('3 exercises · 1 of 5 members')).toBeTruthy();
  await mounted.rerender(<GroupActivitySummary summary={{ status: 'ready', error: null, data: {
    summaryStatus: 'available', members: [{ ...member, days: [{ localDate: '2026-10-03', workout: 'unknown' }] }],
  } }} />);
  expect(screen.getByText('No totals to show yet.')).toBeTruthy();
  expect(screen.queryByText('Activity not set up')).toBeNull();
  await mounted.rerender(<GroupActivitySummary summary={{ status: 'ready', error: null, data: {
    summaryStatus: 'available', members: [{ ...member, days: [{ localDate: '2026-10-03', workout: 'not_recorded' }] },
      { memberId: 'Ash', alias: 'Ash', days: [] }],
  } }} />);
  expect(screen.getByText('0 workout days · 1 of 2 members')).toBeTruthy();
  await mounted.rerender(<GroupActivitySummary summary={{ status: 'ready', error: null, data: { summaryStatus: 'unavailable', members: [] } }} />);
  expect(screen.getByText('Group activity is unavailable.')).toBeTruthy();
  expect(screen.queryByText('Oak')).toBeNull();
});

// Only the App switch tests render these; the screen tests never do.
const mockRuntime = jest.fn((_props: object) => null), mockHome = jest.fn((_props: object) => null);
jest.mock('../../src/FormRuntime', () => ({ FormRuntime: (props: object) => mockRuntime(props) }));
jest.mock('react-native-gesture-handler', () => ({ GestureHandlerRootView: 'GestureHandlerRootView' }));
jest.mock('../../src/fonts', () => ({ useFormFonts: () => true }));
jest.mock('../../src/features/training', () => ({ TrainingSlot: (props: object) => mockHome(props) }));

const exercise: ExerciseSnapshot = { ref: { source: 'global', id: 'press' }, name: 'Press', description: 'Synthetic exercise', movement: null,
  measurementType: 'repetitions', kind: 'resistance', loadApplicability: 'applicable', loadLabel: 'Weight',
  guidance: 'globalReference', cueStatus: 'globalReference', safetyAssessment: 'notEstablished' };
const calendar: ActivityCalendar = { timeZone: 'America/New_York', activationDate: '2026-11-01', revision: 1,
  calendarPolicy: 'activity-calendar-intl-v1', createdAt: '2026-11-01T05:30:00Z' };
const pendingCleanup: (() => Promise<void>)[] = [];
function deferred<T>() {
  let resolve!: (value: T) => void, reject!: (error: unknown) => void;
  const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no; }); return { promise, resolve, reject };
}
function deferredSpeech(text = 'press unknown load') {
  const starting = deferred<string>();
  const observers = new Set<(draft: SpeechDraft | null) => void>();
  const retained: ((draft: SpeechDraft | null) => void)[] = [];
  const calls = { starts: [] as string[], stops: 0, cancels: 0,
    accepts: [] as { sessionId: string; text: string; reviewed: true }[] };
  const draft = (state: SpeechDraft['state'], value = text): SpeechDraft => ({ sessionId: 'renderer-speech-one',
    locale: 'en-US', state, text: value, isFinal: state === 'review', error: null });
  const emit = (value: SpeechDraft) => { for (const observer of [...observers]) observer(value); };
  const port: SpeechPort = {
    availability: async locale => ({ available: true, reason: 'available', locale, onDeviceSupported: true,
      permissions: { speech: 'granted', microphone: 'granted' } }),
    requestPermissions: async () => ({ speech: 'granted', microphone: 'granted' }),
    subscribe: observer => { observers.add(observer); retained.push(observer); return { remove: () => { observers.delete(observer); } }; },
    start: locale => { calls.starts.push(locale); emit(draft('starting', '')); return starting.promise; },
    stop: async () => { calls.stops += 1; emit(draft('review')); },
    acceptReview: review => { calls.accepts.push(review); return { ...review, source: 'apple_on_device', locale: 'en-US' }; },
    cancel: async () => { calls.cancels += 1; },
    dispose: async () => { observers.clear(); },
  };
  return { port, starting, calls,
    lateFinal: () => { for (const observer of retained) observer(draft('review', 'old private speech')); } };
}
// React Native Pressable hosts expose Pressability handlers (onClick, onResponder*), not onPress, and
// those handlers read the latest config when called. Snapshot the config's onPress at capture time so a
// retained handler is the exact callback rendered then, which the owner fences must reject later.
type PressProps = { onPress?: unknown; onStartShouldSetResponder?: { testOnly_pressabilityConfig?: () => { onPress?: unknown } } };
function pressHandler(element: { props: object }, label: string): () => void {
  const props = element.props as PressProps;
  const onPress = props.onPress ?? props.onStartShouldSetResponder?.testOnly_pressabilityConfig?.().onPress;
  if (typeof onPress !== 'function') throw new Error(`Missing actual control handler: ${label}`);
  return onPress as () => void;
}
function control(label: string): () => void {
  return pressHandler(screen.getByRole('button', { name: label }), label);
}
function account(): Account {
  return { accountId: 'synthetic-activity', appAccountToken: 'synthetic-token',
    onboarding: { revision: 1, step: 'review', answers: {}, preferences: {}, status: 'completed', completedAt: null },
    profile: { revision: 1, name: 'Synthetic', age: null, heightCm: null, weightKg: null,
      trainingBackground: 'returning', injuryHistory: '', goals: ['strength'] },
    preferences: { revision: 1, appMode: 'basic', mascot: 'none', animationStyle: 'short', loadUnit: 'kg', heightUnit: 'cm',
      coachVoice: 'direct', communication: 'detailed', trainingDaysPerWeek: 3, sessionMinutes: 30,
      equipment: ['dumbbell'], remindersEnabled: false } };
}
type Call = { path: string; method: string; body?: unknown; key?: string };
function fixture(options: { calendar?: ActivityCalendar | null; calendarFailure?: boolean; pending?: ReturnType<typeof deferred<ActivityEntry>>;
  failedDetail?: boolean; mismatch?: 'POST' | 'PATCH'; speech?: SpeechPort; sessionGeneration?: string; loadUnit?: 'kg' | 'lb';
  read?: (url: string) => unknown } = {}) {
  const calls: Call[] = [];
  let saved: ActivityEntry | null = null, current = true, keys = 0, mismatches = 0;
  const stored = new Map<string, ActivityEntry>();
  const receipts = new Map<string, ActivityEntry>();
  const serverEntry = (write: ActivityWrite, revision = 1, id = 'entry-one'): ActivityEntry => ({ ...write, id, revision, status: 'recorded',
    items: write.items.map(item => ({ ...item, snapshot: exercise })), createdAt: '2026-11-13T10:00:00Z', updatedAt: '2026-11-13T10:00:00Z' });
  const activity = createActivitySession({ sessionGeneration: options.sessionGeneration ?? 'renderer-activity-one', isCurrentSession: () => current,
    api: { async request<T>(url: string, method = 'GET', body?: unknown, key?: string): Promise<T> {
      const path = url.split('?')[0]; calls.push({ path, method, body, key });
      let value: unknown;
      const replaced = method === 'GET' ? options.read?.(url) : undefined;
      if (replaced !== undefined) return replaced as T;
      if (method === 'GET') {
        if (path.endsWith('/calendar')) {
          if (options.calendarFailure) throw { status: 503, code: 'unavailable' };
          value = options.calendar === undefined ? calendar : options.calendar;
        } else if (path.endsWith('/catalog')) value = { items: [exercise], selectionUses: ['manual', 'nativeSpeech'] };
        else if (path.endsWith('/entries')) value = { items: [...stored.values()], nextCursor: null };
        else if (path.endsWith('/adherence')) value = { policyVersion: 'activity-adherence-v1', asOf: '2026-11-13T10:00:00Z', timeZone: calendar.timeZone,
          coverageStart: null, throughDate: '2026-11-12', currentPlanDays: 0, longestPlanDays: 0, satisfiedDaysInCurrentStreak: 0,
          protectedDaysInCurrentStreak: 0, monthlyAllowance: { month: '2026-11', protectedDate: null, remaining: 1 }, days: [],
          sourceGeneration: { activity: 1, projectionRevision: 1, legacyAvailable: false, legacy: [] } };
        else if (path.startsWith('/v1/activity/entries/')) {
          if (options.failedDetail) throw { status: 503, code: 'unavailable' };
          value = stored.get(path.split('/').at(-1)!);
        } else throw new Error(`Unexpected read ${url}`);
      } else if (path.endsWith('/calendar')) value = calendar;
      else if (path.endsWith('/void')) {
        const id = path.split('/').at(-2)!, prior = stored.get(id);
        if (!prior) throw new Error('No synthetic saved entry');
        value = saved = { ...prior, status: 'voided', revision: prior.revision + 1 }; stored.set(id, saved);
      } else {
        const { expectedRevision: _expected, ...write } = body as ActivityWrite & { expectedRevision?: number };
        const id = method === 'PATCH' ? path.split('/').at(-1)! : 'entry-one';
        saved = (key && receipts.get(key)) || serverEntry(write, method === 'PATCH' ? (stored.get(id)?.revision ?? 0) + 1 : 1, id);
        if (key) receipts.set(key, saved);
        value = options.pending ? await options.pending.promise
          : options.mismatch === method && mismatches++ === 0 ? { ...saved, draftId: 'unrelated-draft' } : saved;
        stored.set(id, saved);
      }
      return value as T;
    } } }, () => `renderer-secure-key-${String(++keys).padStart(12, '0')}`, options.speech);
  const close = jest.fn(), base = account();
  const context: ActivityRuntimeContext = { activity, sessionGeneration: activity.sessionGeneration, isCurrentSession: () => current,
    account: { ...base, preferences: { ...base.preferences, loadUnit: options.loadUnit ?? base.preferences.loadUnit } }, appMode: 'basic', resources: new FormResources(), close };
  pendingCleanup.push(() => activity.dispose());
  return { context, calls, close, seed: (entry: ActivityEntry) => stored.set(entry.id, entry), keyCount: () => keys, expire: () => { current = false; }, receipt: () => saved!,
    writes: () => calls.filter(call => call.method !== 'GET') };
}
const renderer = createActivityRenderer();
async function mount(options: Parameters<typeof fixture>[0] = {}) {
  const f = fixture(options);
  const mounted = await render(renderer(f.context));
  await act(async () => {});
  return { ...f, ...mounted };
}
async function tap(label: string) { await act(async () => { await fireEvent.press(screen.getByText(label)); }); }
async function type(label: string, value: string) { await act(async () => { await fireEvent.changeText(screen.getByLabelText(label), value); }); }
async function draft() {
  await openDay(); await tap('Log activity');
  await tap('Press'); await tap('I don’t remember');
}
async function openDay() {
  await tap('Pick a date'); await type('Date (YYYY-MM-DD)', '2026-11-10'); await tap('Show this day');
}
/** IDs and revisions stay out of the interface, so check the exact record behind the words a person sees. */
function expectDetail(context: ActivityRuntimeContext, id: string, revision: number, status: 'recorded' | 'voided') {
  const { route, detail } = activityPresentation(context).getSnapshot();
  expect(route).toBe('detail'); expect(detail).toMatchObject({ status: 'ready', value: { id, revision, status } });
  expect(screen.getByText('Activity details')).toBeTruthy();
  expect(screen.queryByText(status === 'recorded' ? 'You removed this activity. It no longer counts.' : 'Edit')).toBeNull();
  expect(screen.queryByText(new RegExp(id))).toBeNull();
}
afterEach(async () => {
  jest.useRealTimers();
  await cleanup();
  for (const dispose of pendingCleanup.splice(0)) await dispose();
});

test('actual controls complete Basic manual backdate/review/save/server detail/fresh correction/reviewed void', async () => {
  jest.useFakeTimers({ now: NEW_YORK_EVENING });
  const f = await mount(); await draft();
  expect(f.writes()).toHaveLength(0);
  expect(screen.queryByLabelText('Exercise 1 sets (optional)')).toBeNull();
  await tap('Add sets, time or distance');
  await type('Exercise 1 sets (optional)', '3');
  expect(screen.queryByLabelText('Set 1 reps')).toBeNull();
  await tap('Review');
  expect(screen.getByText('3 sets · Weight not remembered')).toBeTruthy();
  expect(screen.getByText('Tuesday, November 10')).toBeTruthy(); expect(f.writes()).toHaveLength(0);
  await tap('Save activity');
  expectDetail(f.context, 'entry-one', 1, 'recorded');
  expect(f.writes()[0].body).toMatchObject({ performedConfirmed: true, date: { localDate: '2026-11-10', confirmed: true } });
  const reads = f.calls.filter(call => call.path.endsWith('/entry-one') && call.method === 'GET').length;
  await tap('Edit');
  expect(f.calls.filter(call => call.path.endsWith('/entry-one') && call.method === 'GET')).toHaveLength(reads + 1);
  expect(screen.getByLabelText('Exercise 1 sets (optional)')).toBeTruthy();
  await type('Exercise 1 sets (optional)', '4'); await tap('Review'); await tap('Save activity');
  expectDetail(f.context, 'entry-one', 2, 'recorded');
  await tap('Remove'); expect(f.writes()).toHaveLength(2);
  expect(screen.getByText(/stays in your list marked Removed/)).toBeTruthy();
  await tap('Remove activity');
  expectDetail(f.context, 'entry-one', 3, 'voided');
  expect(screen.queryByText('Edit')).toBeNull();
  expect(f.calls.some(call => call.path.endsWith('/retire'))).toBe(false);
});
test('Basic disclosure exposes zero/unit/basis and observed sets; populated values survive Review Back', async () => {
  await mount(); await draft();
  await tap('Enter weight');
  await type('Exercise 1 weight (kg)', '0'); await tap('lb');
  await tap('Add sets, time or distance'); await tap('Add a set');
  await type('Set 1 reps', '8');
  const unknowns = screen.getAllByText('I don’t remember');
  await act(async () => { await fireEvent.press(unknowns[1]); });
  await tap('Review');
  expect(screen.getByText(/0 lb/)).toBeTruthy();
  expect(screen.getByText('Set 1 · 8 reps · Weight not remembered')).toBeTruthy();
  await act(async () => { await fireEvent.press(screen.getByLabelText('Back to Edit')); });
  expect(screen.getByLabelText('Set 1 reps').props.value).toBe('8');
});
test('pending removes navigation/new intent controls; unknown offers only original retry and no certainty guarantee', async () => {
  const pending = deferred<ActivityEntry>(); const f = await mount({ pending });
  await draft(); await tap('Review');
  await act(async () => { await fireEvent.press(screen.getByText('Save activity')); });
  expect(f.writes()).toHaveLength(1);
  expect(screen.queryByTestId('a-back')).toBeNull(); expect(screen.queryByText('Log activity')).toBeNull();
  expect(screen.queryByText('Save activity')).toBeNull();
  await act(async () => { pending.reject({ status: 503, code: 'unavailable' }); });
  expect(screen.getByText('Try again')).toBeTruthy();
  expect(screen.queryByTestId('a-back')).toBeNull();
  expect(screen.getByText(/won.t be saved twice/)).toBeTruthy();
  expect(f.close).not.toHaveBeenCalled(); await tap('Leave without confirming'); expect(f.close).toHaveBeenCalledTimes(1);
  expect(f.writes()).toHaveLength(1);
});
test('failed calendar read never exposes setup or logging, and offers a fresh read', async () => {
  const f = await mount({ calendarFailure: true });
  expect(screen.queryByText('Set up Activity')).toBeNull(); expect(screen.queryByTestId('activity-log')).toBeNull();
  expect(screen.getByText('Your activity didn’t load. Try again. Nothing you logged is affected.')).toBeTruthy();
  const reads = f.calls.filter(call => call.path.endsWith('/calendar')).length;
  await tap('Try again');
  expect(f.calls.filter(call => call.path.endsWith('/calendar'))).toHaveLength(reads + 1); expect(f.writes()).toHaveLength(0);
});
test('Activity opens on today in the saved time zone without a typed date', async () => {
  const f = await mount();
  const today = localDateAt(new Date().toISOString(), calendar.timeZone)!;
  expect(f.calls.some(call => call.path.endsWith('/entries'))).toBe(true);
  expect(activityPresentation(f.context).getSnapshot().selectedDate).toBe(today);
  expect(screen.queryByText('Next day')).toBeNull(); expect(screen.getByText('Nothing logged for this day.')).toBeTruthy();
  await tap('Previous day'); expect(screen.getByText('Next day')).toBeTruthy(); expect(f.writes()).toHaveLength(0);
});
const NEW_YORK_EVENING = new Date('2026-11-14T03:30:00Z'), NEW_YORK_MORNING = new Date('2026-11-14T14:00:00Z');
test('Activity opened again the next morning shows and logs the new day', async () => {
  jest.useFakeTimers({ now: NEW_YORK_EVENING });
  try {
    const f = await mount(), day = () => activityPresentation(f.context).getSnapshot().selectedDate;
    expect(day()).toBe('2026-11-13'); expect(screen.getByText('Today, Fri Nov 13')).toBeTruthy();
    await f.unmount(); jest.setSystemTime(NEW_YORK_MORNING);
    await render(renderer(f.context)); await act(async () => {});
    expect(day()).toBe('2026-11-14'); expect(screen.getByText('Today, Sat Nov 14')).toBeTruthy();
    await tap('Log activity'); await tap('Press'); await tap('I don’t remember'); await tap('Review'); await tap('Save activity');
    expect((f.writes()[0]!.body as ActivityWrite).date.localDate).toBe('2026-11-14');
    jest.setSystemTime(new Date('2026-11-15T14:00:00Z')); await act(async () => { control('Back to Activity')(); });
    expect(day()).toBe('2026-11-15');
  } finally { jest.useRealTimers(); }
});
test('a day from another year says its year on every page, so a mistyped year is seen before saving', async () => {
  jest.useFakeTimers({ now: new Date('2027-01-05T15:00:00Z') });
  const f = await mount(); await openDay();
  expect(screen.getByText('Tue, Nov 10, 2026')).toBeTruthy();
  await tap('Log activity'); await tap('Press'); await tap('I don’t remember');
  expect(screen.getByText('Tuesday, November 10, 2026')).toBeTruthy();
  await tap('Review'); expect(screen.getByText('Tuesday, November 10, 2026')).toBeTruthy();
  await tap('Save activity'); expect(screen.getByText('Saved to Tue, Nov 10, 2026.')).toBeTruthy();
  expect((f.writes()[0]!.body as ActivityWrite).date.localDate).toBe('2026-11-10');
});
test('Activity left open moves on at midnight and on return to the app, but a day someone picked stays', async () => {
  jest.useFakeTimers({ now: NEW_YORK_EVENING });
  const { calls } = jest.mocked(AppState.addEventListener).mock, earlier = calls.length;
  const comeBack = () => act(async () => { for (const [, changed] of calls.slice(earlier)) changed('active'); });
  try {
    const f = await mount(), day = () => activityPresentation(f.context).getSnapshot().selectedDate;
    jest.setSystemTime(new Date('2026-11-14T05:00:10Z')); await act(async () => { jest.advanceTimersByTime(60_000); });
    expect(day()).toBe('2026-11-14');
    jest.setSystemTime(new Date('2026-11-15T14:00:00Z')); await comeBack(); expect(day()).toBe('2026-11-15');
    await tap('Previous day'); expect(day()).toBe('2026-11-14');
    jest.setSystemTime(new Date('2026-11-16T14:00:00Z')); await comeBack(); expect(day()).toBe('2026-11-14');
  } finally { jest.useRealTimers(); }
});
test('leaving the app keeps a typed draft and an unconfirmed save; the retry sends the original request once', async () => {
  const pending = deferred<ActivityEntry>(), f = await mount({ pending }); await draft();
  await act(async () => { await f.context.activity.background(); });
  expect(screen.getByTestId('activity-review')).toBeTruthy();
  await tap('Review'); await act(async () => { await fireEvent.press(screen.getByText('Save activity')); });
  await act(async () => { await f.context.activity.background(); pending.reject({ status: 0, code: 'network_unavailable', effectUnknown: true }); });
  await act(async () => { await f.context.activity.background(); });
  const keys = f.keyCount(); await tap('Try again');
  expect(f.writes()).toHaveLength(2); expect(f.writes()[1]).toEqual(f.writes()[0]); expect(f.keyCount()).toBe(keys);
});
test('Advanced shows and keeps how a weight was counted', async () => {
  const f = fixture(); await render(renderer({ ...f.context, appMode: 'advanced' })); await act(async () => {}); await draft();
  await tap('Enter weight'); await type('Exercise 1 weight (kg)', '0'); await tap('lb'); await tap('Assistance'); await tap('Review');
  expect(screen.getByText('0 lb assistance')).toBeTruthy();
});
test('a typed weight starts in the unit the person chose for their account', async () => {
  const f = await mount({ loadUnit: 'lb' }); await draft();
  await tap('Enter weight'); await type('Exercise 1 weight (lb)', '45');
  await tap('Add sets, time or distance'); await tap('Add a set'); await type('Set 1 reps', '8');
  const enter = screen.getAllByText('Enter weight');
  await act(async () => { await fireEvent.press(enter[1]); });
  await type('Set 1 weight (lb)', '50');
  await tap('Review'); await tap('Save activity');
  expect(f.writes()[0].body).toMatchObject({ items: [{ load: { state: 'knownValue', value: 45, unit: 'lb' },
    sets: [{ repetitions: 8, load: { state: 'knownValue', value: 50, unit: 'lb' } }] }] });
});
test('a set count that disagrees with the sets listed is named on Review and can still be changed', async () => {
  const f = await mount(); await draft();
  await tap('Add sets, time or distance'); await type('Exercise 1 sets (optional)', '3');
  await tap('Add a set'); await type('Set 1 reps', '10');
  const unknowns = screen.getAllByText('I don’t remember');
  await act(async () => { await fireEvent.press(unknowns[1]); });
  await tap('Review');
  expect(screen.getByText('Exercise 1: the number of sets doesn’t match the sets you listed.')).toBeTruthy();
  await act(async () => { await fireEvent.press(screen.getByLabelText('Back to Edit')); });
  // Clearing the box to type another number must not take the box away.
  await type('Exercise 1 sets (optional)', ''); await type('Exercise 1 sets (optional)', '1');
  await tap('Review'); await tap('Save activity');
  expect(f.writes()[0].body).toMatchObject({ items: [{ reportedSetCount: 1, sets: [{ repetitions: 10 }] }] });
});
test('authoritative null calendar requires zone review and explicit confirmation before logging', async () => {
  const f = await mount({ calendar: null });
  await tap('Set up Activity'); await type('Time zone', 'America/New_York');
  expect(f.writes()).toHaveLength(0); expect(screen.queryByText('Confirm time zone')).toBeNull();
  await tap('Use this time zone'); expect(f.writes()).toHaveLength(0);
  await tap('Confirm time zone'); expect(f.writes()).toHaveLength(1);
  expect(f.writes()[0]).toMatchObject({ path: '/v1/activity/calendar', body: { timeZone: 'America/New_York', confirmed: true } });
});
test('saved then failed detail read retains actual receipt and reports latest detail unavailable', async () => {
  jest.useFakeTimers({ now: NEW_YORK_EVENING });
  const f = await mount({ failedDetail: true }); await draft(); await tap('Review'); await tap('Save activity');
  expect(screen.getByText('Saved to Tue, Nov 10.')).toBeTruthy();
  expect(screen.getByText('Saved, but the latest details didn’t load.')).toBeTruthy();
  expect(f.writes()).toHaveLength(1); expect(screen.queryByText('Try again')).toBeNull();
});
test.each([false, true])('malformed receipt retains original controller unknown custody and exact retry confirms once (edit=%s)', async correction => {
  const f = await mount({ mismatch: correction ? 'PATCH' : 'POST' }); await draft(); await tap('Review');
  if (correction) { await tap('Save activity'); await tap('Edit'); await tap('Review'); }
  const controller = f.context.activity.controller;
  const issuedTarget = controller.getState().editTarget;
  expect(issuedTarget).toEqual(correction ? { id: 'entry-one', expectedRevision: 1 } : null);
  let confirmations = 0, previousPhase = controller.getState().phase;
  const subscription = controller.subscribe(state => {
    if (state.phase === 'saved' && previousPhase !== 'saved') confirmations += 1;
    previousPhase = state.phase;
  });
  await tap('Save activity');
  const original = f.writes().at(-1)!;
  const originalBody = JSON.stringify(original.body);
  const pending = controller.getState().pending!;
  expect(f.writes()).toHaveLength(correction ? 2 : 1);
  expect(controller.getState()).toMatchObject({ phase: 'unknown', saved: null,
    error: { code: 'activity_receipt_unconfirmed', originalEffectUnknown: true } });
  expect(pending.key).toBe(original.key); expect(pending.target).toEqual(issuedTarget);
  expect(original.body).toEqual(correction ? { ...pending.payload, expectedRevision: issuedTarget!.expectedRevision } : pending.payload);
  expect(screen.getByText('Try again')).toBeTruthy();
  expect(screen.queryByText(/couldn’t match the reply/)).toBeNull(); expect(screen.queryByText(/^Saved to/)).toBeNull();
  expect(screen.queryByTestId('a-back')).toBeNull(); expect(screen.queryByText('Log activity')).toBeNull();
  expect(screen.queryByText('Save activity')).toBeNull(); expect(screen.queryByText('Edit')).toBeNull();
  expect(confirmations).toBe(0); expect(f.close).not.toHaveBeenCalled();
  const writes = f.writes().length, keys = f.keyCount();
  await f.unmount(); const remount = await render(renderer(f.context)); await act(async () => {});
  expect(controller.getState().pending).toEqual(pending); expect(screen.getByText('Try again')).toBeTruthy();
  await tap('Try again');
  expect(f.writes()).toHaveLength(writes + 1); expect(f.writes().at(-1)).toEqual(original); expect(f.keyCount()).toBe(keys);
  expect(JSON.stringify(f.writes().at(-1)!.body)).toBe(originalBody);
  expect(controller.getState()).toMatchObject({ phase: 'saved', pending: null });
  expect(controller.getState().saved).toEqual(f.receipt());
  expectDetail(f.context, 'entry-one', correction ? 2 : 1, 'recorded');
  expect(screen.queryByText('Try again')).toBeNull(); expect(confirmations).toBe(1);
  await expect(controller.retryUnknown()).rejects.toThrow('unknown_retry_unavailable');
  expect(f.writes()).toHaveLength(writes + 1); expect(confirmations).toBe(1);
  subscription.remove(); await remount.unmount();
});
test('real renderer reattachment keeps distinct B detail, confirmable B void review and a later A correction editor', async () => {
  const f = await mount(); await draft(); await tap('Review'); await tap('Save activity');
  const b = { ...f.receipt(), id: 'entry-two', draftId: 'distinct-draft-two', revision: 7 }; f.seed(b);
  await act(async () => { await fireEvent.press(screen.getByLabelText('Back to Activity')); });
  await openDay();
  await act(async () => { await fireEvent.press(screen.getByTestId('activity-entry-entry-two')); });
  expectDetail(f.context, 'entry-two', 7, 'recorded');
  await f.unmount(); const detailView = await render(renderer(f.context)); await act(async () => {});
  expectDetail(f.context, 'entry-two', 7, 'recorded');
  await tap('Remove');
  expect(activityPresentation(f.context).getSnapshot().consumer!.voidIntent).toMatchObject({ phase: 'review', entry: { id: 'entry-two', revision: 7 } });
  await detailView.unmount(); const voidView = await render(renderer(f.context)); await act(async () => {});
  expect(activityPresentation(f.context).getSnapshot().consumer!.voidIntent).toMatchObject({ phase: 'review', entry: { id: 'entry-two', revision: 7 } });
  expect(screen.getByText('Remove activity')).toBeTruthy(); expect(f.writes()).toHaveLength(1);
  await tap('Remove activity');
  expect(f.writes()[1]).toMatchObject({ path: '/v1/activity/entries/entry-two/void', body: { expectedRevision: 7 } });
  expectDetail(f.context, 'entry-two', 8, 'voided');
  await act(async () => { await fireEvent.press(screen.getByLabelText('Back to Activity')); });
  await act(async () => { await fireEvent.press(screen.getByTestId('activity-entry-entry-one')); });
  await tap('Edit');
  const originalDraft = f.context.activity.controller.getState();
  expect(originalDraft.editTarget).toEqual({ id: 'entry-one', expectedRevision: 1 });
  await voidView.unmount(); await render(renderer(f.context)); await act(async () => {});
  expect(screen.getByText('Edit activity')).toBeTruthy(); expect(screen.getByText('Review')).toBeTruthy();
  expect(f.context.activity.controller.getState()).toEqual(originalDraft);
  expect(activityPresentation(f.context).getSnapshot().route).toBe('editor');
  await tap('Review'); await tap('Save activity');
  expect(f.writes()[2]).toMatchObject({ path: '/v1/activity/entries/entry-one', method: 'PATCH', body: { expectedRevision: 1 } });
  expectDetail(f.context, 'entry-one', 2, 'recorded');
});
test('actual root Back calls close; the retained detached and expired callbacks remain inert', async () => {
  const f = await mount(); const oldBack = pressHandler(screen.getByTestId('a-back'), 'Back');
  await f.unmount(); await render(renderer(f.context)); await act(async () => {});
  await act(async () => { oldBack(); }); expect(f.close).not.toHaveBeenCalled();
  await act(async () => { await fireEvent.press(screen.getByLabelText('Back to Today')); });
  expect(f.close).toHaveBeenCalledTimes(1);
  const expiredBack = pressHandler(screen.getByTestId('a-back'), 'Back'); f.expire();
  await act(async () => { expiredBack(); oldBack(); }); expect(f.close).toHaveBeenCalledTimes(1);
});
test('same-binding remount retains original unknown controller; same-account replacement cannot expose it', async () => {
  const pending = deferred<ActivityEntry>(), f = await mount({ pending });
  await draft(); await tap('Review');
  await act(async () => { await fireEvent.press(screen.getByText('Save activity')); });
  await f.unmount();
  const remount = await render(renderer(f.context)); await act(async () => {});
  await act(async () => { pending.reject({ status: 503 }); });
  expect(screen.getByText('Try again')).toBeTruthy(); expect(f.writes()).toHaveLength(1);
  f.expire(); const next = fixture();
  await remount.rerender(renderer(next.context)); await act(async () => {});
  expect(screen.queryByText('Try again')).toBeNull();
  expect(next.writes()).toHaveLength(0); expect(f.writes()).toHaveLength(1);
});

test('deferred real speech startup survives actual unmount/remount and fresh Stop/transcript/edit/review controls complete once', async () => {
  const speech = deferredSpeech(), f = await mount({ speech: speech.port });
  await openDay();
  const oldStart = control('Log by voice'), oldBack = control('Back to Today');
  await tap('Log by voice');
  const controller = f.context.activity.controller, capture = controller.getState(), keys = f.keyCount();
  expect(capture).toMatchObject({ phase: 'capture', sessionId: 'renderer-speech-one' });
  expect(screen.getByText('Loading…')).toBeTruthy();
  expect(screen.queryByText('Stop')).toBeNull(); expect(f.writes()).toHaveLength(0);
  await f.unmount(); const remount = await render(renderer(f.context)); await act(async () => {});
  await act(async () => { speech.starting.resolve('renderer-speech-one'); });
  expect(activityPresentation(f.context).getSnapshot().route).toBe('speech');
  expect(controller.getState().context).toEqual(capture.context); expect(controller.getState().epoch).toBe(capture.epoch);
  expect(screen.getByRole('button', { name: 'Stop' })).toBeTruthy();
  await act(async () => { oldStart(); oldBack(); });
  expect(speech.calls.starts).toEqual(['en-US']); expect(f.keyCount()).toBe(keys); expect(f.close).not.toHaveBeenCalled();
  const oldStop = control('Stop'); await remount.unmount();
  const stopView = await render(renderer(f.context)); await act(async () => {});
  await act(async () => { oldStop(); }); expect(speech.calls.stops).toBe(0);
  await tap('Stop'); expect(speech.calls.stops).toBe(1);
  expect(controller.getState().phase).toBe('transcriptReview');
  expect(screen.getByLabelText('What we heard').props.value).toBe('press unknown load');
  const oldAccept = control('Continue'); await stopView.unmount();
  await render(renderer(f.context)); await act(async () => {});
  await act(async () => { oldAccept(); oldStop(); oldStart(); });
  expect(controller.getState().phase).toBe('transcriptReview'); expect(speech.calls.accepts).toHaveLength(0);
  await type('What we heard', 'press unknown load'); await tap('Continue');
  expect(screen.getByTestId('activity-review')).toBeTruthy(); expect(f.writes()).toHaveLength(0);
  expect(controller.getState()).toMatchObject({ phase: 'structuredReview', epoch: capture.epoch,
    result: { context: capture.context, candidate: { source: 'nativeSpeech', performedConfirmed: false } } });
  await tap('Enter weight'); await type('Exercise 1 weight (kg)', '0');
  await tap('lb'); await tap('Review');
  expect(screen.getByText(/0 lb/)).toBeTruthy(); expect(f.writes()).toHaveLength(0);
  await tap('Save activity');
  expectDetail(f.context, 'entry-one', 1, 'recorded'); expect(f.writes()).toHaveLength(1);
  expect(f.writes()[0].body).toMatchObject({ source: 'nativeSpeech', draftId: capture.context!.draftId,
    performedConfirmed: true, date: { localDate: '2026-11-10', capturedAt: capture.context!.capturedAt, confirmed: true } });
  expect(controller.getState().saved).toEqual(f.receipt());
  expect(speech.calls.starts).toEqual(['en-US']); expect(speech.calls.stops).toBe(1); expect(speech.calls.accepts).toHaveLength(1);
});
test.each(['failure', 'unbound', 'background', 'dispose'] as const)('deferred speech %s stays cancelled with no fabricated Stop/review/save controls after remount', async boundary => {
  const speech = deferredSpeech(), f = await mount({ speech: speech.port });
  const oldStart = control('Log by voice'); await tap('Log by voice');
  await f.unmount(); await render(renderer(f.context)); await act(async () => {});
  await act(async () => {
    if (boundary === 'background') await f.context.activity.background();
    if (boundary === 'dispose') await f.context.activity.dispose();
    if (boundary === 'failure') speech.starting.reject(new Error('synthetic startup failure'));
    else speech.starting.resolve(boundary === 'unbound' ? 'different-speech-session' : 'renderer-speech-one');
  });
  expect(f.context.activity.controller.getState()).toMatchObject({ phase: 'cancelled', sessionId: null, context: null, result: null });
  expect(screen.getByText(/We didn’t catch that/)).toBeTruthy();
  expect(screen.queryByText('Stop')).toBeNull(); expect(screen.queryByText('Continue')).toBeNull();
  expect(screen.queryByText('Save activity')).toBeNull(); expect(f.writes()).toHaveLength(0);
  await act(async () => { oldStart(); }); expect(speech.calls.starts).toEqual(['en-US']);
  expect(speech.calls.stops).toBe(0); expect(speech.calls.accepts).toHaveLength(0);
  if (boundary !== 'dispose') {
    await act(async () => { await fireEvent.press(screen.getByLabelText('Cancel')); });
    await tap('Log activity');
    const unrelated = f.context.activity.controller.getState();
    await act(async () => { speech.lateFinal(); oldStart(); });
    expect(screen.getByTestId('activity-review')).toBeTruthy(); expect(f.context.activity.controller.getState()).toEqual(unrelated);
    expect(screen.queryByLabelText('What we heard')).toBeNull();
    expect(screen.queryByText('old private speech')).toBeNull(); expect(speech.calls.starts).toEqual(['en-US']);
  }
});
/** The app's own speech adapter over a synthetic iPhone that has, or has not yet, been asked for access. */
function iPhoneSpeech(options: { access: SpeechPermission; answer?: SpeechPermission; onDevice?: boolean; asked?: () => void }) {
  let access = options.access, session = '';
  const calls = { asks: 0, starts: 0 }, listeners = new Map<string, (event: never) => void>();
  const emit = (name: string, event: object) => listeners.get(name)?.(event as never);
  const reason = (): SpeechAvailability['reason'] => options.onDevice === false ? 'on_device_unsupported'
    : access === 'granted' ? 'available' : access === 'undetermined' ? 'permission_required' : 'permission_denied';
  const module = {
    availability: async (locale: string) => ({ available: reason() === 'available', reason: reason(), locale,
      permissions: { speech: access, microphone: access }, onDeviceSupported: options.onDevice !== false }),
    requestPermissions: async () => { calls.asks += 1; options.asked?.(); access = options.answer ?? access; return { speech: access, microphone: access }; },
    start: async (_locale: string, sessionId: string) => { calls.starts += 1; session = sessionId; emit('onState', { sessionId, state: 'recording' }); return { sessionId }; },
    stop: async (sessionId: string) => {
      emit('onResult', { sessionId, text: 'press unknown load', isFinal: true, locale: 'en-US' }); emit('onState', { sessionId, state: 'ended', reason: 'final' });
    },
    cancel: async () => {},
    addListener: (name: string, listener: (event: never) => void) => { listeners.set(name, listener); return { remove: () => { listeners.delete(name); } }; },
  } as unknown as FormSpeechNative;
  return { calls, session: () => session, port: new FormSpeechAdapter({ module, reason: 'available' } as unknown as ConstructorParameters<typeof FormSpeechAdapter>[0]) };
}
test('the first voice entry asks for microphone and speech access, then listens and can be reviewed', async () => {
  let leave = () => {};
  // iOS reports its own permission question as leaving the app.
  const phone = iPhoneSpeech({ access: 'undetermined', answer: 'granted', asked: () => leave() });
  const f = await mount({ speech: phone.port });
  leave = () => { void f.context.activity.background(); };
  await openDay(); await tap('Log by voice');
  expect(phone.calls).toEqual({ asks: 1, starts: 1 });
  expect(screen.queryByText(/We didn’t catch that/)).toBeNull();
  await tap('Stop'); await tap('Continue');
  expect(screen.getByText('Log activity')).toBeTruthy(); expect(screen.getByRole('header', { name: 'Press' })).toBeTruthy();
  expect(f.writes()).toHaveLength(0);
});
test('refusing microphone access says how to turn it on, and is not asked again', async () => {
  const phone = iPhoneSpeech({ access: 'undetermined', answer: 'denied' });
  await mount({ speech: phone.port }); await openDay(); await tap('Log by voice');
  const how = 'Voice needs microphone and speech recognition access. Turn both on for Form in Settings, or type your activity.';
  expect(screen.getByText(how)).toBeTruthy(); expect(phone.calls).toEqual({ asks: 1, starts: 0 });
  await act(async () => { await fireEvent.press(screen.getByLabelText('Cancel')); });
  await tap('Log by voice');
  expect(screen.getByText(how)).toBeTruthy(); expect(phone.calls).toEqual({ asks: 1, starts: 0 });
});
test('an iPhone that cannot turn speech into text says so instead of asking for access or another try', async () => {
  const phone = iPhoneSpeech({ access: 'undetermined', onDevice: false });
  await mount({ speech: phone.port }); await openDay(); await tap('Log by voice');
  expect(screen.getByText('Voice isn’t available here. You can type your activity instead.')).toBeTruthy();
  expect(phone.calls).toEqual({ asks: 0, starts: 0 });
});
test.each(['renderer-activity-one', 'renderer-activity-two'])('replacement root with generation %s never adopts deferred old capture or late private results', async sessionGeneration => {
  const speech = deferredSpeech(), f = await mount({ speech: speech.port });
  const oldStart = control('Log by voice'), oldBack = control('Back to Today');
  await tap('Log by voice'); await f.unmount(); f.expire();
  const next = fixture({ sessionGeneration }); await render(renderer(next.context)); await act(async () => {}); await draft();
  const unrelated = next.context.activity.controller.getState();
  await act(async () => { speech.starting.resolve('renderer-speech-one'); speech.lateFinal(); oldStart(); oldBack(); });
  expect(activityPresentation(f.context).getSnapshot().available).toBe(false);
  expect(activityPresentation(f.context).getSnapshot().consumer).toBeNull();
  expect(next.context.activity.controller.getState()).toEqual(unrelated); expect(screen.getByTestId('activity-review')).toBeTruthy();
  expect(screen.queryByText('Stop')).toBeNull(); expect(screen.queryByLabelText('What we heard')).toBeNull();
  expect(screen.queryByText('old private speech')).toBeNull(); expect(next.writes()).toHaveLength(0); expect(f.writes()).toHaveLength(0);
  expect(speech.calls.starts).toEqual(['en-US']); expect(speech.calls.stops).toBe(0); expect(speech.calls.accepts).toHaveLength(0);
  expect(f.close).not.toHaveBeenCalled(); expect(next.close).not.toHaveBeenCalled();
});

function homeContext(session: string, capabilities: () => Promise<unknown>) {
  const request = jest.fn((path: string) => { expect(path).toBe('/v1/activity/capabilities'); return capabilities(); });
  const openActivity = jest.fn();
  const ctx = { sessionGeneration: session, isCurrentSession: () => true, resources: { api: { request } }, openActivity } as unknown as HomeSlotContext;
  return { ctx, request, openActivity };
}
const entryShown = () => (mockHome.mock.calls.at(-1)![0] as HomeSlotContext).openActivity !== undefined;
const renderEntry = (ctx: HomeSlotContext) => render(<ActivityHomeEntry ctx={ctx} render={home => { mockHome(home); return null; }} />);

test('the Activity build switch is off by default and mounts the screens only when it is 1', async () => {
  const before = process.env.EXPO_PUBLIC_FORM_ACTIVITY;
  try {
    for (const [value, mounted] of [[undefined, false], ['0', false], ['1', true]] as const) {
      if (value === undefined) delete process.env.EXPO_PUBLIC_FORM_ACTIVITY; else process.env.EXPO_PUBLIC_FORM_ACTIVITY = value;
      mockRuntime.mockClear();
      await render(<App />);
      expect('renderActivity' in mockRuntime.mock.calls.at(-1)![0]).toBe(mounted);
      await cleanup();
    }
  } finally {
    if (before === undefined) delete process.env.EXPO_PUBLIC_FORM_ACTIVITY; else process.env.EXPO_PUBLIC_FORM_ACTIVITY = before;
  }
});

test('Home shows Activity only after the server says it is on, and remembers that for the session', async () => {
  const reply = deferred<unknown>(), home = homeContext('entry-on', () => reply.promise);
  await renderEntry(home.ctx);
  expect(entryShown()).toBe(false);
  await act(async () => { reply.resolve({}); });
  expect(entryShown()).toBe(true);
  await cleanup(); mockHome.mockClear();
  await renderEntry(home.ctx);
  expect((mockHome.mock.calls[0]![0] as HomeSlotContext).openActivity).toBe(home.openActivity);
});

test('Home hides Activity when the server has it off, but not for a passing network failure', async () => {
  const answers: (() => Promise<unknown>)[] = [() => Promise.reject(new ApiError(503, 'activity_persistability_unavailable', 'off'))];
  const off = homeContext('entry-off', () => answers.at(-1)!());
  await renderEntry(off.ctx);
  expect(off.request).toHaveBeenCalledTimes(1);
  expect(entryShown()).toBe(false);
  await cleanup();
  answers.push(() => Promise.reject(new ApiError(0, 'network_unavailable', 'offline')));
  await renderEntry(off.ctx);
  expect(entryShown()).toBe(false);
  await cleanup();
  await renderEntry(homeContext('entry-offline', () => Promise.reject(new ApiError(0, 'network_unavailable', 'offline'))).ctx);
  expect(entryShown()).toBe(true);
});

test('Home asks the server nothing when the build has Activity off', async () => {
  const { ctx, request } = homeContext('entry-disabled', () => Promise.resolve({}));
  const { openActivity: _off, ...home } = ctx;
  await renderEntry(home);
  expect(request).not.toHaveBeenCalled();
  expect(entryShown()).toBe(false);
});
test('a streak that fails to load says so and loads on retry without rereading the day', async () => {
  let failing = true;
  const f = await mount({ read: url => {
    if (!url.includes('/adherence')) return undefined;
    if (failing) throw { status: 503, code: 'unavailable' };
    return { policyVersion: 'activity-adherence-v1', asOf: '2026-11-13T10:00:00Z', timeZone: calendar.timeZone,
      coverageStart: '2026-11-01', throughDate: '2026-11-12', currentPlanDays: 4, longestPlanDays: 4, satisfiedDaysInCurrentStreak: 4,
      protectedDaysInCurrentStreak: 0, monthlyAllowance: { month: '2026-11', protectedDate: null, remaining: 1 }, days: [],
      sourceGeneration: { activity: 1, projectionRevision: 1, legacyAvailable: false, legacy: [] } };
  } });
  expect(screen.getByText('Your streak didn’t load. Try again. Nothing you logged is affected.')).toBeTruthy();
  expect(screen.getByText('Nothing logged for this day.')).toBeTruthy();
  const days = f.calls.filter(call => call.path.endsWith('/entries')).length;
  failing = false; await tap('Try again');
  expect(screen.queryByText(/Your streak didn’t load/)).toBeNull();
  expect(screen.getByText(/^4 plan days in a row/)).toBeTruthy();
  expect(f.calls.filter(call => call.path.endsWith('/entries'))).toHaveLength(days);
});
test('a failed Show more keeps the loaded rows, and its retry asks for the same page', async () => {
  let failing = true;
  const reads: string[] = [], rows: ActivityEntry[] = [];
  const f = await mount({ read: url => {
    if (!url.includes('/entries?') || !rows.length) return undefined;
    reads.push(url);
    if (!url.includes('cursor=')) return { items: [rows[0]], nextCursor: 'page-two' };
    if (failing) throw { status: 503, code: 'unavailable' };
    return { items: [rows[1]], nextCursor: null };
  } });
  await draft(); await tap('Review'); await tap('Save activity');
  rows.push(f.receipt(), { ...f.receipt(), id: 'entry-two', draftId: 'distinct-draft-two' });
  await act(async () => { await fireEvent.press(screen.getByLabelText('Back to Activity')); });
  await openDay();
  await tap('Show more');
  expect(screen.getByText('Your activity didn’t load. Try again. Nothing you logged is affected.')).toBeTruthy();
  expect(screen.getByTestId('activity-entry-entry-one')).toBeTruthy();
  failing = false; reads.length = 0; await tap('Try again');
  expect(reads).toHaveLength(1); expect(reads[0]).toContain('cursor=page-two');
  expect(screen.getByTestId('activity-entry-entry-one')).toBeTruthy();
  expect(screen.getByTestId('activity-entry-entry-two')).toBeTruthy();
  expect(screen.queryByText(/Your activity didn’t load/)).toBeNull();
});

/** Everything VoiceOver is asked to say, in order. */
function spoken() {
  const said: string[] = [];
  jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(text => { said.push(text); });
  return said;
}
test('VoiceOver hears which day opened, what is on it, and that a save is running', async () => {
  const said = spoken(), pending = deferred<ActivityEntry>(), f = await mount({ pending });
  expect(said.at(-1)).toMatch(/^Today, .*\. Nothing logged for this day\.$/);
  await tap('Previous day');
  expect(said.at(-1)).toMatch(/^Yesterday, .*\. Nothing logged for this day\.$/);
  await draft(); await tap('Review');
  await act(async () => { await fireEvent.press(screen.getByText('Save activity')); });
  expect(said.at(-1)).toBe('Saving…');
  await act(async () => { pending.resolve(f.receipt()); });
  await act(async () => { await fireEvent.press(screen.getByLabelText('Back to Activity')); });
  await openDay();
  expect(said.at(-1)).toMatch(/\. 1 activity shown\.$/);
});
test('Pick a date says whether the date box is open', async () => {
  await mount();
  const picker = () => screen.getByTestId('activity-pick-date').props.accessibilityState;
  expect(picker()).toMatchObject({ expanded: false });
  await tap('Pick a date');
  expect(picker()).toMatchObject({ expanded: true });
});
test('with two exercises, each repeated button says which one it changes', async () => {
  await mount(); await draft();
  expect(screen.getByRole('button', { name: 'Add sets, time or distance' })).toBeTruthy();
  await tap('Add another exercise');
  expect(screen.getByRole('button', { name: 'Change exercise, Exercise 1' })).toBeTruthy();
  await tap('Add sets, time or distance'); await tap('Add a set');
  expect(screen.getByRole('button', { name: 'Add a set, Exercise 1' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Remove set 1, Exercise 1' })).toBeTruthy();
});
test('a button that cannot be used yet is still announced as a button, with the reason', async () => {
  await mount({ calendar: null });
  await tap('Set up Activity'); await type('Time zone', 'Nowhere');
  const blocked = screen.getByLabelText('Use this time zone');
  expect(blocked.props).toMatchObject({ accessibilityRole: 'button', accessibilityHint: 'Enter a time zone such as America/New_York.',
    accessibilityState: { disabled: true } });
});
test('choosing a time zone reads the question that has to be confirmed', async () => {
  const said = spoken(); await mount({ calendar: null });
  await tap('Set up Activity'); await type('Time zone', 'America/New_York'); await tap('Use this time zone');
  expect(said.at(-1)).toBe('Count your days in New York time?');
});

test('with two exercises, no two weight choices or number fields sound the same', async () => {
  await mount(); await draft();
  await tap('Add another exercise');
  for (const button of screen.getAllByText('Press').slice(1)) if (button.props.accessibilityRole !== 'header') { await fireEvent.press(button); break; }
  await act(async () => {});
  for (const index of [0, 1]) {
    const more = screen.queryByTestId(`activity-details-${index}`);
    if (more) await fireEvent.press(more);
    await act(async () => { await fireEvent.press(screen.getByTestId(`activity-add-set-${index}`)); });
    await act(async () => { await fireEvent.press(screen.getByTestId(`activity-add-set-${index}`)); });
  }
  const name = (node: { props: Record<string, unknown> }) => String(node.props.accessibilityLabel);
  const chips = screen.getAllByRole('checkbox').map(name), fields = screen.getAllByLabelText(/ reps/).map(name);
  expect(fields).toHaveLength(4);
  expect(chips.length).toBeGreaterThanOrEqual(12);
  expect(new Set(chips).size).toBe(chips.length);
  expect(new Set(fields).size).toBe(fields.length);
});
test('adding or removing a set or an exercise says how many there are now', async () => {
  const said = spoken();
  await mount(); await draft(); await tap('Add sets, time or distance'); said.length = 0;
  await tap('Add a set'); await tap('Add a set');
  expect(said).toEqual(['1 set', '2 sets']);
  await tap('Remove set 1');
  expect(said.slice(2)).toEqual(['1 set']);
  await tap('Add another exercise');
  expect(said.slice(3)).toEqual(['2 exercises']);
  await act(async () => { await fireEvent.press(screen.getByRole('button', { name: 'Add a set, Exercise 1' })); });
  expect(said.slice(4)).toEqual(['2 sets, Exercise 1']);
  await tap('Remove exercise 2');
  expect(said.slice(5)).toEqual(['1 exercise']);
  await tap('Review');
  await act(async () => { await fireEvent.press(screen.getByLabelText('Back to Edit')); });
  expect(said.slice(6)).toEqual([]);
});
