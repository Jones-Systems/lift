import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { chmodSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import Database from 'better-sqlite3';
import { hash, migrations } from '../src/storage.js';
import { DomainError } from '../src/errors.js';
import { bindSuppressionAuthority } from '../src/lifecycle/guards.js';
import { lifecycleMigration } from '../src/lifecycle/migration.js';
import { AccountLifecycle, lifecyclePolicy } from '../src/lifecycle/service.js';
import { AccountDeletionExecutor, createIdentityErasure, eraseAuthIdentity, isErasedIdentity, tombstoneEmail,
  type AccountDeletionConfiguration } from '../src/lifecycle/account-deletion.js';
import { appleRevokeUrl, googleRevokeUrl, revokeProviderToken, type RevocationFetch } from '../src/lifecycle/providers/direct-revocation.js';
import { createSourceAccountModules } from '../src/integration/account-modules/index.js';
import { accountDeletionStores, createAccountStoreAdapter, mountedAccountStoreAdapters, registeredStoreCategories,
  validateAccountDeletionStores, type AccountDeletionStore } from '../src/lifecycle/deletion-stores.js';
import { localPurgeQualifiedCategories } from '../src/lifecycle/purge-executor.js';
import { createCanonicalAccountWriter } from '../src/integration/account-modules/canonical-writer.js';
import { usageMigrationSql } from '../src/usage-limits/index.js';
import { bugIntakeMigrationSql } from '../src/bug-intake/index.js';
import { createServer, type FormServer } from '../src/server.js';
import { activityMigration } from '../src/activity/migration.js';
import { communityMigration } from '../src/community/migration.js';
import { ExistingSuppressionLedger, suppressionLedgerSchema } from '../src/lifecycle/ledger.js';
import type { AccountContext, DisableRecord, LifecycleAdapter, SuppressionLedger } from '../src/lifecycle/types.js';

// Synthetic accounts, tokens and provider responses only. No network request leaves the injected transport.
const requestId = '44444444-4444-4444-8444-444444444444';
const A: AccountContext = { accountId: '11111111-1111-4111-8111-111111111111', authUserId: 'auth-a', sessionId: 'session-a', epoch: 0 };
const B: AccountContext = { accountId: '22222222-2222-4222-8222-222222222222', authUserId: 'auth-b', sessionId: 'session-b', epoch: 0 };
const code = (expected: string) => (error: unknown) => error instanceof DomainError && error.code === expected;
const configured: AccountDeletionConfiguration = { mode: 'complete-v1', providerRevocation: {
  apple: { clientId: 'synthetic.client', clientSecret: 'synthetic-apple-client-secret' }, google: { enabled: true } } };
const coreTables = ['documents', 'document_revisions', 'plans', 'plan_revisions', 'plan_item_ids', 'workout_sessions', 'session_occurrences',
  'performed_sets', 'set_revisions', 'transcription_attempts', 'entitlement_grants', 'command_receipts', 'apple_purchase_grants'];
const retainedPurchaseTables = ['apple_purchase_owners', 'apple_purchase_transactions', 'apple_purchase_commands', 'apple_purchase_deliveries'];

type Call = { url: string; body: URLSearchParams };
function transport(respond: (url: string) => Promise<{ status: number }> | { status: number } = () => ({ status: 200 })) {
  const calls: Call[] = [];
  const fetch: RevocationFetch = async (url, init) => {
    assert.equal(init.redirect, 'error'); assert.equal(init.method, 'POST');
    calls.push({ url, body: new URLSearchParams(init.body) });
    return respond(url);
  };
  return { calls, fetch };
}

function seed(db: Database.Database, actor: AccountContext, suffix: string, now: number) {
  const date = new Date(now).toISOString();
  db.prepare('INSERT INTO "user"(id,name,email,emailVerified,image,createdAt,updatedAt,phoneNumber,phoneNumberVerified) VALUES(?,?,?,?,?,?,?,?,1)')
    .run(actor.authUserId, `Synthetic ${suffix}`, `${suffix}@synthetic.invalid`, 1, `https://synthetic.invalid/${suffix}.png`, now, now, suffix === 'a' ? '+12025550111' : '+12025550122');
  db.prepare('INSERT INTO form_accounts VALUES(?,?,?)').run(actor.accountId, actor.authUserId, date);
  db.prepare('INSERT INTO session(id,expiresAt,token,createdAt,updatedAt,userId) VALUES(?,?,?,?,?,?)')
    .run(actor.sessionId, now + 86400_000, `synthetic-${actor.sessionId}`, now, now, actor.authUserId);
  const account = db.prepare('INSERT INTO account(id,accountId,providerId,userId,accessToken,refreshToken,password,createdAt,updatedAt) VALUES(?,?,?,?,?,?,?,?,?)');
  account.run(`credential-${suffix}`, actor.authUserId, 'credential', actor.authUserId, null, null, 'synthetic-hash', now, now);
  account.run(`apple-${suffix}`, `apple-subject-${suffix}`, 'apple', actor.authUserId, `apple-access-${suffix}`, `apple-refresh-${suffix}`, null, now, now);
  if (suffix === 'a') account.run('google-a', 'google-subject-a', 'google', actor.authUserId, 'google-access-a', null, null, now, now);
  const verification = db.prepare('INSERT INTO verification VALUES(?,?,?,?,?,?)');
  verification.run(`otp-${suffix}`, `forget-password-otp-${suffix}@synthetic.invalid`, 'hashed:0', now + 600_000, now, now);
  verification.run(`email-${suffix}`, `${suffix}@synthetic.invalid`, 'value', now + 600_000, now, now);
  db.prepare("INSERT INTO phone_challenges VALUES(?,?,?,?,'pending',NULL,?,?,?,1,0,NULL,?)")
    .run(`challenge-${suffix}`, '+12025550111', `binding-${suffix}`, `start-${suffix}`, now, now + 300_000, now, actor.authUserId);
  db.prepare('INSERT INTO documents VALUES(?,?,?,?)').run(actor.accountId, 'profile', 1, '{"age":30}');
  db.prepare('INSERT INTO document_revisions VALUES (?,?,?,?,?)').run(actor.accountId, 'profile', 1, '{"age":30}', date);
  const item = { id: `item-${suffix}`, exerciseId: 'exercise', setTarget: 3, repMin: 8, repMax: 12, targetKg: 40 };
  db.prepare('INSERT INTO plans VALUES (?,?,1,0,?,?,?)').run(actor.accountId, `plan-${suffix}`, JSON.stringify({ name: 'plan', items: [item] }), date, date);
  db.prepare('INSERT INTO plan_revisions VALUES (?,?,?,?,?)').run(actor.accountId, `plan-${suffix}`, 1, JSON.stringify({ name: 'plan', items: [item] }), date);
  db.prepare('INSERT INTO plan_item_ids VALUES (?,?,?,?)').run(actor.accountId, `plan-${suffix}`, item.id, 'exercise');
  db.prepare("INSERT INTO workout_sessions VALUES (?,?,?,?,1,?,'completed',?,?)").run(actor.accountId, `workout-${suffix}`, `plan-${suffix}`, 1, JSON.stringify({ items: [item] }), date, date);
  db.prepare('INSERT INTO session_occurrences VALUES (?,?,?,?,?,?,?)').run(actor.accountId, `workout-${suffix}`, `occurrence-${suffix}`, item.id, 'exercise', 0, JSON.stringify(item));
  db.prepare('INSERT INTO performed_sets VALUES (?,?,?,?,?,1,?,?,?,?,?)').run(actor.accountId, `workout-${suffix}`, `set-${suffix}`, `occurrence-${suffix}`, 1, 8, 40, 'confirmed', date, date);
  db.prepare('INSERT INTO set_revisions VALUES (?,?,?,?,?,?)').run(actor.accountId, `workout-${suffix}`, `set-${suffix}`, 1, '{"reps":8}', date);
  db.prepare('INSERT INTO transcription_attempts VALUES (?,?,?,?,?,?,?,?,?)').run(actor.accountId, `transcript-${suffix}`, `key-${suffix}`, 'hash', 'succeeded', 'voice text', null, date, date);
  db.prepare('INSERT INTO entitlement_grants VALUES (?,?,?,?,?,?,?,?)').run(actor.accountId, `promo-${suffix}`, 'form_plus', 'promo', 'promo-hash', date, date, 'zero_charge');
  db.prepare('INSERT INTO command_receipts VALUES (?,?,?,?,?,?,?)').run(actor.accountId, 'plan-create', `receipt-${suffix}`, 'hash', 201, '{}', date);
  db.prepare('INSERT INTO apple_purchase_owners VALUES (?,?,?,?,?)').run(`original-${suffix}`, actor.accountId, 'synthetic.bundle', 'Sandbox', 1);
  db.prepare('INSERT INTO apple_purchase_transactions VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
    .run(`transaction-${suffix}`, `original-${suffix}`, actor.accountId, 'product', 'Non-Consumable', actor.accountId, 1, 1, null, null, 0, 'proof-hash', 'raw-jws', 1);
  db.prepare('INSERT INTO apple_purchase_grants VALUES (?,?,?,?,?)').run(`transaction-${suffix}`, actor.accountId, `grant-${suffix}`, 'form_plus', 1);
  db.prepare('INSERT INTO apple_purchase_commands VALUES (?,?,?,?)').run(actor.accountId, `purchase-${suffix}`, `transaction-${suffix}`, 'product');
  db.prepare('INSERT INTO apple_purchase_deliveries VALUES (?,?,?,?,?,?,?)').run(`transaction-${suffix}`, 'delivery-hash', `delivery-${suffix}`, actor.accountId, 'product', 'raw-jws', 1);
}

function fixture(t: TestContext, options: Readonly<{ configuration?: AccountDeletionConfiguration; respond?: Parameters<typeof transport>[0];
  timeoutMs?: number; adapters?: (db: Database.Database, writer: ReturnType<typeof createCanonicalAccountWriter>) => LifecycleAdapter[] }> = {}) {
  const db = new Database(':memory:'); t.after(() => db.close()); db.pragma('foreign_keys = ON');
  for (const migration of migrations.filter(m => m.version <= 7)) db.exec(migration.sql);
  db.exec(lifecycleMigration.sql); db.exec(usageMigrationSql); db.exec(bugIntakeMigrationSql);
  db.prepare("INSERT INTO exercises(id,data) VALUES('exercise','{}')").run();
  db.prepare("INSERT INTO promos VALUES('promo-hash','{}',0)").run();
  const now = Date.now();
  seed(db, A, 'a', now); seed(db, B, 'b', now);
  const records = new Map<string, DisableRecord>(); let sequence = 0;
  const ledger: SuppressionLedger = {
    currentSequence: () => sequence,
    lookup(accountId) { return records.get(accountId) ?? null; },
    recordDisable(record) { const stored = Object.freeze({ ...record, sequence: ++sequence }); records.set(record.accountId, stored); return stored; },
    reconcileRestore(apply) { for (const record of records.values()) apply(record); return sequence; },
  };
  bindSuppressionAuthority(db, ledger);
  const writer = createCanonicalAccountWriter(db);
  const adapters = options.adapters?.(db, writer) ?? [...createSourceAccountModules(db, writer.lifecycle).adapters];
  const lifecycle = new AccountLifecycle(db, adapters, ledger, () => now, undefined, undefined, createIdentityErasure(db));
  const mock = transport(options.respond);
  const executor = new AccountDeletionExecutor(db, lifecycle, options.configuration ?? configured,
    { transport: mock.fetch, clock: () => now, revocationTimeoutMs: options.timeoutMs ?? 1000 });
  const statusSecret = 's'.repeat(43);
  function confirm() {
    lifecycle.initiate(A, 'synthetic-delete', { requestId, policyVersion: lifecyclePolicy, confirmation: 'delete_whole_account', statusSecret });
    const grant = randomBytes(32).toString('base64url');
    db.prepare("INSERT INTO account_action_grants VALUES(?,?,?,?,'account_delete','password',?,?,NULL)").run(hash(grant), A.accountId, A.sessionId, 0, now, now + 300_000);
    return lifecycle.confirm(A, requestId, { grant, policyVersion: lifecyclePolicy, confirmation: 'delete_whole_account' });
  }
  // Every row that names B, read by B's identifiers only; deletion of A must leave this byte-identical.
  const others = () => ({
    user: db.prepare('SELECT * FROM "user" WHERE id=?').all(B.authUserId), account: db.prepare('SELECT * FROM account WHERE userId=? ORDER BY id').all(B.authUserId),
    session: db.prepare('SELECT * FROM session WHERE userId=?').all(B.authUserId), verification: db.prepare("SELECT * FROM verification WHERE id LIKE '%-b' ORDER BY id").all(),
    phone: db.prepare('SELECT * FROM phone_challenges WHERE auth_user_id=?').all(B.authUserId),
    ...Object.fromEntries([...coreTables, ...retainedPurchaseTables].map(table => [table, db.prepare(`SELECT * FROM ${table} WHERE account_id=? ORDER BY rowid`).all(B.accountId)])),
  });
  const count = (table: string, column: string, value: string) => (db.prepare(`SELECT count(*) n FROM ${table} WHERE ${column}=?`).get(value) as { n: number }).n;
  const steps = () => Object.fromEntries((db.prepare('SELECT category,status,evidence_ref FROM account_deletion_steps WHERE request_id=?').all(requestId) as
    { category: string; status: string; evidence_ref: string | null }[]).map(row => [row.category, row]));
  return { db, lifecycle, executor, mock, confirm, others, count, steps, statusSecret, now };
}

test('confirmed deletion purges every scoped store, revokes linked providers and records a non-PII completion', async t => {
  const f = fixture(t);
  const before = f.others();
  assert.equal(f.executor.purgeQualified(), true);
  const confirmed = f.confirm();
  assert.equal(confirmed.phase, 'disabled_pending_purge');
  // Identity erasure commits with confirmation, before suppression blocks user-row updates.
  assert.equal(isErasedIdentity(f.db, A.authUserId), true);
  const user = f.db.prepare('SELECT name,email,emailVerified,image,phoneNumber,phoneNumberVerified FROM "user" WHERE id=?').get(A.authUserId);
  assert.deepEqual({ ...user as object }, { name: '', email: tombstoneEmail(A.authUserId), emailVerified: 0, image: null, phoneNumber: null, phoneNumberVerified: null });
  assert.doesNotMatch(tombstoneEmail(A.authUserId), /synthetic|auth-a/);
  assert.equal(f.count('verification', 'id', 'otp-a') + f.count('verification', 'id', 'email-a'), 0);

  const result = await f.executor.execute(requestId);
  assert.deepEqual({ ...result, pendingCategories: [...result.pendingCategories] },
    { requestId, phase: 'complete', complete: true, appleRevocation: 'revoked', googleRevocation: 'revoked', pendingCategories: [] });
  for (const table of coreTables) assert.equal(f.count(table, 'account_id', A.accountId), 0, table);
  assert.equal(f.count('account', 'userId', A.authUserId), 0);
  assert.equal(f.count('session', 'userId', A.authUserId), 0);
  assert.equal(f.count('phone_challenges', 'auth_user_id', A.authUserId), 0);
  assert.equal(f.count('account_action_grants', 'account_id', A.accountId), 0);
  // Billing proofs remain under the existing retention rule; the step says so.
  for (const table of retainedPurchaseTables) assert.equal(f.count(table, 'account_id', A.accountId), 1, table);
  assert.deepEqual(f.others(), before);

  const steps = f.steps();
  assert.deepEqual(Object.fromEntries(Object.entries(steps).map(([category, row]) => [category, row.status])), {
    activity: 'not_applicable', auth_identity: 'complete', backups: 'retained', bugIntake: 'complete', community: 'not_applicable',
    form_training_history: 'complete', phone_challenges: 'complete', providers: 'complete', purchase_proofs: 'retained', usage_limits: 'complete' });
  assert.equal(steps.providers!.evidence_ref, 'apple=revoked;google=revoked');
  const status = f.lifecycle.status(requestId, f.statusSecret);
  assert.equal(status.complete, true); assert.equal(status.phase, 'complete');
  assert.doesNotMatch(JSON.stringify(f.db.prepare('SELECT * FROM account_deletion_requests').all()) + JSON.stringify(f.db.prepare('SELECT * FROM account_deletion_steps').all()),
    /synthetic\.invalid|apple-refresh|google-access|\+1202/);

  assert.deepEqual(f.mock.calls.map(call => call.url), [appleRevokeUrl, googleRevokeUrl]);
  const [apple, google] = f.mock.calls;
  assert.deepEqual(Object.fromEntries(apple!.body), { client_id: 'synthetic.client', client_secret: 'synthetic-apple-client-secret', token: 'apple-refresh-a', token_type_hint: 'refresh_token' });
  assert.deepEqual(Object.fromEntries(google!.body), { token: 'google-access-a' });
  assert.deepEqual(f.db.pragma('foreign_key_check'), []);
});

test('execution is idempotent, deduplicates concurrent calls and resumes an interrupted request', async t => {
  const f = fixture(t);
  f.confirm();
  const [first, second] = await Promise.all([f.executor.execute(requestId), f.executor.execute(requestId)]);
  assert.equal(first, second);
  const again = await f.executor.execute(requestId);
  assert.equal(again.complete, true); assert.equal(again.appleRevocation, 'revoked'); assert.equal(again.googleRevocation, 'revoked');
  assert.equal(f.mock.calls.length, 2);
  assert.deepEqual(await f.executor.resumePending(), []);

  // Interrupted after confirmation: resume completes it without a second confirmation.
  const g = fixture(t);
  g.confirm();
  const resumed = await g.executor.resumePending();
  assert.equal(resumed.length, 1); assert.equal(resumed[0]!.complete, true);
  // Interrupted after local purge but before revocation/finalization: local purge is not repeated destructively.
  const h = fixture(t);
  h.confirm();
  const { issueLocalPurgeAuthority } = await import('../src/lifecycle/purge-executor.js');
  h.lifecycle.purgeLocal(issueLocalPurgeAuthority(h.lifecycle, { requestId, operationId: 'synthetic-interrupted' }));
  assert.equal(h.count('account', 'userId', A.authUserId), 2);
  assert.equal((await h.executor.execute(requestId)).complete, true);
  assert.equal(h.count('account', 'userId', A.authUserId), 0);
});

test('provider revocation outcomes never block local deletion', async t => {
  const missing = fixture(t, { configuration: { mode: 'complete-v1' } });
  missing.confirm();
  const unconfigured = await missing.executor.execute(requestId);
  assert.equal(unconfigured.complete, true);
  assert.equal(unconfigured.appleRevocation, 'not_configured'); assert.equal(unconfigured.googleRevocation, 'not_configured');
  assert.equal(missing.mock.calls.length, 0);
  assert.equal(missing.count('account', 'userId', A.authUserId), 0);
  assert.deepEqual({ status: missing.steps().providers!.status, evidence: missing.steps().providers!.evidence_ref },
    { status: 'failed', evidence: 'apple=not_configured;google=not_configured' });

  const failing = fixture(t, { respond: url => { if (url === appleRevokeUrl) return { status: 400 }; throw new Error('synthetic network failure'); } });
  failing.confirm();
  const failed = await failing.executor.execute(requestId);
  assert.equal(failed.complete, true);
  assert.equal(failed.appleRevocation, 'provider_error'); assert.equal(failed.googleRevocation, 'network_error');
  assert.equal(failing.count('account', 'userId', A.authUserId), 0);
  assert.equal(failing.lifecycle.status(requestId, failing.statusSecret).complete, true);

  const slow = fixture(t, { timeoutMs: 20, respond: () => new Promise(() => undefined) });
  slow.confirm();
  const timedOut = await slow.executor.execute(requestId);
  assert.equal(timedOut.appleRevocation, 'timeout'); assert.equal(timedOut.googleRevocation, 'timeout'); assert.equal(timedOut.complete, true);

  // A linked provider without stored token material is recorded, not guessed.
  assert.equal(await revokeProviderToken({ provider: 'google', tokenKind: 'access_token', token: 'x' }, { apple: { clientId: 'c', clientSecret: 's' } }, transport().fetch), 'not_configured');
  const tokenless = fixture(t);
  tokenless.db.prepare("UPDATE account SET accessToken=NULL WHERE id='google-a'").run();
  tokenless.confirm();
  assert.equal((await tokenless.executor.execute(requestId)).googleRevocation, 'no_token');
});

test('deletion refuses unconfirmed, unknown and mixed-cohort requests and gates capability on qualified purge', async t => {
  const f = fixture(t);
  await assert.rejects(f.executor.execute(requestId), code('not_found'));
  f.lifecycle.initiate(A, 'synthetic-delete', { requestId, policyVersion: lifecyclePolicy, confirmation: 'delete_whole_account', statusSecret: f.statusSecret });
  await assert.rejects(f.executor.execute(requestId), code('deletion_not_confirmed'));
  assert.equal(f.count('documents', 'account_id', A.accountId), 1);
  assert.equal(isErasedIdentity(f.db, A.authUserId), false);
  assert.throws(() => new AccountDeletionExecutor(f.db, f.lifecycle, { mode: 'other' } as unknown as AccountDeletionConfiguration), code('account_deletion_configuration_invalid'));
  assert.throws(() => eraseAuthIdentity(f.db, A.authUserId, f.now), code('identity_erasure_transaction_required'));

  const held = (category: string): LifecycleAdapter => ({ category, inventory: () => ({ category, status: 'complete' }), export: () => ({ category, status: 'complete' }),
    suppress: () => ({ status: 'complete' }), purge: () => ({ status: 'pending', reason: 'synthetic_unqualified' }), verifySuppressed: () => ({ status: 'complete' }) });
  const unqualified = fixture(t, { adapters: (db, writer) => [...createSourceAccountModules(db, writer.lifecycle).adapters, held('community')] });
  assert.equal(unqualified.executor.purgeQualified(), false);
  assert.deepEqual(unqualified.executor.unqualifiedCategories(), ['community']);
  unqualified.confirm();
  const partial = await unqualified.executor.execute(requestId);
  assert.equal(partial.complete, false); assert.equal(partial.phase, 'pending_external');
  assert.deepEqual([...partial.pendingCategories], ['community']);
  assert.equal(unqualified.lifecycle.status(requestId, unqualified.statusSecret).complete, false);
  // Qualified local stores and identity are still removed; the unqualified module stays visibly pending and retryable.
  assert.equal(unqualified.count('documents', 'account_id', A.accountId), 0);
  assert.equal(unqualified.count('account', 'userId', A.authUserId), 0);
  assert.equal((await unqualified.executor.resumePending()).length, 1);
});

test('per-store registry validates entries, purges only the deleting account and qualifies registered categories', t => {
  for (const category of registeredStoreCategories()) assert.ok(localPurgeQualifiedCategories.includes(category), category);
  assert.equal(validateAccountDeletionStores(accountDeletionStores), accountDeletionStores);
  const store: AccountDeletionStore = { category: 'syntheticStore', tables: [{ table: 'synthetic_child', accountColumn: 'account_id' },
    { table: 'synthetic_parent', accountColumn: 'owner_account_id' }] };
  for (const invalid of [[{ ...store, category: 'community' }], [store, store], [{ category: 'other', tables: [] }],
    [{ category: 'other', tables: [{ table: 'session', accountColumn: 'userId' }] }],
    [{ category: 'other', tables: [{ table: 'x; DROP TABLE plans', accountColumn: 'account_id' }] }],
    [{ category: 'other', tables: [{ table: 'synthetic_child', accountColumn: 'account_id OR 1=1' }] }]] as AccountDeletionStore[][])
    assert.throws(() => validateAccountDeletionStores(invalid), code('account_deletion_store_invalid'));
  const db = new Database(':memory:'); t.after(() => db.close()); db.pragma('foreign_keys = ON');
  assert.deepEqual(mountedAccountStoreAdapters(db, [store]), []);
  db.exec('CREATE TABLE synthetic_parent(id TEXT PRIMARY KEY, owner_account_id TEXT NOT NULL)');
  assert.throws(() => mountedAccountStoreAdapters(db, [store]), code('account_deletion_store_incomplete'));
  db.exec('CREATE TABLE synthetic_child(id TEXT PRIMARY KEY, parent_id TEXT NOT NULL REFERENCES synthetic_parent(id), account_id TEXT NOT NULL)');
  assert.throws(() => createAccountStoreAdapter(db, { ...store, tables: [{ table: 'synthetic_child', accountColumn: 'missing' }] }), code('account_deletion_store_schema_mismatch'));
  for (const owner of [A.accountId, B.accountId]) for (const n of [1, 2]) {
    db.prepare('INSERT INTO synthetic_parent VALUES(?,?)').run(`${owner}-p${n}`, owner);
    db.prepare('INSERT INTO synthetic_child VALUES(?,?,?)').run(`${owner}-c${n}`, `${owner}-p${n}`, owner);
  }
  const [adapter] = mountedAccountStoreAdapters(db, [store]);
  assert.equal(adapter!.category, 'syntheticStore');
  assert.equal(adapter!.inventory(A).count, 4);
  const before = db.prepare('SELECT * FROM synthetic_parent WHERE owner_account_id=? ORDER BY id').all(B.accountId);
  assert.deepEqual(adapter!.purge(requestId, A.accountId), { status: 'complete', count: 4 });
  assert.equal(adapter!.inventory(A).count, 0);
  assert.equal(adapter!.inventory(B).count, 4);
  assert.deepEqual(db.prepare('SELECT * FROM synthetic_parent WHERE owner_account_id=? ORDER BY id').all(B.accountId), before);
  assert.deepEqual(adapter!.purge(requestId, A.accountId), { status: 'complete', count: 0 });
  assert.throws(() => adapter!.purge(requestId, ''), code('account_deletion_store_scope_required'));
  assert.equal(adapter!.export(A, { snapshotAtMs: 0, append: () => undefined }).status, 'unavailable');
});

async function server(t: TestContext, accountDeletion: AccountDeletionConfiguration | undefined, fetch?: RevocationFetch) {
  const parent = resolve('.scratch'); mkdirSync(parent, { recursive: true });
  const root = mkdtempSync(join(parent, 'account-deletion-')); chmodSync(root, 0o700);
  const authorityPath = join(root, 'authority.sqlite'), provision = new Database(authorityPath);
  try { provision.exec(suppressionLedgerSchema); provision.prepare('INSERT INTO suppression_authority VALUES(?,0)').run('synthetic-deletion-authority'); }
  finally { provision.close(); }
  chmodSync(authorityPath, 0o600);
  const ledger = new ExistingSuppressionLedger(authorityPath, 'synthetic-deletion-authority', 0);
  const empty = (category: string): LifecycleAdapter => ({ category, inventory: () => ({ category, status: 'complete', count: 0 }),
    export: () => ({ category, status: 'complete', count: 0 }), suppress: () => ({ status: 'complete' }),
    purge: () => ({ status: 'pending', reason: 'synthetic_no_purge' }), verifySuppressed: () => ({ status: 'complete' }) });
  let backend: FormServer | undefined;
  t.after(() => { if (backend?.db.open) backend.close(); ledger.close(); rmSync(root, { recursive: true, force: true }); });
  const base = 'http://127.0.0.1:47832';
  backend = await createServer({ publicStagedLifecycleEnabled: true, dbPath: join(root, 'app.sqlite'), baseURL: base,
    secret: 'synthetic-account-deletion-auth-secret-over-32', registration: { mode: 'allowlist', emails: ['one@synthetic.invalid', 'two@synthetic.invalid'] },
    moduleMigrations: { activity: activityMigration, community: communityMigration },
    lifecycle: { ledger, adapters: [empty('activity'), empty('community')] },
    ...(accountDeletion ? { accountDeletion } : {}), ...(fetch ? { accountDeletionTransport: fetch } : {}) });
  const request = async (path: string, token?: string, method = 'GET', value?: unknown, key?: string, extra: Record<string, string> = {}) => {
    const headers: Record<string, string> = { origin: base, ...extra };
    if (token) headers.authorization = `Bearer ${token}`;
    if (value !== undefined) headers['content-type'] = 'application/json';
    if (key) headers['idempotency-key'] = key;
    const response = await backend!.handleRequest(new Request(base + path, { method, headers, ...(value === undefined ? {} : { body: JSON.stringify(value) }) }), '127.0.0.1');
    const text = await response.text(); return { status: response.status, value: text ? JSON.parse(text) : null, headers: response.headers };
  };
  return { backend, request };
}

test('HTTP confirmation runs deletion and capabilities stay unsupported while a mounted module purge is unqualified', async t => {
  const password = 'synthetic-account-deletion-password-12345';
  await assert.rejects(createServer({ dbPath: join(resolve('.scratch'), 'unused.sqlite'), baseURL: 'http://127.0.0.1:47833', secret: 'x'.repeat(40),
    accountDeletion: configured }), /Account deletion requires the public lifecycle routes/);
  const mock = transport();
  const { backend, request } = await server(t, configured, mock.fetch);
  const one = await request('/api/auth/sign-up/email', undefined, 'POST', { name: 'One', email: 'one@synthetic.invalid', password });
  const two = await request('/api/auth/sign-up/email', undefined, 'POST', { name: 'Two', email: 'two@synthetic.invalid', password });
  const token = one.headers.get('set-auth-token')!, otherToken = two.headers.get('set-auth-token')!;
  const own = await request('/v1/me', token);
  const settings = await request('/v1/me/settings', token);
  assert.deepEqual(settings.value.capabilities.accountDeletion, { supported: false, status: 'unavailable', reason: 'retentionCleanupNotImplemented' });
  assert.equal(settings.value.policies.privacy.accountDataDeletion, 'unavailable');
  assert.equal(settings.value.stagedAccountLifecycle.wholeAccountDeletionComplete, false);
  assert.deepEqual((await request('/v1/capabilities')).value.runtimeModules.accountDeletion, { supported: false, purge: false, complete: false });
  assert.equal((await request('/v1/body/capabilities', token)).value.accountDeletion.status, 'unavailable');
  assert.deepEqual(backend.accountDeletion?.unqualifiedCategories(), ['community']);

  const id = randomUUID(), statusSecret = randomBytes(32).toString('base64url');
  assert.equal((await request('/v1/me/deletion-requests', token, 'POST', { requestId: id, policyVersion: lifecyclePolicy, confirmation: 'delete_whole_account', statusSecret }, 'delete-one')).status, 201);
  const grant = await request('/v1/me/account-action-grants', token, 'POST', { purpose: 'account_delete', password });
  const confirmed = await request(`/v1/me/deletion-requests/${id}/confirm`, token, 'POST', { grant: grant.value.grant, policyVersion: lifecyclePolicy, confirmation: 'delete_whole_account' });
  assert.equal(confirmed.status, 200);
  assert.equal(confirmed.value.deletion.complete, false);
  assert.deepEqual(confirmed.value.deletion.pendingCategories, ['activity', 'community']);
  assert.equal(confirmed.value.deletion.appleRevocation, 'not_linked');
  assert.equal(confirmed.value.phase, 'pending_external');
  const authUser = (backend.db.prepare('SELECT auth_user_id FROM form_accounts WHERE id=?').get(own.value.accountId) as { auth_user_id: string }).auth_user_id;
  assert.equal(isErasedIdentity(backend.db, authUser), true);
  assert.equal(backend.db.prepare('SELECT 1 FROM account WHERE userId=?').get(authUser), undefined);
  assert.equal(backend.db.prepare("SELECT 1 FROM documents WHERE account_id=?").get(own.value.accountId), undefined);
  assert.equal(mock.calls.length, 0);
  assert.equal((await request('/api/auth/sign-in/email', undefined, 'POST', { email: 'one@synthetic.invalid', password })).status, 401);
  assert.equal((await request('/v1/me', otherToken)).status, 200);
  const status = await request('/v1/account-deletion/status', undefined, 'POST', { requestId: id }, undefined, { authorization: `DeletionReceipt ${statusSecret}` });
  assert.equal(status.value.complete, false); assert.equal(status.value.phase, 'pending_external');
  // The original email is free again; a new sign-up is a new account, not a restore.
  assert.equal((await request('/api/auth/sign-up/email', undefined, 'POST', { name: 'One again', email: 'one@synthetic.invalid', password })).status, 200);
});
