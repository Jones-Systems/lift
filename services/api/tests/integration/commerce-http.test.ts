import assert from 'node:assert/strict';
import { createHmac, randomBytes, randomUUID } from 'node:crypto';
import test from 'node:test';
import { stripeApiVersion } from '../../src/checkout/index.js';
import type { TestCommerceConfiguration } from '../../src/integration/commerce/admission.js';
import { RuntimeOwner } from '../../src/runtime-modules/admission.js';
import { createServer, type FormServer } from '../../src/server.js';
import { deployment, emails, login, origin, provision, request, secret, start, type User } from '../runtime-modules/fixture.js';
import { seededRuntimeDeployment } from '../runtime-modules/seeded-template.js';

const catalog = '/v1/purchases/web/catalog';
const checkout = '/v1/purchases/web/checkout';
const webhook = '/v1/purchases/web/webhook';
const eligibility = '/v1/purchases/apple/eligibility';
const monthly = { plan: 'monthly' };
const hosted = 'https://checkout.stripe.com/c/pay/cs_test_http#opaque';

function syntheticCommerce() {
  const key = 'sk_test_' + randomBytes(24).toString('hex');
  const signing = 'whsec_' + randomBytes(24).toString('hex');
  const now = Math.floor(Date.now() / 1000);
  const price = { id: 'price_month', object: 'price', livemode: false, active: true, currency: 'usd',
    unit_amount: 2000, recurring: { interval: 'month', interval_count: 1 } };
  const session = { id: 'cs_test_http', object: 'checkout.session', livemode: false, mode: 'subscription',
    payment_link: null, status: 'open', payment_status: 'unpaid', url: hosted };
  const reads: Record<string, unknown> = {
    account: { object: 'account', id: 'acct_synthetic' },
    'prices/price_week': { id: 'price_week', livemode: false, active: false },
    'prices/price_month': price,
    'prices/price_year': { id: 'price_year', livemode: false, active: false },
    'checkout/sessions/cs_test_http': session,
    'subscriptions/sub_http': { id: 'sub_http', object: 'subscription', livemode: false, customer: 'cus_http',
      status: 'active', cancel_at_period_end: false, created: now, current_period_start: now, current_period_end: now + 3600,
      items: { has_more: false, data: [{ quantity: 1, price }] }, latest_invoice: 'in_http' },
    'invoices/in_http': { id: 'in_http', object: 'invoice', livemode: false, customer: 'cus_http', subscription: 'sub_http',
      currency: 'usd', status: 'paid', paid: true, amount_paid: 2000, charge: 'ch_http' },
    'charges/ch_http': { id: 'ch_http', object: 'charge', livemode: false, customer: 'cus_http', invoice: 'in_http',
      currency: 'usd', paid: true, amount: 2000, amount_refunded: 0, refunded: false, disputed: false },
  };
  const calls: string[] = [], buyers: (string | null)[] = [];
  let invoiceAvailable = false;
  const testCommerce: TestCommerceConfiguration = {
    mode: 'disposable-test',
    configuration: {
      apple: { bundleId: 'org.example.form', environment: 'Sandbox',
        products: [{ productId: 'form.plus.month', type: 'Auto-Renewable Subscription', entitlement: 'form_plus' }] },
      stripe: { enabled: true, livemode: false, stripeAccount: 'acct_synthetic',
        prices: { weekly: 'price_week', monthly: 'price_month', yearly: 'price_year' },
        apiKeyEnv: 'TEST_KEY', webhookSecretEnvs: ['TEST_SIGNATURE'],
        successUrl: 'https://example.invalid/return', cancelUrl: 'https://example.invalid/cancel' },
    },
    stripe: {
      secret: name => name === 'TEST_KEY' ? key : name === 'TEST_SIGNATURE' ? signing : undefined,
      async fetch(url, init) {
        const path = url.slice('https://api.stripe.com/v1/'.length);
        calls.push(init.method === 'DELETE' ? 'DELETE ' + path : path);
        assert.ok(url.startsWith('https://api.stripe.com/v1/'));
        if (init.method === 'DELETE' && path === 'subscriptions/sub_http') {
          return Response.json({ ...reads[path] as object, status: 'canceled' });
        }
        if (init.method === 'POST' && path === 'checkout/sessions') {
          assert.ok(init.body instanceof URLSearchParams);
          const buyer = init.body.get('client_reference_id');
          buyers.push(buyer);
          Object.assign(session, { client_reference_id: buyer, expires_at: Number(init.body.get('expires_at')),
            metadata: { form_request_id: init.body.get('metadata[form_request_id]') } });
          return Response.json(session);
        }
        assert.ok(init.method === 'GET' && Object.hasOwn(reads, path));
        if (path === 'invoices/in_http' && !invoiceAvailable) return new Response(null, { status: 503 });
        return Response.json(reads[path]);
      },
    },
  };
  function complete() {
    Object.assign(session, { status: 'complete', payment_status: 'paid', customer: 'cus_http', subscription: 'sub_http', url: null });
    const timestamp = Math.floor(Date.now() / 1000);
    const paddingBeyondDefaultLimit = ' '.repeat(64 * 1024);
    const raw = JSON.stringify({ id: 'evt_http', type: 'checkout.session.completed', object: 'event', created: timestamp,
      api_version: stripeApiVersion, livemode: false, data: { object: session } }) + paddingBeyondDefaultLimit;
    const signature = 't=' + timestamp + ',v1=' + createHmac('sha256', signing).update(timestamp + '.' + raw).digest('hex');
    return { raw, signature };
  }
  return { testCommerce, calls, buyers, complete, publishInvoice() { invoiceAvailable = true; } };
}

async function expectError(response: Response, status: number, code: string) {
  assert.equal(response.status, status);
  assert.equal((await response.json() as { error: { code: string } }).error.code, code);
}

async function expectEligibility(server: FormServer, user: User, allowed: boolean) {
  const response = await request(server, eligibility, user);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { accountId: user.actor.accountId, environment: 'Sandbox', bundleId: 'org.example.form', allowed, productIds: ['form.plus.month'] });
}

async function expectAccess(server: FormServer, user: User, paid: boolean) {
  const response = await request(server, '/v1/entitlements', user);
  assert.equal(response.status, 200);
  const result = await response.json() as {
    accountId: string; appAccountToken: string; active: string[];
    grants: { source: string; environment: string; entitlement: string; active: boolean }[];
    purchases: { status: string; chargesEnabled: boolean };
  };
  assert.equal(result.accountId, user.actor.accountId);
  assert.equal(result.appAccountToken, user.actor.accountId);
  assert.equal(result.purchases.status, 'configured_unverified');
  assert.equal(result.purchases.chargesEnabled, false);
  assert.deepEqual(result.active, paid ? ['form_plus'] : []);
  assert.deepEqual(result.grants.map(g => [g.source, g.environment, g.entitlement, g.active]),
    paid ? [['stripe', 'test', 'form_plus', true]] : []);
  assert.doesNotMatch(JSON.stringify(result), /cus_http|sub_http|cs_test_http/);
}

test('the default runtime leaves web purchase routes unmounted and Apple purchases disabled', async t => {
  t.mock.method(globalThis, 'fetch', async () => assert.fail('Unexpected network request'));
  const { d, seededUsers: [user] } = await seededRuntimeDeployment(t);
  const { server } = await start(d);
  await expectError(await request(server, eligibility, user), 404, 'not_found');
  for (const action of ['reserve', 'dispatch', 'cancel', 'recover', 'restore', 'acknowledge'])
    await expectError(await request(server, '/v1/purchases/apple/' + action, user, 'POST', {}), 404, 'not_found');
  await expectError(await request(server, catalog, user), 404, 'not_found');
  await expectError(await request(server, checkout, user, 'POST', monthly, 'buy'), 404, 'not_found');
  await expectError(await request(server, webhook, user, 'POST', {}), 404, 'not_found');
});

test('explicit standalone Sandbox checkout can dispatch without web commerce or real providers', async t => {
  t.mock.method(globalThis, 'fetch', async () => assert.fail('Unexpected network request'));
  const { d, seededUsers: [buyer] } = await seededRuntimeDeployment(t);
  const applePurchases = syntheticCommerce().testCommerce.configuration.apple;
  await assert.rejects(createServer({ dbPath: d.path, baseURL: origin, secret, applePurchases, appleSandboxCheckout: true }),
    /single runtime owner/);
  const runtimeOwner = new RuntimeOwner(d.configuration, d.path);
  const server = await createServer({ dbPath: d.path, baseURL: origin, secret, runtimeOwner,
    registration: { mode: 'allowlist', emails: [...emails] }, applePurchases, appleSandboxCheckout: true });
  try {
    const { accountId } = buyer.actor;
    const apple = '/v1/purchases/apple/';
    const attempt = { productId: 'form.plus.month', requestId: randomUUID() };
    await expectEligibility(server, buyer, true);
    await expectError(await request(server, catalog, buyer), 404, 'not_found');
    for (const [action, status] of [['reserve', 'reserved'], ['dispatch', 'dispatched'], ['cancel', 'cancelled']]) {
      const response = await request(server, apple + action, buyer, 'POST', attempt);
      assert.deepEqual(await response.json(), { ...attempt, status, accountId });
      await expectEligibility(server, buyer, status === 'cancelled');
    }
    const restored = await request(server, apple + 'restore', buyer, 'POST', {});
    assert.deepEqual(await restored.json(), { status: 'unavailable' });
    await expectAccess(server, buyer, false);
    assert.equal(server.db.prepare("SELECT COUNT(*) FROM sqlite_schema WHERE name GLOB 'stripe_*'").pluck().get(), 0);
  } finally { await server.close(false); }
});

test('HTTP checkout blocks a second purchase and signed delivery grants only the buyer until suppression', async t => {
  t.mock.method(globalThis, 'fetch', async () => assert.fail('Unexpected network request'));
  t.mock.timers.enable({ apis: ['setInterval'] });
  const d = await deployment(t);
  await provision(d);
  const stripe = syntheticCommerce();
  const owner = new RuntimeOwner(d.configuration, d.path);
  const server = await createServer({ dbPath: d.path, baseURL: origin, secret, runtimeOwner: owner,
    registration: { mode: 'allowlist', emails: [...emails] }, testCommerce: stripe.testCommerce, requireFormPlus: true });
  try {
    const [buyer, other] = await Promise.all([login(server, emails[0], true), login(server, emails[1], true)]);
    const { accountId, authUserId, epoch } = buyer.actor;
    const blocked = await request(server, '/v1/plans', buyer);
    assert.equal(blocked.status, 402);
    assert.deepEqual(await blocked.json(), { error: 'subscription_required', entitlement: 'form_plus' });
    await expectError(await request(server, catalog), 401, 'unauthenticated');
    await expectError(await request(server, eligibility), 401, 'unauthenticated');
    await expectError(await request(server, checkout, undefined, 'POST', monthly, 'buy'), 401, 'unauthenticated');
    await expectError(await request(server, checkout, buyer, 'POST', monthly), 400, 'idempotency_key_required');
    await expectEligibility(server, buyer, true);
    assert.deepEqual(stripe.calls, []);
    const catalogResponse = await request(server, catalog, buyer);
    assert.equal(catalogResponse.status, 200);
    const advertised = await catalogResponse.json() as { plans: { intent: string }[] };
    const intent = advertised.plans[0]!.intent;
    assert.match(intent, /^[a-f0-9]{64}$/);
    const choice = { ...monthly, intent };
    assert.deepEqual(advertised, { environment: 'test', accountId,
      plans: [{ ...choice, label: 'Monthly', priceLabel: '$20.00 USD / month' }] });
    const reads = stripe.calls.length;
    const newSession = await login(server, emails[0]);
    for (const session of [other, newSession]) {
      await expectError(await request(server, checkout, session, 'POST', choice, 'changed'), 409, 'checkout_offer_changed');
    }
    await expectError(await request(server, checkout, buyer, 'POST', monthly, 'missing'), 422, 'invalid_request');
    await expectError(await request(server, checkout, buyer, 'POST', { ...choice, plan: 'yearly' }, 'changed'), 409, 'checkout_offer_changed');
    assert.equal(stripe.calls.length, reads);
    assert.deepEqual(stripe.buyers, []);

    const apple = '/v1/purchases/apple/';
    const attempt = { productId: 'form.plus.month', requestId: randomUUID() };
    await expectError(await request(server, apple + 'reserve', buyer, 'POST', { ...attempt, productId: 'other' }), 422, 'invalid_request');
    const reserved = await request(server, apple + 'reserve', buyer, 'POST', attempt);
    assert.deepEqual(await reserved.json(), { ...attempt, accountId, status: 'reserved' });
    await expectEligibility(server, buyer, false);
    await expectEligibility(server, other, true);
    await expectError(await request(server, apple + 'reserve', buyer, 'POST', attempt), 409, 'apple_purchase_blocked');
    await expectError(await request(server, apple + 'dispatch', other, 'POST', attempt), 409, 'apple_attempt_conflict');
    const dispatch = await request(server, apple + 'dispatch', buyer, 'POST', attempt);
    assert.deepEqual(await dispatch.json(), { ...attempt, accountId, status: 'dispatched' });
    await expectError(await request(server, apple + 'dispatch', buyer, 'POST', attempt), 409, 'apple_attempt_conflict');
    await expectError(await request(server, checkout, buyer, 'POST', choice, 'cross'), 503, 'stripe_other_channel_unknown');
    await expectError(await request(server, apple + 'cancel', other, 'POST', attempt), 409, 'apple_attempt_conflict');
    const cancelled = await request(server, apple + 'cancel', buyer, 'POST', attempt);
    assert.deepEqual(await cancelled.json(), { ...attempt, accountId, status: 'cancelled' });
    await expectEligibility(server, buyer, true);
    const restored = await request(server, apple + 'restore', buyer, 'POST', {});
    assert.deepEqual(await restored.json(), { status: 'unavailable' });
    const unissued = { ...attempt, requestId: randomUUID() };
    const marker = randomUUID();
    assert.equal((await request(server, apple + 'reserve', buyer, 'POST', unissued)).status, 200);
    assert.equal((await request(server, apple + 'dispatch', buyer, 'POST', unissued, marker)).status, 200);
    await expectError(await request(server, apple + 'recover', other, 'POST', unissued, marker), 409, 'apple_attempt_conflict');
    await expectError(await request(server, apple + 'recover', newSession, 'POST', unissued, randomUUID()), 409, 'apple_attempt_conflict');
    await expectEligibility(server, buyer, false);
    for (let retry = 0; retry < 2; retry++) {
      const response = await request(server, apple + 'recover', newSession, 'POST', unissued, marker);
      assert.deepEqual(await response.json(), { ...unissued, accountId, status: 'cancelled' });
    }
    await expectEligibility(server, buyer, true);
    const proof = { transactionId: '10001', productId: attempt.productId,
      jwsRepresentation: 'synthetic.original.signature', idempotencyKey: 'storekit-delivery:10001' };
    await expectError(await request(server, apple + 'acknowledge', buyer, 'POST', proof, 'other'), 409, 'idempotency_mismatch');
    const unmatched = await request(server, apple + 'acknowledge', buyer, 'POST', proof, proof.idempotencyKey);
    assert.deepEqual(await unmatched.json(), { status: 'rejected', code: 'purchase_receipt_not_found' });
    const offers = await request(server, catalog, buyer);
    assert.equal(offers.status, 200);
    assert.deepEqual(await offers.json(), advertised);
    for (let attempt = 0; attempt < 2; attempt++) {
      const response = await request(server, checkout, buyer, 'POST', choice, 'buy');
      assert.equal(response.status, 200);
      assert.equal(response.headers.get('cache-control'), 'no-store');
      assert.deepEqual(await response.json(), { url: hosted });
    }
    await expectError(await request(server, checkout, buyer, 'POST', choice, 'another'), 409, 'stripe_checkout_pending');
    const resumeCatalog = await request(server, catalog, buyer);
    const pending = await resumeCatalog.json() as { resume: string; plans: { intent: string }[] };
    assert.equal(pending.resume, 'monthly');
    const resumeIntent = pending.plans[0]!.intent;
    assert.notEqual(resumeIntent, intent);
    await expectError(await request(server, checkout, buyer, 'POST', { ...choice, resume: true }, 'wrong'), 409, 'checkout_offer_changed');
    const resume = await request(server, checkout, buyer, 'POST', { ...monthly, intent: resumeIntent, resume: true }, 'after-reload');
    assert.deepEqual(await resume.json(), { url: hosted });
    assert.deepEqual(stripe.buyers, [accountId]);
    await expectEligibility(server, buyer, false);
    await expectEligibility(server, other, true);

    const { raw, signature } = stripe.complete();
    async function deliver(body: string, status: number) {
      const response = await server.handleRequest(new Request(origin + webhook, { method: 'POST', body,
        headers: { 'content-type': 'application/json', 'stripe-signature': signature } }), '127.0.0.1');
      assert.equal(response.status, status);
      assert.equal(await response.text(), '');
    }
    const before = stripe.calls.length;
    await deliver(raw.trimEnd(), 400);
    assert.equal(stripe.calls.length, before);
    await expectAccess(server, buyer, false);
    await deliver(raw, 503);
    assert.equal(stripe.calls.at(-1), 'invoices/in_http');
    await expectAccess(server, buyer, false);
    stripe.publishInvoice();
    await deliver(raw, 200);
    await expectAccess(server, buyer, true);
    assert.equal((await request(server, '/v1/plans', buyer)).status, 200);
    assert.equal((await request(server, '/v1/plans', other)).status, 402);
    const settled = stripe.calls.length;
    await deliver(raw, 200);
    await expectError(await request(server, checkout, buyer, 'POST', choice, 'again'), 409, 'checkout_offer_changed');
    await expectError(await request(server, catalog, buyer), 409, 'already_subscribed_stripe');
    assert.equal(stripe.calls.length, settled);
    await expectEligibility(server, buyer, false);
    await expectAccess(server, buyer, true);
    await expectAccess(server, other, false);

    owner.ledger.recordDisable({ accountId, authUserId, epoch: epoch + 1, requestId: randomUUID(), disabledAtMs: Date.now() });
    await expectError(await request(server, '/v1/entitlements', buyer), 403, 'account_disabled');
    server.lifecycle!.reconcileRestore();
    assert.deepEqual(server.db.prepare('SELECT account_id,reason,state FROM stripe_web_cancellations').all(),
      [{ account_id: accountId, reason: 'suppressed', state: 'pending_external' }]);
    const beforeCancellation = stripe.calls.length;
    t.mock.timers.tick(60_000);
    await new Promise(resolve => setImmediate(resolve));
    assert.deepEqual(stripe.calls.slice(beforeCancellation), ['account', 'subscriptions/sub_http', 'DELETE subscriptions/sub_http']);
    assert.deepEqual(server.db.prepare('SELECT state FROM stripe_web_cancellations').all(), [{ state: 'canceled' }]);
    t.mock.timers.tick(60_000);
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(stripe.calls.length, beforeCancellation + 3);
    await expectEligibility(server, other, true);
  } finally {
    await server.close(false);
  }
});
