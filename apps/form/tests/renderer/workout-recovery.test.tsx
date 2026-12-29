import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import type { Account, PerformedSet, Plan, WorkoutSession } from '../../src/api/domain';
import { FormResources } from '../../src/api/resources';
import { createSourceTrainingResources } from '../../src/api/sourceTrainingResources';
import { FormTransport } from '../../src/api/transport';
import { FoundationProvider } from '../../src/features/shared/foundation';
import { startGuide, targetLoad } from '../../src/features/shared/copy';
import { TC } from '../../src/features/training/copy';
import { TrainingSlot } from '../../src/features/training/TrainingSlot';

jest.mock('expo-crypto', () => ({
  randomUUID: () => require('node:crypto').randomUUID(),
  CryptoDigestAlgorithm: { SHA256: 'sha256' },
  digestStringAsync: async (algorithm: string, value: string) => require('node:crypto').createHash(algorithm).update(value).digest('hex'),
}));
let mockScreenFailed = false, mockStorageFull = false;
let mockCrashWorkout: () => void;
jest.mock('../../src/features/training/WorkoutScreen', () => {
  const { useReducer } = jest.requireActual<typeof import('react')>('react');
  const actual = jest.requireActual<typeof import('../../src/features/training/WorkoutScreen')>('../../src/features/training/WorkoutScreen');
  return { ...actual, WorkoutScreen: (props: React.ComponentProps<typeof actual.WorkoutScreen>) => {
    const [, draw] = useReducer((i: number) => i + 1, 0);
    mockCrashWorkout = draw;
    if (mockScreenFailed) throw new Error('Synthetic workout failure');
    return <actual.WorkoutScreen {...props} />;
  } };
});
const mockDevice = new Map<string, string>();
/** Workouts with stored sets, without each account's list of them. */
const storedSets = () => [...mockDevice.keys()].filter(key => key.startsWith('form.workout.pending-sets.v1.')).length;
jest.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'device-only',
  isAvailableAsync: async () => true,
  getItemAsync: async (key: string) => mockDevice.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => { if (mockStorageFull) throw new Error('Storage full'); mockDevice.set(key, value); },
  deleteItemAsync: async (key: string) => { mockDevice.delete(key); },
}));
afterEach(async () => { await cleanup(); mockDevice.clear(); mockStorageFull = mockScreenFailed = false; });

const at = '2026-01-02T12:00:00.000Z';
const account = (accountId: string): Account => ({
  accountId, appAccountToken: 'synthetic-token',
  onboarding: { revision: 1, status: 'completed', completedAt: at, step: 'review', answers: {}, preferences: {} },
  profile: { revision: 2, name: 'Sam', age: null, heightCm: null, weightKg: null, trainingBackground: null, goals: ['stronger'], injuryHistory: '' },
  preferences: { revision: 3, appMode: 'basic', mascot: 'none', animationStyle: 'short', loadUnit: 'kg', heightUnit: 'cm',
    coachVoice: 'calm', communication: 'concise', trainingDaysPerWeek: 3, sessionMinutes: 30, equipment: ['dumbbells'], remindersEnabled: false },
});
const plan: Plan = {
  id: 'plan', revision: 4, name: 'Morning session', minutes: 30, archived: false, createdAt: at, updatedAt: at,
  items: [{ id: 'item', exerciseId: 'row', setTarget: 3, repMin: 6, repMax: 8, targetKg: 10 }],
};
const savedSet = (setNumber: number, reps = 8): PerformedSet =>
  ({ id: `set-${setNumber}`, occurrenceId: 'occ', setNumber, reps, weightKg: 10, status: 'confirmed', createdAt: at, updatedAt: at, revision: 1 });

type Call = { route: string; key: string | null; body: Record<string, unknown> };
/** One synthetic server that keeps receipts by key, like the API. `lose` drops the reply before or after the write applies. */
function server(unset = false, earlier: WorkoutSession[] = []) {
  const target = { ...plan.items[0]!, ...(unset && { targetKg: 0 }) };
  let session: WorkoutSession = { id: 'session', revision: 3, planId: plan.id, planRevision: plan.revision, status: 'active',
    planSnapshot: { ...plan, items: [target] }, occurrences: [{ id: 'occ', itemId: 'item', exerciseId: 'row', position: 0, target }],
    sets: unset ? [] : [savedSet(1)], startedAt: at, completedAt: null };
  const receipts = new Map<string, unknown>(), writes: Call[] = [];
  const state = { lose: null as null | 'request' | 'reply', writes, get session() { return session; } };
  const json = (value: unknown, status = 200) => {
    const text = JSON.stringify(value), response = new Response(text, { status });
    response.json = async () => JSON.parse(text);
    return response;
  };
  const apply = ({ route, body }: Call) => {
    session = { ...session, revision: session.revision + 1 };
    if (route.endsWith('/complete')) return session = { ...session, status: 'completed', completedAt: at };
    const { next: _, ...fields } = body;
    const set = { ...savedSet(session.sets.length + 1), ...fields } as PerformedSet;
    session = { ...session, sets: [...session.sets, set] };
    return { set, sessionRevision: session.revision };
  };
  const fetcher = async (url: unknown, init?: RequestInit) => {
    const route = `${init?.method} ${new URL(String(url)).pathname}`;
    if (route === 'GET /v1/history') return json({ items: [session, ...earlier], nextBefore: null });
    if (route === 'GET /v1/workout-sessions/active') return json({ session: session.status === 'active' ? session : null });
    if (route === 'GET /v1/stats') return json({ completedSessions: 0, confirmedSets: 0, repetitions: 0, volumeKg: 0, byExercise: [],
      units: { load: 'kg', volume: 'kg-repetitions' }, includesActiveConfirmedSets: true });
    if (route === 'GET /v1/workout-sessions/session') return json(session);
    if (init?.method !== 'POST' || !route.includes('/v1/workout-sessions/session/')) throw new Error(`Unexpected request ${route}`);
    const call = { route, key: new Headers(init.headers).get('Idempotency-Key'), body: JSON.parse(String(init.body)) };
    writes.push(call);
    if (state.lose === 'request') throw new Error('Synthetic lost request');
    if (!receipts.has(call.key!)) {
      if (call.route.endsWith('/complete') && call.body.expectedRevision !== session.revision) return json({ error: { code: 'stale_revision', message: 'Changed' } }, 409);
      receipts.set(call.key!, apply(call));
    }
    if (state.lose === 'reply') throw new Error('Synthetic lost reply');
    return json(receipts.get(call.key!), 201);
  };
  return Object.assign(state, { fetcher: fetcher as typeof fetch });
}

/** A fresh app process over the same device storage, signed in as `accountId`, resuming the open workout. */
async function openWorkout(backend: ReturnType<typeof server>, accountId = 'account-1', loadLabel = 'kg') {
  const api = new FormTransport('https://form.renderer.invalid', { async load() { return null; }, async save() {}, async clear() {} }, backend.fetcher);
  const auth = api.captureAuthContext(), resources = new FormResources(api);
  // Load the source port statically to keep FormResources' dynamic import out of Jest.
  resources.sourceTraining = async () => createSourceTrainingResources(api.request.bind(api), () => {
    if (!auth.isCurrent()) throw new Error('Expired synthetic session');
  });
  const view = await render(<TrainingSlot account={account(accountId)} resources={resources} appMode="basic" sessionGeneration="first"
    isCurrentSession={auth.isCurrent} plans={[plan]} storedPlans={[plan]} activePlan={plan}
    exercises={[{ id: 'row', name: loadLabel === 'Whole bar' ? 'Barbell row' : 'Dumbbell row', loadLabel, retired: false, provenance: {}, requiredConstraints: [], cues: [] }]}
    entitlements={null} openAccount={() => {}} openPlans={() => {}} openPlan={() => {}} openCues={() => {}} openSettings={() => {}}
    savedFirstPlanDestination={() => null} reload={async () => {}} />, {
    wrapper: ({ children }: React.PropsWithChildren) => <FoundationProvider reduceMotion>{children}</FoundationProvider>,
  });
  await fireEvent.press(await screen.findByRole('button', { name: 'Resume workout', disabled: false }));
  await screen.findByTestId('screen-workout');
  await settle();
  return view;
}
const settle = () => act(async () => { for (let i = 0; i < 5; i++) await new Promise(resolve => setImmediate(resolve)); });
const press = async (id: string) => { await fireEvent.press(screen.getByTestId(id)); await settle(); };
const disabled = (id: string) => screen.getByTestId(id).props.accessibilityState?.disabled === true;
const sets = (backend: ReturnType<typeof server>) => backend.writes.filter(call => call.route.endsWith('/sets'));

test('after a lost finish reply, Keep going holds logging and editing, keeps the entry and offers the same finish again', async () => {
  const backend = server();
  await openWorkout(backend);
  await fireEvent.press(screen.getByRole('button', { name: 'Increase Reps' }));
  backend.lose = 'request';
  await press('a-workout-finish');
  await press('a-finish-confirm');
  await fireEvent.press(screen.getByRole('button', { name: TC.keepGoing }));
  await settle();

  // Pressing on cannot lose the nine reps that were entered.
  await press('a-workout-primary');
  expect(screen.queryByText(/^9$|\b9 reps/)).toBeTruthy();
  expect(screen.getByText(TC.finishUnknown)).toBeTruthy();
  expect(disabled('a-workout-primary')).toBe(true);
  expect(screen.getByText(TC.notLogged('9 reps · 10 kg'))).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Increase Reps' })).toBeNull();
  await press('a-setlog-1');
  expect(screen.queryByTestId('a-edit-set')).toBeNull();
  expect(sets(backend)).toHaveLength(0);

  // The readback cannot disprove the finish, so the hold and the entry stay.
  await press('a-finish-check');
  expect(disabled('a-workout-primary')).toBe(true);
  expect(screen.getByText(TC.notLogged('9 reps · 10 kg'))).toBeTruthy();

  backend.lose = null;
  await press('a-finish-retry');
  const [first, second] = backend.writes;
  expect(backend.writes).toHaveLength(2);
  expect(second).toEqual(first);
  expect(backend.session.status).toBe('completed');
  expect(screen.queryByTestId('screen-workout')).toBeNull();
});

test('a finish the server definitely rejects gives the entry back to log', async () => {
  const backend = server(), send = backend.fetcher;
  backend.fetcher = (async (url: unknown, init?: RequestInit) => String(url).endsWith('/complete')
    ? new Response(JSON.stringify({ error: { code: 'invalid_completion', message: 'Not yet' } }), { status: 422 }) : send(url as string, init)) as typeof fetch;
  await openWorkout(backend);
  await fireEvent.press(screen.getByRole('button', { name: 'Increase Reps' }));
  await press('a-workout-finish');
  await press('a-finish-confirm');
  await fireEvent.press(screen.getByRole('button', { name: TC.keepGoing }));
  await settle();
  expect(disabled('a-workout-primary')).toBe(false);
  await press('a-workout-primary');
  expect(sets(backend).map(call => call.body.reps)).toEqual([9]);
});

for (const lose of ['request', 'reply'] as const) {
  test(`a set whose ${lose} was lost is saved exactly once after the app is killed and the workout reopened`, async () => {
    const backend = server();
    await openWorkout(backend);
    backend.lose = lose;
    await press('a-workout-primary');
    expect(screen.getByText(TC.setUnknown(2))).toBeTruthy();
    const original = sets(backend)[0]!;
    expect(original.body).toEqual({ occurrenceId: 'occ', reps: 8, weightKg: 10, status: 'confirmed', next: true, id: original.key });
    await cleanup();
    expect(storedSets()).toBe(1);

    // Someone else signing in on this device neither sees nor sends it.
    backend.lose = null;
    await openWorkout(backend, 'account-2');
    expect(screen.queryByText(TC.saving)).toBeNull();
    expect(screen.queryByText(TC.setUnknown(2))).toBeNull();
    expect(sets(backend)).toHaveLength(1);
    await cleanup();
    expect(storedSets()).toBe(1);

    await openWorkout(backend);
    for (const call of sets(backend)) expect(call).toEqual(original);
    expect(sets(backend)).toHaveLength(lose === 'request' ? 2 : 1);
    expect(backend.session.sets.map(set => set.setNumber)).toEqual([1, 2]);
    expect(screen.getByTestId('a-setlog-2')).toBeTruthy();
    expect(screen.queryByText(TC.setUnknown(2))).toBeNull();
    expect(storedSets()).toBe(0);
  });
}

test('an unset weight asks the person to find one and says how, until the first set is saved', async () => {
  expect(targetLoad(0, 'kg', 'Each dumbbell')).toBe('choose your weight');
  expect(targetLoad(0, 'lb', 'Band')).toBe('choose your band');
  expect(targetLoad(0, 'kg', 'Bodyweight; added weight')).toBe('body weight');
  expect(targetLoad(10, 'kg', 'Each dumbbell')).toBe('10 kg');
  await openWorkout(server(true));
  expect(screen.getByTestId('a-workout-target')).toHaveTextContent(/choose your weight/);
  expect(screen.getByTestId('a-workout-start-guide')).toHaveTextContent(startGuide('weight', 6, 8));
  await press('a-workout-primary');
  expect(screen.getByTestId('a-workout-start-guide')).toBeTruthy(); // 0 kg is not a chosen weight, so nothing was saved
  await fireEvent.press(screen.getByRole('button', { name: 'Increase Weight, kg' }));
  await press('a-workout-primary');
  expect(screen.queryByTestId('a-workout-start-guide')).toBeNull();
});

function returningWorkout(days: number, weightKg: number) {
  const finished = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
  const target = { ...plan.items[0]!, targetKg: 0 };
  const before: WorkoutSession = { id: 'before', revision: 5, planId: plan.id, planRevision: plan.revision, status: 'completed',
    planSnapshot: { ...plan, items: [target] }, occurrences: [{ id: 'old', itemId: 'item', exerciseId: 'row', position: 0, target }],
    sets: [1, 2, 3].map(n => ({ ...savedSet(n, 7), id: `old-${n}`, occurrenceId: 'old', weightKg })), startedAt: finished, completedAt: finished };
  return server(true, [before]);
}

test('the next workout fills in last time and says so, and the first set can be saved as it stands', async () => {
  const backend = returningWorkout(3, 20);
  await openWorkout(backend);
  expect(screen.getByTestId('a-workout-next')).toHaveTextContent('Last time: 20 kg for 7, 7, 7 reps. Use 20 kg again and add a rep to any set below 8.');
  expect(screen.queryByTestId('a-workout-start-guide')).toBeNull();
  await press('a-workout-primary');
  expect(sets(backend)[0]!.body).toMatchObject({ reps: 8, weightKg: 20 });
});

test('after a break the workout and saved set both respect the empty bar', async () => {
  const backend = returningWorkout(43, 22.5);
  await openWorkout(backend, 'account-1', 'Whole bar');
  expect(screen.getByTestId('a-workout-next')).toHaveTextContent('Last time: 22.5 kg for 7, 7, 7 reps. After the break, start at 20 kg and see how you feel.');
  await press('a-workout-primary');
  expect(sets(backend)[0]!.body).toMatchObject({ reps: 6, weightKg: 20 });
});

test.each([false, true])('Start tapped before history loads still opens the workout that is due (all movements replaced: %s)', async edited => {
  const week = [1, 2].map(place => ({ ...plan, id: `w${place}`, name: `Full body ${place === 1 ? 'A' : 'B'}`,
    items: [{ ...plan.items[0]!, id: `starter-w${place}of2-row` }] }));
  const [first, second] = week as [Plan, Plan];
  const finished: WorkoutSession = { id: 'done', revision: 5, planId: first.id, planRevision: first.revision, status: 'completed', planSnapshot: first,
    occurrences: [{ id: 'occ', itemId: first.items[0]!.id, exerciseId: 'row', position: 0, target: first.items[0]! }], sets: [savedSet(1)], startedAt: at, completedAt: at };
  const currentWeek = edited ? week.map(p => ({ ...p, items: p.items.map(item => ({ ...item, id: 'replacement' })) })) : week;
  let arrive = () => {};
  const loaded = new Promise<void>(resolve => { arrive = resolve; });
  const reply = (value: unknown) => { const response = new Response(JSON.stringify(value)); response.json = async () => value; return response; };
  const fetcher = async (url: unknown) => {
    if (new URL(String(url)).pathname === '/v1/workout-sessions/active') return reply({ session: null });
    if (new URL(String(url)).pathname !== '/v1/history') return reply({ completedSessions: 1, confirmedSets: 1, repetitions: 8, volumeKg: 80, byExercise: [],
      units: { load: 'kg', volume: 'kg-repetitions' }, includesActiveConfirmedSets: true });
    await loaded;
    return reply({ items: [finished], nextBefore: null });
  };
  const api = new FormTransport('https://form.renderer.invalid', { async load() { return null; }, async save() {}, async clear() {} }, fetcher as typeof fetch);
  const auth = api.captureAuthContext(), resources = new FormResources(api);
  resources.sourceTraining = async () => createSourceTrainingResources(api.request.bind(api), () => {});
  await render(<TrainingSlot account={account('account-1')} resources={resources} appMode="basic" sessionGeneration="first"
    isCurrentSession={auth.isCurrent} plans={currentWeek} storedPlans={currentWeek} activePlan={currentWeek[0]!}
    exercises={[{ id: 'row', name: 'Dumbbell row', loadLabel: 'kg', retired: false, provenance: {}, requiredConstraints: [], cues: [] }]}
    entitlements={null} openAccount={() => {}} openPlans={() => {}} openPlan={() => {}} openCues={() => {}} openSettings={() => {}}
    savedFirstPlanDestination={() => null} reload={async () => {}} />, {
    wrapper: ({ children }: React.PropsWithChildren) => <FoundationProvider reduceMotion>{children}</FoundationProvider>,
  });
  await settle();
  await press('a-today-primary');
  expect(screen.getByTestId('a-start')).toBeDisabled();
  arrive(); await settle();
  expect(screen.getByTestId('a-start')).toBeEnabled();
  const chosen = (id: string) => { const state = screen.getByTestId(`a-start-plan-${id}`).props.accessibilityState; return state?.selected ?? state?.checked; };
  expect([chosen(first.id), chosen(second.id)]).toEqual([false, true]);
});

test('recovering the workout screen leaves a pending set with its original key and owner', async () => {
  const backend = server();
  await openWorkout(backend);
  backend.lose = 'request';
  await press('a-workout-primary');
  const original = sets(backend)[0]!;
  expect(storedSets()).toBe(1);
  mockScreenFailed = true;
  await act(async () => { mockCrashWorkout(); });
  expect(screen.getByTestId('screen-recovery')).toBeTruthy();
  expect(screen.queryByText(/Synthetic workout failure/)).toBeNull();
  expect(storedSets()).toBe(1);
  mockScreenFailed = false;
  await press('a-recovery-retry');
  expect(screen.getByTestId('screen-workout')).toBeTruthy();
  expect(screen.getByText(TC.setUnknown(2))).toBeTruthy();
  backend.lose = null;
  await fireEvent.press(screen.getByRole('button', { name: 'Try again, set 2' })); await settle();
  expect(sets(backend)).toEqual([original, original]);
  expect(backend.session.sets.map(set => set.setNumber)).toEqual([1, 2]);
  expect(storedSets()).toBe(0);
});

test('recovering the workout screen also keeps a set held only in memory', async () => {
  const backend = server();
  await openWorkout(backend);
  mockStorageFull = true;
  await press('a-workout-primary');
  expect(storedSets()).toBe(0);
  expect(sets(backend)).toHaveLength(0);
  mockScreenFailed = true;
  await act(async () => { mockCrashWorkout(); });
  expect(screen.getByTestId('screen-recovery')).toBeTruthy();
  mockScreenFailed = false;
  await press('a-recovery-retry');
  expect(screen.getByText(/can’t store.*Keep the app open/)).toBeTruthy();
  expect(screen.getByText(/^Set 2 · 8 reps/)).toBeTruthy();
  expect(sets(backend)).toHaveLength(0);
});
