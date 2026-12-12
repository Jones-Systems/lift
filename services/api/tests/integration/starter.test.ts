import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';
import { catalogSeed } from '../../src/catalog.js';
import { Domain } from '../../src/domain.js';
import { createCanonicalAccountWriter } from '../../src/integration/account-modules/canonical-writer.js';
import { createFirstPlanHost } from '../../src/integration/first-plan/index.js';
import { createStarterPreparation } from '../../src/integration/first-plan/starter.js';
import { selectFirstPlan } from '../../src/planning/first-plan/index.js';
import type { Preferences, Profile } from '../../src/schemas.js';
import { fixture as accountFixture } from './account-modules/fixture.js';

const injuryHistory = JSON.stringify({ format: 'form.injury.v1', areas: [], worsening: null, note: '' });
const confirmation = { profileRevision: 1, preferencesRevision: 1 };

function fixture(t: TestContext, mismatch = false) {
  const { db, one: actor, close } = accountFixture();
  t.after(close);
  const domain = new Domain(db), writer = createCanonicalAccountWriter(db);
  for (const exercise of catalogSeed) {
    const row = mismatch && exercise.id === 'floor-press' ? { ...exercise, loadLabel: 'Changed' } : exercise;
    db.prepare('INSERT INTO exercises(id,data) VALUES(?,?)').run(exercise.id, JSON.stringify(row));
  }
  writer.lifecycle.withActiveWrite(actor, () => {
    const draft = domain.patchOnboarding(actor.accountId, { expectedRevision: 0, step: 'review',
      answers: { trainingBackground: 'regular', goals: ['stronger'], injuryHistory },
      preferences: { equipment: ['dumbbells', 'bands'], trainingDaysPerWeek: 3, sessionMinutes: 35 } });
    domain.completeOnboarding(actor.accountId, draft.revision);
  });
  const host = createFirstPlanHost(domain, createStarterPreparation(domain), { writer,
    afterPlanWriteWithinWrite(current) { writer.assertWithinWrite(current); } });
  return { db, domain, actor, host };
}

test('starter uses confirmed answers, persists a catalog-backed plan and replays the receipt into a workout', async t => {
  const { domain, actor, host } = fixture(t);
  await assert.rejects(createFirstPlanHost(domain).create(actor, confirmation, 'first'), { code: 'first_plan_unavailable' });
  const { plan, provenance } = await host.create(actor, confirmation, 'first');
  assert.ok(!('schema' in plan));
  assert.equal(plan.minutes, 35);
  assert.deepEqual(plan.items.map(item => item.exerciseId), ['goblet-squat', 'floor-press', 'supported-row']);
  assert.ok(plan.items.every(item => item.setTarget === 2 && item.targetKg > 0));
  assert.equal(provenance.profileRevision, 1);
  assert.equal(provenance.preferencesRevision, 1);
  assert.deepEqual(provenance.candidates, [{ id: provenance.selectedCandidateId, status: 'eligible', gapCodes: [] }]);
  for (const item of plan.items) {
    const exercise = domain.exercise(item.exerciseId);
    assert.ok(provenance.sources.some(source => source.id === `form-seed:${exercise.id}` &&
      source.revision === exercise.provenance.revision));
  }
  assert.ok(provenance.sources.some(source => source.id === 'form-generic-starter'));
  assert.ok(provenance.sources.some(source => source.id === 'form-starter-limits'));
  assert.doesNotMatch(JSON.stringify(provenance), /injury|stronger|trainingBackground|synthetic/i);
  domain.patchDocument<Preferences>(actor.accountId, 'preferences', { expectedRevision: 1, equipment: ['bodyweight'] });
  await assert.rejects(host.create(actor, confirmation, 'new'), { code: 'first_plan_confirmation_stale' });
  assert.deepEqual(await host.create(actor, confirmation, 'first'), { plan, provenance });
  assert.deepEqual(domain.plans(actor.accountId), [plan]);
  const session = domain.startSession(actor.accountId, plan.id, plan.revision);
  assert.deepEqual(session.occurrences.map(row => row.target), plan.items);
  const next = await host.create(actor, { ...confirmation, preferencesRevision: 2 }, 'new');
  assert.ok(!('schema' in next.plan));
  assert.deepEqual(next.plan.items.map(item => [item.exerciseId, item.targetKg]), [['calf-raise', 0]]);
  assert.notEqual(next.provenance.contextKey, provenance.contextKey);
});

test('a skipped, ambiguous or out-of-scope answer never authorizes a generic plan or leaks private text', async t => {
  const { db, domain, actor, host } = fixture(t);
  let revision = 1;
  for (const patch of [
    { injuryHistory: '' }, { injuryHistory: 'private note' },
    { injuryHistory: '{"format":"form.injury.v1","areas":["knee"],"areas":[],"worsening":null,"note":""}' },
    { injuryHistory: JSON.stringify({ format: 'form.injury.v1', areas: ['knee'], worsening: 'no', note: '' }) },
    { injuryHistory: JSON.stringify({ format: 'form.injury.v1', areas: [], worsening: 'unsure', note: '' }) },
    { injuryHistory, trainingContext: 'private note' },
  ]) {
    revision = domain.patchDocument<Profile>(actor.accountId, 'profile', { expectedRevision: revision, ...patch }).revision;
    await assert.rejects(host.create(actor, { ...confirmation, profileRevision: revision }, 'blocked'), {
      code: 'first_plan_blocked', details: { status: 'blocked', gapCodes: ['starter_context_requires_review'] },
    });
  }
  assert.deepEqual(domain.plans(actor.accountId), []);
  assert.equal(db.prepare('SELECT 1 FROM command_receipts').get(), undefined);
});

test('seed-only preparation binds the exact prescription and context, including revisions and goals', async () => {
  const actor = { accountId: 'sample', authUserId: 'sample-user', sessionId: 'sample-session', epoch: 0 };
  const context = { accountId: actor.accountId,
    profile: { revision: 1, goals: ['keep-up-family'], trainingBackground: 'new' as const, injuryHistory },
    preferences: { revision: 1, equipment: ['dumbbells'], trainingDaysPerWeek: 2, sessionMinutes: 20 } };
  const prepare = createStarterPreparation();
  const prepared = await prepare(actor, context);
  assert.ok(!('schema' in prepared));
  const request = { context, confirmation: { accountId: actor.accountId, ...confirmation }, candidates: prepared.candidates };
  const selection = selectFirstPlan(request, prepared.ports);
  assert.ok(selection.status === 'ready');
  assert.ok(selection.plan.items.every(item => item.setTarget === 1));
  const changed = structuredClone(request);
  changed.candidates[0]!.plan.items[0]!.targetKg++;
  assert.equal(selectFirstPlan(changed, prepared.ports).status, 'blocked');
  context.profile.goals.push('less-pain');
  context.profile.revision++;
  request.confirmation.profileRevision++;
  assert.equal(selectFirstPlan(request, prepared.ports).status, 'blocked');
  const updated = await prepare(actor, context);
  assert.ok(!('schema' in updated));
  const denied = selectFirstPlan({ ...request, candidates: updated.candidates }, updated.ports);
  assert.ok(denied.status === 'blocked');
  assert.deepEqual(denied.gaps, [{ code: 'starter_goal_unsupported' }]);
});

test('starter distinguishes unsupported equipment and insufficient time from unknown catalog identity', async t => {
  const { domain, actor, host } = fixture(t);
  for (const [index, { equipment, sessionMinutes, gap }] of [
    { equipment: ['bands'], sessionMinutes: 35, gap: 'equipment_missing' },
    { equipment: ['dumbbells'], sessionMinutes: 15, gap: 'time_exceeded' },
  ].entries()) {
    const { revision } = domain.patchDocument<Preferences>(actor.accountId, 'preferences',
      { expectedRevision: index + 1, equipment, sessionMinutes });
    await assert.rejects(host.create(actor, { ...confirmation, preferencesRevision: revision }, 'excluded'), {
      code: 'first_plan_infeasible', details: { status: 'infeasible', gapCodes: [gap] },
    });
  }
  const changed = fixture(t, true);
  await assert.rejects(changed.host.create(changed.actor, confirmation, 'mismatch'), {
    code: 'first_plan_blocked', details: { status: 'blocked', gapCodes: ['starter_catalog_mismatch'] },
  });
  assert.deepEqual(domain.plans(actor.accountId), []);
  assert.deepEqual(changed.domain.plans(changed.actor.accountId), []);
});

test('a catalog retirement between preparation and commit invalidates the candidate and leaves no receipt', async t => {
  const { db, domain, actor } = fixture(t);
  const prepare = createStarterPreparation(domain);
  const host = createFirstPlanHost(domain, async (current, context) => {
    const prepared = await prepare(current, context);
    db.prepare('UPDATE exercises SET retired=1 WHERE id=?').run('floor-press');
    return prepared;
  });
  await assert.rejects(host.create(actor, confirmation, 'retired'), { code: 'first_plan_sources_changed' });
  await assert.rejects(host.create(actor, confirmation, 'retired'), { code: 'first_plan_blocked' });
  assert.equal(db.prepare('SELECT 1 FROM command_receipts').get(), undefined);
  assert.deepEqual(domain.plans(actor.accountId), []);
});
