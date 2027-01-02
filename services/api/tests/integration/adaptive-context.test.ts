import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';
import { catalogSeed } from '../../src/catalog.js';
import { Domain } from '../../src/domain.js';
import { createCanonicalAccountWriter } from '../../src/integration/account-modules/canonical-writer.js';
import { adaptiveCatalogKey, adaptiveExerciseKey, adaptiveReviewScope, createAdaptiveContextPort,
  type AdaptiveAssessment, type ReviewedAdaptiveCatalog, type ReviewedPrescription } from '../../src/integration/adaptive/context.js';
import { createAdaptiveHost } from '../../src/integration/adaptive/index.js';
import { createConfirmedCaptureHost, type CaptureContent } from '../../src/integration/first-plan/confirmed-capture.js';
import type { AdaptiveDecisionResult, AdaptiveProposal, AdaptiveRequest } from '../../src/planning/adaptive/index.js';
import type { SourceRef } from '../../src/planning/constraints/index.js';
import { prescriptionKey } from '../../src/planning/first-plan/index.js';
import type { PlanItem, Preferences, Profile } from '../../src/schemas.js';
import { bindSuppressionAuthority } from '../../src/lifecycle/guards.js';
import type { AccountContext } from '../../src/lifecycle/types.js';
import { install, suppressionLedger } from './account-modules/fixture.js';
import { cloneMemoryDatabaseWithState } from '../template-db.js';

// Only the exercise identity is real. All supervision, limits and prescriptions
// below are synthetic inputs to the integration, with no clinical authority.
const source = (id: string): SourceRef => ({
  id, revision: '1', locator: 'synthetic:supervised', qualification: 'qualified', currentness: 'current',
});
const content: CaptureContent = {
  inventory: { id: 'questions', revision: '1', source: source('questions'),
    questions: [{ id: 'review', revision: '1', kind: 'text', prompt: 'Synthetic review', required: true }],
    consent: { id: 'consent', revision: '1', text: 'Synthetic permission' } },
  permission: { id: 'policy', revision: '1', inventoryId: 'questions', inventoryRevision: '1',
    statementId: 'consent', statementRevision: '1', decision: 'granted', retention: 'retain_confirmed_capture_and_history' },
};

function fixture(t: TestContext) {
  const row = catalogSeed.find(entry => entry.id === 'supported-row')!;
  const item: PlanItem = { id: 'row', exerciseId: row.id, setTarget: 2, repMin: 6, repMax: 8, targetKg: 1 };
  const { db, state } = cloneMemoryDatabaseWithState('adaptive-context-base', mem => {
    install(mem);
    bindSuppressionAuthority(mem, suppressionLedger().ledger);
    const domain = new Domain(mem), writer = createCanonicalAccountWriter(mem);
    const now = Date.now();
    const actors = ['one', 'two'].map(id => {
      mem.prepare('INSERT INTO "user"(id,name,email,emailVerified,createdAt,updatedAt) VALUES(?,?,?,1,?,?)').run(id, id, `${id}@synthetic.invalid`, now, now);
      const accountId = domain.account(id, id);
      mem.prepare('INSERT INTO session(id,userId,token,expiresAt,createdAt,updatedAt) VALUES(?,?,?,?,?,?)').run(id, id, `synthetic-${id}`, 8_000_000_000_000, now, now);
      return { accountId, authUserId: id, sessionId: id, epoch: 0 } satisfies AccountContext;
    });
    const actor = actors[0]!, other = actors[1]!;
    mem.prepare('INSERT INTO exercises(id,data) VALUES(?,?)').run(row.id, JSON.stringify(row));
    domain.patchDocument<Profile>(actor.accountId, 'profile', { expectedRevision: 0, age: 18, goals: ['stronger'] });
    domain.patchDocument<Preferences>(actor.accountId, 'preferences',
      { expectedRevision: 0, equipment: ['dumbbells'], sessionMinutes: 30 });
    const plan = domain.createPlan(actor.accountId, { name: 'Practice', minutes: 20, items: [item] });
    const captures = createConfirmedCaptureHost(domain, writer, { readWithinWrite: () => content });
    const review = captures.review(actor);
    assert.ok(review.status === 'ready');
    const receipt = captures.confirm(actor, 'original', { review: review.review, payload: {
      consent: { decision: 'granted', statementId: 'consent', statementRevision: '1' },
      answers: [{ questionId: 'review', questionRevision: '1', response: { state: 'answered', literal: 'Private answer' } }],
      facts: [{ id: 'instruction', kind: 'clinician_instruction_as_reported', wording: 'Private report of a two-set limit', resolution: 'reported',
        region: 'none', side: 'none', reportedDate: null, reviewDate: null }],
      restrictionInventory: { response: { state: 'yes', literal: 'Yes' }, instructionIds: ['instruction'] },
    } });
    const pin = { ...receipt.capture.pin, sessionId: actor.sessionId };
    return { actor, other, plan, pin };
  });
  t.after(() => db.close());
  bindSuppressionAuthority(db, suppressionLedger().ledger);
  const domain = new Domain(db), writer = createCanonicalAccountWriter(db);
  const { actor, other, plan, pin } = state;
  const captureContent = { readWithinWrite: () => content };
  const captures = createConfirmedCaptureHost(domain, writer, captureContent);
  function confirm(key: string, wording: string) {
    const review = captures.review(actor);
    assert.ok(review.status === 'ready');
    const receipt = captures.confirm(actor, key, { review: review.review, payload: {
      consent: { decision: 'granted', statementId: 'consent', statementRevision: '1' },
      answers: [{ questionId: 'review', questionRevision: '1', response: { state: 'answered', literal: 'Private answer' } }],
      facts: [{ id: 'instruction', kind: 'clinician_instruction_as_reported', wording, resolution: 'reported',
        region: 'none', side: 'none', reportedDate: null, reviewDate: null }],
      restrictionInventory: { response: { state: 'yes', literal: 'Yes' }, instructionIds: ['instruction'] },
    } });
    return { ...receipt.capture.pin, sessionId: actor.sessionId };
  }
  const scope = adaptiveReviewScope(actor, pin, plan);
  const reviewedAtMs = Date.now();
  const measure = { key: 'planned-sets', region: 'none', side: 'none' as const, unit: 'sets' };
  const options: AdaptiveAssessment['options'] = [
    { id: 'usual', source: source('usual'), effort: 'steady', plan: { name: plan.name, minutes: plan.minutes, items: [item] } },
    { id: 'short', source: source('short'), effort: 'lighter',
      plan: { name: 'Short', minutes: 10, items: [{ ...item, setTarget: 1 }] } },
    { id: 'extra', source: source('extra'), effort: 'steady',
      plan: { name: 'Extra', minutes: 25, items: [{ ...item, setTarget: 3 }] } },
  ];
  const catalog: ReviewedAdaptiveCatalog = {
    source: source('catalog'), expiresAtMs: reviewedAtMs + 120_000,
    prescriptions: options.map(option => {
      const target = option.plan.items[0]!;
      return { exerciseKey: adaptiveExerciseKey(row), prescriptionKey: prescriptionKey(target),
        source: source('row-review'), equipment: ['dumbbells'], contexts: 'any', purposes: ['stronger'],
        demands: [{ ...measure, value: target.setTarget, source: source('set-count-review') }] };
    }),
  };
  const assessment: AdaptiveAssessment = {
    scope, reviewedAtMs, expiresAtMs: reviewedAtMs + 60_000, catalogKey: adaptiveCatalogKey(catalog),
    preflight: { complete: true, source: source('assessment'), trainingState: 'clinician_plan', regions: [],
      restrictionCoverage: { complete: true, ruleIds: ['set-limit'],
        instructions: [{ factId: 'instruction', disposition: 'mapped', ruleIds: ['set-limit'] }] } },
    acceptedFacts: [{ id: 'instruction', qualification: 'accepted_instruction' }],
    rules: [{ id: 'set-limit', revision: '1', origin: 'clinician_instruction', factIds: ['instruction'],
      source: { ...source('accepted-limit'), qualification: 'accepted_instruction' }, variantIds: 'all',
      effect: { kind: 'require_demand', test: { ...measure, operator: 'at_most', value: 2 } } }],
    goals: [{ id: 'stronger', priority: 'required' }],
    constraints: { source: source('constraints'), structuredContext: null, locks: [], preferences: [] },
    baselineSource: source('baseline'), options,
  };
  const current: { review: AdaptiveAssessment | null; catalog: ReviewedAdaptiveCatalog | null; now: number } =
    { review: assessment, catalog, now: reviewedAtMs };
  const port = createAdaptiveContextPort(domain, writer, {
    captureContent, nowMs: () => current.now,
    readAssessmentWithinWrite: () => current.review, readCatalogWithinWrite: () => current.catalog,
  });
  const host = createAdaptiveHost(domain, port);
  const request: AdaptiveRequest = { planId: plan.id, expectedRevision: plan.revision,
    turns: [{ id: 'today', source: 'user', at: new Date(reviewedAtMs).toISOString(),
      facts: [{ id: 'screen', kind: 'symptoms', value: 'none' }, { id: 'budget', kind: 'minutes', value: 30 }] }] };
  function proposal(input = request) {
    const result = host.propose(actor, input);
    assert.ok(result.status === 'proposed', JSON.stringify(result));
    return result;
  }
  return { db, domain, actor, other, writer, plan, pin, assessment, catalog, current, port, host, request, proposal, confirm };
}

function held(result: AdaptiveProposal | AdaptiveDecisionResult, code = 'adaptive_preflight_required') {
  assert.ok(result.status === 'unavailable', JSON.stringify(result));
  assert.ok(result.codes.includes(code), result.codes.join(','));
  assert.equal(result.applied, false);
}

test('supervised review binds an actual row and filters options by the captured instruction without writes', t => {
  const { db, domain, writer, host, actor, request, plan, pin, port, proposal } = fixture(t);
  const before = db.prepare('SELECT total_changes() AS n').get();
  assert.throws(() => port.readCurrent(actor, pin, plan), { code: 'canonical_writer_unproved' });
  const evidence = writer.lifecycle.withActiveWrite(actor, () => port.readCurrent(actor, pin, plan));
  assert.ok(evidence && 'r1' in evidence);
  assert.deepEqual(evidence.r1.captureFactIds, ['instruction']);
  assert.equal(evidence.r1.snapshot.facts[0]!.source.locator,
    `documents/confirmed-source-capture/${pin.id}/${pin.revision}#fact=instruction`);
  assert.deepEqual(evidence.metadata.purposes, { required: ['stronger'], preferred: [] });
  const first = proposal();
  assert.equal(first.recommended.id, 'usual');
  assert.equal(first.recommended.plan.items[0]!.exerciseId, 'supported-row');
  assert.ok(first.recommended.evidenceIds.includes('set-count-review'));
  assert.deepEqual(first.excluded, [{ optionId: 'extra', codes: ['demand_mismatch', 'effort_label_mismatch'] }]);
  assert.doesNotMatch(JSON.stringify(first), /Private|accountId|sessionId|confirmed-source-capture/);
  const decision = { choice: 'select', proposalId: first.proposalId, optionId: 'short' };
  const selected = host.decide(actor, { request, decision });
  assert.ok(selected.status === 'selected' && !selected.applied);
  assert.equal(selected.option.plan.items[0]!.setTarget, 1);
  const corrected: AdaptiveRequest = { ...request, turns: [...request.turns,
    { id: 'change', source: 'user', at: request.turns[0]!.at,
      facts: [{ id: 'shorter', kind: 'minutes', value: 10, corrects: 'budget' }] }] };
  assert.equal(proposal(corrected).recommended.id, 'short');
  held(host.decide(actor, { request: corrected, decision }), 'proposal_changed');
  assert.deepEqual(domain.plan(actor.accountId, plan.id), plan);
  assert.deepEqual(db.prepare('SELECT total_changes() AS n').get(), before);
});

test('a current independent stop precedes options and catalog lookup but never crosses review scope', t => {
  const { actor, other, current, assessment, proposal, host, request, domain, writer, port, plan } = fixture(t);
  const decision = { choice: 'select', proposalId: proposal().proposalId, optionId: 'usual' };
  const { scope, preflight } = assessment;
  const stop: AdaptiveAssessment = { ...assessment, options: [], preflight: { ...preflight, trainingState: 'urgent' } };
  current.review = { ...assessment, options: [] };
  held(host.propose(actor, request));
  current.review = stop;
  const emergency = host.propose(actor, request);
  assert.ok(emergency.status === 'interrupt' && emergency.route === 'emergency' && !emergency.applied);
  assert.deepEqual(emergency.evidenceIds, ['assessment']);
  current.catalog = null;
  const decide = () => host.decide(actor, { request, decision });
  assert.deepEqual(decide(), emergency);
  current.review = { ...assessment, preflight: { ...preflight,
    regions: [{ region: 'knee', side: 'left', route: 'urgent_assessment' }] } };
  const unavailableCatalog = createAdaptiveHost(domain, createAdaptiveContextPort(domain, writer, {
    captureContent: port.captureContent, readAssessmentWithinWrite: () => current.review,
    readCatalogWithinWrite: () => assert.fail('a safety stop must not require prescriptions'),
  }));
  const regional = unavailableCatalog.decide(actor, { request, decision });
  assert.ok(regional.status === 'interrupt' && regional.route === 'same_day');
  for (const wrong of [{ ...scope, actor: other }, { ...scope, planRevision: 2 }, { ...scope, planKey: 'different' },
    { ...scope, capture: { ...scope.capture, digest: '0'.repeat(64) } }]) {
    current.review = { ...stop, scope: wrong };
    held(decide());
  }
  for (const source of [content.inventory.source, { ...preflight.source, currentness: 'withdrawn' as const }]) {
    current.review = { ...stop, preflight: { ...stop.preflight, source } };
    held(decide());
  }
  current.review = stop;
  current.now = stop.expiresAtMs;
  held(decide());
  assert.deepEqual(domain.plan(actor.accountId, plan.id), plan);
});

test('the original review cannot follow a corrected capture, a different scope or a changed saved goal', t => {
  const { actor, other, current, assessment, proposal, host, request, confirm, domain, plan } = fixture(t);
  const decision = { choice: 'select', proposalId: proposal().proposalId, optionId: 'usual' };
  const decide = () => host.decide(actor, { request, decision });
  const { scope } = assessment;
  for (const wrong of [{ ...scope, actor: other }, { ...scope, planKey: 'different' },
    { ...scope, capture: { ...scope.capture, digest: '0'.repeat(64) } }]) {
    current.review = { ...assessment, scope: wrong };
    held(decide());
  }
  current.review = assessment;
  const corrected = confirm('corrected', 'Private correction of the same report');
  held(decide());
  current.now = Date.now();
  current.review = { ...assessment, reviewedAtMs: current.now, scope: adaptiveReviewScope(actor, corrected, plan) };
  held(decide(), 'proposal_changed');
  domain.patchDocument<Profile>(actor.accountId, 'profile', { expectedRevision: 1, goals: ['independent'] });
  held(decide(), 'capture_not_current');
});

test('review or catalog expiry, revocation and mid-read withdrawal cannot select a stale proposal', t => {
  const { actor, current, assessment, catalog, proposal, host, request, domain, writer, port } = fixture(t);
  const decision = { choice: 'select', proposalId: proposal().proposalId, optionId: 'usual' };
  const decide = () => host.decide(actor, { request, decision });
  current.now = assessment.expiresAtMs;
  held(decide());
  current.review = { ...assessment, expiresAtMs: catalog.expiresAtMs + 1 };
  held(decide(), 'proposal_changed');
  current.now = catalog.expiresAtMs;
  held(decide());
  current.now = assessment.reviewedAtMs;
  current.review = null;
  held(decide());
  current.review = assessment;
  current.catalog = null;
  held(decide());
  let reads = 0;
  const changing = createAdaptiveHost(domain, createAdaptiveContextPort(domain, writer, {
    captureContent: port.captureContent, readAssessmentWithinWrite: () => assessment,
    readCatalogWithinWrite: () => ++reads === 1 ? catalog : null,
  }));
  assert.throws(() => changing.decide(actor, { request, decision }), { code: 'adaptive_sources_changed' });
});

test('a name, a foreign prescription or an unreviewed demand cannot stand in for the reviewed inventory', t => {
  const { host, actor, request, current, assessment, catalog } = fixture(t);
  const propose = () => host.propose(actor, request);
  for (const patch of [{ acceptedFacts: [] }, { goals: [{ id: 'other', priority: 'required' as const }] },
    { reviewedAtMs: current.now + 1 },
    { preflight: { ...assessment.preflight, source: content.inventory.source } },
    { preflight: { ...assessment.preflight, source: { ...source('screen'), qualification: 'unreviewed' as const } } }]) {
    current.review = { ...assessment, ...patch };
    held(propose());
  }
  current.review = { ...assessment, rules: [] };
  held(propose(), 'restriction_coverage_incomplete');
  const baseline = catalog.prescriptions[0]!, demand = baseline.demands[0]!;
  function replace(patch: Partial<ReviewedPrescription>, repin = true) {
    const updated = { ...catalog, prescriptions: [{ ...baseline, ...patch }, ...catalog.prescriptions.slice(1)] };
    current.catalog = updated;
    current.review = repin ? { ...assessment, catalogKey: adaptiveCatalogKey(updated) } : assessment;
  }
  replace({ source: source('different-review') }, false);
  held(propose());
  for (const patch of [{ exerciseKey: adaptiveExerciseKey(catalogSeed.find(row => row.id === 'floor-press')!) },
    { prescriptionKey: prescriptionKey({ ...assessment.options[0]!.plan.items[0]!, targetKg: 3 }) },
    { demands: [] }, { demands: [{ ...demand, source: { ...demand.source, currentness: 'withdrawn' as const } }] }]) {
    replace(patch);
    held(propose());
  }
  replace({ demands: [{ ...demand, unit: 'reps' }] });
  held(propose(), 'demand_unknown');
});
