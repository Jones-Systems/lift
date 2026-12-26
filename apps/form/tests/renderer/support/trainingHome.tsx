// The training home over the real client and a small server that follows the API's rules for workouts and keeps receipts by
// key. Answers can be held back, so reads overtake each other as they do on a poor connection.
import React from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import type { Account, PerformedSet, Plan, WorkoutSession } from '../../../src/api/domain';
import { FormResources } from '../../../src/api/resources';
import { createSourceTrainingResources } from '../../../src/api/sourceTrainingResources';
import { FormTransport } from '../../../src/api/transport';
import { FoundationProvider } from '../../../src/features/shared/foundation';
import { HiddenScreens } from '../../../src/features/shared/screenFocus';
import { TrainingSlot } from '../../../src/features/training/TrainingSlot';

const at = '2026-01-02T12:00:00.000Z';
export const account: Account = {
  accountId: 'account-1', appAccountToken: 'synthetic-token',
  onboarding: { revision: 1, status: 'completed', completedAt: at, step: 'review', answers: {}, preferences: {} },
  profile: { revision: 2, name: 'Sam', age: null, heightCm: null, weightKg: null, trainingBackground: null, goals: ['stronger'], injuryHistory: '' },
  preferences: { revision: 3, appMode: 'basic', mascot: 'none', animationStyle: 'short', loadUnit: 'kg', heightUnit: 'cm',
    coachVoice: 'calm', communication: 'concise', trainingDaysPerWeek: 3, sessionMinutes: 30, equipment: ['dumbbells'], remindersEnabled: false },
};
export const plan: Plan = {
  id: 'plan', revision: 4, name: 'Morning session', minutes: 30, archived: false, createdAt: at, updatedAt: at,
  items: [{ id: 'item', exerciseId: 'row', setTarget: 3, repMin: 6, repMax: 8, targetKg: 10 }],
};
export const savedSet = (setNumber: number, over: Partial<PerformedSet> = {}): PerformedSet =>
  ({ id: `set-${setNumber}`, occurrenceId: 'occ', setNumber, reps: 8, weightKg: 10, status: 'confirmed', createdAt: at, updatedAt: at, revision: 1, ...over });
export const workout = (id: string, name: string, over: Partial<WorkoutSession> = {}): WorkoutSession => ({ id, revision: 3, planId: plan.id, planRevision: plan.revision,
  status: 'active', planSnapshot: { ...plan, name }, occurrences: [{ id: 'occ', itemId: 'item', exerciseId: 'row', position: 0, target: plan.items[0]! }],
  sets: [savedSet(1)], startedAt: at, completedAt: null, ...over });

type Reply = { status: number; body: unknown };
/** An open workout, "Morning session", an earlier finished one, "Evening session", with two sets, and any `older` ones. */
export function server(older: readonly WorkoutSession[] = []) {
  const sessions = new Map([workout('open', 'Morning session'),
    workout('done', 'Evening session', { status: 'completed', completedAt: at, sets: [savedSet(1), savedSet(2)] }), ...older].map(value => [value.id, value]));
  const receipts = new Map<string, Reply>(), held = new Map<string, Promise<void>>();
  const refuse = (code: string): Reply => ({ status: 409, body: { error: { code, message: 'Changed' } } });
  const state = {
    /** Requests that fail before they arrive. */
    failing: (_route: string) => false,
    /** How many changes arrived. */
    writes: 0,
    adds: [] as { key: string; body: Record<string, unknown> }[],
    /** Changes arrive, but their answers do not. */
    losing: false,
    /** New sets that the server never takes, by key. */
    refusing: (_key: string) => false,
    /** Timing stored for a new set. Strict write receipts omit the corrected time. */
    setTime: (_body: Record<string, unknown>): Partial<Pick<PerformedSet, 'createdAt' | 'performedAt'>> => ({}),
    historyOnlyTiming: false,
    get open() { return sessions.get('open')!; },
    /** What another phone does to the open workout. */
    other(patch: Partial<WorkoutSession>) { sessions.set('open', { ...state.open, ...patch, revision: state.open.revision + 1 }); },
    /** Workouts that another phone started since, newest first. */
    add(...started: WorkoutSession[]) { const all = [...sessions.values()]; sessions.clear(); for (const value of [...started, ...all]) sessions.set(value.id, value); },
    /** The next answer to this route is made at once and arrives when the returned function is called. */
    hold(route: string) { let release = () => {}; held.set(route, new Promise(resolve => { release = resolve; })); return () => release(); },
  };
  const read = (path: string, query: URLSearchParams): Reply => {
    const before = query.get('before');
    const timing = query.get('setTiming') === '1' && (!state.historyOnlyTiming || path === '/v1/history');
    const all = [...sessions.values()].map(({ durationMinutes, sets, ...session }) => ({
      ...session, sets: timing ? sets : sets.map(({ performedAt, ...set }) => set),
      ...(!state.historyOnlyTiming && query.get('duration') === '1' ? { durationMinutes } : {}),
    }));
    const sets = all.flatMap(value => value.sets).filter(set => set.status === 'confirmed');
    const sum = { repetitions: sets.reduce((total, set) => total + set.reps, 0), volumeKg: sets.reduce((total, set) => total + set.reps * set.weightKg, 0) };
    if (path === '/v1/history') {
      const from = all.findIndex(value => value.id === before) + 1, items = all.slice(from, from + 20);
      return { status: 200, body: { items, nextBefore: all.length > from + 20 ? items.at(-1)!.id : null } };
    }
    if (path === '/v1/stats') return { status: 200, body: { completedSessions: all.filter(value => value.status === 'completed').length, confirmedSets: sets.length,
      ...sum, byExercise: sets.length ? [{ exerciseId: 'row', confirmedSets: sets.length, ...sum, maxWeightKg: Math.max(...sets.map(set => set.weightKg)) }] : [], units: { load: 'kg', volume: 'kg-repetitions' }, includesActiveConfirmedSets: true } };
    if (path === '/v1/workout-sessions/active') return { status: 200, body: { session: all.find(value => value.status === 'active') ?? null } };
    const session = all.find(value => value.id === path.replace('/v1/workout-sessions/', ''));
    return session ? { status: 200, body: session } : { status: 404, body: { error: { code: 'not_found', message: 'Not found' } } };
  };
  const write = (path: string, key: string, body: Record<string, unknown>): Reply => {
    const [, sessionId, rest] = /^\/v1\/workout-sessions\/([^/]+)\/(.*)$/.exec(path)!, session = sessions.get(sessionId!)!, revision = session.revision + 1;
    const [, setId, voids] = /^sets\/([^/]+)(\/void)?$/.exec(rest!) ?? [], old = session.sets.find(set => set.id === setId);
    if (old && body.expectedRevision !== old.revision) return refuse('stale_revision');
    if (!old && !body.next && body.expectedRevision !== session.revision) return refuse('stale_revision');
    if (rest === 'sets') state.adds.push({ key, body });
    if (!old && session.status !== 'active' && !(rest === 'sets' && body.version === 2 && body.allowCompleted === true)) return refuse('session_completed');
    if (rest === 'complete') {
      const { durationMinutes, ...before } = session;
      const done = { ...before, status: 'completed' as const, completedAt: new Date().toISOString(), revision };
      sessions.set(session.id, done);
      return { status: 200, body: { ...done, sets: done.sets.map(({ performedAt, ...set }) => set) } };
    }
    if (!old && state.refusing(key)) return { status: 422, body: { error: { code: 'invalid_set', message: 'That set can’t be saved.' } } };
    if (!old && session.sets.length >= 100) return refuse('set_limit_reached');
    const { next: _, expectedRevision: __, version, performedAt, clientNow, allowCompleted, ...fields } = body;
    const set = old ? { ...old, ...fields, ...(voids ? { status: 'voided' as const } : {}), revision: old.revision + 1 }
      : { ...savedSet(session.sets.length + 1), ...fields, id: key, ...state.setTime(body) } as PerformedSet;
    const { durationMinutes, ...before } = session;
    sessions.set(session.id, { ...before, revision, sets: old ? session.sets.map(item => item.id === setId ? set : item) : [...session.sets, set] });
    const { performedAt: correctedTime, ...receipt } = set;
    return { status: 200, body: { set: receipt, sessionRevision: revision } };
  };
  const fetcher = async (url: unknown, init?: RequestInit) => {
    const { pathname: path, searchParams } = new URL(String(url)), route = `${init?.method} ${path}`, wait = held.get(route);
    if (state.failing(route)) throw new Error('Synthetic lost request');
    held.delete(route);
    const key = new Headers(init?.headers).get('Idempotency-Key');
    if (key !== null) state.writes++;
    const reply = key === null ? read(path, searchParams) : receipts.get(key) ?? write(path, key, JSON.parse(String(init?.body)) as Record<string, unknown>);
    if (key !== null && reply.status === 200) receipts.set(key, reply);
    if (key !== null && state.losing) throw new Error('Synthetic lost reply');
    const text = JSON.stringify(reply.body); // as it is now, however late it arrives
    await wait;
    const response = new Response(text, { status: reply.status });
    response.json = async () => JSON.parse(text) as unknown;
    return response;
  };
  return Object.assign(state, { fetcher: fetcher as typeof fetch });
}

export const settle = () => act(async () => { for (let i = 0; i < 6; i++) await new Promise(resolve => setImmediate(resolve)); });
export const press = async (name: string | RegExp) => { await fireEvent.press(screen.getByRole('button', { name })); await settle(); };
export const tap = async (id: string) => { await fireEvent.press(screen.getByTestId(id)); await settle(); };
export const tab = async (name: string) => { await fireEvent.press(screen.getByRole('tab', { name })); await settle(); };

/** A fresh app process. `signOut` ends the account's session before the screens have gone, as the shell does. */
export async function openApp(backend: ReturnType<typeof server>, appMode: 'basic' | 'advanced' = 'basic', adaptiveCoach = false, accountId = 'account-1', plans = [plan]) {
  await cleanup();
  const api = new FormTransport('https://form.renderer.invalid', { async load() { return null; }, async save() {}, async clear() {} }, backend.fetcher);
  const auth = api.captureAuthContext(), resources = new FormResources(api);
  // Load the source port statically to keep FormResources' dynamic import out of Jest.
  resources.sourceTraining = async () => createSourceTrainingResources(api.request.bind(api), () => {
    if (!auth.isCurrent()) throw new Error('Expired synthetic session');
  });
  let signedIn = true;
  const training = <TrainingSlot account={{ ...account, accountId }} resources={resources} appMode={appMode} adaptiveCoach={adaptiveCoach} sessionGeneration="first"
    isCurrentSession={() => signedIn && auth.isCurrent()} plans={plans} storedPlans={plans} activePlan={plans[0]!}
    exercises={[{ id: 'row', name: 'Dumbbell row', loadLabel: 'kg', retired: false, provenance: {}, requiredConstraints: [], cues: [] }]}
    entitlements={null} openAccount={() => {}} openPlans={() => {}} openPlan={() => {}} openCues={() => {}} openSettings={() => {}}
    savedFirstPlanDestination={() => null} reload={async () => {}} />;
  const home = (covered: boolean) => <HiddenScreens hidden={covered}>{training}</HiddenScreens>;
  const app = await render(home(false), {
    wrapper: ({ children }: React.PropsWithChildren) => <FoundationProvider reduceMotion>{children}</FoundationProvider>,
  });
  await settle();
  return { signOut() { signedIn = false; }, async cover(covered: boolean) { await app.rerender(home(covered)); await settle(); } };
}
