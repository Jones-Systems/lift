import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';
import { exerciseSeed } from '../../src/catalog.js';
import { Domain } from '../../src/domain.js';
import { createCanonicalAccountWriter } from '../../src/integration/account-modules/canonical-writer.js';
import { createFirstPlanHost } from '../../src/integration/first-plan/index.js';
import { blockedReason } from '../../src/integration/first-plan/blocked-reason.js';
import { createStarterPreparation } from '../../src/integration/first-plan/starter.js';
import { selectFirstPlan } from '../../src/planning/first-plan/index.js';
import { installedAppView } from '../../src/schedule/installed-app.js';
import { createScheduleService } from '../../src/schedule/service.js';
import { decodeSchedule } from '../schedule/installed-app-decoder.js';
import type { Preferences, Profile } from '../../src/schemas.js';
import { fixture as accountFixture } from './account-modules/fixture.js';

const injuryHistory = JSON.stringify({ format: 'form.injury.v1', areas: [], worsening: null, note: '' });
const confirmation = { profileRevision: 1, preferencesRevision: 1 };

function fixture(t: TestContext, mismatch = '') {
  const { db, one: actor, close } = accountFixture();
  t.after(close);
  const domain = new Domain(db), writer = createCanonicalAccountWriter(db);
  for (const exercise of exerciseSeed) {
    const row = exercise.id === mismatch ? { ...exercise, loadLabel: 'Changed' } : exercise;
    db.prepare('INSERT INTO exercises(id,data) VALUES(?,?)').run(exercise.id, JSON.stringify(row));
  }
  writer.lifecycle.withActiveWrite(actor, () => {
    const draft = domain.patchOnboarding(actor.accountId, { expectedRevision: 0, step: 'review',
      answers: { age: 18, trainingBackground: 'regular', goals: ['stronger'], injuryHistory },
      preferences: { equipment: ['dumbbells', 'bands'], trainingDaysPerWeek: 3, sessionMinutes: 35 } });
    domain.completeOnboarding(actor.accountId, draft.revision);
  });
  const host = createFirstPlanHost(domain, createStarterPreparation(domain), { writer, starter: true,
    afterPlanWriteWithinWrite(current) { writer.assertWithinWrite(current); } });
  return { db, domain, actor, host };
}

const statuses = (db: ReturnType<typeof fixture>['db']) => db.prepare('SELECT status FROM command_receipts').pluck().all();

test('starter uses confirmed answers, persists a catalog-backed plan and replays the receipt into a workout', async t => {
  const { domain, actor, host } = fixture(t);
  await assert.rejects(createFirstPlanHost(domain).create(actor, confirmation, 'first'), { code: 'first_plan_unavailable' });
  const { plan, provenance } = await host.create(actor, confirmation, 'first');
  assert.ok(!('schema' in plan));
  assert.equal(plan.minutes, 35);
  assert.deepEqual(plan.items.map(item => item.exerciseId), ['goblet-squat', 'floor-press', 'supported-row', 'dumbbell-hinge', 'starter-dead-bug']);
  // No weight is invented: zero asks the person to find one.
  assert.deepEqual(plan.items.map(item => [item.setTarget, item.targetKg]), [[2, 0], [2, 0], [2, 0], [2, 0], [2, 0]]);
  assert.equal(provenance.profileRevision, 1);
  assert.equal(provenance.preferencesRevision, 1);
  assert.deepEqual(provenance.candidates, [{ id: provenance.selectedCandidateId, status: 'eligible', gapCodes: [] }]);
  for (const item of plan.items) {
    const exercise = domain.exercise(item.exerciseId);
    assert.ok(provenance.sources.some(source => source.id === `form-seed:${exercise.id}` &&
      source.revision === exercise.provenance.revision));
  }
  assert.ok(provenance.sources.some(source => source.id === 'form-generic-starter'));
  assert.ok(provenance.sources.some(source => source.id === 'form-starter-limits' && source.revision === '2'));
  assert.doesNotMatch(JSON.stringify(provenance), /injury|stronger|trainingBackground|synthetic/i);
  domain.patchDocument<Preferences>(actor.accountId, 'preferences', { expectedRevision: 1, equipment: ['bodyweight'] });
  await assert.rejects(host.create(actor, confirmation, 'stale'), { code: 'first_plan_confirmation_stale' });
  assert.deepEqual(await host.create(actor, confirmation, 'first'), { plan, provenance });
  assert.deepEqual(domain.plans(actor.accountId), [plan]);
  const session = domain.startSession(actor.accountId, plan.id, plan.revision);
  assert.deepEqual(session.occurrences.map(row => row.target), plan.items);
  const next = await host.create(actor, { ...confirmation, preferencesRevision: 2 }, 'new');
  assert.ok(!('schema' in next.plan));
  assert.deepEqual(next.plan.items.map(item => [item.exerciseId, item.targetKg]), [['starter-squat', 0], ['starter-push-up', 0],
    ['starter-prone-pull', 0], ['starter-single-leg-bridge', 0], ['starter-dead-bug', 0]]);
  assert.notEqual(next.provenance.contextKey, provenance.contextKey);
});

test('an app that can take turns gets the whole week in one save, and a replay adds nothing', async t => {
  const { domain, actor, host } = fixture(t), request = { ...confirmation, workouts: 'rotation-v1' as const };
  const first = await host.create(actor, request, 'week'), saved = domain.plans(actor.accountId);
  assert.ok(!('schema' in first.plan) && saved.length > 1 && saved.length <= 4);
  // Every item id says which workout it belongs to, so the app can find the next one.
  const places = saved.map(plan => {
    assert.ok(!('schema' in plan));
    const found = new Set(plan.items.map(item => /^starter-w(\d)of(\d)-/.exec(item.id)?.slice(1).join('/')));
    assert.equal(found.size, 1);
    return [...found][0];
  });
  assert.deepEqual(places.sort(), saved.map((_, place) => `${place + 1}/${saved.length}`));
  assert.match(first.plan.items[0]!.id, /^starter-w1of/);
  assert.ok(saved.some(plan => plan.id === first.plan.id));
  assert.deepEqual(first.provenance.profileRevision, 1);
  assert.ok(!('workouts' in first.provenance));
  assert.deepEqual(await host.create(actor, request, 'week'), first);
  assert.deepEqual(domain.plans(actor.accountId), saved);
  await assert.rejects(host.create(actor, confirmation, 'week'), { code: 'idempotency_mismatch' });
  await assert.rejects(host.create(actor, { ...confirmation, workouts: 'other' as 'rotation-v1' }, 'bad'), { code: 'invalid_request' });
  assert.deepEqual(domain.plans(actor.accountId), saved);
});

test('a saved starter week keeps a finished session through archive, including on an older app', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2027-03-03T15:00:00.000Z') });
  const { db, actor, domain, host } = fixture(t), account = actor.accountId;
  const schedule = createScheduleService(domain), writer = createCanonicalAccountWriter(db);
  const write = <T>(effect: () => T) => writer.lifecycle.withActiveWrite(actor, effect);
  const { plan } = await host.create(actor, { ...confirmation, workouts: 'rotation-v1' }, 'week');
  const week = domain.plans(account).sort((a, b) => a.name.localeCompare(b.name));
  assert.deepEqual(week.map(row => row.name), ['Full body A', 'Full body B', 'Full body C']);
  const from = '2027-03-03', read = () => schedule.read(account, { from, to: '2027-05-03' });
  assert.equal(read().derived, true);
  write(() => schedule.putTemplate(account, { zone: 'UTC', expectedRevision: 0,
    template: week.map((row, i) => ({ planId: row.id, weekday: i + 3 })) }));
  const workout = write(() => {
    const started = domain.startSession(account, plan.id, plan.revision);
    domain.createSet(account, started.id, { occurrenceId: started.occurrences[0]!.id, expectedRevision: started.revision,
      setNumber: 1, reps: 8, weightKg: 5, status: 'confirmed' });
    return domain.completeSession(account, started.id, started.revision + 1);
  });
  const before = read();
  assert.deepEqual(before.days.slice(0, 3).map(day => [day.planId, day.status]),
    [[plan.id, 'done'], [week[1]!.id, 'planned'], [week[2]!.id, 'planned']]);
  write(() => domain.archivePlan(account, plan.id, plan.revision));
  const after = read();
  assert.deepEqual(after.days, before.days.filter(day => day.planId !== plan.id || day.status === 'done'));
  assert.deepEqual(domain.history(account, 1).items, [workout]);
  assert.deepEqual(decodeSchedule(installedAppView(after)).days.map(day => [day.planId, day.date, day.status]),
    after.days.map(day => [day.planId, day.date, day.status]));
  assert.throws(() => schedule.read(account, { from, to: '2027-05-04' }), { code: 'schedule_range_too_large' });
});

test('a later workout must verify its sources synchronously before any part of the week is saved', async t => {
  const { actor, domain, db } = fixture(t);
  const prepare = createStarterPreparation(domain);
  const host = createFirstPlanHost(domain, async (...args) => {
    const prepared = await prepare(...args);
    assert.ok(!('schema' in prepared) && prepared.siblings?.length);
    return { ...prepared, siblings: prepared.siblings.map(sibling => ({ ...sibling, assertCurrent: async () => {} })) };
  });
  await assert.rejects(host.create(actor, { ...confirmation, workouts: 'rotation-v1' }, 'async-sibling'), {
    code: 'synchronous_first_plan_source_check_required' });
  assert.deepEqual(domain.plans(actor.accountId), []);
  assert.deepEqual(statuses(db), []);
});

test('one unusable workout stops the whole week, and an older app still gets a single plan', async t => {
  const reference = fixture(t);
  await reference.host.create(reference.actor, { ...confirmation, workouts: 'rotation-v1' }, 'week');
  const plans = reference.domain.plans(reference.actor.accountId);
  const ids = (place: number) => plans.flatMap(plan => 'schema' in plan ? [] : plan.items)
    .filter(item => item.id.startsWith(`starter-w${place}of`)).map(item => item.exerciseId);
  const laterOnly = ids(2).find(id => !ids(1).includes(id))!;
  const broken = fixture(t, laterOnly);
  await assert.rejects(broken.host.create(broken.actor, { ...confirmation, workouts: 'rotation-v1' }, 'week'), {
    code: 'first_plan_blocked', details: { status: 'blocked', gapCodes: ['starter_catalog_mismatch'] } });
  assert.deepEqual(broken.domain.plans(broken.actor.accountId), []);
  assert.deepEqual(statuses(broken.db), [422]);
  assert.equal(broken.host.pending(broken.actor.accountId), false);
  await assert.rejects(broken.host.create(broken.actor, { ...confirmation, workouts: 'rotation-v1' }, 'week'), {
    code: 'first_plan_blocked', details: { status: 'blocked', gapCodes: ['starter_catalog_mismatch'] } });
  assert.deepEqual(statuses(broken.db), [422]);
  assert.deepEqual(broken.domain.plans(broken.actor.accountId), []);
  const older = fixture(t);
  const { plan } = await older.host.create(older.actor, confirmation, 'single');
  assert.deepEqual(older.domain.plans(older.actor.accountId), [plan]);
  assert.equal(plan.name, 'Full body');
  // A regular lifter on four days has an upper and lower week, but one plan alone must still train the whole body.
  const { revision } = older.domain.patchDocument<Preferences>(older.actor.accountId, 'preferences', { expectedRevision: 1, trainingDaysPerWeek: 4 });
  const again = await older.host.create(older.actor, { ...confirmation, preferencesRevision: revision }, 'four-days');
  assert.ok(!('schema' in again.plan));
  assert.deepEqual([again.plan.name, again.plan.items[0]!.exerciseId], ['Full body', 'goblet-squat']);
  const week = await older.host.create(older.actor, { ...confirmation, preferencesRevision: revision, workouts: 'rotation-v1' }, 'four-days-week');
  assert.equal(week.plan.name, 'Upper body A');
});

test('an older empty injury answer with no still qualifies and does not explain an unrelated refusal', async t => {
  const { domain, actor, host } = fixture(t);
  const history = JSON.stringify({ format: 'form.injury.v1', areas: [], worsening: 'no', note: '' });
  const profile = domain.patchDocument<Profile>(actor.accountId, 'profile', { expectedRevision: 1, injuryHistory: history });
  const saved = await host.create(actor, { ...confirmation, profileRevision: profile.revision }, 'empty');
  assert.deepEqual(domain.plans(actor.accountId), [saved.plan]);
  const changed = domain.patchDocument<Profile>(actor.accountId, 'profile', { expectedRevision: profile.revision, trainingContext: 'Sample' });
  await assert.rejects(host.create(actor, { ...confirmation, profileRevision: changed.revision }, 'training'), {
    code: 'first_plan_blocked', message: 'You added a note about your training, and starter plans can’t take notes into account yet.',
  });
});

test('the equipment fallback describes a mismatch without narrowing the supported choices', () => {
  const message = blockedReason(['equipment_missing'], { accountId: 'synthetic',
    profile: { revision: 1, goals: ['stronger'], trainingBackground: 'regular', injuryHistory },
    preferences: { revision: 1, equipment: ['bands'], trainingDaysPerWeek: 3, sessionMinutes: 35 } });
  assert.equal(message, 'This starter plan needs equipment you didn’t select.');
});

test('regression: blockedReason ignores Object.prototype keys in reason codes and profile goals', () => {
  const context = { accountId: 'synthetic',
    profile: { revision: 1, goals: ['toString', 'constructor'], trainingBackground: 'regular' as const, injuryHistory },
    preferences: { revision: 1, equipment: ['bands'], trainingDaysPerWeek: 3, sessionMinutes: 35 } };
  assert.equal(blockedReason(['toString', 'valueOf', 'constructor', '__proto__'], context), '');
  assert.equal(blockedReason(['starter_goal_unsupported'], context), 'Starter plans don’t cover one of your goals yet.');
});

test('a skipped, ambiguous or out-of-scope answer never authorizes a generic plan or leaks private text', async t => {
  const { db, domain, actor, host } = fixture(t);
  let revision = 1;
  const skipped = 'You skipped the question about injuries, and a starter plan needs an answer to it.';
  const noted = 'You told us about something to work around, and starter plans can’t adjust for that yet.';
  for (const [patch, message] of [
    [{ injuryHistory: '' }, skipped], [{ injuryHistory: 'private note' }, noted],
    [{ injuryHistory: '{"format":"form.injury.v1","areas":["knee"],"areas":[],"worsening":null,"note":""}' }, noted],
    [{ injuryHistory: JSON.stringify({ format: 'form.injury.v1', areas: ['knee'], worsening: 'no', note: '' }) }, noted],
    [{ injuryHistory: JSON.stringify({ format: 'form.injury.v1', areas: [], worsening: 'unsure', note: '' }) }, noted],
    [{ injuryHistory: JSON.stringify({ format: 'form.injury.v1', areas: [], worsening: 'yes', note: '' }) }, noted],
    [{ injuryHistory, trainingContext: 'private note' },
      'You added a note about your training, and starter plans can’t take notes into account yet.'],
  ] as const) {
    revision = domain.patchDocument<Profile>(actor.accountId, 'profile', { expectedRevision: revision, ...patch }).revision;
    await assert.rejects(host.create(actor, { ...confirmation, profileRevision: revision }, `blocked-${revision}`), {
      code: 'first_plan_blocked', message, details: { status: 'blocked', gapCodes: ['starter_context_requires_review'] },
    });
  }
  assert.deepEqual(domain.plans(actor.accountId), []);
  assert.deepEqual(statuses(db), Array(7).fill(422));
  assert.doesNotMatch(JSON.stringify(db.prepare('SELECT * FROM command_receipts').all()), /knee|unsure|private|skipped|work around|note/);
  // A saved refusal is explained again only while the answers are still the ones it was about.
  const again = (profileRevision: number) => host.create(actor, { ...confirmation, profileRevision }, `blocked-${profileRevision}`);
  await assert.rejects(again(revision), { code: 'first_plan_blocked', message: 'You added a note about your training, and starter plans can’t take notes into account yet.' });
  await assert.rejects(again(revision - 1), { code: 'first_plan_blocked', message: 'No qualified plan was saved.' });
});

test('starter requires current adult eligibility and saves only the refusal when blocked', async t => {
  const { db, domain, actor, host } = fixture(t);
  let profileRevision = confirmation.profileRevision;
  for (const age of [17, null]) {
    profileRevision = domain.patchDocument<Profile>(actor.accountId, 'profile', { expectedRevision: profileRevision, age }).revision;
    await assert.rejects(host.create(actor, { ...confirmation, profileRevision }, `blocked-${profileRevision}`), {
      code: 'first_plan_blocked', message: 'Starter plans need an age of 18 or over, and your answers don’t give one.',
      details: { status: 'blocked', gapCodes: ['starter_adult_eligibility_unavailable'] },
    });
  }
  assert.deepEqual(domain.plans(actor.accountId), []);
  assert.deepEqual(statuses(db), [422, 422]);
});

test('the seed alone cannot authorize a starter and the account-bound preparation pins prescription and context', async t => {
  const { actor, domain } = fixture(t);
  const profile = { goals: ['keep-up-family'], trainingBackground: 'new' as const, injuryHistory };
  const preferences = { equipment: ['dumbbells'], trainingDaysPerWeek: 2, sessionMinutes: 20 };
  const { revision: profileRevision } = domain.patchDocument<Profile>(actor.accountId, 'profile',
    { expectedRevision: 1, ...profile });
  const { revision: preferencesRevision } = domain.patchDocument<Preferences>(actor.accountId, 'preferences',
    { expectedRevision: 1, ...preferences });
  const context = { accountId: actor.accountId, profile: { ...profile, revision: profileRevision },
    preferences: { ...preferences, revision: preferencesRevision } };
  const prepare = createStarterPreparation(domain);
  const prepared = await prepare(actor, context);
  assert.ok(!('schema' in prepared));
  const request = { context, confirmation: { accountId: actor.accountId, profileRevision, preferencesRevision },
    candidates: prepared.candidates };
  const detached = await createStarterPreparation()(actor, context);
  assert.ok(!('schema' in detached));
  const unverified = selectFirstPlan({ ...request, candidates: detached.candidates }, detached.ports);
  assert.ok(unverified.status === 'blocked');
  assert.deepEqual(unverified.gaps, [{ code: 'starter_adult_eligibility_unavailable' }]);
  const selection = selectFirstPlan(request, prepared.ports);
  assert.ok(selection.status === 'ready');
  assert.deepEqual(selection.plan.items.map(item => item.setTarget), [1, 1, 1, 1, 1]);
  const changed = structuredClone(request);
  changed.candidates[0]!.plan.items[0]!.targetKg++;
  assert.equal(selectFirstPlan(changed, prepared.ports).status, 'blocked');
  context.profile.goals.push('less-pain');
  context.profile.revision = domain.patchDocument<Profile>(actor.accountId, 'profile',
    { expectedRevision: profileRevision, goals: context.profile.goals }).revision;
  request.confirmation.profileRevision++;
  assert.equal(selectFirstPlan(request, prepared.ports).status, 'blocked');
  const updated = await prepare(actor, context);
  assert.ok(!('schema' in updated));
  const denied = selectFirstPlan({ ...request, candidates: updated.candidates }, updated.ports);
  assert.ok(denied.status === 'blocked');
  assert.deepEqual(denied.gaps, [{ code: 'starter_goal_unsupported' }]);
});

test('starter distinguishes insufficient time from unknown catalog identity', async t => {
  const { db, domain, actor, host } = fixture(t);
  for (const [index, { equipment, sessionMinutes, gap, message }] of [
    { equipment: ['bands'], sessionMinutes: 10, gap: 'time_exceeded',
      message: 'The shortest starter plan is longer than the session you asked for.' },
    { equipment: ['dumbbells'], sessionMinutes: 10, gap: 'time_exceeded',
      message: 'The shortest starter plan is longer than the session you asked for.' },
  ].entries()) {
    const { revision } = domain.patchDocument<Preferences>(actor.accountId, 'preferences',
      { expectedRevision: index + 1, equipment, sessionMinutes });
    await assert.rejects(host.create(actor, { ...confirmation, preferencesRevision: revision }, `excluded-${revision}`), {
      code: 'first_plan_infeasible', message, details: { status: 'infeasible', gapCodes: [gap] },
    });
  }
  const profile = domain.patchDocument<Profile>(actor.accountId, 'profile', { expectedRevision: 1, goals: ['less-pain'], injuryHistory: '' });
  await assert.rejects(host.create(actor, { profileRevision: profile.revision, preferencesRevision: 3 }, 'several'), {
    message: /goal of moving with less pain yet\. You skipped the question about injuries/ });
  assert.doesNotMatch(JSON.stringify(db.prepare('SELECT * FROM command_receipts').all()), /less pain|skipped/);
  const changed = fixture(t, 'floor-press');
  // Nothing the person answered explains this one, so no answer is blamed.
  await assert.rejects(changed.host.create(changed.actor, confirmation, 'mismatch'), {
    code: 'first_plan_blocked', message: 'No qualified plan was saved.', details: { status: 'blocked', gapCodes: ['starter_catalog_mismatch'] },
  });
  assert.deepEqual(domain.plans(actor.accountId), []);
  assert.deepEqual(changed.domain.plans(changed.actor.accountId), []);
});

test('a catalog retirement between preparation and commit invalidates the candidate and saves no plan', async t => {
  const { db, domain, actor } = fixture(t);
  const prepare = createStarterPreparation(domain);
  const host = createFirstPlanHost(domain, async (current, context) => {
    const prepared = await prepare(current, context);
    db.prepare('UPDATE exercises SET retired=1 WHERE id=?').run('floor-press');
    return prepared;
  });
  await assert.rejects(host.create(actor, confirmation, 'retired'), { code: 'first_plan_sources_changed' });
  assert.deepEqual(statuses(db), []);
  await assert.rejects(host.create(actor, confirmation, 'retired'), { code: 'first_plan_blocked' });
  assert.deepEqual(statuses(db), [422]);
  assert.deepEqual(domain.plans(actor.accountId), []);
});

test('every equipment answer gets a plan that uses only that equipment, fits the time and suits the person', async t => {
  const { actor, domain } = fixture(t);
  const prepare = createStarterPreparation(domain);
  const plan = async (equipment: string[], goals: string[], trainingBackground: 'new' | 'regular', sessionMinutes = 45) => {
    const context = { accountId: actor.accountId, profile: { revision: 1, goals, trainingBackground, injuryHistory },
      preferences: { revision: 1, equipment, trainingDaysPerWeek: 3, sessionMinutes } };
    const prepared = await prepare(actor, context);
    assert.ok(!('schema' in prepared));
    const selection = selectFirstPlan({ context, confirmation: { accountId: actor.accountId, ...confirmation },
      candidates: prepared.candidates }, prepared.ports);
    assert.ok(selection.status === 'ready');
    assert.ok(selection.plan.minutes <= sessionMinutes);
    return selection.plan;
  };
  const ids = (value: { items: readonly { exerciseId: string }[] }) => value.items.map(item => item.exerciseId);
  const sets = (value: { items: readonly { setTarget: number }[] }) => value.items.map(item => item.setTarget);

  const kits = ['dumbbells', 'machines', 'barbell', 'bands', 'bodyweight'];
  for (let mask = 1; mask < 2 ** kits.length; mask++) {
    await plan(kits.filter((_, index) => mask & (1 << index)), ['stronger'], 'new');
  }

  assert.deepEqual(ids(await plan(['bands'], ['stronger'], 'new')),
    ['starter-band-squat', 'starter-band-press', 'starter-band-row', 'starter-band-hinge', 'starter-dead-bug']);
  assert.deepEqual(ids(await plan(['machines'], ['stronger'], 'new')),
    ['starter-leg-press', 'starter-chest-press', 'starter-machine-row', 'starter-leg-curl', 'starter-dead-bug']);
  assert.deepEqual(ids(await plan(['barbell'], ['stronger'], 'new')),
    ['starter-barbell-hinge', 'starter-push-up', 'starter-barbell-row', 'starter-squat', 'starter-dead-bug']);
  assert.deepEqual(ids(await plan(['dumbbells', 'machines', 'barbell'], ['stronger'], 'regular')),
    ['starter-leg-press', 'starter-chest-press', 'starter-machine-row', 'starter-barbell-hinge', 'starter-dead-bug']);
  // "Body weight only" ticked beside dumbbells still means the person has dumbbells.
  assert.deepEqual(await plan(['bodyweight', 'dumbbells'], ['stronger'], 'new'), await plan(['dumbbells'], ['stronger'], 'new'));

  assert.deepEqual(sets(await plan(['dumbbells'], ['stronger'], 'new')), [2, 2, 2, 2, 2]);
  assert.deepEqual(sets(await plan(['dumbbells'], ['stronger'], 'regular')), [3, 3, 3, 2, 2]);
  const gentle = await plan(['dumbbells'], ['independent'], 'new');
  assert.ok(ids(gentle).includes('starter-march') && sets(gentle).every(count => count === 1));
  for (const value of [await plan(['dumbbells'], ['independent'], 'regular'), await plan(['dumbbells'], ['independent', 'build-muscle'], 'new')])
    assert.ok(!ids(value).includes('starter-march') && sets(value).every(count => count > 1));
});
