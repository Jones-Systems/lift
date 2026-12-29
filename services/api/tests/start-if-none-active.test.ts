import { withSignupCode } from './signup-fixture.js';
import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { buildAccountExport } from '../src/lifecycle/export.js';
import { createServer } from '../src/server.js';

const items = [{ id: 'squat', exerciseId: 'goblet-squat', setTarget: 3, repMin: 8, repMax: 10, targetKg: 12 }];
async function fixture(t: TestContext) {
  const parent = resolve('.scratch'); mkdirSync(parent, { recursive: true });
  const root = mkdtempSync(join(parent, 'one-active-')); chmodSync(root, 0o700);
  const base = 'http://127.0.0.1:47834';
  const backend = await createServer({ dbPath: join(root, 'app.sqlite'), baseURL: base, secret: 'synthetic-one-active-secret-over-32-characters',
    registration: { mode: 'allowlist', emails: ['one@synthetic.invalid', 'two@synthetic.invalid'] } });
  t.after(async () => { if (backend.db.open) await backend.close(); rmSync(root, { recursive: true, force: true }); });
  const request = async (path: string, token?: string, value?: unknown, key?: string) => {
    const response = await backend.handleRequest(new Request(base + path, { method: value === undefined ? 'GET' : 'POST',
      headers: { origin: base, ...(token ? { authorization: `Bearer ${token}` } : {}), ...(value === undefined ? {} : { 'content-type': 'application/json' }), ...(key ? { 'idempotency-key': key } : {}) },
      ...(value === undefined ? {} : { body: JSON.stringify(value) }) }), '127.0.0.1');
    const text = await response.text(); return { status: response.status, headers: response.headers, body: text ? JSON.parse(text) : null };
  };
  const person = async (name: string) => {
    const token = (await request('/api/auth/sign-up/email', undefined, await withSignupCode(backend, { name, email: `${name}@synthetic.invalid`, password: 'synthetic-one-active-password-123' }))).headers.get('set-auth-token')!;
    const plan = async (label: string) => (await request('/v1/plans', token, { name: label, minutes: 30, items }, `plan-${label}`)).body as { id: string; revision: number };
    const start = (of: { id: string; revision: number }, key: string, more: object = { ifNoneActive: true }) =>
      request('/v1/workout-sessions', token, { planId: of.id, expectedPlanRevision: of.revision, ...more }, key);
    const finish = (session: { id: string; revision: number }, key: string) => request(`/v1/workout-sessions/${session.id}/complete`, token, { expectedRevision: session.revision }, key);
    return { plan, start, finish, active: () => request('/v1/workout-sessions/active', token) };
  };
  const count = () => (backend.db.prepare('SELECT count(*) AS n FROM workout_sessions').get() as { n: number }).n;
  return { backend, person, count };
}

test('two phones that start at once share one workout, whichever plans they chose', async t => {
  const f = await fixture(t), one = await f.person('one'), first = await one.plan('first'), second = await one.plan('second');
  const replies = await Promise.all([one.start(first, 'phone-a'), one.start(second, 'phone-b')]);
  assert.deepEqual(replies.map(reply => [reply.status, reply.body.started]).sort(), [[200, false], [201, true]]);
  assert.equal(replies[0]!.body.session.id, replies[1]!.body.session.id);
  assert.equal(f.count(), 1);
  assert.deepEqual((await one.active()).body, { session: replies[0]!.body.session });
});

test('a first request that arrives after a second start gets that workout and creates nothing', async t => {
  const f = await fixture(t), one = await f.person('one'), plan = await one.plan('first');
  const second = await one.start(plan, 'after-reopening');
  const late = await one.start(plan, 'original');
  assert.deepEqual([late.status, late.body], [200, { started: false, session: second.body.session }]);
  assert.equal(f.count(), 1);
});

test('the same key always names the same workout, even after that workout is finished', async t => {
  const f = await fixture(t), one = await f.person('one'), plan = await one.plan('first');
  const started = await one.start(plan, 'key-a'), found = await one.start(plan, 'key-b');
  const { session } = started.body;
  assert.equal((await one.finish(session, 'finish')).status, 200);
  assert.deepEqual((await one.active()).body, { session: null });
  for (const [key, reply] of [['key-a', started], ['key-b', found]] as const) {
    const again = await one.start(plan, key); assert.deepEqual([again.status, again.body], [reply.status, reply.body]);
  }
  assert.equal(f.count(), 1);
  assert.equal((await one.start(plan, 'key-a', {})).body.error.code, 'idempotency_mismatch');
  assert.equal((await one.start(plan, 'key-c')).body.started, true);
  assert.equal(f.count(), 2);
});

test('without the field a start creates a workout and answers exactly as before', async t => {
  const f = await fixture(t), one = await f.person('one'), plan = await one.plan('first');
  const first = await one.start(plan, 'old-a', {}), second = await one.start(plan, 'old-b', {});
  assert.deepEqual([first.status, second.status], [201, 201]);
  assert.notEqual(first.body.id, second.body.id); assert.equal('started' in first.body, false);
  assert.equal(f.count(), 2);
  assert.equal((await one.start(plan, 'bad', { ifNoneActive: false })).body.error.code, 'invalid_request');
});

test('a workout in progress is found behind more than a page of newer finished ones, and only by its owner', async t => {
  const f = await fixture(t), one = await f.person('one'), two = await f.person('two'), plan = await one.plan('first');
  const open = (await one.start(plan, 'open')).body.session;
  for (let i = 0; i < 21; i++) await one.finish((await one.start(plan, `newer-${i}`, {})).body, `finish-${i}`);
  assert.deepEqual((await one.active()).body, { session: open });
  assert.deepEqual((await one.start(plan, 'again')).body, { started: false, session: open });
  assert.deepEqual((await two.active()).body, { session: null });
  assert.equal((await two.start(await two.plan('own'), 'own')).body.started, true);
});

test('the account export keeps the answer each of these starts was given', async t => {
  const f = await fixture(t), one = await f.person('one'), plan = await one.plan('first');
  const created = await one.start(plan, 'created'), found = await one.start(plan, 'found');
  const owner = f.backend.db.prepare('SELECT id AS accountId,auth_user_id AS authUserId FROM form_accounts').get() as { accountId: string; authUserId: string };
  const exported = JSON.parse(buildAccountExport(f.backend.db, { ...owner, sessionId: 'synthetic', epoch: 0 }, () => {}).json) as
    { records: { category: string; value: { operation?: string; result?: { started: boolean } } }[] };
  const answers = exported.records.filter(row => row.category === 'operationHistory' && row.value.operation === 'session.create').map(row => row.value.result!);
  assert.deepEqual(answers.sort((a, b) => Number(b.started) - Number(a.started)), [created.body, found.body]);
});
