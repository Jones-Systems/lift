import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';
import { Hono } from 'hono';
import { mountActivityRoutes } from '../src/activity/routes.js';
import { CUSTOM_EXERCISE_RECEIPT_FIELDS, CUSTOM_EXERCISE_REF_ID, mountCustomExerciseRoutes,
  projectCustomExerciseDocument, type CustomExercise } from '../src/custom-exercises/index.js';
import { Domain } from '../src/domain.js';
import { DomainError, errorBody } from '../src/errors.js';
import { createCanonicalAccountWriter } from '../src/integration/account-modules/canonical-writer.js';
import { buildAccountExport } from '../src/lifecycle/export.js';
import type { ExportNext } from '../src/lifecycle/types.js';
import { selectSourceSubscriptionStatusMigrations } from '../src/purchases/status-source-migrations.js';
import { runtimeMigrations } from '../src/runtime-modules/migrations.js';
import { migrations } from '../src/storage.js';
import { createTrainingStatsRoutes } from '../src/training-stats/routes.js';
import type { TrendsResponse } from '../src/training-stats/schemas.js';
import { fixture } from './activity/integration/fixture.js';

const builtInIds = [
  'calf-raise', 'dumbbell-hinge', 'floor-press', 'goblet-squat', 'supported-row',
  'starter-band-hinge', 'starter-band-press', 'starter-band-row', 'starter-band-squat', 'starter-barbell-hinge',
  'starter-barbell-row', 'starter-bird-dog', 'starter-chest-press', 'starter-glute-bridge', 'starter-leg-curl',
  'starter-leg-press', 'starter-machine-row', 'starter-march', 'starter-push-up', 'starter-squat',
  'starter-db-shoulder-press', 'starter-db-split-squat', 'starter-db-wide-row', 'starter-pulldown', 'starter-shoulder-press',
  'starter-leg-extension', 'starter-band-overhead', 'starter-band-pulldown', 'starter-split-squat', 'starter-prone-pull',
  'starter-dead-bug', 'starter-barbell-deadlift', 'starter-single-leg-bridge', 'starter-pike-push-up', 'starter-db-side-raise',
  'starter-db-curl', 'starter-db-triceps', 'starter-band-curl',
].sort();

const base = '/v1/me/custom-exercises';
const fields = { name: 'Synthetic press', loadLabel: 'Per side', description: 'Demo', movementPattern: 'press',
  muscleGroups: ['chest'], equipment: ['bands'], defaultSets: 2, defaultRepMin: 5, defaultRepMax: 10,
  cues: ['Stay steady'], safetyNotes: 'Personal note' };
const item = (exerciseId: string, id = 'one') => ({ id, exerciseId, setTarget: 2, repMin: 5, repMax: 10, targetKg: 0 });
const plan = (...items: ReturnType<typeof item>[]) => ({ name: 'Test plan', minutes: 25, items });

function setup(t: TestContext) {
  const f = fixture();
  t.after(() => f.db.close());
  const domain = new Domain(f.db), writer = createCanonicalAccountWriter(f.db);
  function client(who: 'A' | 'B') {
    const app = new Hono(), context = () => f.contexts[who], account = context().accountId;
    app.onError((err, c) => {
      if (err instanceof DomainError) return c.json(errorBody(err), err.status);
      throw err;
    });
    mountCustomExerciseRoutes(app, { domain, writer, context });
    mountActivityRoutes(app, { service: f.integration.service, context });
    app.route('/v1/stats', createTrainingStatsRoutes({ db: f.db, context }));
    app.get('/v1/stats', c => c.json(domain.stats(account)));
    app.get('/v1/exercises', c => c.json({ items: domain.exercises(account) }));
    app.get('/v1/exercises/:exerciseId', c => c.json(domain.exercise(account, c.req.param('exerciseId'))));
    async function request<T = unknown>(path: string, status = 200, method = 'GET', data?: unknown, key?: string, contentType = 'application/json'): Promise<T> {
      const response = await app.request(path, { method,
        headers: { 'content-type': contentType, ...(key ? { 'idempotency-key': key } : {}) },
        ...(data !== undefined ? { body: JSON.stringify(data) } : {}) });
      const body = await response.json() as T;
      assert.equal(response.status, status, JSON.stringify({ method, path, body }));
      return body;
    }
    return { account, request,
      create: (key: string, changes = {}) => request<CustomExercise>(base, 201, 'POST', { ...fields, ...changes }, key),
      edit: (id: string, input: object, key = 'edit') => request<CustomExercise>(`${base}/${id}`, 200, 'PATCH', input, key),
      retire: (id: string, expectedRevision: number) => request<CustomExercise>(`${base}/${id}/retire`, 200, 'POST', { expectedRevision }, 'retire'),
      trends: (id: string) => request<TrendsResponse>('/v1/stats/trends?zone=UTC&exercise=' + id) };
  }
  return { ...f, domain, a: client('A'), b: client('B') };
}

test('custom definitions validate, compare revisions, replay each command and retire permanently', async t => {
  const { a, b, domain, db, suppress } = setup(t);
  await a.request(base, 400, 'POST', fields);
  for (const bad of [{ name: '  ' }, { loadLabel: '' }, { defaultSets: 21 }, { defaultRepMax: 4 }, { accountId: b.account }, { retired: true }])
    await a.request(base, 422, 'POST', { ...fields, ...bad }, 'invalid');
  const first = await a.create('create'), path = base + '/' + first.id;
  assert.match(first.id, /^cx_[a-f0-9]{32}$/);
  assert.deepEqual(first, { ...fields, id: first.id, createdAt: first.createdAt, updatedAt: first.createdAt, retired: false, revision: 1 });
  assert.deepEqual(await a.request(path), first);
  assert.deepEqual(await a.create('create'), first);
  await a.request(base, 409, 'POST', { ...fields, name: 'Other' }, 'create');
  await a.request(path, 400, 'PATCH', { expectedRevision: 1, name: 'Other' });
  for (const bad of [{ name: 'Other' }, { expectedRevision: 1 }, { expectedRevision: 1, id: first.id },
    { expectedRevision: 1, defaultRepMin: 11 }, { expectedRevision: 1, retired: true }])
    await a.request(path, 422, 'PATCH', bad, 'invalid');
  const patch = { expectedRevision: 1, name: 'Updated', defaultRepMin: 7 };
  const edited = await a.edit(first.id, patch);
  assert.deepEqual(edited, { ...first, name: 'Updated', defaultRepMin: 7, updatedAt: edited.updatedAt, revision: 2 });
  await a.request(path, 409, 'PATCH', patch, 'stale');
  await a.request(path + '/retire', 409, 'POST', { expectedRevision: 1 }, 'stale');
  await a.request(path + '/retire', 422, 'POST', {}, 'retire');
  await a.request(path + '/retire', 400, 'POST', { expectedRevision: 2 });
  const retired = await a.retire(first.id, 2);
  assert.deepEqual(retired, { ...edited, revision: 3, retired: true, updatedAt: retired.updatedAt });
  assert.deepEqual(await a.retire(first.id, 2), retired);
  assert.deepEqual(await a.edit(first.id, patch), edited);
  await a.request(path, 409, 'PATCH', { expectedRevision: 3, name: 'Too late' }, 'late');
  await a.request(path + '/retire', 409, 'POST', { expectedRevision: 3 }, 'again');
  assert.deepEqual(await a.request(base), { items: [retired] });
  assert.deepEqual(await b.request(base), { items: [] });
  for (const [method, suffix] of [['GET', ''], ['PATCH', ''], ['POST', '/retire']] as const)
    await b.request(path + suffix, 404, method, method === 'GET' ? undefined : method === 'PATCH' ? patch : { expectedRevision: 2 }, 'other');
  const kind = 'custom-exercise:' + first.id;
  assert.throws(() => domain.patchDocument(a.account, kind, { expectedRevision: 3, retired: false }), { code: 'custom_exercise_command_required' });
  const rows = db.prepare('SELECT data FROM document_revisions WHERE account_id=? AND kind=? ORDER BY revision').pluck().all(a.account, kind);
  assert.deepEqual(rows.map(raw => projectCustomExerciseDocument(kind, raw)), [first, edited, retired].map(({ revision, ...data }) => data));
  assert.deepEqual(Object.keys(first).sort(), [...CUSTOM_EXERCISE_RECEIPT_FIELDS].sort());
  assert.equal(projectCustomExerciseDocument('profile', {}), null);
  assert.throws(() => projectCustomExerciseDocument(kind, { ...JSON.parse(String(rows[0])), unknown: 'not exported' }),
    { code: 'account_export_invalid_data' });
  suppress(a.account);
  await a.request(base, 403);
  await a.request(base, 403, 'POST', fields, 'create');
});

test('small export parts return every custom document and revision once, advancing past omitted kinds', async t => {
  const { a, db, lifecycle, contexts } = setup(t);
  const hidden = [a.account, 'another-module', 1, '{"note":"do-not-export"}'];
  db.prepare('INSERT INTO documents VALUES (?,?,?,?)').run(...hidden);
  db.prepare('INSERT INTO document_revisions VALUES (?,?,?,?,?)').run(...hidden, 'synthetic');
  const current: CustomExercise[] = [], revisions: CustomExercise[] = [];
  for (let i = 0; i < 8; i++) {
    const created = await a.create('create-' + i);
    const edited = await a.edit(created.id, { expectedRevision: 1, name: 'Edit ' + i }, 'edit-' + i);
    const latest = await a.edit(created.id, { expectedRevision: 2, name: 'Final ' + i }, 'final-' + i);
    current.push(latest);
    revisions.push(created, edited, latest);
  }
  const page = (next?: ExportNext) => {
    const result = buildAccountExport(db, contexts.A, lifecycle.assertActive, [], 10 * 1024, next, 1024);
    assert.ok(!result.json.includes('do-not-export'));
    return (JSON.parse(result.json) as { records: { category: string; value: Record<string, unknown> }[] }).records;
  };
  const first = page();
  for (const [category, expected] of [['documents', current], ['documentRevisions', revisions]] as const) {
    let records = first.filter(record => record.category === category);
    assert.ok(records.at(-1)?.value.next);
    const actual = [];
    let consumed = 0;
    for (;;) {
      const manifest = records.at(-1)!.value;
      assert.equal(manifest.kind, 'manifest');
      assert.equal(manifest.exported, records.length - 1);
      for (const { value } of records.slice(0, -1)) actual.push({ kind: value.kind, revision: value.revision, data: value.data });
      consumed += records.length - 1 + Number(manifest.unqualified);
      const next = manifest.next as ExportNext | undefined;
      if (!next) break;
      assert.equal(next.category, category);
      assert.equal(next.after, consumed);
      assert.equal(manifest.remaining, expected.length + 1 - consumed);
      records = page(next);
      assert.ok(records.every(record => record.category === category));
      assert.ok(records.length > 1);
      if (next.after > 0 && records.at(-1)?.value.next) {
        const resume = (partBytes?: number) =>
          buildAccountExport(db, contexts.A, lifecycle.assertActive, [], undefined, next, partBytes);
        const rest = JSON.parse(resume().json) as { records: typeof records };
        assert.deepEqual(rest.records[0], records[0]);
        assert.equal(rest.records.at(-1)?.value.next, undefined);
        assert.equal(rest.records.length - 1 + actual.length, expected.length);
        assert.throws(() => resume(1), { code: 'account_export_packaging_required' });
      }
    }
    assert.equal(consumed, expected.length + 1);
    assert.equal(actual.length, expected.length);
    assert.deepEqual(new Set(actual), new Set(expected.map(({ revision, ...data }) =>
      ({ kind: 'custom-exercise:' + data.id, revision, data }))));
  }
});

test('100 definitions per account, including retired ones, with replay still available at capacity', async t => {
  const { a, b } = setup(t);
  const first = await a.create('first');
  await a.retire(first.id, 1);
  for (let i = 1; i < 100; i++) await a.create('create-' + i);
  await a.request(base, 409, 'POST', fields, 'too-many');
  assert.deepEqual(await a.create('first'), first);
  assert.equal((await a.request<{ items: CustomExercise[] }>(base)).items.length, 100);
  assert.notEqual((await b.create('first')).id, first.id);
});

test('an unexpected active row at the reserved ID cannot appear in either catalog or accept a custom item', async t => {
  const { a, domain, db } = setup(t);
  const exercise = await a.create('one');
  db.prepare("INSERT INTO exercises(id, data, retired) VALUES (?, '{}', 0)").run(CUSTOM_EXERCISE_REF_ID);
  assert.deepEqual(domain.exercises().map(x => x.id), builtInIds);
  const activity = await a.request<{ items: { ref: { id: string } }[] }>('/v1/activity/catalog');
  assert.deepEqual(activity.items.map(x => x.ref.id), builtInIds);
  assert.throws(() => domain.exercise(a.account, CUSTOM_EXERCISE_REF_ID), { status: 404 });
  assert.throws(() => domain.createPlan(a.account, plan(item(exercise.id))), { code: 'stored_training_data_invalid' });
  assert.deepEqual(domain.plans(a.account), []);
});

test('item identity survives removal, replacements use fresh item IDs and invalid assignments roll back', async t => {
  const { a, b, domain, db, legacy } = setup(t);
  const one = await a.create('one'), two = await a.create('two'), other = await b.create('one');
  assert.throws(() => domain.createPlan(a.account, plan(item(one.id), item(other.id, 'two'))), { status: 404 });
  assert.deepEqual(domain.plans(a.account), []);
  assert.equal(db.prepare('SELECT 1 FROM exercises WHERE id=?').get(CUSTOM_EXERCISE_REF_ID), undefined);
  const p = domain.createPlan(a.account, plan(item(one.id), item('goblet-squat', 'global')));
  assert.deepEqual(domain.plans(a.account), [p]);
  assert.deepEqual(domain.planRevision(a.account, p.id, 1).items, p.items);
  const update = (expectedRevision: number, ...items: ReturnType<typeof item>[]) =>
    domain.patchPlan(a.account, p.id, { expectedRevision, items });
  assert.throws(() => update(1, item(two.id)), { code: 'item_identity_conflict' });
  assert.throws(() => update(1, item('floor-press')), { code: 'item_identity_conflict' });
  assert.throws(() => update(1, item(other.id, 'new')), { status: 404 });
  assert.throws(() => db.transaction(() => legacy.readPlanRevision(a.account, p.id, 1))(), { code: 'activity_custom_exercise_unsupported' });
  await a.retire(one.id, 1);
  assert.throws(() => domain.createPlan(a.account, plan(item(one.id))), { code: 'exercise_retired' });
  assert.throws(() => domain.startSession(a.account, p.id, 1), { code: 'exercise_retired' });
  assert.deepEqual(domain.history(a.account, 20).items, []);
  const partial = domain.startSession(a.account, p.id, 1, ['global']);
  assert.deepEqual(domain.sessionCustomExercises(a.account, partial.id), []);
  update(1, item(one.id), item(two.id, 'replacement'));
  const replacement = update(2, item(two.id, 'replacement'));
  assert.deepEqual(replacement.items, [item(two.id, 'replacement')]);
  assert.throws(() => update(3, item(two.id)), { code: 'item_identity_conflict' });
  assert.throws(() => update(3, item(one.id)), { code: 'exercise_retired' });
  assert.deepEqual(domain.plan(a.account, p.id), replacement);
  assert.deepEqual(domain.planRevision(a.account, p.id, 1).items, p.items);
  const kind = `custom-item:${p.id}:one`;
  const raw = db.prepare('SELECT data FROM documents WHERE account_id=? AND kind=?').pluck().get(a.account, kind);
  assert.deepEqual(projectCustomExerciseDocument(kind, raw), { exerciseId: one.id, definitionRevision: 1, name: one.name, loadLabel: one.loadLabel });
  assert.deepEqual(db.pragma('foreign_key_check'), []);
});

test('weekly movement balance groups each custom exercise by its definition at session start', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-10-09T16:00:00Z') });
  const { a, domain } = setup(t);
  const press = await a.create('one');
  const p = domain.createPlan(a.account, plan(item(press.id)));
  function train() {
    const session = domain.startSession(a.account, p.id, 1);
    domain.createSet(a.account, session.id, { occurrenceId: session.occurrences[0]!.id, setNumber: 1,
      reps: 6, weightKg: 20, status: 'confirmed', expectedRevision: 1 });
    domain.completeSession(a.account, session.id, 2);
  }
  const counts = async () => (await a.trends(press.id)).groups.items
    .filter(row => row.confirmedSets).map(row => [row.group, row.confirmedSets]);
  train();
  await a.edit(press.id, { expectedRevision: 1, movementPattern: 'row' });
  const original = [['chest', 1], ['shoulders', 1], ['triceps', 1]];
  assert.deepEqual(await counts(), original);
  train();
  await a.retire(press.id, 2);
  assert.deepEqual(await counts(), [...original, ['back', 1], ['biceps', 1]]);
});

test('one retired anchor keeps two accounts and their custom workouts, frozen labels, volume, records and groups separate', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-10-09T16:00:00Z') });
  const { a, b, domain, db } = setup(t);
  const first = await a.create('one'), second = await a.create('two', { movementPattern: 'unmapped-pattern' }), other = await b.create('one');
  const p = domain.createPlan(a.account, plan(item(first.id), item(second.id, 'two')));
  const q = domain.createPlan(b.account, plan(item(other.id)));
  assert.throws(() => domain.createPlan(b.account, plan(item(first.id))), { status: 404 });
  assert.throws(() => domain.exercise(first.id), { status: 404 });
  assert.deepEqual(domain.exercise(a.account, first.id), {
    id: first.id, name: first.name, loadLabel: first.loadLabel, retired: false, requiredConstraints: [],
    cues: [{ id: 'cue-1', text: fields.cues[0], required: false }],
    provenance: { kind: 'user_custom', revision: 1, movementPattern: 'press', muscleGroups: ['chest'], equipment: ['bands'],
      description: 'Demo', safetyNotes: 'Personal note' },
  });
  assert.deepEqual(domain.cues(a.account, first.id).kept, ['cue-1']);
  assert.throws(() => domain.cues(b.account, first.id), { status: 404 });
  const edited = await a.edit(first.id, { expectedRevision: 1, name: 'At start', loadLabel: 'Combined' });
  const session = domain.startSession(a.account, p.id, 1), theirs = domain.startSession(b.account, q.id, 1);
  const frozenPath = base + '?sessionId=' + session.id;
  assert.deepEqual(await a.request(frozenPath), { items: [edited, second] });
  await b.request(frozenPath, 404);
  assert.deepEqual(session.occurrences.map(x => x.exerciseId), [first.id, second.id]);
  assert.deepEqual(session.planSnapshot.items, p.items);
  const renamed = await a.edit(first.id, { expectedRevision: 2, name: 'After start', loadLabel: 'New label' }, 'rename');
  await a.retire(first.id, renamed.revision);
  assert.deepEqual(domain.session(a.account, session.id), session);
  const log = (account: string, workout: typeof session, index: number, weightKg: number) =>
    domain.createSet(account, workout.id, { occurrenceId: workout.occurrences[index]!.id, setNumber: 1, reps: 6, weightKg,
      status: 'confirmed', expectedRevision: index + 1 });
  log(a.account, session, 0, 20);
  log(a.account, session, 1, 10);
  log(b.account, theirs, 0, 80);
  const done = domain.completeSession(a.account, session.id, 3);
  domain.completeSession(b.account, theirs.id, 2);
  assert.deepEqual(domain.history(a.account, 10).items, [done]);
  assert.deepEqual(done.planSnapshot, session.planSnapshot);
  assert.deepEqual(await a.request(frozenPath), { items: [edited, second] });
  assert.equal(domain.exercise(a.account, first.id).name, renamed.name);
  const stats = await a.request<ReturnType<Domain['stats']>>('/v1/stats');
  assert.equal(stats.volumeKg, 180);
  assert.deepEqual(new Map(stats.byExercise.map(x => [x.exerciseId, x.volumeKg])), new Map([[first.id, 120], [second.id, 60]]));
  assert.deepEqual(domain.stats(b.account).byExercise.map(x => [x.exerciseId, x.volumeKg]), [[other.id, 480]]);
  for (const [owner, id, weight] of [[a, first.id, 20], [a, second.id, 10], [b, other.id, 80]] as const) {
    const trends = await owner.trends(id), point = trends.exercise!.items[0]!;
    assert.equal(trends.exercise!.exerciseId, id);
    assert.deepEqual([point.volumeKg, point.heaviest?.weightKg, point.e1rm?.e1rmKg], [6 * weight, weight, 1.2 * weight]);
    assert.deepEqual(trends.records.items.filter(x => x.exerciseId === id).map(x => [x.kind, x.previousKg]),
      [['e1rm', null], ['weight', null]]);
    assert.deepEqual(trends.groups.unmapped, owner === a ? [{ exerciseId: second.id, confirmedSets: 1 }] : []);
    assert.equal(trends.groups.items.find(x => x.group === 'chest')!.confirmedSets, 1);
    assert.deepEqual(new Set(trends.exercises.map(x => x.exerciseId)), new Set(owner === a ? [first.id, second.id] : [other.id]));
    assert.ok(!JSON.stringify(trends).includes(CUSTOM_EXERCISE_REF_ID));
  }
  await b.request('/v1/stats/trends?zone=UTC&exercise=' + first.id, 404);
  await b.request('/v1/exercises/' + first.id, 404);
  const catalog = await b.request<{ items: { id: string }[] }>('/v1/exercises');
  assert.deepEqual(catalog.items.filter(x => x.id.startsWith('cx_')).map(x => x.id), [other.id]);
  assert.deepEqual(domain.exercises().map(x => x.id), builtInIds);
  for (const path of [base + '/', '/v1/exercises/', '/v1/stats/trends?zone=UTC&exercise=']) await a.request(path + CUSTOM_EXERCISE_REF_ID, 404);
  assert.throws(() => domain.createPlan(a.account, plan(item(CUSTOM_EXERCISE_REF_ID))), { status: 404 });
  const activity = await a.request<{ items: { ref: { id: string } }[] }>('/v1/activity/catalog');
  assert.deepEqual(activity.items.map(x => x.ref.id), domain.exercises().map(x => x.id));
  assert.deepEqual(db.prepare('SELECT * FROM exercises WHERE retired=1').all(),
    [{ id: CUSTOM_EXERCISE_REF_ID, data: '{"id":"__form_custom_ref__","customRef":true}', retired: 1 }]);
  assert.deepEqual(db.prepare('SELECT DISTINCT exercise_id FROM plan_item_ids').pluck().all(), [CUSTOM_EXERCISE_REF_ID]);
  const physical = db.prepare("SELECT exercise_id,json_extract(target,'$.exerciseId') AS logical FROM session_occurrences WHERE account_id=? ORDER BY position");
  assert.deepEqual(physical.all(a.account), [first, second].map(x => ({ exercise_id: CUSTOM_EXERCISE_REF_ID, logical: x.id })));
  const kind = 'custom-session:' + session.id;
  assert.deepEqual(projectCustomExerciseDocument(kind, db.prepare('SELECT data FROM documents WHERE account_id=? AND kind=?').pluck().get(a.account, kind)),
    { exercises: [edited, second].map(x => ({ exerciseId: x.id, definitionRevision: x.revision, name: x.name, loadLabel: x.loadLabel })) });
  assert.deepEqual(db.pragma('foreign_key_check'), []);
  assert.deepEqual([migrations, runtimeMigrations, selectSourceSubscriptionStatusMigrations()].map(x => x.at(-1)?.version), [7, 16, 27]);
});

test('regression: custom-exercise routes accept case-insensitive application/json media type', async t => {
  const { a } = setup(t);
  const created = await a.request<CustomExercise>(base, 201, 'POST', fields, 'mixed-case-ct', 'Application/JSON; charset=utf-8');
  assert.equal(created.name, fields.name);
});
