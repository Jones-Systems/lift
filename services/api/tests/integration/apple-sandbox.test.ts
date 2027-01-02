import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { type TestContext } from 'node:test';
import Database from 'better-sqlite3';
import { Domain } from '../../src/domain.js';
import { DomainError } from '../../src/errors.js';
import { createCanonicalAccountWriter } from '../../src/integration/account-modules/canonical-writer.js';
import { createAppleSandboxCheckout } from '../../src/integration/apple-sandbox/index.js';
import { bindSuppressionAuthority } from '../../src/lifecycle/guards.js';
import { lifecycleMigration } from '../../src/lifecycle/migration.js';
import type { AccountContext } from '../../src/lifecycle/types.js';
import { createAppleSandboxLifecycle, createAppleSandboxPurchases, type AppleSandboxConfiguration } from '../../src/purchases/index.js';
import { recoverAppleReceipt } from '../../src/purchases/recover-receipt.js';
import { ApplePurchaseService } from '../../src/purchases/service.js';
import { migrations, type Sqlite } from '../../src/storage.js';
import { install, suppressionLedger } from './account-modules/fixture.js';
import { copySeededStorageTemplateSync } from '../template-db.js';

const month = 'form.plus.month', year = 'form.plus.year', lifetime = 'form.plus.lifetime';
const config: AppleSandboxConfiguration = { environment: 'Sandbox', bundleId: 'org.example.form', products: [
  { productId: month, type: 'Auto-Renewable Subscription', entitlement: 'form_plus' },
  { productId: lifetime, type: 'Non-Consumable', entitlement: 'form_plus' },
  { productId: year, type: 'Auto-Renewable Subscription', entitlement: 'form_plus' },
] };
const attempt = () => ({ productId: month, requestId: randomUUID() });
const conflict = { code: 'apple_attempt_conflict' }, blocked = { code: 'apple_purchase_blocked' };
const held = { code: 'commerce_store_unavailable' };

function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'form-apple-checkout-'));
  const handles: Sqlite[] = [];
  function cleanup() {
    for (const db of handles) if (db.open) db.close();
    rmSync(root, { recursive: true });
  }
  const interrupt = () => { cleanup(); process.exit(130); };
  const terminate = () => { cleanup(); process.exit(143); };
  process.once('SIGINT', interrupt);
  process.once('SIGTERM', terminate);
  t.after(() => { process.off('SIGINT', interrupt); process.off('SIGTERM', terminate); cleanup(); });
  const mainPath = join(root, 'main.sqlite');
  const seeded = copySeededStorageTemplateSync(mainPath, 'apple-sandbox-checkout-main', templatePath => {
    const templateNow = Date.now();
    const templateDb = new Database(templatePath);
    try {
      templateDb.pragma('foreign_keys = ON');
      templateDb.pragma('journal_mode = WAL');
      templateDb.pragma('synchronous = FULL');
      install(templateDb, [...migrations, lifecycleMigration]);
      bindSuppressionAuthority(templateDb, suppressionLedger().ledger);
      const domain = new Domain(templateDb);
      const session = (authUserId: string, accountId: string): AccountContext => {
        const sessionId = randomUUID();
        templateDb.prepare('INSERT INTO session(id,userId,expiresAt,token,createdAt,updatedAt) VALUES(?,?,?,?,0,0)')
          .run(sessionId, authUserId, templateNow + 90 * 86_400_000, randomUUID());
        return { accountId, authUserId, sessionId, epoch: 0 };
      };
      const account = (id: string) => {
        templateDb.prepare('INSERT INTO "user"(id,name,email,emailVerified,createdAt,updatedAt) VALUES(?,?,?,1,0,0)')
          .run(id, id, id + '@synthetic.invalid');
        return session(id, domain.account(id, id));
      };
      return templateDb.transaction(() => {
        const first = account('one'), second = account('two'), alternate = session(first.authUserId, first.accountId);
        return { now: templateNow, first, second, alternate };
      })();
    } finally {
      templateDb.close();
    }
  });
  const clock = { now: seeded.now };
  t.mock.method(Date, 'now', () => clock.now);
  const { ledger } = suppressionLedger();
  function open() {
    const db = new Database(mainPath);
    handles.push(db);
    db.pragma('foreign_keys = ON');
    if (db.pragma('journal_mode', { simple: true }) !== 'wal') db.pragma('journal_mode = WAL');
    db.pragma('synchronous = FULL');
    return db;
  }
  const db = open();
  bindSuppressionAuthority(db, ledger);
  const domain = new Domain(db);
  const { first, second, alternate } = seeded;
  const writer = createCanonicalAccountWriter(db), purchases = createAppleSandboxPurchases(db, config);
  const compose = () => createAppleSandboxCheckout(domain, writer, config, purchases);
  return { db, domain, clock, ledger, open, first, second, alternate, writer, purchases, compose, host: compose() };
}

test('standalone checkout rejects partial authority, non-Sandbox and mixed Stripe storage, including after composition', t => {
  const { db, domain, writer, purchases, open, host, first, compose } = fixture(t);
  const other = open();
  assert.throws(() => createAppleSandboxCheckout(domain, createCanonicalAccountWriter(other), config, purchases),
    /commerce_bindings_required/);
  assert.throws(() => createAppleSandboxCheckout(new Domain(other), createCanonicalAccountWriter(other), config,
    createAppleSandboxPurchases(other, config)), { code: 'suppression_authority_required' });
  assert.throws(() => createAppleSandboxCheckout(domain, writer, config, createAppleSandboxPurchases(db)),
    /commerce_bindings_required/);
  assert.throws(() => createAppleSandboxCheckout(domain, writer,
    { ...config, environment: 'Production' } as unknown as AppleSandboxConfiguration, purchases), /Sandbox/);
  db.pragma('synchronous = NORMAL');
  assert.throws(() => host.appleEligibility(first), held);
  db.pragma('synchronous = FULL');
  db.exec('CREATE TABLE Stripe_Web_Checkouts (account_id TEXT)');
  assert.throws(compose, held);
  assert.throws(() => host.appleReserve(first, attempt()), held);
});

test('offers are account bound and limited to renewable products, and a new promo blocks dispatch', t => {
  const { host, first, second, db, domain, purchases, writer } = fixture(t);
  const command = attempt();
  const expected = { accountId: first.accountId, environment: 'Sandbox', bundleId: config.bundleId,
    allowed: true, productIds: [month, year] };
  assert.deepEqual(host.appleEligibility(first), expected);
  const onlyLifetime = { ...config, products: [config.products[1]!] };
  assert.deepEqual(createAppleSandboxCheckout(domain, writer, onlyLifetime, createAppleSandboxPurchases(db, onlyLifetime))
    .appleEligibility(first), { ...expected, allowed: false, productIds: [] });
  const mismatch = createAppleSandboxCheckout(domain, writer, config, { ...purchases,
    accountBinding: () => ({ accountId: first.accountId, appAccountToken: second.accountId }) });
  assert.equal(mismatch.appleEligibility(first).allowed, false);
  assert.throws(() => mismatch.appleReserve(first, command), blocked);
  for (const input of [null, { ...command, requestId: 'bad' }, { ...command, productId: lifetime },
    { ...command, accountId: second.accountId }, { ...command, status: 'cancelled' }]) {
    for (const action of [host.appleReserve, host.appleDispatch, host.appleCancel])
      assert.throws(() => action(first, input), { code: 'invalid_request' });
  }
  assert.deepEqual(host.appleReserve(first, command), { ...command, accountId: first.accountId, status: 'reserved' });
  domain.configurePromos([{ code: 'PLUS', entitlement: 'form_plus', days: 1, maxRedemptions: 1,
    expiresAt: new Date(Date.now() + 86_400_000).toISOString() }]);
  domain.redeem(first.accountId, 'PLUS');
  assert.throws(() => host.appleDispatch(first, command), blocked);
  assert.equal(host.appleCancel(first, command).status, 'cancelled');
  assert.equal(host.appleEligibility(first).allowed, false);
  assert.throws(() => host.appleReserve(first, attempt()), blocked);
  assert.equal(host.appleEligibility(second).allowed, true);
});

test('only one fresh exact preparation can dispatch, and expiration never reopens an old key', t => {
  const { db, host, first, alternate, second, clock, compose } = fixture(t);
  const old = attempt(), next = attempt();
  assert.throws(() => db.transaction(() => host.appleReserve(first, old))(), { code: 'commerce_write_unavailable' });
  assert.throws(() => host.appleDispatch(first, old), conflict);
  host.appleReserve(first, old);
  assert.equal(compose().appleEligibility(alternate).allowed, false);
  assert.throws(() => host.appleReserve(alternate, next), blocked);
  for (const action of [host.appleDispatch, host.appleCancel]) {
    for (const actor of [alternate, second]) assert.throws(() => action(actor, old), conflict);
    assert.throws(() => action(first, next), conflict);
    assert.throws(() => action(first, { ...old, productId: year }), conflict);
  }
  clock.now--;
  assert.throws(() => host.appleDispatch(first, old), conflict);
  clock.now += 120_001;
  assert.throws(() => host.appleDispatch(first, old), conflict);
  assert.equal(host.appleEligibility(first).allowed, true);
  host.appleReserve(first, next);
  clock.now -= 120_000;
  assert.throws(() => host.appleDispatch(first, old), conflict);
  clock.now += 239_999;
  assert.deepEqual(host.appleDispatch(first, next), { ...next, accountId: first.accountId, status: 'dispatched' });
  assert.throws(() => host.appleDispatch(first, next), conflict);
  assert.throws(() => host.appleCancel(alternate, next), conflict);
  assert.deepEqual(host.appleCancel(first, next), { ...next, accountId: first.accountId, status: 'cancelled' });
  assert.throws(() => host.appleCancel(first, next), conflict);
  for (const used of [old, next])
    assert.throws(() => host.appleReserve(first, { ...used, requestId: used.requestId.toUpperCase() }), conflict);
});

test('loss of the current actor during dispatch rolls back the permission and its receipt together', t => {
  const { db, host, first } = fixture(t);
  const command = attempt();
  host.appleReserve(first, command);
  db.exec(`CREATE TRIGGER synthetic_session_loss AFTER INSERT ON command_receipts
    BEGIN UPDATE session SET expiresAt=0; END`);
  assert.throws(() => host.appleDispatch(first, command), { code: 'account_session_invalid' });
  db.exec('DROP TRIGGER synthetic_session_loss');
  assert.equal(host.appleDispatch(first, command).status, 'dispatched');
  assert.throws(() => host.appleDispatch(first, command), conflict);
});

test('reauthentication recovers an unused dispatch and replays a lost cancellation reply across restarts', t => {
  const { db, host, first, alternate, second, open, ledger } = fixture(t);
  const command = attempt(), recoveryKey = randomUUID();
  const cancelled = { ...command, accountId: first.accountId, status: 'cancelled' };
  function restart(previous: Sqlite) {
    previous.close();
    const store = open();
    bindSuppressionAuthority(store, ledger);
    const checkout = createAppleSandboxCheckout(new Domain(store), createCanonicalAccountWriter(store),
      config, createAppleSandboxPurchases(store, config));
    return { store, checkout };
  }

  host.appleReserve(first, command);
  assert.deepEqual(host.appleDispatch(first, command, recoveryKey),
    { ...command, accountId: first.accountId, status: 'dispatched' });
  assert.throws(() => host.appleCancel(alternate, command), DomainError);
  db.prepare('UPDATE session SET expiresAt=0 WHERE id=?').run(first.sessionId);

  const { store, checkout } = restart(db);
  const receipts = store.prepare('SELECT * FROM command_receipts');
  assert.equal(JSON.stringify(receipts.all()).includes(recoveryKey), false);
  for (const actor of [first, second, { ...alternate, authUserId: second.authUserId }])
    assert.throws(() => checkout.appleRecover(actor, command, recoveryKey), DomainError);
  for (const key of [undefined, command.requestId, randomUUID()])
    assert.throws(() => checkout.appleRecover(alternate, command, key), DomainError);
  for (const other of [attempt(), { ...command, productId: year }])
    assert.throws(() => checkout.appleRecover(alternate, other, recoveryKey), DomainError);
  assert.equal(checkout.appleEligibility(alternate).allowed, false);
  assert.deepEqual(checkout.appleRecover(alternate, command, recoveryKey), cancelled);
  assert.equal(checkout.appleEligibility(alternate).allowed, true);
  assert.equal(JSON.stringify(receipts.all()).includes(recoveryKey), false);

  const retry = restart(store).checkout;
  assert.throws(() => retry.appleRecover(alternate, command, randomUUID()), DomainError);
  assert.throws(() => retry.appleRecover(second, command, recoveryKey), DomainError);
  assert.throws(() => retry.appleRecover(alternate, { ...command, productId: year }, recoveryKey), DomainError);
  assert.deepEqual(retry.appleRecover(alternate, command, recoveryKey), cancelled);
  assert.throws(() => retry.appleReserve(alternate, command), DomainError);
  const next = attempt();
  retry.appleReserve(alternate, next);
  retry.appleDispatch(alternate, next, randomUUID());
  assert.deepEqual(retry.appleRecover(alternate, command, recoveryKey), cancelled);
  assert.equal(retry.appleEligibility(alternate).allowed, false);
  assert.equal(retry.appleCancel(alternate, next).status, 'cancelled');
});

test('a preparation or keyless dispatch cannot acquire recovery proof after the fact', t => {
  const { host, first, alternate } = fixture(t);
  const command = attempt(), recoveryKey = randomUUID();
  host.appleReserve(first, command);
  assert.throws(() => host.appleRecover(first, command, recoveryKey), DomainError);
  assert.throws(() => host.appleDispatch(first, command, command.requestId), DomainError);
  assert.equal(host.appleDispatch(first, command).status, 'dispatched');
  assert.throws(() => host.appleDispatch(first, command, recoveryKey), DomainError);
  assert.throws(() => host.appleRecover(first, command), DomainError);
  assert.throws(() => host.appleRecover(alternate, command, recoveryKey), DomainError);
  assert.equal(host.appleEligibility(alternate).allowed, false);
  assert.equal(host.appleCancel(first, command).status, 'cancelled');
});

test('a current session in a later account epoch cannot recover an earlier dispatch', t => {
  const { db, host, first, alternate } = fixture(t);
  const command = attempt(), recoveryKey = randomUUID();
  host.appleReserve(first, command);
  host.appleDispatch(first, command, recoveryKey);
  db.prepare('UPDATE account_lifecycle SET epoch=epoch+1 WHERE account_id=?').run(first.accountId);
  const current = { ...alternate, epoch: alternate.epoch + 1 };
  assert.throws(() => host.appleRecover(alternate, command, recoveryKey), DomainError);
  assert.throws(() => host.appleRecover(current, command, recoveryKey), DomainError);
  assert.equal(host.appleEligibility(current).allowed, false);
});

async function deliver(db: Sqlite, actor: AccountContext, transactionId: string, productId: string, purchaseDate: number) {
  const ledger = new ApplePurchaseService(db, config, { async verify() {
    return { transactionId, originalTransactionId: transactionId, productId, purchaseDate, signedDate: Date.now(),
      expiresDate: Date.now() + 1000, appAccountToken: actor.accountId, environment: 'Sandbox', bundleId: config.bundleId,
      inAppOwnershipType: 'PURCHASED', type: 'Auto-Renewable Subscription', quantity: 1 };
  } });
  const result = await ledger.deliver(actor.accountId, { productId, transactionId, idempotencyKey: transactionId,
    jwsRepresentation: 'synthetic.' + transactionId + '.signature' }, actor);
  assert.equal(result.status, 'delivered');
}

test('a settled purchase cannot be recovered or release a later dispatch of the same product', async t => {
  const { db, host, first, alternate, clock } = fixture(t);
  const paid = attempt(), paidKey = randomUUID();
  host.appleReserve(first, paid);
  host.appleDispatch(first, paid, paidKey);
  await deliver(db, first, '301', month, clock.now);
  assert.throws(() => host.appleRecover(alternate, paid, paidKey), DomainError);
  clock.now += 1001;
  assert.equal(host.appleEligibility(alternate).allowed, true);
  assert.throws(() => host.appleRecover(alternate, paid, paidKey), DomainError);

  const next = attempt(), nextKey = randomUUID();
  host.appleReserve(alternate, next);
  host.appleDispatch(alternate, next, nextKey);
  assert.throws(() => host.appleRecover(alternate, paid, paidKey), DomainError);
  assert.throws(() => host.appleRecover(alternate, next, paidKey), DomainError);
  assert.equal(host.appleEligibility(alternate).allowed, false);
  assert.deepEqual(host.appleRecover(alternate, next, nextKey),
    { ...next, accountId: alternate.accountId, status: 'cancelled' });
});

test('a lost dispatch survives restart and time until a new matching owner transaction is verified', async t => {
  const { db, host, first, second, alternate, clock, open, ledger } = fixture(t);
  const command = attempt();
  host.appleReserve(first, command);
  clock.now += 100;
  const dispatchedAt = clock.now;
  host.appleDispatch(first, command);
  db.close();
  clock.now += 30 * 86_400_000;
  const reopened = open();
  bindSuppressionAuthority(reopened, ledger);
  const writer = createCanonicalAccountWriter(reopened), purchases = createAppleSandboxPurchases(reopened, config);
  const restarted = createAppleSandboxCheckout(new Domain(reopened), writer, config, purchases);
  assert.throws(() => restarted.appleDispatch(first, command), conflict);
  assert.throws(() => restarted.appleReserve(alternate, attempt()), blocked);
  assert.throws(() => restarted.appleCancel(alternate, command), conflict);
  assert.deepEqual(await createAppleSandboxLifecycle(reopened, config, writer, { environment: 'Sandbox' })
    .reconcileKnown(first), { status: 'unavailable' });
  await deliver(reopened, first, '100', month, dispatchedAt - 1);
  await deliver(reopened, first, '101', year, clock.now);
  await deliver(reopened, second, '102', month, clock.now);
  clock.now += 1001;
  assert.deepEqual(purchases.entitlements(first.accountId).active, []);
  assert.equal(restarted.appleEligibility(first).allowed, false);
  await deliver(reopened, first, '103', month, clock.now);
  assert.throws(() => restarted.appleCancel(first, command), conflict);
  assert.deepEqual(purchases.entitlements(first.accountId).active, ['form_plus']);
  assert.equal(restarted.appleEligibility(first).allowed, false);
  clock.now += 1001;
  assert.equal(restarted.appleEligibility(first).allowed, true);
  assert.throws(() => restarted.appleReserve(first, command), conflict);
  assert.equal(restarted.appleReserve(first, attempt()).status, 'reserved');
});

test('an already observed transaction cannot settle another dispatch at the same timestamp', async t => {
  const { db, host, first, clock } = fixture(t);
  await deliver(db, first, '201', month, clock.now);
  const ledger = new ApplePurchaseService(db, config, { async verify() {
    return { transactionId: '201', originalTransactionId: '201', productId: month, purchaseDate: clock.now,
      signedDate: clock.now, expiresDate: clock.now + 1000, revocationDate: clock.now, appAccountToken: first.accountId,
      environment: 'Sandbox', bundleId: config.bundleId, inAppOwnershipType: 'PURCHASED',
      type: 'Auto-Renewable Subscription', quantity: 1 };
  } });
  const revoked = { productId: month, transactionId: '201', idempotencyKey: '201', jwsRepresentation: 'synthetic.revoked.signature' };
  const result = { status: 'rejected', code: 'apple_revoked' };
  assert.deepEqual(await ledger.deliver(first.accountId, revoked, first), result);
  const command = attempt();
  host.appleReserve(first, command);
  host.appleDispatch(first, command);
  assert.deepEqual(await ledger.deliver(first.accountId, revoked, first), result);
  assert.equal(host.appleEligibility(first).allowed, false);
  assert.equal(host.appleCancel(first, command).status, 'cancelled');
});

test('an expired session, suppression, or replacement authority fences every checkout operation', t => {
  const { db, host, first, alternate, second, ledger } = fixture(t);
  const command = attempt();
  host.appleReserve(first, command);
  db.prepare('UPDATE session SET expiresAt=0 WHERE id=?').run(alternate.sessionId);
  assert.throws(() => host.appleEligibility(alternate), { code: 'account_session_invalid' });
  ledger.recordDisable({ accountId: first.accountId, authUserId: first.authUserId, requestId: randomUUID(),
    disabledAtMs: Date.now(), epoch: 1 });
  assert.throws(() => host.appleEligibility(first), { code: 'account_disabled' });
  for (const action of [host.appleReserve, host.appleDispatch, host.appleCancel])
    assert.throws(() => action(first, command), { code: 'account_disabled' });
  assert.equal(host.appleEligibility(second).allowed, true);
  bindSuppressionAuthority(db, suppressionLedger().ledger);
  assert.throws(() => host.appleCancel(first, command), held);
  assert.throws(() => host.appleEligibility(second), held);
});

test('expired evidence closes only its own dispatched order and never issues an acknowledgement to finish', async t => {
  const { db, first, second, clock } = fixture(t);
  const writer = createCanonicalAccountWriter(db);
  const request = { productId: month, transactionId: '5001', idempotencyKey: 'storekit-delivery:5001',
    jwsRepresentation: 'synthetic.undelivered.signature' };
  const purchaseDate = clock.now + 1000;
  const service = new ApplePurchaseService(db, config, { async verify() {
    return { transactionId: request.transactionId, originalTransactionId: request.transactionId, productId: month,
      purchaseDate, signedDate: clock.now, expiresDate: purchaseDate + 1000, appAccountToken: first.accountId,
      environment: 'Sandbox', bundleId: config.bundleId, inAppOwnershipType: 'PURCHASED',
      type: 'Auto-Renewable Subscription', quantity: 1 };
  } });
  const host = createAppleSandboxCheckout(new Domain(db), writer, config, {
    ...createAppleSandboxPurchases(db, config), deliver: service.deliver.bind(service),
  });
  const firstOrder = attempt();
  host.appleReserve(first, firstOrder);
  host.appleDispatch(first, firstOrder);
  clock.now += 3000;
  assert.deepEqual(await host.appleVerify(first, request), { status: 'rejected', code: 'apple_expired' });
  assert.equal(host.appleEligibility(first).allowed, true);
  assert.deepEqual(recoverAppleReceipt(db, first, request, config.bundleId),
    { status: 'rejected', code: 'apple_expired_undelivered' });
  for (const [account, input] of [[second, request], [first, { ...request, jwsRepresentation: 'different.synthetic.signature' }]] as const)
    assert.deepEqual(recoverAppleReceipt(db, account, input, config.bundleId),
      { status: 'rejected', code: 'purchase_receipt_not_found' });
  const secondOrder = attempt();
  host.appleReserve(first, secondOrder);
  host.appleDispatch(first, secondOrder);
  await host.appleVerify(first, request);
  assert.equal(host.appleEligibility(first).allowed, false);
  assert.equal(db.prepare('SELECT count(*) FROM apple_purchase_deliveries').pluck().get(), 0);
  assert.equal(db.prepare('SELECT count(*) FROM apple_purchase_owners').pluck().get(), 0);
});
