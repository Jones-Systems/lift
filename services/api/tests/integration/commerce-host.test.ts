import assert from 'node:assert/strict';
import { createHmac, randomBytes, randomUUID } from 'node:crypto';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import test, { type TestContext } from 'node:test';
import Database from 'better-sqlite3';
import { applyStripeWebMigration, stripeApiVersion } from '../../src/checkout/index.js';
import { createCanonicalAccountWriter } from '../../src/integration/account-modules/canonical-writer.js';
import { createSourceAccountModules } from '../../src/integration/account-modules/index.js';
import { createCommerceHost, validateCommerceConfiguration, type CommerceBindings,
  type CommerceConfiguration } from '../../src/integration/commerce/index.js';
import { bindSuppressionAuthority } from '../../src/lifecycle/guards.js';
import { createRuntimeRequestFactories } from '../../src/lifecycle/request-factories.js';
import { AccountLifecycle } from '../../src/lifecycle/service.js';
import type { AccountContext } from '../../src/lifecycle/types.js';
import { runtimeRevocationGuard } from '../../src/purchases/notification.js';
import { recoverAppleReceipt } from '../../src/purchases/recover-receipt.js';
import { ApplePurchaseService } from '../../src/purchases/service.js';
import { admissionSchema, initializeAuthority, prepareRelocatedAdmission, RuntimeOwner } from '../../src/runtime-modules/admission.js';
import type { RuntimeModulesConfiguration } from '../../src/runtime-modules/configuration.js';
import { ledgerSchemaDigest } from '../../src/runtime-modules/currentness.js';
import { fileDigest } from '../../src/runtime-modules/files.js';
import { runtimeMigrations } from '../../src/runtime-modules/migrations.js';
import { createServer, createSubjectEligibilityProvider } from '../../src/server.js';
import { backupAndVerify, openStorage, type Sqlite } from '../../src/storage.js';
import { deployment, emails, origin, provision, secret } from '../runtime-modules/fixture.js';
import { copySeededStorageTemplate } from '../template-db.js';

const config: CommerceConfiguration = {
  apple: { bundleId: 'org.example.form', environment: 'Sandbox',
    products: [{ productId: 'form.plus.month', type: 'Auto-Renewable Subscription', entitlement: 'form_plus' },
      { productId: 'form.plus.year', type: 'Auto-Renewable Subscription', entitlement: 'form_plus' },
      { productId: 'form.legacy', type: 'Non-Consumable', entitlement: 'form_plus' },
      { productId: 'form.pass', type: 'Non-Renewing Subscription', entitlement: 'form_plus' }] },
  stripe: { enabled: true, livemode: false, stripeAccount: 'acct_synthetic',
    prices: { weekly: 'price_week', monthly: 'price_month', yearly: 'price_year' },
    apiKeyEnv: 'TEST_KEY', webhookSecretEnvs: ['TEST_SIGNATURE'],
    successUrl: 'https://example.invalid/return', cancelUrl: 'https://example.invalid/cancel' },
};
const monthly = { plan: 'monthly' };
const hosted = 'https://checkout.stripe.com/c/pay/cs_test_example#opaque';
const request = { transactionId: '10001', productId: 'form.plus.month',
  jwsRepresentation: 'synthetic.unsigned.transaction', idempotencyKey: 'receipt' };

function actor(db: Sqlite): AccountContext {
  const accountId = randomUUID(), authUserId = randomUUID(), sessionId = randomUUID(), now = Date.now();
  db.prepare('INSERT INTO "user"(id,name,email,emailVerified,createdAt,updatedAt) VALUES(?,?,?,?,?,?)')
    .run(authUserId, 'Synthetic', authUserId + '@example.invalid', 0, now, now);
  db.prepare('INSERT INTO form_accounts VALUES(?,?,?)').run(accountId, authUserId, new Date(now).toISOString());
  db.prepare('INSERT INTO session(id,expiresAt,token,createdAt,updatedAt,userId) VALUES(?,?,?,?,?,?)')
    .run(sessionId, now + 3_600_000, randomUUID(), now, now, authUserId);
  return { accountId, authUserId, sessionId, epoch: 0 };
}

function anotherSession(db: Sqlite, original: AccountContext): AccountContext {
  const alternate = { ...original, sessionId: randomUUID() };
  db.prepare(`INSERT INTO session(id,expiresAt,token,createdAt,updatedAt,userId)
    SELECT ?,expiresAt,?,createdAt,updatedAt,userId FROM session WHERE id=?`).run(alternate.sessionId, randomUUID(), original.sessionId);
  return alternate;
}

// Seed through the ledger's synthetic verifier. The host still uses Apple's real offline verifier.
async function applePurchase(db: Sqlite, user: AccountContext, purchaseDate = Date.now() - 1000) {
  const now = Date.now();
  const ledger = new ApplePurchaseService(db, config.apple, {
    async verify() {
      return { transactionId: request.transactionId, originalTransactionId: '10000', productId: request.productId,
        type: 'Auto-Renewable Subscription', bundleId: config.apple.bundleId, environment: 'Sandbox',
        appAccountToken: user.accountId, inAppOwnershipType: 'PURCHASED', quantity: 1, purchaseDate,
        expiresDate: now + 3_600_000, signedDate: now };
    },
  });
  assert.equal((await ledger.deliver(user.accountId, request, user)).status, 'delivered');
}

function stripeFixture() {
  const key = 'sk_test_' + randomBytes(24).toString('hex'), secret = 'whsec_' + randomBytes(24).toString('hex');
  const now = Math.floor(Date.now() / 1000);
  const price = { id: 'price_month', object: 'price', livemode: false, active: true, currency: 'usd', unit_amount: 2000,
    recurring: { interval: 'month', interval_count: 1 } };
  const session: Record<string, unknown> = { id: 'cs_test_example', object: 'checkout.session', mode: 'subscription',
    livemode: false, status: 'open', payment_status: 'unpaid', subscription: null, customer: null, payment_link: null, url: hosted };
  const subscription = { object: 'subscription', id: 'sub_example', customer: 'cus_example', status: 'active', livemode: false,
    cancel_at_period_end: false, created: now, current_period_start: now, current_period_end: now + 3600,
    items: { has_more: false, data: [{ price, quantity: 1 }] }, latest_invoice: 'in_example' };
  const responses: Record<string, unknown> = {
    account: { id: config.stripe.stripeAccount, object: 'account' },
    'prices/price_month': price,
    'prices/price_week': { ...price, id: 'price_week', unit_amount: 700, active: false, recurring: { interval: 'week', interval_count: 1 } },
    'prices/price_year': { ...price, id: 'price_year', unit_amount: 1, recurring: { interval: 'year', interval_count: 1 } },
    'checkout/sessions': session, 'checkout/sessions/cs_test_example': session, 'subscriptions/sub_example': subscription,
    'invoices/in_example': { object: 'invoice', id: 'in_example', customer: 'cus_example', subscription: 'sub_example',
      currency: 'usd', livemode: false, status: 'paid', paid: true, amount_paid: 2000, charge: 'ch_example' },
    'charges/ch_example': { object: 'charge', id: 'ch_example', customer: 'cus_example', invoice: 'in_example',
      currency: 'usd', livemode: false, paid: true, amount: 2000, amount_refunded: 0, refunded: false, disputed: false },
  };
  const calls: string[] = [], posts: string[] = [];
  const ports: CommerceBindings['stripe'] = {
    secret: name => name === 'TEST_KEY' ? key : name === 'TEST_SIGNATURE' ? secret : undefined,
    async fetch(url, init) {
      const path = url.slice('https://api.stripe.com/v1/'.length);
      calls.push(path);
      if (!url.startsWith('https://api.stripe.com/v1/') || !Object.hasOwn(responses, path)) throw new Error('Unexpected request');
      if (init.method === 'POST') {
        if (path !== 'checkout/sessions' || !(init.body instanceof URLSearchParams)) throw new Error('Unexpected checkout');
        posts.push(new Headers(init.headers).get('Idempotency-Key') ?? '');
        Object.assign(session, { client_reference_id: init.body.get('client_reference_id'), expires_at: Number(init.body.get('expires_at')),
          metadata: { form_request_id: init.body.get('metadata[form_request_id]') } });
      }
      return Response.json(responses[path]);
    },
  };
  const sign = (raw: Buffer) => 't=' + now + ',v1=' + createHmac('sha256', secret).update(now + '.').update(raw).digest('hex');
  const event = (type: string, payload: unknown, id = 'evt_example') => Buffer.from(JSON.stringify({
    object: 'event', id, type, created: now, livemode: false, api_version: stripeApiVersion, data: { object: payload },
  }, null, 2));
  const complete = () => {
    Object.assign(session, { status: 'complete', payment_status: 'paid', subscription: 'sub_example', customer: 'cus_example', url: null });
    return event('checkout.session.completed', session);
  };
  return { ports, calls, posts, sign, event, complete, subscription, session, price };
}

type RelocatableRuntime = {
  root: string;
  configuration: RuntimeModulesConfiguration;
  currentPath: string;
  backupPath: string;
  backupDigest: string;
  runIndex: number;
};

let sharedRuntime: Promise<RelocatableRuntime> | null = null;

async function openRuntimeStorage(configuration: RuntimeModulesConfiguration, dbPath: string) {
  const owner = new RuntimeOwner(configuration, dbPath);
  try {
    owner.beforeOpen(dbPath);
    const storage = await openStorage(dbPath, runtimeMigrations);
    try {
      const { db } = storage;
      owner.attachMain(db);
      bindSuppressionAuthority(db, owner.ledger);
      const writer = createCanonicalAccountWriter(db);
      const factories = createRuntimeRequestFactories({ owner, db, lifecycle: writer.lifecycle, purgeReadiness: writer.purgeReadiness,
        subjectEligibilityFor: current => createSubjectEligibilityProvider(db, current) });
      const modules = createSourceAccountModules(db, writer.lifecycle);
      owner.admit(() => new AccountLifecycle(db, [...factories.adapters, ...modules.adapters], owner.ledger), factories.reconcileRestore);
      return { owner, db, writer };
    } catch (error) {
      if (storage.db.open) storage.db.close();
      throw error;
    }
  } catch (error) {
    owner.close(false);
    throw error;
  }
}

function getSharedRuntime(): Promise<RelocatableRuntime> {
  return sharedRuntime ??= (async () => {
    const root = mkdtempSync(join(homedir(), '.form-commerce-host-shared-'));
    chmodSync(root, 0o700);
    process.on('exit', () => { rmSync(root, { recursive: true, force: true }); });
    mkdirSync(join(root, 'backups'), { mode: 0o700 });
    const initialPath = join(root, 'main.sqlite');
    await copySeededStorageTemplate(initialPath, 'runtime-seed-7', async templatePath => {
      const template = await createServer({ dbPath: templatePath, baseURL: origin, secret,
        registration: { mode: 'allowlist', emails: [...emails] } });
      await template.close();
    });
    const configuration: RuntimeModulesConfiguration = {
      version: 1, mode: 'private-modules', authorityDirectory: join(root, 'authority'),
      authorityId: randomUUID(), ownerUid: process.getuid!(), publicLifecycle: 'disabled',
      communityLimiter: 'bounded-single-process-v1',
    };
    initializeAuthority({
      configuration, mainPath: initialPath, expectedMainDigest: fileDigest(initialPath, configuration.ownerUid),
      operationId: randomUUID(), expectedAbsence: true, expectedSchemaDigest: ledgerSchemaDigest,
    });
    const { owner, db } = await openRuntimeStorage(configuration, initialPath);
    const backupPath = join(root, 'backups', 'clean-runtime16-stripe.sqlite');
    try {
      applyStripeWebMigration(db);
      await backupAndVerify(db, backupPath);
      owner.close(true);
    } finally {
      if (db.open) db.close();
    }
    const backupDigest = fileDigest(backupPath, configuration.ownerUid);
    return { root, configuration, currentPath: initialPath, backupPath, backupDigest, runIndex: 0 };
  })();
}

async function fixture(t: TestContext, options: { isolated?: boolean } = {}) {
  let db: Sqlite;
  let owner: RuntimeOwner;
  let writer: ReturnType<typeof createCanonicalAccountWriter>;
  if (options.isolated) {
    const d = await deployment(t);
    await provision(d);
    const opened = await openRuntimeStorage(d.configuration, d.path);
    ({ db, owner, writer } = opened);
    t.after(() => {
      try { owner.close(false); } finally { if (db.open) db.close(); }
    });
  } else {
    const shared = await getSharedRuntime();
    const previousPath = shared.currentPath;
    const previous = admissionSchema.parse(JSON.parse(readFileSync(join(shared.configuration.authorityDirectory, 'admission.json'), 'utf8')));
    const destination = join(shared.root, `run-${++shared.runIndex}.sqlite`);
    prepareRelocatedAdmission({
      configuration: shared.configuration, mainPath: previousPath, expectedMain: previous.main,
      expectedGeneration: previous.databaseGeneration, expectedRevision: previous.revision,
      expectedPredecessorDigest: previous.closedDigest, backupPath: shared.backupPath,
      expectedBackupDigest: shared.backupDigest, destination, operationId: randomUUID(),
      provenance: 'synthetic commerce host clean reset', oldWriterStopped: true,
    });
    shared.currentPath = destination;
    rmSync(previousPath, { force: true });
    const opened = await openRuntimeStorage(shared.configuration, destination);
    ({ db, owner, writer } = opened);
    t.after(() => {
      try { owner.close(true); } finally { if (db.open) db.close(); }
    });
  }
  const stripe = stripeFixture();
  const bindings: CommerceBindings = { owner, writer, stripe: stripe.ports };
  const compose = () => createCommerceHost(db, config, bindings)!;
  if (options.isolated) {
    assert.throws(compose, /stripe_schema_held/);
    applyStripeWebMigration(db);
  }
  return { db, owner, stripe, bindings, compose, host: compose(), first: actor(db), second: actor(db) };
}

test('commerce needs explicit test selection, durable ownership and the original suppression authority', async t => {
  const memory = new Database(':memory:');
  t.after(() => memory.close());
  assert.equal(createCommerceHost(memory), null);
  assert.throws(() => validateCommerceConfiguration({ ...config, apple: { ...config.apple, environment: 'Production' } }));
  assert.throws(() => validateCommerceConfiguration({ ...config, stripe: { ...config.stripe, livemode: true } }));
  assert.throws(() => validateCommerceConfiguration({ ...config, activeOtherChannel: 'none' }));
  const { db, host, first, second, bindings, stripe } = await fixture(t, { isolated: true });
  assert.throws(() => createCommerceHost(memory, config, bindings), /commerce_bindings_required/);
  assert.throws(() => createCommerceHost(db, config, { ...bindings, writer: createCanonicalAccountWriter(memory) }),
    /commerce_bindings_required/);
  const stale = createCommerceHost(db, config, { ...bindings, stripe: { ...stripe.ports, async fetch(url, init) {
    const response = await stripe.ports.fetch(url, init);
    db.prepare('UPDATE session SET expiresAt=0 WHERE id=?').run(second.sessionId);
    return response;
  } } })!;
  await assert.rejects(stale.catalog(second), { code: 'account_session_invalid' });
  const calls = stripe.calls.length;
  assert.ok(calls > 0);
  bindSuppressionAuthority(db, { currentSequence: () => 0, lookup: () => null, reconcileRestore: () => 0,
    recordDisable: () => { throw new Error('unexpected write'); } });
  await assert.rejects(host.checkout(first, monthly, 'key'), { code: 'commerce_store_unavailable' });
  assert.equal(await host.stripeWebhook(Buffer.from('{}'), undefined), 503);
  assert.equal(await host.appleNotification({ signedPayload: 'untrusted' }), 503);
  assert.equal(stripe.calls.length, calls);
});

test('authenticated catalog, same-key recovery, signed fulfillment and conflicting replay stay account scoped', async t => {
  const { db, host, first, second, stripe, compose } = await fixture(t);
  await assert.rejects(host.catalog({ ...first, sessionId: second.sessionId }), { code: 'account_session_invalid' });
  await assert.rejects(host.checkout(first, { ...monthly, accountId: second.accountId }, 'key'), { code: 'invalid_request' });
  await assert.rejects(host.checkout(first, monthly, undefined), { code: 'idempotency_key_required' });
  assert.equal(stripe.calls.length, 0);
  const catalog = { environment: 'test', plans: [{ plan: 'monthly', label: 'Monthly', priceLabel: '$20.00 USD / month' }] };
  assert.deepEqual(await host.catalog(first), catalog);
  assert.equal(host.entitlements(first).applePurchaseAllowed, true);
  assert.deepEqual(await host.checkout(first, monthly, 'key'), { url: hosted });
  assert.deepEqual(await compose().catalog(first), { ...catalog, resume: 'monthly' });
  assert.deepEqual(await compose().checkout(first, monthly, 'key'), { url: hosted });
  assert.deepEqual(await compose().checkout(first, { ...monthly, resume: true }, 'fresh-key'), { url: hosted });
  assert.throws(() => host.appleReserve(first, { productId: request.productId, requestId: randomUUID() }),
    { code: 'apple_purchase_blocked' });
  assert.equal(stripe.posts.length, 1);
  assert.match(stripe.posts[0]!, /^[a-f0-9]{64}$/);
  await assert.rejects(host.checkout(first, { plan: 'weekly' }, 'key'), { code: 'idempotency_mismatch' });
  await assert.rejects(host.checkout(first, monthly, 'other'), { code: 'stripe_checkout_pending' });
  assert.deepEqual(host.entitlements(first), { grants: [], active: [], applePurchaseAllowed: false, dualChannelConflict: false });
  const early = stripe.event('customer.subscription.updated', stripe.subscription, 'evt_early');
  assert.equal(await host.stripeWebhook(early, stripe.sign(early)), 503);
  const paid = stripe.complete();
  const compacted = Buffer.from(JSON.stringify(JSON.parse(paid.toString())));
  assert.equal(await host.stripeWebhook(compacted, stripe.sign(paid)), 400);
  assert.deepEqual(host.entitlements(first).active, []);
  assert.equal(await host.stripeWebhook(paid, stripe.sign(paid)), 200);
  const calls = stripe.calls.length;
  assert.equal(await compose().stripeWebhook(paid, stripe.sign(paid)), 200);
  assert.equal(stripe.calls.length, calls);
  assert.equal(await host.stripeWebhook(early, stripe.sign(early)), 200);
  const result = host.entitlements(first);
  assert.deepEqual(result.active, ['form_plus']);
  assert.deepEqual(result.grants.map(g => [g.source, g.environment]), [['stripe', 'test']]);
  assert.equal(result.applePurchaseAllowed, false);
  assert.equal(host.entitlements(second).applePurchaseAllowed, true);
  assert.deepEqual(host.entitlements(second).active, []);
  await assert.rejects(host.catalog(first), { code: 'already_subscribed_stripe' });
  const variant = stripe.event('checkout.session.completed', { ...stripe.session, customer: 'cus_other' });
  assert.equal(await host.stripeWebhook(variant, stripe.sign(variant)), 400);
  assert.deepEqual(host.entitlements(first).active, []);
  assert.equal(host.entitlements(first).applePurchaseAllowed, false);
  assert.deepEqual(db.prepare('SELECT kind FROM stripe_web_conflicts').all(), [{ kind: 'event_variant' }]);
});

test('Apple verification and reconciliation enforce proof and ownership, including a late dual payment', async t => {
  const { db, host, first, second, stripe, bindings, owner } = await fixture(t, { isolated: true });
  const original = { originalTransactionId: '10000' };
  await assert.rejects(host.appleVerify(first, request, 'mismatch'), { code: 'idempotency_mismatch' });
  assert.deepEqual(await host.appleVerify(first, request), { status: 'rejected', code: 'apple_jws_invalid' });
  assert.equal(await host.appleNotification({ signedPayload: 'synthetic.unsigned.notification' }), 400);
  assert.deepEqual(await host.appleReconcile(first, original), { status: 'unavailable' });
  await host.checkout(first, monthly, 'key');
  await applePurchase(db, first);
  const calls = stripe.calls.length;
  assert.equal((await host.catalog(first)).resume, 'monthly');
  await assert.rejects(host.checkout(first, monthly, 'key'), { code: 'already_subscribed_other_channel' });
  assert.equal(stripe.calls.length, calls);
  const queries: string[] = [];
  const refresh = createCommerceHost(db, config, { ...bindings, appleStatus: { appAppleId: 42,
    client: { async getAllSubscriptionStatuses(id) { queries.push(id); throw new Error('Synthetic outage'); } } } })!;
  assert.deepEqual(await refresh.appleReconcile(second, original), { status: 'rejected' });
  assert.deepEqual(queries, []);
  assert.deepEqual(await refresh.appleReconcile(first, original), { status: 'unknown' });
  assert.deepEqual(queries, ['10000']);
  assert.deepEqual(await refresh.appleRestore(second), { status: 'reconciled' });
  assert.deepEqual(queries, ['10000']);
  assert.deepEqual(await refresh.appleRestore(first), { status: 'incomplete' });
  assert.deepEqual(queries, ['10000', '10000']);
  const paid = stripe.complete();
  assert.equal(await host.stripeWebhook(paid, stripe.sign(paid)), 200);
  assert.equal(host.entitlements(first).dualChannelConflict, true);
  assert.deepEqual(host.entitlements(first).active, ['form_plus']);
  assert.deepEqual(db.prepare('SELECT kind FROM stripe_web_conflicts').all(), [{ kind: 'dual_channel_conflict' }]);
  assert.equal(host.lifecycleAdapter.inventory(first).status, 'retained');
  assert.equal(host.lifecycleAdapter.inventory(second).count, 0);
  assert.throws(() => host.lifecycleAdapter.suppress(first.accountId, 1), { code: 'canonical_writer_unproved' });
  const record = owner.ledger.recordDisable({ accountId: first.accountId, epoch: 1, authUserId: first.authUserId,
    requestId: randomUUID(), disabledAtMs: Date.now() });
  assert.throws(() => host.entitlements(first), { code: 'account_disabled' });
  assert.throws(() => host.appleEligibility(first), { code: 'account_disabled' });
  assert.throws(() => host.appleReserve(first, {}), { code: 'account_disabled' });
  assert.throws(() => host.appleDispatch(first, {}), { code: 'account_disabled' });
  assert.throws(() => host.appleCancel(first, {}), { code: 'account_disabled' });
  await assert.rejects(host.appleRestore(first), { code: 'account_disabled' });
  db.transaction(() => {
    db.prepare("UPDATE account_lifecycle SET state='disabled',epoch=?,disabled_at_ms=?,suppression_seq=? WHERE account_id=?")
      .run(record.epoch, record.disabledAtMs, record.sequence, record.accountId);
    assert.equal(host.lifecycleAdapter.suppress(first.accountId, record.epoch).status, 'complete');
    assert.equal(host.lifecycleAdapter.verifySuppressed(first.accountId, record.epoch).status, 'complete');
  }).immediate();
  assert.deepEqual(db.prepare('SELECT state FROM stripe_web_cancellations').all(), [{ state: 'pending_external' }]);
  assert.equal(host.entitlements(second).applePurchaseAllowed, true);
});

test('only a fresh attempt may dispatch, and only its original actor and product may cancel it', async t => {
  const { db, host, compose, first, second, stripe } = await fixture(t);
  const attempt = { productId: request.productId, requestId: 'abcdef01-2345-4678-9abc-def012345678' };
  const next = { ...attempt, requestId: randomUUID() };
  const alternate = anotherSession(db, first);
  const eligibility = { accountId: first.accountId, bundleId: config.apple.bundleId, environment: 'Sandbox', allowed: true,
    productIds: ['form.plus.month', 'form.plus.year'] };
  assert.deepEqual(host.appleEligibility(first), eligibility);
  for (const invalid of [null, { ...attempt, accountId: second.accountId }, { ...attempt, requestId: 'bad' },
    { ...attempt, productId: 'unknown' }, { ...attempt, status: 'cancelled' },
    { ...attempt, productId: 'form.legacy' }, { ...attempt, productId: 'form.pass' }]) {
    assert.throws(() => host.appleReserve(first, invalid), { code: 'invalid_request' });
    assert.throws(() => host.appleDispatch(first, invalid), { code: 'invalid_request' });
    assert.throws(() => host.appleCancel(first, invalid), { code: 'invalid_request' });
  }
  assert.throws(() => db.transaction(() => host.appleReserve(first, attempt))(), { code: 'commerce_write_unavailable' });
  assert.throws(() => host.appleDispatch(first, attempt), { code: 'apple_attempt_conflict' });
  assert.deepEqual(host.appleReserve(first, attempt), { ...attempt, accountId: first.accountId, status: 'reserved' });
  assert.throws(() => db.transaction(() => host.appleDispatch(first, attempt))(), { code: 'commerce_write_unavailable' });
  assert.throws(() => host.appleDispatch({ ...first, epoch: 1 }, attempt), { code: 'account_epoch_changed' });
  assert.throws(() => host.appleDispatch(first, { ...attempt, requestId: attempt.requestId.toUpperCase() }),
    { code: 'apple_attempt_conflict' });
  assert.deepEqual(compose().appleEligibility(alternate), { ...eligibility, allowed: false });
  assert.equal(host.appleEligibility(second).allowed, true);
  assert.equal(host.lifecycleAdapter.inventory(first).count, 1);
  assert.equal(host.lifecycleAdapter.inventory(second).count, 0);
  assert.throws(() => compose().appleReserve(first, attempt), { code: 'apple_purchase_blocked' });
  assert.throws(() => host.appleReserve(alternate, next), { code: 'apple_purchase_blocked' });
  for (const other of [alternate, second]) {
    assert.throws(() => host.appleDispatch(other, attempt), { code: 'apple_attempt_conflict' });
    assert.throws(() => host.appleCancel(other, attempt), { code: 'apple_attempt_conflict' });
  }
  for (const wrong of [next, { ...attempt, productId: 'form.plus.year' }]) {
    assert.throws(() => host.appleDispatch(first, wrong), { code: 'apple_attempt_conflict' });
    assert.throws(() => host.appleCancel(first, wrong), { code: 'apple_attempt_conflict' });
  }
  assert.deepEqual(await host.appleVerify(first, request), { status: 'rejected', code: 'apple_jws_invalid' });
  assert.deepEqual(await host.appleRestore(first), { status: 'unavailable' });
  assert.deepEqual(host.entitlements(first), { grants: [], active: [], applePurchaseAllowed: false, dualChannelConflict: false });
  await assert.rejects(host.catalog(first), { code: 'stripe_other_channel_unknown' });
  await assert.rejects(host.checkout(first, monthly, 'first'), { code: 'stripe_other_channel_unknown' });
  assert.deepEqual(stripe.calls, []);
  assert.deepEqual(compose().appleCancel(first, attempt), { ...attempt, accountId: first.accountId, status: 'cancelled' });
  assert.throws(() => host.appleDispatch(first, attempt), { code: 'apple_attempt_conflict' });
  assert.deepEqual(host.appleEligibility(first), eligibility);
  assert.throws(() => host.appleReserve(first, { ...attempt, requestId: attempt.requestId.toUpperCase() }),
    { code: 'apple_attempt_conflict' });
  assert.equal(host.appleReserve(first, next).status, 'reserved');
  assert.throws(() => host.appleCancel(first, attempt), { code: 'apple_attempt_conflict' });
  assert.deepEqual(compose().appleDispatch(first, next), { ...next, accountId: first.accountId, status: 'dispatched' });
  assert.throws(() => host.appleDispatch(first, next), { code: 'apple_attempt_conflict' });
  assert.equal(host.appleEligibility(first).allowed, false);
  await applePurchase(db, first, Date.now());
  assert.throws(() => host.appleCancel(first, next), { code: 'apple_attempt_conflict' });
  assert.deepEqual(db.prepare('SELECT state,transaction_id FROM stripe_web_apple_attempts ORDER BY rowid').all(),
    [{ state: 'cancelled', transaction_id: null }, { state: 'settled', transaction_id: request.transactionId }]);
  assert.deepEqual(host.entitlements(first).active, ['form_plus']);
});

test('lost reservations expire at two minutes and either store can supersede them after sign-out', async t => {
  const { db, host, first, second, compose, stripe } = await fixture(t);
  const alternate = anotherSession(db, first);
  const attempt = { productId: request.productId, requestId: randomUUID() };
  const next = { ...attempt, requestId: randomUUID() };
  let now = Date.now() - 120_000;
  t.mock.method(Date, 'now', () => now);
  host.appleReserve(first, attempt);
  host.appleReserve(second, attempt);
  db.prepare('UPDATE session SET expiresAt=0 WHERE id=?').run(first.sessionId);
  assert.throws(() => host.appleDispatch(first, attempt), { code: 'account_session_invalid' });
  assert.throws(() => host.appleDispatch(alternate, attempt), { code: 'apple_attempt_conflict' });
  now += 119_999;
  assert.equal(host.appleEligibility(alternate).allowed, false);
  assert.throws(() => host.appleReserve(alternate, next), { code: 'apple_purchase_blocked' });
  await assert.rejects(host.checkout(second, monthly, 'early'), { code: 'stripe_other_channel_unknown' });
  assert.deepEqual(stripe.calls, []);
  now++;
  const recovered = compose();
  assert.equal(recovered.entitlements(alternate).applePurchaseAllowed, true);
  assert.equal(recovered.appleEligibility(second).allowed, true);
  assert.throws(() => recovered.appleDispatch(second, attempt), { code: 'apple_attempt_conflict' });
  assert.throws(() => recovered.appleReserve(alternate, attempt), { code: 'apple_attempt_conflict' });
  assert.equal(recovered.appleReserve(second, next).status, 'reserved');
  assert.equal((await recovered.catalog(alternate)).plans[0]?.plan, 'monthly');
  assert.deepEqual(await recovered.checkout(alternate, monthly, 'after-expiry'), { url: hosted });
  assert.deepEqual(db.prepare('SELECT state,dispatched_at_ms FROM stripe_web_apple_attempts WHERE request_id=?').all(attempt.requestId),
    [{ state: 'superseded', dispatched_at_ms: null }, { state: 'superseded', dispatched_at_ms: null }]);
  now--;
  assert.throws(() => host.appleDispatch(second, attempt), { code: 'apple_attempt_conflict' });
  assert.throws(() => host.appleDispatch(second, next), { code: 'apple_attempt_conflict' });
  assert.throws(() => host.appleDispatch(alternate, attempt), { code: 'apple_purchase_blocked' });
  now++;
  assert.equal(host.appleDispatch(second, next).status, 'dispatched');
});

test('a lost dispatch response never times out or permits a replay or cross-session cancellation', async t => {
  const { db, host, first, compose, stripe } = await fixture(t);
  const alternate = anotherSession(db, first);
  const attempt = { productId: request.productId, requestId: randomUUID() };
  let now = Date.now() - 30 * 86_400_000;
  const past = t.mock.method(Date, 'now', () => now);
  host.appleReserve(first, attempt);
  now += 119_999;
  assert.equal(host.appleDispatch(first, attempt).status, 'dispatched');
  past.mock.restore();
  const recovered = compose();
  assert.equal(recovered.appleEligibility(alternate).allowed, false);
  assert.throws(() => recovered.appleDispatch(first, attempt), { code: 'apple_attempt_conflict' });
  assert.throws(() => recovered.appleReserve(first, { ...attempt, requestId: randomUUID() }), { code: 'apple_purchase_blocked' });
  assert.throws(() => recovered.appleCancel(alternate, attempt), { code: 'apple_attempt_conflict' });
  await assert.rejects(recovered.catalog(first), { code: 'stripe_other_channel_unknown' });
  await assert.rejects(recovered.checkout(alternate, monthly, 'held'), { code: 'stripe_other_channel_unknown' });
  assert.deepEqual(stripe.calls, []);
  assert.equal(recovered.appleCancel(first, attempt).status, 'cancelled');
  assert.throws(() => host.appleDispatch(first, attempt), { code: 'apple_attempt_conflict' });
  assert.equal(host.appleEligibility(alternate).allowed, true);
});

test('dispatch rechecks promo and independent payment evidence in the active write', async t => {
  const { db, host, first, bindings } = await fixture(t);
  const attempt = { productId: request.productId, requestId: randomUUID() };
  host.appleReserve(first, attempt);
  const stale = createCommerceHost(db, config, { ...bindings, hasPromo: actor => {
    db.prepare('UPDATE session SET expiresAt=0 WHERE id=?').run(actor.sessionId);
    return false;
  } })!;
  assert.throws(() => stale.appleDispatch(first, attempt), { code: 'account_session_invalid' });
  const promo = createCommerceHost(db, config, { ...bindings, hasPromo: () => db.inTransaction })!;
  assert.throws(() => promo.appleDispatch(first, attempt), { code: 'apple_purchase_blocked' });
  const unknown = createCommerceHost(db, config, { ...bindings, hasPromo: () => { throw new Error('unavailable'); } })!;
  assert.throws(() => unknown.appleDispatch(first, attempt), { code: 'apple_purchase_blocked' });
  await applePurchase(db, first, Date.now());
  assert.throws(() => host.appleDispatch(first, attempt), { code: 'apple_purchase_blocked' });
  assert.deepEqual(db.prepare('SELECT state,transaction_id FROM stripe_web_apple_attempts').get(),
    { state: 'prepared', transaction_id: null });
  assert.equal(host.appleCancel(first, attempt).status, 'cancelled');
  assert.deepEqual(host.entitlements(first).active, ['form_plus']);
});

test('Stripe rechecks the Apple lock and promo inside its write after asynchronous price lookup', async t => {
  const { db, host, bindings, first, second, stripe } = await fixture(t);
  const attempt = { productId: request.productId, requestId: randomUUID() };
  const racing = host.checkout(first, monthly, 'before-apple');
  assert.equal(host.appleReserve(first, attempt).status, 'reserved');
  await assert.rejects(racing, { code: 'stripe_other_channel_unknown' });
  assert.equal(stripe.posts.length, 0);
  const promo = createCommerceHost(db, config, { ...bindings, hasPromo: actor =>
    actor.accountId === second.accountId && db.inTransaction })!;
  await assert.rejects(promo.checkout(second, monthly, 'before-promo'), { code: 'stripe_other_channel_unknown' });
  assert.equal(stripe.posts.length, 0);
  assert.equal(db.prepare('SELECT 1 FROM stripe_web_checkouts').get(), undefined);
  assert.equal(promo.appleEligibility(second).allowed, false);
  assert.throws(() => promo.appleReserve(second, attempt), { code: 'apple_purchase_blocked' });
  const unknown = createCommerceHost(db, config, { ...bindings, hasPromo: () => { throw new Error('unavailable'); } })!;
  assert.equal(unknown.appleEligibility(second).allowed, false);
  await assert.rejects(unknown.catalog(second), { code: 'stripe_other_channel_unknown' });
  await assert.rejects(unknown.checkout(second, monthly, 'unknown'), { code: 'stripe_other_channel_unknown' });
  assert.equal(stripe.posts.length, 0);
});

test('a restored purchase from before dispatch cannot settle the attempt and cancellation cannot revoke access', async t => {
  const { db, host, first, stripe } = await fixture(t);
  const earlier = Date.now() - 60_000;
  const attempt = { productId: request.productId, requestId: randomUUID() };
  const past = t.mock.method(Date, 'now', () => earlier - 1);
  host.appleReserve(first, attempt);
  past.mock.restore();
  host.appleDispatch(first, attempt);
  await applePurchase(db, first, earlier);
  assert.deepEqual(db.prepare('SELECT state,transaction_id FROM stripe_web_apple_attempts').get(),
    { state: 'dispatched', transaction_id: null });
  assert.equal(host.appleCancel(first, attempt).status, 'cancelled');
  assert.deepEqual(host.entitlements(first).active, ['form_plus']);
  assert.equal(host.appleEligibility(first).allowed, false);
  await assert.rejects(host.checkout(first, monthly, 'after-restore'), { code: 'already_subscribed_other_channel' });
  assert.deepEqual(stripe.calls, []);
});

test('Apple arriving after Stripe records the paid conflict before any read, even under a promo', async t => {
  const { db, host, bindings, first, second, stripe, compose } = await fixture(t);
  await host.checkout(first, monthly, 'checkout');
  const promo = createCommerceHost(db, config, { ...bindings, hasPromo: actor => actor.accountId === first.accountId })!;
  assert.equal((await promo.catalog(first)).resume, 'monthly');
  await assert.rejects(promo.checkout(first, { ...monthly, resume: true }, 'resume-under-promo'),
    { code: 'stripe_other_channel_unknown' });
  const paid = stripe.complete();
  assert.equal(await promo.stripeWebhook(paid, stripe.sign(paid)), 200);
  assert.equal(db.prepare('SELECT 1 FROM stripe_web_conflicts').get(), undefined);
  const now = Date.now();
  await applePurchase(db, first, now);
  await applePurchase(db, first, now);
  assert.deepEqual(db.prepare('SELECT kind,account_id,subscription_id,state FROM stripe_web_conflicts').all(),
    [{ kind: 'dual_channel_conflict', account_id: first.accountId, subscription_id: 'sub_example', state: 'held' }]);
  assert.equal(compose().entitlements(first).dualChannelConflict, true);
  assert.deepEqual(host.entitlements(first).active, ['form_plus']);
  assert.equal(host.entitlements(second).dualChannelConflict, false);
});

test('a locally expired checkout still advertises only resume until Stripe confirms expiry', async t => {
  const { host, first, compose, stripe } = await fixture(t);
  const now = Date.now;
  const past = t.mock.method(Date, 'now', () => now() - 7200000);
  await compose().checkout(first, monthly, 'original');
  past.mock.restore();
  assert.equal((await host.catalog(first)).resume, 'monthly');
  assert.equal(host.appleEligibility(first).allowed, false);
  await assert.rejects(host.checkout(first, monthly, 'fresh'), { code: 'stripe_checkout_pending' });
  await assert.rejects(host.checkout(first, { ...monthly, resume: true }, 'read'), { code: 'stripe_checkout_pending' });
  assert.equal(host.appleEligibility(first).allowed, false);
  Object.assign(stripe.session, { status: 'expired', url: null });
  await assert.rejects(host.checkout(first, { ...monthly, resume: true }, 'confirm'), { code: 'stripe_checkout_closed' });
  assert.equal((await host.catalog(first)).resume, undefined);
  assert.equal(host.appleEligibility(first).allowed, true);
  await assert.rejects(host.checkout(first, { ...monthly, resume: true }, 'again'), { code: 'stripe_checkout_closed' });
  assert.equal(stripe.posts.length, 1);
});

test('a never-delivered expired order releases the shared hold without granting access or finishing a transaction', async t => {
  const { db, host, first } = await fixture(t);
  const now = Date.now();
  const order = { productId: request.productId, requestId: randomUUID() };
  const past = t.mock.method(Date, 'now', () => now - 5000);
  host.appleReserve(first, order);
  host.appleDispatch(first, order);
  past.mock.restore();
  const service = new ApplePurchaseService(db, config.apple, { async verify() {
    return { transactionId: request.transactionId, originalTransactionId: request.transactionId, productId: request.productId,
      purchaseDate: now - 4000, expiresDate: now - 1000, signedDate: now, appAccountToken: first.accountId,
      environment: 'Sandbox', bundleId: config.apple.bundleId, inAppOwnershipType: 'PURCHASED',
      type: 'Auto-Renewable Subscription', quantity: 1 };
  } });
  t.mock.method(ApplePurchaseService.prototype, 'deliver', service.deliver.bind(service));
  assert.deepEqual(await host.appleVerify(first, request), { status: 'rejected', code: 'apple_expired' });
  assert.deepEqual(db.prepare('SELECT state, transaction_id FROM stripe_web_apple_attempts').get(),
    { state: 'expired', transaction_id: null });
  assert.equal(host.appleEligibility(first).allowed, true);
  assert.deepEqual(host.entitlements(first).active, []);
  assert.deepEqual(recoverAppleReceipt(db, first, request, config.apple.bundleId),
    { status: 'rejected', code: 'apple_expired_undelivered' });
  assert.equal(db.prepare('SELECT count(*) FROM apple_purchase_deliveries').pluck().get(), 0);
});

test('a revoked first delivery closes only its matching dispatch atomically and never authorizes finish', async t => {
  const { db, host, compose, first, second } = await fixture(t);
  const now = Date.now();
  t.mock.method(Date, 'now', () => now);
  const order = { productId: request.productId, requestId: randomUUID() };
  for (const user of [first, second]) {
    host.appleReserve(user, order);
    host.appleDispatch(user, order);
  }
  const early = { ...request, transactionId: '10002', jwsRepresentation: 'synthetic.early.signature' };
  const yearly = { ...request, transactionId: '10003', productId: 'form.plus.year', jwsRepresentation: 'synthetic.year.signature' };
  const service = new ApplePurchaseService(db, config.apple, { async verify(jws) {
    const item = [request, early, yearly].find(input => input.jwsRepresentation === jws)!;
    return { transactionId: item.transactionId, originalTransactionId: item.transactionId, productId: item.productId,
      purchaseDate: item === early ? now - 1 : now, revocationDate: now, signedDate: now, expiresDate: now + 60_000,
      appAccountToken: first.accountId, environment: 'Sandbox', bundleId: config.apple.bundleId,
      inAppOwnershipType: 'PURCHASED', type: 'Auto-Renewable Subscription', quantity: 1 };
  } }, Date.now, runtimeRevocationGuard(db, config.apple.bundleId));
  t.mock.method(ApplePurchaseService.prototype, 'deliver', service.deliver.bind(service));
  const attempt = db.prepare('SELECT state,transaction_id FROM stripe_web_apple_attempts WHERE account_id=? AND request_id=?');
  const pending = { state: 'dispatched', transaction_id: null };
  const rejected = { status: 'rejected', code: 'apple_revoked' };
  const receipts = db.prepare("SELECT result FROM command_receipts WHERE operation='apple.checkout.undelivered-revocation.v1'");
  for (const unrelated of [early, yearly]) {
    assert.deepEqual(await host.appleVerify(first, unrelated), rejected);
    assert.deepEqual(attempt.get(first.accountId, order.requestId), pending);
    assert.deepEqual(receipts.all(), []);
  }

  for (const target of ['apple_purchase_observations', "command_receipts WHEN NEW.operation='apple.checkout.undelivered-revocation.v1'"]) {
    db.exec(`CREATE TRIGGER ignore_revocation BEFORE INSERT ON ${target} BEGIN SELECT RAISE(IGNORE); END`);
    assert.deepEqual(await host.appleVerify(first, request), { status: 'unknown', code: 'purchase_storage_effect_unknown' });
    assert.deepEqual(attempt.get(first.accountId, order.requestId), pending);
    assert.equal(db.prepare('SELECT 1 FROM apple_purchase_owners WHERE original_transaction_id=?').get(request.transactionId), undefined);
    assert.equal(db.prepare('SELECT 1 FROM apple_purchase_transactions WHERE transaction_id=?').get(request.transactionId), undefined);
    assert.deepEqual(receipts.all(), []);
    db.exec('DROP TRIGGER ignore_revocation');
  }

  assert.deepEqual(await host.appleVerify(first, request), rejected);
  assert.deepEqual(attempt.get(first.accountId, order.requestId), { state: 'expired', transaction_id: null });
  assert.deepEqual(attempt.get(second.accountId, order.requestId), pending);
  assert.deepEqual(receipts.all(), [{ result: '{"status":"revoked"}' }]);
  assert.deepEqual(db.prepare('SELECT revocation_date_ms FROM apple_purchase_transactions WHERE transaction_id=?')
    .get(request.transactionId), { revocation_date_ms: now });
  assert.deepEqual(host.entitlements(first), { grants: [], active: [], applePurchaseAllowed: true, dualChannelConflict: false });
  assert.equal((await host.catalog(first)).plans[0]?.plan, 'monthly');
  assert.deepEqual(recoverAppleReceipt(db, first, request, config.apple.bundleId),
    { status: 'rejected', code: 'purchase_receipt_not_found' });
  for (const table of ['commands', 'deliveries']) assert.equal(db.prepare('SELECT 1 FROM apple_purchase_' + table).get(), undefined);
  assert.throws(() => host.appleCancel(first, order), { code: 'apple_attempt_conflict' });

  const next = { ...order, requestId: randomUUID() };
  host.appleReserve(first, next);
  host.appleDispatch(first, next);
  assert.deepEqual(await compose().appleVerify(first, request), rejected);
  assert.deepEqual(attempt.get(first.accountId, next.requestId), pending);
});

test('only an exact unissued marker may close one dispatched order across sign-in and retry', async t => {
  const { db, host, compose, first, second } = await fixture(t);
  const other = anotherSession(db, first);
  const order = { productId: request.productId, requestId: randomUUID() };
  const key = randomUUID();
  const conflict = { code: 'apple_attempt_conflict' };
  host.appleReserve(first, order);
  assert.throws(() => host.appleRecover(other, order, key), conflict);
  assert.throws(() => host.appleDispatch(first, order, order.requestId), { code: 'invalid_request' });
  assert.equal(host.appleDispatch(first, order, key).status, 'dispatched');
  assert.throws(() => host.appleCancel(other, order), conflict);
  assert.throws(() => host.appleRecover(second, order, key), conflict);
  assert.throws(() => host.appleRecover(other, order, randomUUID()), conflict);
  assert.throws(() => host.appleRecover(other, { ...order, productId: 'form.plus.year' }, key), conflict);
  assert.throws(() => host.appleRecover(other, { ...order, requestId: randomUUID() }, key), conflict);
  assert.equal(host.appleEligibility(other).allowed, false);
  assert.equal(JSON.stringify(db.prepare("SELECT * FROM command_receipts WHERE operation LIKE 'apple.checkout.device%'")
    .all()).includes(key), false);
  const receipt = { accountId: first.accountId, ...order, status: 'cancelled' };
  assert.deepEqual(compose().appleRecover(other, order, key), receipt);
  const next = { ...order, requestId: randomUUID() };
  host.appleReserve(other, next);
  host.appleDispatch(other, next);
  assert.deepEqual(compose().appleRecover(other, order, key), receipt);
  assert.throws(() => host.appleRecover(other, next, key), conflict);
  assert.equal(host.appleEligibility(other).allowed, false);
  assert.deepEqual(host.entitlements(first).active, []);
});

test('archived monthly checkout remains reconcilable while new sales or redirects are blocked', async t => {
  const { db, host, first, stripe, bindings } = await fixture(t);
  await host.checkout(first, monthly, 'fresh');
  stripe.price.active = false;
  const resume = { ...monthly, resume: true };
  assert.equal((await host.catalog(first)).resume, 'monthly');
  await assert.rejects(host.checkout(first, resume, 'no-redirect'), { code: 'stripe_price_unavailable' });
  const held = createCommerceHost(db, config, { ...bindings, hasPromo: () => true })!;
  assert.equal((await held.catalog(first)).resume, 'monthly');
  await assert.rejects(held.checkout(first, resume, 'no-sale'), { code: 'stripe_other_channel_unknown' });
  Object.assign(stripe.session, { status: 'expired', url: null });
  await assert.rejects(held.checkout(first, resume, 'close'), { code: 'stripe_checkout_closed' });
  await assert.rejects(held.catalog(first), { code: 'stripe_other_channel_unknown' });
  assert.equal(stripe.posts.length, 1);
  assert.equal(host.appleEligibility(first).allowed, true);
});
