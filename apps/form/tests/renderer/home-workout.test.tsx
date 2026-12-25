// The training home around an open workout: refreshes that overtake each other, sets that need the person's answer,
// and sets kept on this phone after their workout was finished on another one.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react-native';
import type { Account, PerformedSet, Plan, WorkoutSession } from '../../src/api/domain';
import { FormResources } from '../../src/api/resources';
import { createSourceTrainingResources } from '../../src/api/sourceTrainingResources';
import { FormTransport } from '../../src/api/transport';
import { FoundationProvider } from '../../src/features/shared/foundation';
import { TC } from '../../src/features/training/copy';
import { TrainingSlot } from '../../src/features/training/TrainingSlot';

jest.mock('expo-crypto', () => ({
  randomUUID: () => require('node:crypto').randomUUID(),
  CryptoDigestAlgorithm: { SHA256: 'sha256' },
  digestStringAsync: async (algorithm: string, value: string) => require('node:crypto').createHash(algorithm).update(value).digest('hex'),
}));
const mockDevice = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'device-only',
  isAvailableAsync: async () => true,
  getItemAsync: async (key: string) => mockDevice.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => { mockDevice.set(key, value); },
  deleteItemAsync: async (key: string) => { mockDevice.delete(key); },
}));
afterEach(async () => { await cleanup(); mockDevice.clear(); });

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
    online: true, writes: [] as string[],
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
      if (init?.method !== 'GET') state.writes.push(route);
      if (!state.online) throw new Error('Synthetic lost request');
      if (state.answer[route]) return state.answer[route]();
      if (route === 'GET /v1/history') return { status: 200, body: { items: [session], nextBefore: null } };
      if (route === 'GET /v1/stats') return state.stats(1);
      if (route === 'GET /v1/workout-sessions/session') return { status: 200, body: session };
      if (init?.method === 'GET') throw new Error(`Unexpected request ${route}`);
      const key = new Headers(init?.headers).get('Idempotency-Key')!;
      if (receipts.has(key)) return { status: 200, body: receipts.get(key) };
      const result = write(route, JSON.parse(String(init?.body)));
      if (result.status === 200) receipts.set(key, result.body);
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
