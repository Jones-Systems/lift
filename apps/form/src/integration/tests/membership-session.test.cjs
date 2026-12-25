const { afterEach, test } = require('node:test');
const { createHash, randomUUID } = require('node:crypto');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const { transpileCached } = require('./fixtures/transpile-cache.cjs');
const { newerReply } = require('./fixtures/newer-server.cjs');
const root = path.resolve(__dirname, '../..');
const modules = new Map();
const device = new Map();
const deviceOptions = { keychainAccessible: 'device-only' };
const secureStore = {
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: deviceOptions.keychainAccessible,
  async isAvailableAsync() { return true; },
  async getItemAsync(key, options) { assert.deepEqual(options, deviceOptions); return device.get(key) ?? null; },
  async setItemAsync(key, value, options) { assert.deepEqual(options, deviceOptions); device.set(key, value); },
  async deleteItemAsync(key, options) { assert.deepEqual(options, deviceOptions); device.delete(key); },
};
afterEach(() => device.clear());
function load(name) {
  const file = path.resolve(root, name);
  assert.ok(file.startsWith(root + path.sep));
  if (modules.has(file)) return modules.get(file).exports;
  if (file === path.join(root, 'api/client.ts')) {
    return { ApiError: load('api/transport.ts').ApiError, formApi: {}, commandKey: randomUUID };
  }
  const module = { exports: {} }; modules.set(file, module);
  const code = transpileCached(ts, file, fs.readFileSync(file, 'utf8'), {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
  });
  new Function('require', 'module', 'exports', code)(name => {
    if (name === 'expo-secure-store') return secureStore;
    if (name === 'expo-crypto') return { CryptoDigestAlgorithm: { SHA256: 'sha256' },
      async digestStringAsync(algorithm, input) { return createHash(algorithm).update(input).digest('hex'); } };
    assert.ok(name.startsWith('.'), `Unexpected runtime dependency: ${name}`);
    return load(path.relative(root, path.resolve(path.dirname(file), name + '.ts')));
  }, module, module.exports);
  return module.exports;
}
const { createMembershipSession } = load('integration/membershipSession.ts');
const { FormResources } = load('api/resources.ts');
const { ApiError } = load('api/transport.ts');
const account = { accountId: 'synthetic-account', appAccountToken: '11111111-1111-4111-8111-111111111111' };
const proof = { environment: 'Sandbox', transactionId: '12345', originalTransactionId: '12344', productId: 'synthetic.product',
  productType: 'auto-renewable', appAccountToken: account.appAccountToken, purchaseDateMs: 1,
  expirationDateMs: null, revocationDateMs: null, localVerification: 'verified', productAllowed: true,
  jwsRepresentation: 'synthetic-proof-not-an-apple-signature', source: 'purchase' };
const product = { id: proof.productId, subscriptionPeriod: 'month', displayPeriod: '1 mois', displayName: 'Synthetic monthly access', description: 'Synthetic test benefits',
  type: 'Auto-Renewable Subscription', displayPrice: '12,30 €', price: '12.30', currencyCode: 'EUR' };
const bundleId = 'invalid.example.synthetic';
const expectedOffer = Object.freeze({ ...product, environment: 'Sandbox', bundleId });
const delivery = { transactionId: proof.transactionId, productId: proof.productId,
  jwsRepresentation: proof.jwsRepresentation, idempotencyKey: `storekit-delivery:${proof.transactionId}` };
const decision = { status: 'delivered', accountId: account.accountId, transactionId: proof.transactionId,
  productId: proof.productId, serverDeliveryId: 'synthetic-delivery' };
const expired = { status: 'rejected', code: 'apple_expired' };
const deferred = () => { let resolve; const promise = new Promise(done => { resolve = done; }); return { promise, resolve }; };
const changed = error => error instanceof ApiError && error.code === 'session_changed';
function fixture(options = {}, response = async () => ({ ...decision })) {
  const calls = [];
  let generation = 1, current = true, keys = 0;
  const api = {
    captureAuthContext() { const captured = generation; return { isCurrent: () => captured === generation }; },
    async request(...args) { calls.push(['http', ...args]); return response(...args); },
  };
  const ctx = { account: { ...account }, sessionGeneration: 'session-one', isCurrentSession: () => current,
    resources: new FormResources(api), appMode: 'basic', close() {} };
  const native = {
    async products(ids) { calls.push(['products', ids]); return { products: [], missingProductIds: ids }; },
    async purchase(id, token, offer) { calls.push(['purchase', id, token, offer]); return { status: 'transaction', transaction: { ...proof } }; },
    async restore() { calls.push(['restore']); return { transactions: [], truncated: false }; },
    async currentEntitlements() { calls.push(['currentEntitlements']); return { transactions: [], truncated: false }; },
    async acknowledgeServerDelivery(id, jws, serverDeliveryId) {
      calls.push(['ack', id, jws, serverDeliveryId]); return { finished: true, transactionId: id, serverDeliveryId };
    },
  };
  const bound = createMembershipSession(ctx, { native, configured: true, allowedProductIds: [proof.productId], promos: true,
    newIdempotencyKey: () => { keys++; return 'synthetic-command-key'; },
    openManageSubscriptions: async () => { calls.push(['manage']); }, ...options });
  return { ...bound, ctx, api, calls, keys: () => keys, replaceAuth: () => { generation++; }, expire: () => { current = false; } };
}

test('capture freezes identity and account-bound reads and promo dispatch use original resources', async () => {
  const f = fixture({}, async route => route === '/v1/entitlements' ? { ...account, active: [], grants: [], purchases: capability } : { charged: false });
  try {
    const session = f.ports.captureSession(); assert.ok(session);
    assert.equal(Object.isFrozen(session), true); assert.equal(Object.isFrozen(session.account), true);
    f.ctx.account.accountId = 'later-account'; f.ctx.sessionGeneration = 'later-generation';
    f.ctx.resources = { boundTo() { throw new Error('new resources used'); } };
    assert.deepEqual(session.account, account); assert.equal(session.generation, 'session-one');
    assert.equal((await session.readEntitlements()).accountId, account.accountId);
    await session.redeem('EXACT-code', 'original-key');
    assert.deepEqual(f.calls, [['http', '/v1/entitlements', 'GET', undefined, undefined],
      ['http', '/v1/promo-redemptions', 'POST', { code: 'EXACT-code' }, 'original-key']]);
  } finally { f.dispose(); }
});

test('same-account replacement invalidates old captures and secure key issuance before dispatch', async () => {
  const f = fixture();
  try {
    const captured = f.ports.captureSession();
    assert.equal(f.ports.newIdempotencyKey(), 'synthetic-command-key');
    f.replaceAuth();
    assert.equal(captured.isCurrent(), false); assert.equal(f.ports.captureSession(), null);
    assert.throws(() => f.ports.newIdempotencyKey(), changed); assert.equal(f.keys(), 1);
    await assert.rejects(captured.readEntitlements(), changed);
    assert.throws(() => captured.redeem('code', 'key'), changed);
    assert.deepEqual(await captured.deliver(delivery, proof), { status: 'rejected', code: 'session_changed' });
    await assert.rejects(f.ports.native.purchase(proof.productId, account.appAccountToken, expectedOffer), changed);
    assert.deepEqual(f.calls, []);
  } finally { f.dispose(); }
});

test('purchase requires a captured Sandbox subscription and forwards the exact offer and original account token', async () => {
  const f = fixture();
  try {
    f.ctx.account.appAccountToken = '22222222-2222-4222-8222-222222222222';
    await assert.rejects(f.ports.native.purchase('other.product', account.appAccountToken, expectedOffer), { code: 'product_not_allowed' });
    await assert.rejects(f.ports.native.purchase(proof.productId, f.ctx.account.appAccountToken, expectedOffer), { code: 'account_token_mismatch' });
    const buy = offer => f.ports.native.purchase(proof.productId, account.appAccountToken, offer);
    for (const patch of [null, { environment: undefined }, { environment: 'Production' }, { id: 'other.product' },
      { bundleId: undefined }, { bundleId: '' }, { bundleId: 'invalid bundle' }, { bundleId: 123 },
      { type: 'Consumable' }, { displayPrice: '' }, { price: 12.3 }, { price: '12e1' }, { currencyCode: 'eur' },
      { subscriptionPeriod: 'toString' }, { displayPeriod: ' ' }]) {
      assert.deepEqual(await buy(patch && { ...expectedOffer, ...patch }), { status: 'unavailable', productId: proof.productId });
    }
    assert.deepEqual(await f.ports.native.purchase(proof.productId, account.appAccountToken),
      { status: 'unavailable', productId: proof.productId });
    const captured = { ...expectedOffer };
    const result = await buy(captured);
    captured.price = '99';
    assert.equal(result.status, 'transaction');
    assert.deepEqual(f.calls, [['purchase', proof.productId, account.appAccountToken, expectedOffer]]);
  } finally { f.dispose(); }
});

test('delivery sends exact proof/key then acknowledges only a matching server decision', async () => {
  const f = fixture();
  try {
    assert.deepEqual(await f.ports.captureSession().deliver(delivery, proof), {
      status: 'finished', transactionId: proof.transactionId, serverDeliveryId: decision.serverDeliveryId,
    });
    assert.deepEqual(f.calls, [['http', '/v1/purchases/apple/verify', 'POST', delivery, delivery.idempotencyKey],
      ['ack', proof.transactionId, proof.jwsRepresentation, decision.serverDeliveryId]]);
  } finally { f.dispose(); }
});

test('only a matching expired proof receipt permits native finish and expiry remains the decision', async () => {
  const f = fixture({}, async path => path.endsWith('/verify') ? expired : decision);
  try {
    const input = { ...proof }, request = { ...delivery };
    const operation = f.ports.captureSession().deliver(request, input);
    input.jwsRepresentation = request.jwsRepresentation = 'replaced';
    assert.deepEqual(await operation, expired);
    assert.deepEqual(f.calls, [
      ['http', '/v1/purchases/apple/verify', 'POST', delivery, delivery.idempotencyKey],
      ['http', '/v1/purchases/apple/acknowledge', 'POST', delivery, delivery.idempotencyKey],
      ['ack', proof.transactionId, proof.jwsRepresentation, decision.serverDeliveryId],
    ]);
  } finally { f.dispose(); }
});

test('an exact undelivered expiry is terminal without a call to native finish', async () => {
  const f = fixture({}, async path => path.endsWith('/verify') ? expired :
    { status: 'rejected', code: 'apple_expired_undelivered' });
  try {
    assert.deepEqual(await f.ports.captureSession().deliver(delivery, proof), expired);
    assert.deepEqual(f.calls.map(call => call[1]), ['/v1/purchases/apple/verify', '/v1/purchases/apple/acknowledge']);
  } finally { f.dispose(); }
});

test('fields added by a newer server change neither a delivery, a refusal nor an undelivered expiry', async () => {
  const undelivered = { status: 'rejected', code: 'apple_expired_undelivered' };
  for (const [verify, acknowledge, result] of [
    [decision, null, { status: 'finished', transactionId: proof.transactionId, serverDeliveryId: decision.serverDeliveryId }],
    [{ status: 'rejected', code: 'apple_revoked' }, null, { status: 'rejected', code: 'apple_revoked' }],
    [{ status: 'rejected', code: 'apple_revoked', accountId: account.accountId, transactionId: proof.transactionId }, null,
      { status: 'rejected', code: 'apple_revoked' }],
    [expired, decision, expired], [expired, undelivered, expired]]) {
    const f = fixture({}, async path => newerReply(path.endsWith('/verify') ? verify : acknowledge));
    try {
      assert.deepEqual(await f.ports.captureSession().deliver(delivery, proof), result);
      assert.equal(f.calls.some(call => call[0] === 'ack'), verify === decision || acknowledge === decision);
    } finally { f.dispose(); }
  }
});

test('a delivery that also refuses, or a refusal about another account or purchase, leaves the transaction open', async () => {
  const revoked = { status: 'rejected', code: 'apple_revoked' };
  for (const verify of [{ ...decision, code: 'apple_revoked' }, { ...decision, idempotencyKey: 'another-command' },
    { ...decision, appAccountToken: 'other' }, { ...decision, grants: [] }, { ...decision, userId: 'other' },
    { ...revoked, accountId: 'other', transactionId: '999' }, { ...revoked, transactionId: '999' }, { ...revoked, productId: 'other' },
    { ...revoked, serverDeliveryId: decision.serverDeliveryId }, { ...expired, accountId: 'other' }]) {
    const f = fixture({}, async () => verify);
    try {
      assert.deepEqual(await f.ports.captureSession().deliver(delivery, proof), { status: 'unknown', code: 'server_ack_mismatch' }, JSON.stringify(verify));
      assert.deepEqual(f.calls.map(call => call[1]), ['/v1/purchases/apple/verify']);
    } finally { f.dispose(); }
  }
  for (const acknowledge of [{ status: 'rejected', code: 'apple_expired_undelivered', transactionId: '999' }, { ...decision, code: 'apple_expired_undelivered' }]) {
    const f = fixture({}, async path => path.endsWith('/verify') ? expired : acknowledge);
    try {
      assert.equal((await f.ports.captureSession().deliver(delivery, proof)).status, 'unknown');
      assert.equal(f.calls.some(call => call[0] === 'ack'), false);
    } finally { f.dispose(); }
  }
});

test('malformed, unrelated and uncertain responses cannot authorize expired proof completion', async () => {
  for (const reply of [null, expired, { ...decision, accountId: 'other' }, { ...decision, transactionId: '123' },
    { ...decision, productId: 'unrelated' }, { ...decision, serverDeliveryId: ' ' }, { ...decision, active: true }]) {
    const f = fixture({}, async path => path.endsWith('/verify') ? expired : reply);
    try {
      assert.equal((await f.ports.captureSession().deliver(delivery, proof)).status, 'unknown');
      assert.deepEqual(f.calls.map(call => call[1]), ['/v1/purchases/apple/verify', '/v1/purchases/apple/acknowledge']);
    } finally { f.dispose(); }
  }
  for (const reply of [{ ...expired, code: 'apple_revoked' }, { ...expired, status: 'unknown' }, { ...expired, serverDeliveryId: 'synthetic-delivery' }]) {
    const f = fixture({}, async () => reply);
    try {
      await f.ports.captureSession().deliver(delivery, proof);
      assert.deepEqual(f.calls.map(call => call[1]), ['/v1/purchases/apple/verify']);
    } finally { f.dispose(); }
  }
});

test('replacing authentication during expiry verification or acknowledgement fences remaining effects', async () => {
  for (const stage of ['verify', 'acknowledge']) {
    const pending = deferred(), entered = deferred();
    const f = fixture({}, async path => {
      if (!path.endsWith('/' + stage)) return expired;
      entered.resolve();
      return pending.promise;
    });
    try {
      const result = f.ports.captureSession().deliver(delivery, proof);
      await entered.promise;
      f.replaceAuth();
      pending.resolve(stage === 'verify' ? expired : decision);
      assert.notEqual((await result).status, 'finished');
      assert.deepEqual(f.calls.map(call => call[0]), stage === 'verify' ? ['http'] : ['http', 'http']);
    } finally { f.dispose(); }
  }
});

test('mismatched request, key or proof account cannot dispatch delivery', async () => {
  const f = fixture();
  try {
    const session = f.ports.captureSession();
    for (const patch of [{ productId: 'other' }, { transactionId: '12' }, { jwsRepresentation: 'different' }, { idempotencyKey: 'different' }])
      assert.deepEqual(await session.deliver({ ...delivery, ...patch }, proof), { status: 'rejected', code: 'invalid_delivery_request' });
    assert.deepEqual(await session.deliver(delivery, { ...proof, appAccountToken: '22222222-2222-4222-8222-222222222222' }),
      { status: 'rejected', code: 'account_token_mismatch' });
    assert.deepEqual(f.calls, []);
  } finally { f.dispose(); }
});

test('late successful delivery after session replacement never acknowledges native completion', async () => {
  const pending = deferred(), entered = deferred();
  const f = fixture({}, () => { entered.resolve(); return pending.promise; });
  try {
    const result = f.ports.captureSession().deliver(delivery, proof);
    await entered.promise; f.replaceAuth(); pending.resolve({ ...decision });
    assert.deepEqual(await result, { status: 'delivered_unfinished', code: 'account_changed',
      transactionId: proof.transactionId, serverDeliveryId: decision.serverDeliveryId });
    assert.deepEqual(f.calls.map(call => call[0]), ['http']);
  } finally { f.dispose(); }
});

test('malformed or mismatched server decisions never acknowledge', async () => {
  for (const value of [null, {}, { status: 'rejected' }, { ...decision, accountId: 'other-account' },
    { ...decision, transactionId: '99' }, { ...decision, productId: 'other' }, { ...decision, serverDeliveryId: '' }]) {
    const f = fixture({}, async () => value);
    try {
      assert.deepEqual(await f.ports.captureSession().deliver(delivery, proof), { status: 'unknown', code: 'server_ack_mismatch' });
      assert.deepEqual(f.calls.map(call => call[0]), ['http']);
    } finally { f.dispose(); }
  }
});

test('late native purchase proof remains available for recovery but cannot be delivered by stale session', async () => {
  const pending = deferred();
  const f = fixture({ native: { purchase: () => pending.promise } });
  try {
    const session = f.ports.captureSession();
    const result = f.ports.native.purchase(proof.productId, account.appAccountToken, expectedOffer);
    f.expire(); pending.resolve({ status: 'transaction', transaction: { ...proof } });
    assert.deepEqual(await result, { status: 'transaction', transaction: proof });
    assert.deepEqual(await session.deliver(delivery, proof), { status: 'rejected', code: 'session_changed' });
    assert.deepEqual(f.calls, []);
  } finally { f.dispose(); }
});

test('absent native or explicit configuration is unavailable and default construction invokes no native ports', async () => {
  for (const options of [{ native: undefined }, { configured: false }, { allowedProductIds: [] }]) {
    const f = fixture(options);
    try {
      assert.equal(f.ports.configuration().purchases, 'unavailable');
      assert.deepEqual(await f.ports.native.purchase(proof.productId, account.appAccountToken, expectedOffer), { status: 'unavailable', productId: proof.productId });
      await assert.rejects(f.ports.native.products(), { code: 'purchases_unavailable' });
      assert.deepEqual(f.calls, []);
    } finally { f.dispose(); }
  }
  const f = fixture(), plain = createMembershipSession(f.ctx);
  try {
    assert.deepEqual(plain.ports.configuration(), { purchases: 'unavailable', promos: false });
    assert.throws(() => plain.ports.newIdempotencyKey(), { code: 'command_key_unavailable' });
    await assert.rejects(plain.ports.openManageSubscriptions(), { code: 'subscription_management_unavailable' });
    assert.deepEqual(f.calls, []);
  } finally { plain.dispose(); f.dispose(); }
});

test('explicit native enumeration and system management use only supplied ports; disposal revokes all dispatch', async () => {
  const f = fixture();
  const session = f.ports.captureSession();
  await f.ports.native.products(); await f.ports.native.restore(); await f.ports.native.currentEntitlements();
  await f.ports.openManageSubscriptions();
  assert.deepEqual(f.calls, [['products', [proof.productId]], ['restore'], ['currentEntitlements'], ['manage']]);
  f.dispose(); f.dispose();
  assert.equal(session.isCurrent(), false); assert.equal(f.ports.captureSession(), null);
  assert.deepEqual(f.ports.configuration(), { purchases: 'unavailable', promos: false });
  assert.throws(() => f.ports.newIdempotencyKey(), changed); assert.equal(f.keys(), 0);
  await assert.rejects(f.ports.native.restore(), changed);
  await assert.rejects(f.ports.native.currentEntitlements(), changed);
  await assert.rejects(f.ports.openManageSubscriptions(), changed);
  assert.deepEqual(await session.deliver(delivery, proof), { status: 'rejected', code: 'session_changed' });
  assert.equal(f.calls.length, 4);
});


test('session replacement between coordinator account capture and HTTP dispatch rejects without a request', async () => {
  const f = fixture();
  try {
    const result = f.ports.captureSession().deliver(delivery, proof);
    f.replaceAuth();
    assert.deepEqual(await result, { status: 'rejected', code: 'session_changed' });
    assert.deepEqual(f.calls, []);
  } finally { f.dispose(); }
});

test('late entitlement reads are suppressed by the original resource binding', async () => {
  const pending = deferred();
  const f = fixture({}, () => pending.promise);
  try {
    const result = f.ports.captureSession().readEntitlements();
    f.expire(); pending.resolve({ ...account, active: ['synthetic-membership'], grants: [] });
    await assert.rejects(result, changed);
    assert.equal(f.calls.length, 1);
  } finally { f.dispose(); }
});

const { createNativeMembership, membershipConfiguration, billingPeriods } = load('membership/nativeMembership.ts');
const configuration = {
  environment: 'Sandbox', plans: [{ productId: proof.productId, period: 'month' }],
  privacyURL: 'https://example.invalid/privacy', termsURL: 'https://example.invalid/terms',
};
const capability = { status: 'configured_unverified', environment: 'Sandbox', chargesEnabled: false,
  verification: 'apple_jws_offline', onlineCertificateRevocation: false };
const eligible = { accountId: account.accountId, environment: 'Sandbox', bundleId, allowed: true, productIds: [product.id] };
const appleGrant = { id: 'synthetic-grant', source: 'apple', sourceId: proof.transactionId, entitlement: 'form_plus',
  active: true, environment: 'Sandbox', grantedAt: '2026-01-01T00:00:00Z', expiresAt: null };
const stripeGrant = { id: 'b'.repeat(64), source: 'stripe', entitlement: 'form_plus', active: true, environment: 'test',
  grantedAt: '2026-01-01T00:00:00.000Z', expiresAt: '2027-01-01T00:00:00.000Z' };
const promoGrant = { ...stripeGrant, id: 'synthetic-promo', source: 'promo', environment: 'zero_charge' };

function storeFixture(t, { owner = account, endpoint = 'https://membership.example.invalid', bundle = bundleId } = {}) {
  const calls = [], snapshots = [], dispatchKeys = [];
  const state = { purchases: { ...capability }, active: [], grants: [], products: [product], unfinished: [], current: [],
    restored: [], result: { status: 'transaction', transaction: proof }, decision, truncated: false,
    reserve: body => ({ ...body, accountId: owner.accountId, status: 'reserved' }),
    dispatch: body => ({ ...body, accountId: owner.accountId, status: 'dispatched' }),
    cancel: body => ({ ...body, accountId: owner.accountId, status: 'cancelled' }),
    recover: body => ({ ...body, accountId: owner.accountId, status: 'cancelled' }),
    restore: { status: 'reconciled' }, acknowledgement: decision };
  const f = fixture({}, async (path, method, body, key) => {
    if (path === '/v1/purchases/apple/eligibility') return state.eligibility ?? { ...eligible, accountId: owner.accountId, bundleId: bundle };
    if (path === '/v1/purchases/apple/reserve') { calls.push(['reserve', method, body]); return state.reserve(body); }
    if (path === '/v1/purchases/apple/dispatch') {
      dispatchKeys.push(key); calls.push(['dispatch', method, body]); return state.dispatch(body);
    }
    if (path === '/v1/purchases/apple/cancel') { calls.push(['cancel', method, body]); return state.cancel(body); }
    if (path === '/v1/purchases/apple/recover') { calls.push(['recover', method, body, key]); return state.recover(body); }
    if (path === '/v1/purchases/apple/restore') { calls.push(['restore', method, body]); return state.restore; }
    if (path === '/v1/purchases/apple/acknowledge') { calls.push(['acknowledge', method, body, key]); return state.acknowledgement; }
    if (path === '/v1/entitlements') {
      calls.push(['read']);
      return { ...owner, active: [...state.active], grants: [...state.grants], purchases: { ...state.purchases } };
    }
    calls.push(['verify', path, method, body, key]);
    return state.decision;
  });
  f.api.baseURL = endpoint;
  f.ctx.account = { ...owner };
  const native = {
    async availability() { calls.push(['availability']); return { available: true, reason: 'available', environment: 'Sandbox', bundleId: bundle }; },
    async configure(ids) { calls.push(['configure', ids]); return { configured: true }; },
    addListener(name, listener) {
      calls.push(['listen', name]); state.emit = listener;
      return { remove() { calls.push(['remove']); } };
    },
    async startObserving() { calls.push(['start']); return { observing: true }; },
    async stopObserving() { calls.push(['stop']); return { observing: false }; },
    async products(ids) { calls.push(['products', ids]); return { products: state.products, missingProductIds: [] }; },
    async purchase(id, token, offer) { calls.push(['buy', id, token, offer]); return state.result; },
    async unfinishedTransactions() { calls.push(['unfinished']); return { transactions: state.unfinished, truncated: state.truncated }; },
    async currentEntitlements() { calls.push(['current']); return { transactions: state.current, truncated: false }; },
    async restore() { calls.push(['sync']); return { transactions: state.restored, truncated: false }; },
    async acknowledgeServerDelivery(id, jws, serverDeliveryId) {
      calls.push(['finish', id, jws, serverDeliveryId]);
      return { finished: true, transactionId: id, serverDeliveryId };
    },
  };
  const make = () => {
    const binding = createNativeMembership(f.ctx, { configuration, native,
      openManageSubscriptions: async () => { calls.push(['manage']); },
      onEntitlements: value => snapshots.push(value),
    });
    t.after(() => binding.controller.dispose());
    return binding.controller;
  };
  t.after(f.dispose);
  return { ...f, state, native, calls, snapshots, dispatchKeys, make, controller: make(), events: name => calls.filter(call => call[0] === name) };
}

test('only explicit Sandbox plans with unique products, known billing periods and secure legal links are admitted', () => {
  assert.deepEqual(membershipConfiguration(JSON.stringify(configuration)), configuration);
  for (const bad of [null, '{', {}, { ...configuration, environment: 'Production' }, { ...configuration, plans: [] },
    { ...configuration, plans: [...configuration.plans, ...configuration.plans] },
    { ...configuration, plans: [{ productId: 'id', period: 'toString' }] },
    { ...configuration, plans: [{ productId: 'invalid id', period: 'month' }] },
    { ...configuration, termsURL: 'http://example.invalid' }, { ...configuration, privacyURL: 'javascript:void(0)' }]) {
    assert.equal(membershipConfiguration(bad), null);
  }
});

test('unconfigured or unsafe verifier prevents all StoreKit activity, even when client plans exist', async t => {
  const f = storeFixture(t);
  for (const change of [{ status: 'unconfigured' }, { environment: 'Production' }, { chargesEnabled: true }]) {
    f.state.purchases = { ...capability, ...change };
    await f.controller.load();
    await f.controller.purchase(product.id);
    await f.controller.restore();
    assert.equal(f.controller.getState().status, 'unavailable');
  }
  assert.deepEqual(f.calls, [['read'], ['read'], ['read']]);
});

test('checkout requires a real allowed subscription, storefront price, payment permission and test environment', async t => {
  const f = storeFixture(t);
  f.state.products = [{ ...product, id: 'other' }, { ...product, displayPrice: '' }];
  await f.controller.load();
  assert.equal(f.controller.getState().canPurchase, false);
  assert.deepEqual(f.controller.getState().products, []);
  for (const metadata of [{ subscriptionPeriod: undefined }, { subscriptionPeriod: 'week' }, { displayPeriod: '' },
    { environment: 'Production' }, { bundleId: 'invalid.other' }]) {
    f.state.products = [{ ...product, ...metadata }];
    await f.controller.checkAgain();
    assert.deepEqual(f.controller.getState().products, []);
    assert.equal(f.controller.getState().canPurchase, false);
  }
  f.state.products = [{ ...product, type: 'Consumable' }];
  await f.controller.checkAgain();
  assert.deepEqual(f.controller.getState().products, []);
  f.state.products = [product];
  f.native.availability = async () => ({ available: true, reason: 'available', environment: 'Production' });
  await f.controller.load();
  assert.equal(f.controller.getState().reason, 'sandbox_unconfirmed');
  await f.controller.purchase(product.id);
  f.native.availability = async () => ({ available: false, reason: 'payments_disabled', environment: 'Sandbox' });
  await f.controller.load();
  assert.equal(f.controller.getState().reason, 'payments_disabled');
  await f.controller.purchase(product.id);
  assert.deepEqual(f.events('buy'), []);
  assert.equal(f.controller.getState().canRestore, true);
  await f.controller.restore();
  assert.equal(f.events('sync').length, 1);
  assert.equal(f.controller.getState().status, 'restore-none');
});

test('the current verified app bundle must match eligibility exactly before reserving', async t => {
  const f = storeFixture(t);
  const availability = f.native.availability;
  for (const [nativeId, serverId] of [[undefined, bundleId], [bundleId, undefined], [bundleId, bundleId.toUpperCase()],
    ['bad bundle', 'bad bundle'], [bundleId, 'invalid.example.other']]) {
    f.native.availability = availability;
    f.state.eligibility = eligible;
    await f.controller.load();
    assert.equal(f.controller.getState().canPurchase, true);
    f.native.availability = async () => ({ ...await availability(), bundleId: nativeId });
    f.state.eligibility = { ...eligible, bundleId: serverId };
    await f.controller.purchase(product.id);
    assert.equal(f.controller.getState().canPurchase, false);
    assert.equal(f.controller.getState().canRestore, true);
  }
  assert.deepEqual(f.events('reserve'), []);
  assert.deepEqual(f.events('buy'), []);
});

test('listen before recovery, coalesce duplicate receipts, read access back and never auto-sync', async t => {
  const f = storeFixture(t);
  f.state.unfinished = [{ ...proof, source: 'unfinished' }];
  f.state.current = [{ ...proof, source: 'entitlements' }];
  f.native.startObserving = async () => { f.state.emit({ ...proof, source: 'update' }); return { observing: true }; };
  await f.controller.load();
  assert.deepEqual(f.calls.map(call => call[0]), ['read', 'availability', 'configure', 'listen', 'unfinished',
    'current', 'verify', 'finish', 'read', 'products']);
  assert.deepEqual(f.events('configure'), [['configure', [product.id]]]);
  assert.deepEqual(f.events('verify'), [['verify', '/v1/purchases/apple/verify', 'POST', delivery, delivery.idempotencyKey]]);
  assert.deepEqual(f.events('finish'), [['finish', proof.transactionId, proof.jwsRepresentation, decision.serverDeliveryId]]);
  assert.deepEqual(f.snapshots.at(-1).active, []);
  assert.equal(f.controller.getState().products[0].displayPrice, product.displayPrice);
  await f.controller.load();
  assert.equal(f.events('verify').length, 1);
  assert.equal(f.events('listen').length, 1);
  assert.equal(f.events('sync').length, 0);
});

test('cancellation returns to the offer, pending approval delivered during purchase is drained without a second buy', async t => {
  const f = storeFixture(t);
  await f.controller.load();
  f.state.result = { status: 'cancelled', productId: product.id };
  await f.controller.purchase(product.id);
  assert.equal(f.controller.getState().reason, 'cancelled');
  const [, method, first] = f.events('reserve')[0];
  assert.equal(method, 'POST');
  assert.deepEqual(first, { productId: product.id, requestId: first.requestId });
  assert.match(first.requestId, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.deepEqual(f.events('dispatch'), [['dispatch', 'POST', first]]);
  assert.deepEqual(f.calls.slice(-4).map(call => call[0]), ['reserve', 'dispatch', 'buy', 'cancel']);
  assert.deepEqual(f.events('cancel'), [['cancel', 'POST', first]]);
  assert.equal(f.events('verify').length, 0);
  const result = deferred();
  f.state.result = result.promise;
  const operation = f.controller.purchase(product.id);
  await f.controller.purchase(product.id);
  await new Promise(setImmediate);
  f.state.emit({ ...proof, source: 'update', purchaseDateMs: Date.now() });
  f.state.active = ['form_plus'];
  f.state.grants = [appleGrant];
  result.resolve({ status: 'pending', productId: product.id });
  await operation;
  await new Promise(setImmediate);
  assert.equal(f.controller.getState().status, 'active');
  assert.equal(f.controller.getRecovery().purchase, null);
  assert.equal(f.events('reserve').length, 2);
  assert.notEqual(f.events('reserve')[1][2].requestId, first.requestId);
  assert.equal(f.events('cancel').length, 1);
  assert.deepEqual(f.events('buy'), Array(2).fill(['buy', product.id, account.appAccountToken, expectedOffer]));
  assert.equal(f.events('finish').length, 1);
  assert.equal(f.events('sync').length, 0);
  assert.deepEqual(f.snapshots.at(-1).active, ['form_plus']);
  f.state.active = [];
  f.state.grants = [];
  f.state.decision = { status: 'rejected', code: 'apple_revoked' };
  f.state.emit({ ...proof, source: 'update', jwsRepresentation: 'different.signed.proof' });
  await new Promise(setImmediate);
  assert.equal(f.events('verify').length, 2);
  assert.equal(f.events('finish').length, 1);
  assert.deepEqual(f.snapshots.at(-1).active, []);
  assert.equal(f.controller.getState().reason, 'apple_revoked');
});

test('fields added around a reply by a newer server stop neither a purchase, its cancellation nor a restore', async t => {
  const f = storeFixture(t), around = reply => ({ ...reply, addedLater: { nested: 1 } });
  f.state.eligibility = around(eligible);
  for (const step of ['reserve', 'dispatch', 'cancel']) { const reply = f.state[step]; f.state[step] = body => around(reply(body)); }
  f.state.restore = around(f.state.restore);
  f.state.result = { status: 'cancelled', productId: product.id };
  await f.controller.load();
  assert.equal(f.controller.getState().canPurchase, true);
  await f.controller.purchase(product.id);
  assert.deepEqual(f.calls.slice(-4).map(call => call[0]), ['reserve', 'dispatch', 'buy', 'cancel']);
  assert.equal(f.controller.getState().reason, 'cancelled');
  assert.equal(f.controller.getState().canPurchase, true);
  const { requestId } = f.events('reserve')[0][2];
  for (const step of ['reserve', 'dispatch', 'cancel']) assert.deepEqual(f.events(step), [[step, 'POST', { productId: product.id, requestId }]]);
  await f.controller.restore();
  assert.equal(f.controller.getState().status, 'restore-none');
});

test('an interrupted purchase is released when a newer server adds fields to the recovery reply', async t => {
  await interruptDispatch(t);
  const next = storeFixture(t);
  const recover = next.state.recover;
  next.state.eligibility = newerReply({ ...eligible, allowed: false });
  next.state.recover = body => { next.state.eligibility = newerReply(eligible); return newerReply(recover(body)); };
  await next.controller.checkAgain();
  assert.equal(next.events('recover').length, 1);
  assert.equal(next.controller.getState().canPurchase, true);
  assert.equal(device.size, 0);
});

test('access from a newer server is exactly the access this app knows, and no snapshot can change the next one', async t => {
  const f = storeFixture(t);
  f.state.active = ['form_plus'];
  f.state.grants = [appleGrant, stripeGrant];
  await f.controller.load();
  const known = f.controller.getState().entitlements;
  assert.deepEqual(known, { ...account, active: ['form_plus'], grants: [appleGrant, stripeGrant], purchases: capability });
  const request = f.api.request;
  f.api.request = async (path, ...rest) => {
    const reply = await request(path, ...rest);
    return path === '/v1/entitlements' ? { ...reply, limits: { nested: 1 }, purchases: newerReply(reply.purchases) } : reply;
  };
  await f.controller.checkAgain();
  assert.equal(f.controller.getState().status, 'active');
  assert.deepEqual(f.controller.getState().entitlements, known);
  assert.deepEqual(f.snapshots.at(-1), known);
  for (const snapshot of [f.controller.getState().entitlements, f.snapshots.at(-1)]) {
    snapshot.grants[0].active = false; snapshot.active.length = 0; snapshot.purchases.status = 'unconfigured';
  }
  assert.deepEqual(f.controller.getState().entitlements, known);
});

test('a grant holding anything this app does not know gives no access, and neither does a reply naming a purchase', async t => {
  const f = storeFixture(t);
  f.state.active = ['form_plus'];
  for (const grant of [newerReply(appleGrant), { ...appleGrant, revokedAt: '2026-01-02T00:00:00Z' }, newerReply(stripeGrant)]) {
    f.state.grants = [grant];
    await f.controller.checkAgain();
    assert.equal(f.controller.getState().entitlements, null);
    assert.notEqual(f.controller.getState().status, 'active');
  }
  f.state.grants = [appleGrant];
  const request = f.api.request;
  for (const field of [{ transactionId: '999' }, { productId: 'other' }, { userId: 'other' }]) {
    f.api.request = async (path, ...rest) => ({ ...await request(path, ...rest), ...(path === '/v1/entitlements' && field) });
    await f.controller.checkAgain();
    assert.equal(f.controller.getState().entitlements, null, JSON.stringify(field));
  }
  f.api.request = request;
  await f.controller.checkAgain();
  assert.equal(f.controller.getState().status, 'active');
});

test('reservation identity, status and every field are required before native dispatch', async t => {
  const f = storeFixture(t);
  const reserve = f.state.reserve;
  for (const patch of [{ accountId: 'other' }, { requestId: randomUUID() }, { productId: 'other' },
    { status: 'cancelled' }, { transactionId: '999' }, { allowed: true }, { status: undefined }, null]) {
    f.state.reserve = body => {
      if (patch === null) throw new Error('response lost');
      return { ...reserve(body), ...patch };
    };
    await f.controller.checkAgain();
    await f.controller.purchase(product.id);
    assert.equal(f.controller.getState().status, 'unknown');
    assert.equal(f.controller.getState().canPurchase, false);
    await f.controller.purchase(product.id);
  }
  assert.equal(f.events('reserve').length, 8);
  assert.deepEqual(f.events('dispatch'), []);
  assert.deepEqual(f.events('buy'), []);
  assert.deepEqual(f.events('cancel'), []);
});

test('missing, refused or mismatched dispatch never buys and cancels only the confirmed reservation', async t => {
  const f = storeFixture(t);
  const dispatch = f.state.dispatch;
  for (const patch of [{ accountId: 'other' }, { requestId: randomUUID() }, { productId: 'other' },
    { status: 'reserved' }, { transactionId: '999' }, null, new Error('lost reply'), new ApiError(409, 'apple_attempt_conflict', 'Expired')]) {
    f.state.dispatch = body => {
      if (patch instanceof Error) throw patch;
      return patch === null ? null : { ...dispatch(body), ...patch };
    };
    await f.controller.checkAgain();
    await f.controller.purchase(product.id);
    assert.equal(f.controller.getState().status, 'unknown');
    assert.equal(f.controller.getState().canPurchase, false);
    assert.equal(f.controller.getRecovery().purchase, null);
    await f.controller.purchase(product.id);
    const body = f.events('reserve').at(-1)[2];
    assert.deepEqual(f.calls.slice(-3), [['reserve', 'POST', body], ['dispatch', 'POST', body], ['cancel', 'POST', body]]);
  }
  assert.equal(f.events('dispatch').length, 8);
  assert.deepEqual(f.events('buy'), []);
});

test('a reply at the two-minute cutoff or after clock rollback cannot authorize the next effect', async t => {
  let now = Date.now();
  t.mock.method(Date, 'now', () => now);
  for (const step of ['reserve', 'dispatch']) {
    for (const elapsed of [120_000, -1]) {
      const f = storeFixture(t);
      const reply = f.state[step];
      f.state[step] = body => { now += elapsed; return reply(body); };
      await f.controller.load();
      await f.controller.purchase(product.id);
      assert.equal(f.events('dispatch').length, step === 'dispatch' ? 1 : 0);
      assert.deepEqual(f.events('cancel'), [['cancel', 'POST', f.events('reserve')[0][2]]]);
      assert.deepEqual(f.events('buy'), []);
      assert.equal(f.controller.getState().canPurchase, false);
    }
  }
});

test('a replaced native observer cannot use a dispatch reply for its previous owner', async t => {
  const f = storeFixture(t);
  await f.controller.load();
  const dispatch = f.state.dispatch;
  f.state.dispatch = async body => {
    await f.make().load();
    return dispatch(body);
  };
  await f.controller.purchase(product.id);
  assert.equal(f.events('dispatch').length, 1);
  assert.deepEqual(f.events('cancel'), [['cancel', 'POST', f.events('reserve')[0][2]]]);
  assert.deepEqual(f.events('buy'), []);
});

async function interruptDispatch(t) {
  const f = storeFixture(t);
  const pending = deferred(), started = deferred();
  f.state.dispatch = body => { started.resolve(body); return pending.promise; };
  await f.controller.load();
  const operation = f.controller.purchase(product.id);
  const body = await started.promise;
  const [key] = f.dispatchKeys;
  assert.match(key, /^[0-9a-f-]{36}$/);
  assert.notEqual(key, body.requestId);
  assert.equal(device.size, 1);
  assert.equal(JSON.stringify(f.controller.getRecovery()).includes(key), false);
  f.replaceAuth();
  f.controller.dispose();
  pending.resolve({ ...body, accountId: account.accountId, status: 'dispatched' });
  await operation;
  assert.equal(f.events('buy').length, 0);
  assert.equal(f.events('cancel').length, 0);
  assert.equal(f.events('recover').length, 0);
  assert.equal(device.size, 1);
  return ['recover', 'POST', body, key];
}

test('only explicit recheck by the original account, token, endpoint and bundle can recover an unissued dispatch', async t => {
  const expected = await interruptDispatch(t);
  const blocked = { ...eligible, allowed: false };
  const otherBundle = 'invalid.example.other';
  for (const options of [
    { owner: { ...account, accountId: 'other' } }, { owner: { ...account, appAccountToken: randomUUID() } },
    { endpoint: 'https://other.example.invalid' }, { bundle: otherBundle },
  ]) {
    const foreign = storeFixture(t, options);
    foreign.state.eligibility = { ...blocked, accountId: foreign.ctx.account.accountId, bundleId: options.bundle ?? bundleId };
    await foreign.controller.checkAgain();
    assert.equal(foreign.controller.getState().reason, 'purchase_blocked');
    assert.equal(foreign.events('recover').length, 0);
    assert.equal(foreign.events('cancel').length, 0);
    assert.equal(device.size, 1);
  }
  const next = storeFixture(t);
  next.state.eligibility = blocked;
  await next.controller.load();
  await next.controller.restore();
  await next.controller.load();
  await next.controller.purchase(product.id);
  assert.equal(next.controller.getState().canPurchase, false);
  assert.equal(next.events('recover').length, 0);
  next.state.recover = body => { next.state.eligibility = eligible; return next.state.cancel(body); };
  await next.controller.checkAgain();
  assert.deepEqual(next.events('recover'), [expected]);
  assert.equal(next.controller.getState().canPurchase, true);
  assert.equal(device.size, 0);
  next.state.eligibility = blocked;
  await next.controller.checkAgain();
  assert.equal(next.controller.getState().canPurchase, false);
  assert.deepEqual(next.events('recover'), [expected]);
  for (const event of ['buy', 'reserve', 'dispatch', 'cancel']) assert.deepEqual(next.events(event), []);
});

test('a lost dispatch or stale recovery response preserves only the exact unused attempt for another explicit check', async t => {
  const first = storeFixture(t);
  first.state.dispatch = () => { first.expire(); throw new Error('dispatch reply lost'); };
  await first.controller.load();
  await first.controller.purchase(product.id);
  const expected = ['recover', 'POST', first.events('dispatch')[0][2], first.dispatchKeys[0]];
  assert.deepEqual(first.events('cancel'), []);
  assert.deepEqual(first.events('buy'), []);
  const next = storeFixture(t);
  next.state.eligibility = { ...eligible, allowed: false };
  const recover = next.state.recover;
  const replies = [{ accountId: 'other' }, { productId: 'foreign' }, { requestId: randomUUID() },
    { status: 'reserved' }, { transactionId: '999' }, null];
  for (const patch of replies) {
    next.state.recover = body => {
      if (!patch) throw new Error('lost recovery');
      return { ...recover(body), ...patch };
    };
    await next.controller.checkAgain();
    assert.equal(next.controller.getState().canPurchase, false);
    assert.equal(next.controller.getState().reason, 'eligibility_unknown');
    assert.equal(device.size, 1);
  }
  next.state.recover = body => { next.replaceAuth(); return recover(body); };
  await next.controller.checkAgain();
  assert.equal(next.controller.getState().entitlements, null);
  assert.equal(device.size, 1);
  next.state.recover = recover;
  const replacement = next.make();
  await replacement.checkAgain();
  assert.equal(device.size, 0);
  assert.equal(replacement.getState().canPurchase, false, 'a cancelled attempt is not a fresh eligibility grant');
  assert.deepEqual(next.events('recover'), Array(replies.length + 2).fill(expected));
  assert.deepEqual(next.events('cancel'), []);
  assert.deepEqual(next.events('buy'), []);
});

test('session loss during marker removal restores proof of non-issue before any native call', async t => {
  const first = storeFixture(t);
  const remove = secureStore.deleteItemAsync;
  t.mock.method(secureStore, 'deleteItemAsync', async (...args) => { await remove(...args); first.replaceAuth(); });
  await first.controller.load();
  await first.controller.purchase(product.id);
  assert.equal(first.events('dispatch').length, 1);
  assert.deepEqual(first.events('cancel'), []);
  assert.deepEqual(first.events('buy'), []);
  assert.equal(device.size, 1);
  const next = storeFixture(t);
  next.state.eligibility = { ...eligible, allowed: false };
  await next.controller.checkAgain();
  assert.deepEqual(next.events('recover'), [['recover', 'POST', first.events('dispatch')[0][2], first.dispatchKeys[0]]]);
  assert.equal(device.size, 0);
});

test('storage readback is required before dispatch and again before StoreKit', async t => {
  for (const method of ['setItemAsync', 'deleteItemAsync']) {
    const f = storeFixture(t);
    const ignored = t.mock.method(secureStore, method, async () => {});
    try {
      await f.controller.load();
      await f.controller.purchase(product.id);
      assert.equal(f.events('dispatch').length, method === 'setItemAsync' ? 0 : 1);
      assert.deepEqual(f.events('buy'), []);
      assert.deepEqual(f.events('cancel'), [['cancel', 'POST', f.events('reserve')[0][2]]]);
      assert.equal(f.controller.getState().canPurchase, false);
    } finally { ignored.mock.restore(); }
  }
});

test('corrupt, foreign or issued markers cannot release a hold even with valid current eligibility metadata', async t => {
  await interruptDispatch(t);
  const [[name, raw]] = device;
  const original = JSON.parse(raw);
  const next = storeFixture(t);
  next.state.eligibility = { ...eligible, allowed: false };
  for (const patch of [{ phase: 'issued' }, { productId: 'other' }, { scope: 'another' }, { extra: 1 },
    { requestId: 'bad' }, { recoveryKey: original.requestId }, { recoveryKey: null }]) {
    const corrupted = JSON.stringify({ ...original, ...patch });
    device.set(name, corrupted);
    await next.controller.checkAgain();
    assert.equal(next.controller.getState().canPurchase, false);
    assert.equal(device.get(name), corrupted);
  }
  assert.deepEqual(next.events('recover'), []);
  assert.deepEqual(next.events('cancel'), []);
});

test('an issued purchase never has a recovery marker, even across sign-out before a lost native result', async t => {
  const first = storeFixture(t);
  const entered = deferred(), pending = deferred();
  first.native.purchase = async () => { entered.resolve(); await pending.promise; throw new Error('lost result'); };
  await first.controller.load();
  const operation = first.controller.purchase(product.id);
  await entered.promise;
  assert.equal(device.size, 0);
  first.replaceAuth();
  first.controller.dispose();
  const next = storeFixture(t);
  next.state.eligibility = { ...eligible, allowed: false };
  await next.controller.checkAgain();
  pending.resolve();
  await operation;
  await next.controller.checkAgain();
  assert.equal(device.size, 0);
  assert.deepEqual(first.events('cancel'), []);
  for (const event of ['cancel', 'recover', 'buy']) assert.deepEqual(next.events(event), []);
  assert.equal(next.controller.getState().canPurchase, false);
});

test('failed cancellation readback cannot reopen checkout or replay the cancellation', async t => {
  const f = storeFixture(t);
  f.state.cancel = body => ({ ...body, accountId: account.accountId, status: 'reserved' });
  f.state.result = { status: 'cancelled', productId: product.id };
  await f.controller.load();
  await f.controller.purchase(product.id);
  assert.equal(f.controller.getState().status, 'unknown');
  assert.equal(f.controller.getState().canPurchase, false);
  f.state.eligibility = { ...eligible, allowed: false };
  await f.controller.checkAgain();
  await f.controller.purchase(product.id);
  assert.equal(f.events('buy').length, 1);
  assert.equal(f.events('cancel').length, 1);
});

test('ambiguous native outcomes never cancel or dispatch again on load, recheck or restore', async t => {
  for (const outcome of [{ status: 'unknown', productId: product.id }, { status: 'cancelled', productId: 'other' },
    { status: 'cancelled', productId: product.id, transaction: proof }, null]) {
    const f = storeFixture(t);
    if (outcome) f.state.result = outcome;
    else f.native.purchase = async () => { f.calls.push(['buy']); throw new Error('native result lost'); };
    await f.controller.load();
    await f.controller.purchase(product.id);
    await f.controller.load();
    await f.controller.checkAgain();
    await f.controller.restore();
    await f.controller.purchase(product.id);
    assert.equal(f.controller.getRecovery().purchase, 'unknown');
    assert.equal(f.controller.getState().canPurchase, false);
    assert.equal(f.events('reserve').length, 1);
    assert.equal(f.events('dispatch').length, 1);
    assert.equal(f.events('buy').length, 1);
    assert.deepEqual(f.events('cancel'), []);
    assert.deepEqual(f.events('restore'), [['restore', 'POST', {}]]);
  }
});

test('pending approvals survive unrelated grants and reconcile only with matching Apple delivery and access', async t => {
  const f = storeFixture(t);
  let now = Date.now();
  t.mock.method(Date, 'now', () => now);
  const dispatch = f.state.dispatch;
  f.state.dispatch = body => { now += 1_000; return dispatch(body); };
  f.state.result = { status: 'pending', productId: product.id };
  await f.controller.load();
  await f.controller.purchase(product.id);
  assert.equal(f.controller.getState().canRestore, true);
  f.state.active = ['form_plus'];
  for (const grant of [stripeGrant, promoGrant, { ...appleGrant, sourceId: '99' }]) {
    f.state.grants = [grant];
    await f.controller.restore();
    assert.equal(f.controller.getState().status, 'active');
    assert.equal(f.controller.getRecovery().purchase, 'pending');
  }
  f.state.active = [];
  f.state.grants = [];
  await f.controller.checkAgain();
  assert.equal(f.controller.getState().status, 'pending');
  await f.controller.purchase(product.id);
  f.state.restored = [{ ...proof, source: 'entitlements', purchaseDateMs: now - 500 }];
  f.state.active = ['form_plus'];
  f.state.grants = [appleGrant];
  await f.controller.restore();
  assert.equal(f.controller.getRecovery().purchase, 'pending');
  const approval = { ...proof, transactionId: '456', source: 'entitlements', purchaseDateMs: Date.now(),
    jwsRepresentation: 'synthetic-approval' };
  f.state.restored = [approval];
  f.state.decision = { ...decision, transactionId: approval.transactionId };
  f.state.grants = [{ ...appleGrant, sourceId: '99' }];
  await f.controller.restore();
  assert.deepEqual(f.calls.slice(-4).map(call => call[0]), ['verify', 'finish', 'restore', 'read']);
  assert.equal(f.controller.getRecovery().purchase, 'pending');
  f.state.grants = [{ ...appleGrant, sourceId: approval.transactionId }];
  await f.controller.checkAgain();
  assert.equal(f.controller.getRecovery().purchase, null);
  assert.equal(f.controller.getState().status, 'active');
  assert.equal(f.events('buy').length, 1);
  assert.equal(f.events('cancel').length, 0);
});

test('access readback must agree with validated grants before publication or resolving a delivered checkout', async t => {
  const f = storeFixture(t);
  await f.controller.load();
  f.state.active = ['form_plus'];
  await f.controller.purchase(product.id);
  assert.equal(f.controller.getState().entitlements, null);
  assert.deepEqual(f.events('reserve'), []);
  f.state.active = [];
  await f.controller.checkAgain();
  await f.controller.purchase(product.id);
  assert.equal(f.events('finish').length, 1);
  const published = f.snapshots.length;
  const active = ['form_plus'];
  for (const [summary, grants] of [
    [active, []], [active, [{ ...appleGrant, active: false }]], [[], [appleGrant]],
    [['form_plus', 'form_plus'], [appleGrant]], [active, [appleGrant, { ...appleGrant, active: false }]],
    [active, [{ ...appleGrant, sourceId: undefined }]], [active, [{ ...appleGrant, sourceId: 12345 }]],
    [active, [{ ...appleGrant, active: 'true' }]], [active, [{ ...appleGrant, environment: 'Production' }]],
    [active, [{ ...appleGrant, entitlement: 'other' }]], [active, [{ ...appleGrant, id: '' }]],
    [active, [{ ...stripeGrant, source: 'unknown' }]], [active, [{ ...stripeGrant, sourceId: proof.transactionId }]],
    [active, [appleGrant, { ...stripeGrant, id: 'synthetic-web' }]],
    [active, [appleGrant, { ...stripeGrant, expiresAt: stripeGrant.grantedAt }]],
    [active, [{ ...promoGrant, grantedAt: 'not-a-date' }]], [active, [appleGrant, { ...stripeGrant, expiresAt: 123 }]],
  ]) {
    f.state.active = summary;
    f.state.grants = grants;
    await f.controller.checkAgain();
    assert.equal(f.controller.getState().entitlements, null);
    assert.equal(f.controller.getState().canPurchase, false);
    assert.equal(f.controller.getRecovery().purchase, 'unknown');
    assert.equal(f.snapshots.length, published);
  }
  f.state.active = active;
  f.state.grants = [appleGrant, stripeGrant, { ...promoGrant, active: false }];
  await f.controller.checkAgain();
  assert.equal(f.controller.getState().status, 'active');
  assert.equal(f.controller.getRecovery().purchase, null);
  assert.deepEqual(f.snapshots.at(-1).active, active);
  assert.equal(f.events('buy').length, 1);
});

test('server restore uncertainty still reads access and never claims an empty, completed restore', async t => {
  const f = storeFixture(t);
  await f.controller.load();
  for (const response of [{ status: 'incomplete' }, { status: 'unavailable' }, { status: 'reconciled', accountId: 'other' }, { status: 'reconciled', transactionId: '999' }, { reconciled: true }, null]) {
    f.state.restore = response;
    await f.controller.restore();
    assert.deepEqual(f.calls.slice(-2), [['restore', 'POST', {}], ['read']]);
    assert.equal(f.controller.getState().status, 'unknown');
    assert.equal(f.controller.getState().canPurchase, false);
    assert.equal(f.controller.getState().canRestore, true);
  }
  f.state.active = ['form_plus'];
  f.state.grants = [stripeGrant];
  f.native.restore = async () => { throw new Error('native sync failed'); };
  await f.controller.restore();
  assert.deepEqual(f.calls.slice(-2), [['restore', 'POST', {}], ['read']]);
  assert.equal(f.controller.getState().status, 'active');
  assert.equal(f.controller.getState().reason, 'delivery_incomplete');
});

test('expired proof with a lost acknowledgement stays recoverable until explicit restore completes it inactive', async t => {
  const f = storeFixture(t);
  f.state.decision = expired;
  f.state.acknowledgement = null;
  f.state.unfinished = [{ ...proof, source: 'unfinished' }];
  await f.controller.load();
  assert.equal(f.controller.getRecovery().deliveries.length, 1);
  assert.equal(f.controller.getState().canPurchase, false);
  f.state.acknowledgement = decision;
  await f.controller.load();
  assert.equal(f.events('acknowledge').length, 1);
  assert.equal(f.events('finish').length, 0);
  await f.controller.restore();
  assert.deepEqual(f.events('acknowledge'), Array(2).fill(['acknowledge', 'POST', delivery, delivery.idempotencyKey]));
  assert.equal(f.events('finish').length, 1);
  assert.equal(f.controller.getRecovery().deliveries.length, 0);
  assert.equal(f.controller.getState().reason, 'apple_expired');
  assert.deepEqual(f.controller.getState().entitlements.active, []);
});

test('ambiguous delivery stays unfinished across foreground scans until an explicit retry with the same proof and key', async t => {
  const f = storeFixture(t);
  await f.controller.load();
  f.state.decision = { status: 'unknown', code: 'synthetic_timeout' };
  await f.controller.purchase(product.id);
  f.state.emit({ ...proof, source: 'update' });
  f.state.unfinished = [proof];
  await f.controller.load();
  await f.controller.purchase(product.id);
  assert.equal(f.controller.getState().status, 'unknown');
  assert.equal(f.events('verify').length, 1);
  assert.equal(f.events('finish').length, 0);
  f.state.decision = decision;
  await f.controller.checkAgain();
  assert.equal(f.events('verify').length, 2);
  assert.deepEqual(f.events('verify')[0], f.events('verify')[1]);
  assert.equal(f.events('finish').length, 1);
  assert.equal(f.controller.getState().canPurchase, false);
  assert.equal(f.controller.getState().status, 'unknown');
  f.state.active = ['form_plus'];
  f.state.grants = [appleGrant];
  await f.controller.checkAgain();
  assert.equal(f.controller.getState().status, 'active');
  assert.equal(f.controller.getRecovery().purchase, null);
  assert.equal(f.events('buy').length, 1);
  assert.equal(f.events('sync').length, 0);
});

test('explicit restore filters other accounts, missing tokens and unrelated products, incomplete scans cannot enable checkout', async t => {
  const f = storeFixture(t);
  await f.controller.load();
  const foreign = { ...proof, appAccountToken: '22222222-2222-4222-8222-222222222222' };
  f.state.restored = [foreign, { ...proof, appAccountToken: null }, { ...proof, productId: 'other' }];
  f.state.emit(foreign);
  await f.controller.restore();
  assert.equal(f.controller.getState().reason, 'purchase_account_mismatch');
  assert.deepEqual(f.events('verify'), []);
  f.state.restored = [proof];
  f.state.truncated = true;
  await f.controller.restore();
  assert.equal(f.events('sync').length, 2);
  assert.equal(f.events('finish').length, 1);
  assert.equal(f.controller.getState().status, 'unknown');
  assert.equal(f.controller.getState().canPurchase, false);
  f.state.truncated = false;
  await f.controller.checkAgain();
  assert.equal(f.controller.getState().status, 'products');
});

test('disposal during delivery fences finish and callbacks, next sign-in recovers from StoreKit after the old observer stops', async t => {
  const f = storeFixture(t);
  await f.controller.load();
  const stale = f.state.emit, pending = deferred();
  f.state.decision = pending.promise;
  stale(proof);
  await new Promise(setImmediate);
  assert.equal(f.events('verify').length, 1);
  f.replaceAuth();
  f.controller.dispose();
  f.state.decision = decision;
  f.state.unfinished = [proof];
  const replacement = f.make();
  await replacement.load();
  pending.resolve(decision);
  stale({ ...proof, transactionId: '200' });
  await new Promise(setImmediate);
  assert.equal(f.controller.getState().entitlements, null);
  assert.deepEqual(f.calls.map(call => call[0]).filter(name => ['listen', 'stop', 'remove', 'start'].includes(name)),
    ['listen', 'start', 'remove', 'stop', 'listen', 'start']);
  assert.equal(f.events('verify').length, 2);
  assert.equal(f.events('finish').length, 1);
  assert.equal(f.snapshots.length, 3);
});

test('membership controls show the full native price and period, block a pending tap and keep policy and recovery actions', () => {
  const { loader } = require('./fixtures/authenticated-runtime.cjs');
  const jsx = (type, props) => ({ type, props });
  const { MembershipView } = loader({
    react: { useState: value => [value, () => {}] },
    'react/jsx-runtime': { jsx, jsxs: jsx },
    'react-native': { View: 'View', StyleSheet: { create: value => value } },
    '../features/shared/ui': new Proxy({}, { get: (_, key) => key }),
    '../features/shared/tokens': { t: { space: {}, color: {}, stroke: {} } },
    './nativeMembership': { billingPeriods },
  })('membership/MembershipView.tsx');
  const calls = [];
  const state = { products: [product], status: 'products', canPurchase: true, canCheckAgain: true, canRestore: true };
  const membership = { configuration, state, purchase: item => calls.push(item.id), restore: () => calls.push('restore'),
    checkAgain: () => calls.push('check'), manage: () => calls.push('manage'), openPolicy: async key => { calls.push(key); } };
  function controls() {
    const nodes = new Map();
    function visit(node) {
      if (!node?.props) return;
      nodes.set(node.props.testID ?? node.props.captureId, node.props);
      [node.props.children].flat().forEach(visit);
    }
    visit(MembershipView({ onBack() {}, membership }));
    return nodes;
  }
  const offer = controls();
  assert.equal(offer.get('membership-price').children, product.displayPrice + ' / 1 mois');
  offer.get('membership-purchase').onPress();
  offer.get('membership-restore').onPress();
  offer.get('membership-terms').onPress();
  offer.get('membership-privacy').onPress();
  Object.assign(state, { status: 'pending', canPurchase: false, canRestore: false });
  const pending = controls();
  assert.match(pending.get('membership-status').text, /approval/);
  assert.equal(pending.get('membership-purchase').disabled, true);
  pending.get('membership-purchase').onPress();
  pending.get('membership-restore').onPress();
  pending.get('membership-check').onPress();
  Object.assign(state, { status: 'active', entitlements: { active: ['form_plus'] } });
  const active = controls();
  assert.equal(active.has('membership-purchase'), false);
  active.get('membership-manage').onPress();
  assert.deepEqual(calls, [product.id, 'restore', 'termsURL', 'privacyURL', 'check', 'manage']);
});

test('checkout rechecks server access, visible offer and route admission before opening the purchase sheet', async t => {
  const f = storeFixture(t);
  await f.controller.load();
  f.state.products = [{ ...product, price: '13.30', displayPrice: '13,30 €' }];
  await f.controller.purchase(product.id);
  assert.equal(f.controller.getState().reason, 'offer_changed');
  assert.equal(f.controller.getState().products[0].displayPrice, '13,30 €');
  let presented = true;
  const pending = f.controller.purchase(product.id, () => presented);
  presented = false;
  await pending;
  f.state.active = ['form_plus'];
  f.state.grants = [promoGrant];
  await f.controller.purchase(product.id);
  assert.equal(f.controller.getState().status, 'active');
  assert.deepEqual(f.events('buy'), []);
  assert.deepEqual(f.events('verify'), []);
});

test('native refetch drift receives the reviewed terms, prevents replay and leaves unfinished delivery recoverable', async t => {
  const f = storeFixture(t);
  await f.controller.load();
  const eligibility = deferred();
  f.state.eligibility = eligibility.promise;
  f.state.products = [{ ...product }];
  f.state.result = { status: 'unavailable', productId: product.id };
  const operation = f.controller.purchase(f.controller.getState().products[0]);
  await new Promise(setImmediate);
  assert.equal(f.events('products').length, 2);
  assert.deepEqual(f.events('buy'), []);
  Object.assign(f.state.products[0], { price: '15', displayPrice: '15 €' });
  eligibility.resolve(eligible);
  await operation;
  assert.deepEqual(f.events('buy'), [['buy', product.id, account.appAccountToken, expectedOffer]]);
  assert.deepEqual(f.events('cancel'), [['cancel', 'POST', f.events('reserve')[0][2]]]);
  assert.equal(f.controller.getState().status, 'unavailable');
  assert.equal(f.controller.getState().canPurchase, false);
  assert.equal(f.controller.getRecovery().purchase, null);
  assert.deepEqual(f.events('verify'), []);
  assert.deepEqual(f.events('finish'), []);
  f.state.products = [];
  f.state.unfinished = [{ ...proof, source: 'unfinished' }];
  await f.controller.checkAgain();
  assert.equal(f.events('buy').length, 1);
  assert.deepEqual(f.events('verify'), [['verify', '/v1/purchases/apple/verify', 'POST', delivery, delivery.idempotencyKey]]);
  assert.deepEqual(f.events('finish'), [['finish', proof.transactionId, proof.jwsRepresentation, decision.serverDeliveryId]]);
});

test('startup failure removes the listener, retry starts once and a failed read cannot reuse stale active state', async t => {
  const f = storeFixture(t);
  const start = f.native.startObserving;
  f.native.startObserving = async () => { throw new Error('synthetic observer unavailable'); };
  await f.controller.load();
  assert.equal(f.controller.getState().status, 'failed');
  assert.equal(f.controller.getState().canPurchase, false);
  assert.equal(f.events('remove').length, 1);
  f.native.startObserving = start;
  f.state.active = ['form_plus'];
  f.state.grants = [appleGrant];
  await f.controller.checkAgain();
  assert.equal(f.controller.getState().status, 'active');
  f.state.active = ['unrelated'];
  await f.controller.load();
  assert.equal(f.controller.getState().entitlements, null);
  assert.equal(f.controller.getState().canPurchase, false);
  assert.equal(f.events('start').length, 1);
});
