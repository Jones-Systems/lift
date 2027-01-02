import 'react-native-gesture-handler/jestSetup';
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils';
import React from 'react';
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo, AppState } from 'react-native';
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react-native';
import type { Account, AppMode, Plan } from '../../src/api/domain';
import { FormResources } from '../../src/api/resources';
import { createSourceTrainingResources } from '../../src/api/sourceTrainingResources';
import { ApiError, FormTransport } from '../../src/api/transport';
import { PC } from '../../src/features/progress/copy';
import { trendExercises, trendGroups, trendLift, trendRecords, trendsAnswer, trendSeries } from '../../src/features/progress/fixtures';
import { bars, dayLabel, liftMetrics, liftPoints, periodLabel, recordRows } from '../../src/features/progress/model';
import { useTrends } from '../../src/features/progress/useTrends';
import { FoundationProvider } from '../../src/features/shared/foundation';
import { TrainingSlot } from '../../src/features/training/TrainingSlot';

jest.mock('expo-crypto', () => ({
  randomUUID: () => require('node:crypto').randomUUID(),
  CryptoDigestAlgorithm: { SHA256: 'sha256' },
  digestStringAsync: async (algorithm: string, value: string) => require('node:crypto').createHash(algorithm).update(value).digest('hex'),
}));
// A set must be stored locally before the server can receive it and hold its reply.
const mockDevice = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'device-only', isAvailableAsync: async () => true,
  getItemAsync: async (key: string) => mockDevice.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => { mockDevice.set(key, value); },
  deleteItemAsync: async (key: string) => { mockDevice.delete(key); },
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

async function mount({ kind = 'full', appMode = 'advanced', loadUnit = 'kg', missing = false, history = [], groups, records }: {
  kind?: Kind; appMode?: AppMode; loadUnit?: 'kg' | 'lb'; missing?: boolean; history?: unknown[]; groups?: unknown; records?: unknown;
} = {}) {
  const state = { favorites: { revision: 0, order: [] as string[] }, loseReply: false, offline: false, today: '2026-12-25', kind, answerSet: null as (() => void) | null, reads: [] as string[] };
  const calls: URL[] = [];
  const api = new FormTransport('https://form.renderer.invalid', { async load() { return null; }, async save() {}, async clear() {} }, async (url, init) => {
    const target = new URL(String(url)), path = target.pathname;
    if (path.startsWith('/v1/stats/')) calls.push(target);
    if (!init?.method || init.method === 'GET') state.reads.push(path);
    if (state.offline) throw new Error('Synthetic network loss');
    if (path === '/v1/me/progress-favorites' && init?.method === 'PUT') {
      const { expectedRevision, order } = JSON.parse(String(init.body));
      if (expectedRevision !== state.favorites.revision)
        return new Response(JSON.stringify({ error: { code: 'stale_revision', message: 'stale' } }), { status: 409 });
      state.favorites = { revision: expectedRevision + 1, order };
      if (state.loseReply) throw new Error('Synthetic lost reply');
      return json(state.favorites);
    }
    if (path === '/v1/history') return json({ items: history, nextBefore: null });
    if (missing && path.startsWith('/v1/stats/')) return new Response(JSON.stringify({ error: { code: 'not_found', message: 'not_found' } }), { status: 404 });
    if (path === '/v1/stats') {
      const totals = trendSeries('week', state.kind).allTime;
      return json({ ...totals, byExercise: totals.confirmedSets ? [{ exerciseId: 'goblet-squat', confirmedSets: totals.confirmedSets, repetitions: totals.repetitions,
        volumeKg: totals.volumeKg, maxWeightKg: 30 }] : [], units: { load: 'kg', volume: 'kg-repetitions' }, includesActiveConfirmedSets: true });
    }
    if (path === '/v1/stats/trends') return json({ favorites: state.favorites, ...trendsAnswer({ kind: state.kind, bucket: target.searchParams.get('bucket') as 'week',
      exercise: target.searchParams.get('exercise') ?? undefined }), zone: target.searchParams.get('zone'), today: state.today, ...(groups ? { groups } : {}), ...(records ? { records } : {}) });
    if (path.endsWith('/cue-preferences')) return json({ exerciseId: 'goblet-squat', revision: 1, requiredConstraints: [], availableCues: [], kept: [], rejected: [], order: [], replacementRequested: [] });
    const session = { id: 'session', revision: 1, planId: plan.id, planRevision: 1, status: 'active', planSnapshot: plan, sets: [], startedAt: at, completedAt: null,
      occurrences: [{ id: 'occurrence', itemId: 'item', exerciseId: 'goblet-squat', position: 0, target: plan.items[0] }] };
    if (path === '/v1/workout-sessions' && init?.method === 'POST') return json({ started: true, session });
    if (path === '/v1/workout-sessions/active') return json({ session: history.find(item => (item as { status: string }).status === 'active') ?? null });
    if (path === '/v1/workout-sessions/session/sets') {
      await new Promise<void>(resolve => { state.answerSet = resolve; });
      const { expectedRevision: _, next, ...sent } = JSON.parse(String(init!.body));
      return json({ set: { ...sent, id: sent.id ?? 'logged', setNumber: next ? 1 : sent.setNumber,
        revision: 1, createdAt: at, updatedAt: at }, sessionRevision: 2 });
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
afterEach(async () => { await cleanup(); mockDevice.clear(); jest.useRealTimers(); });

test('Progress opens Trends with one request that names the phone zone', async () => {
  const { calls } = await mount();
  await tab('Progress'); await screen.findByTestId('a-progress-trends');
  calls.length = 0;
  await open();
  expect(await screen.findByLabelText('This week: 2 workouts finished')).toBeTruthy();
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  expect(calls.map(url => url.pathname + url.search)).toEqual([`/v1/stats/trends?${new URLSearchParams({ zone, bucket: 'week', count: '6', records: '10' })}`]);
  expect(screen.getByLabelText('3 weeks in a row')).toBeTruthy();
  expect(screen.getByLabelText(/^Goblet squat, 30 kg × 8 \(was 28 kg\), Estimated 1-rep max 38 kg \(was 35.5 kg\), Dec 22, 2026$/)).toBeTruthy();
  expect(screen.getByLabelText('Glutes, 22 sets, 2 above typical')).toBeTruthy();
  expect(screen.getByLabelText('Chest, 6 sets, 4 below typical')).toBeTruthy();
  await fireEvent.press(screen.getByTestId('a-back'));
  expect(screen.getByTestId('screen-stats')).toBeTruthy();
});

test.each<[string, 'full' | 'none']>([['with', 'full'], ['without', 'none']])('a muscle group added by a newer server, %s sets in the groups this app knows, does not hide Trends or deny the sets', async (_name, known) => {
  const week = trendGroups(known);
  await mount({ groups: { ...week, addedLater: 1, items: [...week.items, { group: 'core', confirmedSets: 4, status: 'below', intensity: 0.2 }] } });
  await open();
  expect(await screen.findByLabelText('This week: 2 workouts finished')).toBeTruthy();
  expect(screen.getByLabelText(known === 'full' ? 'Chest, 6 sets, 4 below typical' : 'Chest, 0 sets, 10 below typical')).toBeTruthy();
  expect(screen.queryByTestId('a-group-core')).toBeNull();
  expect(screen.queryByText('No sets logged this week yet.')).toBeNull();
});

test.each<[string, 'full' | 'none']>([['with', 'full'], ['without', 'none']])('a kind of record added by a newer server, %s records this app knows, is one line and does not hide Trends', async (_name, known) => {
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  const records = trendRecords(known);
  await mount({ records: { ...records, items: [...records.items, { setId: 'later', kind: 'most-reps', exerciseId: 'goblet-squat', reps: 20 }] } });
  await open();
  expect(await screen.findByTestId('a-records-newer')).toHaveTextContent('Update the app to see this');
  expect(screen.getByLabelText('This week: 2 workouts finished')).toBeTruthy();
  expect(screen.queryAllByLabelText(/^Goblet squat, 30 kg × 8/)).toHaveLength(known === 'full' ? 1 : 0);
  expect(screen.queryByText(PC.recordsEmpty)).toBeNull();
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

test('a range that did not load says so, keeps the rest, and Retry brings it', async () => {
  const { state } = await mount();
  await open(); await screen.findByLabelText('This week: 2 workouts finished');
  state.offline = true;
  await fireEvent.press(screen.getByTestId('a-trends-range-month'));
  expect(await screen.findByText('This part didn’t load.')).toBeTruthy();
  expect(screen.queryByTestId('a-trends-totals')).toBeNull(); // never last week's number under "This month"
  expect(screen.getByTestId('a-record-set-3')).toBeTruthy();
  state.offline = false;
  await fireEvent.press(screen.getByRole('button', { name: 'Retry' }));
  expect(await screen.findByLabelText('This month: 10 workouts finished')).toBeTruthy();
});

test('favorites lead the picker, move by button and held drag, and unstar in frequency order', async () => {
  const { state } = await mount();
  await open();
  const star = async (name: string) => fireEvent.press(await screen.findByRole('button', { name: 'Star ' + name }));
  await star('Calf raise');
  await star('Supported row');
  const ids = () => screen.getAllByTestId(/^a-favorite-/).map(x => x.props.testID.slice('a-favorite-'.length));
  expect(ids()).toEqual(['calf-raise', 'supported-row', 'goblet-squat']);
  await fireEvent.press(screen.getByRole('button', { name: 'Move up, Supported row' }));
  expect(ids()).toEqual(['supported-row', 'calf-raise', 'goblet-squat']);
  await fireEvent.press(screen.getByRole('button', { name: 'Move down, Supported row' }));
  expect(state.favorites.order).toEqual(['calf-raise', 'supported-row']);
  for (const [id, y] of [['calf-raise', 0], ['supported-row', 140]] as const)
    await fireEvent(screen.getByTestId('a-pinned-' + id), 'layout', { nativeEvent: { layout: { y, height: 140 } } });
  await act(async () => { fireGestureHandler(getByGestureTestId('favorite-drag-calf-raise'), [{ translationY: 150 }]); });
  expect(state.favorites.order).toEqual(['supported-row', 'calf-raise']);
  await fireEvent.press(screen.getByRole('button', { name: 'Unstar Supported row' }));
  expect(ids()).toEqual(['calf-raise', 'goblet-squat', 'supported-row']);
  expect(screen.getByTestId('a-trends-lift-goblet-squat')).toBeChecked();
});

test('Basic keeps confirmed stars offline and re-reads a conflict or a lost reply without overwriting another phone', async () => {
  const { state } = await mount({ appMode: 'basic' });
  state.favorites = { revision: 3, order: ['supported-row'] };
  await open();
  state.offline = true;
  await fireEvent.press(await screen.findByLabelText('Unstar Supported row'));
  expect(await screen.findByText(/Couldn’t confirm the change/)).toBeTruthy();
  expect(screen.getByLabelText('Unstar Supported row')).toBeTruthy();
  state.offline = false;
  state.favorites = { revision: 4, order: ['calf-raise'] };
  await fireEvent.press(screen.getByLabelText('Star Goblet squat'));
  expect(await screen.findByText(/changed on another device/)).toBeTruthy();
  expect(await screen.findByLabelText('Unstar Calf raise')).toBeTruthy();
  state.loseReply = true;
  await fireEvent.press(screen.getByLabelText('Star Goblet squat'));
  expect(await screen.findByLabelText('Unstar Goblet squat')).toBeTruthy();
  expect(state.favorites).toEqual({ revision: 5, order: ['calf-raise', 'goblet-squat'] });
});

test('another movement is asked for and charted', async () => {
  const { calls } = await mount();
  await open(); await fireEvent.press(await screen.findByTestId('a-trends-lift-calf-raise'));
  await act(async () => {});
  expect(calls.at(-1)!.searchParams.get('exercise')).toBe('calf-raise');
  expect(screen.getByText('Most reps')).toBeTruthy();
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

test('a saved set does not download the history again behind the open workout; leaving the workout does', async () => {
  const { state } = await mount();
  await tab('Workout');
  await fireEvent.press(await screen.findByTestId('a-start'));
  await fireEvent.press(await screen.findByTestId('a-workout-primary'));
  await waitFor(() => expect(state.answerSet).not.toBeNull());
  state.reads = [];
  await act(async () => { state.answerSet!(); });
  await waitFor(() => expect(state.reads).toContain('/v1/stats'));
  await act(async () => {});
  expect(state.reads).toEqual(['/v1/stats']);
  for (const name of ['Today', 'Progress']) {
    state.reads = [];
    await tab(name); await act(async () => {});
    expect(state.reads.filter(path => path === '/v1/history')).toHaveLength(1);
    await tab('Workout');
  }
});

test('Show more replaces every figure with one newer answer, so a set removed meanwhile is gone everywhere', async () => {
  const best = (kg: number) => ({ ...trendRecords('one').items[0]!, setId: `set-${kg}`, weightKg: kg });
  let kept = Array.from({ length: 15 }, (_, i) => 40 + i); // 40 to 54 kg, each a record
  const trends = jest.fn(async ({ records }: { records: number }) => {
    const answer = trendsAnswer({ kind: 'one' }), sets = kept.length, lift = answer.exercise!;
    return { ...answer, series: { ...answer.series, items: answer.series.items.map((item, i) => i === 5 ? { ...item, confirmedSets: sets } : item) },
      records: { ...answer.records, items: [...kept].reverse().slice(0, records).map(best), hasMore: sets > records },
      groups: { ...answer.groups, items: answer.groups.items.map(item => ({ ...item, confirmedSets: sets })) },
      exercise: { ...lift, items: [{ ...lift.items[0]!, heaviest: { ...lift.items[0]!.heaviest!, weightKg: kept.at(-1)! } }] } };
  });
  const { result } = await renderHook(() => useTrends({ resources: { trends }, shown: 'trends', isCurrent: () => true, onUnauthenticated() {}, zone: () => 'America/New_York' }));
  await act(async () => {});
  const figures = () => { const x = result.current.trends; if (x.status !== 'ready') throw new Error(x.status);
    return [x.value.records.items.length, x.value.records.items[0]!.weightKg, x.value.exercise!.items[0]!.heaviest!.weightKg, x.value.series.items.at(-1)!.confirmedSets, x.value.groups.items[0]!.confirmedSets]; };
  expect(figures()).toEqual([10, 54, 54, 15, 15]);
  kept = kept.filter(kg => kg < 53); // the two best were removed on another device
  await act(async () => { result.current.showMoreRecords(); });
  expect(figures()).toEqual([13, 52, 52, 13, 13]);
  expect(trends).toHaveBeenCalledTimes(2);
});

test('Today shows the same weekly totals as Trends, not a sum over finished workouts', async () => {
  await mount();
  expect(await screen.findByText(/2 workouts finished/)).toBeTruthy();
  expect(screen.getByText(/18 confirmed sets/)).toBeTruthy();
  await open();
  expect(await screen.findByLabelText('This week: 2 workouts finished')).toBeTruthy();
});

test('while the server is still in last week, no range shows its numbers as current, and it is asked every minute until it agrees', async () => {
  jest.useFakeTimers();
  try {
    let today = '2026-12-27', fail = false, reads = 0; // Sunday 23:59:30 for the server, Monday 00:00:30 on the phone
    const trends = async ({ bucket }: { bucket: 'week' | 'month' | 'year' }) => { reads++; if (fail) throw new ApiError(0, 'network_unavailable', 'Offline'); return { ...trendsAnswer({ bucket }), today }; };
    const { result } = await renderHook(() => useTrends({ resources: { trends }, shown: 'trends', isCurrent: () => true, onUnauthenticated() {},
      zone: () => 'America/New_York', now: () => new Date('2026-12-28T05:00:30.000Z') }));
    await act(async () => {});
    const state = () => { const x = result.current.trends; return x.status === 'error' ? x.error.code : x.status; };
    expect(state()).toBe('other_period');
    await act(async () => { result.current.selectRange('month'); }); // the streak on this range is last week's too
    expect(state()).toBe('other_period');
    fail = true; reads = 0;
    await act(async () => { jest.advanceTimersByTime(60_000); });
    expect([state(), reads]).toEqual(['other_period', 1]);
    fail = false;
    await act(async () => { jest.advanceTimersByTime(60_000); });
    expect([state(), reads]).toEqual(['other_period', 2]); // one failed read does not end the asking
    today = '2026-12-28';
    await act(async () => { jest.advanceTimersByTime(60_000); });
    expect(state()).toBe('ready');
    await act(async () => { jest.advanceTimersByTime(180_000); });
    expect(reads).toBe(3);
  } finally { jest.useRealTimers(); }
});

test('Today explains a week the server does not agree on, instead of leaving it out, and Retry reads it again', async () => {
  const { state } = await mount(); await screen.findByText(/2 workouts finished/);
  state.today = '2026-12-20';
  await tab('Workout'); await tab('Today');
  expect(await screen.findByText(/^This phone’s date doesn’t match Form’s/)).toBeTruthy();
  expect(screen.queryByText(/workouts finished/)).toBeNull();
  state.today = '2026-12-25';
  await fireEvent.press(screen.getByRole('button', { name: 'Retry' }));
  expect(await screen.findByText(/2 workouts finished/)).toBeTruthy();
});

test('left open past Sunday midnight, or carried to another zone, the old answer goes and a new one is read', async () => {
  jest.useFakeTimers();
  try {
    let now = new Date('2026-12-28T04:59:00.000Z'), zone = 'America/New_York', today = '2026-12-27', hold = false, reads = 0; // Sunday 23:59
    const trends = async (query: { zone: string }) => { reads++; return hold ? new Promise<never>(() => undefined) : { ...trendsAnswer(), today, zone: query.zone }; };
    const { result } = await renderHook(() => useTrends({ resources: { trends }, shown: 'trends', isCurrent: () => true, onUnauthenticated() {}, zone: () => zone, now: () => now }));
    await act(async () => {});
    await act(async () => { jest.advanceTimersByTime(120_000); });
    expect([result.current.trends.status, reads]).toEqual(['ready', 1]);
    now = new Date('2026-12-28T05:00:30.000Z'); hold = true;
    await act(async () => { jest.advanceTimersByTime(60_000); });
    expect([result.current.trends.status, reads]).toEqual(['loading', 2]);
    today = '2026-12-28'; hold = false; await act(async () => { result.current.refresh(); });
    expect(result.current.trends.status).toBe('ready');
    zone = 'Asia/Tokyo'; hold = true;
    await act(async () => { jest.advanceTimersByTime(60_000); });
    expect(result.current.trends.status).toBe('loading');
    hold = false; await act(async () => { result.current.refresh(); });
    now = new Date('2026-12-29T16:00:00.000Z'); hold = true; reads = 0; // another day in the same week keeps the numbers on screen
    await act(async () => { jest.advanceTimersByTime(60_000); });
    expect([result.current.trends.status, reads]).toEqual(['ready', 1]);
  } finally { jest.useRealTimers(); }
});

test('with a server that has no Trends, Today and Trends say so and nothing is counted from a partial history', async () => {
  const done = (id: string, completedAt: string) => ({ id, revision: 2, planId: plan.id, planRevision: 1, status: 'completed', planSnapshot: plan, sets: [],
    startedAt: completedAt, completedAt, occurrences: [{ id: 'occurrence', itemId: 'item', exerciseId: 'goblet-squat', position: 0, target: plan.items[0] }] });
  await mount({ missing: true, history: [done('newer', '2026-12-20T12:00:00.000Z')] }); // a workout begun earlier and finished this week is on a later page
  expect(await screen.findByText(/^Trends isn’t available from Form’s server yet/)).toBeTruthy();
  expect(screen.queryByText(/workouts? finished/)).toBeNull();
  await tab('Progress');
  expect(await screen.findByTestId('a-progress-stat')).toBeTruthy();
  expect(screen.queryByText('Last 4 weeks')).toBeNull();
  await fireEvent.press(screen.getByTestId('a-progress-trends'));
  expect(await screen.findByText(/^Trends isn’t available from Form’s server yet/)).toBeTruthy();
});

test('the last 4 weeks on Progress are the server’s, whatever part of the history is loaded', async () => {
  await mount();
  await tab('Progress');
  expect(await screen.findByLabelText('Workouts finished per week. Week of Nov 30: 0, Week of Dec 7: 3, Week of Dec 14: 4, Week of Dec 21: 2.')).toBeTruthy();
});

test('a new range, more records, another movement and a failed refresh are said aloud; opening the page says only its title', async () => {
  const said = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {});
  const focus = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent').mockImplementation(() => {});
  try {
    const { state } = await mount();
    await tab('Progress'); await screen.findByTestId('a-progress-trends'); await act(async () => {});
    said.mockClear();
    await open(); await screen.findByLabelText('This week: 2 workouts finished');
    await waitFor(() => expect((focus.mock.calls.at(-1)![0] as unknown as { props: { testID: string } }).props.testID).toBe('a-trends-title'));
    expect(said).not.toHaveBeenCalled();
    const heard = async (press: string, text: string) => { said.mockClear(); await fireEvent.press(screen.getByTestId(press)); await waitFor(() => expect(said.mock.calls).toEqual([[text]])); };
    await heard('a-trends-range-month', 'This month: 10 workouts finished');
    await heard('a-trends-lift-calf-raise', 'Showing Calf raise');
    state.offline = true;
    await heard('a-trends-range-week', 'Couldn’t refresh. Showing your last loaded stats.');
  } finally { said.mockRestore(); focus.mockRestore(); }
});

test('each choice says what it answers', async () => {
  await mount(); await open(); await screen.findByLabelText('This week: 2 workouts finished');
  for (const name of ['Week, Period', 'Workouts, Chart', 'Heaviest, Measure']) expect(screen.getByRole('radio', { name })).toBeTruthy();
  expect(screen.getByRole('checkbox', { name: 'Goblet squat, Movement' })).toBeTruthy();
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

test('going back from a record’s workout keeps the choices made on Trends', async () => {
  await mount();
  await open();
  await fireEvent.press(await screen.findByTestId('a-trends-metric-sets'));
  await fireEvent.press(screen.getAllByTestId(/^a-record-/)[0]!); await act(async () => {});
  expect(screen.queryByTestId('screen-trends')).toBeNull();
  await fireEvent.press(screen.getByTestId('a-back')); await act(async () => {});
  expect(screen.getByTestId('a-trends-metric-sets')).toBeChecked();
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
