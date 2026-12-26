import assert from 'node:assert/strict';
import test from 'node:test';
import { admitPersistentWebTestCommerce, describeWebCommerceReadiness, parsePersistentWebTestCommerceConfig }
  from '../../src/integration/commerce/persistent-test-admission.js';

const config = {
  mode: 'persistent-test', livemode: false, secretKey: 'sk_test_' + 'a'.repeat(24), webhookSecret: 'whsec_' + 'b'.repeat(24),
  stripeAccount: 'acct_synthetic', prices: { week: 'price_week', month: 'price_month', year: 'price_year' },
  successUrl: 'https://site.invalid/thanks', cancelUrl: 'https://site.invalid/cancel',
  authorityDirectory: '/synthetic/authority', backupDirectory: '/synthetic/backup',
};
const runtimeModules = {
  version: 1, mode: 'private-modules', authorityDirectory: config.authorityDirectory,
  authorityId: '12345678-1234-4234-8234-123456789012', ownerUid: 1000,
  publicLifecycle: 'disabled', communityLimiter: 'bounded-single-process-v1',
};

test('persistent test mode requires matching runtime authority and never claims charges', () => {
  assert.equal(parsePersistentWebTestCommerceConfig(undefined), undefined);
  const parsed = parsePersistentWebTestCommerceConfig(JSON.stringify(config));
  assert.deepEqual(parsed, config);
  assert.equal(admitPersistentWebTestCommerce({ config: parsed, runtimeModules }).chargesEnabled, false);
  for (const runtime of [undefined, {}, { ...runtimeModules, authorityDirectory: '/other' }, { ...runtimeModules, version: 2 }])
    assert.throws(() => admitPersistentWebTestCommerce({ config, runtimeModules: runtime }));
  assert.deepEqual(describeWebCommerceReadiness(parsed), { configured: true, chargesEnabled: false, missing: [] });
  const redacted = describeWebCommerceReadiness({ secretKey: config.secretKey, prices: { week: 'price_week' } });
  assert.ok(redacted.missing.includes('webhookSecret') && redacted.missing.includes('prices.year'));
  assert.ok(!JSON.stringify(redacted).includes(config.secretKey));
});

test('persistent test configuration refuses ambiguous or live settings and non-HTTPS redirects', () => {
  for (const overrides of [{ mode: 'disposable-test' }, { livemode: true }, { secretKey: 'sk_live_' + 'a'.repeat(24) },
    { webhookSecret: 'wrong' }, { stripeAccount: 'bad' }, { prices: { ...config.prices, week: 'price_year' } },
    { prices: { ...config.prices, month: 'bad' } }, { successUrl: 'http://localhost/' },
    { cancelUrl: 'https://a@site.invalid/' }, { successUrl: 'http://site.invalid', allowLoopbackHttp: true },
    { backupDirectory: 'relative' }, { backupDirectory: '/synthetic/authority/data' }, { chargesEnabled: true }])
    assert.throws(() => parsePersistentWebTestCommerceConfig({ ...config, ...overrides }), /FORM_WEB_TEST_COMMERCE/);
  assert.throws(() => parsePersistentWebTestCommerceConfig('{"mode":"live","mode":"persistent-test"}'));
  assert.ok(parsePersistentWebTestCommerceConfig({ ...config, allowLoopbackHttp: true, successUrl: 'http://127.0.0.1/ok' }));
});
