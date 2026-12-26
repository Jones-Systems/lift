import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { chmodSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { type TestContext } from 'node:test';
import Database from 'better-sqlite3';
import { catalogSeed } from '../../src/catalog.js';
import type { Domain } from '../../src/domain.js';
import { createCanonicalAccountWriter } from '../../src/integration/account-modules/canonical-writer.js';
import type { AdaptiveEvidence } from '../../src/integration/adaptive/index.js';
import { createConfirmedCaptureHost, type CaptureContent } from '../../src/integration/first-plan/confirmed-capture.js';
import type { FirstPlanReceipt } from '../../src/integration/first-plan/index.js';
import type { AdaptiveCandidate, AdaptiveDecisionResult, AdaptiveProposal, AdaptiveRequest } from '../../src/planning/adaptive/index.js';
import type { SourceRef } from '../../src/planning/constraints/index.js';
import { prescriptionKey } from '../../src/planning/first-plan/index.js';
import type { SavedPlan } from '../../src/schemas.js';
import { createServer, type FormServer, type ServerConfig } from '../../src/server.js';
import { migrations } from '../../src/storage.js';
import { emails, login, origin, request, secret, type User } from '../runtime-modules/fixture.js';
import { copySeededStorageTemplateWithState } from '../template-db.js';
import { install } from './account-modules/fixture.js';

type Failure = { error: { code: string; message: string } };
type Session = ReturnType<Domain['session']>;

async function fixture(t: TestContext, config: Pick<ServerConfig, 'starterFirstPlan' | 'sourceAdaptive' | 'adaptiveChanges'> = {}) {
  const root = mkdtempSync(join(tmpdir(), 'coaching-http-'));
  chmodSync(root, 0o700);
  let server: FormServer;
  const cleanup = () => {
    try { server?.close(); } finally { rmSync(root, { recursive: true, force: true }); }
  };
  const interrupt = () => { cleanup(); process.exit(130); };
  const terminate = () => { cleanup(); process.exit(143); };
  process.once('SIGINT', interrupt);
  process.once('SIGTERM', terminate);
  t.after(() => {
    process.off('SIGINT', interrupt);
    process.off('SIGTERM', terminate);
    cleanup();
  });
  const dbPath = join(root, 'synthetic.sqlite');
  const user = await copySeededStorageTemplateWithState<User>(dbPath, 'coaching-http-user0', async templatePath => {
    const seed = new Database(templatePath);
    try { install(seed, migrations); } finally { seed.close(); }
    const seedServer = await createServer({ dbPath: templatePath, baseURL: origin, secret,
      registration: { mode: 'allowlist', emails: [emails[0]] } });
    try { return await login(seedServer, emails[0], true); }
    finally { await seedServer.close(); }
  });
  server = await createServer({ dbPath, baseURL: origin, secret,
    registration: { mode: 'allowlist', emails: [emails[0]] }, ...config });
  async function send<T = unknown>(method: string, path: string, status: number, body?: unknown, key?: string) {
    const response = await request(server, path, user, method, body, key);
    assert.equal(response.status, status, `${method} ${path}`);
    if (path.startsWith('/v1/adaptive/')) assert.equal(response.headers.get('cache-control'), 'no-store');
    return await response.json() as T;
  }
  return { server, user, send };
}

type Fixture = Awaited<ReturnType<typeof fixture>>;

async function onboard({ send }: Fixture, age: number | null = 18) {
  const draft = await send<{ revision: number }>('PATCH', '/v1/me/onboarding', 200, {
    expectedRevision: 0, step: 'review',
    answers: { age, trainingBackground: 'regular', goals: ['stronger'],
      injuryHistory: JSON.stringify({ format: 'form.injury.v1', areas: [], worsening: null, note: '' }) },
    preferences: { equipment: ['dumbbells'], trainingDaysPerWeek: 3, sessionMinutes: 35 },
  });
  await send('POST', '/v1/me/onboarding/complete', 200, { expectedRevision: draft.revision }, 'complete');
  const me = await send<{ profile: { revision: number }; preferences: { revision: number } }>('GET', '/v1/me', 200);
  return { profileRevision: me.profile.revision, preferencesRevision: me.preferences.revision };
}

test('starterFirstPlan saves the onboarding result and a workout uses the edited prescription', async t => {
  const f = await fixture(t, { starterFirstPlan: true });
  const { send } = f;
  const confirmation = await onboard(f);
  const { plan, provenance } = await send<FirstPlanReceipt>('POST', '/v1/plans/first', 201, confirmation, 'first');
  assert.ok(provenance.sources.some(source => source.id === 'form-generic-starter'));
  assert.ok(!('schema' in plan));
  assert.deepEqual(await send('GET', '/v1/plans', 200), { items: [plan] });

  const items = plan.items.map(item => ({ ...item, targetKg: item.targetKg + 1 }));
  const edited = await send<SavedPlan>('PATCH', `/v1/plans/${plan.id}`, 200, { expectedRevision: plan.revision, items });
  assert.equal(edited.revision, plan.revision + 1);
  assert.deepEqual(edited.items, items);
  const session = await send<Session>('POST', '/v1/workout-sessions', 201,
    { planId: plan.id, expectedPlanRevision: edited.revision }, 'start');
  assert.deepEqual(session.planSnapshot, edited);
  assert.deepEqual(session.occurrences.map(row => row.target), items);
  const path = `/v1/workout-sessions/${session.id}`;
  const logged = await send<ReturnType<Domain['createSet']>>('POST', path + '/sets', 201, {
    occurrenceId: session.occurrences[0]!.id, setNumber: 1, reps: 8, weightKg: items[0]!.targetKg,
    status: 'draft', expectedRevision: session.revision,
  }, 'log');
  const correction = { reps: 9, weightKg: items[0]!.targetKg, status: 'confirmed' };
  const corrected = await send<ReturnType<Domain['patchSet']>>('PATCH', `${path}/sets/${logged.set.id}`, 200,
    { expectedRevision: logged.set.revision, ...correction }, 'correct');
  assert.ok(!('schema' in corrected.set));
  assert.equal(corrected.set.id, logged.set.id);
  assert.equal(corrected.set.revision, logged.set.revision + 1);
  assert.equal(corrected.set.reps, correction.reps);
  assert.equal(corrected.set.weightKg, correction.weightKg);
  assert.equal(corrected.set.status, correction.status);
  const saved = await send<Session>('GET', path, 200);
  assert.deepEqual(saved.sets, [corrected.set]);
  const voided = await send<typeof corrected>('POST', `${path}/sets/${logged.set.id}/void`, 200, { expectedRevision: corrected.set.revision }, 'void');
  const completed = await send<Session>('POST', path + '/complete', 200, { expectedRevision: voided.sessionRevision }, 'complete-workout');

  // The app refuses any other field in these replies.
  const exact = (reply: object, fields: string) => assert.deepEqual(Object.keys(reply).sort(), fields.split(' ').sort());
  exact(edited, 'id revision name minutes items archived createdAt updatedAt');
  for (const item of edited.items) exact(item, 'id exerciseId setTarget repMin repMax targetKg');
  for (const workout of [session, completed]) {
    exact(workout, 'id planId planRevision revision status planSnapshot startedAt completedAt occurrences sets');
    assert.deepEqual(workout.planSnapshot, edited);
    for (const occurrence of workout.occurrences) exact(occurrence, 'id itemId exerciseId position target');
  }
  for (const reply of [logged, corrected, voided]) {
    exact(reply, 'set sessionRevision');
    exact(reply.set, 'id occurrenceId setNumber reps weightKg status revision createdAt updatedAt');
  }
});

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
const captureContent = { readWithinWrite: () => content };

function option(id: string, setTarget: number, effort: AdaptiveCandidate['effort']): AdaptiveCandidate {
  const item = { id: 'row', exerciseId: 'supported-row', setTarget, repMin: 6, repMax: 8, targetKg: 2 };
  const { provenance } = catalogSeed.find(row => row.id === item.exerciseId)!;
  return { id, source: source(id), effort, plan: { name: id, minutes: setTarget * 10, items: [item] },
    items: [{ itemId: item.id, exerciseId: item.exerciseId, retired: false,
      variantId: `${provenance.variant}:${provenance.sourceItemId}`, source: source('qualified-row'),
      prescriptionKey: prescriptionKey(item), equipment: ['dumbbells'], contexts: 'any', purposes: ['strength'], demands: [] }] };
}
const usual = option('usual', 2, 'steady');
const short = option('short', 1, 'lighter');
const propose = '/v1/adaptive/propose';
const decide = '/v1/adaptive/decide';

test('missing adult eligibility blocks automatic generation while manual plan creation remains available', async t => {
  const f = await fixture(t, { starterFirstPlan: true });
  const confirmation = await onboard(f, null);
  const blocked = await f.send<Failure>('POST', '/v1/plans/first', 422, confirmation, 'first');
  assert.equal(blocked.error.code, 'first_plan_blocked');
  assert.match(blocked.error.message, /need an age of 18 or over/);
  assert.deepEqual(await f.send('GET', '/v1/plans', 200), { items: [] });
  const manual = await f.send<SavedPlan>('POST', '/v1/plans', 201, usual.plan, 'manual');
  assert.deepEqual(manual.items, usual.plan.items);
});

async function confirmedPlan({ server, user, send }: Fixture) {
  const plan = await send<SavedPlan>('POST', '/v1/plans', 201, usual.plan, 'baseline');
  const captures = createConfirmedCaptureHost(server.domain, createCanonicalAccountWriter(server.db), captureContent);
  const review = captures.review(user.actor);
  assert.ok(review.status === 'ready');
  const receipt = captures.confirm(user.actor, 'capture', { review: review.review, payload: {
    consent: { decision: 'granted', statementId: 'consent', statementRevision: '1' },
    answers: [{ questionId: 'context', questionRevision: '1', response: { state: 'answered', literal: 'Synthetic answer' } }],
    facts: [], restrictionInventory: { response: { state: 'no', literal: 'None' }, instructionIds: [] },
  } });
  const capture = { ...receipt.capture.pin, sessionId: user.actor.sessionId };
  const binding = { context: capture.contextKey, rules: '1', catalog: '1', preflight: '1' };
  const assessment = (trainingState: 'self_directed' | 'urgent'): AdaptiveEvidence => ({
    planId: plan.id, planRevision: plan.revision, catalogSource: source('catalog'),
    baseline: { source: usual.source, items: usual.items }, options: [usual, short],
    metadata: { source: source('constraints'), structuredContext: null, locks: [], preferences: [],
      purposes: { required: ['strength'], preferred: [] } },
    r1: { capture, captureFactIds: [], snapshot: { binding, current: binding, facts: [], rules: [], requiredFactIds: [],
      preflight: { complete: true, source: source('screen'), trainingState, regions: [],
        restrictionCoverage: { complete: true, instructions: [], ruleIds: [] } } } },
  });
  const input: AdaptiveRequest = { planId: plan.id, expectedRevision: plan.revision, turns: [
    { id: 'today', at: new Date().toISOString(), source: 'user', facts: [{ id: 'check', kind: 'symptoms', value: 'none' }] },
  ] };
  return { plan, assessment, input };
}

test('sourceAdaptive offers a confirmed choice and rechecks safety at decision time without applying edits', async t => {
  let evidence: AdaptiveEvidence | null = null;
  const f = await fixture(t, { sourceAdaptive: { captureContent, readCurrent: () => evidence } });
  await f.send('PATCH', '/v1/me/profile', 200, { expectedRevision: 0, age: 18 });
  await f.send('PATCH', '/v1/me/preferences', 200, { expectedRevision: 0, equipment: ['dumbbells'] });
  const { plan, assessment, input } = await confirmedPlan(f);
  evidence = assessment('self_directed');
  const proposal = await f.send<AdaptiveProposal>('POST', propose, 200, input);
  assert.ok(proposal.status === 'proposed');
  assert.equal(proposal.applied, false);
  assert.equal(proposal.requiresConfirmation, true);
  const alternative = proposal.alternatives.find(row => row.id === short.id);
  assert.ok(alternative);
  assert.deepEqual(alternative.plan, short.plan);
  assert.deepEqual(await f.send('GET', '/v1/plans', 200), { items: [plan] });
  const selection = { request: input, decision: { choice: 'select', proposalId: proposal.proposalId, optionId: alternative.id } };
  const chosen = await f.send<AdaptiveDecisionResult>('POST', decide, 200, selection);
  assert.ok(chosen.status === 'selected');
  assert.equal(chosen.proposalId, proposal.proposalId);
  assert.equal(chosen.applied, false);
  assert.deepEqual(chosen.option, alternative);
  assert.deepEqual(await f.send('GET', '/v1/plans', 200), { items: [plan] });

  evidence = assessment('urgent');
  const stopped = await f.send<AdaptiveDecisionResult>('POST', decide, 200, selection);
  assert.ok(stopped.status === 'interrupt' && stopped.route === 'emergency');
  assert.equal(stopped.applied, false);
  assert.equal('option' in stopped, false);
  assert.deepEqual(await f.send('GET', '/v1/plans', 200), { items: [plan] });
});

test('applying and undoing a reviewed choice produces one new revision per confirmed action', async t => {
  let evidence: AdaptiveEvidence | null = null;
  const f = await fixture(t, { adaptiveChanges: true, sourceAdaptive: { captureContent, readCurrent: () => evidence } });
  await f.send('PATCH', '/v1/me/profile', 200, { expectedRevision: 0, age: 18 });
  await f.send('PATCH', '/v1/me/preferences', 200, { expectedRevision: 0, equipment: ['dumbbells'] });
  const { plan, assessment, input } = await confirmedPlan(f);
  evidence = assessment('self_directed');
  const proposal = await f.send<AdaptiveProposal>('POST', propose, 200, input);
  assert.ok(proposal.status === 'proposed');
  const selection = { request: input, decision: { choice: 'select', proposalId: proposal.proposalId, optionId: short.id } };
  const apply = '/v1/adaptive/apply', undo = '/v1/adaptive/undo';
  const changeId = randomUUID(), undoId = randomUUID();
  assert.equal((await request(f.server, apply, undefined, 'POST', selection, changeId)).status, 401);
  await f.send('POST', apply, 422, { ...selection, user: 'another' }, changeId);
  await f.send('POST', apply, 400, selection);
  await f.send('POST', decide, 200, selection);
  evidence = { ...assessment('urgent'), options: [] };
  const stop = await f.send<AdaptiveDecisionResult>('POST', decide, 200, selection);
  assert.ok(stop.status === 'interrupt' && stop.route === 'emergency' && !stop.applied);
  assert.deepEqual(await f.send('POST', apply, 200, selection, changeId), stop);
  assert.deepEqual(await f.send('GET', '/v1/plans', 200), { items: [plan] });
  evidence = assessment('self_directed');
  const receipt = { status: 'applied', planId: plan.id, changeId, fromRevision: plan.revision, toRevision: plan.revision + 1 };
  for (let i = 0; i < 2; i++) assert.deepEqual(await f.send('POST', apply, 200, selection, changeId), receipt);
  const read = async () => (await f.send<{ items: SavedPlan[] }>('GET', '/v1/plans', 200)).items[0]!;
  const changed = await read();
  assert.equal(changed.revision, receipt.toRevision);
  assert.deepEqual(changed.items, short.plan.items);
  const restore = { planId: plan.id, changeId, expectedRevision: receipt.toRevision };
  evidence = { ...assessment('urgent'), planRevision: changed.revision, baseline: short, options: [] };
  assert.deepEqual(await f.send('POST', undo, 200, restore, undoId), stop);
  assert.deepEqual(await read(), changed);
  evidence = assessment('self_directed');
  const undone = { ...receipt, status: 'undone', fromRevision: receipt.toRevision, toRevision: receipt.toRevision + 1 };
  for (let i = 0; i < 2; i++) assert.deepEqual(await f.send('POST', undo, 200, restore, undoId), undone);
  const final = await read();
  assert.equal(final.revision, undone.toRevision);
  assert.deepEqual(final.items, plan.items);
  assert.equal(final.name, plan.name);
});

test('unconfigured coaching refuses plans and client-supplied evidence while preserving emergency responses', async t => {
  const f = await fixture(t);
  for (const path of ['/v1/adaptive/apply', '/v1/adaptive/undo'])
    await f.send('POST', path, 404, {}, randomUUID());
  const confirmation = await onboard(f);
  const disabled = await f.send<Failure>('POST', '/v1/plans/first', 501, confirmation, 'first');
  assert.equal(disabled.error.code, 'first_plan_unavailable');
  const { plan, input } = await confirmedPlan(f);
  const decision = { choice: 'decline', proposalId: 'synthetic' };
  for (const [path, body, invalid] of [
    [propose, input, { ...input, accountId: f.user.actor.accountId }],
    [decide, { request: input, decision }, { request: input, decision: { ...decision, plan: short.plan } }],
  ] as const) {
    assert.equal((await request(f.server, path, undefined, 'POST', body)).status, 401);
    const rejected = await f.send<Failure>('POST', path, 422, invalid);
    assert.equal(rejected.error.code, 'invalid_request');
    const result = await f.send<AdaptiveProposal | AdaptiveDecisionResult>('POST', path, 200, body);
    assert.ok(result.status === 'unavailable' && result.codes.includes('capture_not_current'));
    assert.equal(result.applied, false);
  }
  for (const [value, route] of [
    ['severe_breathlessness', 'emergency'], ['head_injury_on_anticoagulant', 'emergency'],
    ['painful_one_sided_leg_swelling', 'same_day'], ['dark_urine_with_severe_weakness', 'emergency'],
  ] as const) {
    const report = { ...input, turns: [
      { ...input.turns[0], facts: [{ id: 'stop', kind: 'symptoms', value }] },
    ] };
    for (const [path, body] of [[propose, report], [decide, { request: report, decision }]] as const) {
      const warning = await f.send<AdaptiveProposal | AdaptiveDecisionResult>('POST', path, 200, body);
      assert.ok(warning.status === 'interrupt' && warning.route === route);
      assert.equal(warning.applied, false);
    }
  }
  assert.deepEqual(await f.send('GET', '/v1/plans', 200), { items: [plan] });
});
