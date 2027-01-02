import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test, { type TestContext } from 'node:test';
import Database from 'better-sqlite3';
import { catalogSeed } from '../../src/catalog.js';
import { Domain } from '../../src/domain.js';
import { DomainError } from '../../src/errors.js';
import { createCanonicalAccountWriter } from '../../src/integration/account-modules/canonical-writer.js';
import { createSourceAccountModules, selectAccountModuleMigrations } from '../../src/integration/account-modules/index.js';
import { createAdaptiveChanges, createAdaptiveHost, type AdaptiveEvidence, type AdaptivePort } from '../../src/integration/adaptive/index.js';
import { createConfirmedCaptureHost, type CaptureContent } from '../../src/integration/first-plan/confirmed-capture.js';
import { bindSuppressionAuthority } from '../../src/lifecycle/guards.js';
import type { AccountContext } from '../../src/lifecycle/types.js';
import type { AdaptiveCandidate, AdaptiveDecisionResult, AdaptiveProposal, AdaptiveRequest } from '../../src/planning/adaptive/index.js';
import type { SourceRef } from '../../src/planning/constraints/index.js';
import { prescriptionKey } from '../../src/planning/first-plan/index.js';
import type { PlanItem, Preferences, Profile } from '../../src/schemas.js';
import type { Sqlite } from '../../src/storage.js';
import { baseMigrations, install, suppressionLedger } from './account-modules/fixture.js';
import { cloneMemoryDatabaseWithState } from '../template-db.js';

const source = (id: string): SourceRef => ({
  id, revision: '1', locator: 'fixture:synthetic', qualification: 'qualified', currentness: 'current',
});
const content: CaptureContent = {
  inventory: { id: 'questions', revision: '1', source: source('questions'),
    questions: [{ id: 'context', revision: '1', kind: 'text', prompt: 'Synthetic question', required: true }],
    consent: { id: 'consent', revision: '1', text: 'Synthetic permission' } },
  permission: { id: 'policy', revision: '1', inventoryId: 'questions', inventoryRevision: '1',
    statementId: 'consent', statementRevision: '1', decision: 'granted', retention: 'retain_confirmed_capture_and_history' },
};
const item = { id: 'row', exerciseId: 'supported-row', setTarget: 2, repMin: 6, repMax: 8, targetKg: 2 };
function option(id: string, target: PlanItem, effort: AdaptiveCandidate['effort']): AdaptiveCandidate {
  const { provenance } = catalogSeed.find(row => row.id === target.exerciseId)!;
  return { id, source: source(id), effort, plan: { name: id, minutes: target.setTarget * 10, items: [target] },
    items: [{ itemId: target.id, exerciseId: target.exerciseId, retired: false,
      variantId: `${provenance.variant}:${provenance.sourceItemId}`, source: source('qualified-row'),
      prescriptionKey: prescriptionKey(target), equipment: ['dumbbells'], contexts: 'any',
      purposes: ['strength'], demands: [] }] };
}
const usual = option('usual', item, 'steady');
const short = option('short', { ...item, setTarget: 1 }, 'lighter');

function fixture(t: TestContext, mismatch = false, age: number | null = 18) {
  const { db, state } = cloneMemoryDatabaseWithState(`adaptive-host-${mismatch}-${String(age)}`, mem => {
    install(mem, selectAccountModuleMigrations({ mode: 'source-only',
      modules: 'usage-bug-training-feedback-and-source-prescription' }, baseMigrations));
    bindSuppressionAuthority(mem, suppressionLedger().ledger);
    const domain = new Domain(mem, { sourcePrescription: 'selected-migration-19' });
    const writer = createCanonicalAccountWriter(mem);
    for (const row of catalogSeed) mem.prepare('INSERT INTO exercises(id,data) VALUES(?,?)').run(row.id,
      JSON.stringify(mismatch && row.id === item.exerciseId ? { ...row, name: 'Unexpected change' } : row));
    const account = (id: string): AccountContext => {
      mem.prepare('INSERT INTO user(id,name,email,emailVerified,createdAt,updatedAt) VALUES(?,?,?,1,0,0)')
        .run(id, id, `${id}@synthetic.invalid`);
      const accountId = domain.account(id, id);
      mem.prepare('INSERT INTO session(id,userId,token,expiresAt,createdAt,updatedAt) VALUES(?,?,?,?,0,0)')
        .run(id, id, `synthetic-${id}`, Date.now() + 600_000);
      return { accountId, authUserId: id, sessionId: id, epoch: 0 };
    };
    const actor = account('one'), other = account('two');
    domain.patchDocument<Profile>(actor.accountId, 'profile', { expectedRevision: 0, age });
    domain.patchDocument<Preferences>(actor.accountId, 'preferences', { expectedRevision: 0, equipment: ['dumbbells'] });
    const plan = domain.createPlan(actor.accountId, usual.plan);
    const captures = createConfirmedCaptureHost(domain, writer, { readWithinWrite: () => content });
    const review = captures.review(actor);
    assert.ok(review.status === 'ready');
    const confirmed = captures.confirm(actor, 'capture', { review: review.review, payload: {
      consent: { decision: 'granted', statementId: 'consent', statementRevision: '1' },
      answers: [{ questionId: 'context', questionRevision: '1', response: { state: 'answered', literal: 'Private sample' } }],
      facts: [],
      restrictionInventory: { response: { state: 'no', literal: 'None' }, instructionIds: [] },
    } });
    const capture = { ...confirmed.capture.pin, sessionId: actor.sessionId };
    return { actor, other, plan, capture };
  });
  t.after(() => db.close());
  bindSuppressionAuthority(db, suppressionLedger().ledger);
  const domain = new Domain(db, { sourcePrescription: 'selected-migration-19' });
  const writer = createCanonicalAccountWriter(db);
  const retention = { allowed: true };
  const trainingFeedback = createSourceAccountModules(db, writer.lifecycle, {
    domain, writer, registrationWithinWrite: () => ({ derivations: [],
      comparisonBindingFor: () => null, derivationAuthorityWithinWrite: () => false }),
    retentionAllowedWithinWrite: () => retention.allowed,
  }).trainingFeedback!;
  const { actor, other, plan, capture } = state;
  const captureContent = { readWithinWrite: () => content };
  const captures = createConfirmedCaptureHost(domain, writer, captureContent);
  function confirm(key: string, excludeRow = false) {
    const review = captures.review(actor);
    assert.ok(review.status === 'ready');
    return captures.confirm(actor, key, { review: review.review, payload: {
      consent: { decision: 'granted', statementId: 'consent', statementRevision: '1' },
      answers: [{ questionId: 'context', questionRevision: '1', response: { state: 'answered', literal: 'Private sample' } }],
      facts: excludeRow ? [{ id: 'avoid', kind: 'user_exclusion', wording: 'Skip this exercise', resolution: 'reported',
        region: 'none', side: 'none', reportedDate: null, reviewDate: null, variantIds: [usual.items[0]!.variantId] }] : [],
      restrictionInventory: excludeRow ? { response: { state: 'yes', literal: 'Yes' }, instructionIds: ['avoid'] }
        : { response: { state: 'no', literal: 'None' }, instructionIds: [] },
    } });
  }
  const binding = { context: capture.contextKey, rules: '1', catalog: '1', preflight: '1' };
  const evidence: AdaptiveEvidence = {
    planId: plan.id, planRevision: plan.revision, catalogSource: source('catalog'),
    baseline: { source: usual.source, items: usual.items }, options: [usual, short],
    metadata: { source: source('constraints'), structuredContext: null, locks: [], preferences: [],
      purposes: { required: ['strength'], preferred: [] } },
    r1: { capture, captureFactIds: [], snapshot: { binding, current: binding, facts: [], rules: [], requiredFactIds: [],
      preflight: { complete: true, source: source('screen'), trainingState: 'self_directed', regions: [],
        restrictionCoverage: { complete: true, instructions: [], ruleIds: [] } } } },
  };
  const port: AdaptivePort = { writer, trainingFeedback, captureContent, readCurrent: () => evidence };
  const request: AdaptiveRequest = { planId: plan.id, expectedRevision: plan.revision, turns: [
    { id: 'today', at: new Date().toISOString(), source: 'user', facts: [{ id: 'check', kind: 'symptoms', value: 'none' }] },
  ] };
  const host = createAdaptiveHost(domain, port);
  function decision() {
    const proposal = host.propose(actor, request);
    assert.ok(proposal.status === 'proposed');
    return { request, decision: { choice: 'select' as const, proposalId: proposal.proposalId, optionId: 'short' } };
  }
  return { db, domain, actor, other, plan, host, port, evidence, request, decision, confirm, trainingFeedback, writer, retention };
}

function gap(result: AdaptiveProposal | AdaptiveDecisionResult, code: string) {
  assert.ok(result.status === 'unavailable');
  assert.equal(result.applied, false);
  assert.ok(result.codes.includes(code), result.codes.join(','));
}

test('a check with no answers yet reports a missing confirmation before anyone is asked, and never hides a stop', t => {
  const { domain, other, request, host } = fixture(t);
  const planId = domain.createPlan(other.accountId, usual.plan).id;
  gap(host.propose(other, { ...request, planId, turns: [] }), 'confirmed_capture_required');
  const stopped = host.propose(other, { ...request, planId, turns: [
    { ...request.turns[0]!, facts: [{ id: 'check', kind: 'symptoms', value: 'severe_breathlessness' }] }] });
  assert.equal(stopped.status, 'interrupt');
});

test('a current assessment supports explicit choices without changing the plan, sessions, or receipts', t => {
  const { db, domain, actor, plan, request, host, decision } = fixture(t);
  const before = db.prepare('SELECT total_changes() AS n').get();
  const proposal = host.propose(actor, request);
  assert.ok(proposal.status === 'proposed');
  assert.equal(proposal.recommended.id, 'usual');
  assert.deepEqual(proposal.alternatives.map(option => option.id), ['short']);
  assert.doesNotMatch(JSON.stringify(proposal), /Private sample|synthetic-one|accountId|sessionId/);
  const selection = decision();
  const chosen = host.decide(actor, selection);
  assert.ok(chosen.status === 'selected');
  assert.equal(chosen.applied, false);
  assert.equal(chosen.proposalId, proposal.proposalId);
  assert.equal(chosen.option.comparison.minutesDelta, -10);
  assert.deepEqual(chosen.option.plan, short.plan);
  assert.deepEqual(host.decide(actor, { request, decision: { choice: 'decline', proposalId: proposal.proposalId } }),
    { status: 'declined', proposalId: proposal.proposalId, applied: false });
  gap(host.decide(actor, { request, decision: { ...selection.decision, optionId: 'invented' } }), 'option_not_offered');
  assert.deepEqual(domain.plan(actor.accountId, plan.id), plan);
  assert.deepEqual(db.prepare('SELECT total_changes() AS n').get(), before);
});

test('an unknown or underage profile can still receive safety interruptions, never a proposal or selection', t => {
  for (const age of [null, 17]) {
    const { host, actor, request, domain, port, evidence } = fixture(t, false, age);
    const decision = { choice: 'select', proposalId: 'old', optionId: 'short' };
    gap(host.propose(actor, request), 'adaptive_adult_eligibility_unavailable');
    gap(host.decide(actor, { request, decision }), 'adaptive_adult_eligibility_unavailable');
    const report = host.propose(actor, { ...request, turns: [
      { ...request.turns[0], facts: [{ id: 'reported', kind: 'symptoms', value: 'near_fainting_now' }] },
    ] });
    assert.ok(report.status === 'interrupt' && report.route === 'urgent');
    const { capture, snapshot } = evidence.r1;
    const stop = createAdaptiveHost(domain, { ...port, readCurrent: () => ({
      planId: request.planId, planRevision: request.expectedRevision, capture,
      preflight: { ...snapshot.preflight, trainingState: 'urgent' },
    }) }).decide(actor, { request, decision });
    assert.ok(stop.status === 'interrupt' && stop.route === 'emergency' && !stop.applied);
  }
});

test('actor, authority, bounded turns and conflicting or unconfirmed answers are isolated at the host', t => {
  const { host, actor, other, request, decision, evidence } = fixture(t);
  assert.throws(() => host.propose(other, request), { code: 'not_found' });
  assert.throws(() => host.propose({ ...actor, sessionId: other.sessionId }, request), { code: 'account_session_invalid' });
  assert.throws(() => host.propose({ ...actor, epoch: 1 }, request), { code: 'account_epoch_changed' });
  const turn = request.turns[0]!;
  for (const attempt of [{ ...request, accountId: other.accountId }, { ...request, constraints: evidence.r1.snapshot },
    { ...request, feedback: {} }, { ...request, turns: Array(33).fill(turn) }, { ...request, turns: [{ ...turn, source: 'system' }] }])
    assert.throws(() => host.propose(actor, attempt), { code: 'invalid_request' });
  const selected = decision();
  assert.throws(() => host.decide(actor, { ...selected, activeWorkout: false }), { code: 'invalid_request' });
  assert.throws(() => host.decide(actor, { request, decision: { ...selected.decision, plan: usual.plan } }), { code: 'invalid_request' });
  const changed = { ...request, turns: [turn, { id: 'time', at: turn.at, source: 'user',
    facts: [{ id: 'limit', kind: 'minutes', value: 10 }] }] };
  gap(host.decide(actor, { ...selected, request: changed }), 'proposal_changed');
  for (const source of ['user', 'suggestion']) {
    const result = host.propose(actor, { ...request, turns: [...changed.turns, { id: 'later', at: turn.at, source,
      facts: [{ id: 'different', kind: 'minutes', value: 30 }] }] });
    assert.ok(result.status === 'clarify' && result.field === 'minutes');
  }
});

test('no inferred clearance from intake, stale content or a foreign capture, while interruptions still take priority', t => {
  const { domain, actor, other, request, evidence, port, decision } = fixture(t);
  gap(createAdaptiveHost(domain).propose(actor, request), 'capture_not_current');
  gap(createAdaptiveHost(domain, { ...port, readCurrent: () => null }).propose(actor, request), 'adaptive_preflight_required');
  const selected = decision();
  const revoked = createAdaptiveHost(domain, { ...port, captureContent: { readWithinWrite: () => null } });
  gap(revoked.decide(actor, selected), 'capture_not_current');
  let available = true;
  const changed = createAdaptiveHost(domain, { ...port, readCurrent: () => {
    if (!available) return null;
    available = false;
    return evidence;
  } });
  assert.throws(() => changed.decide(actor, selected), { code: 'adaptive_sources_changed' });
  const withEvidence = (value: AdaptiveEvidence) => createAdaptiveHost(domain, { ...port, readCurrent: () => value });
  const { r1 } = evidence;
  gap(withEvidence({ ...evidence, r1: { ...r1, capture: { ...r1.capture, accountId: other.accountId } } })
    .propose(actor, request), 'adaptive_evidence_mismatch');
  gap(withEvidence({ ...evidence, r1: { ...r1, snapshot: { ...r1.snapshot,
    current: { ...r1.snapshot.current, rules: '2' } } } }).propose(actor, request), 'stale_binding');
  const urgent: AdaptiveEvidence = { ...evidence, r1: { ...r1, snapshot: { ...r1.snapshot,
    preflight: { ...r1.snapshot.preflight, trainingState: 'urgent' } } } };
  let reads = 0;
  const stopped = createAdaptiveHost(domain, { ...port,
    readCurrent: () => ++reads === 1 ? urgent : { ...urgent, options: [] } }).propose(actor, request);
  assert.ok(stopped.status === 'interrupt' && stopped.route === 'emergency');
  const stale = { ...urgent.r1.snapshot.current, preflight: 'replacement' };
  gap(withEvidence({ ...urgent, r1: { ...urgent.r1, snapshot: { ...urgent.r1.snapshot, current: stale } } })
    .propose(actor, request), 'adaptive_evidence_mismatch');
  reads = 0;
  const withdrawn = createAdaptiveHost(domain, { ...port, readCurrent: () => ++reads === 1 ? urgent : null });
  assert.throws(() => withdrawn.propose(actor, request), { code: 'adaptive_sources_changed' });
  const warning = createAdaptiveHost(domain, { ...port, readCurrent: () => assert.fail('unexpected provider read') })
    .propose(actor, { ...request,
      turns: [{ ...request.turns[0], facts: [{ id: 'stop', kind: 'symptoms', value: 'severe_breathlessness' }] }] });
  assert.ok(warning.status === 'interrupt' && warning.route === 'emergency');
});

test('a confirmed variant exclusion must be accounted for and cannot be relaxed by a session answer', t => {
  const { domain, actor, request, evidence, port, confirm } = fixture(t);
  const capture = { ...confirm('restrict', true).capture.pin, sessionId: actor.sessionId };
  const r1 = { ...evidence.r1, capture, captureFactIds: ['avoid'] };
  const omitted = createAdaptiveHost(domain, { ...port, readCurrent: () => ({ ...evidence, r1 }) });
  gap(omitted.propose(actor, request), 'restriction_coverage_incomplete');
  const ruleIds = ['user-exclusion:avoid'];
  const preflight = { ...r1.snapshot.preflight, restrictionCoverage: { complete: true, ruleIds,
    instructions: [{ factId: 'avoid', disposition: 'mapped' as const, ruleIds }] } };
  const host = createAdaptiveHost(domain, { ...port, readCurrent: () => ({ ...evidence,
    r1: { ...r1, snapshot: { ...r1.snapshot, preflight } } }) });
  const result = host.propose(actor, { ...request, turns: [...request.turns, {
    id: 'extra', at: request.turns[0]!.at, source: 'user', facts: [{ id: 'skip', kind: 'avoidExercises', value: [] }] }] });
  assert.ok(result.status === 'infeasible' && result.codes.includes('explicit_exclusion'));
});

test('fresh decisions observe active workouts, account isolation, intake replacement and revision changes', t => {
  const { domain, actor, other, plan, request, decision, host, confirm, evidence, port } = fixture(t);
  const otherPlan = domain.createPlan(other.accountId, usual.plan);
  gap(host.propose(other, { ...request, planId: otherPlan.id }), 'confirmed_capture_required');
  domain.startSession(other.accountId, otherPlan.id, 1);
  gap(host.propose(other, { ...request, planId: otherPlan.id }), 'plan_not_current_or_busy');
  const selected = decision();
  const another = domain.createPlan(actor.accountId, usual.plan);
  const active = domain.startSession(actor.accountId, another.id, 1);
  gap(host.decide(actor, selected), 'plan_not_current_or_busy');
  domain.completeSession(actor.accountId, active.id, active.revision);
  const pin = { ...confirm('replace').capture.pin, sessionId: actor.sessionId };
  gap(host.decide(actor, selected), 'adaptive_evidence_mismatch');
  const refreshed = createAdaptiveHost(domain, { ...port,
    readCurrent: () => ({ ...evidence, r1: { ...evidence.r1, capture: pin } }) });
  gap(refreshed.decide(actor, selected), 'proposal_changed');
  domain.patchPlan(actor.accountId, plan.id, { expectedRevision: 1, name: 'Edited' });
  gap(refreshed.propose(actor, request), 'plan_not_current_or_busy');
  domain.archivePlan(actor.accountId, plan.id, 2);
  gap(refreshed.propose(actor, { ...request, expectedRevision: 3 }), 'plan_not_current_or_busy');
});

test('retirement, altered catalog content and a write during preparation cannot be masked by a trusted option', t => {
  const { db, domain, actor, host, decision, port, evidence, request } = fixture(t);
  const selected = decision();
  const changing = createAdaptiveHost(domain, { ...port, readCurrent: () => {
    db.prepare('UPDATE exercises SET retired=1 WHERE id=?').run(item.exerciseId);
    return evidence;
  } });
  assert.throws(() => changing.propose(actor, request), { code: 'adaptive_sources_changed' });
  assert.equal(domain.exercise(item.exerciseId).retired, false);
  db.prepare('UPDATE exercises SET retired=1 WHERE id=?').run(item.exerciseId);
  gap(host.decide(actor, selected), 'exercise_unavailable');
  const changed = fixture(t, true);
  gap(changed.host.propose(changed.actor, changed.request), 'catalog_row_mismatch');
});

test('current feedback is replayed through its owner without persisting a refresh or inventing an observation time', t => {
  const { actor, plan, db, host, request, trainingFeedback, port, domain, evidence } = fixture(t);
  const { contextId } = trainingFeedback.read(actor).analysis;
  const scope = { kind: 'plan' as const, planId: plan.id, contextId };
  const expectedWitness = trainingFeedback.witness(actor, { scope, selection: null }).result;
  const base = { accountId: actor.accountId, recordId: 'report' };
  const report = trainingFeedback.mutate(actor, {
    expectedWitness, selection: null, idempotencyKey: 'record', expectedLedgerRevision: 0,
    event: { ...base, kind: 'record', eventId: 'reported', expectedRevision: 0, content: { scope,
      qualifications: ['Synthetic self-report'], sourceRefs: [{ sourceId: 'self', revision: '1',
        locator: 'synthetic', qualification: 'self-report' }],
      payload: { kind: 'feedback', signals: [{ dimension: 'effort', state: 'reported',
        value: 'hard', unit: null, scale: 'own words' }] } } },
  });
  assert.equal(report.result.receipt.outcome, 'changed');
  const confirmed = trainingFeedback.mutate(actor, {
    expectedWitness, selection: null, idempotencyKey: 'confirm', expectedLedgerRevision: 1,
    event: { ...base, kind: 'confirm', eventId: 'confirmed', expectedRevision: 1 },
  });
  assert.equal(confirmed.result.receipt.outcome, 'changed');
  const { trainingFeedback: _missing, ...withoutReader } = port;
  gap(createAdaptiveHost(domain, withoutReader).propose(actor, request), 'adaptive_feedback_unavailable');
  const { r1 } = evidence;
  const urgent = createAdaptiveHost(domain, { ...withoutReader, readCurrent: () => ({ ...evidence, options: [],
    r1: { ...r1, snapshot: { ...r1.snapshot, preflight: { ...r1.snapshot.preflight, trainingState: 'urgent' } } },
  }) }).propose(actor, request);
  assert.ok(urgent.status === 'interrupt' && urgent.route === 'emergency');
  const untimed = host.propose(actor, request);
  assert.ok(untimed.status === 'proposed');
  assert.equal(untimed.recommended.effort, 'steady');
  assert.match(untimed.limitations.join(' '), /effort feedback/);
  db.prepare('UPDATE feedback_projections SET data=? WHERE account_id=?')
    .run(JSON.stringify({ records: [], sources: [], derivations: [] }), actor.accountId);
  const state = () => db.prepare('SELECT * FROM feedback_state JOIN feedback_projections USING(account_id)').all();
  const before = state();
  const at = new Date().toISOString();
  const timed = createAdaptiveHost(domain, { ...port, readCurrent: () => ({ ...evidence,
    feedbackTimes: [{ recordId: 'report', revision: 2, at }] }) });
  const fresh = timed.propose(actor, request);
  assert.ok(fresh.status === 'proposed');
  assert.equal(fresh.recommended.effort, 'lighter');
  assert.ok(fresh.evidenceIds.includes('feedback:report@2'));
  assert.deepEqual(state(), before);
  trainingFeedback.mutate(actor, { expectedWitness: null, selection: null, idempotencyKey: 'withdraw',
    expectedLedgerRevision: 2, event: { ...base, kind: 'withdraw', eventId: 'withdrawn', expectedRevision: 2 } });
  gap(timed.decide(actor, { request, decision: { choice: 'select', proposalId: fresh.proposalId,
    optionId: fresh.recommended.id } }), 'proposal_changed');
});

test('denied retained feedback allows a current independent stop but blocks every planning and write path', t => {
  const { db, actor, domain, plan, decision, request, evidence, port, writer, trainingFeedback, retention } = fixture(t);
  trainingFeedback.read(actor);
  const selected = decision();
  let review = evidence;
  let feedbackReads = 0;
  const host = createAdaptiveHost(domain, { ...port, readCurrent: () => review,
    trainingFeedback: { read(context) { feedbackReads++; return trainingFeedback.read(context); } } });
  const changes = createAdaptiveChanges(domain, writer, host, context => {
    trainingFeedback.invalidateWithinWrite(context, [{ kind: 'plan', id: plan.id }]);
  });
  const changeId = randomUUID(), undoKey = randomUUID();
  const apply = () => changes.apply(actor, selected, changeId);
  const undo = () => changes.undo(actor, { planId: plan.id, changeId, expectedRevision: 2 }, undoKey);
  const receipts = () => db.prepare("SELECT * FROM command_receipts WHERE operation LIKE 'adaptive.%'").all();
  retention.allowed = false;
  gap(host.propose(actor, request), 'adaptive_feedback_unavailable');
  gap(host.decide(actor, selected), 'adaptive_feedback_unavailable');
  assert.throws(apply, { status: 409, code: 'adaptive_selection_unavailable' });
  const { r1 } = evidence;
  const stop: AdaptiveEvidence = { ...evidence, options: [], r1: { ...r1, snapshot: { ...r1.snapshot,
    preflight: { ...r1.snapshot.preflight, trainingState: 'urgent' } } } };
  review = stop;
  const emergency = host.propose(actor, request);
  assert.ok(emergency.status === 'interrupt' && emergency.route === 'emergency' && !emergency.applied);
  assert.deepEqual(emergency.evidenceIds, ['screen']);
  assert.deepEqual(host.decide(actor, selected), emergency);
  assert.deepEqual(apply(), emergency);
  gap(host.propose(actor, { ...request, expectedRevision: 2 }), 'plan_not_current_or_busy');
  assert.deepEqual(domain.plan(actor.accountId, plan.id), plan);
  assert.deepEqual(receipts(), []);

  retention.allowed = true;
  review = evidence;
  assert.equal(apply().status, 'applied');
  const after = domain.plan(actor.accountId, plan.id), stored = receipts();
  retention.allowed = false;
  assert.throws(undo, { status: 409, code: 'adaptive_context_changed' });
  review = { ...stop, planRevision: after.revision };
  const beforeUndo = feedbackReads;
  assert.deepEqual(undo(), emergency);
  assert.equal(feedbackReads, beforeUndo + 1, 'a current-revision fallback must not retry a denied read');
  assert.deepEqual(domain.plan(actor.accountId, plan.id), after);
  assert.deepEqual(receipts(), stored);
  retention.allowed = true;
  review = evidence;
  assert.equal(undo().status, 'undone');
});

test('only known feedback availability errors permit independent screening after the read savepoint rolls back', t => {
  const { actor, other, domain, plan, port, trainingFeedback, request, evidence } = fixture(t);
  const reading = trainingFeedback.read(actor);
  const { capture, snapshot } = evidence.r1;
  const propose = (read: typeof trainingFeedback.read, accountId = actor.accountId) => createAdaptiveHost(domain, {
    ...port, trainingFeedback: { read }, readCurrent: () => ({
      planId: plan.id, planRevision: plan.revision, capture: { ...capture, accountId },
      preflight: { ...snapshot.preflight, trainingState: 'urgent' },
    }),
  }).propose(actor, request);
  const denied = () => {
    domain.patchPlan(actor.accountId, plan.id, { expectedRevision: 1, name: 'Transient' });
    throw new DomainError(503, 'training_feedback_registration_unavailable');
  };
  const emergency = propose(denied);
  assert.ok(emergency.status === 'interrupt' && emergency.route === 'emergency');
  assert.deepEqual(propose(() => { throw new DomainError(503, 'training_feedback_schema_unavailable'); }), emergency);
  assert.deepEqual(domain.plan(actor.accountId, plan.id), plan);
  gap(propose(denied, other.accountId), 'adaptive_feedback_unavailable');
  for (const fault of [new Error('unexpected'), new DomainError(503, 'canonical_writer_unproved'),
    new DomainError(503, 'training_feedback_bindings_unavailable'), new DomainError(409, 'training_feedback_retention_unavailable')])
    assert.throws(() => propose(() => { throw fault; }), (error: unknown) => error === fault);
  assert.throws(() => propose(() => ({ ...reading, analysis: { ...reading.analysis, contextId: 'foreign' } })),
    { code: 'adaptive_feedback_changed' });
});

test('native source plans are never converted to a legacy plan, even with a configured adapter', t => {
  const { actor, domain, request, port } = fixture(t);
  const plan = domain.createSourcePlan(actor.accountId, {
    schema: 'form.source-prescription-plan/v1', name: 'Source plan',
    origin: { kind: 'form-adaptation', id: 'sample', revision: '1' },
    duration: { kind: 'estimated-range', minMinutes: 10, maxMinutes: 20 },
    items: [{ id: 'native-row', native: { exercise_id: 'native-row', movement_pattern: 'pull', role: 'sample',
      sets: 1, rest_seconds: 60, rep_range: [6, 8] },
      registeredDomain: { exerciseId: item.exerciseId, variantId: 'sample',
        identity: { repository: 'synthetic', revision: '1', path: 'synthetic.json', sha256: 'a'.repeat(64), nativeId: 'native-row' },
        registration: { id: 'registry', revision: '1', digest: 'b'.repeat(64), bytes: 10 }, recordDigest: 'c'.repeat(64) },
      load: { kind: 'unspecified', basis: 'unknown' } }],
  });
  const host = createAdaptiveHost(domain, { ...port, readCurrent: () => assert.fail('unexpected legacy preparation') });
  const native = { ...request, planId: plan.id };
  gap(host.propose(actor, native), 'source_plan_requires_native_review');
  gap(host.decide(actor, { request: native, decision: { choice: 'decline', proposalId: 'legacy' } }),
    'source_plan_requires_native_review');
  assert.deepEqual(domain.plan(actor.accountId, plan.id), plan);
});
