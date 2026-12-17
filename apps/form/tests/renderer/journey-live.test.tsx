import React from 'react';
import { expect, jest, test } from '@jest/globals';
import { act, render } from '@testing-library/react-native';
import { View } from 'react-native';
import { ApiError } from '../../src/api/client';
import type { Exercise, LegacyWorkoutSessionWire, Plan, SourcePlan, SourceWorkoutSession, StoredPlan } from '../../src/api/domain';
import { FormResources } from '../../src/api/resources';
import { createSourceTrainingResources } from '../../src/api/sourceTrainingResources';
import type { HomeSlotContext } from '../../src/features/contract';
import { LiveHome } from '../../src/journeys/account/live';
import type { JourneyPort } from '../../src/journeys/port';
import { nextDraft, samePerformance } from '../../src/journeys/training/progress';

jest.mock('expo-crypto', () => ({
  ...jest.requireActual<typeof import('expo-crypto')>('expo-crypto'),
  randomUUID: () => require('node:crypto').randomUUID(),
}));

const at = '2026-12-01T10:00:00Z', end = '2026-12-01T10:25:00Z';
const metadata = { id: 'plan', name: 'Twice', archived: false, revision: 3, createdAt: at, updatedAt: at };
const plan: Plan = { ...metadata, minutes: 25, items: ['a', 'b'].map(id => ({
  id, exerciseId: 'goblet-squat', setTarget: 2, repMin: 6, repMax: 10, targetKg: 12,
})) };
const session: LegacyWorkoutSessionWire = {
  id: 'session', planId: plan.id, planRevision: plan.revision, planSnapshot: plan,
  status: 'active', startedAt: at, completedAt: null, revision: 1, sets: [],
  occurrences: plan.items.map((target, position) => ({
    id: 'occ-' + target.id, itemId: target.id, exerciseId: target.exerciseId, position, target,
  })),
};
const completed = { ...session, status: 'completed' as const, revision: 2, completedAt: end };
const sourcePlan: SourcePlan = {
  ...metadata, id: 'source', schema: 'form.source-prescription-plan/v1', name: 'Practice',
  origin: { kind: 'form-adaptation', id: 'recipe', revision: '1' },
  duration: { kind: 'estimated-range', minMinutes: 10, maxMinutes: 15 },
  items: [{ id: 'item', native: { exercise_id: 'native', movement_pattern: 'reach', role: 'practice', sets: 2, rest_seconds: 0 },
    load: { kind: 'unspecified', basis: 'unknown' },
    registeredDomain: { exerciseId: 'registered', variantId: 'variant', recordDigest: 'a'.repeat(64),
      identity: { nativeId: 'native', repository: 'example', revision: '1', path: 'item', sha256: 'b'.repeat(64) },
      registration: { id: 'registration', revision: '1', digest: 'c'.repeat(64), bytes: 1 } } }],
};
const practice: SourceWorkoutSession = {
  ...session, id: 'practice', planId: sourcePlan.id, planSnapshot: sourcePlan, sets: [],
  occurrences: [{ id: 'reach', itemId: 'item', exerciseId: 'registered', position: 0, target: sourcePlan.items[0] }],
};
const squat: Exercise = {
  id: plan.items[0].exerciseId, name: 'Account squat', loadLabel: 'One dumbbell', retired: false, provenance: {},
  requiredConstraints: [{ id: 'fixed', text: 'Required by the catalog', required: true }], cues: [],
};
const reach: Exercise = {
  id: sourcePlan.items[0].registeredDomain.exerciseId, name: 'Registered reach', loadLabel: 'Load (unspecified basis)',
  retired: false, provenance: { cueStatus: 'withheld' }, requiredConstraints: [], cues: [],
};
const unknown = () => new ApiError(0, 'network_unavailable', 'Lost response', true);
const empty = { items: [], nextBefore: null };

function fixture(plans: StoredPlan[] = [plan]) {
  const request = jest.fn<Parameters<typeof createSourceTrainingResources>[0]>().mockResolvedValue(empty);
  const api = createSourceTrainingResources(request, () => {});
  const resources = new FormResources();
  jest.spyOn(resources, 'sourceTraining').mockResolvedValue(api);
  const exercises = jest.spyOn(resources, 'exercises').mockResolvedValue({ items: [squat, reach] });
  const cues = jest.spyOn(resources, 'cues').mockImplementation(async exerciseId => ({
    exerciseId, revision: 1, availableCues: [], kept: [], rejected: [], order: [], replacementRequested: [],
    requiredConstraints: exerciseId === squat.id ? [{ id: 'extra', text: 'Required by the account', required: true }] : [],
  }));
  jest.spyOn(resources, 'schedule').mockResolvedValue({
    revision: 1, zone: 'UTC', today: '2026-12-01', derived: false, changes: [], template: [], days: [],
  });
  const unregister = jest.fn();
  const register = jest.fn<NonNullable<HomeSlotContext['registerSourceTraining']>>(() => unregister);
  const ctx: HomeSlotContext = {
    account: { accountId: 'synthetic', appAccountToken: 'synthetic',
      onboarding: { revision: 1, step: 'review', answers: {}, preferences: {}, status: 'completed', completedAt: at },
      profile: { revision: 1, name: 'Test', age: null, heightCm: null, weightKg: null,
        trainingBackground: 'new', injuryHistory: '', goals: [] },
      preferences: { revision: 1, appMode: 'basic', mascot: 'none', animationStyle: 'short', loadUnit: 'kg', heightUnit: 'cm',
        coachVoice: 'direct', communication: 'concise', trainingDaysPerWeek: 3, sessionMinutes: 25,
        equipment: [], remindersEnabled: false } },
    sessionGeneration: 'first', isCurrentSession: () => true, resources, appMode: 'basic',
    plans: [plan], storedPlans: plans, activePlan: plan, exercises: [], entitlements: null,
    registerSourceTraining: register, savedFirstPlanDestination: () => null,
    openSettings: jest.fn(), openAccount: jest.fn(), openCues: jest.fn(), openPlan: jest.fn(), openPlans: jest.fn(),
    reload: async () => {},
  };
  let port!: JourneyPort;
  const screen = (context = ctx) => <LiveHome ctx={context} variant="tempo" render={next => {
    port = next;
    return <View />;
  }} />;
  return { screen, ctx, resources, request, register, unregister, exercises, cues, read: () => port };
}

test('restored history cannot log until the exact catalog row and required account cues are verified', async () => {
  const f = fixture([]);
  const draft = { key: 'occ-b', number: 1, reps: 8, kg: 12 };
  const add = jest.spyOn(f.resources, 'addSet').mockResolvedValue({ sessionRevision: 2, set: {
    id: 'saved', occurrenceId: draft.key, setNumber: 1, reps: 8, weightKg: 12, status: 'confirmed',
    revision: 1, createdAt: at, updatedAt: at,
  } });
  f.request.mockResolvedValueOnce({ items: [session], nextBefore: null }).mockResolvedValueOnce(session);
  f.exercises.mockRejectedValueOnce(unknown()).mockResolvedValueOnce({ items: [reach] });
  f.cues.mockRejectedValueOnce(unknown());
  await render(f.screen());
  expect(f.exercises).not.toHaveBeenCalled();
  await act(async () => { f.read().resume(); });
  const blocked = f.read();
  expect(blocked.active?.routine.moves).toEqual([]);
  expect(blocked.locked).toBe(false);
  expect(blocked.problem?.label).toBe('Reload exercises');
  const retry = blocked.problem!.retry!;
  await act(async () => { blocked.save(draft); retry(); retry(); });
  expect(f.exercises).toHaveBeenCalledTimes(2);
  expect(f.cues).not.toHaveBeenCalled();
  expect(f.read().problem?.label).toBe('Reload exercises');
  await act(async () => { f.read().save(draft); f.read().problem!.retry!(); });
  expect(f.cues.mock.calls).toEqual([[squat.id]]);
  expect(f.read().problem?.label).toBe('Reload cues');
  expect(f.read().active?.routine.moves).toEqual([]);
  await act(async () => { f.read().save(draft); f.read().problem!.retry!(); });
  expect(f.read().problem).toBeUndefined();
  expect(f.read().active?.routine.moves.map(move => move.key)).toEqual(['occ-a', 'occ-b']);
  expect(f.read().active?.routine.moves[1]).toMatchObject({ name: squat.name, loadLabel: squat.loadLabel,
    constraints: ['Required by the catalog', 'Required by the account'] });
  await act(async () => { blocked.save(draft); retry(); });
  expect(add).not.toHaveBeenCalled();
  expect(f.exercises).toHaveBeenCalledTimes(3);
  await act(async () => { f.read().save(draft); });
  expect(add).toHaveBeenCalledTimes(1);
  expect(f.read().active?.sets).toEqual([{ ...draft, id: 'saved' }]);
});

test('a missing catalog leaves source workouts resumable even while recovery is in flight', async () => {
  const f = fixture([]);
  let resolve!: (result: { items: Exercise[] }) => void;
  f.exercises.mockReturnValueOnce(new Promise(done => { resolve = done; }));
  f.request.mockResolvedValueOnce({ items: [practice], nextBefore: null }).mockResolvedValueOnce(practice);
  await render(f.screen());
  await act(async () => { f.read().resume(); });
  expect(f.read().problem?.message).toMatch(/Loading exercise details/);
  expect(f.read().active?.routine.moves).toEqual([]);
  await act(async () => {
    f.read().save({ key: 'reach', number: 1, reps: null, kg: null });
    f.read().finish();
    f.read().leave();
  });
  expect(f.read().paused?.id).toBe(practice.id);
  expect(f.read().active).toBeNull();
  await act(async () => { resolve({ items: [reach] }); });
  expect(f.read().problem).toBeUndefined();
  expect(f.read().catalog).toEqual([]);
  expect(f.cues).not.toHaveBeenCalled();
  expect(f.request.mock.calls.map(call => call[0])).toEqual(['/v1/history', '/v1/workout-sessions/practice', '/v1/history']);
});

test('an unknown start retains its exact key and plan across a rejected retry and reconciles a completed replay', async () => {
  const f = fixture([plan, sourcePlan]);
  const view = await render(f.screen());
  const old = f.read();
  f.request.mockRejectedValueOnce(unknown()).mockRejectedValueOnce(new ApiError(422, 'rejected', 'Rejected'))
    .mockResolvedValueOnce(session).mockResolvedValueOnce(completed);
  await act(async () => { old.start(); old.start(); });
  expect(f.read().locked).toBe(true);
  await view.rerender(f.screen({ ...f.ctx, storedPlans: [{ ...plan, revision: 5 }, sourcePlan] }));
  await act(async () => {
    f.read().selectPlan(sourcePlan.id);
    old.start();
    const retry = f.read().problem!.retry!;
    retry(); retry();
  });
  expect(f.read().locked).toBe(true);
  await act(async () => { f.read().problem!.retry!(); });
  const posts = f.request.mock.calls.filter(([, method]) => method === 'POST');
  expect(posts).toHaveLength(3);
  expect(posts[0]).toEqual(['/v1/workout-sessions', 'POST', { planId: 'plan', expectedPlanRevision: 3 }, expect.any(String)]);
  expect(posts).toEqual([posts[0], posts[0], posts[0]]);
  expect(f.read().active).toBeNull();
  expect(f.read().receipt?.id).toBe('session');
  expect(f.read().history.map(row => row.id)).toEqual(['session']);
});

test('occurrence writes lock synchronously, retain retries and skip voided numbers. Only verified completion releases the queue', async () => {
  const f = fixture();
  const draft = { key: 'occ-b', number: 1, reps: 8, kg: 12 };
  const set = { id: 'saved', occurrenceId: 'occ-b', setNumber: 1, reps: 8, weightKg: 12, revision: 1,
    status: 'confirmed' as const, createdAt: at, updatedAt: at };
  const edited = { ...set, revision: 2, reps: 9 };
  const removed = { ...edited, revision: 3, status: 'voided' as const };
  const next = { ...set, id: 'second', setNumber: 2 };
  const add = jest.spyOn(f.resources, 'addSet').mockRejectedValueOnce(unknown())
    .mockResolvedValueOnce({ set, sessionRevision: 2 }).mockResolvedValueOnce({ set: next, sessionRevision: 5 });
  const edit = jest.spyOn(f.resources, 'editSet').mockResolvedValue({ set: edited, sessionRevision: 3 });
  const remove = jest.spyOn(f.resources, 'voidSet').mockResolvedValue({ set: removed, sessionRevision: 4 });
  const finish = jest.spyOn(f.resources, 'completeWorkout').mockResolvedValueOnce({ ...completed, id: 'wrong' })
    .mockResolvedValueOnce({ ...completed, revision: 6, sets: [removed, next] });
  const view = await render(f.screen({ ...f.ctx, exercises: [squat] }));
  f.request.mockResolvedValueOnce(session);
  await act(async () => { f.read().start(); });
  const original = f.read();
  expect(original.active?.routine.moves.map(m => m.key)).toEqual(['occ-a', 'occ-b']);
  await act(async () => { original.save(draft); original.save(draft); original.finish(); original.leave(); });
  expect(f.read().locked).toBe(true);
  expect(f.read().active?.sets).toEqual([]);
  f.exercises.mockRejectedValueOnce(unknown());
  await view.rerender(f.screen());
  expect(f.read().active?.routine.moves).toEqual([]);
  expect(f.read().problem?.label).toBe('Try again');
  await act(async () => { f.read().leave(); f.read().finish(); f.read().problem!.retry!(); });
  expect(add.mock.calls).toEqual([add.mock.calls[0], add.mock.calls[0]]);
  expect(add.mock.calls[0][1]).toMatchObject({ occurrenceId: 'occ-b', setNumber: 1 });
  expect(finish).not.toHaveBeenCalled();
  expect(f.read().active?.sets).toEqual([{ ...draft, id: 'saved' }]);
  expect(f.read().problem?.label).toBe('Reload exercises');
  await act(async () => { f.read().save({ ...draft, id: 'saved', reps: 9 }); f.read().remove('saved'); f.read().finish(); });
  expect(edit).not.toHaveBeenCalled();
  expect(remove).not.toHaveBeenCalled();
  expect(finish).not.toHaveBeenCalled();
  await act(async () => { f.read().problem!.retry!(); });
  await act(async () => { original.leave(); original.save(draft); f.read().save({ ...draft, id: 'saved', reps: 9 }); });
  expect(edit.mock.calls[0][1]).toEqual(set);
  await act(async () => { f.read().remove('saved'); });
  expect(remove.mock.calls[0][1]).toEqual(edited);
  expect(f.read().active?.sets).toEqual([]);
  await act(async () => { f.read().save(draft); });
  expect(add.mock.calls[2][1].setNumber).toBe(2);
  await act(async () => { f.read().finish(); f.read().leave(); });
  expect(f.read().receipt).toBeNull();
  expect(f.read().locked).toBe(true);
  f.request.mockResolvedValueOnce({ items: [session], nextBefore: null });
  await act(async () => { f.read().problem!.retry!(); });
  expect(finish.mock.calls).toEqual([finish.mock.calls[0], finish.mock.calls[0]]);
  expect(f.read().receipt?.sets).toEqual([{ ...draft, number: 2, id: 'second' }]);
  expect(f.read().paused).toBeNull();
  f.request.mockRejectedValueOnce(unknown());
  await act(async () => { f.read().refresh!(); });
  expect(f.read().receipt?.id).toBe('session');
  await act(async () => { f.read().clearReceipt(); });
  expect(f.read().receipt).toBeNull();
  expect(f.read().history[0].id).toBe('session');
});

test('source selection requires the stored snapshot, controlled practice keeps its load basis without numeric fillers', async () => {
  const f = fixture([plan, sourcePlan]);
  await render(f.screen());
  const select = f.register.mock.calls[0][0];
  expect(select({ ...sourcePlan, name: 'Changed' })).toBe(false);
  await act(async () => { expect(select(sourcePlan)).toBe(true); });
  expect(f.read().plan?.moves[0]).toMatchObject({ id: 'registered', key: 'item', kind: 'source-practice',
    movement: null, restSeconds: 0, reps: null, kg: null });
  f.request.mockResolvedValueOnce(practice);
  await act(async () => { f.read().start(); });
  expect(f.cues.mock.calls).toEqual([[reach.id]]);
  expect(f.read().active?.routine.moves[0]).toMatchObject({ id: reach.id, loadLabel: reach.loadLabel,
    kind: 'source-practice', constraints: [], cues: [], reps: null, kg: null });
  const load = { state: 'knownValue' as const, unit: 'lb' as const, basis: 'perSide' as const, value: 3.5 };
  const draft = { key: 'reach', number: 1, reps: null, kg: null, reported: load };
  const input = { schema: 'form.source-performed-set/v2', occurrenceId: 'reach', setNumber: 1, status: 'confirmed',
    performance: { schema: 'form.source-performance/v2', kind: 'controlled-practice', load } };
  const set = { ...input, id: 'set', revision: 1, createdAt: at, updatedAt: at };
  f.request.mockResolvedValueOnce({ set, sessionRevision: 2 });
  await act(async () => { f.read().save({ ...draft, reps: 3 }); });
  expect(f.read().problem).toBeDefined();
  await act(async () => { f.read().save(draft); });
  expect(f.request.mock.calls.at(-1)?.[2]).toEqual({ ...input, expectedRevision: 1 });
  expect(f.read().active?.sets).toEqual([{ ...draft, id: 'set' }]);
  f.request.mockResolvedValueOnce({ set: { ...set, revision: 2 }, sessionRevision: 3 });
  await act(async () => { f.read().save({ ...draft, id: 'set', reported: undefined }); });
  expect(f.request.mock.calls.at(-1)?.[2]).toEqual({ schema: input.schema, status: 'confirmed',
    performance: input.performance, expectedRevision: 1 });
  await act(async () => { f.read().leave(); });
  expect(f.read().paused?.sets[0]).toEqual({ ...draft, id: 'set' });
});

test('a resumed source rep range distinguishes an omitted load from confirmed unknown and matches the editor receipt', async () => {
  const f = fixture();
  const item = sourcePlan.items[0];
  const target = { ...item, native: { ...item.native, rep_range: [5, 8] } };
  const fresh = { ...practice, planSnapshot: { ...sourcePlan, items: [target] },
    occurrences: [{ ...practice.occurrences[0], target }] };
  f.request.mockResolvedValueOnce({ items: [fresh], nextBefore: null }).mockResolvedValueOnce(fresh);
  await render(f.screen());
  await act(async () => { f.read().resume(); });
  const active = f.read().active!;
  const move = active.routine.moves[0];
  expect(move).toMatchObject({ kind: 'source-reps', reps: 5, repMax: 8, kg: null });
  const { draft } = nextDraft(active, move);
  const set = { id: 'one', occurrenceId: 'reach', setNumber: 1, status: 'confirmed', revision: 1, createdAt: at, updatedAt: at,
    schema: 'form.source-performed-set/v1', performance: { schema: 'form.source-performance/v1',
      kind: 'repetitions', reps: 5, load: { kind: 'unspecified', basis: 'unknown' } } };
  f.request.mockResolvedValueOnce({ set, sessionRevision: 2 });
  await act(async () => { f.read().save(draft); });
  expect(samePerformance(draft, f.read().active!.sets[0])).toBe(true);
  const reported = { state: 'unknown' as const, confirmed: true as const };
  f.request.mockResolvedValueOnce({ sessionRevision: 3, set: { ...set, id: 'two', setNumber: 2,
    schema: 'form.source-performed-set/v2', performance: { ...set.performance, schema: 'form.source-performance/v2', load: reported } } });
  await act(async () => { f.read().save({ ...draft, number: 2, reported }); });
  expect(f.read().active?.sets[1]).toMatchObject({ kg: null, reps: 5, reported });
});

test('paged history separates unfinished sessions, resumes from fresh data and isolates a new sign-in', async () => {
  const f = fixture();
  const first = { ...completed, id: 'recent' }, older = { ...completed, id: 'older', completedAt: at };
  f.request.mockResolvedValueOnce({ items: [session, first], nextBefore: 'opaque' })
    .mockResolvedValueOnce({ items: [first, older], nextBefore: null });
  const view = await render(f.screen());
  const more = f.read().moreHistory!;
  await act(async () => { more(); more(); });
  expect(f.request.mock.calls.map(call => call[0])).toEqual(['/v1/history', '/v1/history?before=opaque']);
  expect(f.read().history.map(row => row.id)).toEqual(['recent', 'older']);
  expect(f.read().paused?.id).toBe('session');
  const stale = f.read();
  let resolve!: (value: unknown) => void;
  f.request.mockImplementationOnce(() => new Promise(done => { resolve = done; }));
  await act(async () => { stale.resume(); stale.start(); });
  expect(f.request.mock.calls.at(-1)?.[0]).toBe('/v1/workout-sessions/session');
  expect(f.read().active).toBeNull();
  await view.rerender(f.screen({ ...f.ctx, sessionGeneration: 'second' }));
  expect(f.unregister).toHaveBeenCalledTimes(1);
  await act(async () => { resolve(completed); stale.resume(); stale.start(); more(); });
  expect(f.request).toHaveBeenCalledTimes(4);
  expect(f.read().history).toEqual([]);
  expect(f.read().active).toBeNull();
  expect(f.read().receipt).toBeNull();
});
