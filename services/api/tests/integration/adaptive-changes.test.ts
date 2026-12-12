import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test, { type TestContext } from 'node:test';
import { catalogSeed } from '../../src/catalog.js';
import { Domain } from '../../src/domain.js';
import { DomainError } from '../../src/errors.js';
import { createCanonicalAccountWriter } from '../../src/integration/account-modules/canonical-writer.js';
import { createAdaptiveChanges, createAdaptiveHost, type AdaptiveEvidence } from '../../src/integration/adaptive/index.js';
import { createConfirmedCaptureHost, type CaptureContent } from '../../src/integration/first-plan/confirmed-capture.js';
import type { AdaptiveCandidate, AdaptiveRequest } from '../../src/planning/adaptive/index.js';
import type { SourceRef } from '../../src/planning/constraints/index.js';
import { prescriptionKey } from '../../src/planning/first-plan/index.js';
import type { Preferences, Profile } from '../../src/schemas.js';
import { fixture as accountFixture } from './account-modules/fixture.js';

const source = (id: string): SourceRef => ({
  id, revision: '1', locator: 'synthetic:review', qualification: 'qualified', currentness: 'current',
});
const content: CaptureContent = {
  inventory: { id: 'questions', revision: '1', source: source('questions'),
    questions: [{ id: 'context', revision: '1', kind: 'text', prompt: 'Synthetic question', required: true }],
    consent: { id: 'consent', revision: '1', text: 'Synthetic permission' } },
  permission: { id: 'policy', revision: '1', inventoryId: 'questions', inventoryRevision: '1',
    statementId: 'consent', statementRevision: '1', decision: 'granted', retention: 'retain_confirmed_capture_and_history' },
};
function option(id: string, exerciseId: string, sets: number): AdaptiveCandidate {
  const item = { id, exerciseId, setTarget: sets, repMin: 6, repMax: 8, targetKg: 2 };
  const { provenance } = catalogSeed.find(row => row.id === exerciseId)!;
  return { id, source: source(id), effort: 'steady', plan: { name: `Private plan ${id}`, minutes: 10 * sets, items: [item] },
    items: [{ itemId: id, exerciseId, retired: false, source: source('exercise'),
      variantId: `${provenance.variant}:${provenance.sourceItemId}`, prescriptionKey: prescriptionKey(item),
      purposes: ['strength'], equipment: ['dumbbells'], contexts: 'any', demands: [] }] };
}
const usual = option('original', 'supported-row', 2);
const alternative = option('replacement', 'floor-press', 1);

function fixture(t: TestContext) {
  const { db, one: actor, two: other, close } = accountFixture();
  t.after(close);
  const domain = new Domain(db), writer = createCanonicalAccountWriter(db);
  for (const row of catalogSeed) db.prepare('INSERT INTO exercises(id,data) VALUES(?,?)').run(row.id, JSON.stringify(row));
  domain.patchDocument<Profile>(actor.accountId, 'profile', { expectedRevision: 0, age: 18 });
  domain.patchDocument<Preferences>(actor.accountId, 'preferences', { expectedRevision: 0, equipment: ['dumbbells'] });
  const plan = domain.createPlan(actor.accountId, usual.plan);
  const captureContent = { readWithinWrite: () => content };
  const captures = createConfirmedCaptureHost(domain, writer, captureContent);
  const review = captures.review(actor);
  assert.ok(review.status === 'ready');
  const confirmation = captures.confirm(actor, 'capture', { review: review.review, payload: {
    consent: { decision: 'granted', statementId: 'consent', statementRevision: '1' },
    answers: [{ questionId: 'context', questionRevision: '1', response: { state: 'answered', literal: 'Private answer' } }],
    facts: [], restrictionInventory: { response: { state: 'no', literal: 'None' }, instructionIds: [] },
  } });
  const capture = { ...confirmation.capture.pin, sessionId: actor.sessionId };
  const binding = { context: capture.contextKey, rules: '1', catalog: '1', preflight: '1' };
  const evidence: AdaptiveEvidence = {
    planId: plan.id, planRevision: plan.revision, catalogSource: source('catalog'),
    baseline: { source: usual.source, items: usual.items }, options: [usual, alternative],
    metadata: { source: source('constraints'), structuredContext: null, locks: [], preferences: [],
      purposes: { required: ['strength'], preferred: [] } },
    r1: { capture, captureFactIds: [], snapshot: { binding, current: binding, facts: [], rules: [], requiredFactIds: [],
      preflight: { complete: true, source: source('screen'), trainingState: 'self_directed', regions: [],
        restrictionCoverage: { complete: true, instructions: [], ruleIds: [] } } } },
  };
  const state: { evidence: AdaptiveEvidence | null } = { evidence };
  const host = createAdaptiveHost(domain, { writer, captureContent, readCurrent: context => {
    writer.assertWithinWrite(context);
    return state.evidence;
  } });
  const request: AdaptiveRequest = { planId: plan.id, expectedRevision: 1, turns: [{
    id: 'private-turn', source: 'user', at: new Date().toISOString(),
    facts: [{ id: 'private-check', kind: 'symptoms', value: 'none' }],
  }] };
  const proposal = host.propose(actor, request);
  assert.ok(proposal.status === 'proposed');
  const input = { request, decision: { choice: 'select', proposalId: proposal.proposalId, optionId: alternative.id } };
  const changeId = randomUUID(), undoKey = randomUUID();
  const undo = { changeId, planId: plan.id, expectedRevision: 2 };
  const invalidations: number[] = [];
  const changes = createAdaptiveChanges(domain, writer, host, (context, saved) => {
    writer.assertWithinWrite(context);
    assert.deepEqual(context, actor);
    assert.deepEqual(domain.plan(context.accountId, plan.id), saved);
    invalidations.push(saved.revision);
  });
  const current = () => domain.plan(actor.accountId, plan.id);
  const receipts = () => db.prepare("SELECT * FROM command_receipts WHERE operation LIKE 'adaptive.%' ORDER BY operation").all();
  return { db, domain, actor, other, writer, host, evidence, state, plan, input, changeId, undo, undoKey,
    changes, current, receipts, invalidations };
}

test('only explicit commands write full server plans, append history and invalidate once across replays', t => {
  const { domain, writer, actor, host, input, changes, changeId, plan, undo, undoKey, current, invalidations, receipts } = fixture(t);
  const selected = host.decide(actor, input);
  assert.ok(selected.status === 'selected' && !selected.applied);
  assert.deepEqual(current(), plan);
  assert.deepEqual(receipts(), []);
  const applied = changes.apply(actor, input, changeId);
  assert.deepEqual(applied, { status: 'applied', planId: plan.id, fromRevision: 1, toRevision: 2, changeId });
  assert.deepEqual(domain.planRevision(actor.accountId, plan.id, 2),
    { ...alternative.plan, id: plan.id, revision: 2, archived: false });
  assert.deepEqual(current(), { ...plan, ...alternative.plan, revision: 2, updatedAt: current().updatedAt });
  assert.throws(() => changes.apply(actor, { ...input, decision: { ...input.decision, optionId: usual.id } }, changeId),
    { code: 'idempotency_mismatch' });
  const undone = changes.undo(actor, undo, undoKey);
  assert.deepEqual(undone, { status: 'undone', planId: plan.id, fromRevision: 2, toRevision: 3, changeId });
  assert.deepEqual(current(), { ...plan, revision: 3, updatedAt: current().updatedAt });
  const stored = receipts();
  assert.equal(stored.length, 2);
  assert.doesNotMatch(JSON.stringify(stored), /Private|private-turn|private-check|symptoms|supported-row|floor-press|proposalId/);
  const restarted = createAdaptiveChanges(domain, writer, createAdaptiveHost(domain, { writer }),
    () => assert.fail('replay must not invalidate'));
  const edit = domain.patchPlan(actor.accountId, plan.id, { expectedRevision: 3, name: 'Later' });
  assert.deepEqual(restarted.apply(actor, input, changeId), applied);
  assert.deepEqual(restarted.undo(actor, undo, undoKey), undone);
  assert.throws(() => changes.undo(actor, { ...undo, expectedRevision: 4 }, undoKey), { code: 'idempotency_mismatch' });
  assert.deepEqual(current(), edit);
  assert.deepEqual(receipts(), stored);
  assert.deepEqual(invalidations, [2, 3]);
});

test('apply requires an exact, current, qualified selection under the bound writer', t => {
  const { actor, db, domain, host, changes, changeId, input, plan, evidence, state, receipts, current, invalidations } = fixture(t);
  const { decision, request } = input;
  assert.throws(() => createAdaptiveChanges(domain, createCanonicalAccountWriter(db), host, () => {}),
    { code: 'canonical_writer_unproved' });
  for (const key of [undefined, 'not-a-uuid'])
    assert.throws(() => changes.apply(actor, input, key), { code: 'idempotency_key_required' });
  for (const invalid of [{ ...input, plan: usual.plan }, { request, decision: { ...decision, plan: usual.plan } },
    { request, decision: { proposalId: decision.proposalId, choice: 'decline' } }])
    assert.throws(() => changes.apply(actor, invalid, changeId), { code: 'invalid_request' });
  const apply = () => changes.apply(actor, input, changeId);
  assert.throws(() => changes.apply(actor, { request, decision: { ...decision, optionId: 'invented' } }, changeId), DomainError);
  state.evidence = null;
  assert.throws(apply, DomainError);
  state.evidence = { ...evidence, options: [{ ...alternative, plan: { ...alternative.plan, name: 'Changed review' } }] };
  assert.throws(apply, DomainError);
  const { r1 } = evidence;
  state.evidence = { ...evidence, r1: { ...r1, snapshot: { ...r1.snapshot,
    preflight: { ...r1.snapshot.preflight, trainingState: 'urgent' } } } };
  const stopped = apply();
  assert.ok(stopped.status === 'interrupt' && stopped.route === 'emergency' && !stopped.applied);
  assert.deepEqual(stopped, host.decide(actor, input));
  assert.throws(() => domain.planRevision(actor.accountId, plan.id, 2), { code: 'not_found' });
  assert.equal(db.prepare('SELECT 1 FROM plan_item_ids WHERE plan_id=? AND id=?').get(plan.id, alternative.id), undefined);
  state.evidence = evidence;
  domain.patchDocument<Preferences>(actor.accountId, 'preferences', { expectedRevision: 1, sessionMinutes: 10 });
  assert.throws(apply, DomainError);
  assert.deepEqual(current(), plan);
  assert.deepEqual(invalidations, []);
  assert.deepEqual(receipts(), []);
});

test('Apply and Undo return the planner safety pause without writing or consuming either key', t => {
  const { actor, host, input, changes, changeId, undo, undoKey, state, evidence, plan, current, receipts, invalidations } = fixture(t);
  const { r1 } = evidence;
  const { preflight } = r1.snapshot;
  const apply = () => changes.apply(actor, input, changeId);
  const restore = () => changes.undo(actor, undo, undoKey);
  const empty = { ...input, request: { ...input.request, turns: [] } };
  assert.throws(() => changes.apply(actor, empty, changeId), { status: 409, code: 'adaptive_selection_unavailable' });
  const uncertain = { ...input, request: { ...input.request, turns: [{ ...input.request.turns[0]!,
    facts: [{ id: 'unsure', kind: 'symptoms', value: 'uncertain' }] }] } };
  const reported = changes.apply(actor, uncertain, changeId);
  assert.ok(reported.status === 'clarify' && reported.field === 'symptoms' && !reported.applied);
  assert.deepEqual(reported.evidenceIds, ['unsure']);
  const unknown: AdaptiveEvidence = { ...evidence, r1: { ...r1, snapshot: { ...r1.snapshot,
    preflight: { ...preflight, trainingState: 'safety_unknown' } } } };
  state.evidence = unknown;
  const pause = host.decide(actor, input);
  assert.ok(pause.status === 'clarify' && pause.field === 'symptoms' && !pause.applied);
  assert.match(pause.message, /Pause training/);
  assert.deepEqual(apply(), pause);
  assert.deepEqual(current(), plan);
  assert.deepEqual(receipts(), []);
  assert.deepEqual(invalidations, []);

  state.evidence = evidence;
  assert.equal(apply().status, 'applied');
  const changed = current(), stored = receipts();
  state.evidence = { ...unknown, planRevision: changed.revision };
  assert.deepEqual(restore(), pause);
  state.evidence = { ...evidence, r1: { ...r1, snapshot: { ...r1.snapshot,
    preflight: { ...preflight, regions: [{ region: 'knee', side: 'left', route: 'unknown' }] } } } };
  assert.deepEqual(restore(), pause);
  assert.deepEqual(current(), changed);
  assert.deepEqual(receipts(), stored);
  assert.deepEqual(invalidations, [2]);
  state.evidence = evidence;
  assert.equal(restore().status, 'undone');
  assert.deepEqual(invalidations, [2, 3]);
});

test('active workouts anywhere on the account block new edits, and undo cannot overwrite a later edit', t => {
  const { actor, other, domain, changes, plan, input, changeId, undo, undoKey, current, invalidations } = fixture(t);
  const second = domain.createPlan(actor.accountId, usual.plan);
  const active = () => domain.startSession(actor.accountId, second.id, 1);
  const first = active();
  assert.throws(() => changes.apply(actor, input, changeId), { code: 'workout_in_progress' });
  domain.completeSession(actor.accountId, first.id, first.revision);
  const applied = changes.apply(actor, input, changeId);
  assert.throws(() => changes.apply(other, input, changeId), { code: 'not_found' });
  assert.throws(() => changes.undo(other, undo, undoKey), { code: 'adaptive_change_not_found' });
  assert.throws(() => changes.undo(actor, undo, undefined), { code: 'idempotency_key_required' });
  assert.throws(() => changes.undo(actor, { ...undo, items: usual.plan.items }, undoKey), { code: 'invalid_request' });
  assert.throws(() => changes.undo(actor, { ...undo, planId: second.id }, undoKey), { code: 'plan_changed_since_apply' });
  const next = active();
  assert.throws(() => changes.undo(actor, undo, undoKey), { code: 'workout_in_progress' });
  assert.deepEqual(changes.apply(actor, input, changeId), applied);
  domain.completeSession(actor.accountId, next.id, next.revision);
  const later = domain.patchPlan(actor.accountId, plan.id, { expectedRevision: 2, minutes: 25 });
  assert.throws(() => changes.undo(actor, undo, undoKey), { code: 'stale_revision' });
  assert.throws(() => changes.undo(actor, { ...undo, expectedRevision: 3 }, undoKey), { code: 'plan_changed_since_apply' });
  assert.deepEqual(current(), later);
  assert.deepEqual(invalidations, [2]);
});

test('rejected invalidation rolls back the plan, history, retained identities and receipt together', t => {
  const { actor, domain, db, writer, host, changes, changeId, input, undo, undoKey, current, plan, receipts } = fixture(t);
  const blocked = createAdaptiveChanges(domain, writer, host, () => { throw new DomainError(503, 'invalidation_failed'); });
  const asynchronous = createAdaptiveChanges(domain, writer, host, async () => {});
  assert.throws(() => asynchronous.apply(actor, input, changeId), { code: 'plan_callback_must_be_synchronous' });
  assert.throws(() => blocked.apply(actor, input, changeId), { code: 'invalidation_failed' });
  assert.deepEqual(current(), plan);
  assert.throws(() => domain.planRevision(actor.accountId, plan.id, 2), { code: 'not_found' });
  assert.equal(db.prepare('SELECT 1 FROM plan_item_ids WHERE plan_id=? AND id=?').get(plan.id, alternative.id), undefined);
  assert.deepEqual(receipts(), []);
  changes.apply(actor, input, changeId);
  const after = current();
  assert.throws(() => blocked.undo(actor, undo, undoKey), { code: 'invalidation_failed' });
  assert.deepEqual(current(), after);
  assert.equal(receipts().length, 1);
  const result = changes.undo(actor, undo, undoKey);
  assert.ok(result.status === 'undone' && result.toRevision === 3);
});

test('losing adult eligibility inside either write rolls back the change and leaves its key reusable', t => {
  const { actor, domain, writer, host, changes, changeId, input, undo, undoKey, current, plan, receipts } = fixture(t);
  const changed = createAdaptiveChanges(domain, writer, host, () => {
    domain.patchDocument<Profile>(actor.accountId, 'profile', { expectedRevision: 1, age: null });
  });
  const denied = { code: 'adaptive_adult_eligibility_unavailable' };
  assert.throws(() => changed.apply(actor, input, changeId), denied);
  assert.deepEqual(current(), plan);
  assert.deepEqual(receipts(), []);
  assert.equal(changes.apply(actor, input, changeId).status, 'applied');
  const applied = current();
  assert.throws(() => changed.undo(actor, undo, undoKey), denied);
  assert.deepEqual(current(), applied);
  assert.equal(receipts().length, 1);
  assert.equal(changes.undo(actor, undo, undoKey).status, 'undone');
});

test('corrupt lineage cannot authorize replay or undo, even with the correct account and key', t => {
  const { actor, db, changes, input, changeId, undo, undoKey, current, invalidations } = fixture(t);
  changes.apply(actor, input, changeId);
  const original = db.prepare('SELECT result FROM command_receipts WHERE account_id=? AND key=?')
    .get(actor.accountId, changeId) as { result: string };
  const stored = JSON.parse(original.result) as Record<string, unknown>;
  const replace = (patch: Record<string, unknown>) => db.prepare('UPDATE command_receipts SET result=? WHERE account_id=? AND key=?')
    .run(JSON.stringify({ ...stored, ...patch }), actor.accountId, changeId);
  const restore = () => changes.undo(actor, undo, undoKey);
  replace({ toRevision: 4 });
  assert.throws(() => changes.apply(actor, input, changeId), { code: 'plan_receipt_invalid' });
  assert.throws(restore, { code: 'plan_receipt_invalid' });
  replace({ proof: '0'.repeat(64) });
  assert.throws(restore, { code: 'adaptive_context_changed' });
  replace({});
  db.prepare('UPDATE plans SET data=? WHERE account_id=? AND id=?')
    .run(JSON.stringify({ ...alternative.plan, name: 'Unsynchronized edit' }), actor.accountId, undo.planId);
  assert.throws(restore, { code: 'plan_changed_since_apply' });
  assert.equal(current().name, 'Unsynchronized edit');
  assert.deepEqual(invalidations, [2]);
});

test('undo rejects withdrawn evidence and a retired exercise removed by the applied option', t => {
  const { actor, db, state, evidence, changes, input, changeId, undo, undoKey, current, receipts, invalidations } = fixture(t);
  changes.apply(actor, input, changeId);
  const after = current();
  state.evidence = null;
  const restore = () => changes.undo(actor, undo, undoKey);
  assert.throws(restore, DomainError);
  const { r1 } = evidence;
  state.evidence = { ...evidence, r1: { ...r1, snapshot: { ...r1.snapshot,
    preflight: { ...r1.snapshot.preflight, trainingState: 'clinical_review' } } } };
  const stopped = restore();
  assert.ok(stopped.status === 'interrupt' && stopped.route === 'clinical_review' && !stopped.applied);
  assert.ok(stopped.question);
  assert.deepEqual(stopped.evidenceIds, ['screen']);
  assert.deepEqual(current(), after);
  assert.equal(receipts().length, 1);
  state.evidence = evidence;
  const remap = db.prepare('UPDATE plan_item_ids SET exercise_id=? WHERE account_id=? AND plan_id=? AND id=?');
  remap.run(alternative.plan.items[0]!.exerciseId, actor.accountId, undo.planId, usual.id);
  assert.throws(restore, { code: 'stored_training_data_invalid' });
  remap.run(usual.plan.items[0]!.exerciseId, actor.accountId, undo.planId, usual.id);
  db.prepare('UPDATE exercises SET retired=1 WHERE id=?').run(usual.plan.items[0]!.exerciseId);
  assert.throws(restore, DomainError);
  assert.deepEqual(current(), after);
  assert.deepEqual(invalidations, [2]);
  assert.equal(receipts().length, 1);
});

test('a current-revision review must cover the exact old prescription before it can be restored', t => {
  const { actor, state, evidence, changes, input, changeId, undo, undoKey, current, plan } = fixture(t);
  changes.apply(actor, input, changeId);
  const reviewed = { ...evidence, planRevision: 2, baseline: { source: alternative.source, items: alternative.items } };
  state.evidence = { ...reviewed, options: [alternative] };
  assert.throws(() => changes.undo(actor, undo, undoKey), { code: 'adaptive_restoration_unavailable' });
  state.evidence = reviewed;
  assert.equal(changes.undo(actor, undo, undoKey).status, 'undone');
  assert.deepEqual(current(), { ...plan, revision: 3, updatedAt: current().updatedAt });
});
