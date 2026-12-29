import { withSignupCode } from '../signup-fixture.js';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { join, resolve } from 'node:path';
import test from 'node:test';
import { pathToFileURL } from 'node:url';
import type { TestCommerceConfiguration } from '../../src/integration/commerce/admission.js';
import { withHostedCommerceTestSite, type HostedCheckoutDistribution } from '../../src/integration/commerce/hosted-test-site.js';
import { RuntimeOwner } from '../../src/runtime-modules/admission.js';
import { deployment, emails, password, provision, secret } from '../runtime-modules/fixture.js';

const port = 8443, authority = '127.0.0.1:' + port, origin = 'https://' + authority;
const account = '/account/', checkout = '/v1/purchases/web/checkout';
const hosted = 'https://checkout.stripe.com/c/pay/cs_test_hosted#opaque';
const socket = { encrypted: true, localPort: port, localAddress: '127.0.0.1', remoteAddress: '127.0.0.1' };

function syntheticCommerce(url: string) {
  const key = 'sk_test_' + randomBytes(24).toString('hex');
  const signing = 'whsec_' + randomBytes(24).toString('hex');
  const creates: URLSearchParams[] = [];
  const reads: Record<string, unknown> = {
    account: { object: 'account', id: 'acct_hosted' },
    'prices/price_month': { id: 'price_month', object: 'price', livemode: false, active: true, currency: 'usd',
      unit_amount: 2000, recurring: { interval: 'month', interval_count: 1 } },
    'prices/price_week': { id: 'price_week', livemode: false, active: false },
    'prices/price_year': { id: 'price_year', livemode: false, active: false },
  };
  const testCommerce: TestCommerceConfiguration = {
    mode: 'disposable-test',
    configuration: {
      apple: { bundleId: 'org.example.form', environment: 'Sandbox',
        products: [{ productId: 'form.plus.month', type: 'Auto-Renewable Subscription', entitlement: 'form_plus' }] },
      stripe: { enabled: true, livemode: false, stripeAccount: 'acct_hosted',
        prices: { weekly: 'price_week', monthly: 'price_month', yearly: 'price_year' },
        apiKeyEnv: 'TEST_KEY', webhookSecretEnvs: ['TEST_SIGNATURE'], successUrl: url, cancelUrl: url },
    },
    stripe: {
      secret: name => name === 'TEST_KEY' ? key : name === 'TEST_SIGNATURE' ? signing : undefined,
      async fetch(target, init) {
        const base = 'https://api.stripe.com/v1/';
        assert.ok(target.startsWith(base));
        const path = target.slice(base.length);
        if (init.method === 'POST' && path === 'checkout/sessions') {
          const body = init.body;
          assert.ok(body instanceof URLSearchParams);
          creates.push(body);
          return Response.json({ id: 'cs_test_hosted', object: 'checkout.session', livemode: false, mode: 'subscription',
            payment_link: null, status: 'open', payment_status: 'unpaid', url: hosted,
            client_reference_id: body.get('client_reference_id'), expires_at: Number(body.get('expires_at')),
            metadata: { form_request_id: body.get('metadata[form_request_id]') } });
        }
        assert.ok(init.method === 'GET' && Object.hasOwn(reads, path));
        return Response.json(reads[path]);
      },
    },
  };
  return { testCommerce, creates };
}

test('hosted account uses the HTTPS Form cookie and real checkout route only inside the disposable visit', async t => {
  const network = t.mock.method(globalThis, 'fetch', async () => assert.fail('unexpected network'));
  const website = resolve(process.cwd(), '../../apps/form-website');
  const { withHostedCheckoutTestSite } = await import(pathToFileURL(join(website, 'build.mjs')).href);
  const { accountTestDocument } = await import(pathToFileURL(join(website, 'src/checkout-test-site.mjs')).href);
  const d = await deployment(t);
  await provision(d);
  const stop = new Error('end visit');
  let afterVisit: () => Promise<Response> = async () => assert.fail('host did not start');
  await assert.rejects(withHostedCheckoutTestSite({ port }, async (site: HostedCheckoutDistribution) => {
    const { testCommerce, creates } = syntheticCommerce(site.url);
    const options = { port, secret, emails, testCommerce, openRuntime: () => new RuntimeOwner(d.configuration, d.path) };
    const refused = async () => assert.fail('invalid binding reached the host');
    await assert.rejects(withHostedCommerceTestSite(site, { ...options, port: port + 1 }, refused), /origin_mismatch/);
    for (const field of ['successUrl', 'cancelUrl']) {
      const config = testCommerce.configuration;
      const stripe = { ...config.stripe, [field]: 'https://example.invalid/account/' };
      await assert.rejects(withHostedCommerceTestSite(site, { ...options,
        testCommerce: { ...testCommerce, configuration: { ...config, stripe } } }, refused), /origin_mismatch/);
    }
    await assert.rejects(withHostedCommerceTestSite(site, { ...options,
      testCommerce: { ...testCommerce, stripe: { ...testCommerce.stripe, fetch: globalThis.fetch } } }, refused), /transport_required/);
    const files = { ...site.receipt.files, 'assets/account.mjs': { bytes: 1, sha256: 'invalid' } };
    await assert.rejects(withHostedCommerceTestSite({ ...site, receipt: { ...site.receipt, files } }, options, refused),
      /distribution_invalid/);

    return withHostedCommerceTestSite(site, options, async ({ url, handleRequest }) => {
      assert.equal(url, origin + account);
      const get = (path: string, headers: Record<string, string> = {}, peer = socket) =>
        handleRequest(new Request(origin + path, { headers: { host: authority, ...headers } }), { url: path, socket: peer });
      afterVisit = () => get(account);
      for (const change of [{ encrypted: false }, { localPort: port + 1 }, { localAddress: '0.0.0.0' }, { remoteAddress: '192.0.2.1' }])
        assert.equal((await get(account, {}, { ...socket, ...change })).status, 403);
      const badHeaders: Record<string, string>[] = [{ host: 'localhost:' + port }, { origin: 'https://example.invalid' },
        { 'x-forwarded-host': authority }, { authorization: 'Bearer denied' }];
      for (const headers of badHeaders) assert.equal((await get(account, headers)).status, 403);
      for (const path of ['/site.receipt.json', '/assets/checkout-browser.mjs', '/assets/%2e%2e/account/', '/v1/me/profile',
        '/api/auth/get-session', '/v1/purchases/web/webhook', checkout, '/assets/runtime-config.json?other'])
        assert.ok(!(await get(path)).ok, path);
      const page = await get(account);
      assert.equal(page.status, 200);
      assert.equal(page.headers.get('cache-control'), 'no-store');
      assert.equal(page.headers.get('referrer-policy'), 'same-origin');
      assert.match(page.headers.get('content-security-policy')!, /frame-ancestors 'none'/);
      for (const name of ['checkout-hosted', 'checkout-origin', 'account', 'site'])
        assert.match((await get('/assets/' + name + '.mjs')).headers.get('content-type')!, /^text\/javascript/);

      const root = accountTestDocument(await page.text());
      const view = root.ownerDocument.defaultView, opened: string[] = [], posts: Request[] = [];
      view.top = view;
      view.location = Object.assign(new URL(url), { assign: (address: string) => opened.push(address) });
      let cookie = '';
      view.fetch = async (target: string, init: RequestInit) => {
        const incoming = new Request(new URL(target, url), init);
        assert.equal(incoming.mode, 'same-origin');
        assert.ok(!incoming.headers.has('authorization') && !incoming.headers.has('cookie'));
        incoming.headers.set('host', authority);
        incoming.headers.set('sec-fetch-site', 'same-origin');
        if (incoming.method === 'POST') incoming.headers.set('origin', origin);
        if (incoming.credentials === 'include' && cookie) incoming.headers.set('cookie', cookie);
        const path = new URL(incoming.url).pathname;
        if (path === checkout) posts.push(incoming.clone());
        return handleRequest(incoming, { url: path, socket });
      };
      const entry = join(site.receipt.output, 'assets/checkout-hosted.mjs');
      const { mountHostedCheckout } = await import(pathToFileURL(entry).href);
      const adapter = await mountHostedCheckout(root);
      assert.equal(adapter.snapshot().status, 'anonymous');
      assert.throws(() => adapter.signin({}), /credential_submission_unavailable/);
      assert.equal((await get('/v1/me')).status, 401);
      async function authenticate(path: '/api/auth/sign-up/email' | '/api/auth/sign-in/email') {
        const body = { email: emails[0], password, ...(path === '/api/auth/sign-up/email' ? { name: 'Synthetic member' } : {}) };
        const input = path === '/api/auth/sign-up/email' ? await withSignupCode({ db: d.path, secret }, body) : body;
        const request = new Request(origin + path, { method: 'POST',
          headers: { host: authority, origin, 'content-type': 'application/json' }, body: JSON.stringify(input) });
        const signedIn = await handleRequest(request, { url: path, socket });
        assert.equal(signedIn.status, 200);
        assert.deepEqual(await signedIn.json(), { success: true });
        assert.ok(!signedIn.headers.has('set-auth-token'));
        const issued = signedIn.headers.getSetCookie();
        assert.ok(issued.some(value => /; Secure/i.test(value) && /; HttpOnly/i.test(value)));
        return issued.map(value => value.split(';')[0]).join('; ');
      }
      cookie = await authenticate('/api/auth/sign-up/email');
      await root.querySelector('[data-refresh]').click();
      const buyer = adapter.snapshot().account.accountId;
      const [choice] = root.querySelector('[data-checkout-plans]').children;
      assert.equal(choice.children[0].textContent, 'Monthly');
      await choice.events.click({ isTrusted: false });
      assert.equal(posts.length, 0);
      await choice.events.click({ isTrusted: true });
      assert.deepEqual(opened, [hosted]);
      assert.equal(posts.length, 1);
      assert.equal(creates.length, 1);
      assert.equal(creates[0]!.get('client_reference_id'), buyer);
      assert.equal(creates[0]!.get('success_url'), url);
      assert.equal(creates[0]!.get('cancel_url'), url);
      assert.deepEqual(adapter.snapshot().entitlements.active, []);
      const anonymous = posts[0]!.clone();
      anonymous.headers.delete('cookie');
      assert.equal((await handleRequest(anonymous, { url: checkout, socket })).status, 401);
      for (const source of [null, 'null', 'https://example.invalid']) {
        const replay = posts[0]!.clone();
        if (source) replay.headers.set('origin', source);
        else replay.headers.delete('origin');
        assert.equal((await handleRequest(replay, { url: checkout, socket })).status, 403);
      }
      await root.querySelector('[data-signout]').events.click({ isTrusted: true });
      assert.equal(adapter.snapshot().status, 'anonymous');
      assert.equal((await get('/v1/me', { cookie })).status, 401);
      cookie = await authenticate('/api/auth/sign-in/email');
      assert.equal((await get(account, { 'sec-fetch-site': 'cross-site' })).status, 200);
      await root.querySelector('[data-refresh]').click();
      assert.equal(adapter.snapshot().account.accountId, buyer);
      assert.deepEqual(adapter.snapshot().entitlements.active, []);
      assert.equal(root.querySelector('[data-checkout-plans]').children[0].children[0].textContent, 'Resume Monthly');
      assert.equal(creates.length, 1);
      throw stop;
    });
  }), error => error === stop);
  assert.equal((await afterVisit()).status, 503);
  assert.equal(network.mock.callCount(), 0);
});
