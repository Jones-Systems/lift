// The training home around an open workout: refreshes that overtake each other, sets that need the person's answer,
// and sets kept on this phone after their workout was finished on another one.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react-native';
import type { Account, PerformedSet, Plan, StoredWorkoutSession, WorkoutSession } from '../../src/api/domain';
import { FormResources } from '../../src/api/resources';
import { createSourceTrainingResources } from '../../src/api/sourceTrainingResources';
import { FormTransport } from '../../src/api/transport';
import { FoundationProvider } from '../../src/features/shared/foundation';
import { TC } from '../../src/features/training/copy';
import { KeptSets } from '../../src/features/training/keptSets';
import { pendingSetStore } from '../../src/features/training/pendingSets';
import { TrainingSlot } from '../../src/features/training/TrainingSlot';
import type { StoredSetCommand } from '../../src/features/training/useWorkout';

jest.mock('expo-crypto', () => ({
  randomUUID: () => require('node:crypto').randomUUID(),
  CryptoDigestAlgorithm: { SHA256: 'sha256' },
  digestStringAsync: async (algorithm: string, value: string) => require('node:crypto').createHash(algorithm).update(value).digest('hex'),
}));
const mockDevice = new Map<string, string>(); let mockFull = false;
jest.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'device-only',
  isAvailableAsync: async () => true,
  getItemAsync: async (key: string) => mockDevice.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => { if (mockFull) throw new Error('Synthetic storage failure'); mockDevice.set(key, value); },
  deleteItemAsync: async (key: string) => { if (mockFull) throw new Error('Synthetic storage failure'); mockDevice.delete(key); },
}));
afterEach(async () => { await cleanup(); mockDevice.clear(); mockFull = false; });

const at = '2026-01-02T12:00:00.000Z';
const account: Account = {
  accountId: 'account-1', appAccountToken: 'synthetic-token',
  onboarding: { revision: 1, status: 'completed', completedAt: at, step: 'review', answers: {}, preferences: {} },
  profile: { revision: 2, name: 'Sam', age: null, heightCm: null, weightKg: null, trainingBackground: null, goals: ['stronger'], injuryHistory: '' },
  preferences: { revision: 3, appMode: 'basic', mascot: 'none', animationStyle: 'short', loadUnit: 'kg', heightUnit: 'cm',
    coachVoice: 'calm', communication: 'concise', trainingDaysPerWeek: 3, sessionMinutes: 30, equipment: ['dumbbells'], remindersEnabled: false },
};
const plan: Plan = {
  id: 'plan', revision: 4, name: 'Morning session', minutes: 30, archived: false, createdAt: at, updatedAt: at,
  items: [{ id: 'item', exerciseId: 'row', setTarget: 3, repMin: 6, repMax: 8, targetKg: 10 }],
};
const savedSet = (setNumber: number, reps = 8): PerformedSet =>
  ({ id: `set-${setNumber}`, occurrenceId: 'occ', setNumber, reps, weightKg: 10, status: 'confirmed', createdAt: at, updatedAt: at, revision: 1 });

type Reply = { status: number; body: unknown };
/** One synthetic workout behind the real client. It answers sets and changes with the API's rules and keeps receipts by key. */
function server() {
  let session: WorkoutSession = { id: 'session', revision: 3, planId: plan.id, planRevision: plan.revision, status: 'active',
    planSnapshot: { ...plan }, occurrences: [{ id: 'occ', itemId: 'item', exerciseId: 'row', position: 0, target: plan.items[0]! }],
    sets: [savedSet(1)], startedAt: at, completedAt: null };
  const receipts = new Map<string, unknown>();
  const state = {
    online: true, keys: [] as string[],
    /** Writes arrive, but their answers do not. */
    lost: false,
    /** Replaces the answer to one route. */
    answer: {} as Record<string, () => Promise<Reply>>,
    stats: (completedSessions: number): Reply => ({ status: 200, body: { completedSessions, confirmedSets: 0, repetitions: 0, volumeKg: 0, byExercise: [],
      units: { load: 'kg', volume: 'kg-repetitions' }, includesActiveConfirmedSets: true } }),
    get session() { return session; },
    /** What another phone does. */
    other(patch: Partial<WorkoutSession>) { session = { ...session, ...patch, revision: session.revision + 1 }; },
  };
  const refuse = (code: string): Reply => ({ status: 409, body: { error: { code, message: 'Changed' } } });
  const write = (route: string, body: Record<string, unknown>): Reply => {
    const [, id, action] = /\/sets\/([^/]+)(\/void)?$/.exec(route) ?? [], held = session.sets.find(set => set.id === id);
    if (held) {
      if (body.expectedRevision !== held.revision) return refuse('stale_revision');
      if (held.status === 'voided') return refuse('set_voided');
    } else if (body.expectedRevision !== session.revision) return refuse('stale_revision');
    else if (session.status !== 'active') return refuse('session_completed');
    session = { ...session, revision: session.revision + 1 };
    if (route.endsWith('/complete')) return { status: 200, body: session = { ...session, status: 'completed', completedAt: at } };
    const { expectedRevision: _, ...fields } = body;
    const set = { ...held ?? savedSet(Number(body.setNumber)), ...fields, ...(action ? { status: 'voided' } : {}), revision: held ? held.revision + 1 : 1 } as PerformedSet;
    session = { ...session, sets: held ? session.sets.map(item => item.id === id ? set : item) : [...session.sets, set] };
    return { status: 200, body: { set, sessionRevision: session.revision } };
  };
  const fetcher = async (url: unknown, init?: RequestInit) => {
    const route = `${init?.method} ${new URL(String(url)).pathname}`;
    const reply = async (): Promise<Reply> => {
      if (!state.online) throw new Error('Synthetic lost request');
      if (state.answer[route]) return state.answer[route]();
      if (route === 'GET /v1/history') return { status: 200, body: { items: [session], nextBefore: null } };
      if (route === 'GET /v1/stats') return state.stats(1);
      if (route === 'GET /v1/workout-sessions/session') return { status: 200, body: session };
      if (init?.method === 'GET') throw new Error(`Unexpected request ${route}`);
      const key = new Headers(init?.headers).get('Idempotency-Key')!; state.keys.push(key);
      if (receipts.has(key)) return { status: 200, body: receipts.get(key) };
      const result = write(route, JSON.parse(String(init?.body)));
      if (result.status === 200) receipts.set(key, result.body);
      if (state.lost) throw new Error('Synthetic lost reply');
      return result;
    };
    const { status, body } = await reply(), text = JSON.stringify(body), response = new Response(text, { status });
    response.json = async () => JSON.parse(text);
    return response;
  };
  return Object.assign(state, { fetcher: fetcher as typeof fetch });
}
type Backend = ReturnType<typeof server>;

const settle = () => act(async () => { for (let i = 0; i < 6; i++) await new Promise(resolve => setImmediate(resolve)); });
const press = async (name: string | RegExp, at = 0) => { await fireEvent.press(screen.getAllByRole('button', { name })[at]!); await settle(); };
const tap = async (id: string) => { await fireEvent.press(screen.getByTestId(id)); await settle(); };
const tab = async (name: string) => { await fireEvent.press(screen.getByRole('tab', { name })); await settle(); };

/** A fresh app process over the same device storage. */
async function openApp(backend: Backend, appMode: 'basic' | 'advanced' = 'basic') {
  await cleanup();
  const api = new FormTransport('https://form.renderer.invalid', { async load() { return null; }, async save() {}, async clear() {} }, backend.fetcher);
  const auth = api.captureAuthContext(), resources = new FormResources(api);
  // Load the source port statically to keep FormResources' dynamic import out of Jest.
  resources.sourceTraining = async () => createSourceTrainingResources(api.request.bind(api), () => {
    if (!auth.isCurrent()) throw new Error('Expired synthetic session');
  });
  await render(<TrainingSlot account={account} resources={resources} appMode={appMode} sessionGeneration="first"
    isCurrentSession={auth.isCurrent} plans={[plan]} storedPlans={[plan]} activePlan={plan}
    exercises={[{ id: 'row', name: 'Dumbbell row', loadLabel: 'kg', retired: false, provenance: {}, requiredConstraints: [], cues: [] }]}
    entitlements={null} openAccount={() => {}} openPlans={() => {}} openPlan={() => {}} openCues={() => {}} openSettings={() => {}}
    savedFirstPlanDestination={() => null} reload={async () => {}} />, {
    wrapper: ({ children }: React.PropsWithChildren) => <FoundationProvider reduceMotion>{children}</FoundationProvider>,
  });
  await settle();
}

test('an older answer that arrives late cannot replace newer training numbers', async () => {
  const backend = server(); let late: (reply: Reply) => void = () => {};
  backend.answer['GET /v1/stats'] = () => new Promise(resolve => { late = resolve; });
  await openApp(backend);
  backend.answer['GET /v1/stats'] = async () => backend.stats(2);
  await tab('Progress'); expect(screen.getByLabelText('2 workouts finished')).toBeTruthy();
  late(backend.stats(1)); await settle();
  expect(screen.getByLabelText('2 workouts finished')).toBeTruthy();
});

/** Another phone logs set 2 with 5 reps; this one then logs its own set 2 with 8. */
async function clash(backend: Backend, appMode: 'basic' | 'advanced') {
  await openApp(backend, appMode); await press('Resume workout');
  backend.other({ sets: [...backend.session.sets, savedSet(2, 5)] });
  await press(TC.confirm);
}
const finishSheet = () => within(screen.getByTestId('a-finish-sheet'));
const WAITING = 'Waiting for your sets to save first.';

test('Finish asks about a set that needs a decision instead of waiting for it', async () => {
  const backend = server(); await clash(backend, 'basic');
  await press('Finish');
  expect(finishSheet().queryByText(WAITING)).toBeNull();
  expect(finishSheet().getByText(/Movement 1, set 2 was logged differently on another device/)).toBeTruthy();
  await fireEvent.press(finishSheet().getByRole('button', { name: TC.tryAgain })); await settle();
  expect(backend.session.sets.map(set => [set.setNumber, set.reps])).toEqual([[1, 8], [2, 5], [3, 8]]);
  await tap('a-finish-confirm'); expect(backend.session.status).toBe('completed');
});

test('a set with an unknown result is still asked about after the next one is logged', async () => {
  const backend = server(); await openApp(backend); await press('Resume workout');
  backend.online = false; await press(TC.confirm); expect(screen.getByText(TC.setUnknown(2))).toBeTruthy();
  await press(TC.confirm); expect(screen.getByText(TC.setUnknown(2))).toBeTruthy();
  await press('Finish');
  expect(finishSheet().queryByText(WAITING)).toBeNull(); expect(finishSheet().getByText(TC.setUnknown(2))).toBeTruthy();
});

test('Advanced lists both sets of one number as separate rows', async () => {
  const errors = jest.spyOn(console, 'error').mockImplementation(() => {});
  try {
    await clash(server(), 'advanced');
    const table = within(screen.getByTestId('a-target-table'));
    expect(table.getByLabelText(/^Set 2\..*Done 5 × 10 kg$/)).toBeTruthy(); expect(table.getByLabelText(/^Set 2\..*Done 8 × 10 kg/)).toBeTruthy();
    expect(errors.mock.calls.filter(([text]) => /same key/.test(String(text)))).toEqual([]);
  } finally { errors.mockRestore(); }
});

test('an entry that is refused does not hide a set with an unknown result', async () => {
  const backend = server(); await openApp(backend); await press('Resume workout');
  backend.online = false; await press(TC.confirm);
  for (let reps = 8; reps > 0; reps--) await press('Decrease Reps');
  await press(TC.confirm); expect(screen.getByText(`A confirmed set needs at least 1 rep. ${TC.setUnknown(2)}`)).toBeTruthy();
});

/** Without signal, this phone does something to the workout; another phone finishes it, and this one finds out. */
async function finishedElsewhere(backend: Backend, offline: () => Promise<void>) {
  await openApp(backend); await press('Resume workout');
  backend.online = false; await offline();
  backend.online = true; backend.other({ status: 'completed', completedAt: at });
  await press('Check what saved');
}
const logTwo = async () => { await press(TC.confirm); await press(TC.confirm); };
/** One rep fewer for set 1. */
const editFirst = async () => { await tap('a-setlog-1'); await press('Decrease Reps', 1); await tap('a-set-save'); };
const KEPT = (sets: string) => `Not saved, but kept on this phone: ${sets} from Morning session.`;
const kept = () => [...mockDevice.values()].flatMap(text => (JSON.parse(text) as { commands: { key: string }[] }).commands);
const sheet = () => within(screen.getByTestId('a-kept-sheet'));
const inSheet = async (name: string, at = 0) => { await fireEvent.press(sheet().getAllByRole('button', { name })[at]!); await settle(); };

test('sets a finished workout did not take stay in sight after leaving it and after a restart', async () => {
  const backend = server(); await finishedElsewhere(backend, logTwo);
  expect(screen.getByText(/kept on this phone: movement 1, set 2; movement 1, set 3\.$/)).toBeTruthy(); expect(screen.queryByText(KEPT('2 sets'))).toBeNull();
  await press('Back to Workout'); expect(screen.getByText(KEPT('2 sets'))).toBeTruthy();
  await openApp(backend); expect(screen.getByText(KEPT('2 sets'))).toBeTruthy();
  await tab('Progress'); await tap('a-kept-open');
  expect(sheet().getByText('Dumbbell row, set 2')).toBeTruthy(); expect(sheet().getAllByText('Yours: 8 reps · 10 kg')).toHaveLength(2);
  expect(sheet().queryByRole('button', { name: TC.tryAgain })).toBeNull(); // the server takes no new set for it
  expect(kept()).toHaveLength(2);
});

test('sets the phone could store only after all are shown once the workout is left', async () => {
  const backend = server(); await openApp(backend); await press('Resume workout');
  backend.online = false; mockFull = true; await logTwo();
  backend.online = true; backend.other({ status: 'completed', completedAt: at }); await press('Check what saved');
  expect(screen.getByText(/this phone couldn’t store: movement 1, set 2/)).toBeTruthy();
  mockFull = false; await press(TC.tryAgain); await press('Back to Workout'); expect(screen.getByText(KEPT('2 sets'))).toBeTruthy();
});

test('sets kept from an earlier workout leave an open one alone', async () => {
  const backend = server(), earlier: WorkoutSession = { ...backend.session, id: 'earlier', status: 'completed', completedAt: at };
  const { reps, weightKg, status, occurrenceId, setNumber } = savedSet(2);
  await pendingSetStore({ baseURL: 'https://form.renderer.invalid', accountId: account.accountId, sessionId: 'earlier' }).save(
    [{ key: 'kept', payload: { kind: 'add', set: { reps, weightKg, status, occurrenceId, setNumber } as never }, sentRevision: null, sentSet: null, wasUnknown: false }]);
  backend.answer['GET /v1/history'] = async () => ({ status: 200, body: { items: [backend.session, earlier], nextBefore: null } });
  await openApp(backend); expect(screen.getByText(KEPT('1 set'))).toBeTruthy();
  await press('Resume workout'); expect(screen.queryByText(KEPT('1 set'))).toBeNull();
  await press('Back to Workout'); expect(screen.getByText(KEPT('1 set'))).toBeTruthy();
});

test('a kept set goes only when the person removes it, and only once the phone has let go of it', async () => {
  const backend = server(); await finishedElsewhere(backend, logTwo); await openApp(backend); await tap('a-kept-open');
  await inSheet(TC.removePrimary); expect(sheet().getByText(TC.removeConfirm(2))).toBeTruthy();
  await inSheet(TC.removeCancel); expect(kept()).toHaveLength(2);
  mockFull = true; await inSheet(TC.removePrimary); await inSheet(TC.removePrimary);
  expect(sheet().getByText('This phone couldn’t store that, so nothing changed.')).toBeTruthy(); expect(sheet().getByText('Dumbbell row, set 2')).toBeTruthy();
  mockFull = false; await inSheet(TC.removePrimary); await inSheet(TC.removePrimary);
  expect(sheet().queryByText('Dumbbell row, set 2')).toBeNull(); expect(sheet().getByText('Dumbbell row, set 3')).toBeTruthy(); expect(kept()).toHaveLength(1);
  await openApp(backend); expect(screen.getByText(KEPT('1 set'))).toBeTruthy(); await tap('a-kept-open');
  await inSheet(TC.removePrimary); await inSheet(TC.removePrimary);
  expect(screen.queryByText(/kept on this phone/)).toBeNull(); expect(mockDevice.size).toBe(0); expect(backend.session.sets).toHaveLength(1);
});

test('a kept change can still be saved, also when the first answer is lost', async () => {
  const backend = server(); await finishedElsewhere(backend, editFirst); await openApp(backend);
  expect(backend.session.sets[0]!.reps).toBe(8); await tap('a-kept-open');
  expect(sheet().getByText('Yours: 7 reps · 10 kg')).toBeTruthy(); expect(sheet().getByText('Saved: 8 reps · 10 kg')).toBeTruthy();
  backend.lost = true; await inSheet(TC.tryAgain); expect(sheet().getByText(TC.setUnknown(1))).toBeTruthy(); expect(kept()).toHaveLength(1);
  backend.lost = false; await inSheet(TC.tryAgain);
  expect(backend.session.sets[0]).toMatchObject({ reps: 7, revision: 2 }); expect(screen.queryByText(/kept on this phone/)).toBeNull(); expect(mockDevice.size).toBe(0);
});

test('a kept change that was saved is settled even if the workout cannot be read again', async () => {
  const backend = server(); await finishedElsewhere(backend, editFirst); await openApp(backend); await tap('a-kept-open');
  backend.answer['GET /v1/workout-sessions/session'] = async () => { throw new Error('Synthetic lost request'); };
  await inSheet(TC.tryAgain); expect(backend.session.sets[0]!.reps).toBe(7);
  expect(screen.queryByText(/kept on this phone/)).toBeNull(); expect(mockDevice.size).toBe(0);
});

test('a kept change never replaces a version the person has not seen', async () => {
  const backend = server(); await finishedElsewhere(backend, editFirst); await openApp(backend); await tap('a-kept-open');
  const correct = (reps: number, revision: number) => backend.other({ sets: [{ ...savedSet(1, reps), revision }] });
  for (const [reps, revision] of [[5, 2], [6, 3]] as const) {
    correct(reps, revision); await inSheet(TC.tryAgain);
    expect(backend.session.sets[0]!.reps).toBe(reps); expect(sheet().getByText(TC.removeConflict)).toBeTruthy();
    expect(sheet().getByText(`Saved: ${reps} reps · 10 kg`)).toBeTruthy(); expect(sheet().getByText('Yours: 7 reps · 10 kg')).toBeTruthy();
  }
  await inSheet(TC.tryAgain); expect(backend.session.sets[0]).toMatchObject({ reps: 7, revision: 4 }); expect(mockDevice.size).toBe(0);
  expect(new Set(backend.keys).size).toBe(3); // another version is another request
});

test('a kept change to a set that was removed can only be left out', async () => {
  const backend = server(); await finishedElsewhere(backend, editFirst); await openApp(backend); await tap('a-kept-open');
  backend.other({ sets: [{ ...savedSet(1), status: 'voided', revision: 2 }] }); await inSheet(TC.tryAgain);
  expect(sheet().getByText('This set was removed and can’t be edited.')).toBeTruthy(); expect(sheet().queryByRole('button', { name: TC.tryAgain })).toBeNull();
  await inSheet('Leave change out'); await inSheet('Leave change out'); expect(screen.queryByText(/kept on this phone/)).toBeNull(); expect(mockDevice.size).toBe(0);
});

test('what the finished workout shows after all is not called unsaved', async () => {
  const backend = server(); await finishedElsewhere(backend, logTwo);
  backend.other({ sets: [...backend.session.sets, savedSet(2)] }); // the first request had arrived just before the finish
  await openApp(backend); expect(screen.getByText(KEPT('1 set'))).toBeTruthy(); expect(kept()).toHaveLength(1);
  backend.other({ sets: backend.session.sets.map(set => set.setNumber === 2 ? { ...set, reps: 3, revision: 2 } : set) });
  await tab('Progress'); expect(screen.getByText(KEPT('1 set'))).toBeTruthy(); // corrected since, but still saved
});

/** The list alone, for a workout from a source plan: its sets hold a performance instead of reps and weight. */
test('kept changes to a source workout go out once for each set, on the version the first was made on', async () => {
  const performed = (reps: number, revision = 1) => ({ id: 'set-1', occurrenceId: 'occ', setNumber: 1, status: 'confirmed', revision, createdAt: at, updatedAt: at,
    schema: 'form.source-performed-set/v1', performance: { schema: 'form.source-performance/v1', kind: 'repetitions', reps, load: { kind: 'unspecified', basis: 'unknown' } } });
  const edit = (key: string, reps: number, sentSet: unknown) => { const { schema, status, performance } = performed(reps);
    return { key, payload: { kind: 'edit', setId: 'set-1', changes: { schema, status, performance } }, sentRevision: sentSet ? 3 : null, sentSet, wasUnknown: !!sentSet }; };
  const session = { id: 'session', revision: 4, status: 'completed', startedAt: at, planSnapshot: { name: 'Morning session', schema: 'form.source-prescription-plan/v1' },
    occurrences: [{ id: 'occ', position: 0, exerciseId: 'row' }], sets: [performed(8)] } as unknown as StoredWorkoutSession;
  const saved = { ...session, revision: 5, sets: [performed(6, 2)] } as StoredWorkoutSession, older = { ...session, revision: 3, sets: [] } as StoredWorkoutSession;
  const store = pendingSetStore({ baseURL: 'https://form.renderer.invalid', accountId: 'account-1', sessionId: 'session' });
  const sent: unknown[][] = [], source = { editSet: async (...args: unknown[]) => { sent.push(args); }, workout: async () => saved }, changed: unknown[] = [];
  const open = async (current: () => boolean) => { await cleanup();
    await render(<KeptSets sessions={[session, older]} openId={null} visible accountId="account-1" exercises={{}} loadUnit="kg" isCurrent={current}
      resources={{ api: { baseURL: 'https://form.renderer.invalid' } } as FormResources} getSource={async () => source as never}
      onUnauthenticated={() => {}} onChanged={fresh => changed.push(fresh)} />, { wrapper: ({ children }: React.PropsWithChildren) => <FoundationProvider reduceMotion>{children}</FoundationProvider> });
    await settle(); };
  await store.save([edit('first', 7, performed(8)), edit('second', 6, null)] as StoredSetCommand[]);
  await open(() => false); expect(screen.queryByText(KEPT('1 set'))).toBeNull(); // someone else has signed in
  await open(() => true); expect(screen.getByText(KEPT('1 set'))).toBeTruthy(); await tap('a-kept-open');
  expect(sheet().getByText('Movement 1, set 1')).toBeTruthy(); expect(sheet().queryByText(/^Yours/)).toBeNull();
  await inSheet(TC.tryAgain);
  expect(sent).toEqual([['session', performed(8), { schema: performed(6).schema, status: 'confirmed', performance: performed(6).performance }, 'second']]);
  expect(changed).toEqual([saved]); expect(mockDevice.size).toBe(0);
});
