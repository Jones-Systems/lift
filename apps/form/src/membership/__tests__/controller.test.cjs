const { test } = require('node:test');
const assert = require('node:assert/strict');
const { MembershipController } = require('../controller.ts');

const ACCOUNT = { accountId: 'synthetic-account', appAccountToken: '11111111-1111-4111-8111-111111111111' };
const PRODUCT = { id: 'synthetic.membership', displayName: 'Synthetic membership', description: 'Synthetic fixture',
  displayPrice: 'CHF 12.30', price: '12.30', currencyCode: 'CHF', type: 'autoRenewable' };
const PROOF = { transactionId: '100', originalTransactionId: '99', productId: PRODUCT.id, productType: 'autoRenewable',
  appAccountToken: ACCOUNT.appAccountToken, purchaseDateMs: 1, expirationDateMs: null, revocationDateMs: null,
  localVerification: 'verified', productAllowed: true, jwsRepresentation: 'synthetic.jws.receipt', source: 'purchase' };
const webGrant = { id: 'a'.repeat(64), entitlement: 'form_plus', source: 'stripe', environment: 'test',
  grantedAt: '2026-01-01T00:00:00.000Z', expiresAt: '2027-01-01T00:00:00.000Z', active: true };
const entitlement = (active = []) => ({ ...ACCOUNT, grants: active.length ? [{ ...webGrant }] : [], active,
  purchases: { status: 'configured_unverified', environment: 'Sandbox', chargesEnabled: false,
    verification: 'apple_jws_offline', onlineCertificateRevocation: false } });
const deferred = () => {
  let resolve;
  let reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
};

function fixture() {
  let current = true;
  const calls = [];
  const session = { account: { ...ACCOUNT }, generation: 'synthetic-generation', isCurrent: () => current,
    readEntitlements: async () => { calls.push(['read']); return entitlement(); },
    redeem: async (code, key) => { calls.push(['redeem', code, key]); return { charged: false }; },
    deliver: async (request, proof) => {
      calls.push(['deliver', request, proof]);
      return { status: 'finished', transactionId: proof.transactionId, serverDeliveryId: 'synthetic-delivery' };
    } };
  const ports = {
    captureSession: () => session,
    configuration: () => ({ purchases: 'configured', promos: true }),
    native: {
      products: async () => { calls.push(['products']); return { products: [{ ...PRODUCT }], missingProductIds: [] }; },
      purchase: async (product, token) => { calls.push(['purchase', product, token]); return { status: 'transaction', transaction: { ...PROOF } }; },
      restore: async () => { calls.push(['restore']); return { transactions: [{ ...PROOF }], truncated: false }; },
      currentEntitlements: async () => { calls.push(['currentEntitlements']); return { transactions: [], truncated: false }; },
    },
    newIdempotencyKey: () => 'synthetic-promo-key',
    openManageSubscriptions: async () => { calls.push(['manage']); },
  };
  const controller = new MembershipController(ports);
  return { controller, ports, session, calls, switchAccount: () => { current = false; } };
}

test('signed-out controller does not call authenticated or native effects', async () => {
  const f = fixture();
  f.ports.captureSession = () => null;
  const controller = new MembershipController(f.ports);
  await controller.load();
  await controller.purchase(PRODUCT.id);
  await controller.restore();
  await controller.redeem('CODE');
  await controller.checkAgain();
  await controller.manageSubscriptions();
  assert.equal(controller.getState().status, 'unavailable');
  assert.equal(controller.getState().reason, 'authentication_required');
  assert.deepEqual(f.calls, []);
});

test('unconfigured purchases still read server entitlements and allow configured promo redemption', async () => {
  const f = fixture();
  f.ports.configuration = () => ({ purchases: 'unavailable', promos: true });
  await f.controller.load();
  assert.equal(f.controller.getState().status, 'unavailable');
  assert.equal(f.controller.getState().canRedeem, true);
  await f.controller.purchase(PRODUCT.id);
  await f.controller.restore();
  await f.controller.redeem('CODE');
  assert.deepEqual(f.calls.map(call => call[0]), ['read', 'redeem', 'read']);
  assert.equal(f.controller.getState().status, 'unavailable');
});

const previewGrant = { id: 'synthetic-preview', entitlement: 'form_plus', source: 'preview', environment: 'zero_charge',
  grantedAt: '2026-01-01T00:00:00.000Z', expiresAt: null, active: true };
const previewAccess = () => ({ ...entitlement(['form_plus']), grants: [previewGrant], purchases: { status: 'unconfigured' } });

test('only a matching active zero-charge preview grant confirms Skip, independently of Apple billing', async () => {
  const f = fixture();
  f.ports.configuration = () => ({ purchases: 'unavailable', promos: false });
  f.ports.preview = { skipped: false, skip: async key => { f.calls.push(['skip', key]); } };
  const valid = previewAccess();
  for (const result of [entitlement(), entitlement(['form_plus']), { ...valid, accountId: 'other' },
    { ...valid, appAccountToken: '22222222-2222-4222-8222-222222222222' }, { ...valid, active: [] },
    ...[{ environment: 'Sandbox' }, { expiresAt: webGrant.expiresAt }, { source: 'promo' }, { active: false },
      { grantedAt: 'invalid' }].map(fields => ({ ...valid, grants: [{ ...previewGrant, ...fields }] }))]) {
    f.session.readEntitlements = async () => result;
    assert.equal(await f.controller.skipPayment(() => true), null);
    assert.equal(f.controller.getState().status, 'failed');
  }
  f.session.readEntitlements = async () => valid;
  assert.deepEqual(await f.controller.skipPayment(() => true), valid);
  assert.equal(f.controller.getState().status, 'active');
  assert.equal(f.controller.getState().canPurchase, false);
  assert.deepEqual(f.calls, [['skip', 'synthetic-promo-key']]);
});

test('a lost Skip uses one key and a late reply cannot continue a replacement session', async () => {
  const f = fixture(), pending = deferred();
  f.ports.configuration = () => ({ purchases: 'unavailable', promos: false });
  let keys = 0;
  f.ports.newIdempotencyKey = () => 'synthetic-key-' + ++keys;
  f.ports.preview = { skipped: false, async skip(key) {
    f.calls.push(['skip', key]);
    if (f.calls.length === 1) throw new Error('lost');
    return pending.promise;
  } };
  assert.equal(await f.controller.skipPayment(() => false), null);
  assert.equal(await f.controller.skipPayment(() => true), null);
  const retry = f.controller.skipPayment(() => true);
  assert.equal(await f.controller.skipPayment(() => true), null);
  f.switchAccount();
  pending.resolve();
  assert.equal(await retry, null);
  assert.deepEqual(f.calls, [['skip', 'synthetic-key-1'], ['skip', 'synthetic-key-1']]);
  assert.equal(f.controller.getState().entitlements, null);
});

test('product display values come from native StoreKit and state snapshots cannot mutate them', async () => {
  const f = fixture();
  await f.controller.load();
  assert.equal(f.controller.getState().status, 'products');
  assert.deepEqual(f.controller.getState().products, [PRODUCT]);
  f.controller.getState().products[0].displayPrice = 'wrong';
  assert.equal(f.controller.getState().products[0].displayPrice, PRODUCT.displayPrice);
  await f.controller.purchase('not-returned-by-storekit');
  assert.equal(f.calls.filter(call => call[0] === 'purchase').length, 0);
});

test('local receipt and successful delivery alone never activate membership', async () => {
  const f = fixture();
  await f.controller.load();
  await f.controller.purchase(PRODUCT.id);
  assert.equal(f.controller.getState().status, 'products');
  assert.deepEqual(f.controller.getState().entitlements.active, []);
  assert.deepEqual(f.calls.map(call => call[0]), ['read', 'products', 'purchase', 'deliver', 'read']);
  assert.equal(f.calls[2][2], ACCOUNT.appAccountToken);
});

test('website access requires matching active grants and server summary in both directions', async () => {
  const f = fixture();
  f.session.readEntitlements = async () => ({ ...entitlement(), grants: [webGrant] });
  await f.controller.load();
  assert.equal(f.controller.getState().status, 'failed');
  assert.equal(f.controller.getState().entitlements, null);
  f.session.readEntitlements = async () => ({ ...entitlement(), active: ['form_plus'] });
  await f.controller.checkAgain();
  assert.equal(f.controller.getState().status, 'unknown');
  assert.equal(f.controller.getState().entitlements, null);
  f.session.readEntitlements = async () => entitlement(['form_plus']);
  await f.controller.checkAgain();
  assert.equal(f.controller.getState().status, 'active');
  assert.equal(f.controller.getState().canPurchase, false);
  await f.controller.purchase(PRODUCT.id);
  assert.equal(f.calls.filter(call => call[0] === 'purchase').length, 0);
});

test('only an active Stripe test grant with an exact web ID and a positive access period can be published', async () => {
  const f = fixture();
  for (const patch of [{ id: 'a'.repeat(63) }, { id: 'a'.repeat(65) }, { id: 'A'.repeat(64) }, { id: 'g'.repeat(64) },
    { environment: 'live' }, { active: false }, { sourceId: 'unexpected' }, { expiresAt: null },
    { expiresAt: webGrant.grantedAt }, { expiresAt: '2025-12-31T23:59:59.999Z' },
    { grantedAt: '2026-02-30T00:00:00.000Z' }, { expiresAt: '2027-02-29T00:00:00.000Z' },
    { grantedAt: '2026-01-01T00:00:00Z' }, { expiresAt: '2027-01-01T00:00:00Z' }]) {
    const grant = { ...webGrant, ...patch };
    f.session.readEntitlements = async () => ({ ...entitlement(grant.active ? ['form_plus'] : []), grants: [grant] });
    await f.controller.load();
    assert.equal(f.controller.getState().status, 'failed', JSON.stringify(patch));
    assert.equal(f.controller.getState().entitlements, null);
    assert.equal(f.controller.getState().canPurchase, false);
  }
  const unconfigured = entitlement(['form_plus']);
  unconfigured.purchases.status = 'unconfigured';
  f.session.readEntitlements = async () => unconfigured;
  await f.controller.load();
  assert.equal(f.controller.getState().entitlements, null);
  f.session.readEntitlements = async () => ({ ...entitlement(['form_plus']),
    grants: [{ ...webGrant, expiresAt: '2026-01-01T00:00:00.001Z' }] });
  await f.controller.load();
  assert.equal(f.controller.getState().status, 'active');
});

test('tap captures token synchronously, serializes purchase, and sends late receipt only to captured delivery', async () => {
  const f = fixture();
  const pending = deferred();
  f.ports.native.purchase = (product, token) => { f.calls.push(['purchase', product, token]); return pending.promise; };
  await f.controller.load();
  const operation = f.controller.purchase(PRODUCT.id);
  assert.deepEqual(f.calls.at(-1), ['purchase', PRODUCT.id, ACCOUNT.appAccountToken]);
  assert.equal(f.controller.getState().status, 'purchasing');
  await f.controller.purchase(PRODUCT.id);
  f.switchAccount();
  f.ports.captureSession = () => { throw new Error('new account must not be consulted'); };
  pending.resolve({ status: 'transaction', transaction: { ...PROOF } });
  await operation;
  assert.deepEqual(f.calls.map(call => call[0]), ['read', 'products', 'purchase', 'deliver']);
  assert.equal(f.calls.at(-1)[2].appAccountToken, ACCOUNT.appAccountToken);
  assert.equal(f.controller.getState().status, 'unavailable');
  assert.equal(f.controller.getState().entitlements, null);
  assert.deepEqual(f.controller.getState().products, []);
});

test('new account or auth generation cannot submit through an old controller', async () => {
  const f = fixture();
  await f.controller.load();
  f.ports.captureSession = () => ({ ...f.session, generation: 'replacement' });
  await f.controller.purchase(PRODUCT.id);
  await f.controller.redeem('CODE');
  assert.deepEqual(f.calls.map(call => call[0]), ['read', 'products']);
});

test('pending approval stays pending after an empty reconciliation and never replays purchase', async () => {
  const f = fixture();
  f.ports.native.purchase = async () => { f.calls.push(['purchase']); return { status: 'pending', productId: PRODUCT.id }; };
  await f.controller.load();
  await f.controller.purchase(PRODUCT.id);
  assert.equal(f.controller.getState().status, 'pending');
  await f.controller.purchase(PRODUCT.id);
  await f.controller.checkAgain();
  assert.equal(f.controller.getState().status, 'pending');
  assert.equal(f.calls.filter(call => call[0] === 'purchase').length, 1);
});

test('ambiguous purchase exception blocks new purchases and explicit reconciliation never buys again', async () => {
  const f = fixture();
  f.ports.native.purchase = async () => { f.calls.push(['purchase']); throw new Error('synthetic timeout'); };
  await f.controller.load();
  await f.controller.purchase(PRODUCT.id);
  await f.controller.load();
  await f.controller.purchase(PRODUCT.id);
  await f.controller.checkAgain();
  assert.equal(f.controller.getState().status, 'unknown');
  assert.equal(f.controller.getState().canPurchase, false);
  assert.equal(f.calls.filter(call => call[0] === 'purchase').length, 1);
});

test('unknown delivery retains receipt and exact idempotency key for explicit reconciliation', async () => {
  const f = fixture();
  let attempts = 0;
  f.session.deliver = async (request, proof) => {
    f.calls.push(['deliver', request, proof]);
    return ++attempts === 1 ? { status: 'unknown', code: 'synthetic_timeout' }
      : { status: 'finished', transactionId: proof.transactionId, serverDeliveryId: 'synthetic-delivery' };
  };
  await f.controller.load();
  await f.controller.purchase(PRODUCT.id);
  assert.equal(f.controller.getState().status, 'unknown');
  const retained = f.controller.getRecovery();
  assert.equal(retained.deliveries[0].request.idempotencyKey, 'storekit-delivery:100');
  retained.deliveries[0].proof.jwsRepresentation = 'mutated';
  await f.controller.checkAgain();
  const deliveries = f.calls.filter(call => call[0] === 'deliver');
  assert.equal(deliveries.length, 2);
  assert.deepEqual(deliveries[0], deliveries[1]);
  assert.equal(f.controller.getRecovery().deliveries.length, 0);
  assert.equal(f.calls.filter(call => call[0] === 'purchase').length, 1);
});

test('restore explicitly syncs, delivers every receipt, then reads authoritative entitlements', async () => {
  const f = fixture();
  f.ports.native.restore = async () => {
    f.calls.push(['restore']);
    return { transactions: [{ ...PROOF }, { ...PROOF, transactionId: '101' }], truncated: false };
  };
  await f.controller.restore();
  assert.deepEqual(f.calls.map(call => call[0]), ['restore', 'deliver', 'deliver', 'read']);
  assert.equal(f.controller.getState().status, 'restore-none');
  f.session.readEntitlements = async () => entitlement(['form_plus']);
  await f.controller.restore();
  assert.equal(f.controller.getState().status, 'active');
});

test('truncated restore and unfinished delivery preserve uncertainty', async () => {
  const f = fixture();
  f.ports.native.restore = async () => ({ transactions: [{ ...PROOF }], truncated: true });
  f.session.deliver = async () => ({ status: 'delivered_unfinished', transactionId: PROOF.transactionId,
    serverDeliveryId: 'synthetic-delivery', code: 'finish_unknown' });
  await f.controller.restore();
  assert.equal(f.controller.getState().status, 'unknown');
  assert.equal(f.controller.getRecovery().deliveries.length, 1);
});

test('restore retains a thrown delivery receipt and still delivers remaining transactions', async () => {
  const f = fixture();
  f.ports.native.restore = async () => ({ transactions: [{ ...PROOF }, { ...PROOF, transactionId: '101' }], truncated: false });
  f.session.deliver = async (request, proof) => {
    f.calls.push(['deliver', request, proof]);
    if (proof.transactionId === '100') throw new Error('synthetic delivery timeout');
    return { status: 'finished', transactionId: proof.transactionId, serverDeliveryId: 'synthetic-delivery' };
  };
  await f.controller.restore();
  assert.deepEqual(f.calls.map(call => call[0]), ['deliver', 'deliver', 'read']);
  assert.equal(f.controller.getState().status, 'unknown');
  assert.deepEqual(f.controller.getRecovery().deliveries.map(item => item.proof.transactionId), ['100']);
});

test('known purchase cancellation has no delivery effect and product-read failure is explicit', async () => {
  const f = fixture();
  f.ports.native.purchase = async () => ({ status: 'cancelled', productId: PRODUCT.id });
  await f.controller.load();
  await f.controller.purchase(PRODUCT.id);
  assert.equal(f.controller.getState().status, 'products');
  assert.equal(f.controller.getRecovery().purchase, null);
  assert.equal(f.calls.filter(call => call[0] === 'deliver').length, 0);
  f.ports.native.products = async () => { throw new Error('synthetic products failure'); };
  await f.controller.load();
  assert.equal(f.controller.getState().status, 'failed');
});

test('foreign account receipt is retained and never submitted under this account', async () => {
  const f = fixture();
  f.ports.native.restore = async () => ({ transactions: [{ ...PROOF,
    appAccountToken: '22222222-2222-4222-8222-222222222222' }], truncated: false });
  await f.controller.restore();
  assert.equal(f.controller.getState().status, 'unknown');
  assert.equal(f.calls.filter(call => call[0] === 'deliver').length, 0);
  assert.equal(f.controller.getRecovery().deliveries.length, 1);
});

test('known delivery rejection surfaces failure instead of granting access', async () => {
  const f = fixture();
  f.session.deliver = async () => ({ status: 'rejected', code: 'synthetic_rejection' });
  await f.controller.load();
  await f.controller.purchase(PRODUCT.id);
  assert.equal(f.controller.getState().status, 'failed');
  assert.equal(f.controller.getState().reason, 'synthetic_rejection');
});

test('promo ambiguity retains the exact payload and key; only explicit check retries it', async () => {
  const f = fixture();
  let attempts = 0;
  f.session.redeem = async (code, key) => {
    f.calls.push(['redeem', code, key]);
    if (++attempts === 1) throw new Error('synthetic timeout');
    return { charged: false };
  };
  await f.controller.load();
  await f.controller.redeem(' CODE ');
  assert.equal(f.controller.getState().status, 'unknown');
  await f.controller.redeem('DIFFERENT');
  await f.controller.checkAgain();
  assert.deepEqual(f.calls.filter(call => call[0] === 'redeem'), [
    ['redeem', 'CODE', 'synthetic-promo-key'], ['redeem', 'CODE', 'synthetic-promo-key'],
  ]);
  assert.equal(f.controller.getState().status, 'products');
});

test('mismatched and late server entitlement responses cannot activate another account', async () => {
  const f = fixture();
  f.session.readEntitlements = async () => ({ ...entitlement(['form_plus']), accountId: 'other' });
  await f.controller.load();
  assert.equal(f.controller.getState().status, 'failed');
  assert.equal(f.controller.getState().entitlements, null);
  const pending = deferred();
  f.session.readEntitlements = () => pending.promise;
  const operation = f.controller.load();
  f.switchAccount();
  pending.resolve(entitlement(['form_plus']));
  await operation;
  assert.equal(f.controller.getState().status, 'unavailable');
  assert.equal(f.controller.getState().entitlements, null);
});

test('manage subscriptions uses only the system-management port and does not cancel or grant', async () => {
  const f = fixture();
  await f.controller.manageSubscriptions();
  assert.deepEqual(f.calls, [['manage']]);
  assert.equal(f.controller.getState().entitlements, null);
});

test('dispose suppresses updates while preserving unknown late receipts for the original owner', async () => {
  const f = fixture();
  const pending = deferred();
  f.ports.native.purchase = () => pending.promise;
  f.session.deliver = async () => ({ status: 'unknown', code: 'auth_no_longer_available' });
  await f.controller.load();
  const operation = f.controller.purchase(PRODUCT.id);
  let notifications = 0;
  f.controller.subscribe(() => { notifications++; });
  f.controller.dispose();
  pending.resolve({ status: 'transaction', transaction: { ...PROOF } });
  await operation;
  assert.equal(notifications, 0);
  assert.equal(f.controller.getState().reason, 'disposed');
  assert.equal(f.controller.getRecovery().deliveries[0].proof.jwsRepresentation, PROOF.jwsRepresentation);
});

function storeFixture() {
  const f = fixture();
  const store = {
    observe: async () => null,
    purchaseEligibility: async () => ({ allowed: true, productIds: new Set([PRODUCT.id]) }),
    reserve: async () => null,
    restore: async () => 'reconciled',
    unfinished: async () => ({ transactions: [], truncated: false }),
    accepts: () => true,
    onEntitlements: () => {},
    dispose: () => {},
  };
  const controller = new MembershipController(f.ports, store);
  return { ...f, store, controller };
}

test('store-attached checkAgain reconciles retained promo once without load auto-replay and restores ready state', async () => {
  const f = storeFixture();
  let attempts = 0;
  f.session.redeem = async (code, key) => {
    f.calls.push(['redeem', code, key]);
    if (++attempts === 1) throw new Error('synthetic timeout');
    return { charged: false };
  };
  await f.controller.load();
  assert.equal(f.controller.getState().status, 'products');
  assert.equal(f.controller.getState().canPurchase, true);
  assert.equal(f.controller.getState().canRedeem, true);

  await f.controller.redeem('PROMO1');
  assert.equal(f.controller.getState().status, 'unknown');
  assert.equal(f.controller.getState().reason, 'promo_effect_unknown');
  assert.equal(f.controller.getState().canCheckAgain, true);
  assert.equal(f.controller.getState().canPurchase, false);
  assert.equal(f.controller.getState().canRedeem, false);
  assert.deepEqual(f.controller.getRecovery().promo, { code: 'PROMO1', idempotencyKey: 'synthetic-promo-key' });

  // Non-retry load must not auto-replay the uncertain promo.
  await f.controller.load();
  assert.equal(f.calls.filter(call => call[0] === 'redeem').length, 1);
  assert.equal(f.controller.getState().status, 'unknown');
  assert.deepEqual(f.controller.getRecovery().promo, { code: 'PROMO1', idempotencyKey: 'synthetic-promo-key' });

  await f.controller.checkAgain();
  assert.deepEqual(f.calls.filter(call => call[0] === 'redeem'), [
    ['redeem', 'PROMO1', 'synthetic-promo-key'],
    ['redeem', 'PROMO1', 'synthetic-promo-key'],
  ]);
  assert.equal(f.controller.getRecovery().promo, null);
  assert.equal(f.controller.getState().status, 'products');
  assert.equal(f.controller.getState().canRedeem, true);
  assert.equal(f.controller.getState().canPurchase, true);
});

test('store-attached checkAgain retains exact promo idempotencyKey across repeated transient failures until retry succeeds', async () => {
  const f = storeFixture();
  let keys = 0;
  f.ports.newIdempotencyKey = () => `synthetic-promo-key-${++keys}`;
  let attempts = 0;
  f.session.redeem = async (code, key) => {
    f.calls.push(['redeem', code, key]);
    if (++attempts <= 2) throw new Error('synthetic transient failure');
    return { charged: false };
  };
  await f.controller.load();
  await f.controller.redeem('PROMO1');
  assert.equal(f.controller.getState().status, 'unknown');
  assert.deepEqual(f.controller.getRecovery().promo, { code: 'PROMO1', idempotencyKey: 'synthetic-promo-key-1' });

  await f.controller.checkAgain();
  assert.equal(f.controller.getState().status, 'unknown');
  assert.equal(f.controller.getState().reason, 'promo_effect_unknown');
  assert.equal(f.controller.getState().canCheckAgain, true);
  assert.equal(f.controller.getState().canPurchase, false);
  assert.equal(f.controller.getState().canRedeem, false);
  assert.deepEqual(f.controller.getRecovery().promo, { code: 'PROMO1', idempotencyKey: 'synthetic-promo-key-1' });

  await f.controller.checkAgain();
  assert.equal(keys, 1);
  assert.deepEqual(f.calls.filter(call => call[0] === 'redeem'), [
    ['redeem', 'PROMO1', 'synthetic-promo-key-1'],
    ['redeem', 'PROMO1', 'synthetic-promo-key-1'],
    ['redeem', 'PROMO1', 'synthetic-promo-key-1'],
  ]);
  assert.equal(f.controller.getRecovery().promo, null);
  assert.equal(f.controller.getState().status, 'products');
  assert.equal(f.controller.getState().canRedeem, true);
  assert.equal(f.controller.getState().canPurchase, true);
});

test('checkAgain delivers a fresh proof for the same transactionId after a stale retained proof is rejected without redelivering identical proofs', async () => {
  const f = fixture();
  const stale = { ...PROOF, transactionId: '100', jwsRepresentation: 'stale.jws' };
  const fresh = { ...PROOF, transactionId: '100', jwsRepresentation: 'fresh.jws' };
  let active = false;
  let staleAttempts = 0;
  f.ports.native.purchase = async (product, token) => {
    f.calls.push(['purchase', product, token]);
    return { status: 'transaction', transaction: { ...stale } };
  };
  f.ports.native.currentEntitlements = async () => {
    f.calls.push(['currentEntitlements']);
    return { transactions: [{ ...fresh }], truncated: false };
  };
  f.session.deliver = async (request, proof) => {
    f.calls.push(['deliver', request, proof]);
    if (proof.jwsRepresentation === 'stale.jws') {
      staleAttempts++;
      return staleAttempts === 1
        ? { status: 'unknown', code: 'synthetic_timeout' }
        : { status: 'rejected', code: 'apple_stale_proof' };
    }
    if (proof.jwsRepresentation === 'fresh.jws') {
      active = true;
      return { status: 'finished', transactionId: proof.transactionId, serverDeliveryId: 'fresh-delivery' };
    }
    throw new Error('unexpected proof');
  };
  f.session.readEntitlements = async () => {
    f.calls.push(['read']);
    return entitlement(active ? ['form_plus'] : []);
  };
  await f.controller.load();
  await f.controller.purchase(PRODUCT.id);
  assert.equal(f.controller.getState().status, 'unknown');
  assert.equal(f.controller.getRecovery().deliveries[0].proof.jwsRepresentation, 'stale.jws');

  await f.controller.checkAgain();
  const deliveredJws = f.calls.filter(call => call[0] === 'deliver').map(call => call[2].jwsRepresentation);
  assert.deepEqual(deliveredJws, ['stale.jws', 'stale.jws', 'fresh.jws']);
  assert.equal(f.controller.getRecovery().deliveries.length, 0);
  assert.equal(f.controller.getState().status, 'active');
  assert.equal(f.controller.getState().reason, null);

  // Even when readEntitlements stays inactive after the fresh proof finishes, the prior stale-proof failure for that transaction is cleared.
  const inactive = fixture();
  let inactiveStaleAttempts = 0;
  inactive.ports.native.purchase = async () => ({ status: 'transaction', transaction: { ...stale } });
  inactive.ports.native.currentEntitlements = async () => ({ transactions: [{ ...fresh }], truncated: false });
  inactive.session.deliver = async (request, proof) => {
    inactive.calls.push(['deliver', request, proof]);
    if (proof.jwsRepresentation === 'stale.jws') {
      return ++inactiveStaleAttempts === 1
        ? { status: 'unknown', code: 'synthetic_timeout' }
        : { status: 'rejected', code: 'apple_stale_proof' };
    }
    return { status: 'finished', transactionId: proof.transactionId, serverDeliveryId: 'fresh-delivery' };
  };
  await inactive.controller.load();
  await inactive.controller.purchase(PRODUCT.id);
  await inactive.controller.checkAgain();
  assert.equal(inactive.controller.getState().status, 'products');
  assert.equal(inactive.controller.getState().reason, null);

  // An identical retained proof returned again by currentEntitlements is not redelivered twice in one checkAgain pass.
  const dup = fixture();
  let dupAttempts = 0;
  dup.ports.native.purchase = async () => ({ status: 'transaction', transaction: { ...stale } });
  dup.ports.native.currentEntitlements = async () => ({ transactions: [{ ...stale }], truncated: false });
  dup.session.deliver = async (request, proof) => {
    dup.calls.push(['deliver', request, proof]);
    return ++dupAttempts === 1
      ? { status: 'unknown', code: 'synthetic_timeout' }
      : { status: 'rejected', code: 'apple_stale_proof' };
  };
  await dup.controller.load();
  await dup.controller.purchase(PRODUCT.id);
  await dup.controller.checkAgain();
  const dupDeliveredJws = dup.calls.filter(call => call[0] === 'deliver').map(call => call[2].jwsRepresentation);
  assert.deepEqual(dupDeliveredJws, ['stale.jws', 'stale.jws']);
  assert.equal(dup.controller.getState().status, 'failed');
  assert.equal(dup.controller.getState().reason, 'apple_stale_proof');

  // If the retained stale proof stays unknown during a flaky checkAgain while currentEntitlements already returns fresh.jws,
  // checkAgain skips fresh.jws rather than poisoning purchaseEffect='unknown', and recovers cleanly on the next pass.
  const transient = fixture();
  let transientStaleAttempts = 0;
  transient.ports.native.purchase = async () => ({ status: 'transaction', transaction: { ...stale } });
  transient.ports.native.currentEntitlements = async () => ({ transactions: [{ ...fresh }], truncated: false });
  transient.session.deliver = async (request, proof) => {
    transient.calls.push(['deliver', request, proof]);
    if (proof.jwsRepresentation === 'stale.jws') {
      return ++transientStaleAttempts <= 2
        ? { status: 'unknown', code: 'synthetic_timeout' }
        : { status: 'rejected', code: 'apple_stale_proof' };
    }
    return { status: 'finished', transactionId: proof.transactionId, serverDeliveryId: 'transient-fresh-delivery' };
  };
  await transient.controller.load();
  await transient.controller.purchase(PRODUCT.id);
  await transient.controller.checkAgain();
  assert.equal(transient.controller.getState().status, 'unknown');
  assert.equal(transient.controller.getRecovery().purchase, null);
  await transient.controller.checkAgain();
  assert.equal(transient.controller.getRecovery().deliveries.length, 0);
  assert.equal(transient.controller.getState().status, 'products');
  assert.equal(transient.controller.getState().canPurchase, true);
  assert.equal(transient.controller.getState().reason, null);

  // Finishing a replacement proof for tx 100 clears only tx 100's rejection and preserves an unrelated tx 200 rejection.
  const multi = fixture();
  const tx200 = { ...PROOF, transactionId: '200', originalTransactionId: '200', jwsRepresentation: 'revoked-200.jws' };
  let multi200Attempts = 0;
  let multiStaleAttempts = 0;
  multi.ports.native.restore = async () => ({ transactions: [{ ...tx200 }, { ...stale }], truncated: false });
  multi.ports.native.currentEntitlements = async () => ({ transactions: [{ ...fresh }], truncated: false });
  multi.session.deliver = async (request, proof) => {
    multi.calls.push(['deliver', request, proof]);
    if (proof.transactionId === '200') {
      return ++multi200Attempts === 1
        ? { status: 'unknown', code: 'synthetic_timeout' }
        : { status: 'rejected', code: 'apple_revoked' };
    }
    if (proof.jwsRepresentation === 'stale.jws') {
      return ++multiStaleAttempts === 1
        ? { status: 'unknown', code: 'synthetic_timeout' }
        : { status: 'rejected', code: 'apple_stale_proof' };
    }
    return { status: 'finished', transactionId: proof.transactionId, serverDeliveryId: 'multi-fresh-delivery' };
  };
  await multi.controller.load();
  await multi.controller.restore();
  assert.equal(multi.controller.getRecovery().deliveries.length, 2);
  await multi.controller.checkAgain();
  assert.equal(multi.controller.getRecovery().deliveries.length, 0);
  assert.equal(multi.controller.getState().status, 'failed');
  assert.equal(multi.controller.getState().reason, 'apple_revoked');
});
