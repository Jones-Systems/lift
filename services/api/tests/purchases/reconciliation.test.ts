import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';
import { GetTransactionHistoryVersion, type HistoryResponse, type JWSRenewalInfoDecodedPayload,
  type ResponseBodyV2DecodedPayload } from '@apple/app-store-server-library';
import { DomainError } from '../../src/errors.js';
import { createCanonicalAccountWriter } from '../../src/integration/account-modules/canonical-writer.js';
import { appleChannel } from '../../src/integration/commerce/channels.js';
import { bindSuppressionAuthority, suppressionAuthority } from '../../src/lifecycle/guards.js';
import { lifecycleMigration } from '../../src/lifecycle/migration.js';
import { migrations } from '../../src/storage.js';
import { composeAppleLifecycle } from '../../src/purchases/lifecycle.js';
import { runtimeRevocationGuard } from '../../src/purchases/notification.js';
import { recoverAppleReceipt } from '../../src/purchases/recover-receipt.js';
import { composeRestoreLifecycle } from '../../src/purchases/restore-status.js';
import type { AccountContext } from '../../src/lifecycle/types.js';
import { ApplePurchaseService } from '../../src/purchases/service.js';
import { ApplePurchaseReconciliation } from '../../src/purchases/reconciliation.js';
import { createAppleSandboxReconciliationVerifier } from '../../src/purchases/apple-verifier.js';
import { createAppleHistoryReader } from '../../src/purchases/history-adapter.js';
import { appleBillingPending, applePurchaseMigrationSql, applePurchaseReconciliationMigrationSql, onUndeliveredRevocation,
  createAppleSandboxLifecycle, createAppleSandboxPurchases, createAppleSandboxReconciliation } from '../../src/purchases/index.js';
import { onUndeliveredExpiry } from '../../src/purchases/undelivered-expiry.js';
import { AppleProofError, type AppleSandboxConfiguration, type VerifiedAppleTransaction } from '../../src/purchases/types.js';
import type { AppleReconciliationVerifier, PurchaseOwner, PurchaseOwnerWriter, PurchaseBackgroundWriter } from '../../src/purchases/reconciliation.types.js';

const accountA = '11111111-1111-4111-8111-111111111111';
const accountB = '22222222-2222-4222-8222-222222222222';
const now = 1_790_000_000_000;
const config: AppleSandboxConfiguration = { bundleId: 'com.form.test', products: [
  { productId: 'form.plus.month', type: 'Auto-Renewable Subscription', entitlement: 'form_plus' },
] };
const owner: PurchaseOwner = { accountId: accountA, appAccountToken: accountA, originalTransactionId: '10000',
  bundleId: config.bundleId, environment: 'Sandbox' };
const actor: AccountContext = { accountId: accountA, authUserId: 'auth-a', sessionId: 'session-a', epoch: 1 };
function proof(overrides: Partial<VerifiedAppleTransaction> = {}): VerifiedAppleTransaction {
  return { transactionId: '10001', originalTransactionId: '10000', bundleId: config.bundleId, environment: 'Sandbox',
    productId: 'form.plus.month', type: 'Auto-Renewable Subscription', appAccountToken: accountA,
    inAppOwnershipType: 'PURCHASED', purchaseDate: now - 1000, signedDate: now, quantity: 1, expiresDate: now + 60_000, ...overrides };
}
function page(signedTransactions: string[], revision = 'revision-1', hasMore = false): HistoryResponse {
  return { bundleId: config.bundleId, environment: 'Sandbox', signedTransactions, revision, hasMore };
}
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(done => { resolve = done; });
  return { promise, resolve };
}
function count(db: Database.Database, table: string): number {
  return (db.prepare(`SELECT count(*) AS n FROM ${table}`).get() as { n: number }).n;
}

function proofs() {
  // Synthetic claims are deliberately not Apple-valid signed fixtures. The verifier performs no I/O.
  const transactions = new Map<string, VerifiedAppleTransaction | Error>();
  const notifications = new Map<string, ResponseBodyV2DecodedPayload>();
  const renewals = new Map<string, JWSRenewalInfoDecodedPayload>();
  const counters = { notification: 0, renewal: 0, transaction: 0, history: 0 };
  let beforeTransaction: (() => Promise<void>) | undefined;
  const verifier: AppleReconciliationVerifier = {
    async verify(jws) {
      counters.transaction++;
      if (beforeTransaction) await beforeTransaction();
      const value = transactions.get(jws);
      if (!value) throw new AppleProofError('apple_signature_invalid');
      if (value instanceof Error) throw value;
      return { ...value };
    },
    async notification(jws) {
      counters.notification++;
      const value = notifications.get(jws);
      if (!value) throw new AppleProofError('apple_signature_invalid');
      return structuredClone(value);
    },
    async renewal(jws) {
      counters.renewal++;
      const value = renewals.get(jws);
      if (!value) throw new AppleProofError('apple_signature_invalid');
      return { ...value };
    },
  };
  const opaque = () => `synthetic.${Buffer.from(randomUUID()).toString('base64url')}.signature`;
  const transaction = (value: VerifiedAppleTransaction | Error = proof()) => {
    const jws = opaque(); transactions.set(jws, value); return jws;
  };
  const renewal = (overrides: Partial<JWSRenewalInfoDecodedPayload> = {}) => {
    const jws = opaque(); renewals.set(jws, { originalTransactionId: '10000', appAccountToken: accountA,
      productId: 'form.plus.month', environment: 'Sandbox', signedDate: now, ...overrides }); return jws;
  };
  const notification = (transactionJws?: string, renewalJws?: string, overrides: Partial<ResponseBodyV2DecodedPayload> = {}) => {
    const jws = opaque();
    notifications.set(jws, { notificationUUID: randomUUID(), version: '2.0', notificationType: 'DID_RENEW', signedDate: now,
      data: { bundleId: config.bundleId, environment: 'Sandbox',
        ...(transactionJws === undefined ? {} : { signedTransactionInfo: transactionJws }),
        ...(renewalJws === undefined ? {} : { signedRenewalInfo: renewalJws }) }, ...overrides });
    return jws;
  };
  return { verifier, transaction, renewal, notification, notifications, counters,
    beforeTransaction: (value: () => Promise<void>) => { beforeTransaction = value; } };
}

async function fixture(t: TestContext) {
  const db = new Database(':memory:');
  t.after(() => { if (db.open) db.close(); });
  db.pragma('foreign_keys=ON'); db.pragma('synchronous=FULL');
  db.exec('CREATE TABLE form_accounts(id TEXT PRIMARY KEY)');
  db.prepare('INSERT INTO form_accounts VALUES (?)').run(accountA);
  db.prepare('INSERT INTO form_accounts VALUES (?)').run(accountB);
  db.exec(applePurchaseMigrationSql);
  db.exec(applePurchaseReconciliationMigrationSql);
  const { verifier, transaction, renewal, notification, notifications, counters, beforeTransaction } = proofs();
  let current: AccountContext = { ...actor };
  let disabled = false;
  let inFrame = false;
  const assertActive = (candidate: AccountContext) => {
    if (disabled || JSON.stringify(candidate) !== JSON.stringify(current)) throw new DomainError(401, 'account_session_invalid');
  };
  const writer: PurchaseOwnerWriter = {
    lifecycle: { assertActive, withActiveWrite: (candidate, effect) => db.transaction(() => {
      assertActive(candidate); inFrame = true;
      try { const value = effect(); assertActive(candidate); return value; }
      finally { inFrame = false; }
    }).immediate() },
    assertWithinWrite: candidate => { assertActive(candidate); assert.ok(inFrame && db.inTransaction); },
    lifecycleStoreOptions: { assertRootWriter: candidate => { assert.equal(candidate, db); assert.ok(inFrame && db.inTransaction); } },
  };
  const background: PurchaseBackgroundWriter = { capture: bound => {
    const admittedEpoch = current.epoch;
    const assertCurrent = () => {
      if (disabled || bound.accountId !== current.accountId || admittedEpoch !== current.epoch)
        throw new DomainError(403, 'account_disabled');
    };
    return { assertCurrent, withWrite: effect => db.transaction(() => {
      assertCurrent(); inFrame = true;
      try { const value = effect(); assertCurrent(); return value; } finally { inFrame = false; }
    }).immediate(), assertWithinWrite: candidate => { assert.equal(candidate, db); assert.ok(inFrame && db.inTransaction); assertCurrent(); } };
  } };
  let fetch: (id: string, revision: string | null) => Promise<HistoryResponse> = async () => page([]);
  const history = { page: (id: string, revision: string | null) => { counters.history++; return fetch(id, revision); } };
  const ledger = new ApplePurchaseService(db, config, verifier, () => now);
  const initial = transaction();
  assert.equal((await ledger.deliver(accountA, { transactionId: '10001', productId: 'form.plus.month',
    jwsRepresentation: initial, idempotencyKey: 'initial' })).status, 'delivered');
  const build = (withBackground = true) => new ApplePurchaseReconciliation(db, config, verifier,
    { ownerWriter: writer, history, ...(withBackground ? { backgroundWriter: background } : {}) }, () => now);
  return { db, verifier, writer, background, ledger, transaction, renewal, notification, notifications, counters, build,
    service: build(), setFetch: (value: typeof fetch) => { fetch = value; },
    replaceActor: (value: AccountContext) => { current = { ...value }; }, disable: () => { disabled = true; },
    beforeTransaction };
}

test('unconfigured factory stays unavailable; configured runtime requires durable SQLite', async t => {
  const f = await fixture(t);
  const absent = createAppleSandboxReconciliation(f.db, undefined, { ownerWriter: f.writer });
  assert.equal((await absent.forOwner(actor).reconcileOwner(owner, { handle: randomUUID(), expectedPage: 0 })).status, 'unavailable');
  assert.equal((await absent.ingestNotification('unverified')).status, 'unavailable');
  assert.equal(count(f.db, 'apple_purchase_reconciliations'), 0);
  assert.throws(() => createAppleSandboxReconciliation(f.db, config, { ownerWriter: f.writer }), /durable SQLite/);
});

test('SDK adapter explicitly uses V2 with fixed parameters and the supplied original lineage', async () => {
  const calls: unknown[][] = [];
  const reader = createAppleHistoryReader({ getTransactionHistory: async (...args) => { calls.push(args); return page([]); } });
  await reader.page('10000', null); await reader.page('10000', 'cursor');
  assert.deepEqual(calls, [['10000', null, {}, GetTransactionHistoryVersion.V2], ['10000', 'cursor', {}, GetTransactionHistoryVersion.V2]]);
});

test('official adapter rejects malformed notification, renewal and transaction proofs', async () => {
  const verifier = createAppleSandboxReconciliationVerifier(config);
  for (const verify of [verifier.notification, verifier.renewal, verifier.verify])
    await assert.rejects(verify('unsigned.payload.signature'), AppleProofError);
});

test('missing background authority performs no verification or durable notification writes', async t => {
  const f = await fixture(t);
  assert.equal((await f.build(false).ingestNotification(f.notification(f.transaction()))).reason, 'purchase_background_writer_required');
  assert.equal(f.counters.notification, 0);
  assert.equal(count(f.db, 'apple_purchase_notifications'), 0);
});

test('renewal-only notification is verified evidence and cannot extend expiry or create a grant', async t => {
  const f = await fixture(t);
  const expired = f.transaction(proof({ signedDate: now + 1, expiresDate: now - 1 }));
  assert.equal((await f.service.ingestNotification(f.notification(expired))).status, 'observed');
  assert.deepEqual(f.ledger.entitlements(accountA).active, []);
  const result = await f.service.ingestNotification(f.notification(undefined, f.renewal({ gracePeriodExpiresDate: now + 500_000 })));
  assert.equal(result.reason, 'renewal_evidence_only');
  assert.equal(f.counters.renewal, 1);
  assert.deepEqual(f.ledger.entitlements(accountA).active, []);
  assert.equal(count(f.db, 'apple_purchase_grants'), 1);
  assert.equal(count(f.db, 'apple_purchase_deliveries'), 1);
});

test('nested notification and renewal proofs must match installed token, lineage, bundle and environment', async t => {
  const f = await fixture(t);
  for (const changed of [{ appAccountToken: accountB }, { originalTransactionId: '99999' }, { environment: 'Production' }]) {
    const result = await f.service.ingestNotification(f.notification(f.transaction(), f.renewal(changed)));
    assert.equal(result.status, 'rejected');
  }
  const foreign = await f.service.ingestNotification(f.notification(f.transaction(proof({ bundleId: 'com.foreign.app' }))));
  assert.equal(foreign.status, 'rejected');
  assert.equal(count(f.db, 'apple_purchase_notifications'), 0);
});

test('notification UUID and exact payload deduplicate, while changed bytes collide', async t => {
  const f = await fixture(t);
  const id = randomUUID();
  const signed = f.notification(f.transaction(proof({ transactionId: '10002' })), f.renewal(), { notificationUUID: id });
  const first = await f.service.ingestNotification(signed);
  assert.equal(first.status, 'observed');
  assert.deepEqual(await f.build().ingestNotification(signed), first);
  const collision = f.notification(f.transaction(), undefined, { notificationUUID: id });
  assert.equal((await f.service.ingestNotification(collision)).reason, 'apple_notification_collision');
  assert.equal(count(f.db, 'apple_purchase_notifications'), 1);
  assert.equal(count(f.db, 'apple_purchase_commands'), 1);
  assert.equal(count(f.db, 'apple_purchase_deliveries'), 1);
});

test('a verified notification cannot establish a previously unknown original owner', async t => {
  const f = await fixture(t);
  const result = await f.service.ingestNotification(f.notification(f.transaction(proof({ originalTransactionId: '90000', transactionId: '90001' }))));
  assert.equal(result.reason, 'apple_owner_mismatch');
  assert.equal(count(f.db, 'apple_purchase_owners'), 1);
  assert.equal(count(f.db, 'apple_purchase_notifications'), 0);
});

test('observed revocation and upgrade remain sticky; refund reversal is held without restoration', async t => {
  const f = await fixture(t);
  const revoked = f.transaction(proof({ revocationDate: now - 10 }));
  assert.equal((await f.service.ingestNotification(f.notification(revoked))).status, 'observed');
  const reversal = f.notification(f.transaction(proof({ signedDate: now + 1 })), undefined, { notificationType: 'REFUND_REVERSED' });
  assert.equal((await f.service.ingestNotification(reversal)).reason, 'apple_refund_reversal_policy_unavailable');
  f.setFetch(async () => page([f.transaction(proof({ signedDate: now + 2 }))]));
  assert.equal((await f.service.forOwner(actor).reconcileOwner(owner, { handle: randomUUID(), expectedPage: 0 })).status, 'complete');
  assert.deepEqual(f.ledger.entitlements(accountA).active, []);
  const upgraded = f.transaction(proof({ transactionId: '10002', isUpgraded: true }));
  await f.service.ingestNotification(f.notification(upgraded));
  await f.service.ingestNotification(f.notification(f.transaction(proof({ transactionId: '10002', signedDate: now + 3 }))));
  assert.deepEqual(f.ledger.entitlements(accountA).active, []);
  assert.throws(() => f.db.prepare('UPDATE apple_purchase_transactions SET revocation_date_ms=NULL WHERE transaction_id=?').run('10001'), /permanent_apple_purchase_revocation/);
});

test('bounded pages persist cursor and exact outcomes across service reconstruction without replay or native receipts', async t => {
  const f = await fixture(t);
  const next = f.transaction(proof({ transactionId: '10002' }));
  const observed: (string | null)[] = [];
  f.setFetch(async (id, revision) => { assert.equal(id, '10000'); observed.push(revision); return page([next], revision ? 'revision-2' : 'revision-1', !revision); });
  const handle = randomUUID();
  const first = await f.service.forOwner(actor).reconcileOwner(owner, { handle, expectedPage: 0 });
  assert.equal(first.status, 'pending');
  const resumed = f.build().forOwner(actor);
  assert.deepEqual(resumed.readReconciliation(handle), first);
  assert.deepEqual(await resumed.reconcileOwner(owner, { handle, expectedPage: 0 }), first);
  assert.equal(f.counters.history, 1);
  const last = await resumed.reconcileOwner(owner, { handle, expectedPage: 1 });
  assert.equal(last.status, 'complete');
  assert.deepEqual(observed, [null, 'revision-1']);
  assert.equal(count(f.db, 'apple_purchase_deliveries'), 1);
  assert.equal(count(f.db, 'apple_purchase_commands'), 1);
  assert.equal(count(f.db, 'apple_purchase_grants'), 2);
});

test('every customer-history item must match original token and lineage; mixed pages have no partial effects', async t => {
  const f = await fixture(t);
  for (const changed of [{ appAccountToken: accountB }, { originalTransactionId: '90000' }]) {
    f.setFetch(async () => page([f.transaction(proof({ transactionId: '10002' })), f.transaction(proof({ transactionId: '10003', ...changed }))]));
    const handle = randomUUID();
    const result = await f.service.forOwner(actor).reconcileOwner(owner, { handle, expectedPage: 0 });
    assert.equal(result.reason, 'apple_history_owner_mismatch');
    assert.deepEqual(f.service.forOwner(actor).readReconciliation(handle), result);
    assert.equal(count(f.db, 'apple_purchase_transactions'), 1);
  }
});

test('a later invalid product rolls back the whole verified page and commits a rejected outcome only', async t => {
  const f = await fixture(t);
  f.setFetch(async () => page([f.transaction(proof({ transactionId: '10002' })),
    f.transaction(proof({ transactionId: '10003', productId: 'not.configured' }))]));
  const handle = randomUUID();
  const result = await f.service.forOwner(actor).reconcileOwner(owner, { handle, expectedPage: 0 });
  assert.equal(result.reason, 'apple_product_not_allowed');
  assert.equal(result.transactions, 0);
  assert.equal(count(f.db, 'apple_purchase_transactions'), 1);
  assert.deepEqual(f.service.forOwner(actor).readReconciliation(handle), result);
});

test('verifier uncertainty retains no partial page and does not automatically retry', async t => {
  const f = await fixture(t);
  f.setFetch(async () => page([f.transaction(new AppleProofError('apple_verification_unavailable', true))]));
  const handle = randomUUID();
  assert.equal((await f.service.forOwner(actor).reconcileOwner(owner, { handle, expectedPage: 0 })).status, 'unknown');
  assert.equal(f.service.forOwner(actor).readReconciliation(handle), null);
  assert.equal(f.counters.history, 1);
  assert.equal(count(f.db, 'apple_purchase_transactions'), 1);
});

test('owner assertions and checkpoint/readback are isolated to the original account and four-coordinate actor', async t => {
  const f = await fixture(t);
  const bound = f.service.forOwner(actor);
  const handle = randomUUID();
  assert.equal((await bound.reconcileOwner({ ...owner, appAccountToken: accountB }, { handle, expectedPage: 0 })).status, 'rejected');
  assert.equal((await bound.reconcileOwner(owner, { handle, expectedPage: 1 })).reason, 'reconciliation_checkpoint_stale');
  await bound.reconcileOwner(owner, { handle, expectedPage: 0 });
  assert.equal((await bound.reconcileOwner({ ...owner, bundleId: 'com.foreign.app' }, { handle, expectedPage: 0 })).status, 'rejected');
  const other = { accountId: accountB, authUserId: 'auth-b', sessionId: 'session-b', epoch: 1 };
  f.replaceActor(other);
  assert.throws(() => bound.readReconciliation(handle), /account_session_invalid/);
  assert.equal(f.service.forOwner(other).readReconciliation(handle), null);
  const replaced = { ...actor, sessionId: 'replacement' };
  f.replaceActor(replaced);
  assert.throws(() => f.service.forOwner(replaced).readReconciliation(handle), /reconciliation_binding_mismatch/);
});

test('session replacement during fetch fences late state; mutating caller context cannot retarget a captured actor', async t => {
  const f = await fixture(t);
  const response = deferred<HistoryResponse>();
  f.setFetch(() => response.promise);
  const mutable = { ...actor };
  const bound = f.service.forOwner(mutable);
  const handle = randomUUID();
  const pending = bound.reconcileOwner(owner, { handle, expectedPage: 0 });
  mutable.sessionId = 'new-session'; f.replaceActor(mutable);
  response.resolve(page([f.transaction(proof({ transactionId: '10002' }))]));
  assert.equal((await pending).reason, 'account_session_invalid');
  assert.equal(count(f.db, 'apple_purchase_reconciliations'), 0);
  assert.equal(count(f.db, 'apple_purchase_transactions'), 1);
});

test('account disable during nested verification prevents all ledger and checkpoint writes', async t => {
  const f = await fixture(t);
  f.setFetch(async () => page([f.transaction(proof({ transactionId: '10002' }))]));
  f.beforeTransaction(async () => { f.disable(); });
  assert.equal((await f.service.forOwner(actor).reconcileOwner(owner, { handle: randomUUID(), expectedPage: 0 })).status, 'rejected');
  assert.equal(count(f.db, 'apple_purchase_transactions'), 1);
  assert.equal(count(f.db, 'apple_purchase_reconciliations'), 0);
});

test('page outcome storage failure atomically rolls back ledger and run and returns unknown', async t => {
  const f = await fixture(t);
  f.db.exec("CREATE TRIGGER fail_page BEFORE INSERT ON apple_purchase_reconciliation_pages BEGIN SELECT RAISE(ABORT, 'injected_page_failure'); END");
  f.setFetch(async () => page([f.transaction(proof({ transactionId: '10002' }))]));
  const handle = randomUUID();
  assert.equal((await f.service.forOwner(actor).reconcileOwner(owner, { handle, expectedPage: 0 })).status, 'unknown');
  assert.equal(count(f.db, 'apple_purchase_transactions'), 1);
  assert.equal(count(f.db, 'apple_purchase_reconciliations'), 0);
  assert.equal(f.service.forOwner(actor).readReconciliation(handle), null);
});

test('overlapping checkpoint requests cannot replace a committed page with different signed payloads', async t => {
  const f = await fixture(t);
  const firstResponse = deferred<HistoryResponse>();
  const secondResponse = deferred<HistoryResponse>();
  let calls = 0;
  f.setFetch(() => ++calls === 1 ? firstResponse.promise : secondResponse.promise);
  const bound = f.service.forOwner(actor);
  const checkpoint = { handle: randomUUID(), expectedPage: 0 };
  const first = bound.reconcileOwner(owner, checkpoint);
  const second = bound.reconcileOwner(owner, checkpoint);
  firstResponse.resolve(page([f.transaction(proof({ transactionId: '10002' }))]));
  assert.equal((await first).status, 'complete');
  secondResponse.resolve(page([f.transaction(proof({ transactionId: '10003' }))]));
  assert.equal((await second).reason, 'reconciliation_page_conflict');
  assert.equal(count(f.db, 'apple_purchase_transactions'), 2);
});

test('oversized pages, malformed envelope and stalled cursors are durably rejected without grants', async t => {
  const f = await fixture(t);
  for (const response of [page(Array.from({ length: 21 }, () => f.transaction())), { ...page([]), bundleId: 'com.foreign.app' },
    page([], 'cursor', true)]) {
    f.setFetch(async () => response);
    assert.equal((await f.service.forOwner(actor).reconcileOwner(owner, { handle: randomUUID(), expectedPage: 0 })).reason, 'apple_history_page_invalid');
  }
  f.setFetch(async () => page([f.transaction()], 'unchanged', true));
  const handle = randomUUID();
  await f.service.forOwner(actor).reconcileOwner(owner, { handle, expectedPage: 0 });
  assert.equal((await f.service.forOwner(actor).reconcileOwner(owner, { handle, expectedPage: 1 })).reason, 'apple_history_cursor_stalled');
  assert.equal(count(f.db, 'apple_purchase_grants'), 1);
});

test('background disable and notification outcome failure cannot leave partial observations', async t => {
  const f = await fixture(t);
  f.db.exec("CREATE TRIGGER fail_notification BEFORE INSERT ON apple_purchase_notifications BEGIN SELECT RAISE(ABORT, 'injected_notification_failure'); END");
  const signed = f.notification(f.transaction(proof({ transactionId: '10002' })));
  assert.equal((await f.service.ingestNotification(signed)).status, 'unknown');
  assert.equal(count(f.db, 'apple_purchase_transactions'), 1);
  f.disable();
  assert.equal((await f.service.ingestNotification(signed)).reason, 'account_disabled');
  assert.equal(count(f.db, 'apple_purchase_notifications'), 0);
});

test('a writer bound to another database cannot admit owner reconciliation effects', async t => {
  const f = await fixture(t);
  const foreign = new Database(':memory:'); t.after(() => foreign.close());
  const wrong: PurchaseOwnerWriter = { ...f.writer, lifecycleStoreOptions: {
    assertRootWriter: candidate => { if (candidate !== foreign) throw new DomainError(503, 'canonical_writer_unproved'); },
  } };
  const service = new ApplePurchaseReconciliation(f.db, config, f.verifier, {
    ownerWriter: wrong, history: { page: async () => page([f.transaction(proof({ transactionId: '10002' }))]) },
  }, () => now);
  assert.equal((await service.forOwner(actor).reconcileOwner(owner, { handle: randomUUID(), expectedPage: 0 })).reason, 'canonical_writer_unproved');
  assert.equal(count(f.db, 'apple_purchase_transactions'), 1);
});

const liveActor = { ...actor, epoch: 0 };
const original = { originalTransactionId: owner.originalTransactionId };
async function lifecycleFixture(t: TestContext, db = new Database(':memory:'), seed = true) {
  t.after(() => { if (db.open) db.close(); });
  db.pragma('foreign_keys=ON'); db.pragma('synchronous=FULL');
  db.exec(migrations[0]!.sql);
  db.exec(applePurchaseMigrationSql);
  db.exec(lifecycleMigration.sql);
  db.prepare('INSERT INTO "user" VALUES (?,?,?,?,?,?,?)').run(actor.authUserId, 'Synthetic', 'test@example.invalid', 0, null, now, now);
  db.prepare('INSERT INTO form_accounts VALUES (?,?,?)').run(accountA, actor.authUserId, new Date(now).toISOString());
  db.prepare('INSERT INTO session VALUES (?,?,?,?,?,?,?,?)')
    .run(actor.sessionId, Number.MAX_SAFE_INTEGER, 'synthetic', now, now, null, null, actor.authUserId);
  let suppressed = false;
  bindSuppressionAuthority(db, {
    currentSequence: () => suppressed ? 1 : 0, recordDisable: () => { throw new Error('unexpected suppression'); },
    lookup: id => suppressed && id === accountA ? { accountId: accountA, authUserId: actor.authUserId,
      epoch: 1, sequence: 1, requestId: 'synthetic', disabledAtMs: now } : null, reconcileRestore: () => 0,
  });
  const writer = createCanonicalAccountWriter(db);
  const f = proofs();
  const ledger = new ApplePurchaseService(db, config, f.verifier, () => now);
  const initial = { transactionId: '10001', productId: 'form.plus.month', jwsRepresentation: f.transaction(), idempotencyKey: 'initial' };
  if (seed) assert.equal((await ledger.deliver(accountA, initial, liveActor)).status, 'delivered');
  const compose = () => composeRestoreLifecycle(db, config, writer, { environment: 'Sandbox' }, f.verifier, () => now);
  const next = (changes: Partial<VerifiedAppleTransaction> = {}) => {
    const tx = { ...proof({ transactionId: '10002', purchaseDate: now - 100, ...changes }), subscriptionGroupIdentifier: '100' };
    return f.transaction(tx);
  };
  return { ...f, db, writer, ledger, initial, next, compose, lifecycle: compose(), suppress: () => { suppressed = true; } };
}

test('lifecycle requires a separate Sandbox selection, durable runtime and a bound account lifecycle', async t => {
  const f = await fixture(t);
  for (const service of [createAppleSandboxLifecycle(f.db, undefined, f.writer, { environment: 'Sandbox' }),
    createAppleSandboxLifecycle(f.db, config, f.writer)]) {
    assert.equal(await service.notification({ signedPayload: 'untrusted' }), 501);
    assert.deepEqual(await service.reconcile(actor, original), { status: 'unavailable' });
    assert.deepEqual(await service.reconcileKnown(actor), { status: 'unavailable' });
  }
  assert.throws(() => createAppleSandboxLifecycle(f.db, config, f.writer, { environment: 'Sandbox' }), /durable SQLite/);
  assert.throws(() => composeAppleLifecycle(f.db, config, f.writer, { environment: 'Sandbox' }, f.verifier), /apple_lifecycle_unavailable/);
});

test('unsupported types, contradictory status and unverified or unbound notifications have no authority', async t => {
  const f = await lifecycleFixture(t);
  const signedPayload = f.notification(f.next());
  assert.equal(await f.lifecycle.notification({ signedPayload, accountId: accountB }), 400);
  assert.equal(f.counters.notification, 0);
  for (const payload of [
    'unknown.payload.signature', f.notification('unknown.nested.signature'),
    f.notification(f.next(), undefined, { notificationType: 'FUTURE_TYPE' }),
    f.notification(f.next(), undefined, { subtype: 'FUTURE_SUBTYPE' }),
    f.notification(f.next(), undefined, { data: { bundleId: config.bundleId, environment: 'Sandbox', status: 5, signedTransactionInfo: f.next() } }),
    f.notification(f.next({ appAccountToken: accountB })), f.notification(f.next({ originalTransactionId: '789' })),
    f.notification(f.next(), f.renewal({ productId: 'another.product' })),
    f.notification(f.next(), undefined, { notificationType: 'REFUND' }),
    f.notification(undefined, f.renewal(), { notificationType: 'REVOKE' }),
    f.notification(f.next({ environment: 'Production' })),
  ]) assert.equal(await f.lifecycle.notification({ signedPayload: payload }), 400);
  const uncertain = f.notification(f.transaction(new AppleProofError('apple_verification_unavailable', true)));
  assert.equal(await f.lifecycle.notification({ signedPayload: uncertain }), 503);
  assert.equal(await f.lifecycle.notification({ signedPayload: f.notification(f.next(), undefined, { notificationType: 'REFUND_REVERSED' }) }), 503);
  assert.equal(count(f.db, 'apple_purchase_transactions'), 1);
  assert.equal(count(f.db, 'apple_purchase_grants'), 1);
  assert.equal(count(f.db, 'apple_purchase_observations'), 1);
  assert.deepEqual(await f.ledger.deliver(accountB, f.initial, liveActor), { status: 'rejected', code: 'account_context_mismatch' });
});

test('Sandbox notifications commit once without a session or native finish, and revoked latest periods block older access', async t => {
  const f = await lifecycleFixture(t);
  f.db.prepare('DELETE FROM session WHERE id=?').run(actor.sessionId);
  const notificationUUID = randomUUID();
  const signedPayload = f.notification(f.next(), f.renewal(), { notificationUUID });
  assert.equal(await f.lifecycle.notification({ signedPayload }), 200);
  assert.equal(await f.compose().notification({ signedPayload }), 200);
  const collision = f.notification(f.next(), undefined, { notificationUUID: notificationUUID.toUpperCase() });
  assert.equal(await f.lifecycle.notification({ signedPayload: collision }), 400);
  assert.deepEqual(f.db.prepare('SELECT result FROM command_receipts').all(), [{ result: '{"status":"observed"}' }]);
  assert.equal(count(f.db, 'apple_purchase_observations'), 2);
  assert.equal(count(f.db, 'apple_purchase_deliveries'), 1);
  assert.equal(count(f.db, 'apple_purchase_commands'), 1);
  assert.deepEqual(f.ledger.entitlements(accountA).grants.filter(g => g.active).map(g => g.sourceId), ['10002']);
  const refund = f.notification(f.next({ revocationDate: now }), undefined, { notificationType: 'REFUND' });
  assert.equal(await f.lifecycle.notification({ signedPayload: refund }), 200);
  assert.equal(await f.lifecycle.notification({ signedPayload }), 200);
  assert.deepEqual(f.ledger.entitlements(accountA).active, []);
  assert.equal(await f.lifecycle.notification({ signedPayload: f.notification(f.next({ signedDate: now + 1 })) }), 200);
  assert.deepEqual(f.ledger.entitlements(accountA).active, []);
  const fresh = f.notification(f.next({ transactionId: '10003', purchaseDate: now }));
  assert.equal(await f.lifecycle.notification({ signedPayload: fresh }), 200);
  assert.deepEqual(f.ledger.entitlements(accountA).active, ['form_plus']);
  const revoke = f.notification(f.next({ transactionId: '10003', purchaseDate: now, revocationDate: now }), undefined, { notificationType: 'REVOKE' });
  assert.equal(await f.lifecycle.notification({ signedPayload: revoke }), 200);
  assert.deepEqual(f.ledger.entitlements(accountA).active, []);
});

test('only an unambiguous current period for this bundle and allowlist can authorize access', async t => {
  const f = await lifecycleFixture(t);
  const otherBundle = new ApplePurchaseService(f.db, { ...config, bundleId: 'example.other' }, f.verifier, () => now);
  const otherProduct = new ApplePurchaseService(f.db, { ...config, products: [
    { productId: 'form.plus.year', type: 'Auto-Renewable Subscription', entitlement: 'form_plus' },
  ] }, f.verifier, () => now);
  assert.deepEqual(otherBundle.entitlements(accountA).active, []);
  assert.deepEqual(otherProduct.entitlements(accountA).active, []);
  const tied = f.notification(f.next({ purchaseDate: now - 1000 }));
  assert.equal(await f.lifecycle.notification({ signedPayload: tied }), 200);
  assert.deepEqual(f.ledger.entitlements(accountA).active, []);
  const settings = f.notification(f.next({ transactionId: '10003' }), f.renewal({ autoRenewStatus: 1 }),
    { notificationType: 'DID_CHANGE_RENEWAL_STATUS', subtype: 'AUTO_RENEW_ENABLED' });
  assert.equal(await f.lifecycle.notification({ signedPayload: settings }), 200);
  assert.deepEqual(f.ledger.entitlements(accountA).active, []);
  assert.equal(count(f.db, 'apple_purchase_transactions'), 2);
});

test('a renewal announced before its period starts keeps the current period, then takes over with no gap', async t => {
  for (const lead of [30_000, 8 * 3_600_000]) {
    const f = await lifecycleFixture(t, undefined, false);
    const start = now + lead, end = start + 60_000;
    const current = f.transaction(proof({ expiresDate: start }));
    assert.equal((await f.ledger.deliver(accountA, { ...f.initial, jwsRepresentation: current }, liveActor)).status, 'delivered');
    const renewal = f.next({ purchaseDate: start, expiresDate: end });
    assert.equal(await f.lifecycle.notification({ signedPayload: f.notification(renewal, f.renewal()) }), 200, `renewal ${lead} ms early`);
    const delivery = { ...f.initial, transactionId: '10002', jwsRepresentation: renewal, idempotencyKey: 'renewal' };
    assert.equal((await f.ledger.deliver(accountA, delivery, liveActor)).status, 'delivered');
    const active = (at: number) => new ApplePurchaseService(f.db, config, f.verifier, () => at).entitlements(accountA)
      .grants.filter(grant => grant.active).map(grant => grant.sourceId);
    assert.deepEqual(active(now), ['10001']);
    assert.deepEqual(active(start - 1), ['10001']);
    assert.deepEqual(active(start), ['10002']);
    assert.deepEqual(active(end), []);
  }
});

test('refunding a renewal before it starts leaves the current paid period and never starts the refunded one', async t => {
  const f = await lifecycleFixture(t);
  const start = now + 60_000;
  const renewal = { purchaseDate: start, expiresDate: start + 60_000 };
  assert.equal(await f.lifecycle.notification({ signedPayload: f.notification(f.next(renewal)) }), 200);
  const refund = f.notification(f.next({ ...renewal, revocationDate: now }), undefined, { notificationType: 'REFUND' });
  assert.equal(await f.lifecycle.notification({ signedPayload: refund }), 200);
  assert.deepEqual(f.ledger.entitlements(accountA).active, ['form_plus']);
  assert.deepEqual(new ApplePurchaseService(f.db, config, f.verifier, () => start).entitlements(accountA).active, []);
});

test('runtime storage failure rolls back the observation, and suppression during verification blocks redelivery', async t => {
  const f = await lifecycleFixture(t);
  const signedPayload = f.notification(f.next());
  f.db.exec("CREATE TRIGGER reject_receipt BEFORE INSERT ON command_receipts BEGIN SELECT RAISE(ABORT,'synthetic failure'); END");
  assert.equal(await f.lifecycle.notification({ signedPayload }), 503);
  assert.equal(count(f.db, 'apple_purchase_transactions'), 1);
  f.beforeTransaction(async () => f.suppress());
  assert.equal(await f.lifecycle.notification({ signedPayload }), 400);
  assert.equal(count(f.db, 'command_receipts'), 0);
  assert.equal(count(f.db, 'apple_purchase_observations'), 1);
});

test('status reconciliation uses only the verified bound pair and never converts unknown or grace into access', async t => {
  const f = await lifecycleFixture(t);
  const appAppleId = 42;
  let status = 1, transaction = f.next(), renewal = f.renewal({ autoRenewStatus: 1 });
  let offline = false, calls = 0;
  const lifecycle = composeAppleLifecycle(f.db, config, f.writer, { environment: 'Sandbox', status: { appAppleId, client: {
    async getAllSubscriptionStatuses(id) {
      calls++; assert.equal(id, original.originalTransactionId);
      if (offline) throw new Error('synthetic transport error');
      return { appAppleId, bundleId: config.bundleId, environment: 'Sandbox', data: [{ subscriptionGroupIdentifier: '100',
        lastTransactions: [{ ...original, status, signedTransactionInfo: transaction, signedRenewalInfo: renewal }] }] };
    },
  } } }, f.verifier, () => now);
  const refresh = () => lifecycle.reconcile(liveActor, original);
  assert.deepEqual(await f.lifecycle.reconcile(liveActor, original), { status: 'unavailable' });
  assert.deepEqual(await lifecycle.reconcile(liveActor, { ...original, paid: true }), { status: 'rejected' });
  assert.deepEqual(await lifecycle.reconcile({ ...liveActor, accountId: accountB }, original), { status: 'rejected' });
  assert.equal(calls, 0);
  const expired = f.notification(f.transaction(proof({ signedDate: now + 1, expiresDate: now - 1 })), undefined, { notificationType: 'EXPIRED' });
  assert.equal(await f.lifecycle.notification({ signedPayload: expired }), 200);
  for (status of [4, 5, 99]) assert.deepEqual(await refresh(), { status: 'rejected' });
  status = 1; offline = true;
  assert.deepEqual(await refresh(), { status: 'unknown' });
  offline = false; renewal = f.renewal({ autoRenewStatus: 1, appAccountToken: accountB });
  assert.deepEqual(await refresh(), { status: 'rejected' });
  assert.deepEqual(f.ledger.entitlements(accountA).active, []);
  renewal = f.renewal({ autoRenewStatus: 1 });
  assert.deepEqual(await refresh(), { status: 'observed' });
  assert.deepEqual(f.ledger.entitlements(accountA).active, ['form_plus']);
  status = 5; transaction = f.next({ revocationDate: now });
  assert.deepEqual(await refresh(), { status: 'observed' });
  assert.deepEqual(f.ledger.entitlements(accountA).active, []);
  status = 1; transaction = f.next({ transactionId: '10003', purchaseDate: now });
  f.beforeTransaction(async () => { f.db.prepare('DELETE FROM session WHERE id=?').run(actor.sessionId); });
  assert.deepEqual(await refresh(), { status: 'rejected' });
  assert.equal(count(f.db, 'apple_purchase_transactions'), 2);
  assert.equal(count(f.db, 'apple_purchase_deliveries'), 1);
});

function refundStore(t: TestContext) {
  const parent = fileURLToPath(new URL('../../../tests/purchases/.scratch/', import.meta.url));
  mkdirSync(parent, { recursive: true, mode: 0o700 });
  const root = mkdtempSync(join(parent, 'refund-'));
  const handles: Database.Database[] = [];
  const cleanup = () => {
    for (const db of handles) if (db.open) db.close();
    rmSync(root, { recursive: true });
  };
  const interrupt = () => { cleanup(); process.exit(130); };
  const terminate = () => { cleanup(); process.exit(143); };
  process.once('SIGINT', interrupt); process.once('SIGTERM', terminate);
  t.after(() => { process.off('SIGINT', interrupt); process.off('SIGTERM', terminate); cleanup(); });
  return () => {
    const db = new Database(join(root, 'refund.sqlite'));
    handles.push(db);
    db.pragma('foreign_keys=ON'); db.pragma('synchronous=FULL');
    return db;
  };
}

test('expired status retains retry and grace across restart until a newer signed terminal pair for that transaction', async t => {
  const open = refundStore(t);
  const f = await lifecycleFixture(t, open());
  const authority = suppressionAuthority(f.db);
  const signedTransactionInfo = f.next({ transactionId: f.initial.transactionId, purchaseDate: now - 1000,
    signedDate: now + 1, expiresDate: now - 1 });
  const refresh = (db: Database.Database, status: number, signedDate: number, changes: Partial<JWSRenewalInfoDecodedPayload> = {}) =>
    composeRestoreLifecycle(db, config, createCanonicalAccountWriter(db), { environment: 'Sandbox', status: { appAppleId: 42, client: {
      async getAllSubscriptionStatuses() {
        return { appAppleId: 42, bundleId: config.bundleId, environment: 'Sandbox', data: [{ subscriptionGroupIdentifier: '100',
          lastTransactions: [{ ...original, status, signedTransactionInfo,
            signedRenewalInfo: f.renewal({ autoRenewStatus: 1, signedDate, ...changes }) }] }] };
      },
    } } }, f.verifier, () => now + 1000).reconcile(liveActor, original);
  const observed = { status: 'observed' };
  f.db.exec(`CREATE TRIGGER ignore_billing BEFORE INSERT ON command_receipts WHEN NEW.operation='apple.subscription-billing.v1'
    BEGIN SELECT RAISE(IGNORE); END`);
  assert.deepEqual(await refresh(f.db, 3, now + 3), { status: 'unknown' });
  assert.deepEqual(f.ledger.entitlements(accountA).active, ['form_plus']);
  f.db.exec('DROP TRIGGER ignore_billing');
  assert.deepEqual(await refresh(f.db, 3, now + 3), observed);
  assert.deepEqual(f.ledger.entitlements(accountA).active, []);
  assert.equal(appleBillingPending(f.db, accountA), true);
  assert.equal(appleBillingPending(f.db, accountB), false);
  f.db.close();

  const db = open();
  bindSuppressionAuthority(db, authority);
  assert.equal(appleBillingPending(db, accountA), true);
  const ended = { autoRenewStatus: 0, isInBillingRetryPeriod: false };
  for (const signedDate of [now + 2, now + 3]) {
    assert.deepEqual(await refresh(db, 2, signedDate, ended), observed);
    assert.equal(appleBillingPending(db, accountA), true);
  }
  assert.deepEqual(await refresh(db, 2, now + 4, { ...ended, appAccountToken: accountB }), { status: 'rejected' });
  assert.deepEqual(await refresh(db, 2, now + 4), observed);
  assert.equal(appleBillingPending(db, accountA), true);
  assert.deepEqual(await refresh(db, 2, now + 5, ended), observed);
  assert.deepEqual(await refresh(db, 3, now + 3), observed);
  assert.equal(appleBillingPending(db, accountA), false);
  let signed = now + 10;
  for (const [status, changes] of [[4, {}], [2, { isInBillingRetryPeriod: true }], [2, { gracePeriodExpiresDate: now + 500 }]] as const) {
    assert.deepEqual(await refresh(db, status, signed, changes), observed);
    assert.equal(appleBillingPending(db, accountA), true);
    assert.deepEqual(await refresh(db, 2, signed + 1, ended), observed);
    assert.equal(appleBillingPending(db, accountA), false);
    signed += 2;
  }
  assert.deepEqual(new ApplePurchaseService(db, config, f.verifier, () => now + 1000).entitlements(accountA).active, []);
  assert.equal(count(db, 'apple_purchase_deliveries'), 1);
  assert.equal(count(db, 'apple_purchase_commands'), 1);
  assert.deepEqual(db.prepare('SELECT DISTINCT result FROM command_receipts').all(), [{ result: '{"status":"observed"}' }]);
});

test('verified failure and grace exit hold billing without access, independent of arrival order or other transactions', async t => {
  const open = refundStore(t);
  const f = await lifecycleFixture(t, open());
  const authority = suppressionAuthority(f.db);
  const tx = f.next({ expiresDate: now - 1 });
  const failed = f.notification(tx, undefined, { notificationType: 'DID_FAIL_TO_RENEW', subtype: 'GRACE_PERIOD' });
  const graceEnded = f.notification(tx, undefined, { notificationType: 'GRACE_PERIOD_EXPIRED', signedDate: now + 3 });
  const expired = (jws: string, signedDate: number) => f.notification(jws, undefined,
    { notificationType: 'EXPIRED', subtype: 'BILLING_RETRY', signedDate });
  assert.equal(await f.lifecycle.notification({ signedPayload: failed }), 200);
  assert.equal(appleBillingPending(f.db, accountA), true);
  assert.deepEqual(f.ledger.entitlements(accountA).active, []);
  assert.equal(await f.lifecycle.notification({ signedPayload: expired(tx, now + 2) }), 200);
  assert.equal(appleBillingPending(f.db, accountA), false);
  assert.equal(await f.lifecycle.notification({ signedPayload: graceEnded }), 200);
  assert.equal(appleBillingPending(f.db, accountA), true);
  f.db.close();

  const db = open();
  bindSuppressionAuthority(db, authority);
  const lifecycle = composeRestoreLifecycle(db, config, createCanonicalAccountWriter(db), { environment: 'Sandbox' }, f.verifier, () => now + 100);
  const notify = (signedPayload: string) => lifecycle.notification({ signedPayload });
  assert.equal(appleBillingPending(db, accountA), true);
  assert.equal(await notify(expired(tx, now + 1)), 200);
  assert.equal(await notify(expired(f.next({ transactionId: '10003', expiresDate: now - 1 }), now + 4)), 200);
  assert.equal(await notify(expired(f.next({ purchaseDate: now - 10, expiresDate: now - 1 }), now + 4)), 400);
  assert.equal(await notify(f.notification(undefined, f.renewal({ autoRenewStatus: 0 }),
    { notificationType: 'DID_CHANGE_RENEWAL_STATUS', subtype: 'AUTO_RENEW_DISABLED', signedDate: now + 5 })), 200);
  assert.equal(appleBillingPending(db, accountA), true);
  assert.equal(await notify(expired(tx, now + 6)), 200);
  assert.equal(await notify(graceEnded), 200);
  assert.equal(await notify(failed), 200);
  assert.equal(appleBillingPending(db, accountA), false);
  const retry = f.notification(tx, f.renewal({ isInBillingRetryPeriod: true, signedDate: now + 7 }),
    { notificationType: 'DID_CHANGE_RENEWAL_STATUS', signedDate: now + 7 });
  assert.equal(await notify(retry), 200);
  assert.equal(appleBillingPending(db, accountA), true);
  const refund = f.notification(f.next({ expiresDate: now - 1, revocationDate: now }), undefined, { notificationType: 'REFUND' });
  assert.equal(await notify(refund), 200);
  assert.equal(await notify(retry), 200);
  assert.equal(appleBillingPending(db, accountA), false);
  assert.equal(count(db, 'apple_purchase_deliveries'), 1);
  assert.equal(count(db, 'apple_purchase_grants'), 1);
});

test('renewal-only settings retain signed retry and grace without installing an owner, period or grant', async t => {
  const open = refundStore(t);
  const f = await lifecycleFixture(t, open(), false);
  const authority = suppressionAuthority(f.db);
  const end = now + 60_000;
  t.mock.method(Date, 'now', () => end + 100);
  const lifecycle = (db: Database.Database) => composeAppleLifecycle(db, config, createCanonicalAccountWriter(db),
    { environment: 'Sandbox' }, f.verifier, Date.now);
  const settings = (signedDate: number, changes: Partial<JWSRenewalInfoDecodedPayload>, status?: number) =>
    f.notification(undefined, undefined, { signedDate, notificationType: status === undefined
      ? 'DID_CHANGE_RENEWAL_STATUS' : 'DID_CHANGE_RENEWAL_PREF', data: {
        bundleId: config.bundleId, environment: 'Sandbox', signedRenewalInfo: f.renewal({ signedDate, ...changes }),
        ...(status === undefined ? {} : { status }),
      } });
  const retry = settings(end + 1, { isInBillingRetryPeriod: true });
  const first = lifecycle(f.db);
  assert.equal(await first.notification({ signedPayload: retry }), 400);
  assert.equal(count(f.db, 'apple_purchase_owners'), 0);
  assert.equal(count(f.db, 'command_receipts'), 0);
  assert.equal((await f.ledger.deliver(accountA, f.initial, liveActor)).status, 'delivered');
  for (const invalid of [{ originalTransactionId: '20000' }, { appAccountToken: accountB }, { environment: 'Production' },
    { productId: 'unknown' }, { signedDate: -1 }, { gracePeriodExpiresDate: 1.5 },
    { isInBillingRetryPeriod: 'true' as unknown as boolean }]) {
    assert.equal(await first.notification({ signedPayload: settings(end + 1, { isInBillingRetryPeriod: true, ...invalid }) }), 400);
  }
  assert.equal(appleBillingPending(f.db, accountA), false);
  f.db.exec(`CREATE TRIGGER ignore_settings BEFORE INSERT ON command_receipts WHEN NEW.operation='apple.subscription-billing.v1'
    BEGIN SELECT RAISE(IGNORE); END`);
  assert.equal(await first.notification({ signedPayload: retry }), 503);
  assert.equal(count(f.db, 'command_receipts'), 0);
  f.db.exec('DROP TRIGGER ignore_settings');
  assert.equal(await first.notification({ signedPayload: retry }), 200);
  assert.equal(appleBillingPending(f.db, accountA), true);
  assert.equal(appleBillingPending(f.db, accountB), false);
  f.db.close();

  const db = open();
  bindSuppressionAuthority(db, authority);
  const restored = lifecycle(db);
  const notify = (signedPayload: string) => restored.notification({ signedPayload });
  const apple = createAppleSandboxPurchases(db, config);
  const channel = () => appleChannel(db, apple, accountA);
  assert.equal(channel(), 'unknown');
  assert.equal(await notify(retry), 200);
  assert.equal(count(db, 'command_receipts'), 2);
  assert.equal(count(db, 'apple_purchase_owners'), 1);
  assert.equal(count(db, 'apple_purchase_transactions'), 1);
  assert.equal(count(db, 'apple_purchase_observations'), 1);
  assert.equal(count(db, 'apple_purchase_grants'), 1);
  assert.equal(count(db, 'apple_purchase_deliveries'), 1);
  const expired = (signedDate: number) => f.notification(f.initial.jwsRepresentation, undefined,
    { notificationType: 'EXPIRED', signedDate });
  assert.equal(await notify(settings(end + 2, { autoRenewStatus: 0, isInBillingRetryPeriod: false })), 200);
  assert.equal(await notify(expired(end + 1)), 200);
  assert.equal(channel(), 'unknown');
  assert.equal(await notify(expired(end + 3)), 200);
  assert.equal(channel(), 'none');

  // The grace date has already passed at ingestion. It was still pending at signing.
  for (const [index, payload] of [settings(end + 4, { gracePeriodExpiresDate: end + 5 }),
    settings(end + 6, {}, 3), settings(end + 8, {}, 4)].entries()) {
    assert.equal(await notify(payload), 200);
    assert.equal(channel(), 'unknown');
    assert.equal(await notify(expired(end + 5 + index * 2)), 200);
    assert.equal(channel(), 'none');
  }
  // A subsequently learned period cannot steal the earlier settings hold on replay.
  assert.equal(await notify(f.notification(f.next({ purchaseDate: end, signedDate: end + 1, expiresDate: end + 2 }),
    undefined, { notificationType: 'EXPIRED', signedDate: end + 2 })), 200);
  const receipts = count(db, 'command_receipts');
  assert.equal(await notify(retry), 200);
  assert.equal(count(db, 'command_receipts'), receipts);
  assert.equal(channel(), 'none');
});

test('only verified billing recovery followed by expiry of that successor releases checkout across restart and replay', async t => {
  const open = refundStore(t);
  const f = await lifecycleFixture(t, open());
  const authority = suppressionAuthority(f.db);
  const end = now + 60_000;
  let clock = end + 10;
  t.mock.method(Date, 'now', () => clock);
  const lifecycle = (db: Database.Database) => composeAppleLifecycle(db, config, createCanonicalAccountWriter(db),
    { environment: 'Sandbox' }, f.verifier, Date.now);
  const old = f.notification(f.initial.jwsRepresentation, undefined,
    { notificationType: 'DID_FAIL_TO_RENEW', signedDate: end + 1 });
  const successor = f.next({ purchaseDate: end + 5, signedDate: end + 6, expiresDate: end + 20 });
  const recovery = f.notification(successor, undefined, { subtype: 'BILLING_RECOVERY', signedDate: end + 7 });
  const expired = f.notification(successor, undefined, { notificationType: 'EXPIRED', signedDate: end + 21 });
  const first = lifecycle(f.db);
  assert.equal(await first.notification({ signedPayload: old }), 200);
  for (const invalid of [undefined, 'unknown.signature', f.next({ appAccountToken: accountB }), f.next({ quantity: 2 })]) {
    const signedPayload = f.notification(invalid, f.renewal(), { subtype: 'BILLING_RECOVERY', signedDate: end + 7 });
    assert.equal(await first.notification({ signedPayload }), 400);
  }
  assert.equal(appleBillingPending(f.db, accountA), true);
  assert.equal(count(f.db, 'apple_purchase_transactions'), 1);
  assert.equal(await first.notification({ signedPayload: recovery }), 200);
  assert.equal(await first.notification({ signedPayload: recovery }), 200);
  assert.equal(appleChannel(f.db, createAppleSandboxPurchases(f.db, config), accountA), 'apple');
  f.db.close();

  clock = end + 30;
  const db = open();
  bindSuppressionAuthority(db, authority);
  const restored = lifecycle(db);
  const apple = createAppleSandboxPurchases(db, config);
  assert.equal(appleChannel(db, apple, accountA), 'unknown');
  assert.equal(await restored.notification({ signedPayload: expired }), 200);
  assert.equal(appleChannel(db, apple, accountA), 'none');
  const receipts = count(db, 'command_receipts');
  for (const signedPayload of [expired, old, recovery]) assert.equal(await restored.notification({ signedPayload }), 200);
  assert.equal(count(db, 'command_receipts'), receipts);
  assert.equal(count(db, 'apple_purchase_deliveries'), 1);
  assert.equal(count(db, 'apple_purchase_commands'), 1);
  db.close();
  const reopened = open();
  bindSuppressionAuthority(reopened, authority);
  assert.equal(appleBillingPending(reopened, accountA), false);
  const recoveryId = f.notifications.get(recovery)!.notificationUUID!;
  reopened.exec('SAVEPOINT missing_proof');
  reopened.prepare("DELETE FROM command_receipts WHERE operation='apple.notification.v2' AND key=?").run(recoveryId);
  assert.equal(appleBillingPending(reopened, accountA), true);
  reopened.exec('ROLLBACK TO missing_proof; RELEASE missing_proof');
  assert.equal(appleBillingPending(reopened, accountA), false);
  const newer = f.notification(f.initial.jwsRepresentation, undefined,
    { notificationType: 'DID_FAIL_TO_RENEW', signedDate: end + 8 });
  assert.equal(await lifecycle(reopened).notification({ signedPayload: newer }), 200);
  assert.equal(appleBillingPending(reopened, accountA), true);
});

test('a different period, missing recovery, ties, stale or contradictory proofs cannot retire a retry', async t => {
  const end = now + 60_000;
  for (const scenario of ['ordinary', 'stale', 'tied', 'same purchase', 'ambiguous purchase', 'ambiguous recovery', 'conflict',
    'retry', 'foreign', 'wrong expiry', 'early expiry', 'reversed']) {
    const f = await lifecycleFixture(t);
    const lifecycle = composeAppleLifecycle(f.db, config, f.writer, { environment: 'Sandbox' }, f.verifier, () => end + 100);
    const notify = (signedPayload: string) => lifecycle.notification({ signedPayload });
    const prior = f.notification(f.initial.jwsRepresentation, undefined, { notificationType: 'DID_FAIL_TO_RENEW', signedDate: end + 10 });
    assert.equal(await notify(prior), 200);
    const originalTransactionId = scenario === 'foreign' ? '20000' : owner.originalTransactionId;
    if (scenario === 'foreign') {
      const jwsRepresentation = f.transaction(proof({ originalTransactionId, transactionId: '20001' }));
      assert.equal((await f.ledger.deliver(accountA, { ...f.initial, transactionId: '20001', jwsRepresentation,
        idempotencyKey: 'another-lineage' }, liveActor)).status, 'delivered');
    }
    const signedDate = scenario === 'stale' ? end + 9 : scenario === 'tied' ? end + 10 : end + 15;
    const period = { originalTransactionId, purchaseDate: scenario === 'same purchase' ? now - 1000 : signedDate - 2,
      signedDate: signedDate - 1, expiresDate: end + 30 };
    const successor = f.next(period);
    const recovery = f.notification(successor, scenario === 'retry' ? f.renewal({ signedDate, isInBillingRetryPeriod: true }) : undefined,
      { signedDate, ...(scenario === 'ordinary' ? {} : { subtype: 'BILLING_RECOVERY' }) });
    const terminalTx = scenario === 'conflict' ? f.next({ ...period, expiresDate: end + 29 })
      : scenario === 'wrong expiry' ? f.next({ transactionId: '10003', purchaseDate: end + 30,
        signedDate: end + 31, expiresDate: end + 32 }) : successor;
    const terminal = f.notification(terminalTx, undefined,
      { notificationType: 'EXPIRED', signedDate: scenario === 'early expiry' ? signedDate : end + 33 });
    if (scenario === 'ambiguous purchase')
      assert.equal(await notify(f.notification(f.next({ ...period, transactionId: '10003' }), undefined,
        { notificationType: 'EXPIRED', signedDate: end + 31 })), 200);
    if (scenario === 'ambiguous recovery')
      assert.equal(await notify(f.notification(f.next({ ...period, transactionId: '10003', purchaseDate: signedDate - 1 }),
        undefined, { subtype: 'BILLING_RECOVERY', signedDate })), 200);
    const reversed = scenario === 'reversed';
    assert.equal(await notify(reversed ? terminal : recovery), 200, scenario);
    assert.equal(appleBillingPending(f.db, accountA), true, scenario);
    assert.equal(await notify(reversed ? recovery : terminal), 200, scenario);
    assert.equal(appleBillingPending(f.db, accountA), !reversed, scenario);
  }
});

test('a pre-owner refund correlates only a verified matching delivery, once across restart, without ownership or finish', async t => {
  t.mock.method(Date, 'now', () => now + 1);
  const open = refundStore(t);
  const f = await lifecycleFixture(t, open(), false);
  const authority = suppressionAuthority(f.db);
  const incoming = deferred<VerifiedAppleTransaction>();
  const ledger = new ApplePurchaseService(f.db, config, { verify: () => incoming.promise }, () => now,
    runtimeRevocationGuard(f.db, config.bundleId));
  const evidence: unknown[] = [];
  const first = ledger.deliver(accountA, f.initial, liveActor, undefined, onUndeliveredRevocation(f.db, accountA,
    config.bundleId, f.initial, item => {
      assert.equal(f.db.inTransaction, true);
      evidence.push(item);
      return true;
    }));
  const refund = f.notification(f.transaction(proof({ revocationDate: now })), undefined, { notificationType: 'REFUND' });
  assert.equal(await f.lifecycle.notification({ signedPayload: refund }), 200);
  incoming.resolve(proof());
  const rejected = { status: 'rejected', code: 'apple_revoked' };
  assert.deepEqual(await first, rejected);
  assert.deepEqual(evidence, [{ accountId: accountA, transactionId: f.initial.transactionId, productId: f.initial.productId,
    purchaseDateMs: now - 1000, expiresDateMs: now + 60_000, reason: 'apple_revoked' }]);
  f.db.close();

  const db = open();
  bindSuppressionAuthority(db, authority);
  const restarted = new ApplePurchaseService(db, config, f.verifier, () => now + 1, runtimeRevocationGuard(db, config.bundleId));
  for (const request of [f.initial, { ...f.initial, jwsRepresentation: f.transaction(proof({ signedDate: now + 1 })) }]) {
    const handler = onUndeliveredRevocation(db, accountA, config.bundleId, request, item => { evidence.push(item); return true; });
    assert.deepEqual(await restarted.deliver(accountA, request, liveActor, undefined, handler), rejected);
    assert.deepEqual(recoverAppleReceipt(db, liveActor, request, config.bundleId),
      { status: 'rejected', code: 'purchase_receipt_not_found' });
  }
  assert.equal(evidence.length, 1);
  assert.deepEqual(restarted.entitlements(accountA), { grants: [], active: [] });
  for (const table of ['owners', 'transactions', 'grants', 'observations', 'commands', 'deliveries'])
    assert.equal(count(db, 'apple_purchase_' + table), 0);
});

test('pre-owner refund requires the matching signed period, active actor and an atomic reservation write', async t => {
  t.mock.method(Date, 'now', () => now);
  const open = refundStore(t);
  const f = await lifecycleFixture(t, open(), false);
  const authority = suppressionAuthority(f.db);
  const signedPayload = f.notification(f.transaction(proof({ revocationDate: now })), undefined, { notificationType: 'REFUND' });
  assert.equal(await f.lifecycle.notification({ signedPayload }), 200);
  f.db.close();

  const db = open();
  bindSuppressionAuthority(db, authority);
  const selection = { ...config, products: [...config.products, { ...config.products[0]!, productId: 'form.plus.year' }] };
  const ledger = new ApplePurchaseService(db, selection, f.verifier, () => now, runtimeRevocationGuard(db, config.bundleId));
  let calls = 0;
  const track = () => { calls++; };
  for (const tx of [proof({ originalTransactionId: '90000' }), proof({ purchaseDate: now - 999 }),
    proof({ productId: 'form.plus.year' }), proof({ appAccountToken: accountB }), proof({ bundleId: 'com.form.other' }),
    proof({ environment: 'Production' }), proof({ isUpgraded: true })]) {
    const request = { ...f.initial, productId: tx.productId, jwsRepresentation: f.transaction(tx) };
    assert.equal((await ledger.deliver(accountA, request, liveActor, undefined, track)).status, 'rejected');
  }
  assert.equal((await ledger.deliver(accountA, { ...f.initial, jwsRepresentation: 'unknown.nested.signature' },
    liveActor, undefined, track)).status, 'rejected');
  assert.equal((await ledger.deliver(accountA, f.initial, { ...liveActor, epoch: 1 }, undefined, track)).status, 'rejected');
  const rejected = { status: 'rejected', code: 'apple_revoked' };
  assert.deepEqual(await ledger.deliver(accountA, f.initial, undefined, undefined, track), rejected);
  db.prepare("DELETE FROM command_receipts WHERE operation='apple.subscription-period.v1'").run();
  assert.deepEqual(await ledger.deliver(accountA, f.initial, liveActor, undefined, track), rejected);
  assert.equal(calls, 0);
  const lifecycle = composeRestoreLifecycle(db, config, createCanonicalAccountWriter(db), { environment: 'Sandbox' }, f.verifier, () => now);
  assert.equal(await lifecycle.notification({ signedPayload }), 200);
  const deliver = (resolve: () => boolean) => ledger.deliver(accountA, f.initial, liveActor, undefined,
    onUndeliveredRevocation(db, accountA, config.bundleId, f.initial, resolve));
  assert.deepEqual(await deliver(() => false), rejected);
  db.exec(`CREATE TRIGGER reject_resolution BEFORE INSERT ON command_receipts
    WHEN NEW.operation='apple.checkout.undelivered-revocation.v1' BEGIN SELECT RAISE(IGNORE); END`);
  assert.deepEqual(await deliver(() => {
    db.prepare('UPDATE session SET expiresAt=? WHERE id=?').run(Number.MAX_SAFE_INTEGER - 1, liveActor.sessionId);
    return true;
  }), { status: 'unknown', code: 'purchase_storage_effect_unknown' });
  assert.deepEqual(db.prepare('SELECT expiresAt FROM session WHERE id=?').get(liveActor.sessionId), { expiresAt: Number.MAX_SAFE_INTEGER });
  db.exec('DROP TRIGGER reject_resolution');
  assert.deepEqual(await deliver(() => { calls++; return true; }), rejected);
  assert.equal(calls, 1);
  assert.equal(count(db, 'apple_purchase_owners'), 0);
  assert.equal(count(db, 'apple_purchase_deliveries'), 0);
});

test('a verified pre-owner refund fences an in-flight delivery and survives a database restart without claiming ownership', async t => {
  const open = refundStore(t);
  const f = await lifecycleFixture(t, open(), false);
  const authority = suppressionAuthority(f.db);
  const incoming = deferred<VerifiedAppleTransaction>();
  const service = new ApplePurchaseService(f.db, config, { verify: () => incoming.promise }, () => now,
    runtimeRevocationGuard(f.db, config.bundleId));
  const delivery = service.deliver(accountA, f.initial, liveActor);
  const notificationUUID = randomUUID();
  const refund = f.notification(f.transaction(proof({ revocationDate: now })), undefined, { notificationType: 'REFUND', notificationUUID });
  assert.equal(await f.lifecycle.notification({ signedPayload: refund }), 200);
  incoming.resolve(proof());
  assert.equal((await delivery).status, 'unknown');
  assert.deepEqual(await f.lifecycle.reconcileKnown(liveActor), { status: 'unavailable' });
  f.db.close();

  const db = open();
  bindSuppressionAuthority(db, authority);
  const apple = createAppleSandboxPurchases(db, config);
  assert.equal(apple.hasRevocation(accountA, f.initial.transactionId), true);
  assert.deepEqual(await apple.deliver(accountA, f.initial, liveActor), { status: 'rejected', code: 'apple_revoked' });
  assert.equal(apple.hasRevocation(accountA, '10002'), false);
  assert.equal(createAppleSandboxPurchases(db, { ...config, bundleId: 'example.other' }).hasRevocation(accountA, '10001'), false);
  let statuses = 0;
  const restarted = composeRestoreLifecycle(db, config, createCanonicalAccountWriter(db),
    { environment: 'Sandbox', status: { appAppleId: 42, client: {
      async getAllSubscriptionStatuses() {
        statuses++;
        return { appAppleId: 42, bundleId: config.bundleId, environment: 'Sandbox', data: [{ subscriptionGroupIdentifier: '100',
          lastTransactions: [{ ...original, status: 1, signedTransactionInfo: f.next({ transactionId: '10001', purchaseDate: now - 1000 }),
            signedRenewalInfo: f.renewal({ autoRenewStatus: 1 }) }] }] };
      },
    } } }, f.verifier, () => now);
  assert.deepEqual(await restarted.reconcileKnown(liveActor), { status: 'reconciled' });
  assert.equal(statuses, 0);
  assert.equal(await restarted.notification({ signedPayload: refund }), 200);
  const collision = f.notification(f.next({ revocationDate: now }), undefined, { notificationType: 'REFUND', notificationUUID });
  assert.equal(await restarted.notification({ signedPayload: collision }), 400);
  assert.equal(apple.hasRevocation(accountA, '10002'), false);
  assert.deepEqual(db.prepare('SELECT operation,result FROM command_receipts ORDER BY operation').all(), [
    { operation: 'apple.notification.v2', result: '{"status":"observed"}' },
    { operation: 'apple.revocation.v1', result: '{"status":"revoked"}' },
    { operation: 'apple.subscription-period.v1', result: '{"status":"revoked"}' },
  ]);
  const marker = db.prepare("SELECT key,intent_hash,result FROM command_receipts WHERE operation='apple.revocation.v1'").get() as
    { key: string; intent_hash: string; result: string };
  assert.match(marker.key, /^[0-9a-f]{64}$/);
  assert.match(marker.intent_hash, /^[0-9a-f]{64}$/);
  assert.equal(marker.result, '{"status":"revoked"}');
  for (const table of ['owners', 'transactions', 'grants', 'observations', 'commands', 'deliveries'])
    assert.equal(count(db, 'apple_purchase_' + table), 0);

  const ledger = new ApplePurchaseService(db, config, f.verifier, () => now, runtimeRevocationGuard(db, config.bundleId));
  const later = { ...f.initial, transactionId: '10002', jwsRepresentation: f.next() };
  assert.equal((await ledger.deliver(accountA, later, liveActor)).status, 'delivered');
  assert.equal(await restarted.notification({ signedPayload: f.notification(f.initial.jwsRepresentation) }), 400);
  assert.deepEqual(await restarted.reconcileKnown(liveActor), { status: 'incomplete' });
  assert.equal(statuses, 1);
  assert.deepEqual(ledger.entitlements(accountA).grants.map(g => g.sourceId), ['10002']);
  assert.deepEqual(ledger.entitlements(accountA).active, ['form_plus']);
});

for (const refundFirst of [true, false]) {
  test(`refund of 10002 ranks ahead of unexpired 10001 across restart (${refundFirst ? 'refund' : 'delivery'} first)`, async t => {
    const open = refundStore(t);
    const f = await lifecycleFixture(t, open(), !refundFirst);
    const authority = suppressionAuthority(f.db);
    const refund = f.notification(f.next({ revocationDate: now }), undefined, { notificationType: 'REFUND' });
    if (!refundFirst) assert.deepEqual(f.ledger.entitlements(accountA).active, ['form_plus']);
    assert.equal(await f.lifecycle.notification({ signedPayload: refund }), 200);
    assert.deepEqual(f.ledger.entitlements(accountA).active, []);
    if (refundFirst) {
      for (const table of ['owners', 'transactions', 'grants', 'observations', 'commands', 'deliveries'])
        assert.equal(count(f.db, 'apple_purchase_' + table), 0);
    }
    f.db.close();

    const db = open();
    bindSuppressionAuthority(db, authority);
    const ledger = new ApplePurchaseService(db, config, f.verifier, () => now, runtimeRevocationGuard(db, config.bundleId));
    assert.equal((await ledger.deliver(accountA, f.initial, liveActor)).status, 'delivered');
    assert.deepEqual(ledger.entitlements(accountA).grants.map(g => [g.sourceId, g.active]), [['10001', false]]);
    const lifecycle = composeRestoreLifecycle(db, config, createCanonicalAccountWriter(db),
      { environment: 'Sandbox' }, f.verifier, () => now);
    assert.equal(await lifecycle.notification({ signedPayload: refund }), 200);
    const tied = f.notification(f.next({ transactionId: '10004', signedDate: now + 1 }));
    assert.equal(await lifecycle.notification({ signedPayload: tied }), 200);
    assert.deepEqual(ledger.entitlements(accountA).active, []);
    const next = { ...f.initial, transactionId: '10003', idempotencyKey: 'renewal',
      jwsRepresentation: f.next({ transactionId: '10003', purchaseDate: now }) };
    assert.equal((await ledger.deliver(accountA, next, liveActor)).status, 'delivered');
    assert.equal(await lifecycle.notification({ signedPayload: refund }), 200);
    assert.deepEqual(ledger.entitlements(accountA).grants.filter(g => g.active).map(g => g.sourceId), ['10003']);
  });
}

test('only a verified matching replay can supply the missing period for a legacy transaction-only refund', async t => {
  const f = await lifecycleFixture(t, undefined, false);
  const notificationUUID = randomUUID();
  const refund = f.notification(f.next({ revocationDate: now }), undefined, { notificationType: 'REFUND', notificationUUID });
  assert.equal(await f.lifecycle.notification({ signedPayload: refund }), 200);
  // Reproduce the earlier two-receipt format in this disposable database.
  f.db.prepare("DELETE FROM command_receipts WHERE operation='apple.subscription-period.v1'").run();
  assert.equal(count(f.db, 'command_receipts'), 2);
  assert.equal((await f.ledger.deliver(accountA, f.initial, liveActor)).status, 'delivered');
  const collision = f.notification(f.next({ revocationDate: now }), undefined, { notificationType: 'REFUND', notificationUUID });
  assert.equal(await f.lifecycle.notification({ signedPayload: collision }), 400);
  assert.equal(count(f.db, 'command_receipts'), 2);
  assert.equal(await f.lifecycle.notification({ signedPayload: refund }), 200);
  assert.deepEqual(f.ledger.entitlements(accountA).active, []);
  assert.equal(count(f.db, 'apple_purchase_transactions'), 1);
  assert.equal(count(f.db, 'apple_purchase_deliveries'), 1);
});

test('pre-owner revocation ranking is isolated by account, bundle and lineage, including after a product change', async t => {
  for (const dimension of ['account', 'bundle', 'lineage', 'product']) {
    const f = await lifecycleFixture(t, undefined, false);
    const refund = f.notification(f.next({ revocationDate: now }), undefined, { notificationType: 'REVOKE' });
    assert.equal(await f.lifecycle.notification({ signedPayload: refund }), 200);
    if (dimension === 'account') {
      f.db.prepare('INSERT INTO "user" VALUES (?,?,?,?,?,?,?)').run('auth-b', 'Synthetic', 'other@example.invalid', 0, null, now, now);
      f.db.prepare('INSERT INTO form_accounts VALUES (?,?,?)').run(accountB, 'auth-b', new Date(now).toISOString());
    }
    const tx = proof({ appAccountToken: dimension === 'account' ? accountB : accountA,
      bundleId: dimension === 'bundle' ? 'com.form.other' : config.bundleId,
      originalTransactionId: dimension === 'lineage' ? '80000' : owner.originalTransactionId,
      productId: dimension === 'product' ? 'form.plus.year' : f.initial.productId });
    const selection = { bundleId: tx.bundleId, products: [{ ...config.products[0]!, productId: tx.productId }] };
    const ledger = new ApplePurchaseService(f.db, selection, f.verifier, () => now, runtimeRevocationGuard(f.db, tx.bundleId));
    const request = { ...f.initial, productId: tx.productId, jwsRepresentation: f.transaction(tx) };
    assert.equal((await ledger.deliver(tx.appAccountToken, request)).status, 'delivered');
    assert.deepEqual(ledger.entitlements(tx.appAccountToken).active, dimension === 'product' ? [] : ['form_plus'], dimension);
  }
});

test('unmatched denials require verified scoped claims, an active account and atomic period and notification receipts', async t => {
  const f = await lifecycleFixture(t, undefined, false);
  const revoke = (overrides: Partial<VerifiedAppleTransaction> = {}) =>
    f.notification(f.transaction(proof({ revocationDate: now, ...overrides })), undefined, { notificationType: 'REVOKE' });
  for (const signedPayload of [f.notification(f.transaction()), f.notification('unknown.nested.signature', undefined, { notificationType: 'REFUND' }),
    revoke({ environment: 'Production' }), revoke({ bundleId: 'another.app' }), revoke({ productId: 'unknown' }),
    revoke({ inAppOwnershipType: 'FAMILY_SHARED' }), revoke({ appAccountToken: accountB }), revoke({ revocationDate: -1 }),
    revoke({ quantity: 2 }), revoke({ transactionId: 'invalid' })])
    assert.equal(await f.lifecycle.notification({ signedPayload }), 400);
  assert.equal(count(f.db, 'command_receipts'), 0);
  f.db.exec(`CREATE TRIGGER ignore_period BEFORE INSERT ON command_receipts WHEN NEW.operation='apple.subscription-period.v1'
    BEGIN SELECT RAISE(IGNORE); END`);
  assert.equal(await f.lifecycle.notification({ signedPayload: revoke() }), 503);
  assert.equal(count(f.db, 'command_receipts'), 0);
  f.db.exec('DROP TRIGGER ignore_period');
  f.db.exec(`CREATE TRIGGER reject_uuid BEFORE INSERT ON command_receipts WHEN NEW.operation='apple.notification.v2'
    BEGIN SELECT RAISE(ABORT,'synthetic failure'); END`);
  assert.equal(await f.lifecycle.notification({ signedPayload: revoke() }), 503);
  assert.equal(count(f.db, 'command_receipts'), 0);
  f.suppress();
  assert.equal(await f.lifecycle.notification({ signedPayload: revoke() }), 400);
  assert.equal(count(f.db, 'apple_purchase_owners'), 0);
});

test('first verified expiry can reconcile a reservation atomically without ownership, access or a finish receipt', async t => {
  const open = refundStore(t);
  const f = await lifecycleFixture(t, open(), false);
  const expired = { ...f.initial, jwsRepresentation: f.transaction(proof({ expiresDate: now })) };
  const ledger = new ApplePurchaseService(f.db, config, f.verifier, () => now, runtimeRevocationGuard(f.db, config.bundleId));
  const failed = await ledger.deliver(accountA, expired, liveActor, () => { throw new Error('reservation write failed'); });
  assert.deepEqual(failed, { status: 'unknown', code: 'purchase_storage_effect_unknown' });
  assert.equal(count(f.db, 'command_receipts'), 0);

  const evidence: unknown[] = [];
  const result = await ledger.deliver(accountA, expired, liveActor, item => {
    evidence.push({ ...item, withinWrite: f.db.inTransaction });
  });
  assert.deepEqual(result, { status: 'rejected', code: 'apple_expired' });
  assert.deepEqual(evidence, [{ accountId: accountA, transactionId: '10001', productId: 'form.plus.month',
    purchaseDateMs: now - 1000, expiresDateMs: now, withinWrite: true }]);
  assert.deepEqual(ledger.entitlements(accountA), { active: [], grants: [] });
  for (const table of ['owners', 'transactions', 'grants', 'observations', 'commands', 'deliveries'])
    assert.equal(count(f.db, 'apple_purchase_' + table), 0);
  assert.deepEqual(recoverAppleReceipt(f.db, liveActor, expired, config.bundleId),
    { status: 'rejected', code: 'purchase_receipt_not_found' });

  const authority = suppressionAuthority(f.db);
  f.db.close();
  const db = open();
  bindSuppressionAuthority(db, authority);
  const restarted = new ApplePurchaseService(db, config, f.verifier, () => now, runtimeRevocationGuard(db, config.bundleId));
  assert.deepEqual(await restarted.deliver(accountA, f.initial, liveActor), { status: 'rejected', code: 'apple_stale_proof' });
  assert.equal(count(db, 'apple_purchase_owners'), 0);
  assert.equal(count(db, 'apple_purchase_deliveries'), 0);
  const older = { ...f.initial, transactionId: '9999', idempotencyKey: 'prior',
    jwsRepresentation: f.transaction(proof({ transactionId: '9999', purchaseDate: now - 2000 })) };
  assert.equal((await restarted.deliver(accountA, older, liveActor)).status, 'delivered');
  assert.deepEqual(restarted.entitlements(accountA).active, []);
  const extension = { ...f.initial, jwsRepresentation: f.transaction(proof({ signedDate: now + 1 })) };
  assert.equal((await restarted.deliver(accountA, extension, liveActor)).status, 'delivered');
  assert.deepEqual(restarted.entitlements(accountA).grants.filter(g => g.active).map(g => g.sourceId), ['10001']);
});

test('prior delivery, ambiguous or stale periods, and missing authentication cannot reconcile an expiry', async t => {
  const f = await lifecycleFixture(t);
  const observed: unknown[] = [];
  const reconcile = (item: unknown) => { observed.push(item); };
  const expired = { ...f.initial, jwsRepresentation: f.transaction(proof({ expiresDate: now, signedDate: now + 1 })) };
  const ledger = new ApplePurchaseService(f.db, config, f.verifier, () => now + 1, runtimeRevocationGuard(f.db, config.bundleId));
  assert.deepEqual(await ledger.deliver(accountA, expired, liveActor, reconcile), { status: 'rejected', code: 'apple_expired' });
  const next = { ...f.initial, transactionId: '10002', idempotencyKey: 'next',
    jwsRepresentation: f.next({ expiresDate: now }) };
  assert.deepEqual(await ledger.deliver(accountA, next, undefined, reconcile), { status: 'rejected', code: 'apple_expired' });
  const stale = { ...next, jwsRepresentation: f.next({ expiresDate: now - 1, signedDate: now - 1 }) };
  assert.deepEqual(await ledger.deliver(accountA, stale, liveActor, reconcile), { status: 'rejected', code: 'apple_expired' });
  const tie = f.notification(f.next({ transactionId: '10003', revocationDate: now }), undefined, { notificationType: 'REFUND' });
  assert.equal(await f.lifecycle.notification({ signedPayload: tie }), 200);
  assert.deepEqual(await ledger.deliver(accountA, next, liveActor, reconcile), { status: 'rejected', code: 'apple_expired' });
  assert.deepEqual(observed, []);
  assert.equal(count(f.db, 'apple_purchase_deliveries'), 1);
});

test('an installed owner can reconcile a previously observed but never delivered period only after verified expiry', async t => {
  const f = await lifecycleFixture(t);
  const initial = f.next();
  const evidence: unknown[] = [];
  assert.equal(await f.lifecycle.notification({ signedPayload: f.notification(initial) }), 200);
  const ledger = new ApplePurchaseService(f.db, config, f.verifier, () => now + 60_000, runtimeRevocationGuard(f.db, config.bundleId));
  const next = { ...f.initial, transactionId: '10002', idempotencyKey: 'next', jwsRepresentation: initial };
  assert.deepEqual(await ledger.deliver(accountA, next, liveActor, item => { evidence.push(item); }),
    { status: 'rejected', code: 'apple_expired' });
  assert.deepEqual(evidence, [{ accountId: accountA, transactionId: '10002', productId: next.productId,
    purchaseDateMs: now - 100, expiresDateMs: now + 60_000 }]);
  assert.equal(count(f.db, 'apple_purchase_deliveries'), 1);
  assert.equal(count(f.db, 'apple_purchase_commands'), 1);
  assert.deepEqual(ledger.entitlements(accountA).active, []);
});

test('explicit Restore finds missed renewal and refund only for the signed-in account and never creates a native delivery', async t => {
  const f = await lifecycleFixture(t);
  f.db.prepare('INSERT INTO "user" VALUES (?,?,?,?,?,?,?)').run('auth-b', 'Synthetic', 'other@example.invalid', 0, null, now, now);
  f.db.prepare('INSERT INTO form_accounts VALUES (?,?,?)').run(accountB, 'auth-b', new Date(now).toISOString());
  const other = proof({ transactionId: '90001', originalTransactionId: '90000', appAccountToken: accountB });
  assert.equal((await f.ledger.deliver(accountB, { ...f.initial, transactionId: other.transactionId,
    jwsRepresentation: f.transaction(other) })).status, 'delivered');
  const calls: string[] = [];
  let transaction = f.next(), status = 1, offline = false;
  const lifecycle = composeRestoreLifecycle(f.db, config, f.writer, { environment: 'Sandbox', status: { appAppleId: 42, client: {
    async getAllSubscriptionStatuses(id) {
      calls.push(id);
      if (offline) throw new Error('synthetic outage');
      return { appAppleId: 42, bundleId: config.bundleId, environment: 'Sandbox', data: [{ subscriptionGroupIdentifier: '100',
        lastTransactions: [{ ...original, status, signedTransactionInfo: transaction, signedRenewalInfo: f.renewal({ autoRenewStatus: 1 }) }] }] };
    },
  } } }, f.verifier, () => now);
  const restore = () => lifecycle.reconcileKnown(liveActor);
  assert.deepEqual(await lifecycle.reconcileKnown({ ...liveActor, accountId: accountB }), { status: 'incomplete' });
  assert.deepEqual(calls, []);
  assert.deepEqual(await restore(), { status: 'reconciled' });
  assert.deepEqual(calls, ['10000']);
  assert.deepEqual(f.ledger.entitlements(accountA).grants.filter(g => g.active).map(g => g.sourceId), ['10002']);
  status = 5; transaction = f.next({ revocationDate: now });
  assert.deepEqual(await restore(), { status: 'reconciled' });
  assert.deepEqual(f.ledger.entitlements(accountA).active, []);
  assert.deepEqual(f.ledger.entitlements(accountB).active, ['form_plus']);
  offline = true;
  assert.deepEqual(await restore(), { status: 'incomplete' });
  offline = false; status = 1;
  for (const changed of [{ originalTransactionId: '76543' }, { appAccountToken: accountB }]) {
    transaction = f.next({ transactionId: '10003', ...changed });
    assert.deepEqual(await restore(), { status: 'incomplete' });
  }
  transaction = f.next({ transactionId: '10003' });
  f.beforeTransaction(async () => { f.db.prepare('DELETE FROM session WHERE id=?').run(liveActor.sessionId); });
  assert.deepEqual(await restore(), { status: 'incomplete' });
  assert.deepEqual(calls, Array(6).fill('10000'));
  assert.equal(count(f.db, 'apple_purchase_owners'), 2);
  assert.equal(count(f.db, 'apple_purchase_transactions'), 3);
  assert.equal(count(f.db, 'apple_purchase_deliveries'), 2);
  assert.deepEqual(f.ledger.entitlements(accountA).active, []);
});

test('Restore verifies V2 history for installed one-time purchases without adopting other customer transactions', async t => {
  const f = await lifecycleFixture(t, undefined, false);
  const product = { productId: 'form.plus.lifetime', type: 'Non-Consumable', entitlement: 'form_plus' } as const;
  const selection = { ...config, products: [product] };
  const tx = proof({ productId: product.productId, type: product.type });
  delete tx.expiresDate;
  const ledger = new ApplePurchaseService(f.db, selection, f.verifier, () => now);
  const calls: unknown[][] = [];
  const foreign = f.transaction({ ...tx, transactionId: '80001', originalTransactionId: '80000' });
  const initial = f.transaction(tx);
  let last = f.transaction({ ...tx, appAccountToken: accountB, revocationDate: now });
  const status = { appAppleId: 42, client: { async getAllSubscriptionStatuses() { throw new Error('unexpected status'); } } };
  const lifecycle = composeRestoreLifecycle(f.db, selection, f.writer, { environment: 'Sandbox', status: { ...status, client: {
    ...status.client, async getTransactionHistory(...args) {
      calls.push(args);
      return args[1] === null ? page([foreign, initial], 'cursor', true) : page([last], 'final');
    },
  } } }, f.verifier, () => now);
  const restore = () => lifecycle.reconcileKnown(liveActor);
  assert.deepEqual(await restore(), { status: 'reconciled' });
  assert.deepEqual(calls, []);
  assert.equal((await ledger.deliver(accountA, { ...f.initial, productId: tx.productId,
    jwsRepresentation: initial }, liveActor)).status, 'delivered');
  const noHistory = composeRestoreLifecycle(f.db, selection, f.writer, { environment: 'Sandbox', status }, f.verifier, () => now);
  assert.deepEqual(await noHistory.reconcileKnown(liveActor), { status: 'incomplete' });
  assert.deepEqual(await restore(), { status: 'incomplete' });
  assert.deepEqual(ledger.entitlements(accountA).active, ['form_plus']);
  last = f.transaction({ ...tx, revocationDate: now });
  assert.deepEqual(await restore(), { status: 'reconciled' });
  assert.deepEqual(calls.slice(-2), [['10000', null, {}, GetTransactionHistoryVersion.V2],
    ['10000', 'cursor', {}, GetTransactionHistoryVersion.V2]]);
  assert.deepEqual(ledger.entitlements(accountA).active, []);
  assert.equal(count(f.db, 'apple_purchase_transactions'), 1);
  assert.equal(count(f.db, 'apple_purchase_owners'), 1);
  assert.equal(count(f.db, 'apple_purchase_deliveries'), 1);
});

test('undelivered expiry and revocation reject non-integer/NaN timestamps and honor injected clocks', async t => {
  const f = await lifecycleFixture(t, undefined, false);
  const request = { transactionId: '10001', productId: 'form.plus.month', jwsRepresentation: f.transaction(), idempotencyKey: 'term-clock' };
  const expiredHandler = onUndeliveredExpiry(f.db, accountA, config.bundleId, request, () => {
    throw new Error('should not resolve invalid terminal proof');
  });
  const revokedHandler = onUndeliveredRevocation(f.db, accountA, config.bundleId, request, () => {
    throw new Error('should not resolve invalid terminal proof');
  });
  const badProofs = [
    { accountId: accountA, transactionId: '10001', originalTransactionId: '10000', productId: 'form.plus.month',
      entitlement: 'form_plus', purchaseDateMs: Number.NaN, expiresDateMs: now - 1000 },
    { accountId: accountA, transactionId: '10001', originalTransactionId: '10000', productId: 'form.plus.month',
      entitlement: 'form_plus', purchaseDateMs: now - 2000, expiresDateMs: Number.NaN },
    { accountId: accountA, transactionId: '10001', originalTransactionId: '10000', productId: 'form.plus.month',
      entitlement: 'form_plus', purchaseDateMs: -1, expiresDateMs: now - 1000 },
  ];
  f.db.transaction(() => {
    for (const bad of badProofs) {
      assert.throws(() => expiredHandler(bad), /apple_terminal_proof_mismatch/);
      assert.throws(() => revokedHandler({ ...bad, reason: 'apple_revoked' }), /apple_terminal_proof_mismatch/);
    }
  })();

  const futureNow = Math.max(Date.now(), now) + 3_600_000;
  const futureReq = {
    transactionId: '10002',
    productId: 'form.plus.month',
    jwsRepresentation: f.transaction(proof({ transactionId: '10002', purchaseDate: futureNow - 2000, signedDate: futureNow, expiresDate: futureNow - 1000 })),
    idempotencyKey: 'future-expired',
  };
  const futureLedger = new ApplePurchaseService(f.db, config, f.verifier, () => futureNow);
  let resolved = false;
  const decision = await futureLedger.deliver(accountA, futureReq, liveActor,
    onUndeliveredExpiry(f.db, accountA, config.bundleId, futureReq, () => { resolved = true; return true; }, () => futureNow));
  assert.deepEqual(decision, { status: 'rejected', code: 'apple_expired' });
  assert.equal(resolved, true);
  const receipt = f.db.prepare("SELECT created_at FROM command_receipts WHERE account_id=? AND operation='apple.checkout.undelivered-expiry.v1'")
    .get(accountA) as { created_at: string } | undefined;
  assert.equal(receipt?.created_at, new Date(futureNow).toISOString());
});
