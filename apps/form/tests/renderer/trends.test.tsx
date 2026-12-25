import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { AppState } from 'react-native';
import { act, cleanup, fireEvent, render, renderHook, screen, within } from '@testing-library/react-native';
import type { Account, AppMode, Plan } from '../../src/api/domain';
import { FormResources } from '../../src/api/resources';
import { createSourceTrainingResources } from '../../src/api/sourceTrainingResources';
import { ApiError, FormTransport } from '../../src/api/transport';
import { trendExercises, trendGroups, trendLift, trendRecords, trendSeries } from '../../src/features/progress/fixtures';
import { bars, dayLabel, liftMetrics, liftPoints, periodLabel, recordRows } from '../../src/features/progress/model';
import { useTrends } from '../../src/features/progress/useTrends';
import { FoundationProvider } from '../../src/features/shared/foundation';
import { TrainingSlot } from '../../src/features/training/TrainingSlot';

jest.mock('expo-crypto', () => ({
  ...jest.requireActual<typeof import('expo-crypto')>('expo-crypto'),
  randomUUID: () => require('node:crypto').randomUUID(),
}));

type Kind = 'full' | 'one' | 'none';
const at = '2026-01-02T12:00:00.000Z';
const plan: Plan = { id: 'plan', revision: 1, name: 'Morning session', minutes: 30, archived: false, createdAt: at, updatedAt: at,
  items: [{ id: 'item', exerciseId: 'goblet-squat', setTarget: 2, repMin: 6, repMax: 8, targetKg: 10 }] };
const account = (appMode: AppMode, loadUnit: 'kg' | 'lb'): Account => ({
  accountId: 'synthetic', appAccountToken: 'synthetic-token',
  onboarding: { revision: 1, status: 'completed', completedAt: at, step: 'review', answers: {}, preferences: {} },
  profile: { revision: 1, name: 'Sam', age: null, heightCm: null, weightKg: null, trainingBackground: null, goals: [], injuryHistory: '' },
  preferences: { revision: 1, appMode, mascot: 'none', animationStyle: 'short', loadUnit, heightUnit: 'cm', coachVoice: 'calm', communication: 'concise',
    trainingDaysPerWeek: 3, sessionMinutes: 30, equipment: [], remindersEnabled: false },
});
function json(value: unknown) {
  const text = JSON.stringify(value), response = new Response(text);
  response.json = async () => JSON.parse(text);
  return response;
}

async function mount({ kind = 'full', appMode = 'advanced', loadUnit = 'kg', missing = false, history = [] }: {
  kind?: Kind; appMode?: AppMode; loadUnit?: 'kg' | 'lb'; missing?: boolean; history?: unknown[];
} = {}) {
  const state = { offline: false, fail: null as string | null, kind, answerSet: null as (() => void) | null };
  const calls: URL[] = [];
  const api = new FormTransport('https://form.renderer.invalid', { async load() { return null; }, async save() {}, async clear() {} }, async (url, init) => {
    const target = new URL(String(url)), path = target.pathname;
    if (path.startsWith('/v1/stats/')) calls.push(target);
    if (state.offline || (state.fail && path.endsWith(state.fail))) throw new Error('Synthetic network loss');
    if (path === '/v1/history') return json({ items: history, nextBefore: null });
    if (missing && path.startsWith('/v1/stats/')) return new Response(JSON.stringify({ error: { code: 'not_found', message: 'not_found' } }), { status: 404 });
    if (path === '/v1/stats') {
      const totals = trendSeries('week', state.kind).allTime;
      return json({ ...totals, byExercise: totals.confirmedSets ? [{ exerciseId: 'goblet-squat', confirmedSets: totals.confirmedSets, repetitions: totals.repetitions,
        volumeKg: totals.volumeKg, maxWeightKg: 30 }] : [], units: { load: 'kg', volume: 'kg-repetitions' }, includesActiveConfirmedSets: true });
    }
    if (path === '/v1/stats/series') return json(trendSeries(target.searchParams.get('bucket') as 'week', state.kind));
    if (path === '/v1/stats/records') return json(trendRecords(state.kind));
    if (path === '/v1/stats/groups') return json(trendGroups(state.kind));
    if (path.startsWith('/v1/stats/exercises/')) return json(trendLift('goblet-squat', state.kind));
    if (path.endsWith('/cue-preferences')) return json({ exerciseId: 'goblet-squat', revision: 1, requiredConstraints: [], availableCues: [], kept: [], rejected: [], order: [], replacementRequested: [] });
    const session = { id: 'session', revision: 1, planId: plan.id, planRevision: 1, status: 'active', planSnapshot: plan, sets: [], startedAt: at, completedAt: null,
      occurrences: [{ id: 'occurrence', itemId: 'item', exerciseId: 'goblet-squat', position: 0, target: plan.items[0] }] };
    if (path === '/v1/workout-sessions' && init?.method === 'POST') return json(session);
    if (path === '/v1/workout-sessions/session/sets') {
      await new Promise<void>(resolve => { state.answerSet = resolve; });
      const { expectedRevision: _, ...sent } = JSON.parse(String(init!.body));
      return json({ set: { ...sent, id: 'logged', revision: 1, createdAt: at, updatedAt: at }, sessionRevision: 2 });
    }
    throw new Error(`Unexpected request ${path}`);
  });
  const auth = api.captureAuthContext(), resources = new FormResources(api);
  resources.sourceTraining = async () => createSourceTrainingResources(api.request.bind(api), () => undefined);
  const props: React.ComponentProps<typeof TrainingSlot> = {
    account: account(appMode, loadUnit), resources, appMode, sessionGeneration: 'first', isCurrentSession: auth.isCurrent,
    plans: [plan], storedPlans: [plan], activePlan: plan, exercises: Object.values(trendExercises), entitlements: null,
    openAccount() {}, openPlans() {}, openPlan() {}, openCues() {}, openSettings() {}, savedFirstPlanDestination: () => null, async reload() {},
  };
  await render(<TrainingSlot {...props} />, { wrapper: ({ children }: React.PropsWithChildren) => <FoundationProvider reduceMotion>{children}</FoundationProvider> });
  return { state, calls };
}
const tab = (name: string) => fireEvent.press(screen.getByRole('tab', { name }));
async function open() {
  await tab('Progress');
  await fireEvent.press(await screen.findByTestId('a-progress-trends'));
  await act(async () => {});
}
// The invented figures are for the week of Monday, December 21, 2026. Only the date is fixed; timers run as usual.
beforeEach(() => { jest.useFakeTimers({ now: new Date('2026-12-25T17:00:00.000Z'), doNotFake: ['hrtime', 'nextTick', 'performance', 'queueMicrotask',
  'requestAnimationFrame', 'cancelAnimationFrame', 'requestIdleCallback', 'cancelIdleCallback', 'setImmediate', 'clearImmediate', 'setInterval', 'clearInterval',
  'setTimeout', 'clearTimeout'] }); });
afterEach(async () => { await cleanup(); jest.useRealTimers(); });
const weekOf = (start: string) => { const value = trendSeries('week'); return { ...value, items: value.items.map((item, i) => i === 5 ? { ...item, start } : item) }; };

test('Progress opens Trends; only Today’s week is requested before that, and every request names the phone zone', async () => {
  const { calls } = await mount();
  await tab('Progress');
  await screen.findByTestId('a-progress-trends');
  expect(calls.splice(0).map(url => `${url.pathname} ${url.searchParams.get('bucket')}`)).toEqual(['/v1/stats/series week']);
  await open();
  expect(await screen.findByLabelText('This week: 2 workouts finished')).toBeTruthy();
  expect(calls.map(url => url.pathname).sort()).toEqual(['/v1/stats/exercises/goblet-squat/series', '/v1/stats/groups', '/v1/stats/records', '/v1/stats/series']);
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  expect(new Set(calls.map(url => url.searchParams.get('zone')))).toEqual(new Set([zone]));
  expect(screen.getByLabelText('3 weeks in a row')).toBeTruthy();
  expect(screen.getByLabelText(/^Goblet squat, 30 kg × 8 \(was 28 kg\), Estimated 1-rep max 38 kg \(was 35.5 kg\), Dec 22, 2026$/)).toBeTruthy();
  expect(screen.getByLabelText('Glutes, 22 sets, 2 above typical')).toBeTruthy();
  expect(screen.getByLabelText('Chest, 6 sets, 4 below typical')).toBeTruthy();
  await fireEvent.press(screen.getByTestId('a-back'));
  expect(screen.getByTestId('screen-stats')).toBeTruthy();
});

test('ranges show that period’s own totals; All uses the all-time block and draws no chart', async () => {
  await mount();
  await open();
  await fireEvent.press(await screen.findByTestId('a-trends-range-month'));
  expect(await screen.findByLabelText('This month: 10 workouts finished')).toBeTruthy();
  expect(screen.getByLabelText(/^Workouts finished, last 6 months\. Jul: 0, Aug: 5, .*Dec: 10\.$/)).toBeTruthy();
  await fireEvent.press(screen.getByTestId('a-trends-range-all'));
  expect(await screen.findByLabelText('All time: 47 workouts finished')).toBeTruthy();
  expect(screen.queryByTestId('a-trends-chart')).toBeNull();
});

test('first use shows an invitation, not zero charts, and one workout reads in the singular', async () => {
  const { state } = await mount({ kind: 'none' });
  await open();
  expect(await screen.findByTestId('a-trends-empty')).toBeTruthy();
  expect(screen.queryByTestId('a-trends-chart')).toBeNull();
  expect(screen.queryByTestId('a-trends-range')).toBeNull();
  await fireEvent.press(screen.getByTestId('a-back'));
  state.kind = 'one';
  await tab('Today');
  await open();
  expect(await screen.findByLabelText('This week: 1 workout finished')).toBeTruthy();
  expect(screen.getByLabelText('1 week in a row')).toBeTruthy();
  expect(screen.getByLabelText(/First logged$/)).toBeTruthy();
  expect(screen.getByTestId('a-trends-lift-value').props.children).toBe('38 kg');
});

test('offline first load explains itself and recovers; a later loss keeps the loaded numbers', async () => {
  const { state } = await mount({ appMode: 'basic' }); // Basic: Today has not already read the week
  await tab('Progress');
  await screen.findByTestId('a-progress-trends');
  state.offline = true;
  await open();
  expect(await screen.findByText('Can’t reach Form. Check your connection and try again.')).toBeTruthy();
  expect(screen.queryByTestId('a-trends-totals')).toBeNull();
  state.offline = false;
  await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByLabelText('This week: 2 workouts finished')).toBeTruthy();
  state.offline = true;
  await tab('Workout');
  await tab('Progress');
  expect(await screen.findByText('Couldn’t refresh. Showing your last loaded stats.')).toBeTruthy();
  expect(screen.getByLabelText('This week: 2 workouts finished')).toBeTruthy();
});

test('one failed section keeps the rest and retries alone', async () => {
  const { state, calls } = await mount();
  state.fail = '/records';
  await open();
  expect(await screen.findByLabelText('This week: 2 workouts finished')).toBeTruthy();
  expect(screen.getByLabelText('Glutes, 22 sets, 2 above typical')).toBeTruthy();
  state.fail = null;
  const before = calls.length;
  await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByTestId('a-record-set-3')).toBeTruthy();
  expect(calls.slice(before).map(url => url.pathname)).toEqual(['/v1/stats/records']);
});

test('failed totals leave records, movements and muscle groups in place and retry alone', async () => {
  const { state, calls } = await mount({ appMode: 'basic' }); // Basic: Today has not already read the week
  state.fail = '/series';
  await tab('Progress');
  await screen.findByTestId('a-progress-trends');
  await open();
  expect(await screen.findByTestId('a-record-set-3')).toBeTruthy();
  expect(screen.getByLabelText('Glutes, 22 sets, 2 above typical')).toBeTruthy();
  expect(screen.queryByTestId('a-trends-totals')).toBeNull();
  expect(screen.getByText('This week')).toBeTruthy();
  state.fail = null;
  const before = calls.length;
  await fireEvent.press(screen.getAllByRole('button', { name: 'Try again' })[0]!);
  expect(await screen.findByLabelText('This week: 2 workouts finished')).toBeTruthy();
  expect(calls.slice(before).map(url => url.pathname)).toEqual(['/v1/stats/series']);
});

test('an old empty answer never hides what the other sections just loaded', async () => {
  const { state } = await mount({ kind: 'none' });
  await open();
  await screen.findByTestId('a-trends-empty');
  state.kind = 'one'; state.fail = '/stats/series';
  await tab('Workout');
  await tab('Progress');
  expect(await screen.findByText('Couldn’t refresh. Showing your last loaded stats.')).toBeTruthy();
  expect(screen.getByTestId('a-record-set-1')).toBeTruthy();
  expect(screen.queryByTestId('a-trends-empty')).toBeNull();
});

test('Today says when its week could not be refreshed, and Retry reads it again', async () => {
  const { state } = await mount();
  await screen.findByText(/2 workouts finished/);
  state.offline = true;
  await tab('Workout'); await tab('Today');
  expect(await screen.findByText('Couldn’t refresh. Showing your last loaded stats.')).toBeTruthy();
  expect(screen.getByText(/2 workouts finished/)).toBeTruthy();
  state.offline = false; state.kind = 'one';
  await fireEvent.press(screen.getByRole('button', { name: 'Retry' }));
  expect(await screen.findByText(/1 workout finished/)).toBeTruthy();
  expect(screen.queryByText('Couldn’t refresh. Showing your last loaded stats.')).toBeNull();
});

test('a set confirmed after leaving the workout refreshes the week on Today', async () => {
  const { state } = await mount();
  await screen.findByText(/2 workouts finished/);
  await tab('Workout');
  await fireEvent.press(await screen.findByTestId('a-start'));
  await screen.findByTestId('a-workout-primary');
  await fireEvent.press(screen.getByTestId('a-workout-primary'));
  await tab('Today');
  await screen.findByText(/18 confirmed sets/);
  state.kind = 'one';
  await act(async () => { state.answerSet!(); });
  expect(await screen.findByText(/9 confirmed sets/)).toBeTruthy();
});

test('when the records changed between two pages, Show more throws every figure away and reads them all again', async () => {
  const best = (kg: number) => ({ ...trendRecords('one').items[0]!, setId: `set-${kg}`, weightKg: kg });
  let kept = Array.from({ length: 15 }, (_, i) => 40 + i); // 40 to 54 kg, each a record
  const statsRecords = jest.fn(async (_zone: string, before?: string) => {
    const list = [...kept].reverse(), from = before === undefined ? 0 : list.indexOf(Number(before.slice(4))) + 1;
    if (before !== undefined && !from) throw new ApiError(422, 'invalid_cursor', 'Gone');
    return { ...trendRecords(), version: list.join(), items: list.slice(from, from + 10).map(best), nextBefore: from + 10 < list.length ? `set-${list[from + 9]}` : null };
  });
  const series = trendSeries('week'), groups = trendGroups(), lift = trendLift('goblet-squat', 'one');
  const resources = { statsRecords,
    statsSeries: async () => ({ ...series, items: series.items.map((item, i) => i === 5 ? { ...item, confirmedSets: kept.length } : item) }),
    exerciseSeries: async () => ({ ...lift, items: [{ ...lift.items[0]!, heaviest: { ...lift.items[0]!.heaviest!, weightKg: kept.at(-1)! } }] }),
    movementGroupWeek: async () => ({ ...groups, items: groups.items.map(item => ({ ...item, confirmedSets: kept.length })) }) };
  const { result } = await renderHook(() => useTrends({ resources, visible: true, lifts: ['goblet-squat'], isCurrent: () => true, onUnauthenticated() {} }));
  await act(async () => {});
  const value = <T,>(remote: { status: string; value?: T }) => { expect(remote.status).toBe('ready'); return remote.value!; };
  const shown = () => ({ top: value(result.current.records).items[0]!.weightKg, week: value(result.current.series).items.at(-1)!.confirmedSets,
    group: value(result.current.groups).items[0]!.confirmedSets, lift: value(result.current.lift).items[0]!.heaviest!.weightKg });
  expect(shown()).toEqual({ top: 54, week: 15, group: 15, lift: 54 });
  kept = kept.filter(kg => kg !== 54); // removed on another device; the page boundary is still there
  await act(async () => { result.current.loadMoreRecords(); });
  expect(shown()).toEqual({ top: 53, week: 14, group: 14, lift: 53 });
  kept = kept.filter(kg => kg !== 44 && kg !== 53); // the boundary itself, and the best, were removed
  await act(async () => { result.current.loadMoreRecords(); });
  expect(shown()).toEqual({ top: 52, week: 12, group: 12, lift: 52 });
  // Unchanged records join as one list.
  await act(async () => { result.current.loadMoreRecords(); });
  expect(value(result.current.records).items.map(item => item.weightKg)).toEqual([...kept].reverse());
});

test('a phone clock ahead of the server never shows last week as this week, and it is read again within a minute', async () => {
  jest.useFakeTimers();
  try {
    let server = '2026-12-21'; // Sunday 23:59:30 for the server, Monday 00:00:30 on the phone
    const now = () => new Date('2026-12-28T05:00:30.000Z'), reads: string[] = [];
    const resources = { statsSeries: async () => { reads.push('series'); return weekOf(server); }, statsRecords: async () => { reads.push('records'); return trendRecords(); },
      exerciseSeries: async () => { reads.push('lift'); return trendLift('goblet-squat'); }, movementGroupWeek: async () => { reads.push('groups'); return { ...trendGroups(), week: server }; } };
    const { result } = await renderHook(() => useTrends({ resources, visible: true, week: true, lifts: ['goblet-squat'], isCurrent: () => true, onUnauthenticated() {},
      zone: () => 'America/New_York', now }));
    await act(async () => {});
    const sections = () => [result.current.series, result.current.week, result.current.records, result.current.groups, result.current.lift];
    expect(sections().map(x => x.status === 'error' ? x.error.code : x.status)).toEqual(Array(5).fill('other_period'));
    reads.length = 0;
    await act(async () => { jest.advanceTimersByTime(60_000); });
    expect(reads.sort()).toEqual(['groups', 'lift', 'records', 'series']); // still behind: asked once a minute, never in a loop
    expect(result.current.week.status).toBe('error');
    server = '2026-12-28';
    await act(async () => { jest.advanceTimersByTime(60_000); });
    expect(sections().map(x => x.status)).toEqual(Array(5).fill('ready'));
    reads.length = 0;
    await act(async () => { jest.advanceTimersByTime(180_000); });
    expect(reads).toEqual([]);
  } finally { jest.useRealTimers(); }
});

test('with a server that has no weekly totals, Today counts finished workouts from history and says so', async () => {
  const sets = [1, 2].map(setNumber => ({ id: `set-${setNumber}`, revision: 1, occurrenceId: 'occurrence', setNumber, status: setNumber === 1 ? 'confirmed' : 'voided',
    reps: 8, weightKg: 20, createdAt: at, updatedAt: at }));
  const done = (id: string, completedAt: string) => ({ id, revision: 2, planId: plan.id, planRevision: 1, status: 'completed', planSnapshot: plan, sets,
    startedAt: completedAt, completedAt, occurrences: [{ id: 'occurrence', itemId: 'item', exerciseId: 'goblet-squat', position: 0, target: plan.items[0] }] });
  await mount({ missing: true, history: [done('now', '2026-12-24T12:00:00.000Z'), done('before', '2026-12-16T12:00:00.000Z')] });
  expect(await screen.findByText(/1 workout finished/)).toBeTruthy();
  expect(screen.getByText(/1 confirmed set$/)).toBeTruthy();
  expect(screen.getByText('Counted on this phone from finished workouts only.')).toBeTruthy();
  await open();
  expect(await screen.findByText(/^Trends isn’t available from Form’s server yet/)).toBeTruthy();
});

test('Today shows the same weekly totals as Trends, not a sum over finished workouts', async () => {
  await mount();
  expect(await screen.findByText(/2 workouts finished/)).toBeTruthy();
  expect(screen.getByText(/18 confirmed sets/)).toBeTruthy();
  await open();
  expect(await screen.findByLabelText('This week: 2 workouts finished')).toBeTruthy();
});

test('left open past Sunday midnight, or carried to another zone, Trends drops the old period and reads again', async () => {
  jest.useFakeTimers();
  const listeners: ((state: string) => void)[] = [];
  const listen = AppState.addEventListener;
  AppState.addEventListener = ((_: string, run: (state: string) => void) => { listeners.push(run); return { remove() {} }; }) as never;
  try {
    let now = new Date('2026-12-28T04:59:00.000Z'), zone = 'America/New_York', hold = false, week = '2026-12-21'; // Sunday 23:59
    const reads: string[] = [];
    const answer = async <T,>(name: string, value: T): Promise<T> => { reads.push(`${name} ${zone}`); return hold ? new Promise<T>(() => undefined) : value; };
    const resources = { statsSeries: () => answer('series', weekOf(week)), statsRecords: () => answer('records', trendRecords()),
      exerciseSeries: () => answer('lift', trendLift('goblet-squat')), movementGroupWeek: () => answer('groups', { ...trendGroups(), week }) };
    const { result } = await renderHook(() => useTrends({ resources, visible: true, lifts: ['goblet-squat'], isCurrent: () => true, onUnauthenticated() {},
      zone: () => zone, now: () => now }));
    await act(async () => {});
    expect(result.current.series.status).toBe('ready');
    expect(reads).toHaveLength(4);
    await act(async () => { jest.advanceTimersByTime(60_000); });
    expect(reads).toHaveLength(4);
    now = new Date('2026-12-28T05:00:30.000Z'); hold = true; week = '2026-12-28';
    await act(async () => { jest.advanceTimersByTime(60_000); });
    expect(reads.slice(4).sort()).toEqual(['groups', 'lift', 'records', 'series'].map(name => `${name} America/New_York`)); // once each
    expect([result.current.series, result.current.records, result.current.groups, result.current.lift].map(x => x.status)).toEqual(Array(4).fill('loading'));
    hold = false; await act(async () => { result.current.refresh(); });
    expect(result.current.series.status).toBe('ready');
    zone = 'Asia/Tokyo'; hold = true; reads.length = 0;
    await act(async () => { listeners.at(-1)!('active'); });
    expect(result.current.series.status).toBe('loading');
    expect(reads.sort()).toEqual(['groups', 'lift', 'records', 'series'].map(name => `${name} Asia/Tokyo`));
    // Another day in the same week keeps the numbers on screen while it reads again.
    hold = false; await act(async () => { result.current.refresh(); });
    now = new Date('2026-12-29T16:00:00.000Z'); hold = true; reads.length = 0;
    await act(async () => { jest.advanceTimersByTime(60_000); });
    expect(reads).toHaveLength(4);
    expect(result.current.series.status).toBe('ready');
  } finally { AppState.addEventListener = listen; jest.useRealTimers(); }
});

test('returning to Trends rereads, so an edited or removed set cannot leave old totals', async () => {
  const { state } = await mount();
  await open();
  await screen.findByLabelText('This week: 2 workouts finished');
  await tab('Today');
  state.kind = 'one';
  await tab('Progress');
  expect(await screen.findByLabelText('This week: 1 workout finished')).toBeTruthy();
});

test('Basic leaves out the movement chart and metric choices', async () => {
  await mount({ appMode: 'basic', loadUnit: 'lb' });
  await open();
  expect(await screen.findByLabelText(/^Goblet squat, 66 lb × 8 \(was 61.5 lb\)/)).toBeTruthy();
  expect(screen.queryByTestId('a-trends-lift-chart')).toBeNull();
  expect(screen.queryByTestId('a-trends-metric-sets')).toBeNull();
  expect(within(screen.getByTestId('screen-trends')).getByTestId('a-trends-volume').props.children).toBe('6,658 lb total volume');
});

test('dates never shift with the phone zone, and bodyweight or unknown loads are never charted as zero', () => {
  expect(dayLabel('2026-11-02')).toBe('Nov 2, 2026');
  expect([periodLabel('2026-11-02', 'week'), periodLabel('2026-11-01', 'month'), periodLabel('2026-01-01', 'year')]).toEqual(['11/2', 'Nov', '2026']);
  const calves = trendLift('calf-raise');
  expect(liftMetrics(calves)).toEqual(['reps']);
  expect(liftPoints(calves, 'reps', 'lb')[0]).toMatchObject({ value: 12, text: '12 reps', record: false });
  expect(liftMetrics(trendLift('goblet-squat', 'none'))).toEqual([]);
  // 20 kg × 12 then 24 kg × 3: the heavier set is not also the best estimated maximum.
  const heavier = { ...trendLift('goblet-squat', 'one') };
  const best = { setId: 'set', date: '2026-12-22', reps: 3, weightKg: 24 };
  heavier.items = [{ ...heavier.items[0]!, heaviest: { ...best, isRecord: true }, e1rm: { ...best, e1rmKg: 26.4, isRecord: false } }];
  expect([liftPoints(heavier, 'heaviest', 'kg')[0]!.record, liftPoints(heavier, 'e1rm', 'kg')[0]!.record]).toEqual([true, false]);
  // Each best is dated by its own set: a workout resumed on the 22nd follows the one done on the 21st.
  const [point] = heavier.items;
  const resumed = { ...heavier, items: [point!, { ...point!, sessionId: 'later', heaviest: { ...best, date: '2026-12-21', weightKg: 40, isRecord: true } }] };
  expect(liftPoints(resumed, 'heaviest', 'kg').map(x => [x.date, x.text])).toEqual([['Dec 21, 2026', '40 kg'], ['Dec 22, 2026', '24 kg']]);
  // Loaded and bodyweight workouts: reps are offered, and the bodyweight day is no point on the load charts.
  const mixed = { ...heavier, items: [point!, { ...calves.items[3]!, sessionId: 'bodyweight' }] };
  expect(liftMetrics(mixed)).toEqual(['e1rm', 'heaviest', 'volume', 'reps']);
  expect(['heaviest', 'volume', 'reps'].map(metric => liftPoints(mixed, metric as 'reps', 'kg').length)).toEqual([1, 1, 2]);
  const unknown = trendSeries('week');
  unknown.items[5] = { ...unknown.items[5]!, volumeKg: null, coverage: { repetitionSets: 18, loadSets: 0, practiceSets: 0 } };
  expect(bars(unknown, 'volume', 'kg')[5]).toMatchObject({ value: null, text: '—' });
  expect(bars(trendSeries('year'), 'workouts', 'kg').map(bar => bar.label)).toEqual(['2025', '2026']);
  // A gain too small to see in this unit is not shown as "was 38 kg" beside 38 kg.
  const [tiny] = recordRows([{ exerciseId: 'x', date: '2026-11-02', sessionId: 's', setId: 'a', kind: 'e1rm', weightKg: 30, reps: 8, e1rmKg: 38.1, previousKg: 38 }], 'kg');
  expect(tiny!.e1rm).toEqual({ label: '38 kg', previous: '' });
});
