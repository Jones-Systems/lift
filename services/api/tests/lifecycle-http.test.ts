import { withSignupCode } from './signup-fixture.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { chmodSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import Database from 'better-sqlite3';
import { createServer, type FormServer } from '../src/server.js';
import { activityMigration } from '../src/activity/migration.js';
import { communityMigration } from '../src/community/migration.js';
import { ExistingSuppressionLedger, suppressionLedgerSchema } from '../src/lifecycle/ledger.js';
import { lifecyclePolicy } from '../src/lifecycle/service.js';
import type { LifecycleAdapter, LifecycleBindings } from '../src/lifecycle/types.js';
import type { Sqlite } from '../src/storage.js';
import { createWearableLifecycleAdapter, wearablePersistenceSql } from '../src/wearables/persistence/index.js';

// Handler-level maintained-auth qualification. Real module storage is not exercised by these synthetic empty adapters.
const emptyAdapter = (category: string): LifecycleAdapter => ({ category,
  inventory: () => ({ category, status: 'complete', count: 0 }), export: () => ({ category, status: 'complete', count: 0 }),
  suppress: () => ({ status: 'complete' }), purge: () => ({ status: 'pending', reason: 'synthetic_no_purge' }), verifySuppressed: () => ({ status: 'complete' }) });
const healthExport = (db: Sqlite, lifecycle: LifecycleBindings) => createWearableLifecycleAdapter({ db, lifecycle, qualifyExport: () => true, externalLifecycle: emptyAdapter('external') } as never);
const password = 'synthetic-lifecycle-http-password-12345';
const secret = 'synthetic-lifecycle-http-auth-secret-over-32-chars';
async function fixture(run: (request: (path: string, token?: string, method?: string, value?: unknown, key?: string, extra?: Record<string,string>) => Promise<{ status: number; value: any; headers: Headers }>, backend: FormServer) => Promise<void>) {
  const parent = resolve('.scratch'); mkdirSync(parent, { recursive: true });
  const root = mkdtempSync(join(parent, 'lifecycle-http-')); chmodSync(root, 0o700);
  let backend: FormServer | undefined, ledger: ExistingSuppressionLedger | undefined;
  const cleanup = () => { if (backend?.db.open) backend.close(); ledger?.close(); ledger = undefined; rmSync(root, { recursive: true, force: true }); };
  const interrupted = () => { cleanup(); process.exit(130); }, terminated = () => { cleanup(); process.exit(143); };
  process.once('SIGINT', interrupted); process.once('SIGTERM', terminated);
  try {
    const authorityPath = join(root, 'authority.sqlite'), provision = new Database(authorityPath);
    try { provision.exec(suppressionLedgerSchema); provision.prepare('INSERT INTO suppression_authority VALUES(?,0)').run('synthetic-handler-authority'); }
    finally { provision.close(); }
    chmodSync(authorityPath, 0o600); ledger = new ExistingSuppressionLedger(authorityPath, 'synthetic-handler-authority', 0);
    const base = 'http://127.0.0.1:47831';
    backend = await createServer({ publicStagedLifecycleEnabled:true, requireFormPlus: true, dbPath: join(root, 'app.sqlite'), baseURL: base, secret,
      registration: { mode: 'allowlist', emails: ['one@synthetic.invalid', 'two@synthetic.invalid'] },
      moduleMigrations: { activity: activityMigration, community: communityMigration },
      lifecycle: { ledger, createAdapters: (db, lifecycle) => [emptyAdapter('activity'), emptyAdapter('community'), healthExport(db, lifecycle)] } });
    backend.db.exec(wearablePersistenceSql);
    const request = async (path: string, token?: string, method = 'GET', value?: unknown, key?: string, extra: Record<string,string> = {}) => {
      const headers: Record<string,string> = { origin: base, ...extra };
      if (token) headers.authorization = `Bearer ${token}`;
      if (value !== undefined) headers['content-type'] = 'application/json';
      if (key) headers['idempotency-key'] = key;
      const response = await backend!.handleRequest(new Request(base + path, { method, headers, ...(value === undefined ? {} : { body: JSON.stringify(value) }) }), '127.0.0.1');
      const text = await response.text(); return { status: response.status, value: text ? JSON.parse(text) : null, headers: response.headers };
    };
    await run(request, backend);
  } finally { process.off('SIGINT', interrupted); process.off('SIGTERM', terminated); cleanup(); }
}

// The app refuses any other field in these replies.
const exact = (reply: object, fields: string) => assert.deepEqual(Object.keys(reply).sort(), fields.split(' ').sort());
const deletionReply = (reply: { steps: object[] }) => {
  exact(reply, 'requestId phase initiated disabled localPurged complete requestedAt backupExpiryAt billingCancellation reauthentication steps');
  for (const step of reply.steps) exact(step, 'category status retain_until_ms');
};

test('staged lifecycle handlers use maintained password verification and separate export, initiation, disable and secret status', () => fixture(async (request, backend) => {
  const first = await request('/api/auth/sign-up/email', undefined, 'POST', await withSignupCode(backend, { name: 'One', email: 'one@synthetic.invalid', password }));
  const second = await request('/api/auth/sign-up/email', undefined, 'POST', await withSignupCode(backend, { name: 'Two', email: 'two@synthetic.invalid', password }));
  assert.equal(first.status, 200); assert.equal(second.status, 200);
  const token = first.headers.get('set-auth-token')!, otherToken = second.headers.get('set-auth-token')!;
  assert.ok(token); assert.ok(otherToken);
  const own = await request('/v1/me', token); await request('/v1/me', otherToken);
  assert.equal((await request('/v1/plans', token)).status, 402);
  assert.equal(own.value.preferences.mascot, 'scholarly'); assert.equal(own.value.preferences.animationStyle, 'short');
  assert.equal((await request('/v1/me/settings', token)).value.capabilities.accountDeletion.supported, false);
  assert.equal((await request('/v1/me/settings', token)).value.stagedAccountLifecycle.export, true);
  assert.equal((await request('/api/auth/delete-user', token, 'POST', {})).status, 404);
  assert.equal((await request('/v1/me/account-action-grants', token, 'POST', { purpose: 'account_export', password: 'wrong' })).status, 403);
  const exportGrant = await request('/v1/me/account-action-grants', token, 'POST', { purpose: 'account_export', password });
  assert.equal(exportGrant.status, 201);
  const exportResponse = await request('/v1/me/account-export', token, 'POST', { grant: exportGrant.value.grant });
  assert.equal(exportResponse.status, 200); assert.equal(exportResponse.value.manifest.complete, false);
  assert.equal(exportResponse.headers.get('cache-control'), 'no-store');
  assert.match(exportResponse.headers.get('content-disposition')!, /attachment/);
  assert.equal((await request('/v1/me/account-export', token, 'POST', { grant: exportGrant.value.grant })).status, 403);
  const requestId = randomUUID(), statusSecret = randomBytes(32).toString('base64url');
  const input = { requestId, policyVersion: lifecyclePolicy, confirmation: 'delete_whole_account', statusSecret };
  assert.equal((await request('/v1/me/deletion-requests', token, 'POST', { ...input, accountId: own.value.accountId }, 'delete-intent')).status, 422);
  const initiated = await request('/v1/me/deletion-requests', token, 'POST', input, 'delete-intent');
  assert.equal(initiated.status, 201); assert.equal(initiated.value.phase, 'awaiting_reauthentication'); assert.equal(initiated.value.disabled, false); deletionReply(initiated.value);
  assert.equal((await request('/v1/me/deletion-requests', token, 'POST', { ...input, statusSecret: randomBytes(32).toString('base64url') }, 'delete-intent')).status, 409);
  const grant = await request('/v1/me/account-action-grants', token, 'POST', { purpose: 'account_delete', password });
  assert.equal(grant.status, 201); exact(grant.value, 'grant purpose expiresAt method');
  const confirm = { grant: grant.value.grant, policyVersion: lifecyclePolicy, confirmation: 'delete_whole_account' };
  assert.equal((await request(`/v1/me/deletion-requests/${requestId}/confirm`, otherToken, 'POST', confirm)).status, 404);
  const disabled = await request(`/v1/me/deletion-requests/${requestId}/confirm`, token, 'POST', confirm);
  assert.equal(disabled.status, 200); assert.equal(disabled.value.phase, 'disabled_pending_purge'); assert.equal(disabled.value.complete, false); deletionReply(disabled.value);
  assert.equal((await request('/v1/me', token)).status, 401); assert.equal((await request('/v1/me', otherToken)).status, 200);
  const status = await request('/v1/account-deletion/status', undefined, 'POST', { requestId }, undefined, { authorization: `DeletionReceipt ${statusSecret}` });
  assert.equal(status.status, 200); assert.equal(status.value.disabled, true); assert.equal(status.value.complete, false); deletionReply(status.value);
  assert.equal((await request('/v1/account-deletion/status', undefined, 'POST', { requestId }, undefined, { authorization: `DeletionReceipt ${randomBytes(32).toString('base64url')}` })).status, 401);
  assert.equal((await request('/api/auth/sign-in/email', undefined, 'POST', { email: 'one@synthetic.invalid', password })).status, 403);
  // Only somebody who knows the password hears that the account is closed.
  const guess = async (email: string) => { const { status, value } = await request('/api/auth/sign-in/email', undefined, 'POST', { email, password: 'not-the-password-123' }); return { status, value }; };
  const unknown = await guess('nobody@synthetic.invalid'); assert.equal(unknown.status, 401);
  assert.deepEqual(await guess('one@synthetic.invalid'), unknown);
}));

test('one grant reads a long health history to its end, in the session that asked and only while nothing changes', () => fixture(async (request, backend) => {
  const people = [];
  for (const email of ['one@synthetic.invalid', 'two@synthetic.invalid']) {
    const token = (await request('/api/auth/sign-up/email', undefined, 'POST', await withSignupCode(backend, { name: 'Someone', email, password }))).headers.get('set-auth-token')!;
    people.push({ token, accountId: (await request('/v1/me', token)).value.accountId as string });
  }
  const [one, two] = people as [typeof people[0], typeof people[0]], { db } = backend, total = 9000;
  const grant = async (person: typeof one) => (await request('/v1/me/account-action-grants', person.token, 'POST', { purpose: 'account_export', password })).value.grant as string;
  const take = (person: typeof one, value: unknown) => request('/v1/me/account-export', person.token, 'POST', value);
  const data = { id: '', metric: 'steps', value: 100, unit: 'count', start: '2026-10-09T00:00:00Z', end: '2026-10-10T00:00:00Z', day: '2026-10-09', zone: 'UTC', aggregation: 'sum',
    source: { bundleId: 'synthetic', name: 'Synthetic', device: null, algorithm: null, originalId: 'x'.repeat(2000) }, revision: { token: 'r1', order: 1 }, quality: 'complete',
    connectionId: 'hk', generation: 1, provider: 'healthkit', importedAt: '2026-10-10T00:00:00Z', digest: 'd', aiEligible: false, provenance: 'unqualified_import', deleted: false };
  for (const person of [one, two]) db.prepare('INSERT INTO wearable_connections VALUES(?,?,1,?)').run(person.accountId, 'hk', '{}');
  db.prepare(`WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i+1 FROM n WHERE i<${total})
    INSERT INTO wearable_measures SELECT ?,'hk',1,'record-'||i,'2026-10-09',json_set(?,'$.id','record-'||i) FROM n`).run(one.accountId, JSON.stringify(data));

  const own = await grant(one), first = await take(one, { grant: own }), ids: string[] = [];
  const read = (reply: typeof first) => {
    assert.equal(reply.status, 200, JSON.stringify(reply.value.error));
    const { records, manifest } = reply.value as { records: { category: string; value: any }[]; manifest: any };
    for (const { value } of records.filter(item => item.value.kind === 'measure')) ids.push(value.data.id);
    const summary = records.find(item => item.category === 'wearables' && item.value.kind === 'manifest')!.value;
    assert.equal(ids.length + (summary.remaining ?? 0), total);
    assert.equal(manifest.categories.find((item: any) => item.category === 'wearables').status, summary.next ? 'pending' : 'complete');
    return { next: summary.next, categories: manifest.categories.length, records };
  };
  let part = read(first); const { next } = part; assert.ok(next); assert.ok(part.categories > 1);
  while (part.next) { part = read(await take(one, { grant: own, next: part.next })); assert.equal(part.categories, 1); assert.ok(part.records.every(item => item.category === 'wearables')); }
  assert.equal(new Set(ids).size, total);

  // Only the grant that began the export goes on with it, and it never begins a second one.
  assert.equal((await take(one, { grant: own })).status, 403);
  assert.equal((await take(one, { grant: await grant(one), next })).status, 403);
  assert.equal((await take(two, { grant: own, next })).status, 403);
  const elsewhere = await request('/api/auth/sign-in/email', undefined, 'POST', { email: 'one@synthetic.invalid', password });
  assert.equal((await take({ ...one, token: elsewhere.headers.get('set-auth-token')! }, { grant: own, next })).status, 403);
  assert.equal((await take(one, { grant: own, next: { ...next, category: 'activity' } })).status, 422);
  db.prepare("UPDATE wearable_measures SET data=json_set(data,'$.value',101) WHERE record_id='record-1'").run();
  const changed = await take(one, { grant: own, next }); assert.equal(changed.status, 409); assert.equal(changed.value.error.code, 'account_export_changed');
  db.prepare('UPDATE account_action_grants SET expires_at_ms=1').run();
  assert.equal((await take(one, { grant: own, next })).status, 403);
}));

test('years of training that do not fit in one export are read to their end in parts, and only while nothing changes', () => fixture(async (request, { db }) => {
  const token = (await request('/api/auth/sign-up/email', undefined, 'POST', await withSignupCode({ db, secret }, { name: 'One', email: 'one@synthetic.invalid', password }))).headers.get('set-auth-token')!;
  const account = (await request('/v1/me', token)).value.accountId as string, at = '2026-10-09T00:00:00.000Z', workouts = 600, each = 20;
  const item = JSON.stringify({ id: 'item', exerciseId: 'goblet-squat', setTarget: 3, repMin: 6, repMax: 8, targetKg: 20 }), plan = `{"id":"plan","name":"Invented plan","items":[${item}]}`;
  const every = (count: number, sql: string, ...values: unknown[]) => db.prepare(`WITH RECURSIVE n(i) AS (SELECT 0 UNION ALL SELECT i+1 FROM n WHERE i<${count - 1}) ${sql} FROM n`).run(...values);
  db.prepare('INSERT INTO plans VALUES(?,?,1,0,?,?,?)').run(account, 'plan', plan, at, at);
  db.prepare('INSERT INTO plan_revisions VALUES(?,?,1,?,?)').run(account, 'plan', plan, at);
  every(workouts, "INSERT INTO workout_sessions SELECT ?,'workout-'||i,'plan',1,1,?,'completed',?,?", account, plan, at, at);
  every(workouts, "INSERT INTO session_occurrences SELECT ?,'workout-'||i,'occurrence','item','goblet-squat',0,?", account, item);
  every(workouts * each, `INSERT INTO performed_sets(account_id,session_id,id,occurrence_id,set_number,revision,reps,weight_kg,status,created_at,updated_at)
    SELECT ?,'workout-'||(i/${each}),'set-'||i,'occurrence',i%${each}+1,1,8,20,'confirmed',?,?`, account, at, at);
  every(workouts * each, `INSERT INTO set_revisions SELECT ?,'workout-'||(i/${each}),'set-'||i,1,json_object('id','set-'||i,'reps',8,'weightKg',20),?`, account, at);
  every(workouts * each, "INSERT INTO command_receipts SELECT ?,'set.create','key-'||i,'hash',201,json_object('id','set-'||i,'text',?,'secret','left out'),?", account, 'x'.repeat(1200), at);
  const stored = { workoutSessions: workouts, sessionOccurrences: workouts, performedSets: workouts * each, setRevisions: workouts * each,
    operationHistory: (db.prepare('SELECT count(*) AS n FROM command_receipts WHERE account_id=?').get(account) as { n: number }).n };

  const grant = async () => (await request('/v1/me/account-action-grants', token, 'POST', { purpose: 'account_export', password })).value.grant as string;
  const own = await grant(), found = new Map<string, Set<string>>(), cut: { category: string; after: number; version: string }[] = [];
  let leftOut = 0;
  const take = async (next?: typeof cut[0]) => {
    const reply = await request('/v1/me/account-export', token, 'POST', { grant: own, ...(next ? { next } : {}) });
    assert.equal(reply.status, 200, JSON.stringify(reply.value.error));
    // A phone gives up on a reply after 15 seconds, so no part may grow with the account.
    assert.ok(Buffer.byteLength(JSON.stringify(reply.value)) < 4.1 * 1024 * 1024);
    const { records, manifest } = reply.value as { records: { category: string; value: any }[]; manifest: any };
    leftOut += manifest.omissions.find((entry: any) => entry.category === 'unprojectedFields').count;
    for (const { category, value } of records) {
      const seen = found.get(category) ?? found.set(category, new Set()).get(category)!;
      if (value.kind !== 'manifest') { const text = JSON.stringify(value); assert.ok(!seen.has(text), `${category} repeats`); seen.add(text); continue; }
      if (value.next) cut.push(value.next);
      const entry = manifest.categories.find((each: any) => each.category === category);
      if (category !== 'wearables') assert.equal(entry.status, value.next ? 'pending' : 'complete');
      assert.equal(!!value.next, manifest.omissions.some((each: any) => each.category === category));
    }
  };
  await take(); const first = cut[0]!; assert.ok(cut.length > 1);
  while (cut.length) await take(cut.shift());
  assert.deepEqual(Object.fromEntries(Object.keys(stored).map(category => [category, found.get(category)!.size])), stored);
  assert.ok(leftOut >= workouts * each);

  const again = async (next: object) => { const reply = await request('/v1/me/account-export', token, 'POST', { grant: own, next }); return [reply.status, reply.value.error?.code]; };
  assert.deepEqual(await again({ ...first, category: 'plans' }), [422, 'account_export_invalid_category']);
  assert.deepEqual(await again({ ...first, after: stored[first.category as keyof typeof stored] }), [409, 'account_export_changed']);
  db.prepare("UPDATE performed_sets SET reps=9,revision=2 WHERE id='set-0'").run(); db.prepare("INSERT INTO set_revisions VALUES(?,'workout-0','set-0',2,'{}',?)").run(account, at);
  assert.deepEqual(await again(first), [409, 'account_export_changed']);
}));
