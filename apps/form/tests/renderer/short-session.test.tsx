import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import type { Account, AppMode, Exercise, Plan, WorkoutSession } from '../../src/api/domain';
import { FormResources } from '../../src/api/resources';
import { createSourceTrainingResources } from '../../src/api/sourceTrainingResources';
import { FormTransport } from '../../src/api/transport';
import { FoundationProvider } from '../../src/features/shared/foundation';
import { TC } from '../../src/features/training/copy';
import { civilDate, estimatedMinutes, shorten } from '../../src/features/training/shortSession';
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
const NAMES = { squat: 'Goblet squat', row: 'Dumbbell row', calf: 'Calf raise' };
const exercises: Exercise[] = Object.entries(NAMES).map(([id, name]) => ({ id, name, loadLabel: 'kg', retired: false, provenance: {}, requiredConstraints: [], cues: [] }));
const plan: Plan = {
  id: 'plan', revision: 4, name: 'Morning session', minutes: 35, archived: false, createdAt: at, updatedAt: at,
  items: Object.keys(NAMES).map(id => ({ id: `item-${id}`, exerciseId: id, setTarget: 3, repMin: 6, repMax: 8, targetKg: 10 })),
};
const account = (accountId: string, appMode: AppMode): Account => ({
  accountId, appAccountToken: 'synthetic-token',
  onboarding: { revision: 1, status: 'completed', completedAt: at, step: 'review', answers: {}, preferences: {} },
  profile: { revision: 2, name: 'Sam', age: null, heightCm: null, weightKg: null, trainingBackground: null, goals: ['stronger'], injuryHistory: '' },
  preferences: { revision: 3, appMode, mascot: 'none', animationStyle: 'short', loadUnit: 'kg', heightUnit: 'cm',
    coachVoice: 'calm', communication: 'concise', trainingDaysPerWeek: 3, sessionMinutes: 30, equipment: ['dumbbells'], remindersEnabled: false },
});
const cuesFor = (exerciseId: string, primary: string[] | undefined) => ({ exerciseId, revision: 1, requiredConstraints: [],
  availableCues: [{ id: 'chest', text: 'Chest tall', required: false }, { id: 'knees', text: 'Knees out', required: false }, { id: 'brace', text: 'Brace first', required: false }],
  kept: ['chest', 'knees', 'brace'], rejected: [], order: ['chest', 'knees', 'brace'], replacementRequested: [], ...(primary ? { primary } : {}) });

type Start = { key: string | null; body: { planId: string; expectedPlanRevision: number; itemIds?: string[] } };
function backend() {
  const state = { starts: [] as Start[], lose: false, plan, finished: false, recorded: new Map<string | null, WorkoutSession>(), primary: [] as string[] | undefined, offline: false };
  const json = (value: unknown, status = 200) => {
    const text = JSON.stringify(value), response = new Response(text, { status });
    response.json = async () => JSON.parse(text);
    return response;
  };
  const fetcher = async (url: unknown, init?: RequestInit) => {
    const route = `${init?.method} ${new URL(String(url)).pathname}`;
    if (route === 'GET /v1/history') return json({ items: [], nextBefore: null });
    if (route === 'GET /v1/stats') return json({ completedSessions: 0, confirmedSets: 0, repetitions: 0, volumeKg: 0, byExercise: [],
      units: { load: 'kg', volume: 'kg-repetitions' }, includesActiveConfirmedSets: true });
    const cues = /^GET \/v1\/exercises\/(\w+)\/cue-preferences$/.exec(route);
    if (cues) return json(cuesFor(cues[1]!, state.primary));
    if (route === 'GET /v1/workout-sessions/session') {
      const session = [...state.recorded.values()][0]!;
      return json(state.finished ? { ...session, revision: 2, status: 'completed', completedAt: at } : session);
    }
    if (route !== 'POST /v1/workout-sessions') throw new Error(`Unexpected request ${route}`);
    const start: Start = { key: new Headers(init!.headers).get('Idempotency-Key'), body: JSON.parse(String(init!.body)) };
    state.starts.push(start);
    if (state.offline) throw new Error('Synthetic offline');
    const receipt = state.recorded.get(start.key);
    if (receipt) return json(receipt, 201);
    if (start.body.expectedPlanRevision !== state.plan.revision) return json({ error: { code: 'stale_revision', message: 'Changed' } }, 409);
    const items = start.body.itemIds ? start.body.itemIds.map(id => plan.items.find(item => item.id === id)!) : plan.items;
    const session: WorkoutSession = { id: 'session', revision: 1, planId: plan.id, planRevision: plan.revision, status: 'active',
      planSnapshot: { ...plan, items }, occurrences: items.map((target, position) => ({ id: `occ-${target.id}`, itemId: target.id, exerciseId: target.exerciseId, position, target })),
      sets: [], startedAt: at, completedAt: null };
    state.recorded.set(start.key, session);
    if (state.lose) throw new Error('Synthetic lost reply');
    return json(session, 201);
  };
  return Object.assign(state, { fetcher: fetcher as typeof fetch });
}
const settle = () => act(async () => { for (let i = 0; i < 8; i++) await new Promise(resolve => setImmediate(resolve)); });
const press = async (id: string) => { await fireEvent.press(screen.getByTestId(id)); await settle(); };
const tab = async (name: string) => { await fireEvent.press(screen.getByRole('tab', { name })); await settle(); };

async function open(server: ReturnType<typeof backend>, { accountId = 'account-1', activePlan = plan, plans, reload = async () => {}, appMode = 'basic' }: {
  accountId?: string; activePlan?: Plan; plans?: Plan[]; reload?: () => Promise<void>; appMode?: AppMode } = {}) {
  const api = new FormTransport('https://form.renderer.invalid', { async load() { return null; }, async save() {}, async clear() {} }, server.fetcher);
  const auth = api.captureAuthContext(), resources = new FormResources(api), session = { current: true };
  resources.sourceTraining = async () => createSourceTrainingResources(api.request.bind(api), () => {
    if (!auth.isCurrent()) throw new Error('Expired synthetic session');
  });
  const element = (cueEdits: number) => <TrainingSlot account={account(accountId, appMode)} resources={resources} appMode={appMode} sessionGeneration="first"
    isCurrentSession={() => session.current && auth.isCurrent()} plans={plans ?? [activePlan]} storedPlans={plans ?? [activePlan]} activePlan={activePlan} exercises={exercises}
    entitlements={null} openAccount={() => {}} openPlans={() => {}} openPlan={() => {}} openCues={() => {}} cueEdits={cueEdits} openSettings={() => {}}
    savedFirstPlanDestination={() => null} reload={reload} />;
  const view = await render(element(0), {
    wrapper: ({ children }: React.PropsWithChildren) => <FoundationProvider reduceMotion>{children}</FoundationProvider>,
  });
  await settle();
  return { session, editCues: async () => { await view.rerender(element(1)); await settle(); } };
}

test('the short version is the first movements that fit, and only exists when it is really shorter', () => {
  expect(estimatedMinutes(plan.items)).toBe(21);
  expect(shorten(plan)).toEqual({ items: plan.items.slice(0, 2), minutes: 14 });
  expect(shorten({ ...plan, minutes: 20 })).toBeNull();
  expect(shorten({ ...plan, items: plan.items.slice(0, 2) })).toBeNull();
  expect(shorten({ ...plan, items: plan.items.map(item => ({ ...item, setTarget: 6 })) })).toBeNull();
  expect(civilDate(new Date(2026, 0, 2, 23, 59))).toBe('2026-01-02');
});

test('Start sends exactly the movements shown, and Restore puts the whole plan back', async () => {
  const server = backend();
  await open(server);
  await press('a-today-short');
  expect(screen.getByText('Goblet squat · 3 sets')).toBeTruthy();
  expect(screen.getByText('Dumbbell row · 3 sets')).toBeTruthy();
  expect(screen.queryByText(/Calf raise/)).toBeNull();
  await tab('Coach'); await tab('Today');
  await press('a-today-restore');
  expect(screen.getByTestId('a-today-short')).toBeTruthy();
  expect(mockDevice.size).toBe(0);
  await press('a-today-short');
  await press('a-today-primary');
  expect(screen.queryByText(/Calf raise/)).toBeNull();
  await press('a-start');
  expect(server.starts.map(start => start.body)).toEqual([{ planId: 'plan', expectedPlanRevision: 4, itemIds: ['item-squat', 'item-row'] }]);
  expect(screen.getByText('Movement 1 of 2')).toBeTruthy();
  expect(mockDevice.size).toBe(0);
});

test('without the short choice, Start sends the plan as before', async () => {
  const server = backend();
  await open(server);
  await press('a-today-primary');
  await press('a-start');
  expect(server.starts.map(start => start.body)).toEqual([{ planId: 'plan', expectedPlanRevision: 4 }]);
});

test('the choice survives an app restart, stays with its account, and ends the next day', async () => {
  const server = backend();
  await open(server);
  await press('a-today-short');
  await cleanup();
  await open(server, { accountId: 'account-2' });
  expect(screen.queryByTestId('a-today-restore')).toBeNull();
  await cleanup();
  await open(server);
  expect(screen.getByTestId('a-today-restore')).toBeTruthy();
  await cleanup();
  const [key, value] = [...mockDevice][0]!;
  expect(key).not.toContain('account-1');
  mockDevice.set(key, value.replace(civilDate(new Date()), '2026-01-01'));
  await open(server);
  expect(screen.queryByTestId('a-today-restore')).toBeNull();
  expect(screen.getByTestId('a-today-short')).toBeTruthy();
});

test('signing out forgets the choice', async () => {
  const view = await open(backend());
  await press('a-today-short');
  expect(mockDevice.size).toBe(1);
  view.session.current = false;
  await cleanup(); await settle();
  expect(mockDevice.size).toBe(0);
});

test('after a lost reply the short choice holds, and the retry repeats the same start', async () => {
  const server = backend(); server.lose = true;
  await open(server);
  await press('a-today-short'); await press('a-today-primary'); await press('a-start');
  expect(screen.getByText(TC.writeUnknown)).toBeTruthy();
  expect(screen.getByTestId('a-start-restore').props.accessibilityState?.disabled).toBe(true);
  server.lose = false;
  await fireEvent.press(screen.getByRole('button', { name: TC.tryAgain })); await settle();
  expect(server.starts).toHaveLength(2);
  expect(server.starts[1]).toEqual(server.starts[0]);
  expect(screen.getByText('Movement 1 of 2')).toBeTruthy();
});

test('a start whose reply was lost is still there after the app closes, and only its retry can start a workout', async () => {
  const server = backend(); server.lose = true;
  await open(server);
  await press('a-today-short'); await press('a-today-primary'); await press('a-start');
  await cleanup(); server.lose = false;
  expect([...mockDevice.keys()].join()).not.toContain('account-1');
  await open(server);
  await press('a-today-primary');
  expect(screen.getByText(TC.writeUnknown)).toBeTruthy();
  expect(screen.getByText('Goblet squat · 3 sets')).toBeTruthy();
  expect(screen.queryByText(/Calf raise/)).toBeNull();
  await press('a-start');
  expect(server.starts).toHaveLength(1);
  await fireEvent.press(screen.getByRole('button', { name: TC.tryAgain })); await settle();
  expect(server.starts).toHaveLength(2);
  expect(server.starts[1]).toEqual(server.starts[0]);
  expect(server.recorded.size).toBe(1);
  expect(screen.getByText('Movement 1 of 2')).toBeTruthy();
  expect(mockDevice.size).toBe(0);
});

test('a kept start that was already finished elsewhere settles without reopening the workout', async () => {
  const server = backend(); server.lose = true;
  await open(server);
  await press('a-today-primary'); await press('a-start');
  await cleanup(); server.lose = false; server.finished = true;
  await open(server);
  await press('a-today-primary');
  await fireEvent.press(screen.getByRole('button', { name: TC.tryAgain })); await settle();
  expect(screen.queryByText(/Movement 1 of/)).toBeNull();
  expect(screen.queryByText(TC.writeUnknown)).toBeNull();
  expect(mockDevice.size).toBe(0);
});

test('a start made offline, then refused because the plan was edited, lets the person choose again', async () => {
  const server = backend(); server.offline = true;
  const reload = jest.fn(async () => {});
  await open(server, { reload });
  await press('a-today-primary'); await press('a-start');
  expect(screen.getByText(TC.writeUnknown)).toBeTruthy();
  server.offline = false; server.plan = { ...plan, revision: 5 };
  await fireEvent.press(screen.getByRole('button', { name: TC.tryAgain })); await settle();
  expect(screen.queryByText(TC.writeUnknown)).toBeNull();
  expect(reload).toHaveBeenCalledTimes(1);
  expect(screen.getByTestId('a-start').props.accessibilityState?.disabled).toBeFalsy();
  expect(mockDevice.size).toBe(0);
});

test('while a start is unresolved the screen keeps the plan that Try again sends', async () => {
  const server = backend(); server.offline = true;
  const other = { ...plan, id: 'other', name: 'Evening session' };
  await open(server, { plans: [plan, other] });
  await press('a-today-primary'); await press('a-start');
  await press('a-start-plan-other');
  expect(screen.getByTestId('a-start-plan-plan').props.accessibilityState).toMatchObject({ checked: true, disabled: true });
  expect(screen.getByTestId('a-start-plan-other').props.accessibilityState).toMatchObject({ checked: false, disabled: true });
  server.offline = false;
  await fireEvent.press(screen.getByRole('button', { name: TC.tryAgain })); await settle();
  expect(server.starts[1]!.body.planId).toBe('plan');
});

for (const appMode of ['basic', 'advanced'] as const) {
  test(`${appMode}: the workout shows starred cues first, and reads them again after an edit`, async () => {
    const server = backend(); server.primary = [];
    const view = await open(server, { appMode });
    await press('a-today-primary'); await press('a-start');
    expect(screen.getByTestId('a-workout-cue')).toHaveTextContent('Chest tall');
    expect(screen.getByTestId('a-workout-choose-cue')).toBeTruthy();
    server.primary = ['brace', 'chest'];
    await view.editCues();
    expect(screen.getByTestId('a-workout-cue')).toHaveTextContent('Brace first');
    expect(screen.getByTestId('a-workout-cue-second')).toHaveTextContent('Chest tall');
    expect(screen.queryByTestId('a-workout-choose-cue')).toBeNull();
    expect(!!screen.queryByText('Knees out')).toBe(appMode === 'advanced');
  });
}

test('an API without stars shows the first kept cue and does not ask for a choice', async () => {
  const server = backend(); server.primary = undefined;
  await open(server);
  await press('a-today-primary'); await press('a-start');
  expect(screen.getByTestId('a-workout-cue')).toHaveTextContent('Chest tall');
  expect(screen.queryByTestId('a-workout-choose-cue')).toBeNull();
});
