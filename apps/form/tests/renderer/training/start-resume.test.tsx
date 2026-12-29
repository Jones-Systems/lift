import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo } from 'react-native';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import type { Account, Exercise, Plan, WorkoutSession } from '../../../src/api/domain';
import { FormResources } from '../../../src/api/resources';
import { createSourceTrainingResources } from '../../../src/api/sourceTrainingResources';
import { FormTransport } from '../../../src/api/transport';
import { FoundationProvider } from '../../../src/features/shared/foundation';
import { TC } from '../../../src/features/training/copy';
import { estimatedMinutes, shorten } from '../../../src/features/training/shortSession';
import { TrainingSlot } from '../../../src/features/training/TrainingSlot';

jest.mock('expo-crypto', () => ({ randomUUID: () => require('node:crypto').randomUUID() }));
afterEach(async () => { await cleanup(); });

const at = '2026-01-02T12:00:00.000Z';
const plan: Plan = { id: 'plan', revision: 4, name: 'Morning session', minutes: 35, archived: false, createdAt: at, updatedAt: at,
  items: [{ id: 'item', exerciseId: 'squat', setTarget: 3, repMin: 6, repMax: 8, targetKg: 10 }] };
const NAMES = { squat: 'Goblet squat', row: 'Dumbbell row', calf: 'Calf raise' };
/** 35 minutes; its first two movements fit in 20. */
const long: Plan = { ...plan, items: Object.keys(NAMES).map(id => ({ ...plan.items[0]!, id: `item-${id}`, exerciseId: id })) };
const exercises: Exercise[] = Object.entries(NAMES).map(([id, name]) => ({ id, name, loadLabel: 'kg', retired: false, provenance: {}, requiredConstraints: [], cues: [] }));
const account: Account = {
  accountId: 'account', appAccountToken: 'synthetic-token',
  onboarding: { revision: 1, status: 'completed', completedAt: at, step: 'review', answers: {}, preferences: {} },
  profile: { revision: 1, name: 'Sam', age: null, heightCm: null, weightKg: null, trainingBackground: null, goals: ['stronger'], injuryHistory: '' },
  preferences: { revision: 1, appMode: 'basic', mascot: 'none', animationStyle: 'short', loadUnit: 'kg', heightUnit: 'cm',
    coachVoice: 'calm', communication: 'concise', trainingDaysPerWeek: 3, sessionMinutes: 30, equipment: ['dumbbells'], remindersEnabled: false },
};
type StartBody = { planId: string; expectedPlanRevision: number; ifNoneActive?: true; itemIds?: string[] };
type Start = { key: string; body: StartBody };

/** The start rule of the API: receipts first, then the workout in progress. `old` is an API without the rule or shorter workouts. */
function backend({ old = false, plan: its = plan } = {}) {
  const workouts: WorkoutSession[] = [], receipts = new Map<string, { intent: string; status: number; value: unknown }>();
  const state = { old, noShort: false, activeFailed: false, plan: its, offline: false, revision: plan.revision, starts: [] as Start[], workouts, page: 20,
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
    workouts.push({ id, revision: 1, planId: plan.id, planRevision: plan.revision, status: 'active', planSnapshot: its, sets: [], startedAt: at, completedAt: null, occurrences: [], ...over });
    const last = workouts.at(-1)!;
    last.occurrences = last.planSnapshot.items.map((target, position) => ({ id: `occ-${position}`, itemId: target.id, exerciseId: target.exerciseId, position, target }));
    return workouts.at(-1)!;
  };
  const arrive = ({ key, body }: Start) => {
    const { ifNoneActive, itemIds } = body;
    if ((state.old && ifNoneActive) || ((state.old || state.noShort) && itemIds)) return refuse(422, 'invalid_request');
    const intent = JSON.stringify(body), receipt = receipts.get(key);
    if (receipt) return receipt.intent === intent ? json(receipt.value, receipt.status) : refuse(409, 'idempotency_mismatch');
    const existing = ifNoneActive ? active() : null;
    if (!existing && body.expectedPlanRevision !== state.revision) return refuse(409, 'stale_revision');
    const session = structuredClone(existing ?? add(itemIds ? { planSnapshot: { ...its, items: itemIds.map(id => its.items.find(item => item.id === id)!) } } : {})), status = existing ? 200 : 201;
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
    if (pathname === '/v1/workout-sessions/active' && state.activeFailed) return refuse(503, 'unavailable');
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
  const view = await render(element(server.plan), { wrapper: ({ children }: React.PropsWithChildren) => <FoundationProvider reduceMotion>{children}</FoundationProvider> });
  await settle();
  return { reload, show: async (now: Plan) => { await view.rerender(element(now)); await settle(); } };
}

test.each([false, true])('Workout blocks a new start until the active check succeeds (refresh: %s)', async refresh => {
  const server = backend();
  server.offline = !refresh;
  await open(server);
  if (refresh) {
    server.offline = true;
    await tab('Progress');
  }
  await tab('Workout');
  expect(screen.getByRole('tab', { name: 'Workout', selected: true }).props).toMatchObject({
    accessibilityShowsLargeContentViewer: true, accessibilityLargeContentTitle: 'Workout',
  });
  expect(screen.getByText('We couldn’t check for a workout in progress.')).toBeTruthy();
  expect(screen.getByTestId('a-start')).toBeDisabled();
  await press('a-start');
  expect(server.starts).toHaveLength(0);
  server.offline = false;
  server.add();
  await press('a-workout-retry-active');
  await press('a-resume');
  expect(opened()).toBe(true);
  expect(server.starts).toHaveLength(0);
});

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

const shown = (text: string | RegExp) => !!screen.queryByText(text);
test('the short version is the first movements that fit, and only exists when it is really shorter', () => {
  expect(estimatedMinutes(long.items)).toBe(21);
  expect(shorten(long)).toEqual({ items: long.items.slice(0, 2), minutes: 14 });
  expect(shorten({ ...long, minutes: 20 })).toBeNull();
  expect(shorten({ ...long, items: long.items.slice(0, 2) })).toBeNull();
  expect(shorten({ ...long, items: long.items.map(item => ({ ...item, setTarget: 6 })) })).toBeNull();
});

test('a shortened start sends exactly the movements shown; Restore brings the whole plan back', async () => {
  const server = backend({ plan: long }), said = jest.spyOn(AccessibilityInfo, 'announceForAccessibility'); await open(server);
  await press('a-today-short');
  expect(said).toHaveBeenLastCalledWith('About 14 minutes, 2 of 3 movements');
  expect(shown('Goblet squat · 3 sets') && shown('Dumbbell row · 3 sets')).toBe(true);
  expect(shown(/Calf raise/)).toBe(false);
  await tab('Coach'); await tab('Today');
  await press('a-today-restore');
  expect(said).toHaveBeenLastCalledWith('Full workout, 3 movements');
  await press('a-today-short'); await press('a-today-primary'); await press('a-start');
  expect(server.starts.map(start => start.body)).toEqual([{ planId: 'plan', expectedPlanRevision: 4, ifNoneActive: true, itemIds: ['item-squat', 'item-row'] }]);
  expect(shown('Movement 1 of 2')).toBe(true);
  Object.assign(server.workouts[0]!, { status: 'completed', completedAt: at });
  await press('a-back'); await tab('Today');
  expect(screen.getByTestId('a-today-short')).toBeTruthy(); // that choice was used
});

test('when another phone already started the full plan, Resume opens all of it and the short choice stays', async () => {
  const server = backend({ plan: long }); await open(server);
  await press('a-today-short'); await press('a-today-primary'); server.next = 'held'; await press('a-start');
  server.add();
  await choose(TC.tryAgain);
  expect(shown(TC.alreadyStarted)).toBe(true);
  await press('a-resume');
  expect(shown('Movement 1 of 3')).toBe(true);
  Object.assign(server.workouts[0]!, { status: 'completed', completedAt: at });
  await press('a-back'); await tab('Today');
  expect(screen.getByTestId('a-today-restore')).toBeTruthy();
});

test('until a shortened start is answered the screens keep showing it, and Try again repeats it', async () => {
  const server = backend({ plan: long }); await open(server);
  await press('a-today-short'); await press('a-today-primary'); server.next = 'held'; await press('a-start');
  expect(screen.queryByTestId('a-start-restore')).toBeNull();
  await tab('Today');
  expect(shown('Dumbbell row · 3 sets')).toBe(true);
  expect(screen.queryByTestId('a-today-restore')).toBeNull();
  await tab('Workout'); await choose(TC.tryAgain);
  expect(server.starts[1]).toEqual(server.starts[0]);
  expect(server.workouts).toHaveLength(1);
  expect(shown('Movement 1 of 2')).toBe(true);
});

test('left open past midnight, Start does not use yesterday’s shortened choice', async () => {
  const server = backend({ plan: long }); await open(server);
  await press('a-today-short'); await press('a-today-primary');
  const RealDate = Date, tomorrow = Date.now() + 24 * 60 * 60 * 1000;
  globalThis.Date = class extends RealDate { constructor(...args: unknown[]) { super(...(args.length ? args : [tomorrow]) as [number]); } } as DateConstructor;
  try {
    await press('a-start');
    expect(server.starts).toHaveLength(0);
    expect(shown(TC.shortExpired)).toBe(true);
    await press('a-start');
    expect(server.starts.map(start => start.body)).toEqual([{ planId: 'plan', expectedPlanRevision: 4, ifNoneActive: true }]);
  } finally { globalThis.Date = RealDate; }
});

for (const [name, old, retried] of [['without either rule', true, false], ['without shorter workouts', false, false], ['without shorter workouts, on Try again', false, true]] as const) {
  test(`an API ${name} refuses a shortened start with a reason, and the full workout starts`, async () => {
    const server = backend({ plan: long, old }); server.noShort = true; await open(server);
    await press('a-today-short'); await press('a-today-primary');
    if (retried) server.next = 'held';
    await press('a-start');
    if (retried) await choose(TC.tryAgain);
    expect(shown(TC.shortRefused)).toBe(true);
    expect(server.workouts).toHaveLength(0);
    await press('a-start-restore'); await press('a-start');
    expect(shown('Movement 1 of 3')).toBe(true);
  });
}

test('an unfinished workout says when it began, with the day unless that is today', async () => {
  for (const [daysAgo, began] of [[0, /started \d{1,2}:\d\d [AP]M$/], [2, /started \w{3}, \w{3} \d{1,2}(, \d{4})?, \d{1,2}:\d\d [AP]M$/]] as const) {
    const server = backend(), date = new Date(); date.setDate(date.getDate() - daysAgo);
    server.add({ startedAt: date.toISOString() });
    await open(server);
    expect(screen.getByText(began)).toBeTruthy();
    await tab('Workout');
    expect(screen.getByText(began)).toBeTruthy();
    await cleanup();
  }
});

test('Progress shows Recent workouts only when there are some', async () => {
  const server = backend(); await open(server);
  await tab('Progress');
  expect(screen.getByText(TC.statsEmptyTitle)).toBeTruthy();
  expect(screen.queryByText('Recent workouts')).toBeNull();
  await cleanup();
  server.add({ status: 'completed', completedAt: at }); await open(server);
  await tab('Progress');
  expect(screen.getByText('Recent workouts')).toBeTruthy();
  expect(screen.getByTestId('a-history-all')).toBeTruthy();
});

test('a workout from an earlier year says which year, in History and when opened', async () => {
  const server = backend(), year = new Date().getFullYear();
  const began = (of: number) => new Date(of, 0, 15, 12).toISOString();
  for (const of of [year - 1, year]) server.add({ status: 'completed', startedAt: began(of), completedAt: began(of) });
  await open(server);
  await tab('Progress'); await press('a-history-all');
  const rows = screen.getAllByTestId(/^a-history-session-/).map(row => String(row.props.accessibilityLabel));
  expect(rows[0]).toMatch(/, \w{3}, Jan 15, 0 sets/);
  expect(rows[1]).toContain(`, Jan 15, ${year - 1}, 0 sets`);
  await press('a-history-session-1');
  expect(shown(new RegExp(`Jan 15, ${year - 1}`))).toBe(true);
});

test('Today retries a failed active workout check before offering a start or resume', async () => {
  const server = backend();
  server.activeFailed = true;
  await open(server);
  expect(screen.queryByRole('button', { name: 'Start' })).toBeNull();
  expect(screen.getByText(/couldn’t check for a workout in progress/i)).toBeTruthy();
  server.activeFailed = false;
  await press('a-today-retry-active');
  expect(screen.getByRole('button', { name: 'Start' })).toBeTruthy();

  // A stale "none" must not turn a failed refresh into permission to start.
  server.add(); server.activeFailed = true;
  await tab('Progress'); await tab('Today');
  expect(screen.queryByRole('button', { name: 'Start' })).toBeNull();
  server.activeFailed = false;
  await press('a-today-retry-active');
  expect(screen.getByRole('button', { name: 'Resume workout' })).toBeTruthy();
  expect(server.starts).toHaveLength(0);
});
