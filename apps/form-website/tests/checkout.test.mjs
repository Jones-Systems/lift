import test from 'node:test';
import assert from 'node:assert/strict';
import { mountAccount, parseEntitlements } from '../public/account.mjs';
import { createConfiguredBrowserSession } from '../public/browser-session.mjs';
import { accountPages } from '../src/account-page.mjs';
import { accountTestDocument } from '../src/checkout-test-site.mjs';

const origin = 'https://account.example.test';
const config = { apiBase: 'https://api.example.test', verifiedBrowserOrigin: origin, trackingEnabled: false,
  checkout: { enabled: true, environment: 'test' }, download: null };
const A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const catalogPath = '/v1/purchases/web/catalog', checkoutPath = '/v1/purchases/web/checkout';
const monthly = { plan: 'monthly', label: 'Monthly', priceLabel: '$20 per month', intent: 'a'.repeat(64) };
const yearly = { plan: 'yearly', label: 'Yearly', priceLabel: '$150 per year', intent: 'b'.repeat(64) };
const catalog = { accountId: A, environment: 'test', plans: [monthly, yearly] };
const url = 'https://checkout.stripe.com/c/pay/cs_test_Synthetic123#synthetic%2Ffragment';
const capabilities = { authentication: {
  emailPassword: { status: 'configured_unverified', registration: 'closed', passwordRecovery: 'unconfigured', emailChange: 'unconfigured' },
  session: { transport: 'signed_bearer_or_cookie', expiresInSeconds: 604800 },
} };
const me = accountId => ({ accountId, appAccountToken: accountId, profile: { name: 'Sample', revision: 0 },
  preferences: { revision: 0 }, onboarding: { status: 'draft', revision: 0 } });
const membership = (accountId, active = false) => ({
  accountId, appAccountToken: accountId, active: active ? ['form_plus'] : [],
  purchases: { status: 'configured_unverified', environment: 'Sandbox', chargesEnabled: false,
    verification: 'apple_jws_offline', onlineCertificateRevocation: false },
  grants: active ? [{ id: 'sample', entitlement: 'form_plus', active: true, grantedAt: '2026-01-01T00:00:00.000Z',
    expiresAt: null, source: 'apple', sourceId: '1234', environment: 'Sandbox' }] : [],
});
const response = (body, status = 200) => ({ status, ok: status >= 200 && status < 300, json: async () => body });

// Drive the page's real event handlers. Both transport and navigation end inside the fixture.
function page(runtime = config, { hostedTest = false } = {}) {
  const template = accountPages(hostedTest ? { hostedTest } : { checkoutTest: true });
  const calls = [], opened = [], root = accountTestDocument(template[0].html);
  const view = root.ownerDocument.defaultView, form = root.querySelector('form'), fields = form.querySelector('fieldset');
  const panel = root.querySelector('[data-checkout]'), choices = panel.querySelector('[data-checkout-plans]');
  const status = panel.querySelector('[data-checkout-status]');
  view.top = view;
  view.location = new URL('/account/?success=true&session_id=untrusted', hostedTest ? runtime.verifiedBrowserOrigin : origin);
  const routes = {
    '/assets/runtime-config.json': () => response(runtime),
    '/v1/capabilities': () => response(capabilities),
    '/v1/me': () => response(me(A)),
    '/v1/entitlements': () => response(membership(A)),
    [catalogPath]: () => response(catalog),
    [checkoutPath]: () => response({ url }),
    '/api/auth/sign-out': () => response({ success: true }),
  };
  async function fetchImpl(target, options) {
    const address = new URL(target, view.location.origin);
    calls.push({ address, path: address.pathname, options });
    return routes[address.pathname]();
  }
  view.fetch = fetchImpl;
  const transport = hostedTest ? { hostedTestOrigin: view.location.origin } : { fetchImpl, browserOrigin: origin };
  return { calls, opened, view, panel, choices, status, routes, fields, form, fetchImpl,
    posts: () => calls.filter(call => call.path === checkoutPath),
    mount: overrides => mountAccount(root, { ...transport, openCheckout: target => opened.push(target), ...overrides }) };
}

test('a loopback runtime alone cannot enable checkout or direct the hosted entry to an injected API', async () => {
  const loopback = 'https://127.0.0.1:8443';
  const runtime = { ...config, apiBase: loopback, verifiedBrowserOrigin: loopback };
  const ordinary = page(runtime);
  await ordinary.mount({ browserOrigin: loopback });
  assert.deepEqual(ordinary.calls.map(call => call.path), ['/assets/runtime-config.json']);
  assert.equal(ordinary.panel.hidden, true);
  const hosted = page(runtime, { hostedTest: true });
  await assert.rejects(hosted.mount({ fetchImpl: hosted.fetchImpl }), /checkout_origin_mismatch/);
  assert.equal(hosted.calls.length, 0);
});

test('hosted navigation requires a test destination and the same signed-in account after the checkout response', async () => {
  const loopback = 'https://127.0.0.1:8443';
  for (const change of ['live', 'host', 'switch', 'expired', 'pagehide']) {
    const f = page({ ...config, apiBase: loopback, verifiedBrowserOrigin: loopback }, { hostedTest: true });
    const adapter = await f.mount();
    f.routes[checkoutPath] = () => {
      if (change === 'live') return response({ url: url.replace('cs_test_', 'cs_live_') });
      if (change === 'host') return response({ url: url.replace('stripe.com', 'stripe.com.example.invalid') });
      if (change === 'switch') f.routes['/v1/me'] = () => response(me(B));
      if (change === 'expired') f.routes['/v1/me'] = () => response({}, 401);
      if (change === 'pagehide') f.view.events.pagehide();
      return response({ url });
    };
    await f.choices.children[0].events.click({ isTrusted: true });
    assert.equal(f.posts().length, 1);
    assert.deepEqual(f.opened, []);
    assert.equal(f.panel.hidden, true);
    if (change === 'live' || change === 'host') assert.equal(adapter.snapshot().error.effect, 'unknown');
    else assert.equal(adapter.snapshot().account, null);
  }
});

test('account template starts hidden and only the exact secure test configuration admits session readback', async () => {
  const [account, privacy] = accountPages({ checkoutTest: true });
  assert.match(account.html, /data-checkout hidden/);
  assert.match(account.html, /id="checkout-help".*test mode/);
  assert.doesNotMatch(privacy.html, /data-checkout/);
  for (const runtime of [null, { ...config, apiBase: 'http://api.example.test' }, { ...config, verifiedBrowserOrigin: 'https://other.invalid' },
    { ...config, apiBase: 'https://other.example.test' }, { ...config, trackingEnabled: true }, { ...config, download: url },
    { ...config, extra: true },
    ...[null, true, { enabled: false, environment: 'test' }, { enabled: true, environment: 'live' },
      { ...config.checkout, url }].map(checkout => ({ ...config, checkout }))]) {
    const f = page(runtime);
    const adapter = await f.mount();
    assert.equal(adapter.snapshot().account, null);
    assert.deepEqual(f.calls.map(call => call.path), ['/assets/runtime-config.json']);
    assert.equal(f.panel.hidden, true);
  }
  for (const options of [{ openCheckout: undefined }, { browserOrigin: 'https://other.example.test' }]) {
    const f = page();
    await f.mount(options);
    assert.deepEqual(f.calls.map(call => call.path), ['/assets/runtime-config.json']);
    assert.equal(f.panel.hidden, true);
  }
});

test('an explicit plan click posts once with an idempotency key, preserves the hosted fragment and grants nothing', async () => {
  const f = page(), adapter = await f.mount();
  assert.equal(f.fields.disabled, true);
  assert.throws(() => adapter.signin({}), /credential_submission_unavailable/);
  await f.form.events.submit({ preventDefault() {} });
  assert.equal(f.panel.hidden, false);
  assert.equal(f.posts().length, 0);
  const [other, selected] = f.choices.children;
  assert.equal(selected.children[0].textContent, 'Yearly');
  assert.equal(selected.children.at(-1), '$150 per year');
  assert.equal(selected.type, 'button');
  assert.equal(selected.attributes['aria-describedby'], 'checkout-help checkout-status');
  const pending = selected.click();
  assert.match(f.status.textContent, /Please wait/);
  assert.equal(other.attributes['aria-disabled'], 'true');
  await Promise.all([pending, selected.click(), other.click()]);
  assert.deepEqual(f.opened, [url]);
  assert.deepEqual(adapter.snapshot().entitlements.active, []);
  assert.equal(f.posts().length, 1);
  const [{ options }] = f.posts();
  assert.equal(options.method, 'POST');
  assert.deepEqual(JSON.parse(options.body), { plan: 'yearly', intent: yearly.intent });
  assert.ok(!JSON.stringify(adapter.snapshot()).includes(yearly.intent));
  assert.match(options.headers['Idempotency-Key'], /^[0-9a-f-]{36}$/);
  for (const call of f.calls.slice(1)) {
    assert.equal(call.address.origin, config.apiBase);
    assert.equal(call.address.search, '');
    assert.equal(call.options.credentials, 'include');
    assert.equal(call.options.redirect, 'error');
    assert.equal(call.options.cache, 'no-store');
    assert.equal(call.options.headers.Authorization, undefined);
    if (call.path !== checkoutPath) assert.equal(call.options.method, 'GET');
  }
  f.view.events.pagehide();
  assert.equal(f.panel.hidden, true);
  assert.equal(adapter.snapshot().account, null);
  await f.view.events.pageshow({ persisted: true });
  assert.deepEqual(adapter.snapshot().entitlements.active, []);
  await selected.click();
  assert.equal(f.posts().length, 1);
});

test('no offer for absent identity, active Apple access, untrusted environment or an unavailable catalog', async () => {
  for (const [path, reply] of [
    ['/v1/me', response({}, 401)], ['/v1/entitlements', response(membership(B))],
    ['/v1/entitlements', response(membership(A, true))],
    ['/v1/entitlements', response({ ...membership(A), purchases: { ...membership(A).purchases, status: 'unconfigured' } })],
    ['/v1/entitlements', response({ ...membership(A), purchases: { ...membership(A).purchases, environment: 'Production' } })],
  ]) {
    const f = page();
    f.routes[path] = () => reply;
    await f.mount();
    assert.ok(!f.calls.some(call => call.path === catalogPath));
    assert.equal(f.panel.hidden, true);
  }
  for (const reply of [response({}, 404), response({}, 409), response({}, 503), response({ ...catalog, environment: 'live' }),
    response({ environment: 'test', plans: [monthly] }), response({ ...catalog, accountId: B }),
    response({ ...catalog, plans: [{ plan: 'monthly', label: 'Monthly', priceLabel: '$20 per month' }] }),
    ...[null, [monthly.intent], 'a'.repeat(63), 'F'.repeat(64), 'g'.repeat(64), 'a'.repeat(65)].map(intent =>
      response({ ...catalog, plans: [monthly, { ...yearly, intent }] })),
    ...[null, false, true, 'weekly', 'unknown', { plan: 'monthly' }].map(resume => response({ ...catalog, resume })),
    response({ ...catalog, active: false }), ...[[], [monthly, monthly], [{ ...monthly, plan: 'forever' }],
      [{ ...monthly, priceLabel: ' ' }], [monthly, { ...monthly, plan: 'weekly', url }]].map(plans => response({ ...catalog, plans }))]) {
    const f = page();
    f.routes[catalogPath] = () => reply;
    const adapter = await f.mount();
    assert.equal(adapter.snapshot().account.accountId, A);
    assert.equal(f.panel.hidden, true);
    assert.equal(f.choices.children.length, 0);
  }
});

test('account and resource readback agree on Stripe test grants independently of checkout activation', async () => {
  const grant = { id: 'a'.repeat(64), source: 'stripe', environment: 'test', entitlement: 'form_plus',
    grantedAt: '2026-01-01T00:00:00.000Z', expiresAt: '2027-01-01T00:00:00.000Z', active: true };
  const confirmed = { ...membership(A), grants: [grant], active: ['form_plus'] };
  const expected = parseEntitlements(confirmed, me(A));
  const f = page(), adapter = await f.mount();
  await f.choices.children[0].click();
  assert.deepEqual(adapter.snapshot().entitlements.active, []);
  f.routes['/v1/entitlements'] = () => response(confirmed);
  await adapter.refresh();
  assert.deepEqual(expected.active, ['form_plus']);
  assert.deepEqual(adapter.snapshot().entitlements, expected);
  assert.equal(f.panel.hidden, true);
  const session = createConfiguredBrowserSession({ config: { ...config, checkout: null }, browserOrigin: origin, fetchImpl: f.fetchImpl });
  const start = f.calls.length;
  const bound = await session.refresh();
  assert.equal(bound.status, 'ready');
  assert.deepEqual(bound.account.entitlements, expected);
  assert.deepEqual(bound.application.entitlements, expected);
  assert.deepEqual(f.calls.slice(start).map(call => call.path), ['/v1/capabilities', '/v1/me', '/v1/entitlements', '/v1/me',
    '/v1/me', '/v1/entitlements', '/v1/me']);
  for (const change of [{ environment: 'live' }, { id: 'bad' }, { expiresAt: null }, { expiresAt: grant.grantedAt },
    { active: false }, { sourceId: 'unexpected' }]) {
    const invalid = { ...confirmed, grants: [{ ...grant, ...change }] };
    f.routes['/v1/entitlements'] = () => response(invalid);
    await adapter.refresh();
    assert.equal(adapter.snapshot().entitlements, null);
    assert.equal(f.panel.hidden, true);
    // Let the account read succeed so the resource client must independently reject the grant.
    let reads = 0;
    f.routes['/v1/entitlements'] = () => response(++reads === 1 ? confirmed : invalid);
    const rejected = await session.refresh();
    assert.equal(reads, 2);
    assert.equal(rejected.status, 'unavailable');
    assert.equal(rejected.application.entitlements, null);
  }
});

test('resuming requires a matching, still pending offer and validates the returned URL like a new checkout', async () => {
  const pending = { ...catalog, resume: 'monthly' };
  for (const [before, after] of [[catalog, pending], [pending, catalog], [pending, { ...catalog, resume: 'yearly' }]]) {
    const f = page();
    f.routes[catalogPath] = () => response(before);
    await f.mount();
    f.routes[catalogPath] = () => response(after);
    await f.choices.children[0].click();
    assert.deepEqual(f.posts(), []);
    assert.deepEqual(f.opened, []);
  }

  const f = page(), adapter = await f.mount();
  f.routes[checkoutPath] = () => { throw new Error('lost response'); };
  await f.choices.children[0].click();
  f.routes[catalogPath] = () => response(pending);
  await adapter.refresh();
  assert.equal(f.posts().length, 1);
  assert.equal(f.choices.children.length, 1);
  assert.equal(f.choices.children[0].children[0].textContent, 'Resume Monthly');
  f.routes[checkoutPath] = () => response({ url: url.replace('cs_test_', 'cs_live_') });
  await f.choices.children[0].click();
  assert.deepEqual(f.opened, []);
  assert.equal(adapter.snapshot().error.effect, 'unknown');
  await adapter.refresh();
  f.routes[checkoutPath] = () => response({ url });
  await f.choices.children[0].click();
  const [create, resume, retry] = f.posts().map(call => call.options);
  assert.deepEqual(JSON.parse(resume.body), { plan: 'monthly', intent: monthly.intent, resume: true });
  assert.notEqual(create.headers['Idempotency-Key'], resume.headers['Idempotency-Key']);
  assert.equal(retry.headers['Idempotency-Key'], resume.headers['Idempotency-Key']);
  assert.deepEqual(f.opened, [url]);
  assert.deepEqual(adapter.snapshot().entitlements.active, []);
});

test('stale price, eligibility or identity prevents dispatch even from a previously visible button', async () => {
  for (const [path, reply] of [[catalogPath, response({ ...catalog, plans: [{ ...monthly, priceLabel: '$21' }] })],
    [catalogPath, response({ ...catalog, accountId: B })], [catalogPath, response({ ...catalog, plans: [yearly] })],
    [catalogPath, response({}, 409)], ['/v1/entitlements', response(membership(A, true))], ['/v1/me', response(me(B))]]) {
    const f = page();
    await f.mount();
    f.routes[path] = () => reply;
    await f.choices.children[0].click();
    assert.equal(f.posts().length, 0);
    assert.equal(f.panel.hidden, true);
  }
});

test('a replaced intent requires a fresh selection and key even when the plan and price are identical', async () => {
  for (const resume of [false, true]) {
    const f = page();
    const initial = resume ? { ...catalog, resume: 'monthly' } : catalog;
    f.routes[catalogPath] = () => response(initial);
    const adapter = await f.mount();
    f.routes[checkoutPath] = () => { throw new Error('lost response'); };
    await f.choices.children[0].click();
    await adapter.refresh();
    const [stale] = f.choices.children;
    const intent = 'c'.repeat(64);
    f.routes[catalogPath] = () => response({ ...initial, plans: [{ ...monthly, intent }] });
    f.routes[checkoutPath] = () => response({ url });
    await stale.click();
    assert.equal(f.panel.hidden, true);
    assert.match(adapter.snapshot().message, /changed/);
    await adapter.refresh();
    await stale.click();
    assert.equal(f.posts().length, 1);
    assert.deepEqual(f.opened, []);
    await f.choices.children[0].click();
    const [first, replacement] = f.posts().map(call => call.options);
    assert.deepEqual(JSON.parse(replacement.body), { plan: 'monthly', intent, ...(resume ? { resume: true } : {}) });
    assert.notEqual(first.headers['Idempotency-Key'], replacement.headers['Idempotency-Key']);
    assert.deepEqual(f.opened, [url]);
  }
});

test('session readback brackets the offer recheck before dispatch', async () => {
  for (const order of [[B, A], [A, B]]) {
    const f = page();
    await f.mount();
    f.routes['/v1/me'] = () => response(me(order.shift()));
    await f.choices.children[0].click();
    assert.equal(f.posts().length, 0);
    assert.equal(f.panel.hidden, true);
  }
});

test('conflicts, session loss and malformed or live destinations cannot navigate or grant', async () => {
  const badUrls = [url.replace('https:', 'http:'), url.replace('stripe.com', 'stripe.com.example.invalid'),
    url.replace('checkout.', 'user@checkout.'), url.replace('.com/', '.com:444/'), url.replace('cs_test_', 'cs_live_'),
    'https://checkout.stripe.com/other', '//checkout.stripe.com/c/pay/cs_test_demo', 'javascript:void(0)'];
  for (const reply of [response({}, 409), response({}, 401), response({ url, active: ['form_plus'] }),
    ...badUrls.map(target => response({ url: target }))]) {
    const f = page();
    f.routes[checkoutPath] = () => reply;
    const adapter = await f.mount();
    await f.choices.children[0].click();
    assert.equal(f.posts().length, 1);
    assert.deepEqual(f.opened, []);
    assert.equal(f.panel.hidden, true);
    if (reply.status === 401) assert.equal(adapter.snapshot().account, null);
    else assert.deepEqual(adapter.snapshot().entitlements.active, []);
    if (reply.status === 409) assert.match(adapter.snapshot().message, /blocked/);
  }
});

test('uncertain checkout waits for an explicit retry and keeps the same key only for that account and plan', async () => {
  const f = page(), adapter = await f.mount();
  f.routes[checkoutPath] = () => { throw new Error('synthetic network loss'); };
  await f.choices.children[0].click();
  assert.equal(adapter.snapshot().error.effect, 'unknown');
  f.routes['/v1/me'] = () => response({}, 503);
  await adapter.refresh();
  assert.equal(f.panel.hidden, true);
  f.routes['/v1/me'] = () => response(me(A));
  await adapter.refresh();
  assert.equal(f.posts().length, 1);
  assert.equal(f.choices.children.length, 1);
  await f.choices.children[0].click();
  f.routes['/v1/me'] = () => response(me(B));
  f.routes['/v1/entitlements'] = () => response(membership(B));
  f.routes[catalogPath] = () => response({ ...catalog, accountId: B });
  await adapter.refresh();
  assert.equal(f.choices.children.length, 2);
  await f.choices.children[0].click();
  const keys = f.posts().map(call => call.options.headers['Idempotency-Key']);
  assert.equal(keys.length, 3);
  assert.equal(keys[0], keys[1]);
  assert.notEqual(keys[0], keys[2]);
});

test('a cookie switch or sign-out while checkout is in flight retires its destination', async () => {
  for (const change of ['switch', 'signout']) {
    const f = page(), adapter = await f.mount();
    let release, started;
    const entered = new Promise(resolve => { started = resolve; });
    f.routes[checkoutPath] = () => new Promise(resolve => { release = resolve; started(); });
    const pending = f.choices.children[0].click();
    await entered;
    const leaving = change === 'signout' ? adapter.signout() : null;
    if (leaving) assert.equal(f.panel.hidden, true);
    else f.routes['/v1/me'] = () => response(me(B));
    release(response({ url }));
    await Promise.all([pending, leaving]);
    assert.deepEqual(f.opened, []);
    assert.equal(adapter.snapshot().account, null);
    assert.equal(f.choices.children.length, 0);
  }
});
