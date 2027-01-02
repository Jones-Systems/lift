import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';
import { Hono } from 'hono';
import { isoWeekday } from '../src/activity/calendar.js';
import { catalogSeed, exerciseSeed } from '../src/catalog.js';
import { coachDeletion, coachOwnedTables, coachTurn, createCoachLifecycleAdapter, mountCoachRoutes,
  type CoachCompletionPort, type CoachEditResult, type CoachHistory, type CoachProposal } from '../src/coach/index.js';
import { Domain } from '../src/domain.js';
import { customExerciseCreate } from '../src/custom-exercises/schemas.js';
import { changeCustomExercise, createCustomExercise, listCustomExercises } from '../src/custom-exercises/service.js';
import { DomainError, errorBody } from '../src/errors.js';
import { createCanonicalAccountWriter } from '../src/integration/account-modules/canonical-writer.js';
import { buildAccountExport } from '../src/lifecycle/export.js';
import type { ExportNext } from '../src/lifecycle/types.js';
import { createScheduleService } from '../src/schedule/service.js';
import { savedLegacyPlan } from '../src/schemas.js';
import { fixture } from './integration/account-modules/fixture.js';

function setup(t: TestContext, completion?: CoachCompletionPort) {
  const f = fixture();
  t.after(f.close);
  const { db, one, two } = f, domain = new Domain(db), writer = createCanonicalAccountWriter(db);
  const custom = { id: 'custom-bridge', name: 'Bench bridge', cues: [], requiredConstraints: [] };
  for (const ex of [...catalogSeed, custom]) db.prepare('INSERT INTO exercises(id,data) VALUES(?,?)').run(ex.id, JSON.stringify(ex));
  const items = ['goblet-squat', 'floor-press', 'supported-row'].map((exerciseId, i) =>
    ({ id: 'item-' + i, exerciseId, setTarget: 4, repMin: 6, repMax: 9, targetKg: 20 }));
  const create = (actor = one) => writer.lifecycle.withActiveWrite(actor, () =>
    domain.createPlan(actor.accountId, { name: 'Strength A', minutes: 40, items }));
  const plan = create(), path = `/v1/plans/${plan.id}/edits`;
  const current = () => savedLegacyPlan.parse(domain.plan(one.accountId, plan.id));
  const app = new Hono(), invalidated: number[] = [];
  const options = { rejectWrite: false, listCalls: 0 };
  app.onError((error, c) => {
    if (error instanceof DomainError) return c.json(errorBody(error), error.status);
    throw error;
  });
  mountCoachRoutes(app, {
    domain, writer, context: c => c.req.header('x-actor') === 'two' ? two : one,
    ...(completion ? { completion } : {}),
    listExercises: accountId => {
      options.listCalls++;
      return domain.exercises(accountId).filter(ex => ex.id !== custom.id || accountId === one.accountId);
    },
    afterPlanWriteWithinWrite: (actor, saved) => {
      writer.assertWithinWrite(actor);
      assert.equal(domain.plan(actor.accountId, saved.id).revision, saved.revision);
      if (options.rejectWrite) throw new DomainError(503, 'test_invalidation_failed');
      invalidated.push(saved.revision);
    },
  });
  const request = async <T = unknown>(url: string, body?: unknown, key?: string, actor = one, status = 200): Promise<T> => {
    const response = await app.request(url, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { 'content-type': 'application/json', 'x-actor': actor.authUserId, ...(key ? { 'idempotency-key': key } : {}) },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const result = await response.json() as T;
    assert.equal(response.status, status, JSON.stringify(result));
    return result;
  };
  const refused = async (url: string, body: unknown, key: string | undefined, status: number, code: string, actor = one) => {
    const result = await request<{ error: { code: string } }>(url, body, key, actor, status);
    assert.equal(result.error.code, code);
  };
  const turn = async (message: string, extra = {}, actor = one) =>
    coachTurn.parse(await request('/v1/coach/turn', { message, ...extra }, undefined, actor));
  const history = (query = '', actor = one) => request<CoachHistory>('/v1/coach/history' + query, undefined, undefined, actor);
  return { ...f, domain, writer, create, plan, path, current, request, refused, turn, history, invalidated, options, custom };
}

test('rules use real schedule, preferences, catalog, completed sessions and confirmed sets only', async t => {
  const f = setup(t), { accountId } = f.one;
  assert.equal(coachDeletion.installed(f.db), false);
  assert.deepEqual(await f.history(), { items: [], nextBefore: null, changes: [] });
  assert.equal(coachDeletion.installed(f.db), false);
  assert.match((await f.turn('Show my recent workouts')).reply, /no completed workouts/);
  f.writer.lifecycle.withActiveWrite(f.one, () => {
    const session = f.domain.startSession(accountId, f.plan.id, 1);
    const occurrenceId = session.occurrences[0]!.id;
    f.domain.createSet(accountId, session.id, { occurrenceId, setNumber: 1, reps: 7, weightKg: 12, status: 'confirmed', expectedRevision: 1 });
    f.domain.createSet(accountId, session.id, { occurrenceId, setNumber: 2, reps: 9, weightKg: 60, status: 'draft', expectedRevision: 2 });
    f.domain.completeSession(accountId, session.id, 3);
    f.domain.patchDocument(accountId, 'profile', { expectedRevision: 0, goals: ['Build consistency'] });
    f.domain.patchDocument(accountId, 'preferences', { expectedRevision: 0, sessionMinutes: 47 });
    createScheduleService(f.domain).putTemplate(accountId, { expectedRevision: 0, zone: 'UTC', template: [
      { weekday: isoWeekday(new Date().toISOString().slice(0, 10)) % 7 + 1, planId: f.plan.id, time: { kind: 'exact', at: '09:15' } },
    ] });
  });
  const before = f.db.prepare('SELECT count(*) n FROM document_revisions').get();
  const stats = await f.turn('How are my stats?', { inputMode: 'voice' });
  assert.equal(stats.engine, 'rules'); assert.equal(stats.inputMode, 'voice'); assert.equal(stats.proposal, null);
  assert.match(stats.reply, /1 completed workout.*1 confirmed set.*7 reps.*84 kg-reps/);
  assert.match((await f.turn('How many sets did I do?')).reply, /1 confirmed set/);
  assert.match((await f.turn('How much did I lift on squats?')).reply, /Goblet squat.*7 reps.*12 kg/);
  assert.match((await f.turn('What is my weekly volume?')).reply, /Week of \d{4}-\d\d-\d\d.*84 kg-reps/);
  assert.match((await f.turn('My last workout?')).reply, /\d{4}-\d\d-\d\d.*Strength A.*1 confirmed/);
  assert.match((await f.turn('What is my plan?')).reply, /Strength A.*40 minutes.*Goblet squat/);
  assert.match((await f.turn('Show my schedule')).reply, /\d{4}-\d\d-\d\d.*Strength A.*09:15/);
  const squat = catalogSeed.find(exercise => exercise.id === 'goblet-squat')!;
  assert.equal((await f.turn('Any squat cues?')).reply,
    squat.name + ' — ' + [...squat.requiredConstraints, ...squat.cues].map(cue => cue.text).join(' '));
  assert.match((await f.turn('My goals?')).reply, /Build consistency.*47 minutes/);
  assert.deepEqual(f.db.prepare('SELECT count(*) n FROM document_revisions').get(), before);
  assert.deepEqual(f.current(), f.plan);
  const first = await f.history('?limit=2');
  assert.equal(first.items[0]?.message, 'My goals?'); assert.ok(first.nextBefore);
  const second = await f.history('?limit=2&before=' + first.nextBefore);
  assert.equal(second.items[0]?.message, 'Show my schedule');
});

test('Coach describes an unset starter load without prescribing zero or replacing a saved weight', async t => {
  const { one, domain, turn } = setup(t);
  const plan = domain.createPlan(one.accountId, { name: 'Starter', minutes: 25, items: [
    { id: 'starter-goblet-squat', exerciseId: 'goblet-squat', setTarget: 2, repMin: 8, repMax: 12, targetKg: 0 },
    { id: 'starter-calf-raise', exerciseId: 'calf-raise', setTarget: 2, repMin: 8, repMax: 12, targetKg: 0 },
    { id: 'starter-floor-press', exerciseId: 'floor-press', setTarget: 2, repMin: 8, repMax: 12, targetKg: 1 },
  ] });
  const { reply } = await turn('Show my plan', { planId: plan.id });
  assert.match(reply, /Goblet squat .*choose your weight.*Standing calf raise .*body weight.*floor press .*at 1 kg/);
  assert.doesNotMatch(reply, /at 0 kg/);
});

test('each history page carries its own applied and undone proposals across intervening messages', async t => {
  const f = setup(t);
  async function apply(minutes: number) {
    const { proposal } = await f.turn('shorten today to ' + minutes + ' minutes');
    assert.ok(proposal);
    return f.request<CoachEditResult>(f.path, { expectedRevision: proposal.expectedPlanRevision,
      proposalId: proposal.proposalId, operations: proposal.operations }, 'apply-' + minutes);
  }
  const first = await apply(30);
  await f.request(f.path + '/' + first.changeId + '/undo', { expectedRevision: first.toRevision }, 'undo');
  const second = await apply(25);
  await f.turn('Show my schedule');
  await apply(20);
  const recent = await f.history('?limit=2');
  assert.ok(recent.nextBefore);
  const earlier = await f.history('?limit=2&before=' + recent.nextBefore);
  assert.deepEqual(earlier.changes.map(change => change.changeId), [second.changeId, first.changeId]);
  assert.equal(earlier.changes[0]!.undoneAt, null);
  assert.ok(earlier.changes[1]!.undoneAt);
  assert.deepEqual(recent.changes.map(change => change.proposalId), [recent.items[0]!.proposal!.proposalId]);
});

test('Coach keeps session names separate from current and retired plan movements', async t => {
  const { one, db, domain, turn } = setup(t), account = one.accountId;
  createCustomExercise(db, account, 'create', customExerciseCreate.parse({ name: 'Original press' }));
  const [exercise] = listCustomExercises(db, account);
  assert.ok(exercise);
  const plan = domain.createPlan(account, { name: 'Separate plan', minutes: 25, items: [
    { id: 'one', exerciseId: exercise.id, setTarget: 3, repMin: 6, repMax: 8, targetKg: 20 },
  ] });
  const session = domain.startSession(account, plan.id, plan.revision);
  changeCustomExercise(db, account, exercise.id, 'edit', { operation: 'patch', input: { expectedRevision: 1, name: 'Renamed press' } });
  const planned = () => turn('Show my plan', { planId: plan.id });
  const active = () => turn('What is my active workout?');
  assert.match((await planned()).reply, /Renamed press/);
  assert.match((await active()).reply, /Original press/);
  changeCustomExercise(db, account, exercise.id, 'retire', { operation: 'retire', input: { expectedRevision: 2 } });
  for (const message of ['Add Renamed press', 'Swap Renamed press for Renamed press']) {
    const result = await turn(message, { planId: plan.id });
    assert.equal(result.proposal, null);
    assert.match(result.reply, /retired/i);
  }
  assert.doesNotMatch((await planned()).reply, /cx_|Original press/);
  assert.match((await active()).reply, /Original press/);
  domain.completeSession(account, session.id, 1);
  const last = await turn('Show my last workout');
  assert.match(last.reply, /Original press/);
  assert.doesNotMatch(last.reply, /cx_|Renamed press/);
});

function planWithRetiredExercise(t: TestContext) {
  const f = setup(t), account = f.one.accountId;
  for (const [index, name] of ['Atlas hold', 'Beacon lift'].entries())
    createCustomExercise(f.db, account, 'create-' + index, customExerciseCreate.parse({ name }));
  const items = listCustomExercises(f.db, account).sort((a, b) => a.name.localeCompare(b.name))
    .map((ex, i) => ({ ...f.plan.items[i]!, id: 'custom-' + i, exerciseId: ex.id }));
  f.domain.patchPlan(account, f.plan.id, { expectedRevision: 1, items });
  const retire = (index: number) => changeCustomExercise(f.db, account, items[index]!.exerciseId,
    'retire-' + index, { operation: 'retire', input: { expectedRevision: 1 } });
  retire(0);
  return { ...f, items, retire };
}

test('Coach previews and applies duration changes with a retained retired custom exercise', async t => {
  const f = planWithRetiredExercise(t);
  const { proposal } = await f.turn('shorten today to 20 minutes');
  assert.ok(proposal);
  assert.equal(proposal.kind, 'update_minutes');
  assert.match(proposal.changed.join(' '), /Atlas hold/);
  assert.deepEqual(proposal.previewItems, f.items.map(item => ({ ...item, setTarget: 2 })));
  const edit = await f.request<CoachEditResult>(f.path, { expectedRevision: 2, proposalId: proposal.proposalId,
    operations: proposal.operations }, 'duration');
  assert.deepEqual(edit.plan.items, proposal.previewItems);
  assert.equal(f.current().minutes, 20);
});

test('Coach can remove one retired custom exercise by name while retaining another', async t => {
  const f = planWithRetiredExercise(t);
  f.retire(1);
  const { proposal } = await f.turn('remove Atlas hold');
  assert.ok(proposal);
  assert.deepEqual(proposal.previewItems, [f.items[1]]);
  const edit = await f.request<CoachEditResult>(f.path, { expectedRevision: 2, proposalId: proposal.proposalId,
    operations: proposal.operations }, 'remove');
  assert.deepEqual(edit.plan.items, proposal.previewItems);
  await f.refused(f.path, { expectedRevision: 3, operations: [{ kind: 'add_item', item: f.items[0] }] },
    'restore', 404, 'not_found');
  assert.deepEqual(f.current(), edit.plan);
});

test('Coach cannot add or swap to a retired custom exercise even when the plan still references it', async t => {
  const f = planWithRetiredExercise(t), retired = f.items[0]!, active = f.items[1]!;
  for (const message of ['add Atlas hold', 'swap Beacon lift for Atlas hold'])
    assert.equal((await f.turn(message)).proposal, null);
  for (const operations of [
    [{ kind: 'add_item', item: { ...retired, id: 'new-item' } }],
    [{ kind: 'swap_exercise', itemId: active.id, exerciseId: retired.exerciseId }],
    [{ kind: 'remove_item', itemId: retired.id }, { kind: 'add_item', item: retired }],
  ]) await f.refused(f.path, { expectedRevision: 2, operations }, 'retired', 404, 'not_found');
  assert.deepEqual(f.current().items, f.items);
});

test('safety always precedes proposals, context lookup and optional completion', async t => {
  let calls = 0;
  const f = setup(t, { complete: async () => { calls++; return 'Local test provider.'; } });
  for (const symptom of ['sharp knee pain', 'chest pain', 'my chest feels tight', 'radiating pain', 'I feel dizzy',
    'diagnose a torn ACL', 'medical emergency', 'my knee hurts', "I can't breathe", 'I cannot breathe', 'I can not breathe']) {
    const turn = await f.turn(symptom + ', shorten today to 20 minutes', { inputMode: 'voice' });
    assert.equal(turn.safetyHold, true, symptom); assert.equal(turn.engine, 'rules'); assert.equal(turn.proposal, null);
    assert.match(turn.reply, /Stop exercising/);
    if (/chest|breathe/.test(symptom)) assert.match(turn.reply, /emergency services immediately/);
  }
  assert.equal(f.options.listCalls, 0); assert.equal(calls, 0);
  assert.equal((await f.turn('Any ideas for staying motivated?')).engine, 'provider');
  assert.equal((await f.turn('Show me my stats')).engine, 'rules');
  assert.equal(calls, 1); assert.deepEqual(f.current(), f.plan);
});

test('breathing negations with Unicode or spaced apostrophes stop before context, completion or edits', async t => {
  let calls = 0;
  const f = setup(t, { complete: async () => { calls++; return 'Local test provider.'; } });
  for (const message of [
    'I can\u02bct breathe', 'I can\u2018t breathe', 'I can\u2019t breathe', 'I can\uff07t breathe',
    'I can\u02b9t breathe', 'I can\u2032t breathe', 'I can\u0060t breathe',
    "I can ' t breathe", "I can 't breathe", "I can' t breathe",
    'I can\u02bct breathe, shorten today to 20 minutes',
  ]) {
    const turn = await f.turn(message);
    assert.equal(turn.safetyHold, true, message);
    assert.equal(turn.proposal, null, message);
    assert.match(turn.reply, /emergency services immediately/, message);
    assert.equal(f.options.listCalls, 0, message);
    assert.equal(calls, 0, message);
  }
  const normal = await f.turn('I can breathe, shorten today to 20 minutes');
  assert.equal(normal.safetyHold, false);
  assert.equal(normal.proposal?.kind, 'update_minutes');
});

test('every preview applies exactly once after training, preserves the workout snapshot and undoes into a new revision', async t => {
  const f = setup(t), id = f.one.accountId;
  const started = f.writer.lifecycle.withActiveWrite(f.one, () => f.domain.startSession(id, f.plan.id, 1));
  assert.match((await f.turn('What is my active workout?')).reply, /In progress.*Strength A.*40 minutes/);
  const session = f.writer.lifecycle.withActiveWrite(f.one, () => f.domain.completeSession(id, started.id, 1));
  const cases: [string, CoachProposal['kind'], (plan: typeof f.plan) => void][] = [
    ['shorten today to 20 minutes', 'update_minutes', plan => { assert.equal(plan.minutes, 20); assert.equal(plan.items[0]!.setTarget, 2); }],
    ['I only have 25 minutes', 'update_minutes', plan => assert.equal(plan.minutes, 25)],
    ['lengthen the workout to 50 minutes', 'update_minutes', plan => assert.equal(plan.minutes, 50)],
    ['swap squat for calf raise', 'swap_exercise', plan => {
      assert.equal(plan.items[0]!.exerciseId, 'calf-raise'); assert.notEqual(plan.items[0]!.id, f.plan.items[0]!.id);
      assert.equal(plan.items[0]!.targetKg, 0);
    }],
    ['replace floor press with Bench bridge', 'swap_exercise', plan => assert.equal(plan.items[1]!.exerciseId, f.custom.id)],
    ['move rows before presses', 'reorder_items', plan => assert.deepEqual(plan.items.map(i => i.id), ['item-0', 'item-2', 'item-1'])],
    ['put rows first', 'reorder_items', plan => assert.equal(plan.items[0]!.id, 'item-2')],
    ['drop to 3 sets', 'update_item', plan => assert.ok(plan.items.every(item => item.setTarget === 3))],
    ['change squat reps to 8-10', 'update_item', plan => {
      assert.equal(plan.items[0]!.repMin, 8); assert.equal(plan.items[0]!.repMax, 10); assert.equal(plan.items[1]!.repMax, 9);
    }],
    ['change reps to 8-10', 'update_item', plan => assert.ok(plan.items.every(item => item.repMin === 8 && item.repMax === 10))],
    ['increase squat weight by 5 kg', 'update_item', plan => assert.equal(plan.items[0]!.targetKg, 25)],
    ['increase squat weight by 10 lbs', 'update_item', plan => assert.equal(plan.items[0]!.targetKg, 24.536)],
    ['add Bench bridge', 'add_item', plan => assert.equal(plan.items.at(-1)!.exerciseId, f.custom.id)],
    ['remove the squat', 'remove_item', plan => assert.deepEqual(plan.items, f.plan.items.slice(1))],
  ];
  for (const [message, kind, check] of cases) {
    const before = f.current();
    const { proposal } = await f.turn(message, { planId: f.plan.id });
    assert.ok(proposal, message); assert.equal(proposal.kind, kind);
    assert.equal(proposal.expectedPlanRevision, before.revision);
    assert.ok(proposal.kept.length && proposal.changed.length && proposal.why && proposal.summary);
    assert.deepEqual(f.current(), before);
    const input = { proposalId: proposal.proposalId, operations: proposal.operations, expectedRevision: before.revision };
    const edit = await f.request<CoachEditResult>(f.path, input, 'apply-' + before.revision);
    assert.equal(edit.fromRevision, before.revision); assert.equal(edit.toRevision, before.revision + 1);
    assert.deepEqual(edit.plan.items, proposal.previewItems); assert.deepEqual(edit.plan, f.current()); check(f.current());
    assert.deepEqual(f.domain.session(id, session.id), session);
    const url = f.path + '/' + edit.changeId + '/undo', undo = { expectedRevision: edit.toRevision };
    const restored = await f.request<CoachEditResult>(url, undo, 'undo-' + before.revision);
    assert.equal(restored.changeId, edit.changeId); assert.equal(restored.fromRevision, edit.toRevision);
    assert.equal(restored.toRevision, before.revision + 2);
    assert.deepEqual(f.current(), { ...before, revision: restored.toRevision, updatedAt: restored.plan.updatedAt });
    assert.deepEqual(f.domain.planRevision(id, f.plan.id, edit.toRevision).items, proposal.previewItems);
    assert.deepEqual(f.domain.session(id, session.id), session);
    assert.deepEqual(await f.request(url, undo, 'undo-' + before.revision), restored);
    assert.deepEqual(await f.request(f.path, input, 'apply-' + before.revision), edit);
  }
  assert.deepEqual(f.invalidated, Array.from({ length: cases.length * 2 }, (_, i) => i + 2));
  assert.ok((await f.history()).changes.every(change => !!change.undoneAt));
});

test('Coach interprets the direction and amount of each target independently', async t => {
  const f = setup(t);
  for (const message of ['Set squat to 3 sets and increase weight by 5 kg',
    'Reduce squat by 1 set and increase load by 5 kg']) {
    const { proposal } = await f.turn(message);
    assert.deepEqual(proposal?.previewItems, [{ ...f.plan.items[0], setTarget: 3, targetKg: 25 }, ...f.plan.items.slice(1)], message);
  }
  const mixed = await f.turn('Increase squat by 1 set, reduce reps by 2 and set weight to 17.5 kg');
  assert.deepEqual(mixed.proposal?.previewItems[0], { ...f.plan.items[0], setTarget: 5, repMin: 4, repMax: 7, targetKg: 17.5 });
  const absolute = await f.turn('Set squat to 3 sets of 8 reps at 25 kg');
  assert.deepEqual(absolute.proposal?.previewItems[0], { ...f.plan.items[0], setTarget: 3, repMin: 8, repMax: 8, targetKg: 25 });
  for (const message of ['Set squat to 3 sets and increase load', 'Set squat to 3 sets or 4 sets',
    'Reduce squat by 1 set and add 2 sets', 'Set squat to 3 sets and adjust load by 5 kg',
    'Set goblet squat to 3 sets and increase row by 5 kg', 'Reduce squat by 1 set and 5 kg']) {
    const answer = await f.turn(message);
    assert.equal(answer.proposal, null, message);
    assert.match(answer.reply, /\?/);
  }
  assert.deepEqual(f.current(), f.plan);
});

test('a trailing singular set shares the preceding increase or reduction', async t => {
  const f = setup(t);
  for (const [message, setTarget, targetKg] of [
    ['Increase squat by 5 kg and 1 set', 5, 25],
    ['Reduce squat by 5 kg and 1 set', 3, 15],
    ['Increase squat by 5 kg and a set', 5, 25],
  ] as const) {
    const { proposal } = await f.turn(message);
    assert.deepEqual(proposal?.previewItems, [{ ...f.plan.items[0], setTarget, targetKg }, ...f.plan.items.slice(1)], message);
  }
  assert.deepEqual(f.current(), f.plan);
});

test('an exercise missing from the plan never inherits the previous or selected item', async t => {
  const f = setup(t);
  for (const [message, missing, selection] of [
    ['Set squat to 3 sets and increase deadlift by 5 kg', /deadlift/i, {}],
    ['Set squat to 3 sets and increase leg press by 5 kg', /leg press/i, { itemId: 'item-0' }],
    ['Increase lunge by 5 kg', /lunge/i, { itemId: 'item-0' }],
  ] as const) {
    const answer = await f.turn(message, selection);
    assert.equal(answer.proposal, null, message);
    assert.match(answer.reply, missing);
    assert.match(answer.reply, /\?/);
  }
  assert.deepEqual(f.current(), f.plan);
});

test('Coach asks when a named edit conflicts with the selected row', async t => {
  const f = setup(t), selection = { itemId: 'item-2' };
  for (const message of ['remove the goblet squat', 'swap squat for calf raise', 'move squat first',
    'remove the lunge', 'remove the barbell row', 'remove squat and row']) {
    const answer = await f.turn(message, selection);
    assert.equal(answer.proposal, null, message);
    assert.match(answer.reply, /Which exercise/, message);
  }
  for (const message of ['remove it', 'remove this exercise', 'remove the row']) {
    const { proposal } = await f.turn(message, selection);
    assert.deepEqual(proposal?.operations, [{ kind: 'remove_item', itemId: selection.itemId }], message);
  }
  assert.deepEqual(f.current(), f.plan);
});

test('Coach ignores where a named exercise is when matching it', async t => {
  const f = setup(t), itemId = f.plan.items[0]!.id;
  for (const ending of ['', ' exercise', ' today', ' from today', ' from my plan', ' exercise from this workout',
    ' from today’s workout', ' from today please']) {
    for (const [subject, selection] of [['the squat', {}], ['the squat', { itemId }], ['it', { itemId }]] as const) {
      if (subject === 'it' && ending.startsWith(' exercise')) continue;
      const message = 'remove ' + subject + ending;
      assert.deepEqual((await f.turn(message, selection)).proposal?.operations, [{ kind: 'remove_item', itemId }], message);
    }
    const message = 'remove the squat' + ending;
    assert.equal((await f.turn(message, { itemId: 'item-2' })).proposal, null, message);
  }
  assert.equal((await f.turn('remove the squat and row from my plan')).proposal, null);
  assert.deepEqual(f.current(), f.plan);
});

test('Coach respects an exact catalog ID or name even when only a similar exercise is in the plan', async t => {
  const f = setup(t), pike = { ...f.plan.items[0]!, id: 'pike', exerciseId: 'starter-pike-push-up' };
  for (const ex of exerciseSeed.filter(ex => ex.id === 'starter-push-up' || ex.id === pike.exerciseId))
    f.db.prepare('INSERT INTO exercises(id,data) VALUES(?,?)').run(ex.id, JSON.stringify(ex));
  f.domain.patchPlan(f.one.accountId, f.plan.id, { expectedRevision: 1, items: [pike, ...f.plan.items.slice(1)] });
  for (const selection of [{ itemId: pike.id }, {}]) {
    for (const message of ['remove starter-push-up', 'remove the push-up', 'set push-up to 3 sets']) {
      const answer = await f.turn(message, selection);
      assert.equal(answer.proposal, null, message);
      assert.match(answer.reply, /Which exercise/, message);
    }
    const { proposal } = await f.turn('remove the pike push-up', selection);
    assert.deepEqual(proposal?.operations, [{ kind: 'remove_item', itemId: pike.id }]);
  }
});

test('Coach keeps leading words that belong to an exact exercise name', async t => {
  const f = setup(t), account = f.one.accountId;
  createCustomExercise(f.db, account, 'create', customExerciseCreate.parse({ name: 'My Goblet Squat' }));
  const [exercise] = listCustomExercises(f.db, account);
  assert.ok(exercise);
  const custom = { ...f.plan.items[0]!, id: 'custom-squat', exerciseId: exercise.id };
  f.domain.patchPlan(account, f.plan.id, { expectedRevision: 1, items: [...f.plan.items, custom] });
  const message = 'remove "My Goblet Squat"';
  for (const selection of [{}, { itemId: custom.id }]) {
    const { proposal } = await f.turn(message, selection);
    assert.deepEqual(proposal?.operations, [{ kind: 'remove_item', itemId: custom.id }]);
  }
  assert.equal((await f.turn(message, { itemId: f.plan.items[0]!.id })).proposal, null);
  assert.deepEqual((await f.turn('remove the goblet squat')).proposal?.operations,
    [{ kind: 'remove_item', itemId: f.plan.items[0]!.id }]);
});

test('Coach asks for whole minutes instead of using the tail of a fractional duration', async t => {
  const f = setup(t);
  for (const message of ['shorten today by ½ minute', 'shorten today to 20½ minutes', 'shorten today to 20 ⅓ minutes',
    'shorten today to 20.5 minutes', 'shorten today by .5 minutes', 'set the workout to 20,5 min',
    'add 1/5 minutes', 'shorten today by 1 / 2 minute', 'shorten today by 1⁄2 minute',
    'shorten today by ½ a minute', 'shorten today by 1∕2 minute', 'shorten today by 1 ∕ 2 a minute']) {
    const answer = await f.turn(message);
    assert.equal(answer.proposal, null, message);
    assert.match(answer.reply, /whole minutes/i, message);
  }
  assert.deepEqual(f.current(), f.plan);
});

test('Coach accepts whole minutes after punctuation and in relative and hyphenated requests', async t => {
  const f = setup(t);
  for (const message of ['shorten today to 20 minutes', 'shorten today by 20 min', 'make this a 20-minute workout',
    'Shorten Day 1, 20 minutes', 'Shorten Day 1. 20 minutes', 'Shorten it... 20 minutes', 'Shorten today (quick), 20 minutes']) {
    const { proposal } = await f.turn(message);
    assert.deepEqual(proposal?.operations[0], { kind: 'update_minutes', minutes: 20 }, message);
    assert.ok(proposal?.previewItems.every(item => item.setTarget === 2), message);
  }
  assert.deepEqual(f.current(), f.plan);
});

test('ambiguous requests and out-of-range targets leave the plan alone', async t => {
  const f = setup(t);
  for (const message of ['add dumbbell', 'put rows before rows', 'set squat to 55 sets', 'shorten today to 2 minutes',
    'replace squat with unlisted', 'do not remove squat', 'increase squat weight by 600 kg']) {
    assert.equal((await f.turn(message)).proposal, null, message);
  }
  const turn = await f.turn('set weight to 15 kg', { planId: f.plan.id, itemId: 'item-1' });
  assert.equal(turn.proposal?.previewItems[1]!.targetKg, 15);
  assert.deepEqual(f.current(), f.plan);
});

test('strict operations, proposal identity, mismatched retries, stale edits and intervening manual edits fail closed', async t => {
  const f = setup(t);
  const { proposal } = await f.turn('shorten today to 20 minutes');
  assert.ok(proposal);
  const input = { expectedRevision: 1, operations: [{ kind: 'update_minutes', minutes: 30 }] };
  await f.refused(f.path, input, undefined, 400, 'idempotency_key_required');
  await f.refused(f.path, { ...input, proposalId: proposal.proposalId }, 'mismatch', 409, 'coach_proposal_mismatch');
  for (const operation of [
    { kind: 'update_minutes', minutes: 181 }, { kind: 'update_minutes', minutes: 20, extra: true },
    { kind: 'remove_item', itemId: 'item-0', force: true }, { kind: 'update_item', itemId: 'item-0' },
    { kind: 'update_item', itemId: 'item-0', targetKg: -5 }, { kind: 'update_item', itemId: 'item-0', repMin: 10, repMax: 5 },
    { kind: 'add_item', item: { ...f.plan.items[0], setTarget: 21 } }, { kind: 'reorder_items', itemIds: [] },
    { kind: 'swap_exercise', exerciseId: 'calf-raise' }, { kind: 'raw' },
  ]) await f.refused(f.path, { expectedRevision: 1, operations: [operation] }, 'invalid', 422, 'invalid_request');
  await f.refused(f.path, { expectedRevision: 1, operations: [...input.operations,
    { kind: 'reorder_items', itemIds: ['item-0', 'item-1', 'item-1'] }] }, 'order', 422, 'invalid_item_order');
  assert.deepEqual(f.current(), f.plan);
  f.options.rejectWrite = true;
  await f.refused(f.path, input, 'key', 503, 'test_invalidation_failed');
  assert.deepEqual(f.current(), f.plan); assert.equal((await f.history()).changes.length, 0);
  f.options.rejectWrite = false;
  const change = await f.request<CoachEditResult>(f.path, input, 'key');
  assert.deepEqual(await f.request(f.path, input, 'key'), change);
  await f.refused(f.path, { ...input, reason: 'Revised' }, 'key', 409, 'idempotency_mismatch');
  await f.refused(f.path, input, 'new-key', 409, 'stale_revision');
  const url = f.path + '/' + change.changeId + '/undo';
  await f.refused(url, { expectedRevision: 2 }, undefined, 400, 'idempotency_key_required');
  await f.refused(url, { expectedRevision: 1 }, 'old', 409, 'stale_revision');
  const manual = f.domain.patchPlan(f.one.accountId, f.plan.id, { expectedRevision: 2, minutes: 55 });
  for (const expectedRevision of [2, 3]) await f.refused(url, { expectedRevision }, 'undo', 409, 'plan_changed_since_coach_edit');
  assert.deepEqual(f.current(), manual);
  assert.equal((await f.history()).changes[0]!.undoneAt, null);
  assert.deepEqual(f.invalidated, [2]);
});

test('another account cannot address turns, plans, proposals, custom exercises or changes', async t => {
  const f = setup(t), second = f.create(f.two);
  const turn = await f.turn('add Bench bridge');
  assert.ok(turn.proposal);
  const input = { expectedRevision: 1, proposalId: turn.proposal.proposalId, operations: turn.proposal.operations };
  const edit = await f.request<CoachEditResult>(f.path, input, 'key');
  assert.deepEqual(await f.history('', f.two), { items: [], nextBefore: null, changes: [] });
  await f.refused('/v1/coach/turn', { message: 'Show my plan', planId: f.plan.id }, undefined, 404, 'not_found', f.two);
  assert.equal((await f.turn('add Bench bridge', {}, f.two)).proposal, null);
  await f.refused(f.path, input, 'key', 404, 'not_found', f.two);
  const path = `/v1/plans/${second.id}/edits`;
  await f.refused(path, input, 'key', 404, 'not_found', f.two);
  await f.refused(path, { expectedRevision: 1, operations: input.operations }, 'key', 404, 'not_found', f.two);
  await f.refused(path + '/' + edit.changeId + '/undo', { expectedRevision: 1 }, 'undo', 404, 'not_found', f.two);
  assert.deepEqual(f.domain.plan(f.two.accountId, second.id), second);
  assert.deepEqual(f.current(), edit.plan);
});

test('account export projects scoped, resumable records and purge erases both lazy tables', async t => {
  const f = setup(t), adapter = createCoachLifecycleAdapter(f.db);
  assert.equal(adapter.inventory(f.one).count, 0);
  const other = await f.turn('Show my schedule', {}, f.two);
  const { proposal } = await f.turn('move rows before presses');
  assert.ok(proposal);
  const change = await f.request<CoachEditResult>(f.path, { expectedRevision: 1, proposalId: proposal.proposalId,
    operations: proposal.operations }, 'synthetic-command-key');
  assert.equal(adapter.inventory(f.one).count, 2);
  const exportPage = (next?: ExportNext) => {
    const result = buildAccountExport(f.db, f.one, f.writer.lifecycle.assertActive, [adapter], undefined, next, next ? 65536 : 1);
    const rows = (JSON.parse(result.json) as { records: { category: string; value: { kind: string; next?: ExportNext; remaining?: number; unqualified?: number } }[] }).records
      .filter(row => row.category === 'coach').map(row => row.value);
    for (const row of rows) if (row.kind === 'manifest') assert.equal(row.unqualified, 0);
    return rows;
  };
  const next = exportPage().at(-1)?.next;
  assert.ok(next);
  const records = exportPage(next);
  assert.deepEqual(records.map(row => row.kind), ['turn', 'edit', 'manifest']);
  const json = JSON.stringify(records);
  assert.ok(json.includes(proposal.proposalId) && json.includes(change.changeId));
  assert.ok(!json.includes(other.turnId) && !json.includes(f.one.accountId) && !json.includes('synthetic-command-key'));
  assert.doesNotMatch(json, /password|credential|secret|hash|jws|oauth|otp|hmac|bearer|cookie|token|binding|private.?log|internal|raw.?body|raw.?coach|derived.?plan/i);
  const first: unknown[] = [];
  adapter.export(f.one, { snapshotAtMs: Date.now(), append: (_, value) => first.push(value), remainingBytes: () => first.length ? 0 : 65536 });
  const firstManifest = first.at(-1) as { next: ExportNext; unqualified?: number };
  assert.equal(firstManifest.unqualified, 0);
  const cursor = firstManifest.next;
  assert.equal(cursor.after, 1);
  assert.deepEqual([first[0], ...exportPage(cursor).slice(0, -1)], records.slice(0, -1));
  await f.request(f.path + '/' + change.changeId + '/undo', { expectedRevision: 2 }, 'undo');
  assert.throws(() => exportPage(next), (error: unknown) => error instanceof DomainError && error.code === 'account_export_changed');
  const { changes } = await f.history();
  assert.equal(changes.length, 1);
  const applied = changes[0]!;
  assert.ok(applied.undoneAt);
  assert.equal(applied.summary, proposal.summary);
  assert.ok(!('action' in applied));
  const fresh = exportPage().at(-1)!;
  assert.ok(fresh.next);
  assert.equal(fresh.remaining, 3);
  assert.equal(adapter.inventory(f.one).count, 3);
  const events = exportPage(fresh.next);
  assert.deepEqual(events, [
    records[0],
    { kind: 'edit', action: 'apply', ...applied },
    { kind: 'edit', action: 'undo', ...applied, fromRevision: 2, toRevision: 3,
      summary: 'Restored Strength A from revision 1.', createdAt: applied.undoneAt, undoneAt: null },
    { kind: 'manifest', exported: 3, remaining: 0, unqualified: 0 },
  ]);
  const split: unknown[] = [];
  adapter.export(f.one, { snapshotAtMs: Date.now(), append: (_, value) => split.push(value), remainingBytes: () => split.length < 2 ? 65536 : 0 });
  const last = { ...fresh.next, after: 2 };
  assert.deepEqual(split, [events[0], events[1], { kind: 'manifest', exported: 2, remaining: 1, unqualified: 0, next: last }]);
  assert.deepEqual(exportPage(last), [events[2], { kind: 'manifest', exported: 1, remaining: 0, unqualified: 0 }]);
  assert.equal(adapter.purge('synthetic', f.one.accountId).status, 'complete');
  for (const table of coachOwnedTables) assert.equal(f.db.prepare(`SELECT 1 FROM ${table} WHERE account_id=?`).get(f.one.accountId), undefined);
  assert.equal(adapter.purge('synthetic', f.one.accountId).count, 0);
  assert.deepEqual((await f.history('', f.two)).items, [other]);
});

test('provider failure falls back locally and suppression during completion prevents a late save', async t => {
  let suppress = false;
  const f = setup(t, { complete: async () => {
    if (!suppress) throw new Error('simulated outage');
    f.ledger.recordDisable({ accountId: f.one.accountId, authUserId: f.one.authUserId, epoch: 1, requestId: 'test', disabledAtMs: Date.now() });
    return 'Should never reach the account';
  } });
  assert.equal((await f.turn('Help me focus')).engine, 'rules');
  suppress = true;
  await f.refused('/v1/coach/turn', { message: 'Help me focus again' }, undefined, 403, 'account_disabled');
  assert.deepEqual(f.db.prepare('SELECT count(*) n FROM coach_turns').get(), { n: 1 });
});

test('medical and joint symptoms override edits, ordinary soreness gets calm guidance, neither calls a provider', async t => {
  let calls = 0;
  const f = setup(t, { complete: async () => { calls++; return 'Unexpected completion'; } });
  for (const message of [
    'How do I squat with sore knees', 'sore kneees', 'my knee is sore when I squat', 'sore shoulder after lifting',
    'joint pain', 'I have sharp shooting pain', 'my foot is numb', 'tingling in my fingers', 'dizzyness', 'dizyness',
    'I feel faint', 'I fainted', 'chest pressure', 'I am pregnant', 'pregnent', 'during pregnancy', 'recent surgery',
    'surjery', 'post-op', 'I feel sick', 'recovering from illness', 'I have a fever', 'prescription medicines',
    'on medication', 'need medical clearance', 'swap squat because my knee hurts', 'swap squat for calf raise because my knee hurts',
    'no pain but dizzy', 'normal soreness and a swollen knee', 'no sharp pain but chest pain', 'severe muscle soreness',
  ]) {
    const turn = await f.turn(message);
    assert.equal(turn.safetyHold, true, message);
    assert.equal(turn.proposal, null, message);
    assert.equal(turn.choices, undefined);
    assert.match(turn.reply, /medical|healthcare|emergency/);
  }
  for (const message of ['my quads are a little sore after leg day, normal muscle soreness, no sharp pain',
    'no pain, just normal soreness', 'DOMS after lifting', 'ordinary post-workout muscle soreness',
    'my muscles are sore after training, shorten today', 'sore hamstrings after leg day']) {
    const turn = await f.turn(message);
    assert.equal(turn.safetyHold, false, message);
    assert.equal(turn.proposal, null);
    assert.match(turn.reply, /rest/);
    assert.doesNotMatch(turn.reply, /emergency|diagnos|train through/i);
  }
  assert.equal(calls, 0);
  assert.equal(f.options.listCalls, 0);
  assert.equal(f.db.prepare('SELECT count(*) FROM coach_turns WHERE proposal_id IS NOT NULL').pluck().get(), 0);
});

test('Coach choices lead to real swap and rest-day previews, logging instructions and an honest fallback', async t => {
  const f = setup(t);
  const choose = ({ message, planId, itemId }: { message: string; planId?: string | undefined; itemId?: string | undefined }) =>
    f.turn(message, { planId, itemId });
  const swap = await f.turn('Swap an exercise');
  assert.match(swap.reply, /Goblet squat/);
  assert.equal(swap.choices?.length, 3);
  const replacements = await choose(swap.choices![0]!);
  const preview = await choose(replacements.choices![0]!);
  assert.equal(preview.proposal?.kind, 'swap_exercise');
  assert.equal(preview.proposal?.previewItems[0]?.exerciseId, replacements.choices![0]!.message.split(' ').at(-1));
  assert.deepEqual((await f.history()).items.at(-1)?.choices, swap.choices);
  const today = isoWeekday(new Date().toISOString().slice(0, 10));
  const save = (weekday: number, expectedRevision: number) => f.writer.lifecycle.withActiveWrite(f.one, () =>
    createScheduleService(f.domain).putTemplate(f.one.accountId, { expectedRevision, zone: 'UTC', template: [{ weekday, planId: f.plan.id }] }));
  save(today % 7 + 1, 0);
  const rest = await f.turn('Shorten today');
  assert.match(rest.reply, /rest day.*Strength A/);
  assert.equal(rest.proposal, null);
  assert.equal((await choose(rest.choices![0]!)).proposal?.planId, f.plan.id);
  save(today, 1);
  assert.equal((await f.turn('Shorten today')).proposal?.kind, 'update_minutes');
  assert.match((await f.turn('Help me log')).reply, /start the workout.*confirm/);
  for (const message of ['What is the capital of France?', 'When does the train arrive?', 'What is the weather this week?', 'What is the weather today?', 'How much is a ticket?']) {
    const unknown = await f.turn(message);
    assert.match(unknown.reply, /can’t answer/);
    assert.doesNotMatch(unknown.reply, /next planned workout/);
    assert.match((await choose(unknown.choices![0]!)).reply, /Week of/);
  }
  assert.equal(f.current().revision, 1);
});

test('apply rechecks a workout started after preview, with load comparisons in the preferred unit', async t => {
  const f = setup(t), account = f.one.accountId;
  const write = <T>(fn: () => T) => f.writer.lifecycle.withActiveWrite(f.one, fn);
  write(() => f.domain.patchDocument(account, 'preferences', { expectedRevision: 0, loadUnit: 'lb' }));
  const { proposal } = await f.turn('increase squat weight by 5 lb');
  assert.ok(proposal);
  assert.match(proposal.changed[0]!, /44.09 → 49.09 lb/);
  assert.equal(proposal.previewItems[0]!.targetKg, 22.268);
  const input = { proposalId: proposal.proposalId, expectedRevision: 1, operations: proposal.operations };
  const workout = write(() => f.domain.startSession(account, f.plan.id, 1));
  assert.match((await f.turn('Help me log')).reply, /Goblet squat.*lb/);
  await f.refused(f.path, input, 'apply-after-start', 409, 'workout_in_progress');
  assert.deepEqual(f.current(), f.plan);
  assert.deepEqual(f.invalidated, []);
  assert.deepEqual(f.domain.session(account, workout.id), workout);
  write(() => f.domain.completeSession(account, workout.id, 1));
  const edit = await f.request<CoachEditResult>(f.path, input, 'apply-after-start');
  assert.equal(edit.toRevision, 2);
  write(() => f.domain.startSession(account, f.plan.id, 2));
  assert.deepEqual(await f.request(f.path, input, 'apply-after-start'), edit);
  await f.refused(f.path + '/' + edit.changeId + '/undo', { expectedRevision: 2 }, 'undo-during-workout', 409, 'workout_in_progress');
});
