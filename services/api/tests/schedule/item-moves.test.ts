import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { createPlanItemMoves } from '../../src/planning/item-moves.js';
import type { ItemMove } from '../../src/schedule/schemas.js';
import { rejects, scheduleFixture } from './fixture.js';

function moves(t: TestContext) {
  const f = scheduleFixture(t);
  const invalidated: string[] = [];
  const port = createPlanItemMoves(f.domain, f.writer, { afterPlanWriteWithinWrite: (_actor, plan) => { invalidated.push(`${plan.id}@${plan.revision}`); } });
  const upper = f.createPlan('Upper', [f.item('u1'), f.item('u2', 'exercise-b'), f.item('u3', 'exercise-c')]);
  const lower = f.createPlan('Lower', [f.item('l1', 'exercise-b'), f.item('l2', 'exercise-c')]);
  const move = (key: string, input: ItemMove) => f.within(() => port.move(f.one, key, input));
  const undo = (moveId: string, expectedRevisions: Record<string, number>) => f.within(() => port.undo(f.one, moveId, { expectedRevisions }));
  const ids = (planId: string) => f.domain.plan(f.one.accountId, planId).items.map(item => item.id);
  const revisionOf = (planId: string) => f.domain.plan(f.one.accountId, planId).revision;
  return { ...f, port, invalidated, upper, lower, move, undo, ids, revisionOf };
}

test('reorder within one plan writes one revision and undo restores the previous order', t => {
  const f = moves(t);
  const result = f.move('reorder-1', { fromPlanId: f.upper.id, itemId: 'u3', toPlanId: f.upper.id, position: 0, expectedRevisions: { [f.upper.id]: 1 } });
  assert.equal(result.status, 200);
  assert.deepEqual(f.ids(f.upper.id), ['u3', 'u1', 'u2']);
  assert.deepEqual((result.body as { revisions: unknown }).revisions, [{ planId: f.upper.id, fromRevision: 1, toRevision: 2 }]);
  assert.deepEqual(f.invalidated, [`${f.upper.id}@2`]);
  f.undo('reorder-1', { [f.upper.id]: 2 });
  assert.deepEqual(f.ids(f.upper.id), ['u1', 'u2', 'u3']);
  assert.equal(f.revisionOf(f.upper.id), 3, 'undo appends a revision rather than rewriting history');
  assert.deepEqual(f.domain.planRevision(f.one.accountId, f.upper.id, 2).items.map(item => item.id), ['u3', 'u1', 'u2']);
  rejects(() => f.move('noop', { fromPlanId: f.upper.id, itemId: 'u1', toPlanId: f.upper.id, position: 0, expectedRevisions: { [f.upper.id]: 3 } }), 422, 'item_move_noop');
  rejects(() => f.move('far', { fromPlanId: f.upper.id, itemId: 'u1', toPlanId: f.upper.id, position: 3, expectedRevisions: { [f.upper.id]: 3 } }), 422, 'invalid_item_position');
});

test('a cross-plan move changes both plans in one transaction, is idempotent by key and leaves a session in progress unchanged', t => {
  const f = moves(t);
  const session = f.within(() => f.domain.startSession(f.one.accountId, f.upper.id, 1));
  const input = { fromPlanId: f.upper.id, itemId: 'u2', toPlanId: f.lower.id, position: 1, expectedRevisions: { [f.upper.id]: 1, [f.lower.id]: 1 } };
  const first = f.move('cross-1', input);
  assert.deepEqual(f.ids(f.upper.id), ['u1', 'u3']); assert.deepEqual(f.ids(f.lower.id), ['l1', 'u2', 'l2']);
  assert.deepEqual(f.move('cross-1', input), first, 'the same key returns the same receipt');
  assert.equal(f.revisionOf(f.upper.id), 2); assert.equal(f.revisionOf(f.lower.id), 2);
  rejects(() => f.move('cross-1', { ...input, position: 0 }), 409, 'idempotency_mismatch');
  assert.deepEqual(f.domain.session(f.one.accountId, session.id).planSnapshot.items.map(item => item.id), ['u1', 'u2', 'u3']);
  assert.deepEqual((first.body as { plans: { id: string }[] }).plans.map(plan => plan.id), [f.upper.id, f.lower.id]);
  f.undo('cross-1', { [f.upper.id]: 2, [f.lower.id]: 2 });
  assert.deepEqual(f.ids(f.upper.id), ['u1', 'u2', 'u3']); assert.deepEqual(f.ids(f.lower.id), ['l1', 'l2']);
  const replay = f.undo('cross-1', { [f.upper.id]: 2, [f.lower.id]: 2 });
  assert.equal((replay.body as { undoOf: string }).undoOf, 'cross-1', 'undo is idempotent by move');
  assert.equal(f.revisionOf(f.upper.id), 3);
});

test('stale revisions on either plan, a full target or an invalid move change nothing', t => {
  const f = moves(t);
  const rows = () => f.db.prepare('SELECT plan_id,revision FROM plan_revisions WHERE account_id=? ORDER BY plan_id,revision').all(f.one.accountId);
  const before = rows();
  const base = { fromPlanId: f.upper.id, itemId: 'u1', toPlanId: f.lower.id, position: 0 };
  rejects(() => f.move('stale-to', { ...base, expectedRevisions: { [f.upper.id]: 1, [f.lower.id]: 9 } }), 409, 'stale_revision');
  rejects(() => f.move('stale-from', { ...base, expectedRevisions: { [f.upper.id]: 0, [f.lower.id]: 1 } }), 409, 'stale_revision');
  rejects(() => f.move('mismatch', { ...base, expectedRevisions: { [f.upper.id]: 1 } }), 422, 'plan_revisions_mismatch');
  rejects(() => f.move('missing', { ...base, itemId: 'nope', expectedRevisions: { [f.upper.id]: 1, [f.lower.id]: 1 } }), 404, 'plan_item_not_found');
  const full = f.createPlan('Full', Array.from({ length: 50 }, (_, i) => f.item(`full-${i}`)));
  rejects(() => f.move('limit', { ...base, toPlanId: full.id, expectedRevisions: { [f.upper.id]: 1, [full.id]: 1 } }), 422, 'plan_item_limit');
  // The target once held another exercise under the same item id, so its write fails after the source write.
  const reused = f.createPlan('Reused', [f.item('u1', 'exercise-b'), f.item('r2')]);
  f.within(() => f.domain.patchPlan(f.one.accountId, reused.id, { expectedRevision: 1, items: [f.item('r2')] }));
  rejects(() => f.move('identity', { ...base, toPlanId: reused.id, expectedRevisions: { [f.upper.id]: 1, [reused.id]: 2 } }), 409, 'item_identity_conflict');
  assert.equal(f.revisionOf(f.upper.id), 1, 'the source plan write rolled back with the failed target write');
  assert.deepEqual(f.ids(f.upper.id), ['u1', 'u2', 'u3']);
  f.invalidated.length = 0; // the rolled-back source write ran its in-transaction callback
  const single = f.createPlan('Single', [f.item('s1')]);
  rejects(() => f.move('last', { fromPlanId: single.id, itemId: 's1', toPlanId: f.lower.id, position: 0,
    expectedRevisions: { [single.id]: 1, [f.lower.id]: 1 } }), 422, 'plan_requires_item');
  const archived = f.createPlan('Archived');
  f.within(() => f.domain.archivePlan(f.one.accountId, archived.id, 1));
  rejects(() => f.move('archived', { ...base, toPlanId: archived.id, expectedRevisions: { [f.upper.id]: 1, [archived.id]: 2 } }), 409, 'plan_archived');
  assert.deepEqual(rows().filter(row => [f.upper.id, f.lower.id].includes((row as { plan_id: string }).plan_id)), before);
  assert.deepEqual(f.invalidated, []);
  assert.equal((f.db.prepare("SELECT count(*) AS n FROM command_receipts WHERE operation='plan.item_move'").get() as { n: number }).n, 0);
});

test('swap within a plan and between plans; undo refuses once a plan has changed since', t => {
  const f = moves(t);
  f.move('swap-in', { kind: 'swap', first: { planId: f.upper.id, itemId: 'u1' }, second: { planId: f.upper.id, itemId: 'u3' }, expectedRevisions: { [f.upper.id]: 1 } });
  assert.deepEqual(f.ids(f.upper.id), ['u3', 'u2', 'u1']);
  f.move('swap-across', { kind: 'swap', first: { planId: f.upper.id, itemId: 'u2' }, second: { planId: f.lower.id, itemId: 'l2' },
    expectedRevisions: { [f.upper.id]: 2, [f.lower.id]: 1 } });
  assert.deepEqual(f.ids(f.upper.id), ['u3', 'l2', 'u1']); assert.deepEqual(f.ids(f.lower.id), ['l1', 'u2']);
  f.within(() => f.domain.patchPlan(f.one.accountId, f.lower.id, { expectedRevision: 2, name: 'Renamed' }));
  rejects(() => f.undo('swap-across', { [f.upper.id]: 3, [f.lower.id]: 3 }), 409, 'plan_changed_since_move');
  rejects(() => f.undo('swap-across', { [f.upper.id]: 3, [f.lower.id]: 2 }), 409, 'stale_revision');
  rejects(() => f.undo('unknown-move', { [f.upper.id]: 3 }), 404, 'item_move_not_found');
  rejects(() => f.move('swap-self', { kind: 'swap', first: { planId: f.upper.id, itemId: 'u1' }, second: { planId: f.upper.id, itemId: 'u1' },
    expectedRevisions: { [f.upper.id]: 3 } }), 422, 'item_move_noop');
  assert.deepEqual(f.ids(f.upper.id), ['u3', 'l2', 'u1']);
});

test('moves require the canonical writer and a synchronous invalidation binding', t => {
  const f = moves(t);
  assert.throws(() => createPlanItemMoves(f.domain, f.writer, {} as never), /plan_invalidation_binding_required/);
  assert.throws(() => f.port.move(f.one, 'outside', { fromPlanId: f.upper.id, itemId: 'u1', toPlanId: f.upper.id, position: 2,
    expectedRevisions: { [f.upper.id]: 1 } }));
  assert.equal(f.revisionOf(f.upper.id), 1);
});

test('reordering one day\'s exercises: stable order, replay by key and only the latest move can be undone', t => {
  // "Move up" and "Move down" are same-plan moves; `position` indexes the list with the moved item removed.
  const f = moves(t);
  const reorder = (key: string, itemId: string, position: number, revision: number) =>
    f.move(key, { fromPlanId: f.upper.id, itemId, toPlanId: f.upper.id, position, expectedRevisions: { [f.upper.id]: revision } });
  const down = reorder('down-u1', 'u1', 1, 1);
  assert.deepEqual(f.ids(f.upper.id), ['u2', 'u1', 'u3'], 'the others keep their relative order');
  assert.deepEqual(reorder('down-u1', 'u1', 1, 1), down, 'a retried request returns the first receipt and moves nothing again');
  assert.equal(f.revisionOf(f.upper.id), 2);
  rejects(() => reorder('down-u1', 'u1', 2, 1), 409, 'idempotency_mismatch');
  rejects(() => f.within(() => f.port.move(f.one, undefined, { fromPlanId: f.upper.id, itemId: 'u3', toPlanId: f.upper.id, position: 0,
    expectedRevisions: { [f.upper.id]: 2 } })), 400, 'idempotency_key_required');
  rejects(() => reorder('stale-up', 'u3', 1, 1), 409, 'stale_revision');
  reorder('up-u3', 'u3', 1, 2);
  assert.deepEqual(f.ids(f.upper.id), ['u2', 'u3', 'u1']);
  rejects(() => f.undo('down-u1', { [f.upper.id]: 3 }), 409, 'plan_changed_since_move');
  assert.deepEqual(f.ids(f.upper.id), ['u2', 'u3', 'u1'], 'an earlier move cannot be undone past a later one');
  f.undo('up-u3', { [f.upper.id]: 3 });
  assert.deepEqual(f.ids(f.upper.id), ['u2', 'u1', 'u3'], 'undo restores the order before the latest move');
  rejects(() => f.undo('down-u1', { [f.upper.id]: 4 }), 409, 'plan_changed_since_move');
  reorder('last-u2', 'u2', 2, 4);
  assert.deepEqual(f.ids(f.upper.id), ['u1', 'u3', 'u2'], 'the last position appends');
  assert.deepEqual(f.invalidated, [`${f.upper.id}@2`, `${f.upper.id}@3`, `${f.upper.id}@4`, `${f.upper.id}@5`]);
});

test('regression: cross-plan swap allows identical itemId on swapped slots while rejecting non-swapped collisions and exercise mismatches', t => {
  const f = moves(t);
  const itemA = { id: 'shared-1', exerciseId: 'exercise-a', setTarget: 3, repMin: 8, repMax: 12, targetKg: 20 };
  const itemB = { id: 'shared-1', exerciseId: 'exercise-a', setTarget: 5, repMin: 3, repMax: 5, targetKg: 40 };
  const planA = f.createPlan('PlanA', [itemA, f.item('a2', 'exercise-b')]);
  const planB = f.createPlan('PlanB', [itemB, f.item('b2', 'exercise-c')]);

  const swapped = f.move('swap-shared-id', {
    kind: 'swap',
    first: { planId: planA.id, itemId: 'shared-1' },
    second: { planId: planB.id, itemId: 'shared-1' },
    expectedRevisions: { [planA.id]: 1, [planB.id]: 1 },
  });
  assert.equal(swapped.status, 200);
  assert.deepEqual(f.domain.plan(f.one.accountId, planA.id).items[0], itemB);
  assert.deepEqual(f.domain.plan(f.one.accountId, planB.id).items[0], itemA);

  const undone = f.undo('swap-shared-id', { [planA.id]: 2, [planB.id]: 2 });
  assert.equal(undone.status, 200);
  assert.deepEqual(f.domain.plan(f.one.accountId, planA.id).items[0], itemA);
  assert.deepEqual(f.domain.plan(f.one.accountId, planB.id).items[0], itemB);

  // Colliding with a non-swapped slot in the opposite plan still rejects with 409 item_already_in_plan.
  rejects(() => f.move('swap-collision-b', {
    kind: 'swap',
    first: { planId: planA.id, itemId: 'shared-1' },
    second: { planId: planB.id, itemId: 'b2' },
    expectedRevisions: { [planA.id]: 3, [planB.id]: 3 },
  }), 409, 'item_already_in_plan');
  rejects(() => f.move('swap-collision-a', {
    kind: 'swap',
    first: { planId: planA.id, itemId: 'a2' },
    second: { planId: planB.id, itemId: 'shared-1' },
    expectedRevisions: { [planA.id]: 3, [planB.id]: 3 },
  }), 409, 'item_already_in_plan');
  assert.equal(f.revisionOf(planA.id), 3);
  assert.equal(f.revisionOf(planB.id), 3);

  // Swapping identical itemId across plans with different exerciseIds hits 409 item_identity_conflict and leaves both plans unchanged.
  const itemC = { id: 'shared-1', exerciseId: 'exercise-b', setTarget: 4, repMin: 6, repMax: 10, targetKg: 30 };
  const planC = f.createPlan('PlanC', [itemC]);
  rejects(() => f.move('swap-exercise-mismatch', {
    kind: 'swap',
    first: { planId: planA.id, itemId: 'shared-1' },
    second: { planId: planC.id, itemId: 'shared-1' },
    expectedRevisions: { [planA.id]: 3, [planC.id]: 1 },
  }), 409, 'item_identity_conflict');
  assert.equal(f.revisionOf(planA.id), 3);
  assert.equal(f.revisionOf(planC.id), 1);
  assert.deepEqual(f.domain.plan(f.one.accountId, planA.id).items[0], itemA);
  assert.deepEqual(f.domain.plan(f.one.accountId, planC.id).items[0], itemC);
});
