import test from 'node:test';
import assert from 'node:assert/strict';
import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildSite, validateRuntime, withCheckoutBrowserTestSite, withCheckoutTestSite, withHostedCheckoutTestSite } from '../build.mjs';
import { accountPages } from '../src/account-page.mjs';
import { accountTestDocument, createCheckoutFixture } from '../src/checkout-test-site.mjs';

const api = 'https://api.example.test';
const catalog = '/v1/purchases/web/catalog', checkout = '/v1/purchases/web/checkout';
const hosted = 'https://checkout.stripe.com/c/pay/cs_test_Synthetic123#opaque';

test('the disposable build requires an injected transport and accepts no activation or destination overrides', async () => {
  const fetchImpl = async () => assert.fail('unexpected request');
  for (const options of [undefined, {}, { fetchImpl: globalThis.fetch }, { fetchImpl, output: 'site' },
    { fetchImpl, apiBase: 'https://other.example.test' }, { fetchImpl, config: {} }]) {
    await assert.rejects(withCheckoutTestSite(options, () => assert.fail('unexpected build')), /synthetic_transport_required/);
  }
  const [account, privacy] = accountPages();
  assert.doesNotMatch(account.html, /data-checkout|checkout-browser/);
  assert.match(account.html, /src="\/assets\/account\.mjs"/);
  assert.match(privacy.html, /Credential submission and checkout are disabled/);
  await assert.rejects(withCheckoutBrowserTestSite({ fetchImpl }), /checkout_test_callback_required/);
});

test('hosted checkout accepts only a loopback listener port and a scoped visit', async () => {
  const visit = () => assert.fail('unexpected build');
  for (const options of [undefined, {}, { port: '8443' }, { port: 443 }, { port: 8443.5 }, { port: 65536 },
    { port: 8443, apiBase: api }, { port: 8443, environment: 'live' }, { port: 8443, output: 'site' },
    { port: 8443, fetchImpl: visit }, { port: 8443, openCheckout: visit }]) {
    await assert.rejects(withHostedCheckoutTestSite(options, visit), /checkout_https_loopback_port_required/);
  }
  await assert.rejects(withHostedCheckoutTestSite({ port: 8443 }), /checkout_test_callback_required/);
});

test('the hosted entry pins the browser and credentialed API to its HTTPS origin and requires a trusted choice', async t => {
  const network = t.mock.method(globalThis, 'fetch', async () => assert.fail('external request'));
  let scratch;
  const stop = new Error('end visit');
  await assert.rejects(withHostedCheckoutTestSite({ port: 8443 }, async ({ receipt, url }) => {
    scratch = dirname(receipt.output);
    assert.equal(url, 'https://127.0.0.1:8443/account/');
    const { origin } = new URL(url);
    const html = await readFile(join(receipt.output, 'account/index.html'), 'utf8');
    assert.match(html, /src="\/assets\/checkout-hosted\.mjs"/);
    assert.match(html, /opens Stripe test checkout in this tab/);
    assert.doesNotMatch(html, /synthetic session|captures the Stripe|checkout-browser/);
    assert.ok(!receipt.files['assets/checkout-browser.mjs']);
    const { mountHostedCheckout } = await import(pathToFileURL(join(receipt.output, 'assets/checkout-hosted.mjs')).href);
    const config = JSON.parse(await readFile(join(receipt.output, 'assets/runtime-config.json'), 'utf8'));
    assert.deepEqual(config, { verifiedBrowserOrigin: origin, apiBase: origin, trackingEnabled: false,
      checkout: { enabled: true, environment: 'test' }, download: null });
    assert.throws(() => validateRuntime(config), /newly accepted runtime contract/);

    const fixture = createCheckoutFixture(), opened = [], requests = [];
    function page(address = url, runtime = config) {
      const root = accountTestDocument(html), view = root.ownerDocument.defaultView;
      view.top = view;
      view.location = new URL(address + '?success=true&session_id=ignored');
      view.location.assign = target => opened.push(target);
      view.fetch = async (target, init) => {
        requests.push({ target, init });
        if (target === '/assets/runtime-config.json') return Response.json(runtime);
        return fixture.fetchImpl(target, init);
      };
      return root;
    }
    const framed = page();
    framed.ownerDocument.defaultView.top = {};
    for (const root of [framed, page(url.replace('https:', 'http:')), page(url.replace('8443', '9443')),
      page(url.replace('127.0.0.1', 'localhost'))]) {
      await assert.rejects(mountHostedCheckout(root), /checkout_origin_mismatch/);
    }
    assert.deepEqual(requests, []);
    for (const change of [{ apiBase: api }, { apiBase: origin + '/v1' }, { verifiedBrowserOrigin: api },
      { trackingEnabled: true }, { checkout: { enabled: true, environment: 'live' } }]) {
      const adapter = await mountHostedCheckout(page(url, { ...config, ...change }));
      assert.equal(adapter.snapshot().status, 'unavailable');
    }
    assert.equal(fixture.calls.length, 0);
    const root = page(), adapter = await mountHostedCheckout(root);
    assert.equal(adapter.snapshot().status, 'anonymous');
    assert.throws(() => adapter.signin({}), /credential_submission_unavailable/);
    assert.ok(root.querySelectorAll('fieldset').every(field => field.disabled));
    assert.equal(root.querySelector('[data-checkout]').hidden, true);
    fixture.authenticate();
    await root.querySelector('[data-refresh]').click();
    const plans = root.querySelector('[data-checkout-plans]');
    const [buy] = plans.children;
    await buy.click();
    await buy.events.click({ isTrusted: false });
    assert.equal(fixture.posts().length, 0);
    assert.deepEqual(opened, []);
    const choose = button => button.events.click({ isTrusted: true });
    await Promise.all([choose(buy), choose(buy)]);
    assert.equal(fixture.posts().length, 1);
    assert.deepEqual(opened, [hosted]);
    assert.deepEqual(adapter.snapshot().entitlements.active, []);
    assert.doesNotMatch(JSON.stringify(adapter.snapshot()), /cs_test_|checkout\.stripe\.com/);
    const view = root.ownerDocument.defaultView;
    view.events.pagehide();
    assert.equal(adapter.snapshot().account, null);
    await view.events.pageshow({ persisted: true });
    const [resume] = plans.children;
    assert.equal(resume.children[0].textContent, 'Resume Monthly');
    assert.equal(fixture.posts().length, 1);
    await choose(resume);
    assert.deepEqual(opened, [hosted, hosted]);
    assert.equal(JSON.parse(fixture.posts()[1].body).resume, true);
    const signout = root.querySelector('[data-signout]');
    await signout.click();
    assert.equal(fixture.calls.some(call => call.pathname === '/api/auth/sign-out'), false);
    await choose(signout);
    assert.equal(adapter.snapshot().status, 'anonymous');
    await choose(resume);
    assert.equal(fixture.posts().length, 2);
    assert.equal(fixture.calls.at(-1).pathname, '/api/auth/sign-out');
    for (const { target, init } of requests) {
      const runtime = target === '/assets/runtime-config.json';
      if (!runtime) assert.equal(new URL(target).origin, origin);
      assert.equal(init.credentials, runtime ? 'omit' : 'include');
      assert.equal(init.mode, 'same-origin');
      assert.equal(init.redirect, 'error');
      assert.equal(init.cache, 'no-store');
      assert.equal(init.headers?.Authorization, undefined);
      assert.equal(init.headers?.Cookie, undefined);
    }
    assert.equal(network.mock.callCount(), 0);
    throw stop;
  }), error => error === stop);
  await assert.rejects(access(scratch), { code: 'ENOENT' });
});

test('built account HTML and its module recover a pending checkout only on explicit choice, then read back access', async t => {
  const network = t.mock.method(globalThis, 'fetch', async () => assert.fail('external request'));
  const fixture = createCheckoutFixture();
  let scratch;
  await withCheckoutTestSite({ fetchImpl: fixture.fetchImpl }, async site => {
    const { output, files } = site.receipt;
    scratch = dirname(output);
    assert.ok(files['assets/account.mjs'] && files['assets/account.css']);
    assert.ok(!files['assets/checkout-hosted.mjs'] && !files['assets/checkout-origin.mjs']);
    assert.ok(!Object.keys(files).some(path => path.includes('checkout-test-site')));
    assert.match(site.html, /data-checkout hidden/);
    assert.match(site.html, /href="\/assets\/account\.css"/);
    const privacy = await readFile(join(output, 'preview-privacy/index.html'), 'utf8');
    assert.match(privacy, /synthetic session/);
    assert.match(privacy, /captures the Stripe test link without visiting it/);
    const runtime = await readFile(join(output, 'assets/runtime-config.json'), 'utf8');
    assert.deepEqual(JSON.parse(runtime), {
      verifiedBrowserOrigin: 'https://account.example.test', apiBase: api, trackingEnabled: false,
      checkout: { enabled: true, environment: 'test' }, download: null,
    });
    const sourceRoot = join(scratch, 'public-input');
    await mkdir(sourceRoot);
    await writeFile(join(sourceRoot, 'config.json'), runtime);
    await assert.rejects(buildSite({ sourceRoot, output: join(scratch, 'public-output') }), /newly accepted runtime contract/);
    const publicSite = await buildSite({ output: join(scratch, 'public-output') });
    assert.ok(!publicSite.files['assets/checkout-browser.mjs']);
    assert.ok(!publicSite.files['assets/checkout-hosted.mjs'] && !publicSite.files['assets/checkout-origin.mjs']);
    assert.doesNotMatch(await readFile(join(publicSite.output, 'account/index.html'), 'utf8'), /data-checkout|checkout-browser/);

    const buyer = await site.openAccount();
    assert.equal(buyer.adapter.snapshot().status, 'anonymous');
    assert.equal(buyer.root.querySelector('[data-checkout]').hidden, true);
    assert.equal(buyer.root.querySelectorAll('fieldset').filter(field => field.disabled).length, 2);
    assert.deepEqual(fixture.calls.map(call => call.pathname), ['/v1/capabilities', '/v1/me']);
    fixture.authenticate();
    await buyer.root.querySelector('[data-refresh]').click();
    assert.equal(buyer.root.querySelector('[data-checkout]').hidden, false);
    assert.deepEqual(fixture.posts(), []);
    const [buy] = buyer.root.querySelector('[data-checkout-plans]').children;
    assert.equal(buy.children[0].textContent, 'Monthly');
    await buy.click();
    assert.deepEqual(buyer.opened, [hosted]);
    assert.deepEqual(buyer.adapter.snapshot().entitlements.active, []);
    buyer.root.ownerDocument.defaultView.events.pagehide();

    const next = await site.openAccount();
    assert.deepEqual(next.opened, []);
    assert.equal(fixture.posts().length, 1);
    const [resume] = next.root.querySelector('[data-checkout-plans]').children;
    assert.equal(resume.children[0].textContent, 'Resume Monthly');
    await Promise.all([resume.click(), resume.click()]);
    assert.deepEqual(fixture.posts().map(init => JSON.parse(init.body)), [
      { plan: 'monthly', intent: 'c'.repeat(64) }, { plan: 'monthly', intent: 'd'.repeat(64), resume: true },
    ]);
    for (const init of fixture.posts()) {
      assert.equal(init.method, 'POST');
      assert.match(init.headers['Idempotency-Key'], /^[0-9a-f-]{36}$/);
    }
    assert.deepEqual(next.opened, [hosted]);
    assert.deepEqual(next.adapter.snapshot().entitlements.active, []);
    assert.doesNotMatch(JSON.stringify(next.adapter.snapshot()), /cs_test_|checkout\.stripe\.com/);
    assert.match(next.root.querySelector('[data-checkout-status]').textContent, /link captured/);
    fixture.settle();
    await next.root.querySelector('[data-refresh]').click();
    assert.match(next.root.querySelector('[data-member]').textContent, /Form Plus entitlement confirmed/);
    assert.equal(next.root.querySelector('[data-checkout]').hidden, true);
    await next.root.querySelector('[data-signout]').click();
    assert.equal(next.root.querySelector('[data-member]').textContent, '');
    await resume.click();
    assert.equal(fixture.posts().length, 2);
    for (const { url, pathname, init } of fixture.calls) {
      assert.equal(url, api + pathname);
      assert.ok(['/v1/capabilities', '/v1/me', '/v1/entitlements', catalog, checkout, '/api/auth/sign-out'].includes(pathname));
      assert.equal(init.method, [checkout, '/api/auth/sign-out'].includes(pathname) ? 'POST' : 'GET');
      assert.equal(init.credentials, 'include');
      assert.equal(init.redirect, 'error');
      assert.equal(init.cache, 'no-store');
      assert.equal(init.headers.Authorization, undefined);
      assert.equal(init.headers.Cookie, undefined);
    }
    assert.equal(network.mock.callCount(), 0);
  });
  await assert.rejects(access(scratch), { code: 'ENOENT' });
});

test('the browser entry uses only its loopback fixture and captures the link without granting access', async () => {
  let scratch;
  const stop = new Error('end visit');
  await assert.rejects(withCheckoutBrowserTestSite(async ({ url, receipt, fixture }) => {
    scratch = dirname(receipt.output);
    assert.match(url, /^http:\/\/127\.0\.0\.1:\d+\/account\/$/);
    const { origin } = new URL(url);
    const page = await fetch(url);
    assert.match(page.headers.get('content-security-policy'), /connect-src 'self'/);
    const html = await page.text();
    assert.match(html, /src="\/assets\/checkout-browser\.mjs"/);
    assert.doesNotMatch(html, /src="\/assets\/account\.mjs"/);
    const entry = 'assets/checkout-browser.mjs';
    assert.ok(receipt.files[entry]);
    const source = await fetch(origin + '/' + entry);
    assert.match(source.headers.get('content-type'), /javascript/);
    assert.equal(await source.text(), await readFile(join(receipt.output, entry), 'utf8'));
    const { mountCheckoutBrowser, capturedCheckout } = await import(pathToFileURL(join(receipt.output, entry)).href);
    const root = accountTestDocument(html);
    const requests = [];
    const request = async (address, init) => {
      requests.push({ address, init });
      // Node has no document origin. Enforce it before using the local HTTP transport.
      assert.equal(new URL(address).origin, origin);
      return fetch(address, { ...init, mode: undefined });
    };
    assert.throws(() => mountCheckoutBrowser(root, 'https://account.example.test', request), /checkout_loopback_required/);
    assert.equal(requests.length, 0);
    const inert = await mountCheckoutBrowser(accountTestDocument(html), origin, async () =>
      Response.json(JSON.parse(await readFile(join(receipt.output, 'assets/runtime-config.json'), 'utf8'))));
    assert.equal(inert.snapshot().status, 'unavailable');
    assert.equal((await fetch(origin + '/_checkout-test/v1/me')).status, 400);
    assert.equal(fixture.calls.length, 0);
    const adapter = await mountCheckoutBrowser(root, origin, request);
    assert.equal(adapter.snapshot().status, 'authenticated');
    assert.equal(capturedCheckout(), null);
    assert.deepEqual(fixture.posts(), []);
    const choices = root.querySelector('[data-checkout-plans]');
    await choices.children[0].click();
    assert.equal(capturedCheckout(), hosted);
    assert.deepEqual(adapter.snapshot().entitlements.active, []);
    await root.querySelector('[data-refresh]').click();
    assert.equal(capturedCheckout(), null);
    assert.equal(choices.children[0].children[0].textContent, 'Resume Monthly');
    assert.equal(fixture.posts().length, 1);
    await choices.children[0].click();
    assert.equal(fixture.posts().length, 2);
    assert.equal(capturedCheckout(), hosted);
    root.ownerDocument.defaultView.events.pagehide();
    assert.equal(capturedCheckout(), null);
    fixture.settle();
    await root.querySelector('[data-refresh]').click();
    assert.deepEqual(adapter.snapshot().entitlements.active, ['form_plus']);
    await root.querySelector('[data-signout]').click();
    assert.equal(adapter.snapshot().account, null);
    for (const { address, init } of requests) {
      assert.equal(new URL(address).origin, origin);
      assert.equal(init.mode, 'same-origin');
      assert.equal(init.redirect, 'error');
      assert.equal(init.credentials, 'omit');
      assert.equal(init.cache, 'no-store');
    }
    throw stop;
  }), error => error === stop);
  await assert.rejects(access(scratch), { code: 'ENOENT' });
});
