import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { appendFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import test, { type TestContext } from 'node:test';
import { stripeLifecycleTableCoverage, stripeWebMigration, stripeWebTables } from '../../src/checkout/index.js';
import { stripeNamespace } from '../../src/checkout/configuration.js';
import { createCanonicalAccountWriter } from '../../src/integration/account-modules/canonical-writer.js';
import { createSourceAccountModules } from '../../src/integration/account-modules/index.js';
import { selectTestCommerce, type TestCommerceConfiguration } from '../../src/integration/commerce/admission.js';
import type { CommerceBindings, CommerceHost } from '../../src/integration/commerce/index.js';
import { lifecycleTableCoverage } from '../../src/lifecycle/coverage.js';
import { bindSuppressionAuthority } from '../../src/lifecycle/guards.js';
import { createRuntimeRequestFactories } from '../../src/lifecycle/request-factories.js';
import { AccountLifecycle } from '../../src/lifecycle/service.js';
import { admissionSchema, prepareRelocatedAdmission, RuntimeOwner } from '../../src/runtime-modules/admission.js';
import { fileDigest } from '../../src/runtime-modules/files.js';
import { migrationDigests, runtimeMigrations } from '../../src/runtime-modules/migrations.js';
import { createServer, createSubjectEligibilityProvider } from '../../src/server.js';
import { backupAndVerify, openStorage, type Sqlite } from '../../src/storage.js';
import { deployment, origin, provision, readAdmission, secret, start, type Deployment } from '../runtime-modules/fixture.js';

const selection: TestCommerceConfiguration = {
  mode: 'disposable-test',
  configuration: {
    apple: { environment: 'Sandbox', bundleId: 'org.example.form',
      products: [{ productId: 'form.plus.month', type: 'Auto-Renewable Subscription', entitlement: 'form_plus' }] },
    stripe: { enabled: true, livemode: false, stripeAccount: 'acct_synthetic',
      prices: { weekly: 'price_week', monthly: 'price_month', yearly: 'price_year' },
      apiKeyEnv: 'TEST_KEY', webhookSecretEnvs: ['TEST_SIGNATURE'],
      successUrl: 'https://example.invalid/return', cancelUrl: 'https://example.invalid/cancel' },
  },
  stripe: { secret: () => assert.fail('admission accessed a secret'), fetch: async () => assert.fail('unexpected network') },
};
const namespace = stripeNamespace(selection.configuration.stripe);

async function opening(t: TestContext, d: Deployment) {
  const owner = new RuntimeOwner(d.configuration, d.path);
  t.after(() => owner.close(false));
  const config = { runtimeOwner: owner, baseURL: origin, dbPath: d.path };
  const prepare = selectTestCommerce({ ...config, testCommerce: selection });
  owner.beforeOpen(d.path);
  const storage = await openStorage(d.path, runtimeMigrations);
  const { db } = storage;
  owner.attachMain(db);
  bindSuppressionAuthority(db, owner.ledger);
  const writer = createCanonicalAccountWriter(db);
  function admit(host: CommerceHost) {
    const lifecycle = writer.lifecycle;
    const factories = createRuntimeRequestFactories({ owner, db, lifecycle, purgeReadiness: writer.purgeReadiness,
      subjectEligibilityFor: actor => createSubjectEligibilityProvider(db, actor) });
    const modules = createSourceAccountModules(db, lifecycle);
    const adapters = [...factories.adapters, ...modules.adapters, host.lifecycleAdapter];
    return owner.admit(() => new AccountLifecycle(db, adapters, owner.ledger), factories.reconcileRestore);
  }
  return { owner, db, config, storage, writer, admit,
    prepare: (hasPromo?: CommerceBindings['hasPromo']) => prepare(storage, writer, hasPromo) };
}

function relocate(d: Deployment, backupPath: string): void {
  const previous = admissionSchema.parse(readAdmission(d));
  const destination = join(d.root, 'restored.sqlite');
  prepareRelocatedAdmission({ configuration: d.configuration, mainPath: d.path, expectedMain: previous.main,
    expectedGeneration: previous.databaseGeneration, expectedRevision: previous.revision, expectedPredecessorDigest: previous.closedDigest,
    backupPath, expectedBackupDigest: fileDigest(backupPath, d.configuration.ownerUid), destination,
    operationId: randomUUID(), provenance: 'synthetic commerce snapshot', oldWriterStopped: true });
  d.path = destination;
}

function seedActor(db: Sqlite) {
  const accountId = randomUUID(), authUserId = randomUUID(), sessionId = randomUUID(), now = Date.now();
  db.prepare('INSERT INTO "user"(id,name,email,emailVerified,createdAt,updatedAt) VALUES(?,?,?,?,?,?)')
    .run(authUserId, 'Synthetic', 'user@example.invalid', 0, now, now);
  db.prepare('INSERT INTO form_accounts VALUES(?,?,?)').run(accountId, authUserId, new Date(now).toISOString());
  db.prepare('INSERT INTO session(id,expiresAt,token,createdAt,updatedAt,userId) VALUES(?,?,?,?,?,?)')
    .run(sessionId, now + 60000, randomUUID(), now, now, authUserId);
  return { accountId, authUserId, sessionId, epoch: 0 };
}

function seedSubscription(db: Sqlite) {
  const { accountId, authUserId } = seedActor(db);
  db.prepare('INSERT INTO stripe_web_customers VALUES(?,?,?,?)').run(namespace, 'cus_example', accountId, 'cs_test_example');
  db.prepare(`INSERT INTO stripe_web_subscriptions VALUES(?,?,?,?,'price_month','form.plus.month','active',0,
    1,2000000000,1,1,1,0,0,0)`).run(namespace, 'sub_example', accountId, 'cus_example');
  return { accountId, authUserId };
}

const tables = (db: Sqlite) => (db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT GLOB 'sqlite_*'")
  .all() as { name: string }[]).map(row => row.name).sort();
const runtimeTables = lifecycleTableCoverage.filter(row => row.cohort === 'runtime16').map(row => row.table).sort();

test('default stays absent, explicit installation preserves runtime receipts and has a reversible pre-Stripe backup', async t => {
  const d = await deployment(t);
  await provision(d);
  const first = await opening(t, d);
  const { config, storage, writer, db, owner } = first;
  assert.throws(() => selectTestCommerce({ dbPath: d.path, baseURL: origin, testCommerce: selection }), /configuration_invalid/);
  assert.throws(() => selectTestCommerce({ ...config, testCommerce: selection, applePurchases: selection.configuration.apple }),
    /configuration_invalid/);
  assert.throws(() => selectTestCommerce({ ...config, baseURL: 'https://example.invalid', testCommerce: selection }), /configuration_invalid/);
  assert.throws(() => selectTestCommerce({ ...config, dbPath: join(d.root, 'other.sqlite'), testCommerce: selection }),
    /commerce_isolation_required/);
  const absent = selectTestCommerce(config);
  assert.equal(await absent(storage, writer), null);
  assert.deepEqual(tables(db), runtimeTables);
  const count = storage.migrationBackups.length;
  const host = await first.prepare();
  assert.ok(host);
  assert.equal(storage.migrationBackups.length, count + 1);
  assert.deepEqual(stripeLifecycleTableCoverage.map(row => row.table).sort(), [...stripeWebTables].sort());
  assert.ok(stripeLifecycleTableCoverage.every(row => row.disposition === 'retained'));
  assert.deepEqual(tables(db), [...runtimeTables, ...stripeWebTables].sort());
  assert.deepEqual(db.prepare('SELECT checksum FROM form_migrations ORDER BY version').all(),
    migrationDigests.map(checksum => ({ checksum })));
  await assert.rejects(absent(storage, writer), /commerce_selection_required/);
  await assert.rejects(first.prepare(), /commerce_preparation_consumed/);
  assert.equal(await host.appleNotification({}), 503);
  const lifecycle = first.admit(host);
  assert.deepEqual(lifecycle.adapters.filter(adapter => adapter.category === 'stripe-billing'), [host.lifecycleAdapter]);
  assert.equal(await host.appleNotification({}), 400);
  assert.throws(() => selectTestCommerce({ ...config, testCommerce: selection }), /commerce_opening_required/);
  owner.close(true);
  relocate(d, storage.migrationBackups[count]!);
  const restored = await start(d);
  assert.deepEqual(tables(restored.server.db), runtimeTables);
  assert.ok(!restored.server.lifecycle!.adapters.some(adapter => adapter.category === 'stripe-billing'));
  await restored.server.close();
});

test('restore replays independent suppression before service, clean restart preserves the pending cancellation', async t => {
  const d = await deployment(t);
  await provision(d);
  const first = await opening(t, d);
  first.admit((await first.prepare())!);
  const identity = seedSubscription(first.db);
  const backup = join(d.root, 'backups', 'before-disable.sqlite');
  await backupAndVerify(first.db, backup);
  first.owner.ledger.recordDisable({ ...identity, epoch: 1, requestId: randomUUID(), disabledAtMs: Date.now() });
  first.owner.close(true);
  relocate(d, backup);
  for (const fullBarrier of [true, false]) {
    const next = await opening(t, d);
    assert.equal(next.owner.fullBarrier, fullBarrier);
    if (fullBarrier) {
      const { apple, stripe } = selection.configuration;
      const changed = { ...selection, configuration: { apple, stripe: { ...stripe, successUrl: 'https://example.invalid/other' } } };
      const prepare = selectTestCommerce({ ...next.config, testCommerce: changed });
      await assert.rejects(prepare(next.storage, next.writer), /commerce_recovery_held/);
    }
    const host = await next.prepare();
    assert.ok(host);
    assert.deepEqual(next.storage.migrationBackups, []);
    assert.throws(() => next.owner.assertServing(), { code: 'runtime_admission_pending' });
    next.admit(host);
    next.owner.assertServing();
    assert.deepEqual(next.db.prepare('SELECT state,epoch FROM account_lifecycle').all(), [{ state: 'disabled', epoch: 1 }]);
    assert.deepEqual(next.db.prepare('SELECT suppressed,revision FROM stripe_web_subscriptions').all(), [{ suppressed: 1, revision: 2 }]);
    assert.deepEqual(next.db.prepare('SELECT account_id,state,reason FROM stripe_web_cancellations').all(),
      [{ account_id: identity.accountId, state: 'pending_external', reason: 'suppressed' }]);
    assert.deepEqual(next.db.prepare('SELECT id FROM session').all(), []);
    next.owner.close(true);
  }
});

test('server startup recovers a committed closure and a lost Stripe reply across clean restarts', async t => {
  const d = await deployment(t);
  await provision(d);
  const first = await opening(t, d);
  const lifecycle = first.admit((await first.prepare())!);
  const identity = seedSubscription(first.db);
  first.owner.ledger.recordDisable({ ...identity, epoch: 1, requestId: randomUUID(), disabledAtMs: Date.now() });
  lifecycle.reconcileRestore();
  first.owner.close(true);

  const calls: string[] = [];
  const price = { object: 'price', id: 'price_month', livemode: false, currency: 'usd', unit_amount: 2000,
    recurring: { interval: 'month', interval_count: 1 } };
  const subscription = { object: 'subscription', id: 'sub_example', customer: 'cus_example', livemode: false, created: 1,
    status: 'active', cancel_at_period_end: false, current_period_start: 1, current_period_end: 2000000000,
    items: { has_more: false, data: [{ quantity: 1, price }] } };
  const key = 'sk_test_' + randomBytes(24).toString('hex');
  const stripe: CommerceBindings['stripe'] = {
    secret: () => key,
    async fetch(url, init) {
      const path = new URL(url).pathname;
      calls.push(init.method + ' ' + path);
      if (path === '/v1/account') return Response.json({ object: 'account', id: selection.configuration.stripe.stripeAccount });
      if (init.method === 'DELETE') {
        subscription.status = 'canceled';
        throw new Error('synthetic lost reply');
      }
      return Response.json(subscription);
    },
  };
  for (const expected of ['unknown', 'canceled', 'canceled']) {
    const server = await createServer({ dbPath: d.path, baseURL: origin, secret, runtimeOwner: new RuntimeOwner(d.configuration, d.path),
      testCommerce: { ...selection, stripe } });
    try {
      await new Promise(resolve => setImmediate(resolve));
      assert.equal(server.db.prepare('SELECT state FROM stripe_web_cancellations').pluck().get(), expected);
      assert.equal(server.db.prepare('SELECT status FROM stripe_web_subscriptions').pluck().get(), expected === 'unknown' ? 'active' : 'canceled');
    } finally { await server.stop(0); }
  }
  const read = ['GET /v1/account', 'GET /v1/subscriptions/sub_example'];
  assert.deepEqual(calls, [...read, 'DELETE /v1/subscriptions/sub_example', ...read]);
});

test('preparation checks ledger, backup custody, empty adoption and migration history before adding tables', async t => {
  const d = await deployment(t);
  await provision(d);
  const { db, config, storage, writer, prepare, owner } = await opening(t, d);
  const prior = [...storage.migrationBackups];
  bindSuppressionAuthority(db, { currentSequence: () => 0, lookup: () => null, reconcileRestore: () => 0,
    recordDisable: () => assert.fail('unexpected disable') });
  await assert.rejects(prepare(), /commerce_storage_held/);
  bindSuppressionAuthority(db, owner.ledger);
  mkdirSync(join(d.root, 'backups', stripeWebMigration.name), { mode: 0o700 });
  await assert.rejects(selectTestCommerce({ ...config, testCommerce: selection })(storage, writer), { code: 'EEXIST' });
  db.prepare('INSERT INTO "user"(id,name,email,emailVerified,createdAt,updatedAt) VALUES(?,?,?,?,?,?)')
    .run(randomUUID(), 'Synthetic', 'user@example.invalid', 0, 1, 1);
  await assert.rejects(selectTestCommerce({ ...config, testCommerce: selection })(storage, writer), /commerce_fresh_store_required/);
  db.prepare("UPDATE form_migrations SET checksum='changed' WHERE version=16").run();
  await assert.rejects(selectTestCommerce({ ...config, testCommerce: selection })(storage, writer), /commerce_history_held/);
  assert.deepEqual(storage.migrationBackups, prior);
  assert.deepEqual(tables(db), runtimeTables);
  owner.close(false);
});

test('recovery refuses an uncovered namespace or missing schema object without attempting repair', async t => {
  const d = await deployment(t);
  await provision(d);
  const first = await opening(t, d);
  first.admit((await first.prepare())!);
  const { accountId } = seedSubscription(first.db);
  first.db.prepare('INSERT INTO stripe_web_customers VALUES(?,?,?,?)').run('stripe:test:acct_other', 'cus_other', accountId, 'cs_test_other');
  first.owner.close(true);
  const next = await opening(t, d);
  await assert.rejects(next.prepare(), /commerce_namespace_held/);
  next.db.exec('DROP INDEX stripe_web_pending_checkout');
  await assert.rejects(selectTestCommerce({ ...next.config, testCommerce: selection })(next.storage, next.writer), /stripe_schema_held/);
  assert.deepEqual(next.storage.migrationBackups, []);
  assert.equal(next.db.prepare("SELECT 1 FROM sqlite_master WHERE name='stripe_web_pending_checkout'").get(), undefined);
  assert.throws(() => next.owner.assertServing(), { code: 'runtime_admission_pending' });
  next.owner.close(false);
});

test('a changed rollback image holds a clean restart even with an intact Stripe schema', async t => {
  const d = await deployment(t);
  await provision(d);
  const first = await opening(t, d);
  first.admit((await first.prepare())!);
  first.owner.close(true);
  appendFileSync(first.storage.migrationBackups.at(-1)!, 'synthetic drift');
  const next = await opening(t, d);
  await assert.rejects(next.prepare(), /commerce_recovery_held/);
  assert.deepEqual(next.storage.migrationBackups, []);
  assert.throws(() => next.owner.assertServing(), { code: 'runtime_admission_pending' });
  next.owner.close(false);
});

test('a pending Apple request survives time and clean admission, with promo checks bound by the host', async t => {
  const d = await deployment(t);
  await provision(d);
  const first = await opening(t, d);
  let promo = true;
  const host = await first.prepare(() => promo);
  assert.ok(host);
  first.admit(host);
  const actor = seedActor(first.db);
  const attempt = { productId: 'form.plus.month', requestId: randomUUID() };
  assert.equal(host.appleEligibility(actor).allowed, false);
  assert.throws(() => host.appleReserve(actor, attempt), { code: 'apple_purchase_blocked' });
  await assert.rejects(host.checkout(actor, { plan: 'monthly' }, 'blocked'), { code: 'stripe_other_channel_unknown' });
  promo = false;
  const now = Date.now;
  const past = t.mock.method(Date, 'now', () => now() - 30 * 86400000);
  assert.equal(host.appleReserve(actor, attempt).status, 'reserved');
  assert.equal(host.appleDispatch(actor, attempt).status, 'dispatched');
  past.mock.restore();
  first.owner.close(true);
  const next = await opening(t, d);
  const restored = await next.prepare(() => false);
  assert.ok(restored);
  next.admit(restored);
  assert.equal(restored.appleEligibility(actor).allowed, false);
  assert.throws(() => restored.appleReserve(actor, attempt), { code: 'apple_purchase_blocked' });
  await assert.rejects(restored.checkout(actor, { plan: 'monthly' }, 'held'), { code: 'stripe_other_channel_unknown' });
  assert.equal(restored.appleCancel(actor, attempt).status, 'cancelled');
  assert.equal(restored.appleEligibility(actor).allowed, true);
  assert.throws(() => restored.appleReserve(actor, attempt), { code: 'apple_attempt_conflict' });
  next.db.exec('DROP TRIGGER stripe_web_apple_granted');
  next.owner.close(true);
  const drifted = await opening(t, d);
  await assert.rejects(drifted.prepare(), /stripe_schema_held/);
  assert.throws(() => drifted.owner.assertServing(), { code: 'runtime_admission_pending' });
  drifted.owner.close(false);
});
