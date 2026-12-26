import test from 'node:test';
import assert from 'node:assert/strict';
import { api, createTransport } from '../live/browser/transport.mjs';
import { createSession, session } from '../live/browser/session.mjs';
import { social, nextPath, redeem, offerFor, checkout } from '../live/browser/auth-billing.mjs';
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
