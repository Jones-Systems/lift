import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { buildAccountExport } from '../src/lifecycle/export.js';
import { createServer } from '../src/server.js';

const today = () => new Date().toISOString().slice(0, 10);
async function fixture(t: TestContext) {
  const parent = resolve('.scratch'); mkdirSync(parent, { recursive: true });
  const root = mkdtempSync(join(parent, 'discard-')); chmodSync(root, 0o700);
  const base = 'http://127.0.0.1:47835';
  const backend = await createServer({ dbPath: join(root, 'app.sqlite'), baseURL: base, secret: 'synthetic-discard-secret-over-32-characters',
    registration: { mode: 'allowlist', emails: ['one@synthetic.invalid', 'two@synthetic.invalid'] } });
  t.after(async () => { if (backend.db.open) await backend.close(); rmSync(root, { recursive: true, force: true }); });
  const { db } = backend;
  const person = async (name: string) => {
    let token = '', keys = 0;
    const call = async (path: string, value?: unknown, key = `key-${++keys}`, method = value === undefined ? 'GET' : 'POST') => {
      const response = await backend.handleRequest(new Request(base + path, { method,
        headers: { origin: base, 'idempotency-key': key, ...(token ? { authorization: `Bearer ${token}` } : {}), ...(value === undefined ? {} : { 'content-type': 'application/json' }) },
        ...(value === undefined ? {} : { body: JSON.stringify(value) }) }), '127.0.0.1');
      const text = await response.text(); return { status: response.status, headers: response.headers, body: text ? JSON.parse(text) : null };
    };
    token = (await call('/api/auth/sign-up/email', { name, email: `${name}@synthetic.invalid`, password: 'synthetic-discard-password-123' })).headers.get('set-auth-token')!;
    const plan = (await call('/v1/plans', { name: 'Training', minutes: 30, items: [{ id: 'squat', exerciseId: 'goblet-squat', setTarget: 3, repMin: 8, repMax: 10, targetKg: 12 }] })).body;
    const start = async (key?: string, of = plan) => call('/v1/workout-sessions', { planId: of.id, expectedPlanRevision: of.revision, ifNoneActive: true }, key);
    const discard = (session: { id: string }, key?: string) => call(`/v1/workout-sessions/${session.id}/discard`, {}, key);
    const log = (session: any, id: string = crypto.randomUUID(), status = 'confirmed') =>
      call(`/v1/workout-sessions/${session.id}/sets`, { next: true, id, occurrenceId: session.occurrences[0].id, reps: 8, weightKg: 12, status });
    return { call, plan, start, discard, log };
  };
  const rows = () => Object.fromEntries(['workout_sessions', 'session_occurrences', 'performed_sets', 'set_revisions']
    .map(table => [table, (db.prepare(`SELECT count(*) AS n FROM ${table}`).get() as { n: number }).n]));
  return { db, person, rows };
}
const nothing = { workout_sessions: 0, session_occurrences: 0, performed_sets: 0, set_revisions: 0 };

test('discarding an empty workout leaves no workout, history, count or streak, and its planned session is open again', async t => {
  const f = await fixture(t), one = await f.person('one');
  const saved = await one.call('/v1/schedule/template', { expectedRevision: 0, zone: 'UTC',
    template: [1, 2, 3, 4, 5, 6, 7].map(weekday => ({ weekday, planId: one.plan.id })) }, undefined, 'PUT');
  assert.equal(saved.status, 200);
  const views = async () => Object.fromEntries(await Promise.all([`/v1/schedule?from=${today()}&to=${today()}`, '/v1/history', '/v1/stats', '/v1/workout-sessions/active']
    .map(async path => { const reply = await one.call(path); assert.equal(reply.status, 200, path); return [path, reply.body]; })));
  const before = await views(), { session } = (await one.start()).body;
  const reply = await one.discard(session);
  assert.deepEqual([reply.status, reply.body], [200, { sessionId: session.id, discarded: true }]);
  assert.deepEqual(await views(), before);
  assert.deepEqual(f.rows(), nothing);
  assert.equal((await one.call(`/v1/workout-sessions/${session.id}`)).status, 404);
  const again = await one.start();
  assert.equal(again.body.started, true); assert.notEqual(again.body.session.id, session.id);
});

test('a repeated discard, under its own or another key, answers the same and never touches the next workout', async t => {
  const f = await fixture(t), one = await f.person('one'), { session } = (await one.start('start')).body;
  const first = await one.discard(session, 'discard'), next = (await one.start('next')).body.session;
  for (const key of ['discard', 'other-device']) {
    const again = await one.discard(session, key); assert.deepEqual([again.status, again.body], [first.status, first.body]);
  }
  // The first start, delivered late, gets its old answer and creates nothing.
  assert.equal((await one.start('start')).body.session.id, session.id);
  assert.deepEqual((await one.call('/v1/workout-sessions/active')).body.session, next);
  assert.equal(f.rows().workout_sessions, 1);
});

test('a discard and a set from another device at the same moment: one wins whole, whichever is first', async t => {
  const f = await fixture(t), one = await f.person('one');
  for (const setFirst of [true, false]) {
    const { session } = (await one.start()).body, id = crypto.randomUUID();
    const set = () => one.log(session, id), discard = () => one.discard(session);
    const [saved, dropped] = setFirst ? await Promise.all([set(), discard()]) : (await Promise.all([discard(), set()])).reverse();
    const kept = await one.call(`/v1/workout-sessions/${session.id}`);
    if (saved!.status === 201) {
      assert.deepEqual([dropped!.status, dropped!.body.error.code], [409, 'session_has_sets']);
      assert.deepEqual(kept.body.sets.map((row: { id: string }) => row.id), [id]);
      assert.equal((await one.call(`/v1/workout-sessions/${session.id}/complete`, { expectedRevision: kept.body.revision })).status, 200);
    } else assert.deepEqual([saved!.status, dropped!.status, kept.status], [404, 200, 404]);
  }
  // Both orders again, without depending on how the requests above were interleaved.
  const a = (await one.start()).body.session;
  assert.equal((await one.discard(a)).status, 200); assert.equal((await one.log(a)).status, 404);
  const b = (await one.start()).body.session;
  assert.equal((await one.log(b)).status, 201); assert.equal((await one.discard(b)).body.error.code, 'session_has_sets');
  assert.deepEqual(f.db.pragma('foreign_key_check'), []);
});

test('draft and removed sets, finished workouts and other people are all refused', async t => {
  const f = await fixture(t), one = await f.person('one'), two = await f.person('two');
  const { session } = (await one.start()).body;
  assert.equal((await two.discard(session)).status, 404);
  const { set } = (await one.log(session, undefined, 'draft')).body;
  assert.equal((await one.discard(session, 'same')).body.error.code, 'session_has_sets');
  assert.equal((await one.call(`/v1/workout-sessions/${session.id}/sets/${set.id}/void`, { expectedRevision: 1 })).status, 200);
  assert.equal((await one.discard(session, 'same')).body.error.code, 'session_has_sets');
  assert.equal((await one.call(`/v1/workout-sessions/${session.id}/complete`, { expectedRevision: 3 })).status, 200);
  assert.equal((await one.discard(session)).body.error.code, 'session_completed');
  assert.equal(f.rows().workout_sessions, 1);
});

test('a discarded workout with an exercise the member made leaves nothing of itself in the account export', async t => {
  const f = await fixture(t), one = await f.person('one');
  const own = await one.call('/v1/me/custom-exercises', { name: 'Porch step' }); assert.equal(own.status, 201);
  const plan = (await one.call('/v1/plans', { name: 'Own', minutes: 20, items: [{ id: 'step', exerciseId: own.body.id, setTarget: 2, repMin: 8, repMax: 10, targetKg: 0 }] })).body;
  const owner = f.db.prepare('SELECT id AS accountId,auth_user_id AS authUserId FROM form_accounts').get() as { accountId: string; authUserId: string };
  const exported = () => JSON.parse(buildAccountExport(f.db, { ...owner, sessionId: 'synthetic', epoch: 0 }, () => {}).json).records as { category: string; value: any }[];
  const kept = (rows: ReturnType<typeof exported>) => rows.filter(row => row.category !== 'operationHistory');
  const before = kept(exported()), { session } = (await one.start(undefined, plan)).body;
  assert.notDeepEqual(kept(exported()), before);
  assert.equal((await one.discard(session)).status, 200);
  assert.deepEqual(kept(exported()), before);
  assert.deepEqual(exported().find(row => row.value.operation === `session.discard:${session.id}`)?.value.result, { sessionId: session.id, discarded: true });
});
