const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createStoreKitObserver } = require('../storeKitObserver.ts');
const bundleId = 'invalid.example.synthetic';

test('development mode rejects explicit non-sandbox and unverified store results', async t => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, '__DEV__');
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, '__DEV__', previous);
    else delete globalThis.__DEV__;
  });
  globalThis.__DEV__ = true;
  let environment;
  const native = {
    async availability() { return { available: true, reason: 'available', configured: false, environment, bundleId }; },
    async configure() { assert.fail('unconfirmed store reached configuration'); },
  };
  const observer = createStoreKitObserver(native, ['synthetic.plan'], () => true);
  t.after(() => observer.dispose());
  for (environment of ['Production', 'Xcode', 'unknown', 'sandbox', undefined, null]) {
    assert.equal(await observer.observe(() => {}), 'sandbox_unconfirmed');
    assert.equal(observer.verifiedBundleId(), undefined);
  }
});

test('a restricted sandbox supports observation and rechecks environment before each new offer', async t => {
  const store = { available: false, reason: 'payments_disabled', configured: false, environment: 'Sandbox', bundleId };
  const calls = [];
  const native = {
    async availability() { return { ...store }; },
    async configure(ids) { calls.push(ids); store.configured = true; return { configured: true }; },
    addListener(name) { calls.push(name); return { remove() {} }; },
    async startObserving() { calls.push('start'); return { observing: true }; },
    async stopObserving() { return { observing: false }; },
  };
  const observer = createStoreKitObserver(native, ['synthetic.plan'], () => true);
  t.after(() => observer.dispose());
  const observe = () => observer.observe(() => {});
  assert.equal(await observe(), 'payments_disabled');
  assert.equal(observer.verifiedBundleId(), undefined);
  Object.assign(store, { available: true, reason: 'available' });
  assert.equal(await observe(), null);
  assert.equal(observer.verifiedBundleId(), bundleId);
  delete store.bundleId;
  assert.equal(await observe(), null);
  assert.equal(observer.verifiedBundleId(), undefined);
  store.bundleId = bundleId;
  assert.equal(await observe(), null);
  store.environment = 'unknown';
  assert.equal(await observe(), 'sandbox_unconfirmed');
  assert.equal(observer.verifiedBundleId(), undefined);
  store.environment = 'Production';
  assert.equal(await observe(), 'sandbox_unconfirmed');
  assert.deepEqual(calls, [['synthetic.plan'], 'onTransaction', 'start']);
  store.environment = 'Sandbox';
  assert.equal(await observe(), null);
  observer.dispose();
  assert.equal(observer.verifiedBundleId(), undefined);
});
