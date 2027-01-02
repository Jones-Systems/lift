import { withSignupCode } from '../signup-fixture.js';
import assert from 'node:assert/strict';
import { createHmac, randomBytes, randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import test from 'node:test';
import { pathToFileURL } from 'node:url';
import { stripeApiVersion } from '../../src/checkout/index.js';
import type { TestCommerceConfiguration } from '../../src/integration/commerce/admission.js';
import { RuntimeOwner } from '../../src/runtime-modules/admission.js';
import { createServer, type FormServer } from '../../src/server.js';
import { deployment, emails, login, origin, password, provision, request, secret } from '../runtime-modules/fixture.js';

const browser = 'https://account.example.test';
const api = 'https://api.example.test';
const catalog = '/v1/purchases/web/catalog';
const checkout = '/v1/purchases/web/checkout';
const apple = '/v1/purchases/apple/';
const hosted = 'https://checkout.stripe.com/c/pay/cs_test_site#opaque';

function syntheticCommerce() {
  const key = 'sk_test_' + randomBytes(24).toString('hex');
  const signing = 'whsec_' + randomBytes(24).toString('hex');
  const now = Math.floor(Date.now() / 1000);
  const price = { id: 'price_month', object: 'price', livemode: false, active: true, currency: 'usd',
    unit_amount: 2000, recurring: { interval: 'month', interval_count: 1 } };
  const session = { id: 'cs_test_site', object: 'checkout.session', livemode: false, mode: 'subscription',
    payment_link: null, status: 'open', payment_status: 'unpaid', url: hosted };
  const reads: Record<string, unknown> = {
    account: { id: 'acct_site', object: 'account' },
    'prices/price_week': { id: 'price_week', livemode: false, active: false },
    'prices/price_month': price,
    'prices/price_year': { id: 'price_year', livemode: false, active: false },
    'checkout/sessions/cs_test_site': session,
    'subscriptions/sub_site': { id: 'sub_site', object: 'subscription', livemode: false, customer: 'cus_site',
      status: 'active', cancel_at_period_end: false, created: now, current_period_start: now, current_period_end: now + 3600,
      items: { has_more: false, data: [{ quantity: 1, price }] }, latest_invoice: 'in_site' },
    'invoices/in_site': { id: 'in_site', object: 'invoice', livemode: false, customer: 'cus_site', subscription: 'sub_site',
      currency: 'usd', status: 'paid', paid: true, amount_paid: 2000, charge: 'ch_site' },
    'charges/ch_site': { id: 'ch_site', object: 'charge', livemode: false, customer: 'cus_site', invoice: 'in_site',
      currency: 'usd', paid: true, amount: 2000, amount_refunded: 0, refunded: false, disputed: false },
  };
  const creates: URLSearchParams[] = [];
  const testCommerce: TestCommerceConfiguration = {
    mode: 'disposable-test',
    configuration: {
      apple: { bundleId: 'org.example.form', environment: 'Sandbox',
        products: [{ productId: 'form.plus.month', type: 'Auto-Renewable Subscription', entitlement: 'form_plus' }] },
      stripe: { enabled: true, livemode: false, stripeAccount: 'acct_site',
        prices: { weekly: 'price_week', monthly: 'price_month', yearly: 'price_year' },
        apiKeyEnv: 'TEST_KEY', webhookSecretEnvs: ['TEST_SIGNATURE'],
        successUrl: 'https://example.invalid/return', cancelUrl: 'https://example.invalid/cancel' },
    },
    stripe: {
      secret: name => name === 'TEST_KEY' ? key : name === 'TEST_SIGNATURE' ? signing : undefined,
      async fetch(url, init) {
        const base = 'https://api.stripe.com/v1/';
        assert.ok(url.startsWith(base));
        const path = url.slice(base.length);
        if (init.method === 'POST' && path === 'checkout/sessions') {
          assert.ok(init.body instanceof URLSearchParams);
          creates.push(init.body);
          Object.assign(session, { client_reference_id: init.body.get('client_reference_id'),
            expires_at: Number(init.body.get('expires_at')), metadata: { form_request_id: init.body.get('metadata[form_request_id]') } });
          return Response.json(session);
        }
        assert.ok(init.method === 'GET' && Object.hasOwn(reads, path));
        return Response.json(reads[path]);
      },
    },
  };
  function complete() {
    Object.assign(session, { status: 'complete', payment_status: 'paid', customer: 'cus_site', subscription: 'sub_site', url: null });
    const timestamp = Math.floor(Date.now() / 1000);
    const raw = JSON.stringify({ id: 'evt_site', object: 'event', type: 'checkout.session.completed', created: timestamp,
      api_version: stripeApiVersion, livemode: false, data: { object: session } });
    const signature = 't=' + timestamp + ',v1=' + createHmac('sha256', signing).update(timestamp + '.' + raw).digest('hex');
    return { raw, signature };
  }
  return { testCommerce, creates, complete };
}

async function signupCookie(server: FormServer, email: string) {
  const response = await request(server, '/api/auth/sign-up/email', undefined, 'POST', await withSignupCode(server, { email, password, name: 'Synthetic member' }));
  assert.equal(response.status, 200);
  const cookie = response.headers.getSetCookie().map(value => value.split(';')[0]).join('; ');
  assert.ok(cookie);
  return cookie;
}

async function expectError(response: Response, status: number, code: string) {
  assert.equal(response.status, status);
  assert.equal((await response.json() as { error: { code: string } }).error.code, code);
}

type Control = {
  hidden: boolean;
  textContent: string;
  children: unknown[];
  querySelector(selector: string): Control | null;
  click(): Promise<unknown>;
};
type Site = { openAccount(): Promise<{
  root: Control;
  opened: string[];
  adapter: { snapshot(): { status: string; account: { accountId: string } | null; entitlements: { active: string[] } | null } };
}> };

function find(root: Control, selector: string) {
  const element = root.querySelector(selector);
  assert.ok(element, selector);
  return element;
}

function monthly(root: Control, label: string) {
  assert.equal(find(root, '[data-checkout]').hidden, false);
  const plans = find(root, '[data-checkout-plans]');
  assert.equal(plans.children.length, 1);
  const button = find(plans, 'button');
  assert.equal(find(button, 'strong').textContent, label);
  assert.equal(button.children.at(-1), '$20.00 USD / month');
  return button;
}

test('built checkout respects Apple holds, resumes only for its buyer and confirms signed payment on refresh', async t => {
  const network = t.mock.method(globalThis, 'fetch', async () => assert.fail('Unexpected network request'));
  const { withCheckoutTestSite } = await import(pathToFileURL(resolve(process.cwd(), '../../apps/form-website/build.mjs')).href);
  const d = await deployment(t);
  await provision(d);
  const stripe = syntheticCommerce();
  const server = await createServer({ dbPath: d.path, baseURL: origin, secret, trustedOrigins: [browser],
    runtimeOwner: new RuntimeOwner(d.configuration, d.path), testCommerce: stripe.testCommerce,
    registration: { mode: 'allowlist', emails: [...emails] } });
  try {
    const [buyerCookie, otherCookie] = await Promise.all([signupCookie(server, emails[0]), signupCookie(server, emails[1])]);
    const native = await login(server, emails[0]);
    const { accountId } = native.actor;
    let cookie: string | undefined;
    const posts: Request[] = [];
    const catalogErrors: Response[] = [];
    async function fetchImpl(url: string, init: RequestInit) {
      const path = new URL(url).pathname;
      assert.equal(url, api + path);
      assert.ok(['/v1/capabilities', '/v1/me', '/v1/entitlements', catalog, checkout].includes(path));
      const incoming = new Request(url, init);
      assert.equal(incoming.credentials, 'include');
      assert.equal(incoming.method, path === checkout ? 'POST' : 'GET');
      assert.ok(!incoming.headers.has('authorization') && !incoming.headers.has('cookie'));
      incoming.headers.set('origin', browser);
      if (path === checkout) posts.push(incoming.clone());
      if (cookie) incoming.headers.set('cookie', cookie);
      const response = await server.handleRequest(incoming, '127.0.0.1');
      if (path === catalog && !response.ok) catalogErrors.push(response.clone());
      return response;
    }

    await withCheckoutTestSite({ fetchImpl }, async (site: Site) => {
      const { root, adapter, opened } = await site.openAccount();
      assert.equal(adapter.snapshot().status, 'anonymous');
      cookie = buyerCookie;
      await find(root, '[data-refresh]').click();
      assert.equal(adapter.snapshot().account?.accountId, accountId);
      const initial = monthly(root, 'Monthly');

      const attempt = { productId: 'form.plus.month', requestId: randomUUID() };
      const hold = await request(server, apple + 'reserve', native, 'POST', attempt);
      assert.deepEqual(await hold.json(), { ...attempt, accountId, status: 'reserved' });
      await initial.click();
      assert.equal(catalogErrors.length, 1);
      await expectError(catalogErrors[0]!, 503, 'stripe_other_channel_unknown');
      assert.equal(find(root, '[data-checkout]').hidden, true);
      assert.deepEqual(adapter.snapshot().entitlements?.active, []);
      assert.equal(posts.length, 0);
      assert.equal(stripe.creates.length, 0);
      assert.equal(opened.length, 0);

      const release = await request(server, apple + 'cancel', native, 'POST', attempt);
      assert.deepEqual(await release.json(), { ...attempt, accountId, status: 'cancelled' });
      await find(root, '[data-refresh]').click();
      await monthly(root, 'Monthly').click();
      assert.equal(posts.length, 1);
      const firstChoice = await posts[0]!.clone().json() as { intent: string };
      assert.match(firstChoice.intent, /^[a-f0-9]{64}$/);
      assert.deepEqual(firstChoice, { plan: 'monthly', intent: firstChoice.intent });
      assert.deepEqual(opened, [hosted]);
      assert.deepEqual(adapter.snapshot().entitlements?.active, []);
      assert.equal(stripe.creates[0]?.get('client_reference_id'), accountId);
      assert.equal(stripe.creates[0]?.get('line_items[0][price]'), 'price_month');
      const blocked = await request(server, apple + 'reserve', native, 'POST', { ...attempt, requestId: randomUUID() });
      await expectError(blocked, 409, 'apple_purchase_blocked');

      const reloaded = await site.openAccount();
      const resume = monthly(reloaded.root, 'Resume Monthly');
      assert.equal(posts.length, 1);
      assert.equal(reloaded.opened.length, 0);
      await resume.click();
      assert.equal(posts.length, 2);
      const replay = posts[1]!;
      const resumed = await replay.clone().json() as { intent: string };
      assert.match(resumed.intent, /^[a-f0-9]{64}$/);
      assert.deepEqual(resumed, { plan: 'monthly', resume: true, intent: resumed.intent });
      assert.notEqual(resumed.intent, (await posts[0]!.json() as { intent: string }).intent);
      assert.notEqual(replay.headers.get('idempotency-key'), posts[0]!.headers.get('idempotency-key'));
      assert.deepEqual(reloaded.opened, [hosted]);
      assert.deepEqual(reloaded.adapter.snapshot().entitlements?.active, []);

      replay.headers.set('cookie', otherCookie);
      const denied = await server.handleRequest(replay, '127.0.0.1');
      await expectError(denied, 409, 'checkout_offer_changed');

      const { raw, signature } = stripe.complete();
      const deliver = (body: string) => server.handleRequest(new Request(origin + '/v1/purchases/web/webhook', {
        method: 'POST', body, headers: { 'content-type': 'application/json', 'stripe-signature': signature },
      }), '127.0.0.1');
      assert.equal((await deliver(raw + ' ')).status, 400);
      await find(reloaded.root, '[data-refresh]').click();
      assert.deepEqual(reloaded.adapter.snapshot().entitlements?.active, []);
      assert.equal((await deliver(raw)).status, 200);
      assert.deepEqual(reloaded.adapter.snapshot().entitlements?.active, []);
      await find(reloaded.root, '[data-refresh]').click();
      assert.equal(reloaded.adapter.snapshot().account?.accountId, accountId);
      assert.deepEqual(reloaded.adapter.snapshot().entitlements?.active, ['form_plus']);
      assert.match(find(reloaded.root, '[data-member]').textContent, /Form Plus entitlement confirmed/);
      assert.equal(find(reloaded.root, '[data-checkout]').hidden, true);

      cookie = otherCookie;
      await find(reloaded.root, '[data-refresh]').click();
      assert.notEqual(reloaded.adapter.snapshot().account?.accountId, accountId);
      assert.deepEqual(reloaded.adapter.snapshot().entitlements?.active, []);
      assert.match(find(reloaded.root, '[data-member]').textContent, /No active Form Plus entitlement/);
      monthly(reloaded.root, 'Monthly');
      assert.equal(catalogErrors.length, 1);
      assert.equal(posts.length, 2);
      assert.equal(stripe.creates.length, 1);
      assert.equal(network.mock.callCount(), 0);
    });
  } finally {
    await server.close(false);
  }
});
