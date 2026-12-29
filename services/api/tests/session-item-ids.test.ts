import { withSignupCode } from './signup-fixture.js';
import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { catalogSeed } from '../src/catalog.js';
import { Domain } from '../src/domain.js';
import { DomainError } from '../src/errors.js';
import { hash } from '../src/storage.js';
import { assertActive } from '../src/lifecycle/guards.js';
import { buildAccountExport } from '../src/lifecycle/export.js';
import { sourcePrescriptionMigration } from '../src/source-prescription-migration.js';
import { sourceProgressComparisonMigration, sourceFeedbackMigration } from '../src/integration/account-modules/migrations.js';
import type { SourcePrescriptionPlanFields } from '../src/schemas.js';
import { createServer, type FormServer } from '../src/server.js';
import { fixture as accountFixture } from './integration/account-modules/fixture.js';

// Synthetic plans over the five public seed movements; the source plan uses invented identities only.
const code = (expected: string) => (error: unknown) => error instanceof DomainError && error.code === expected;
const planBody = {
  name: 'Synthetic short option', minutes: 35,
  items: [
    { id: 'squat-first', exerciseId: 'goblet-squat', setTarget: 3, repMin: 8, repMax: 10, targetKg: 12 },
    { id: 'press-second', exerciseId: 'floor-press', setTarget: 3, repMin: 8, repMax: 10, targetKg: 10 },
    { id: 'row-third', exerciseId: 'supported-row', setTarget: 2, repMin: 8, repMax: 12, targetKg: 8 },
    { id: 'calf-fourth', exerciseId: 'calf-raise', setTarget: 2, repMin: 10, repMax: 15, targetKg: 0 },
  ],
};
const load = { kind: 'unspecified', basis: 'unknown' } as const;
function sourcePlan(): SourcePrescriptionPlanFields {
  return { schema: 'form.source-prescription-plan/v1', name: 'Synthetic source plan',
    origin: { kind: 'form-adaptation', id: 'synthetic-origin', revision: 'synthetic-v1' },
    duration: { kind: 'estimated-range', minMinutes: 15, maxMinutes: 25 },
    items: [0, 1].map(index => ({ id: `source-item-${index}`,
      native: { exercise_id: `native-${index}`, movement_pattern: 'source-defined pattern', role: 'source-defined role', sets: 2, rest_seconds: 60, rep_range: [8, 12] as [number, number] },
      registeredDomain: { exerciseId: `source-domain-${index}`, variantId: `synthetic:variant-${index}`,
        identity: { repository: 'synthetic/repository', revision: 'synthetic-v1', path: 'synthetic/catalog.json', sha256: 'a'.repeat(64), nativeId: `native-${index}` },
        registration: { id: 'synthetic-registry', revision: 'synthetic-v1', digest: 'b'.repeat(64), bytes: 123 }, recordDigest: 'c'.repeat(64) }, load })) };
}
function fixture(t: TestContext) {
  const f = accountFixture(); t.after(f.close);
  f.db.transaction(() => {
    for (const migration of [sourceProgressComparisonMigration, sourceFeedbackMigration, sourcePrescriptionMigration]) {
      f.db.exec(migration.sql);
      f.db.prepare('INSERT INTO form_migrations VALUES(?,?,?)').run(migration.version, hash(migration.sql), 'synthetic');
    }
    for (const exercise of catalogSeed) f.db.prepare('INSERT INTO exercises(id,data) VALUES(?,?)').run(exercise.id, JSON.stringify(exercise));
    for (const item of sourcePlan().items) f.db.prepare('INSERT INTO exercises(id,data) VALUES(?,?)').run(item.registeredDomain.exerciseId,
      JSON.stringify({ id: item.registeredDomain.exerciseId, name: 'Synthetic registered identity', cues: [], requiredConstraints: [] }));
  }).immediate();
  return { ...f, domain: new Domain(f.db, { sourcePrescription: 'selected-migration-19' }) };
}
const count = (f: ReturnType<typeof fixture>, table: string) => (f.db.prepare(`SELECT count(*) AS n FROM ${table}`).get() as { n: number }).n;

test('omitted itemIds snapshots the whole plan exactly as before', t => {
  const f = fixture(t), account = f.one.accountId, plan = f.domain.createPlan(account, planBody);
  const session = f.domain.startSession(account, plan.id, 1);
  assert.deepEqual(session.planSnapshot, plan);
  const row = f.db.prepare('SELECT snapshot FROM workout_sessions WHERE id=?').get(session.id) as { snapshot: string };
  assert.equal(row.snapshot, JSON.stringify(plan), 'stored snapshot bytes are unchanged');
  assert.deepEqual(session.occurrences.map(o => [o.itemId, o.position]), planBody.items.map((item, index) => [item.id, index]));
});

test('a subset and a reordering are snapshotted exactly, keeping the plan minutes and revision', t => {
  const f = fixture(t), account = f.one.accountId, plan = f.domain.createPlan(account, planBody);
  const subset = f.domain.startSession(account, plan.id, 1, ['row-third', 'squat-first']);
  assert.deepEqual(subset.planSnapshot, { ...plan, items: [planBody.items[2], planBody.items[0]] });
  assert.equal(subset.planSnapshot.minutes, 35); assert.equal(subset.planRevision, plan.revision);
  assert.deepEqual(subset.occurrences.map(o => [o.itemId, o.exerciseId, o.position]), [['row-third', 'supported-row', 0], ['squat-first', 'goblet-squat', 1]]);
  assert.deepEqual(subset.occurrences.map(o => o.target), [planBody.items[2], planBody.items[0]]);
  const all = f.domain.startSession(account, plan.id, 1, ['calf-fourth', 'row-third', 'press-second', 'squat-first']);
  assert.deepEqual(all.planSnapshot.items.map(item => item.id), ['calf-fourth', 'row-third', 'press-second', 'squat-first']);
  assert.deepEqual(f.domain.session(account, subset.id), subset, 'the stored session reads back identically');
  assert.deepEqual(f.domain.plan(account, plan.id), plan, 'the plan itself is unchanged');
});

test('unknown, duplicate or empty itemIds are refused before any session write', t => {
  const f = fixture(t), account = f.one.accountId, plan = f.domain.createPlan(account, planBody);
  const other = f.domain.createPlan(f.two.accountId, { ...planBody, items: [{ ...planBody.items[0]!, id: 'foreign-item' }] });
  for (const ids of [['unknown-item'], ['squat-first', 'squat-first'], [], ['foreign-item'], [...planBody.items.map(i => i.id), 'squat-first']])
    assert.throws(() => f.domain.startSession(account, plan.id, 1, ids), code('invalid_session_items'));
  assert.throws(() => f.domain.startSession(account, plan.id, 0, ['squat-first']), code('stale_revision'));
  assert.throws(() => f.domain.startSession(account, other.id, 1, ['foreign-item']), code('not_found'));
  assert.equal(count(f, 'workout_sessions'), 0); assert.equal(count(f, 'session_occurrences'), 0);
});

test('a source-prescription plan refuses itemIds and still starts whole', t => {
  const f = fixture(t), account = f.one.accountId, plan = f.domain.createSourcePlan(account, sourcePlan());
  assert.throws(() => f.domain.startSession(account, plan.id, 1, ['source-item-0']), code('unsupported_for_source_plan'));
  assert.equal(count(f, 'workout_sessions'), 0);
  assert.equal(f.domain.startSession(account, plan.id, 1).occurrences.length, 2);
});

test('history, statistics and the account export read the shorter session', t => {
  const f = fixture(t), account = f.one.accountId, plan = f.domain.createPlan(account, planBody);
  const session = f.domain.startSession(account, plan.id, 1, ['press-second', 'squat-first']);
  const press = session.occurrences[0]!;
  const added = f.domain.createSet(account, session.id, { occurrenceId: press.id, setNumber: 1, reps: 8, weightKg: 10, status: 'confirmed', expectedRevision: session.revision });
  const completed = f.domain.completeSession(account, session.id, added.sessionRevision);
  assert.equal(completed.status, 'completed');
  const history = f.domain.history(account, 10);
  assert.deepEqual(history.items.map(item => item.planSnapshot.items.map(i => i.id)), [['press-second', 'squat-first']]);
  const stats = f.domain.stats(account);
  assert.equal(stats.completedSessions, 1); assert.equal(stats.confirmedSets, 1); assert.equal(stats.volumeKg, 80);
  assert.deepEqual(stats.byExercise.map(row => row.exerciseId), ['floor-press']);
  const exported = JSON.parse(buildAccountExport(f.db, f.one, actor => assertActive(f.db, actor)).json) as
    { records: { category: string; value: Record<string, any> }[] };
  const sessions = exported.records.filter(record => record.category === 'workoutSessions');
  assert.equal(sessions.length, 1);
  assert.deepEqual(sessions[0]!.value.snapshot.items.map((item: { id: string }) => item.id), ['press-second', 'squat-first']);
  assert.deepEqual(exported.records.filter(record => record.category === 'sessionOccurrences').map(record => [record.value.itemId, record.value.position]),
    [['press-second', 0], ['squat-first', 1]]);
});

test('HTTP create: strict itemIds bounds, same key and payload replays, changed itemIds conflicts', async () => {
  const parent = resolve('.scratch'); mkdirSync(parent, { recursive: true });
  const root = mkdtempSync(join(parent, 'session-item-ids-')); chmodSync(root, 0o700);
  let backend: FormServer | undefined;
  try {
    const base = 'http://127.0.0.1:47833', password = 'synthetic-session-items-password-123';
    backend = await createServer({ dbPath: join(root, 'app.sqlite'), baseURL: base, secret: 'synthetic-session-items-secret-over-32-chars',
      registration: { mode: 'allowlist', emails: ['short@synthetic.invalid'] } });
    const request = async (path: string, token?: string, method = 'GET', value?: unknown, key?: string) => {
      const headers: Record<string, string> = { origin: base };
      if (token) headers.authorization = `Bearer ${token}`;
      if (value !== undefined) headers['content-type'] = 'application/json';
      if (key) headers['idempotency-key'] = key;
      const response = await backend!.handleRequest(new Request(base + path, { method, headers, ...(value === undefined ? {} : { body: JSON.stringify(value) }) }), '127.0.0.1');
      const text = await response.text(); return { status: response.status, headers: response.headers, body: text ? JSON.parse(text) : null };
    };
    const signUp = await request('/api/auth/sign-up/email', undefined, 'POST', await withSignupCode(backend, { name: 'Short', email: 'short@synthetic.invalid', password }));
    assert.equal(signUp.status, 200); const token = signUp.headers.get('set-auth-token')!;
    const plan = await request('/v1/plans', token, 'POST', planBody, 'plan-one'); assert.equal(plan.status, 201);
    const create = (itemIds: unknown, key: string) => request('/v1/workout-sessions', token, 'POST',
      { planId: plan.body.id, expectedPlanRevision: plan.body.revision, ...(itemIds === undefined ? {} : { itemIds }) }, key);
    for (const itemIds of [[], ['squat-first', 'squat-first'], 'squat-first', ['bad id']]) {
      const refused = await create(itemIds, `refused-${JSON.stringify(itemIds)}`.replace(/[^A-Za-z0-9_-]/g, '_'));
      assert.equal(refused.status, 422); assert.equal(refused.body.error.code, 'invalid_request');
    }
    const unknown = await create(['missing-item'], 'unknown-item'); assert.equal(unknown.status, 422); assert.equal(unknown.body.error.code, 'invalid_session_items');
    const short = await create(['row-third', 'squat-first'], 'short-one'); assert.equal(short.status, 201);
    assert.deepEqual(short.body.planSnapshot.items.map((item: { id: string }) => item.id), ['row-third', 'squat-first']);
    const replay = await create(['row-third', 'squat-first'], 'short-one');
    assert.equal(replay.status, 201); assert.deepEqual(replay.body, short.body);
    const changed = await create(['squat-first'], 'short-one'); assert.equal(changed.status, 409); assert.equal(changed.body.error.code, 'idempotency_mismatch');
    const whole = await create(undefined, 'short-one'); assert.equal(whole.status, 409);
    const full = await create(undefined, 'whole-one'); assert.equal(full.status, 201);
    assert.equal(full.body.planSnapshot.items.length, 4);
    const guarded = await request('/v1/workout-sessions', token, 'POST', { planId: plan.body.id, expectedPlanRevision: plan.body.revision, itemIds: ['squat-first'], ifNoneActive: true }, 'guarded');
    assert.equal(guarded.status, 200); assert.equal(guarded.body.started, false); assert.ok(guarded.body.session.occurrences.length > 1, 'the workout in progress keeps its own movements');
    assert.equal((backend.db.prepare('SELECT count(*) AS n FROM workout_sessions').get() as { n: number }).n, 2);
  } finally { if (backend?.db.open) await backend.close(); rmSync(root, { recursive: true, force: true }); }
});
