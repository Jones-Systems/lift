import test from 'node:test';
import assert from 'node:assert/strict';
import { api, createTransport, randomId } from '../live/browser/transport.mjs';
import { createSession, session } from '../live/browser/session.mjs';
import { createCustomizationSync, saveAppMode, validUiConfig, v2SchemaId } from '../live/browser/customization.mjs';
import { defaultUiConfig } from '../live/browser/studio/schema.mjs';
import { authError, promoError, resetError, social, nextPath, redeem, offerFor, checkout } from '../live/browser/auth-billing.mjs';
import { actionError, createExport, deleteAccount } from '../live/browser/account-actions.mjs';
import { navigation, applyTheme } from '../live/browser/app-shell.mjs';
import { exportDraft, saveDraft } from '../live/browser/blog-composer.mjs';
import { validateArticle, publicationStatus } from '../src/editorial.mjs';

function mock(handler) {
  const calls = [];
  const client = createTransport({
    fetchImpl: async (path, init) => {
      calls.push({ path, ...init, body: init.body && JSON.parse(init.body) });
      const result = await handler(path, calls.at(-1));
      return result instanceof Response ? result : Response.json(result);
    },
  });
  return { client, calls, session: createSession(client) };
}
test('same-origin cookie transport handles errors, headers and unsafe paths', async () => {
  const { client, calls } = mock(() => Response.json({ error: { code: 'conflict' } }, { status: 409 }));
  for (const path of [
    '//evil.test/',
    'https://evil.test',
    '/v1/../other',
    '/v1/\\evil',
    '/api/auth/%2e%2e/me',
  ])
    await assert.rejects(client(path), TypeError);
  assert.equal(calls.length, 0);
  await assert.rejects(client.post('/v1/plans', {}), { status: 409, code: 'conflict' });
  const [call] = calls;
  assert.equal(call.credentials, 'include');
  assert.equal(call.redirect, 'error');
  assert.equal(call.cache, 'no-store');
  assert.match(call.headers.get('Idempotency-Key'), /^[\da-f-]{36}$/);
});
test('authenticated 401 expires the session before body parsing and fences concurrent responses', async () => {
  const page = new EventTarget(), pending = Promise.withResolvers(), order = [];
  const client = createTransport({ page, fetchImpl: async path => {
    if (path === '/api/auth/get-session') return Response.json({ user: { id: 'first' } });
    if (path === '/v1/me') return Response.json({ accountId: 'first' });
    if (path === '/v1/plans') return pending.promise;
    const response = new Response(null, { status: 401 });
    response.json = async () => {
      order.push('body');
      return { error: { code: 'unauthenticated' } };
    };
    return response;
  } });
  const session = createSession(client);
  await session.refresh();
  const ticket = client.generation();
  page.addEventListener('sessionexpired', () => order.push([client.generation(), session.account]));
  const late = client.get('/v1/plans');
  await assert.rejects(client.get('/v1/stats'), { status: 401, code: 'unauthenticated' });
  assert.deepEqual(order, [[ticket + 1, null], 'body']);
  pending.resolve(new Response(null, { status: 401 }));
  await assert.rejects(late, { code: 'account_changed' });
  assert.equal(client.generation(), ticket + 1);
  assert.equal(order.length, 2);
});

test('failed login, public capabilities and session probes do not signal session expiry', async () => {
  const page = new EventTarget();
  let expirations = 0;
  page.addEventListener('sessionexpired', () => expirations++);
  const client = createTransport({ page, fetchImpl: async path =>
    path === '/api/auth/get-session' ? Response.json({ user: {} }) :
      Response.json({}, { status: 401 }) });
  await assert.rejects(client.post('/api/auth/sign-in/email', {}), { status: 401 });
  await assert.rejects(client.get('/v1/capabilities?probe=1'), { status: 401 });
  assert.equal(await createSession(client).refresh(), null);
  assert.equal(expirations, 0);
});

test('sign out and account switches fence even a delayed body parse', async () => {
  let id = 'first';
  const waiting = Promise.withResolvers(),
    started = Promise.withResolvers();
  const { client, session } = mock((path) => {
    if (path === '/v1/me') return { accountId: id };
    if (path === '/api/auth/get-session') return { user: { id } };
    if (path === '/api/auth/sign-out') return { success: true };
    const response = Response.json({});
    response.json = () => {
      started.resolve();
      return waiting.promise;
    };
    return response;
  });
  await session.refresh();
  const old = client('/v1/history');
  await started.promise;
  id = 'second';
  await session.refresh();
  waiting.resolve({ private: true });
  await assert.rejects(old, { code: 'account_changed' });
  assert.equal(session.account.accountId, 'second');
  const pending = client('/v1/stats');
  const signout = session.signOut();
  await assert.rejects(pending, { code: 'account_changed' });
  await signout;
  assert.equal(session.account, null);
});
test('credential requests and configured social redirects use exact payloads', async () => {
  const origin = 'https://form.example';
  const providers = {
    google: 'accounts.google.com',
    facebook: 'www.facebook.com',
    apple: 'appleid.apple.com',
  };
  const { client, calls, session } = mock((path, { body }) =>
    body.provider ? { url: 'https://' + providers[body.provider] + '/start' } : { user: { id: 'test' } },
  );
  const data = { email: 'test@example.test', password: 'example passphrase' };
  await session.email(data);
  assert.equal(calls[0].path, '/api/auth/sign-in/email');
  assert.deepEqual(calls[0].body, { ...data, rememberMe: false });
  await session.email({ ...data, name: ' Test ' }, true);
  assert.equal(calls[1].path, '/api/auth/sign-up/email');
  assert.deepEqual(calls[1].body, { ...data, name: 'Test', rememberMe: false });
  assert.throws(() => session.email({ ...data, password: 'short' }));
  for (const [provider, host] of Object.entries(providers)) {
    const capabilities = { authentication: { [provider]: { status: 'configured_unverified' } } };
    await assert.rejects(social(client, provider, {}, origin, '/app/'));
    assert.equal(
      await social(client, provider, capabilities, origin, '/studio/'),
      'https://' + host + '/start',
    );
    assert.equal(calls.at(-1).path, '/api/auth/sign-in/social');
    assert.deepEqual(calls.at(-1).body, {
      provider,
      disableRedirect: true,
      callbackURL: origin + '/studio/',
      newUserCallbackURL: origin + '/studio/',
      errorCallbackURL: origin + '/login/',
    });
    await assert.rejects(
      social(
        mock(() => ({ url: 'https://' + host + '.evil.test/' })).client,
        provider,
        capabilities,
        origin,
        '/app/',
      ),
    );
  }
  assert.equal(nextPath('//evil.test'), '/account/');
});
test('promo reads back access and checkout requires a matching test offer and host', async () => {
  const { client, calls } = mock((path) =>
    path.endsWith('/checkout')
      ? { url: 'https://checkout.stripe.com/c/pay/cs_test_OK' }
      : { active: ['form_plus'] },
  );
  assert.deepEqual((await redeem(client, 'ABC-123')).active, ['form_plus']);
  assert.deepEqual(
    calls.map((c) => c.path),
    ['/v1/promo-redemptions', '/v1/entitlements'],
  );
  assert.deepEqual(calls[0].body, { code: 'ABC-123' });
  assert.equal(offerFor(undefined, undefined, 'monthly'), null);
  const catalog = {
    environment: 'test',
    accountId: 'member',
    plans: [{ plan: 'monthly', intent: 'a'.repeat(64), priceLabel: '$20.00 USD / month' }],
  };
  const offer = offerFor(catalog, 'member', 'monthly');
  assert.equal(offerFor(catalog, 'other', 'monthly'), null);
  assert.equal(offerFor({ ...catalog, environment: 'live' }, 'member', 'monthly'), null);
  assert.equal(offer.plan, 'monthly');
  await checkout(client, offer, 'stable');
  assert.equal(calls.at(-1).headers.get('Idempotency-Key'), 'stable');
  await assert.rejects(
    checkout(mock(() => ({ url: 'https://checkout.stripe.com/c/pay/cs_live_1' })).client, offer, 'stable'),
  );
});
function membershipPage(t, location, extras = {}) {
  const page = new EventTarget(), requests = [];
  const accountId = 'member';
  let paid = false;
  const nodes = {
    '#checkout': { elements: { plan: { value: 'monthly' }, consent: {} }, querySelector: () => ({ setAttribute() {} }) },
    '#availability': {}, '#terms': {}, ...extras,
  };
  t.mock.method(session, 'refresh', async () => ({ accountId }));
  t.mock.method(api, 'get', async path => {
    requests.push(path);
    return { accountId, grants: [], active: paid ? ['form_plus'] : [], purchases: { status: 'unconfigured' } };
  });
  globalThis.addEventListener = page.addEventListener.bind(page);
  globalThis.document = Object.assign(new EventTarget(), { querySelector: selector => nodes[selector] });
  globalThis.location = location;
  t.after(() => {
    page.dispatchEvent(new Event('pagehide'));
    delete globalThis.addEventListener;
    delete globalThis.document;
    delete globalThis.location;
  });
  return { nodes, requests, page, activate() { paid = true; } };
}

test('a locked Studio deep link checks only membership and reopens when payment clears', async t => {
  const gate = {};
  let mounted, reloads = 0;
  const { nodes, requests, page, activate } = membershipPage(t, { pathname: '/studio/', reload() { reloads++; } }, {
    '#app': {}, '#exit': { hidden: true }, '#tabs': { hidden: true }, '#studio': { hidden: true },
    '#workspace': { classList: { add() {} }, replaceChildren(node) { mounted = node; } },
    '#subscription': { content: { cloneNode: () => gate } },
  });
  await import('../live/browser/app-shell.mjs?subscription');
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(mounted, gate);
  assert.ok(nodes['#tabs'].hidden && nodes['#studio'].hidden && !nodes['#exit'].hidden);
  assert.equal(reloads, 0);
  activate();
  page.dispatchEvent(new Event('focus'));
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(reloads, 1);
  assert.deepEqual(requests, ['/v1/entitlements', '/v1/entitlements']);
});

test('a checkout return waits for Form Plus before reopening the original workspace', async t => {
  const opened = [];
  const { activate } = membershipPage(t, { pathname: '/account/', replace: path => opened.push(path) });
  let destination = '/app/reports/';
  const storage = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage');
  Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, value: {
    getItem: () => destination, removeItem() { destination = null; },
  } });
  t.after(() => {
    if (storage) Object.defineProperty(globalThis, 'sessionStorage', storage);
    else delete globalThis.sessionStorage;
  });
  await import('../live/browser/auth-billing.mjs?checkout-return');
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(destination, null);
  assert.deepEqual(opened, []);
  activate();
  document.dispatchEvent(new Event('visibilitychange'));
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(opened, ['/app/reports/']);
});

test('account export requests each continuation once and refuses a stalled cursor', async () => {
  const cursor = { category: 'documents', after: 1, version: 'a'.repeat(64) };
  const { client, calls } = mock((path, { body }) => {
    if (path.endsWith('/account-action-grants')) return { grant: 'export' };
    const next = body.next || cursor;
    return { manifest: { scope: { accountId: 'member' } },
      records: [{ category: 'documents', value: { kind: 'manifest', next } }] };
  });
  const take = createExport(client, 'member');
  assert.equal((await take('password')).more, true);
  await assert.rejects(take(), /invalid_continuation/);
  assert.equal(calls.length, 3);
  assert.deepEqual(calls[2].body, { grant: 'export', next: cursor });
});

test('lost deletion confirmation checks its receipt without repeating the deletion', async () => {
  const { client, calls } = mock(path => {
    if (path.endsWith('/confirm')) return new Response(null, { status: 503 });
    if (path.endsWith('/status')) return { disabled: true, complete: true };
    return { grant: 'deletion' };
  });
  assert.equal((await deleteAccount(client, 'password')).complete, true);
  const { requestId, statusSecret } = calls[0].body;
  assert.equal(calls.length, 4);
  assert.equal(calls[2].path, '/v1/me/deletion-requests/' + requestId + '/confirm');
  assert.equal(calls[3].path, '/v1/account-deletion/status');
  assert.deepEqual(calls[3].body, { requestId });
  assert.equal(calls[3].headers.get('authorization'), 'DeletionReceipt ' + statusSecret);
});

test('a delayed yearly checkout resume requires fresh consent to the yearly terms', async (t) => {
  const catalog = Promise.withResolvers();
  const plan = { value: 'monthly' }, consent = { checked: false };
  const button = { setAttribute(key, value) { this[key] = value; } };
  const form = { elements: { plan, consent }, querySelector: () => button };
  const nodes = { '#checkout': form, '#availability': {}, '#terms': {} };
  t.mock.method(session, 'refresh', async () => ({ accountId: 'member' }));
  t.mock.method(api, 'get', async (path) => {
    if (path === '/v1/entitlements') return { accountId: 'member', active: [], grants: [] };
    assert.equal(path, '/v1/purchases/web/catalog');
    return catalog.promise;
  });
  globalThis.document = { querySelector: (selector) => nodes[selector] };
  t.after(() => { delete globalThis.document; });
  await import('../live/browser/auth-billing.mjs?delayed-catalog');
  assert.match(nodes['#terms'].textContent, /^\$20\.00 today/);
  consent.checked = true;
  consent.onchange?.({ stopPropagation() {} });
  catalog.resolve({ accountId: 'member', environment: 'test', resume: 'yearly',
    plans: [{ plan: 'yearly', intent: 'a'.repeat(64), priceLabel: '$150.00 USD / year' }] });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(plan.value, 'yearly');
  assert.match(nodes['#terms'].textContent, /^\$150\.00 today/);
  assert.equal(consent.checked, false);
  assert.equal(button['aria-disabled'], 'true');
  consent.checked = true;
  form.onchange();
  assert.equal(button['aria-disabled'], 'false');
  plan.value = 'monthly';
  form.onchange();
  assert.equal(consent.checked, false);
  assert.equal(button['aria-disabled'], 'true');
});
test('checkout locks plan and consent during POST and never redirects a stale selection', async t => {
  const plan = { value: 'monthly' }, consent = { checked: false };
  const controls = [{}, {}, {}, consent], redirects = [];
  const button = { setAttribute(key, value) { this[key] = value; }, getAttribute(key) { return this[key]; } };
  const form = { elements: { plan, consent }, querySelector: () => button, querySelectorAll: () => controls };
  const nodes = { '#checkout': form, '#availability': {}, '#terms': {} };
  const accountId = 'member';
  t.mock.method(session, 'refresh', async () => ({ accountId }));
  t.mock.method(api, 'get', async path => path === '/v1/entitlements' ? { accountId, active: [], grants: [] } :
    { accountId, environment: 'test', plans: [{ plan: 'monthly', intent: 'b'.repeat(64), priceLabel: '$20.00 USD / month' }] });
  let pending;
  t.mock.method(api, 'post', async () => pending.promise);
  const original = globalThis.FormData;
  globalThis.FormData = class { *[Symbol.iterator]() { yield ['plan', plan.value]; yield ['consent', 'on']; } };
  globalThis.document = { querySelector: selector => nodes[selector] };
  globalThis.location = { assign: url => redirects.push(url) };
  t.after(() => { globalThis.FormData = original; delete globalThis.document; delete globalThis.location; });
  await import('../live/browser/auth-billing.mjs?checkout-in-flight');
  await new Promise(resolve => setImmediate(resolve));
  for (const change of ['plan', 'consent', 'none']) {
    plan.value = 'monthly';
    form.onchange();
    consent.checked = true;
    form.onchange();
    pending = Promise.withResolvers();
    const submitted = form.onsubmit({ preventDefault() {} });
    await new Promise(resolve => setImmediate(resolve));
    assert.ok(controls.every(control => control.disabled));
    if (change === 'plan') plan.value = 'weekly';
    if (change === 'consent') consent.checked = false;
    pending.resolve({ url: 'https://checkout.stripe.com/c/pay/cs_test_OK' });
    await submitted;
    assert.equal(redirects.length, change === 'none' ? 1 : 0);
    assert.ok(controls.every(control => !control.disabled));
  }
});

test('draft identity survives blank, duplicate and edited slugs without evicting older work', () => {
  const store = new Map();
  const storage = { getItem: key => store.get(key), setItem: (key, value) => store.set(key, value) };
  const read = () => JSON.parse(store.get('form.composer.drafts.v1'));
  for (const slug of ['', 'same']) {
    saveDraft(storage, { slug, title: 'First' });
    saveDraft(storage, { slug, title: 'Second' });
  }
  const drafts = read();
  assert.equal(drafts.length, 4);
  assert.equal(new Set(drafts.map(d => d.draftId)).size, 4);
  for (const d of drafts) assert.ok(d.draftId);
  for (let i = 4; i < 20; i++) saveDraft(storage, { slug: '', title: String(i) });
  const full = read();
  assert.throws(() => saveDraft(storage, { slug: '', title: 'Extra' }), /20 drafts/);
  assert.deepEqual(read(), full);
  const edited = { ...drafts.at(-1), slug: 'same', title: 'Revised' };
  saveDraft(storage, edited);
  assert.deepEqual(read(), [edited, ...full.slice(0, -1)]);
});

test('draft export round-trips through the editorial validator, with no approval', () => {
  const data = {
    title: 'Getting started',
    slug: 'getting-started',
    siteId: 'strength-beginners',
    summary: 'Read this.',
    author: 'Test',
    sections: [{ heading: 'Start', paragraphs: 'One.\nTwo.', checklist: 'Ask first.' }],
    sources: [
      {
        sourceTitle: 'Source',
        publisher: 'Publisher',
        url: 'https://example.org/source',
        accessed: '2025-01-01',
        supports: 'Context',
      },
    ],
    lifecycle: { state: 'approved' },
  };
  const store = new Map();
  saveDraft({ getItem: (key) => store.get(key), setItem: (key, value) => store.set(key, value) }, data);
  const restored = JSON.parse(store.get('form.composer.drafts.v1'))[0];
  assert.ok(restored.draftId);
  assert.equal('draftId' in JSON.parse(exportDraft(restored)), false);
  const article = validateArticle(JSON.parse(exportDraft(restored)));
  assert.deepEqual(article.lifecycle, { state: 'draft' });
  assert.equal(publicationStatus(article).publishable, false);
  assert.equal(article.rights.status, 'pending');
  assert.throws(() => exportDraft({ ...data, slug: '../bad' }));
  assert.throws(() => exportDraft({ ...data, title: 'a'.repeat(181) }));
  assert.throws(() =>
    exportDraft({ ...data, sources: [{ ...data.sources[0], url: 'https://user@example.org/' }] }),
  );
});
test('shell keeps two to six unique destinations, theme overrides and scale', () => {
  const items = [{ destination: 'home' }, { destination: 'coach', label: 'Talk' }];
  assert.deepEqual(navigation({ navigation: { items } }), items);
  const six = [
    ...items,
    ...['plans', 'workouts', 'reports', 'calendar'].map((destination) => ({ destination })),
  ];
  assert.deepEqual(navigation({ navigation: { items: six } }), six);
  assert.equal(navigation({ navigation: { items: [...six, { destination: 'profile' }] } }).length, 5);
  assert.equal(navigation({ navigation: { items: [items[1], { destination: 'reports' }] } }).length, 5);
  assert.equal(navigation({ navigation: { items: items.slice(1) } }).length, 5);
  const values = new Map();
  const root = {
    style: { setProperty: (k, v) => values.set(k, v), removeProperty: (k) => values.delete(k) },
    dataset: {},
    ownerDocument: { documentElement: { style: {} } },
  };
  applyTheme(root, {
    preset: 'open_mat',
    colors: { primary: '#123456' },
    density: 'compact',
    corners: 'sharp',
    fontScale: 'larger',
  });
  assert.equal(values.get('--form-action'), '#123456');
  assert.equal(root.dataset.corners, 'sharp');
  assert.equal(root.ownerDocument.documentElement.style.fontSize, '125%');
});

test('ids work where the browser has no crypto.randomUUID', () => {
  const source = { getRandomValues: (bytes) => crypto.getRandomValues(bytes) };
  const ids = Array.from({ length: 50 }, () => randomId(source));
  for (const id of ids) assert.match(id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.equal(new Set(ids).size, ids.length);
});

test('requests still get an id when the browser has no crypto.randomUUID', async (t) => {
  const real = Object.getOwnPropertyDescriptor(globalThis, 'crypto');
  const { webcrypto } = await import('node:crypto');
  Object.defineProperty(globalThis, 'crypto', { configurable: true,
    value: { getRandomValues: (bytes) => webcrypto.getRandomValues(bytes) } });
  t.after(() => Object.defineProperty(globalThis, 'crypto', real));
  const fresh = await import('../live/browser/transport.mjs?plain-http');
  let sent;
  const client = fresh.createTransport({ fetchImpl: async (path, init) => { sent = init.headers; return Response.json({}); } });
  await client.post('/api/auth/sign-in/email', {});
  assert.match(sent.get('Idempotency-Key'), /^[0-9a-f]{8}-[0-9a-f]{4}-4/);
});

test('workspace return paths include custom screens and reject ambiguous redirects', () => {
  for (const view of ['settings', 'history', 'library', 'welcome', 's_123abc']) {
    const path = '/app/' + view + '/';
    assert.equal(nextPath(path), path);
  }
  for (const path of ['//other.invalid/app/', '/app/s_/', '/app/s_A/', '/app/s_12345678901234567/',
    '/app/../studio/', '/app/home/?continue=other', '/app/home/\n', '/app/s_a%2fb/'])
    assert.equal(nextPath(path), '/account/');
});

function layout(v2 = true) {
  const config = defaultUiConfig();
  if (v2) {
    config.schema = v2SchemaId;
    config.appearance = { experience: 'clinical', figure: 'anatomy', lettering: 'formal' };
    config.screens = [{ id: 's_week', title: 'Week', icon: 'sun', blocks: [config.reports.blocks[0]] }];
    config.navigation.items = [config.navigation.items[0], { destination: 'screen:s_week', icon: null, label: null }];
  }
  return { config, derived: true, revision: 0, updatedAt: null };
}

test('v2 negotiation honors server schema, revisions, reset and separate mode preference', async () => {
  let revision = 0;
  const { client, calls } = mock((path, { method }) => {
    if (method === 'GET') return layout();
    return { ...layout(), derived: false, revision: ++revision, updatedAt: new Date().toISOString() };
  });
  const sync = createCustomizationSync(client);
  const { config } = await sync.load();
  assert.equal(sync.serverSupportsV2, true);
  assert.deepEqual(navigation(config), config.navigation.items);
  await sync.save(config);
  await sync.patch({ appearance: config.appearance });
  await sync.reset();
  await saveAppMode(client, 'advanced', 9);
  assert.throws(() => saveAppMode(client, 'other', 9));
  const path = '/v1/me/ui-customization';
  assert.deepEqual(calls.map(call => [call.path, call.method, call.body?.expectedRevision]), [
    [path + '?version=2', 'GET', undefined], [path + '?version=2', 'PUT', 0],
    [path + '?version=2', 'PATCH', 1], [path + '/reset?version=2', 'POST', 2],
    ['/v1/me/preferences', 'PATCH', 9],
  ]);
  assert.deepEqual(calls.at(-1).body, { appMode: 'advanced', expectedRevision: 9 });
  const wide = layout().config;
  wide.screens[0].blocks = Array.from({ length: 8 }, (_, i) => ({
    ...wide.home.blocks[2], id: 'r' + i, hidden: false, settings: { range: 'weekly', viewMode: 'chart',
      reportTypes: ['volume', 'estimated_strength', 'repetitions', 'streak', 'personal_records'], maxReports: 5 },
  }));
  assert.equal(validUiConfig(wide), true);
  wide.screens[0].blocks[1].id = 'r0';
  assert.equal(validUiConfig(wide), false);
});

test('v1 is accepted in place and fallback is limited to explicit incompatibility', async () => {
  for (const status of [200, 404, 422]) {
    const { client, calls } = mock(path => status !== 200 && path.includes('?')
      ? Response.json({ error: 'unsupported_version' }, { status }) : layout(false));
    const sync = createCustomizationSync(client);
    await sync.load();
    assert.equal(sync.serverSupportsV2, false);
    assert.equal(calls.length, status === 200 ? 1 : 2);
    if (status !== 200) assert.equal(calls[1].path, '/v1/me/ui-customization');
  }
  const { client, calls } = mock(() => {
    const bad = layout();
    bad.config.screens.length = 0;
    switch (calls.length) {
      case 1: return layout();
      case 2: return bad;
      case 3: throw new TypeError('offline');
      case 4: return Response.json({ error: 'invalid_request' }, { status: 422 });
      case 5: return Response.json({}, { status: 500 });
      default: return Response.json({}, { status: 401 });
    }
  });
  const sync = createCustomizationSync(client);
  const saved = await sync.load();
  for (const failure of [{ code: 'invalid_customization' }, { code: 'network_error' }, { status: 422 },
    { status: 500 }, { status: 401 }, { code: 'account_changed' }]) {
    await assert.rejects(sync.load(), failure);
    assert.equal(sync.current, saved);
  }
  assert.equal(calls.length, 6);
  assert.ok(calls.every(call => call.path.endsWith('?version=2')));
});

test('switching experience clears custom colors without changing detail or lettering', () => {
  const values = new Map();
  const root = { dataset: {}, ownerDocument: { documentElement: { style: {} } },
    style: { setProperty: (key, value) => values.set(key, value), removeProperty: key => values.delete(key) } };
  const theme = { preset: 'meadow', colors: { primary: '#123456' } };
  applyTheme(root, theme);
  assert.equal(root.dataset.formTheme, 'meadow');
  assert.equal(values.get('--form-action-rgb'), '18 52 86');
  for (const key of ['action-light', 'action-pressed', 'selection']) assert.match(values.get('--form-' + key), /^#/);
  for (const experience of ['muted', 'clinical']) {
    applyTheme(root, theme, { experience, figure: 'anatomy', lettering: 'formal' }, 'advanced');
    assert.equal(values.size, 0);
    assert.equal(root.dataset.formTheme, 'daylight');
    assert.equal(root.dataset.experience, experience);
    assert.equal(root.dataset.figure, 'anatomy');
    assert.equal(root.dataset.lettering, 'formal');
    assert.equal(root.dataset.detail, 'advanced');
  }
});

test('open registration enables signup and replaces invitation copy, with distinct failure messages', async t => {
  const notice = { textContent: 'invite-only' };
  const nodes = { '[data-auth]': { dataset: { auth: 'signup' } }, '#message': {}, '#credentials': {},
    '#credentials > p a': { previousSibling: notice }, '#email fieldset': { disabled: true }, '#email': {} };
  const page = new EventTarget();
  globalThis.document = { querySelector: key => nodes[key], querySelectorAll: () => [] };
  globalThis.addEventListener = page.addEventListener.bind(page);
  globalThis.location = { search: '' };
  t.after(() => {
    delete globalThis.document;
    delete globalThis.addEventListener;
    delete globalThis.location;
  });
  t.mock.method(api, 'get', async () => ({ authentication: { emailPassword: { status: 'configured', registration: 'open' } } }));
  await import('../live/browser/auth-billing.mjs?open');
  assert.equal(nodes['#email fieldset'].disabled, false);
  assert.match(notice.textContent, /open/);
  assert.equal(typeof nodes['#email'].onsubmit, 'function');
  for (const [error, pattern] of [[{ status: 401 }, /password/], [{ code: 'registration_closed' }, /closed/],
    [{ code: 'registration_unavailable' }, /invitation/], [{ code: 'USER_ALREADY_EXISTS' }, /already/],
    [{ status: 429 }, /Too many/], [{ code: 'network_error' }, /connection/], [{ status: 503 }, /later/]])
    assert.match(authError(error, error.status !== 401), pattern);
});

test('refusals name the cause only when the server gave it', async () => {
  const { client } = mock(() => Response.json({ error: { code: 'action_reauthentication_failed', message: 'action_reauthentication_failed' } }, { status: 403 }));
  const refusal = await client.post('/v1/me/account-action-grants', {}).catch(error => error);
  assert.equal(refusal.detail, '');
  assert.match(actionError(refusal, 'fallback'), /password isn’t right/);
  assert.match(actionError({ status: 429 }, 'fallback'), /Too many/);
  assert.equal(actionError({ status: 503 }, 'fallback'), 'fallback');
  assert.match(promoError({ status: 422, code: 'promo_unavailable' }), /isn’t available/);
  assert.match(promoError({ status: 409, code: 'promo_already_redeemed' }), /already used/);
  assert.match(promoError({ status: 503 }), /Could not confirm/);
  for (const error of [{ status: 500 }, { status: 403, code: 'INVALID_ORIGIN' }, { status: 0, code: 'network_error' }]) {
    assert.doesNotMatch(resetError(error), /code didn’t work/);
    assert.doesNotMatch(authError(error), /email and password/);
  }
  assert.match(resetError({ status: 400, code: 'INVALID_OTP' }), /code didn’t work/);
  const explained = mock(() => Response.json({ error: { code: 'first_plan_blocked', message: 'A sentence.' } }, { status: 422 }));
  assert.equal((await explained.client.post('/v1/plans/first', {}).catch(error => error)).detail, 'A sentence.');
});

test('client routes isolate late mounts, re-fetch Coach, and keep Settings and Welcome before Plus', async t => {
  const location = { pathname: '/app/settings/', origin: 'https://form.invalid' };
  const pushes = [];
  const element = () => ({ dataset: {}, style: { setProperty() {}, removeProperty() {} },
    ownerDocument: { documentElement: { style: {} } }, classList: { add() {}, remove() {} },
    replaceChildren(...nodes) { this.children = nodes; }, setAttribute() {}, focus() {} });
  const app = element(), tabs = element(), root = element();
  app.dataset.modules = '';
  const { page, activate, requests } = membershipPage(t, location, {
    '#app': app, '#exit': {}, '#studio': {}, '#tabs': tabs, '#workspace': root,
    '#subscription': { content: { cloneNode: () => 'gate' } },
  });
  document.createElement = element;
  globalThis.history = { pushState(_, __, path) { pushes.push(path); location.pathname = path; } };
  t.after(() => { delete globalThis.history; });
  const original = api.get;
  let coachReads = 0;
  t.mock.method(api, 'get', async (path, options) => {
    if (path.endsWith('version=2')) return layout();
    if (path === '/v1/plans') return { items: [++coachReads] };
    if (path === '/v1/exercises') return { items: ['exercise'] };
    if (path === '/v1/workout-sessions/active') return { session: {} };
    return original(path, options);
  });
  const shell = await import('../live/browser/app-shell.mjs?shell-routes');
  let context, disposed = 0;
  const delayed = Promise.withResolvers();
  for (const name of ['settings', 'welcome', 'coach', 'screen', 'studio']) {
    shell.registerAppView(name, (_, ctx) => {
      context = ctx;
      if (name === 'screen') return delayed.promise;
      return { destroy() { disposed++; } };
    });
  }
  const settle = () => new Promise(resolve => setImmediate(resolve));
  await settle();
  assert.equal(context.hasFormPlus, false);
  for (const key of ['plans', 'exercises', 'workoutInProgress']) assert.equal(context[key], undefined);
  assert.equal(root.dataset.quietFocus, '');
  root.onblur();
  assert.ok(!('quietFocus' in root.dataset));
  assert.equal(context.customizationSync, undefined);
  assert.ok(tabs.hidden);
  const settings = context;
  await context.navigate('welcome');
  assert.ok(settings.signal.aborted);
  assert.equal(disposed, 1);
  assert.equal(context.hasFormPlus, false);
  await context.createFirstPlan({});
  assert.equal(root.children[0], 'gate');
  assert.ok(!requests.includes('/v1/plans/first'));
  activate();
  page.dispatchEvent(new Event('popstate'));
  await settle();
  assert.equal(context.hasFormPlus, true);
  const click = new Event('click', { cancelable: true });
  Object.defineProperties(click, {
    button: { value: 0 },
    target: { value: { closest: () => ({ origin: location.origin, pathname: '/app/coach/', hasAttribute: () => false }) } },
  });
  document.dispatchEvent(click);
  assert.ok(click.defaultPrevented);
  await settle();
  assert.deepEqual(context.plans, [1]);
  assert.ok(context.workoutInProgress);
  assert.deepEqual(context.exercises, ['exercise']);
  const pending = context.navigate('screen:s_week');
  await settle();
  assert.equal(context.screenId, 's_week');
  assert.equal(tabs.children[1].href, '/app/s_week/');
  const screen = context;
  await context.navigate('studio');
  assert.ok(screen.signal.aborted);
  context.applyCustomization(layout());
  assert.ok(tabs.hidden);
  const count = disposed;
  delayed.resolve(() => { disposed++; });
  await pending;
  assert.equal(disposed, count + 1);
  assert.ok(!context.signal.aborted);
  location.pathname = '/app/coach/';
  page.dispatchEvent(new Event('popstate'));
  await settle();
  assert.deepEqual(context.plans, [2]);
  assert.equal(tabs.hidden, false);
  assert.deepEqual(pushes, ['/app/welcome/', '/app/coach/', '/app/s_week/', '/studio/']);
});
test('signup explains invitation and closed registration, keeping unavailable providers inactive', async t => {
  const notice = {};
  const nodes = { '[data-auth]': { dataset: { auth: 'signup' } }, '#message': {}, '#credentials': {},
    '#credentials > p a': { previousSibling: notice }, '#email fieldset': {}, '#email': {} };
  const provider = { dataset: { provider: 'google' }, setAttribute() { assert.fail('Disconnected provider enabled'); } };
  globalThis.document = { querySelector: key => nodes[key], querySelectorAll: key => key === '[data-provider]' ? [provider] : [] };
  globalThis.addEventListener = () => {};
  globalThis.location = { search: '' };
  t.after(() => {
    delete globalThis.document;
    delete globalThis.addEventListener;
    delete globalThis.location;
  });
  let registration;
  t.mock.method(api, 'get', async () => ({ authentication: {
    emailPassword: { status: 'configured', registration }, google: { status: 'unconfigured' },
  } }));
  for (registration of ['allowlist', 'closed']) {
    await import('../live/browser/auth-billing.mjs?mode=' + registration);
    assert.equal(nodes['#email fieldset'].disabled, registration === 'closed');
    assert.match(notice.textContent + nodes['#message'].textContent, registration === 'closed' ? /closed/ : /invitation/);
    assert.equal(provider.onclick, undefined);
  }
});

test('public pricing shows examples, reserves empty slots and directs members to in-app settings', async () => {
  const { authPage, billingPage } = await import('../live/src/auth-billing-pages.mjs');
  const pricing = billingPage();
  for (const name of ['price-pays-for', 'about', 'cost-comparison'])
    assert.ok(pricing.includes(`<section data-slot="${name}" hidden></section>`));
  assert.equal(pricing.match(/aria-controls="example-/g).length, 3);
  for (const page of [authPage(true), authPage(), pricing, billingPage(true)])
    assert.match(page, /assets\/styles\/pricing.css/);
  assert.match(billingPage(true), /app\/settings\/">Open settings/);
  assert.doesNotMatch(authPage(true), /invite-only|Not connected on this server/);
});
