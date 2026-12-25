import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import type { Account, Exercise, Plan, WorkoutSession } from '../../../src/api/domain';
import { FormResources } from '../../../src/api/resources';
import { createSourceTrainingResources } from '../../../src/api/sourceTrainingResources';
import { FormTransport } from '../../../src/api/transport';
import { FoundationProvider } from '../../../src/features/shared/foundation';
import { TC } from '../../../src/features/training/copy';
import { TrainingSlot } from '../../../src/features/training/TrainingSlot';

jest.mock('expo-crypto', () => ({ randomUUID: () => require('node:crypto').randomUUID() }));
afterEach(async () => { await cleanup(); });

const at = '2026-01-02T12:00:00.000Z';
const plan: Plan = { id: 'plan', revision: 4, name: 'Morning session', minutes: 35, archived: false, createdAt: at, updatedAt: at,
  items: [{ id: 'item', exerciseId: 'squat', setTarget: 3, repMin: 6, repMax: 8, targetKg: 10 }] };
const exercises: Exercise[] = [{ id: 'squat', name: 'Goblet squat', loadLabel: 'kg', retired: false, provenance: {}, requiredConstraints: [], cues: [] }];
const account: Account = {
  accountId: 'account', appAccountToken: 'synthetic-token',
  onboarding: { revision: 1, status: 'completed', completedAt: at, step: 'review', answers: {}, preferences: {} },
  profile: { revision: 1, name: 'Sam', age: null, heightCm: null, weightKg: null, trainingBackground: null, goals: ['stronger'], injuryHistory: '' },
  preferences: { revision: 1, appMode: 'basic', mascot: 'none', animationStyle: 'short', loadUnit: 'kg', heightUnit: 'cm',
    coachVoice: 'calm', communication: 'concise', trainingDaysPerWeek: 3, sessionMinutes: 30, equipment: ['dumbbells'], remindersEnabled: false },
};
type StartBody = { planId: string; expectedPlanRevision: number; ifNoneActive?: true };
type Start = { key: string; body: StartBody };

/** The start rule of the API: receipts first, then the workout in progress. `old` is an API without the rule. */
function backend({ old = false } = {}) {
  const workouts: WorkoutSession[] = [], receipts = new Map<string, { intent: string; status: number; value: unknown }>();
  const state = { old, offline: false, revision: plan.revision, starts: [] as Start[], workouts, page: 20,
    /** What happens to the next start: `lost` arrives but its reply does not; `held` has not arrived yet. */
    next: null as 'lost' | 'held' | null };
  const json = (value: unknown, status = 200) => {
    const text = JSON.stringify(value);
    return Object.assign(new Response(text, { status }), { json: async () => JSON.parse(text) });
  };
  const refuse = (status: number, code: string) => json({ error: { code, message: code } }, status);
  const newest = () => [...workouts].reverse(), active = () => newest().find(workout => workout.status === 'active') ?? null;
  const add = (over: Partial<WorkoutSession> = {}) => {
    const id = `session-${workouts.length + 1}`;
    workouts.push({ id, revision: 1, planId: plan.id, planRevision: plan.revision, status: 'active', planSnapshot: plan, sets: [], startedAt: at, completedAt: null,
      occurrences: [{ id: `occ-${id}`, itemId: 'item', exerciseId: 'squat', position: 0, target: plan.items[0]! }], ...over });
    return workouts.at(-1)!;
  };
  const arrive = ({ key, body }: Start) => {
    const { ifNoneActive } = body;
    if (state.old && ifNoneActive) return refuse(422, 'invalid_request');
    const intent = JSON.stringify(body), receipt = receipts.get(key);
    if (receipt) return receipt.intent === intent ? json(receipt.value, receipt.status) : refuse(409, 'idempotency_mismatch');
    const existing = ifNoneActive ? active() : null;
    if (!existing && body.expectedPlanRevision !== state.revision) return refuse(409, 'stale_revision');
    const session = structuredClone(existing ?? add()), status = existing ? 200 : 201;
    const value = ifNoneActive ? { started: !existing, session } : session;
    receipts.set(key, { intent, status, value });
    return json(value, status);
  };
  const fetcher = async (url: unknown, init?: RequestInit) => {
    const { pathname } = new URL(String(url));
    if (init?.method === 'POST' && pathname === '/v1/workout-sessions') {
      const start = { key: new Headers(init.headers).get('Idempotency-Key')!, body: JSON.parse(String(init.body)) as StartBody };
      state.starts.push(start);
      const fate = state.next; state.next = null;
      if (state.offline || fate === 'held') throw new Error('Synthetic offline');
      const reply = arrive(start);
      if (fate === 'lost') throw new Error('Synthetic lost reply');
      return reply;
    }
    if (state.offline) throw new Error('Synthetic offline');
    if (pathname === '/v1/history') return json({ items: newest().slice(0, state.page), nextBefore: workouts.length > state.page ? 'more' : null });
    if (pathname === '/v1/stats') return json({ completedSessions: 0, confirmedSets: 0, repetitions: 0, volumeKg: 0, byExercise: [],
      units: { load: 'kg', volume: 'kg-repetitions' }, includesActiveConfirmedSets: true });
    if (pathname === '/v1/workout-sessions/active' && !state.old) return json({ session: active() });
    const read = workouts.find(workout => pathname === `/v1/workout-sessions/${workout.id}`);
    return read ? json(read) : refuse(404, 'not_found');
  };
  return Object.assign(state, { add, arrive, fetcher: fetcher as typeof fetch });
}
const settle = () => act(async () => { for (let i = 0; i < 8; i++) await new Promise(resolve => setImmediate(resolve)); });
const press = async (id: string) => { await fireEvent.press(screen.getByTestId(id)); await settle(); };
const choose = async (name: string) => { await fireEvent.press(screen.getByRole('button', { name })); await settle(); };
const tab = async (name: string) => { await fireEvent.press(screen.getByRole('tab', { name })); await settle(); };
const opened = () => !!screen.queryByText(/^Movement 1 of 1/) || !!screen.queryByTestId('a-workout-target');

async function open(server: ReturnType<typeof backend>) {
  const api = new FormTransport('https://form.renderer.invalid', { async load() { return null; }, async save() {}, async clear() {} }, server.fetcher);
  const resources = new FormResources(api); resources.sourceTraining = async () => createSourceTrainingResources(api.request.bind(api), () => {});
  const reload = jest.fn(async () => {});
  const element = (now: Plan) => <TrainingSlot account={account} resources={resources} appMode="basic" sessionGeneration="first" isCurrentSession={() => true}
    plans={[now]} storedPlans={[now]} activePlan={now} exercises={exercises} entitlements={null} openAccount={() => {}} openPlans={() => {}} openPlan={() => {}}
    openCues={() => {}} openSettings={() => {}} savedFirstPlanDestination={() => null} reload={reload} />;
  const view = await render(element(plan), { wrapper: ({ children }: React.PropsWithChildren) => <FoundationProvider reduceMotion>{children}</FoundationProvider> });
  await settle();
  return { reload, show: async (now: Plan) => { await view.rerender(element(now)); await settle(); } };
}

test('a start asks for no second workout and opens the one it made', async () => {
  const server = backend(); await open(server);
  await press('a-today-primary'); await press('a-start');
  expect(server.starts.map(start => start.body)).toEqual([{ planId: 'plan', expectedPlanRevision: 4, ifNoneActive: true }]);
  expect(opened()).toBe(true);
});

test('a start made offline finds the workout another phone began meanwhile; starting another one has to be asked for', async () => {
  const server = backend(); await open(server);
  await press('a-today-primary'); server.next = 'held'; await press('a-start');
  const theirs = server.add();
  await choose(TC.tryAgain);
  expect(server.workouts).toEqual([theirs]);
  expect(opened()).toBe(false);
  expect(screen.getByText(TC.alreadyStarted)).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Resume Morning session' })).toBeTruthy();
  await press('a-start');
  expect(server.starts.at(-1)!.body).toEqual({ planId: 'plan', expectedPlanRevision: 4 });
  expect(server.starts.at(-1)!.key).not.toBe(server.starts[0]!.key);
  expect(server.workouts).toHaveLength(2);
  expect(opened()).toBe(true);
});

test('a first start that arrives after the app was reopened and Start tapped again makes no second workout', async () => {
  const server = backend(); await open(server);
  await press('a-today-primary'); server.next = 'held'; await press('a-start');
  await cleanup(); await open(server);
  await press('a-today-primary'); await press('a-start');
  expect(opened()).toBe(true);
  server.arrive(server.starts[0]!);
  expect(server.starts).toHaveLength(2);
  expect(server.workouts).toHaveLength(1);
});

test('after a lost reply, Try again opens the same workout as it is now, even when it was finished meanwhile', async () => {
  for (const finished of [false, true]) {
    const server = backend(); await open(server);
    await press('a-today-primary'); server.next = 'lost'; await press('a-start');
    if (finished) Object.assign(server.workouts[0]!, { status: 'completed', revision: 2, completedAt: at });
    await choose(TC.tryAgain);
    expect(new Set(server.starts.map(start => start.key)).size).toBe(1);
    expect(server.workouts).toHaveLength(1);
    expect(opened()).toBe(!finished);
    expect(!!screen.queryByTestId('screen-session')).toBe(finished);
    await cleanup();
  }
});

test('an unanswered start does not stand in the way of Resume, and is not offered again afterwards', async () => {
  const server = backend(); server.add(); await open(server);
  await tab('Workout'); server.next = 'held'; await press('a-start');
  expect(screen.getByText(TC.writeUnknown)).toBeTruthy();
  await press('a-resume');
  expect(opened()).toBe(true);
  await press('a-back');
  expect(screen.queryByText(TC.writeUnknown)).toBeNull();
});

test('a start made offline, then refused because the plan was edited, lets the person start the edited plan', async () => {
  const server = backend(), view = await open(server);
  await press('a-today-primary'); server.next = 'held'; await press('a-start');
  server.revision = 5;
  await choose(TC.tryAgain);
  expect(view.reload).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole('button', { name: TC.tryAgain })).toBeNull();
  expect(screen.getByTestId('a-start').props.accessibilityState?.disabled).not.toBe(true);
});

test('a workout in progress behind a page of newer finished ones is still offered', async () => {
  const server = backend(); server.add();
  for (let i = 0; i < 21; i++) server.add({ status: 'completed', completedAt: at });
  await open(server);
  await choose('Resume workout');
  expect(opened()).toBe(true);
});

for (const where of ['Today', 'Workout'] as const) {
  test(`Resume without a connection says so on ${where}, and Retry opens the workout`, async () => {
    const server = backend(); server.add(); await open(server);
    await tab(where);
    server.offline = true;
    await press(where === 'Today' ? 'a-today-primary' : 'a-resume');
    expect(screen.getByText(TC.getUnavailable)).toBeTruthy();
    expect(opened()).toBe(false);
    server.offline = false;
    await choose('Retry');
    expect(opened()).toBe(true);
  });
}

test('an API without the rule still starts, repeats and resumes workouts as before', async () => {
  const server = backend({ old: true }); await open(server);
  await press('a-today-primary'); server.next = 'held'; await press('a-start');
  await choose(TC.tryAgain);
  expect(server.workouts).toHaveLength(1);
  expect(server.starts.at(-1)!.body).toEqual({ planId: 'plan', expectedPlanRevision: 4 });
  expect(new Set(server.starts.map(start => start.key)).size).toBe(1);
  expect(opened()).toBe(true);
  await cleanup(); await open(server);
  await choose('Resume workout');
  expect(opened()).toBe(true);
});

test('an API that gained the rule after the first try still answers the same start', async () => {
  const server = backend({ old: true }); await open(server);
  await press('a-today-primary'); await press('a-start');
  const first = server.starts.at(-1)!;
  server.old = false;
  const api = new FormTransport('https://form.renderer.invalid', { async load() { return null; }, async save() {}, async clear() {} }, server.fetcher);
  const again = await createSourceTrainingResources(api.request.bind(api), () => {}).startIfNoneActive(plan, first.key);
  expect(again).toEqual({ started: true, session: server.workouts[0] });
  expect(server.workouts).toHaveLength(1);
});
