import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { type TestContext } from 'node:test';
import Database from 'better-sqlite3';
import { bindSuppressionAuthority } from '../../src/lifecycle/guards.js';
import { lifecycleMigration } from '../../src/lifecycle/migration.js';
import type { AccountContext, SuppressionLedger } from '../../src/lifecycle/types.js';
import { recoverAppleReceipt } from '../../src/purchases/recover-receipt.js';
import { ApplePurchaseService } from '../../src/purchases/service.js';
import type { AppleDeliveryRequest, AppleSandboxConfiguration, VerifiedAppleTransaction } from '../../src/purchases/types.js';
import { migrations, type Sqlite } from '../../src/storage.js';

const actor: AccountContext = { accountId: '11111111-1111-4111-8111-111111111111', authUserId: 'user-a', sessionId: 'session-a', epoch: 0 };
const other: AccountContext = { accountId: '22222222-2222-4222-8222-222222222222', authUserId: 'user-b', sessionId: 'session-b', epoch: 0 };
const request: AppleDeliveryRequest = { transactionId: '10001', productId: 'form.plus.month',
  jwsRepresentation: 'synthetic.original.signature', idempotencyKey: 'storekit-delivery:10001' };
const config: AppleSandboxConfiguration = { bundleId: 'com.form.test', products: [
  { productId: request.productId, type: 'Auto-Renewable Subscription', entitlement: 'form_plus' },
] };
const now = 1_790_000_000_000, expiry = now + 60_000;
const claims: VerifiedAppleTransaction = {
  transactionId: request.transactionId, originalTransactionId: '10000', productId: request.productId,
  bundleId: config.bundleId, environment: 'Sandbox', type: 'Auto-Renewable Subscription', appAccountToken: actor.accountId,
  inAppOwnershipType: 'PURCHASED', quantity: 1, purchaseDate: now - 1000, signedDate: now, expiresDate: expiry,
};

// Synthetic verifier for ordinary delivery only. Recovery receives no verifier or prior response.
function service(db: Sqlite, time = now, proof = claims) {
  return new ApplePurchaseService(db, config, { async verify() { return proof; } }, () => time);
}

function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'form-receipt-'));
  const handles: Sqlite[] = [];
  const cleanup = () => {
    for (const db of handles) if (db.open) db.close();
    rmSync(root, { recursive: true });
  };
  const interrupt = () => { cleanup(); process.exit(130); };
  const terminate = () => { cleanup(); process.exit(143); };
  process.once('SIGINT', interrupt);
  process.once('SIGTERM', terminate);
  t.after(() => { process.off('SIGINT', interrupt); process.off('SIGTERM', terminate); cleanup(); });

  const state = { suppressed: false, unavailable: false, failAfterLookup: false };
  const authority: SuppressionLedger = {
    currentSequence() { if (state.unavailable) throw new Error('synthetic outage'); return state.suppressed ? 1 : 0; },
    lookup(accountId) {
      if (state.failAfterLookup) state.unavailable = true;
      return state.suppressed && accountId === actor.accountId ? { accountId, authUserId: actor.authUserId, epoch: 1,
        requestId: 'synthetic-disable', disabledAtMs: now, sequence: 1 } : null;
    },
    recordDisable() { throw new Error('unexpected mutation'); },
    reconcileRestore() { throw new Error('unexpected restore'); },
  };
  function open() {
    const db = new Database(join(root, 'purchases.sqlite'));
    handles.push(db);
    db.pragma('foreign_keys = ON');
    db.pragma('journal_mode = WAL');
    db.pragma('synchronous = FULL');
    bindSuppressionAuthority(db, authority);
    return db;
  }
  const db = open();
  db.transaction(() => {
    for (const migration of migrations) db.exec(migration.sql);
    db.exec(lifecycleMigration.sql);
    for (const { accountId, authUserId, sessionId } of [actor, other]) {
      db.prepare('INSERT INTO "user"(id,name,email,emailVerified,createdAt,updatedAt) VALUES(?,?,?,1,0,0)')
        .run(authUserId, 'Synthetic', authUserId + '@example.invalid');
      db.prepare('INSERT INTO form_accounts VALUES(?,?,?)').run(accountId, authUserId, 'synthetic');
      db.prepare('INSERT INTO session(id,expiresAt,token,createdAt,updatedAt,userId) VALUES(?,?,?,0,0,?)')
        .run(sessionId, Date.now() + 3_600_000, 'synthetic-' + sessionId, authUserId);
    }
  })();
  return { db, open, state };
}

test('lost HTTP acknowledgement survives a restart and expiry without reviving access or writing', async t => {
  const { db, open } = fixture(t);
  const initial = service(db);
  // Drop the response after commit. Only the test oracle retains the original ID.
  const lost = await initial.deliver(actor.accountId, request, actor);
  assert.ok(lost.status === 'delivered');
  assert.deepEqual(lost, { status: 'delivered', accountId: actor.accountId, transactionId: request.transactionId,
    productId: request.productId, serverDeliveryId: lost.serverDeliveryId });
  assert.deepEqual(initial.entitlements(actor.accountId).active, ['form_plus']);
  db.close();

  const reopened = open();
  const restarted = service(reopened, expiry);
  assert.deepEqual(await restarted.deliver(actor.accountId, request, actor), { status: 'rejected', code: 'apple_expired' });
  const inactive = restarted.entitlements(actor.accountId);
  assert.deepEqual(inactive.active, []);
  assert.equal(inactive.grants.length, 1);
  assert.equal(inactive.grants[0]?.active, false);
  reopened.pragma('query_only = ON');
  const changes = reopened.prepare('SELECT total_changes() AS n');
  const before = changes.get();
  assert.equal(recoverAppleReceipt(reopened, actor, request, 'com.form.different').status, 'rejected');
  assert.deepEqual(recoverAppleReceipt(reopened, actor, request, config.bundleId), lost);
  assert.deepEqual(recoverAppleReceipt(reopened, actor, request, config.bundleId), lost);
  assert.deepEqual(changes.get(), before);
  assert.deepEqual(restarted.entitlements(actor.accountId), inactive);
});

test('a receipt belongs to one exact proof and a committed account, intent and key', async t => {
  const { db } = fixture(t);
  const original = await service(db).deliver(actor.accountId, request, actor);
  const refreshed = { ...request, jwsRepresentation: 'synthetic.refreshed.signature' };
  const next = await service(db, now + 1, { ...claims, signedDate: now + 1 }).deliver(actor.accountId, refreshed, actor);
  assert.equal(original.status, 'delivered');
  assert.equal(next.status, 'delivered');
  assert.notDeepEqual(next, original);
  assert.deepEqual(recoverAppleReceipt(db, actor, request, config.bundleId), original);
  assert.deepEqual(recoverAppleReceipt(db, actor, refreshed, config.bundleId), next);
  for (const change of [{ transactionId: '10002' }, { productId: 'form.plus.other' }, { idempotencyKey: 'unrecorded' },
    { jwsRepresentation: 'synthetic.Original.signature' }, { jwsRepresentation: '' }, { accountId: actor.accountId }]) {
    assert.equal(recoverAppleReceipt(db, actor, { ...request, ...change }, config.bundleId).status, 'rejected');
  }
  assert.equal(recoverAppleReceipt(db, other, request, config.bundleId).status, 'rejected');
  // Simulate inconsistent retained bytes under the original hash in this disposable store.
  db.exec('DROP TRIGGER immutable_apple_purchase_delivery');
  db.prepare('UPDATE apple_purchase_deliveries SET exact_jws=? WHERE exact_jws=?')
    .run(refreshed.jwsRepresentation, request.jwsRepresentation);
  assert.notEqual(recoverAppleReceipt(db, actor, request, config.bundleId).status, 'delivered');
});

test('a rolled-back delivery and an expired first submission cannot be acknowledged', async t => {
  const { db } = fixture(t);
  const initial = service(db);
  db.exec(`CREATE TRIGGER fail_receipt BEFORE INSERT ON apple_purchase_deliveries
    BEGIN SELECT RAISE(ABORT,'synthetic failure'); END`);
  assert.equal((await initial.deliver(actor.accountId, request, actor)).status, 'unknown');
  assert.equal(recoverAppleReceipt(db, actor, request, config.bundleId).status, 'rejected');
  db.exec('DROP TRIGGER fail_receipt');
  assert.deepEqual(await service(db, expiry).deliver(actor.accountId, request, actor),
    { status: 'rejected', code: 'apple_expired' });
  assert.equal(recoverAppleReceipt(db, actor, request, config.bundleId).status, 'rejected');
  assert.deepEqual(initial.entitlements(actor.accountId).grants, []);
});

test('only a current actor and a first, unambiguous signed revocation can reconcile a dispatch', async t => {
  const { db } = fixture(t);
  const revoked = { ...claims, revocationDate: now };
  const rejected = { status: 'rejected', code: 'apple_revoked' };
  const evidence: unknown[] = [];
  const track = (item: unknown) => { evidence.push(item); };
  const deliver = (proof: VerifiedAppleTransaction, context: AccountContext | undefined) =>
    service(db, now, proof).deliver(actor.accountId, { ...request, transactionId: proof.transactionId,
      jwsRepresentation: 'synthetic.revoked.' + proof.transactionId }, context, undefined, track);
  assert.deepEqual(await deliver(revoked, { ...actor, epoch: 1 }), { status: 'rejected', code: 'account_disabled' });
  assert.deepEqual(await deliver(revoked, undefined), rejected);
  assert.deepEqual(await deliver(revoked, actor), rejected);
  assert.deepEqual(await deliver({ ...revoked, transactionId: '10002' }, actor), rejected); // Tied ledger period.
  for (const [id, change] of [
    ['20001', { isUpgraded: true }], ['20002', { signedDate: now + 1 }],
    ['20003', { revocationDate: claims.purchaseDate - 1 }], ['20004', { revocationDate: now + 1 }],
  ] as const) {
    assert.deepEqual(await deliver({ ...revoked, transactionId: id, originalTransactionId: id, ...change }, actor), rejected);
  }

  const expired = { ...claims, transactionId: '30001', originalTransactionId: '30000', expiresDate: now };
  assert.deepEqual(await deliver(expired, actor), { status: 'rejected', code: 'apple_expired' });
  assert.deepEqual(await deliver({ ...revoked, transactionId: '30002', originalTransactionId: '30000' }, actor), rejected);
  assert.deepEqual(evidence, []);
  assert.deepEqual(service(db).entitlements(actor.accountId), { grants: [], active: [] });
});

test('an observation alone never earns a receipt and a later revocation blocks the earlier one', async t => {
  const { db } = fixture(t);
  const original = await service(db).deliver(actor.accountId, request, actor);
  assert.equal(original.status, 'delivered');
  const observed = { ...request, jwsRepresentation: 'synthetic.observed.signature' };
  const update = { ...claims, signedDate: expiry, expiresDate: expiry + 60_000 };
  const ledger = service(db, expiry);
  db.transaction(() => {
    const result = ledger.observeVerified(actor.accountId, observed.jwsRepresentation, update, () => assert.ok(db.inTransaction));
    assert.equal(result.status, 'observed');
  }).immediate();
  assert.deepEqual(ledger.entitlements(actor.accountId).active, ['form_plus']);
  assert.equal(recoverAppleReceipt(db, actor, observed, config.bundleId).status, 'rejected');
  assert.deepEqual(recoverAppleReceipt(db, actor, request, config.bundleId), original);
  const revoked = service(db, expiry + 1, { ...update, signedDate: expiry + 1, revocationDate: expiry });
  const resolutions: unknown[] = [];
  assert.deepEqual(await revoked.deliver(actor.accountId, { ...request, jwsRepresentation: 'synthetic.revoked.signature' },
    actor, undefined, item => { resolutions.push(item); }), { status: 'rejected', code: 'apple_revoked' });
  assert.deepEqual(resolutions, []);
  assert.equal(recoverAppleReceipt(db, actor, request, config.bundleId).status, 'rejected');
  assert.deepEqual(revoked.entitlements(actor.accountId).active, []);
});

test('recovery requires a current session, active lifecycle and available independent suppression evidence', async t => {
  const { db, state } = fixture(t);
  const result = await service(db).deliver(actor.accountId, request, actor);
  assert.equal(result.status, 'delivered');
  for (const change of [{ authUserId: other.authUserId }, { sessionId: other.sessionId }, { epoch: 1 }])
    assert.equal(recoverAppleReceipt(db, { ...actor, ...change }, request, config.bundleId).status, 'rejected');
  state.suppressed = true;
  assert.equal(recoverAppleReceipt(db, actor, request, config.bundleId).status, 'rejected');
  state.suppressed = false;
  state.unavailable = true;
  assert.equal(recoverAppleReceipt(db, actor, request, config.bundleId).status, 'unknown');
  state.unavailable = false;
  state.failAfterLookup = true;
  assert.deepEqual(recoverAppleReceipt(db, actor, request, config.bundleId),
    { status: 'unknown', code: 'purchase_storage_unavailable' });
  state.failAfterLookup = false;
  state.unavailable = false;
  assert.deepEqual(recoverAppleReceipt(db, actor, request, config.bundleId), result);
  db.pragma('read_uncommitted = ON');
  assert.equal(recoverAppleReceipt(db, actor, request, config.bundleId).status, 'unknown');
  db.pragma('read_uncommitted = OFF');
  db.prepare('UPDATE session SET expiresAt=0 WHERE id=?').run(actor.sessionId);
  assert.equal(recoverAppleReceipt(db, actor, request, config.bundleId).status, 'rejected');
  db.close();
  assert.equal(recoverAppleReceipt(db, actor, request, config.bundleId).status, 'unknown');
});

test('a receipt visible inside a transaction cannot escape before commit', async t => {
  const { db } = fixture(t);
  db.exec('BEGIN IMMEDIATE');
  try {
    await service(db).deliver(actor.accountId, request, actor);
    assert.ok(db.prepare('SELECT 1 FROM apple_purchase_deliveries').get());
    assert.equal(recoverAppleReceipt(db, actor, request, config.bundleId).status, 'unknown');
  } finally { db.exec('ROLLBACK'); }
  assert.equal(recoverAppleReceipt(db, actor, request, config.bundleId).status, 'rejected');
});
