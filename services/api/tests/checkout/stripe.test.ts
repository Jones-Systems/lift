import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac, randomBytes } from 'node:crypto';
import { chmodSync, copyFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import Database from 'better-sqlite3';
import { DomainError } from '../../src/errors.js';
import { bindSuppressionAuthority, suppressionAuthority } from '../../src/lifecycle/guards.js';
import type { AccountContext, DisableRecord } from '../../src/lifecycle/types.js';
import {
  applyStripeWebMigration, createStripeWebPurchases, stripeApiVersion, stripeConfiguration,
  type OtherChannel, type StripeConfiguration, type StripePorts,
} from '../../src/checkout/index.js';

const actor: AccountContext = {
  accountId: '11111111-1111-4111-8111-111111111111', authUserId: 'user1', sessionId: 'session1', epoch: 0,
};
const other: AccountContext = {
  accountId: '22222222-2222-4222-8222-222222222222', authUserId: 'user2', sessionId: 'session2', epoch: 0,
};
const config: StripeConfiguration = {
  enabled: true, livemode: false, stripeAccount: 'acct_example',
  prices: { weekly: 'price_week', monthly: 'price_month', yearly: 'price_year' },
  apiKeyEnv: 'TEST_KEY', webhookSecretEnvs: ['OLD_SIGNATURE', 'TEST_SIGNATURE'],
  successUrl: 'https://example.invalid/success', cancelUrl: 'https://example.invalid/cancel',
};
const at = 1_800_000_000;
const monthly = { plan: 'monthly' };
const resumeMonthly = { resume: true, ...monthly };
const completed = 'checkout.session.completed';
const updated = 'customer.subscription.updated';
type Json = Record<string, unknown>;

let stripeTemplatePath: string | null = null;
function copyStripeTemplate(targetPath: string): void {
  if (!stripeTemplatePath) {
    const dir = mkdtempSync(join(tmpdir(), 'form-checkout-template-'));
    chmodSync(dir, 0o700);
    process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
    const templatePath = join(dir, 'template.sqlite');
    const seed = new Database(templatePath);
    try {
      seed.pragma('foreign_keys=ON');
      seed.pragma('journal_mode=DELETE');
      seed.exec(`
        CREATE TABLE form_accounts(id TEXT PRIMARY KEY,auth_user_id TEXT);
        CREATE TABLE session(id TEXT PRIMARY KEY,userId TEXT,expiresAt INTEGER);
        CREATE TABLE account_lifecycle(account_id TEXT PRIMARY KEY,state TEXT,epoch INTEGER);
      `);
      for (const user of [actor, other]) {
        seed.prepare('INSERT INTO form_accounts VALUES(?,?)').run(user.accountId, user.authUserId);
        seed.prepare('INSERT INTO session VALUES(?,?,?)').run(user.sessionId, user.authUserId, 0);
        seed.prepare("INSERT INTO account_lifecycle VALUES(?,'active',0)").run(user.accountId);
      }
      applyStripeWebMigration(seed);
    } finally { seed.close(); }
    chmodSync(templatePath, 0o600);
    stripeTemplatePath = templatePath;
  }
  copyFileSync(stripeTemplatePath, targetPath);
  chmodSync(targetPath, 0o600);
}

function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'form-checkout-'));
  chmodSync(root, 0o700);
  let close: (() => void) | undefined;
  t.after(() => {
    try { close?.(); } finally { rmSync(root, { recursive: true, force: true }); }
  });
  const dbPath = join(root, 'synthetic.sqlite');
  copyStripeTemplate(dbPath);
  const db = new Database(dbPath);
  close = () => db.close();
  db.pragma('foreign_keys=ON');
  db.pragma('synchronous=FULL');
  db.prepare('UPDATE session SET expiresAt=?').run(Date.now() + 86_400_000);
  const disabled = new Map<string, DisableRecord>();
  bindSuppressionAuthority(db, {
    lookup: id => disabled.get(id) ?? null, currentSequence: () => disabled.size,
    recordDisable: input => {
      const record = { ...input, sequence: disabled.size + 1 };
      disabled.set(input.accountId, record);
      return record;
    },
    reconcileRestore: apply => { disabled.forEach(apply); return disabled.size; },
  });
  const secret = 'whsec_' + randomBytes(32).toString('hex');
  const key = 'sk_test_' + randomBytes(24).toString('hex');
  const price = { id: 'price_month', object: 'price', livemode: false, active: true, currency: 'usd', unit_amount: 2000,
    recurring: { interval: 'month', interval_count: 1 } };
  const session: Json = { id: 'cs_test_one', object: 'checkout.session', mode: 'subscription', livemode: false,
    status: 'open', payment_status: 'unpaid', subscription: null, customer: null, payment_link: null,
    url: 'https://checkout.stripe.com/c/pay/cs_test_one#opaque' };
  const subscription = { id: 'sub_one', object: 'subscription', livemode: false, status: 'active', customer: 'cus_one',
    created: at - 60, current_period_start: at - 60, current_period_end: at + 3600, cancel_at_period_end: false,
    latest_invoice: 'in_one', items: { has_more: false, data: [{ quantity: 1, price }] } };
  const lines = (invoice: string) => ({ has_more: false, data: [{ object: 'line_item', type: 'subscription',
    invoice, subscription: 'sub_one', livemode: false, proration: false, price, quantity: 1, currency: 'usd', amount: 2000,
    period: { start: subscription.current_period_start, end: subscription.current_period_end } }] });
  const invoice = { id: 'in_one', object: 'invoice', livemode: false, currency: 'usd', status: 'paid', paid: true,
    amount_paid: 2000, customer: 'cus_one', subscription: 'sub_one', charge: 'ch_one', lines: lines('in_one') };
  const charge = { id: 'ch_one', object: 'charge', livemode: false, currency: 'usd', customer: 'cus_one', invoice: 'in_one',
    paid: true, amount: 2000, amount_refunded: 0, refunded: false, captured: true, amount_captured: 2000, disputed: false, status: 'succeeded' };
  const responses: Record<string, Json> = {
    account: { id: config.stripeAccount, object: 'account' }, 'prices/price_month': price, 'checkout/sessions': session,
    'checkout/sessions/cs_test_one': session, 'subscriptions/sub_one': subscription, 'invoices/in_one': invoice, 'charges/ch_one': charge,
  };
  const calls: string[] = [], posts: { key: string | null; body: URLSearchParams }[] = [];
  const state = { channel: 'none' as OtherChannel | 'throw', now: at, key, secret, fail: '', createStatus: 200,
    cancel: () => Response.json({ ...subscription, status: 'canceled' }),
    hook: null as ((path: string) => Promise<void>) | null };
  const ports: StripePorts = {
    secret: name => name === 'TEST_KEY' ? state.key : name === 'TEST_SIGNATURE' ? state.secret : undefined,
    activeOtherChannel: () => { if (state.channel === 'throw') throw new Error('guard unavailable'); return state.channel; },
    clock: () => state.now * 1000,
    fetch: async (url, init) => {
      const path = url.slice('https://api.stripe.com/v1/'.length);
      calls.push(init.method === 'DELETE' ? 'DELETE ' + path : path);
      const headers = new Headers(init.headers);
      if (!url.startsWith('https://api.stripe.com/v1/') || init.redirect !== 'error' || headers.get('Stripe-Version') !== stripeApiVersion
        || headers.get('Authorization') !== 'Bearer ' + key || !responses[path]) throw new Error('unexpected request');
      if (init.method === 'DELETE' && path === 'subscriptions/sub_one' && !init.body && !headers.has('Idempotency-Key'))
        return state.cancel();
      if (init.method === 'POST' && path === 'checkout/sessions' && init.body instanceof URLSearchParams) {
        const body = init.body;
        posts.push({ key: headers.get('Idempotency-Key'), body });
        Object.assign(session, { client_reference_id: body.get('client_reference_id'), expires_at: Number(body.get('expires_at')),
          metadata: { form_request_id: body.get('metadata[form_request_id]') } });
        if (state.createStatus !== 200) return Response.json({ error: { type: 'api_error' } }, { status: state.createStatus });
      } else if (init.method !== 'GET') throw new Error('unexpected method');
      if (state.fail === path) throw new Error('synthetic response lost');
      const response = Response.json(responses[path]);
      await state.hook?.(path);
      return response;
    },
  };
  const service = (configuration = config) => createStripeWebPurchases(db, configuration, ports)!;
  const event = (type: string, payload: Json, number = 1, extra: Json = {}) => Buffer.from(JSON.stringify({
    object: 'event', id: 'evt_' + number, type, created: at, livemode: false, api_version: stripeApiVersion,
    data: { object: payload }, ...extra,
  }));
  const signature = (raw: Buffer, time = state.now) =>
    't=' + time + ',v1=' + createHmac('sha256', secret).update(time + '.').update(raw).digest('hex');
  const send = (raw: Buffer) => service().ingest(raw, signature(raw));
  const checkout = () => service().checkout(actor, monthly, 'request1');
  const resume = () => service().checkout(actor, resumeMonthly, 'fresh-key');
  const reservations = () => db.prepare('SELECT state,session_id FROM stripe_web_checkouts ORDER BY rowid').all();
  const finish = () => Object.assign(session, { status: 'complete', payment_status: 'paid', subscription: 'sub_one',
    customer: 'cus_one', invoice: 'in_one', currency: 'usd', amount_total: 2000, url: null });
  const renew = () => {
    state.now = subscription.current_period_end;
    Object.assign(subscription, { current_period_start: state.now, current_period_end: state.now + 3600, latest_invoice: 'in_two' });
    const nextInvoice = { ...invoice, id: 'in_two', charge: 'ch_two', lines: lines('in_two') };
    const nextCharge = { ...charge, id: 'ch_two', invoice: 'in_two' };
    responses['invoices/in_two'] = nextInvoice;
    responses['charges/ch_two'] = nextCharge;
    return { nextInvoice, nextCharge };
  };
  const bind = async () => {
    await checkout();
    finish();
    assert.equal((await send(event(completed, session))).status, 'processed');
  };
  return { db, service, event, signature, send, checkout, resume, reservations, finish, bind, renew, price, session, subscription, invoice, charge,
    calls, posts, state, disabled, responses, observe: () => service().observe(actor) };
}

test('configuration is opt-in, test-only and rejects schema drift and untrusted provider credentials', async t => {
  const empty = new Database(':memory:');
  try {
    assert.equal(createStripeWebPurchases(empty), null);
    assert.deepEqual(empty.prepare("SELECT name FROM sqlite_master WHERE name LIKE 'stripe_%'").all(), []);
  } finally { empty.close(); }
  for (const change of [{ livemode: true }, { enabled: false }, { extra: 'unknown' },
    { prices: { ...config.prices, monthly: config.prices.weekly } }, { successUrl: 'http://example.invalid/' }])
    assert.throws(() => stripeConfiguration({ ...config, ...change } as StripeConfiguration));
  const f = fixture(t);
  f.state.key = 'sk_live_' + randomBytes(24).toString('hex');
  await assert.rejects(f.checkout(), { code: 'stripe_checkout_unknown' });
  assert.equal(f.calls.length, 0);
  applyStripeWebMigration(f.db);
  f.db.exec('DROP TRIGGER stripe_web_checkout_identity');
  assert.throws(f.service, /stripe_schema_held/);
  assert.throws(() => applyStripeWebMigration(f.db), /stripe_schema_held/);
});

test('session identity, server-only inputs and the Apple guard fail closed before dispatch', async t => {
  const f = fixture(t);
  const service = f.service();
  await assert.rejects(service.checkout({ ...actor, accountId: other.accountId }, monthly, 'key'), { code: 'account_session_invalid' });
  await assert.rejects(service.checkout(actor, monthly, undefined), { code: 'idempotency_key_required' });
  for (const invalid of [{ ...monthly, accountId: other.accountId }, { ...monthly, price: 'price_year' }, { ...monthly, success_url: 'https://example.invalid' },
    { plan: 'toString' }, { plan: 'price_month' }, { ...monthly, resume: false }, { ...monthly, resume: 'true' },
    { ...resumeMonthly, sessionId: 'cs_test_one' }, { ...resumeMonthly, requestId: 'request1' }])
    await assert.rejects(service.checkout(actor, invalid, 'key'), { code: 'invalid_request' });
  for (const channel of ['apple', 'throw', 'unknown'] as const) {
    f.state.channel = channel;
    await assert.rejects(f.checkout(), { code: channel === 'apple' ? 'already_subscribed_other_channel' : 'stripe_other_channel_unknown' });
  }
  f.state.channel = 'none';
  f.state.secret = '';
  await assert.rejects(f.checkout(), { code: 'stripe_signing_secret_unavailable' });
  assert.deepEqual(f.calls, []);
});

test('wrong Stripe account, price or revoked session cannot open checkout', async t => {
  const f = fixture(t);
  f.responses.account!.id = 'acct_wrong';
  await assert.rejects(f.checkout(), { code: 'stripe_checkout_unknown' });
  f.responses.account!.id = config.stripeAccount;
  f.price.unit_amount++;
  await assert.rejects(f.checkout(), { code: 'stripe_price_unavailable' });
  f.price.unit_amount--;
  f.state.hook = async path => { if (path === 'prices/price_month') f.db.prepare('DELETE FROM session WHERE id=?').run(actor.sessionId); };
  await assert.rejects(f.checkout(), { code: 'account_session_invalid' });
  assert.equal(f.posts.length, 0);
  assert.deepEqual(f.reservations(), []);
});

test('checkout returns a hosted test URL, persists only references and reuses the exact request after response loss', async t => {
  const f = fixture(t);
  f.state.fail = 'checkout/sessions';
  await assert.rejects(f.checkout(), { code: 'stripe_checkout_unknown' });
  f.state.fail = '';
  f.state.now++;
  await assert.rejects(f.service().checkout(actor, { plan: 'yearly' }, 'request1'), { code: 'idempotency_mismatch' });
  await assert.rejects(f.service().checkout(actor, monthly, 'request2'), { code: 'stripe_checkout_pending' });
  const result = await f.checkout();
  assert.deepEqual(result, { url: f.session.url, expiresAt: at + 3600, environment: 'test' });
  assert.deepEqual(await f.checkout(), result);
  assert.equal(f.posts.length, 2);
  const post = f.posts[0]!;
  assert.ok(post.key && /^[0-9a-f]{64}$/.test(post.key));
  assert.notEqual(post.key, post.body.get('metadata[form_request_id]'));
  assert.equal(post.key, f.posts[1]!.key);
  assert.equal(post.body.toString(), f.posts[1]!.body.toString());
  assert.equal(post.body.get('mode'), 'subscription');
  assert.equal(post.body.get('client_reference_id'), actor.accountId);
  assert.equal(post.body.get('line_items[0][price]'), config.prices.monthly);
  assert.equal(post.body.get('line_items[0][quantity]'), '1');
  assert.equal(post.body.get('success_url'), config.successUrl);
  assert.equal(post.body.get('cancel_url'), config.cancelUrl);
  assert.doesNotMatch(JSON.stringify(f.db.prepare('SELECT * FROM stripe_web_checkouts').all()), /opaque|request1|whsec_|sk_test_/);
  f.finish();
  assert.equal(f.observe().entitlement, null);
  assert.equal(f.observe().evidence.subscriptionRef, null);
});

test('resume requires the authorized account and exact pending intent before provider I/O', async t => {
  const f = fixture(t);
  await assert.rejects(f.resume(), { status: 409, code: 'stripe_checkout_closed' });
  await assert.rejects(f.service().checkout(actor, resumeMonthly, undefined), { code: 'idempotency_key_required' });
  assert.deepEqual(f.calls, []);
  const original = await f.checkout();
  const calls = f.calls.length;
  await assert.rejects(f.service().checkout(other, resumeMonthly, 'request1'), { code: 'stripe_checkout_closed' });
  await assert.rejects(f.service().checkout({ ...actor, sessionId: other.sessionId }, resumeMonthly, 'key'), { code: 'account_session_invalid' });
  await assert.rejects(f.service().checkout(actor, { plan: 'weekly', resume: true }, 'key'), { code: 'idempotency_mismatch' });
  for (const drift of [{ cancelUrl: 'https://example.invalid/other' }, { prices: { ...config.prices, monthly: 'price_other' } }])
    await assert.rejects(f.service({ ...config, ...drift }).checkout(actor, resumeMonthly, 'key'), { code: 'idempotency_mismatch' });
  assert.equal(f.calls.length, calls);
  f.state.channel = 'unknown';
  await assert.rejects(f.resume(), { code: 'stripe_other_channel_unknown' });
  assert.deepEqual(f.calls.slice(calls), ['account', 'checkout/sessions/cs_test_one']);
  f.state.channel = 'none';
  assert.deepEqual(await f.resume(), original);
  assert.deepEqual(f.calls.slice(-2), ['checkout/sessions/cs_test_one', 'prices/price_month']);
  assert.equal(f.posts.length, 1);
});

test('a failed preflight leaves no reservation and a failed create resumes only its original provider operation', async t => {
  const f = fixture(t);
  f.state.fail = 'prices/price_month';
  await assert.rejects(f.checkout(), { code: 'stripe_checkout_unknown', details: { dispatch: 'not_started' } });
  assert.deepEqual(f.reservations(), []);
  assert.equal(f.posts.length, 0);
  f.state.fail = '';
  f.state.createStatus = 429;
  await assert.rejects(f.checkout(), { code: 'stripe_checkout_unknown', details: undefined });
  f.state.createStatus = 200;
  f.state.now += 10;
  f.state.fail = 'checkout/sessions/cs_test_one';
  await assert.rejects(f.resume(), { code: 'stripe_checkout_unknown' });
  assert.deepEqual(f.reservations(), [{ state: 'pending', session_id: 'cs_test_one' }]);
  f.state.fail = '';
  assert.deepEqual(await f.resume(), { url: f.session.url, expiresAt: at + 3600, environment: 'test' });
  assert.equal(f.posts.length, 2);
  assert.equal(f.posts[1]!.key, f.posts[0]!.key);
  assert.equal(f.posts[1]!.body.toString(), f.posts[0]!.body.toString());
  assert.doesNotMatch(JSON.stringify(f.db.prepare('SELECT * FROM stripe_web_checkouts').all()), /fresh-key|opaque/);
});

test('a lost key replays the exact create but only current Session evidence can return a URL or release the hold', async t => {
  const f = fixture(t);
  f.state.fail = 'checkout/sessions';
  await assert.rejects(f.checkout(), { code: 'stripe_checkout_unknown' });
  f.state.fail = '';
  const expired = { ...f.session, status: 'expired', url: null };
  f.responses['checkout/sessions/cs_test_one'] = expired;
  await assert.rejects(f.resume(), { code: 'stripe_checkout_closed' });
  assert.equal(f.posts.length, 2);
  assert.equal(f.posts[1]!.key, f.posts[0]!.key);
  assert.equal(f.posts[1]!.body.toString(), f.posts[0]!.body.toString());
  assert.deepEqual(f.reservations(), [{ state: 'expired', session_id: 'cs_test_one' }]);
  const raw = f.event('checkout.session.expired', expired);
  assert.equal((await f.send(raw)).code, 'stripe_checkout_expired');
  assert.equal((await f.send(raw)).code, 'stripe_event_replay');
  await assert.rejects(f.resume(), { code: 'stripe_checkout_closed' });
  assert.equal(f.posts.length, 2);
  assert.equal(f.observe().entitlement, null);
});

test('a completed but unpaid Session cannot publish a cached URL, grant access or free a reservation', async t => {
  const f = fixture(t);
  f.state.fail = 'checkout/sessions';
  await assert.rejects(f.checkout(), { code: 'stripe_checkout_unknown' });
  f.state.fail = '';
  f.responses['checkout/sessions'] = { ...f.session };
  f.finish();
  f.session.payment_status = 'unpaid';
  await assert.rejects(f.resume(), { code: 'stripe_checkout_pending' });
  await assert.rejects(f.service().checkout(actor, monthly, 'another'), { code: 'stripe_checkout_pending' });
  assert.equal(f.observe().entitlement, null);
  assert.deepEqual(f.reservations(), [{ state: 'pending', session_id: 'cs_test_one' }]);
  f.session.payment_status = 'paid';
  assert.equal((await f.send(f.event(completed, f.session))).code, 'stripe_event_applied');
  assert.equal(f.observe().entitlement?.active, true);
  await assert.rejects(f.resume(), { code: 'already_subscribed_stripe' });
  assert.equal(f.posts.length, 2);
});

test('resume settles a lost completion from a fresh read after a lost POST, with no synthetic event or second grant', async t => {
  const f = fixture(t);
  f.state.fail = 'checkout/sessions';
  await assert.rejects(f.checkout(), { code: 'stripe_checkout_unknown' });
  f.responses['checkout/sessions'] = { ...f.session };
  f.finish();
  f.state.fail = 'charges/ch_one';
  await assert.rejects(f.resume(), { code: 'stripe_checkout_unknown' });
  assert.equal(f.posts[1]!.key, f.posts[0]!.key);
  assert.deepEqual(f.reservations(), [{ state: 'pending', session_id: 'cs_test_one' }]);
  assert.equal(f.observe().entitlement, null);
  f.state.fail = '';
  await assert.rejects(f.resume(), { status: 409, code: 'stripe_checkout_closed' });
  assert.deepEqual(f.reservations(), [{ state: 'completed', session_id: 'cs_test_one' }]);
  const grant = { productId: 'form.plus.month', active: true, effectiveExpiresAtMs: (at + 3600) * 1000 };
  assert.deepEqual(f.observe().entitlement, grant);
  assert.equal(f.observe().evidence.eventHighWater, null);
  assert.deepEqual(f.db.prepare('SELECT * FROM stripe_web_events').all(), []);
  assert.equal(f.service().observe(other).entitlement, null);
  await assert.rejects(f.resume(), { code: 'already_subscribed_stripe' });
  const raw = f.event(completed, f.session);
  assert.equal((await f.send(raw)).code, 'stripe_event_applied');
  assert.equal((await f.send(raw)).code, 'stripe_event_replay');
  assert.deepEqual(f.observe().entitlement, grant);
  assert.equal(f.observe().evidence.eventHighWater, at);
  assert.deepEqual(f.db.prepare('SELECT subscription_id,customer_id FROM stripe_web_subscriptions').all(),
    [{ subscription_id: 'sub_one', customer_id: 'cus_one' }]);
  assert.equal(f.posts.length, 2);
});

test('a failure inside settlement rolls back the binding and leaves the same Session recoverable', async t => {
  const f = fixture(t);
  await f.checkout();
  f.finish();
  const authority = suppressionAuthority(f.db);
  let interrupted = false;
  bindSuppressionAuthority(f.db, { ...authority, lookup(accountId) {
    if (f.db.inTransaction && f.db.prepare("SELECT 1 FROM stripe_web_checkouts WHERE state='completed'").get()) {
      interrupted = true;
      throw new Error('synthetic interruption after binding');
    }
    return authority.lookup(accountId);
  } });
  await assert.rejects(f.resume(), { code: 'suppression_authority_unavailable' });
  assert.equal(interrupted, true);
  assert.deepEqual(f.reservations(), [{ state: 'pending', session_id: 'cs_test_one' }]);
  assert.deepEqual(f.db.prepare('SELECT * FROM stripe_web_customers').all(), []);
  assert.equal(f.observe().evidence.subscriptionRef, null);
  bindSuppressionAuthority(f.db, authority);
  await assert.rejects(f.resume(), { code: 'stripe_checkout_closed' });
  assert.equal(f.observe().entitlement?.active, true);
  assert.equal(f.posts.length, 1);
});

test('a lost completion followed by cancellation before first resume binds only the paid, inactive subscription', async t => {
  const f = fixture(t);
  await f.checkout();
  f.finish();
  f.subscription.status = 'canceled';
  f.state.now = f.subscription.current_period_end + 1;
  f.state.channel = 'apple';
  f.price.active = false;
  const calls = f.calls.length;
  await assert.rejects(f.resume(), { status: 409, code: 'stripe_checkout_closed' });
  assert.deepEqual(f.calls.slice(calls), ['account', 'checkout/sessions/cs_test_one', 'subscriptions/sub_one',
    'invoices/in_one', 'charges/ch_one']);
  assert.deepEqual(f.reservations(), [{ state: 'completed', session_id: 'cs_test_one' }]);
  assert.deepEqual(f.db.prepare('SELECT account_id,price_id,status,event_high_water FROM stripe_web_subscriptions').all(),
    [{ account_id: actor.accountId, price_id: 'price_month', status: 'canceled', event_high_water: null }]);
  assert.deepEqual(f.observe().entitlement, { productId: 'form.plus.month', active: false, effectiveExpiresAtMs: null });
  assert.equal(f.service().observe(other).entitlement, null);
  assert.deepEqual(f.db.prepare('SELECT * FROM stripe_web_events').all(), []);
  assert.deepEqual(f.db.prepare('SELECT * FROM stripe_web_cancellations').all(), []);
  assert.equal((await f.send(f.event(completed, f.session))).code, 'stripe_event_applied');
  assert.equal(f.observe().entitlement?.active, false);
  await assert.rejects(f.service().checkout(actor, monthly, 'again'), { code: 'already_subscribed_other_channel' });
  f.state.channel = 'none';
  await assert.rejects(f.service().checkout(actor, monthly, 'again'), { code: 'stripe_price_unavailable' });
  assert.equal(f.posts.length, 1);
});

test('cancellation cannot release an unverified payment or change the original reservation', async t => {
  const f = fixture(t);
  await f.checkout();
  f.finish();
  f.subscription.status = 'canceled';
  const variants: [string, Json][] = [
    ['checkout/sessions/cs_test_one', { payment_status: 'unpaid' }],
    ['subscriptions/sub_one', { customer: 'cus_else' }],
    ['subscriptions/sub_one', { items: { has_more: false, data: [{ quantity: 1, price: { ...f.price, id: 'price_else' } }] } }],
    ['invoices/in_one', { charge: null }], ['charges/ch_one', { disputed: true }], ['charges/ch_one', { captured: false }],
  ];
  for (const [path, changes] of variants) {
    const previous = f.responses[path]!;
    f.responses[path] = { ...previous, ...changes };
    await assert.rejects(f.resume(), { code: /^stripe_checkout_(unknown|pending)$/ });
    assert.deepEqual(f.reservations(), [{ state: 'pending', session_id: 'cs_test_one' }]);
    assert.equal(f.observe().evidence.subscriptionRef, null);
    f.responses[path] = previous;
  }
  await assert.rejects(f.resume(), { code: 'stripe_checkout_closed' });
  assert.equal(f.observe().entitlement?.active, false);
  assert.equal(f.posts.length, 1);
});

test('an archived price cannot reopen a URL but a completed payment still settles against that exact price', async t => {
  const f = fixture(t);
  await f.checkout();
  f.price.active = false;
  await assert.rejects(f.resume(), { code: 'stripe_price_unavailable' });
  assert.deepEqual(f.reservations(), [{ state: 'pending', session_id: 'cs_test_one' }]);
  f.finish();
  f.state.channel = 'apple';
  f.state.fail = 'prices/price_month';
  const calls = f.calls.length;
  await assert.rejects(f.resume(), { code: 'stripe_checkout_closed' });
  assert.equal(f.calls.slice(calls).includes('prices/price_month'), false);
  assert.equal(f.observe().entitlement?.active, true);
  assert.equal(f.service().heldConflicts(actor)[0]?.kind, 'dual_channel_conflict');
  assert.equal(f.posts.length, 1);
});

test('resume rechecks sale eligibility after the price read and the signed offer after payment reads', async t => {
  const f = fixture(t);
  await f.checkout();
  f.state.hook = async path => { if (path === 'prices/price_month') f.state.channel = 'apple'; };
  await assert.rejects(f.resume(), { code: 'already_subscribed_other_channel' });
  f.finish();
  let valid = true;
  f.state.hook = async path => { if (path === 'charges/ch_one') valid = false; };
  await assert.rejects(f.service().checkout(actor, resumeMonthly, 'resume', () => {
    if (!valid) throw new DomainError(409, 'checkout_offer_changed');
  }), { code: 'checkout_offer_changed' });
  assert.deepEqual(f.reservations(), [{ state: 'pending', session_id: 'cs_test_one' }]);
  assert.equal(f.observe().evidence.subscriptionRef, null);
  assert.equal(f.posts.length, 1);
});

test('an authenticated expiry read bypasses sale eligibility but a lost Session ID cannot bypass it for POST replay', async t => {
  const f = fixture(t);
  f.state.fail = 'checkout/sessions';
  await assert.rejects(f.checkout(), { code: 'stripe_checkout_unknown' });
  f.state.fail = '';
  f.state.channel = 'unknown';
  await assert.rejects(f.resume(), { code: 'stripe_other_channel_unknown' });
  f.state.channel = 'none';
  f.price.active = false;
  await assert.rejects(f.resume(), { code: 'stripe_price_unavailable' });
  assert.equal(f.posts.length, 1);
  assert.deepEqual(f.reservations(), [{ state: 'pending', session_id: null }]);
  f.price.active = true;
  await f.resume();
  f.price.active = false;
  f.state.channel = 'unknown';
  Object.assign(f.session, { status: 'expired', url: null });
  await assert.rejects(f.resume(), { code: 'stripe_checkout_closed' });
  assert.deepEqual(f.reservations(), [{ state: 'expired', session_id: 'cs_test_one' }]);
  assert.equal(f.posts.length, 2);
});

test('resume holds incomplete or contradictory settlement evidence and rechecks the actor before commit', async t => {
  const f = fixture(t);
  await f.checkout();
  f.finish();
  const session = 'checkout/sessions/cs_test_one';
  const variants: [string, Json][] = [
    [session, { client_reference_id: other.accountId }], [session, { customer: 'cus_else' }],
    [session, { metadata: { form_request_id: f.posts[0]!.key } }], [session, { url: config.successUrl }],
    [session, { invoice: 'in_else' }], [session, { amount_total: 1 }],
    ['subscriptions/sub_one', { items: { has_more: false, data: [{ quantity: 2, price: f.price }] } }],
    ['subscriptions/sub_one', { status: 'past_due' }], ['invoices/in_one', { customer: 'cus_else' }],
    ['invoices/in_one', { subscription: 'sub_else' }], ['invoices/in_one', { paid: false }], ['invoices/in_one', { lines: undefined }],
    ['charges/ch_one', { invoice: 'in_else' }], ['charges/ch_one', { paid: false }],
    ['charges/ch_one', { captured: false }], ['charges/ch_one', { amount_captured: 1 }], ['charges/ch_one', { disputed: true }],
    ['charges/ch_one', { amount_refunded: f.charge.amount, refunded: false }],
  ];
  for (const [path, changes] of variants) {
    const previous = f.responses[path]!;
    f.responses[path] = { ...previous, ...changes };
    await assert.rejects(f.resume(), { code: /^stripe_checkout_(unknown|pending)$/ });
    assert.deepEqual(f.reservations(), [{ state: 'pending', session_id: 'cs_test_one' }]);
    assert.equal(f.observe().evidence.subscriptionRef, null);
    f.responses[path] = previous;
  }
  f.state.hook = async path => { if (path === 'charges/ch_one') f.db.prepare('DELETE FROM session WHERE id=?').run(actor.sessionId); };
  await assert.rejects(f.resume(), { code: 'account_session_invalid' });
  assert.deepEqual(f.db.prepare('SELECT * FROM stripe_web_customers').all(), []);
  assert.equal(f.posts.length, 1);
});

test('a signed completion racing resume wins once and a later refund cannot be undone by the stale read', async t => {
  const f = fixture(t);
  await f.checkout();
  f.finish();
  f.state.hook = async path => {
    if (path !== 'charges/ch_one') return;
    f.state.hook = null;
    assert.equal((await f.send(f.event(completed, f.session))).code, 'stripe_event_applied');
    const refund = { ...f.charge, refunded: true, amount_refunded: 2000 };
    assert.equal((await f.send(f.event('charge.refunded', refund, 2))).code, 'stripe_revoked');
  };
  await assert.rejects(f.resume(), { code: 'already_subscribed_stripe' });
  assert.equal(f.observe().entitlement?.active, false);
  assert.deepEqual(f.db.prepare('SELECT reason,state FROM stripe_web_cancellations').all(),
    [{ reason: 'revoked', state: 'pending_external' }]);
});

test('a late recovery links the original payment to a verified renewal, even if the first period was refunded', async t => {
  const f = fixture(t);
  await f.checkout();
  f.finish();
  f.renew();
  Object.assign(f.charge, { refunded: true, amount_refunded: 2000 });
  f.state.fail = 'charges/ch_one';
  await assert.rejects(f.resume(), { code: 'stripe_checkout_unknown' });
  assert.equal(f.observe().entitlement, null);
  f.state.fail = '';
  await assert.rejects(f.resume(), { code: 'stripe_checkout_closed' });
  assert.equal(f.observe().entitlement?.effectiveExpiresAtMs, (f.state.now + 3600) * 1000);
  assert.equal((await f.send(f.event(completed, f.session))).code, 'stripe_event_applied');
  assert.equal(f.observe().entitlement?.active, true);
  assert.deepEqual(f.db.prepare('SELECT * FROM stripe_web_cancellations').all(), []);
  assert.equal(f.posts.length, 1);
});

test('recovery of a fully refunded current payment records revocation and never issues access', async t => {
  const f = fixture(t);
  await f.checkout();
  f.finish();
  Object.assign(f.charge, { refunded: true, amount_refunded: 2000 });
  await assert.rejects(f.resume(), { code: 'stripe_checkout_closed' });
  assert.equal(f.observe().entitlement?.active, false);
  assert.equal(f.observe().evidence.eventHighWater, null);
  assert.equal((await f.send(f.event(completed, f.session))).code, 'stripe_revoked');
  assert.deepEqual(f.db.prepare('SELECT reason,state FROM stripe_web_cancellations').all(),
    [{ reason: 'revoked', state: 'pending_external' }]);
});

test('an ambiguous create stays held through errors and the local deadline until an authenticated event arrives', async t => {
  const f = fixture(t);
  f.state.createStatus = 500;
  await assert.rejects(f.checkout(), { code: 'stripe_checkout_unknown' });
  f.state.createStatus = 400;
  await assert.rejects(f.resume(), { code: 'stripe_checkout_unknown' });
  assert.equal(f.posts[0]!.key, f.posts[1]!.key);
  const calls = f.calls.length;
  f.state.now += 3600;
  await assert.rejects(f.resume(), { code: 'stripe_checkout_pending' });
  f.state.now += 86_400;
  await assert.rejects(f.checkout(), { code: 'stripe_checkout_pending' });
  await assert.rejects(f.service().checkout(actor, monthly, 'another'), { code: 'stripe_checkout_pending' });
  assert.equal(f.calls.length, calls);
  assert.deepEqual(f.reservations(), [{ state: 'pending', session_id: null }]);
  f.state.createStatus = 200;
  f.finish();
  assert.equal((await f.send(f.event(completed, f.session))).code, 'stripe_event_applied');
  assert.deepEqual(f.reservations(), [{ state: 'completed', session_id: 'cs_test_one' }]);
  assert.equal(f.posts.length, 2);
});

test('expiry requires an exact authenticated read even after the deadline and never starts a replacement', async t => {
  const f = fixture(t);
  await f.checkout();
  f.state.now += 3600;
  await assert.rejects(f.resume(), { code: 'stripe_checkout_pending' });
  const expired = { ...f.session, status: 'expired', url: null };
  const path = 'checkout/sessions/cs_test_one';
  for (const wrong of [{ id: 'cs_test_else' }, { client_reference_id: other.accountId }, { expires_at: at + 3500 },
    { metadata: { form_request_id: f.posts[0]!.key } }, { subscription: 'sub_one' }, { payment_status: 'paid' }]) {
    f.responses[path] = { ...expired, ...wrong };
    await assert.rejects(f.resume(), { code: 'stripe_checkout_unknown' });
    assert.deepEqual(f.reservations(), [{ state: 'pending', session_id: 'cs_test_one' }]);
  }
  f.responses[path] = expired;
  await assert.rejects(f.resume(), { code: 'stripe_checkout_closed' });
  assert.equal(f.posts.length, 1);
  f.session.id = 'cs_test_two';
  f.session.url = 'https://checkout.stripe.com/c/pay/cs_test_two';
  await f.service().checkout(actor, monthly, 'request2');
  await assert.rejects(f.service().checkout(actor, resumeMonthly, 'request1'), { code: 'stripe_checkout_closed' });
  assert.equal(f.posts.length, 2);
  assert.deepEqual(f.reservations(), [{ state: 'expired', session_id: 'cs_test_one' }, { state: 'pending', session_id: 'cs_test_two' }]);
});

test('resume cannot switch reservations if signed expiry and a new same-plan checkout race preflight', async t => {
  const f = fixture(t);
  f.state.fail = 'checkout/sessions';
  await assert.rejects(f.checkout(), { code: 'stripe_checkout_unknown' });
  f.state.fail = '';
  f.state.hook = async path => {
    if (path !== 'prices/price_month') return;
    f.state.hook = null;
    const expired = f.event('checkout.session.expired', { ...f.session, status: 'expired', url: null });
    assert.equal((await f.send(expired)).status, 'processed');
    f.session.id = 'cs_test_two';
    f.session.url = 'https://checkout.stripe.com/c/pay/cs_test_two';
    await f.service().checkout(actor, monthly, 'request2');
  };
  await assert.rejects(f.resume(), { code: 'stripe_checkout_closed' });
  assert.equal(f.posts.length, 2);
  assert.notEqual(f.posts[0]!.key, f.posts[1]!.key);
  assert.deepEqual(f.reservations(), [{ state: 'expired', session_id: 'cs_test_one' }, { state: 'pending', session_id: 'cs_test_two' }]);
});

test('a completion racing a lost response must prove the server binding independently of the request key', async t => {
  const f = fixture(t);
  f.state.fail = 'checkout/sessions';
  await assert.rejects(f.checkout(), { code: 'stripe_checkout_unknown' });
  f.state.fail = '';
  f.finish();
  const guessed = { ...f.session, metadata: { form_request_id: f.posts[0]!.key } };
  assert.equal((await f.send(f.event(completed, guessed))).code, 'stripe_checkout_unbound');
  assert.equal(f.observe().entitlement, null);
  assert.equal((await f.send(f.event(completed, f.session))).status, 'processed');
  assert.equal(f.observe().entitlement?.active, true);
  assert.equal(f.posts.length, 1);
});

test('an unsafe provider redirect or a late Apple subscription withholds the URL, and signed expiry releases the reservation', async t => {
  const f = fixture(t);
  const url = f.session.url;
  f.session.url = 'https://checkout.stripe.com.example.invalid/c/pay/cs_test_one';
  await assert.rejects(f.checkout(), { code: 'stripe_checkout_unknown' });
  f.session.url = url;
  // The authenticated ID survives the bad redirect, so the next call must read the same Session.
  f.state.hook = async path => { if (path === 'checkout/sessions/cs_test_one') f.state.channel = 'apple'; };
  await assert.rejects(f.checkout(), { code: 'already_subscribed_other_channel' });
  assert.equal(f.posts.length, 1);
  f.state.channel = 'none';
  f.state.hook = null;
  const expired = f.event('checkout.session.expired', { ...f.session, status: 'expired', url: null });
  assert.equal((await f.send(expired)).status, 'processed');
  await assert.rejects(f.checkout(), { code: 'stripe_checkout_closed' });
  f.session.id = 'cs_test_two';
  f.session.url = 'https://checkout.stripe.com/c/pay/cs_test_two';
  await f.service().checkout(actor, monthly, 'request2');
  assert.notEqual(f.posts.at(-1)!.key, f.posts[0]!.key);
  assert.equal(f.observe().entitlement, null);
});

test('a late Apple subscription blocks the initial create response without freeing the pending checkout', async t => {
  const f = fixture(t);
  f.state.hook = async path => { if (path === 'checkout/sessions') f.state.channel = 'apple'; };
  await assert.rejects(f.checkout(), { code: 'already_subscribed_other_channel' });
  f.state.channel = 'none';
  await assert.rejects(f.service().checkout(actor, monthly, 'another'), { code: 'stripe_checkout_pending' });
  assert.equal(f.posts.length, 1);
});

test('verify raw-body signature, freshness, environment and API version before provider I/O', async t => {
  const f = fixture(t);
  const raw = f.event(updated, f.subscription);
  for (const signature of [undefined, f.signature(Buffer.concat([raw, Buffer.from(' ')])), f.signature(raw, at - 301),
    f.signature(raw, at + 301), f.signature(raw) + ',t=' + at])
    assert.equal((await f.service().ingest(raw, signature)).code, 'stripe_signature_invalid');
  for (const invalid of [{ livemode: true }, { api_version: 'other' }, { account: 'acct_wrong' }])
    assert.equal((await f.send(f.event(updated, f.subscription, 1, invalid))).status, 'rejected');
  assert.equal(f.calls.length, 0);
  assert.equal((await f.service().ingest(raw, f.signature(raw, at - 300) + ',v1=' + '0'.repeat(64))).status, 'pending');
  assert.deepEqual(f.db.prepare('SELECT * FROM stripe_web_events').all(), []);
});

test('only the reserved server session binds, with fresh payment evidence and immutable event receipts', async t => {
  const f = fixture(t);
  await f.checkout();
  f.finish();
  for (const bad of [{ client_reference_id: other.accountId }, { payment_link: 'plink_fake' }, { id: 'cs_test_other' }])
    assert.equal((await f.send(f.event(completed, { ...f.session, ...bad }))).status, 'rejected');
  const raw = f.event(completed, f.session);
  f.state.fail = 'invoices/in_one';
  assert.equal((await f.send(raw)).status, 'unknown');
  assert.equal(f.observe().entitlement, null);
  f.state.fail = '';
  f.state.channel = 'apple';
  assert.equal((await f.send(raw)).code, 'stripe_dual_channel_conflict_held');
  assert.deepEqual(f.observe().entitlement, { productId: 'form.plus.month', active: true, effectiveExpiresAtMs: (at + 3600) * 1000 });
  assert.equal(f.service().observe(other).entitlement, null);
  assert.equal(f.service().heldConflicts(actor)[0]!.kind, 'dual_channel_conflict');
  const calls = f.calls.length;
  assert.equal((await f.send(f.event(completed, f.session, 1, { pending_webhooks: 2 }))).code, 'stripe_event_replay');
  assert.equal((await f.send(f.event(completed, { ...f.session, livemode: true }))).code, 'stripe_event_unsupported');
  assert.equal(f.observe().entitlement?.active, true);
  assert.equal(f.calls.length, calls);
  await assert.rejects(f.checkout(), { code: 'already_subscribed_stripe' });
  assert.equal((await f.send(f.event(completed, { ...f.session, customer: 'cus_other' }))).code, 'stripe_event_variant_held');
  assert.equal((await f.send(raw)).code, 'stripe_conflict_held');
  assert.equal(f.observe().status, 'rejected');
});

test('late events refresh current billing state and cannot resurrect a cancellation', async t => {
  const f = fixture(t);
  const early = f.event(updated, f.subscription, 2, { created: at - 30 });
  assert.equal((await f.send(early)).status, 'pending');
  await f.bind();
  f.subscription.status = 'past_due';
  assert.equal((await f.send(f.event('invoice.payment_failed', f.invoice, 3))).status, 'processed');
  assert.equal(f.observe().entitlement?.active, false);
  f.subscription.status = 'active';
  f.invoice.paid = false;
  await f.send(f.event(updated, f.subscription, 4));
  assert.equal(f.observe().entitlement, null);
  f.invoice.paid = true;
  await f.send(f.event('invoice.paid', f.invoice, 5));
  assert.equal(f.observe().entitlement?.active, true);
  f.subscription.status = 'canceled';
  await f.send(f.event('customer.subscription.deleted', f.subscription, 6));
  assert.equal((await f.send(early)).status, 'processed');
  assert.equal(f.observe().entitlement?.active, false);
  assert.equal(f.observe().evidence.eventHighWater, at);
  f.subscription.status = 'active';
  assert.equal((await f.send(f.event(updated, f.subscription, 7))).code, 'stripe_terminal_conflict');
  assert.equal(f.observe().status, 'rejected');
});

test('a concurrent refresh cannot overwrite later state or consume the losing receipt', async t => {
  const f = fixture(t);
  await f.bind();
  let pause!: () => void, resume!: () => void;
  const paused = new Promise<void>(resolve => { pause = resolve; });
  const release = new Promise<void>(resolve => { resume = resolve; });
  f.state.hook = async path => {
    if (path !== 'subscriptions/sub_one') return;
    f.state.hook = null;
    pause();
    await release;
  };
  const update = f.event(updated, f.subscription, 2);
  const old = f.send(update);
  await Promise.race([paused, old.then(result => assert.fail(result.code))]);
  try {
    f.subscription.status = 'canceled';
    assert.equal((await f.send(f.event('customer.subscription.deleted', f.subscription, 3))).status, 'processed');
  } finally { resume(); }
  assert.equal((await old).code, 'stripe_concurrent_refresh');
  assert.equal((await f.send(update)).code, 'stripe_event_applied');
  assert.equal(f.observe().entitlement?.active, false);
});

test('paid invoice and subscription refreshes cannot grant a disputed charge without its dispute webhook', async t => {
  const f = fixture(t);
  await f.checkout();
  f.finish();
  f.charge.disputed = true;
  f.responses['disputes?charge=ch_one'] = { object: 'list', has_more: false, data: [
    { id: 'dp_one', object: 'dispute', livemode: false, charge: 'ch_one', amount: 2000, currency: 'usd', status: 'under_review' },
  ] };
  assert.equal((await f.send(f.event(completed, f.session))).status, 'processed');
  assert.equal(f.observe().entitlement, null);
  assert.equal((await f.send(f.event('invoice.paid', f.invoice, 2))).status, 'processed');
  assert.equal(f.observe().entitlement, null);
  assert.equal((await f.send(f.event(updated, f.subscription, 3))).status, 'processed');
  assert.equal(f.observe().entitlement, null);
  assert.deepEqual(f.db.prepare('SELECT * FROM stripe_web_disputes').all(), []);
  assert.deepEqual(f.db.prepare('SELECT * FROM stripe_web_cancellations').all(), []);
});

test('a disputed charge withdraws existing access and a renewal needs verified wins for its own charge', async t => {
  const f = fixture(t);
  await f.bind();
  const win = { object: 'dispute', id: 'dp_one', charge: 'ch_one', livemode: false, amount: 2000, currency: 'usd', status: 'won' };
  const path = 'disputes?charge=ch_one';
  const wins = { object: 'list', has_more: false, data: [win] };
  f.charge.disputed = true;
  f.responses[path] = wins;
  f.state.fail = path;
  assert.equal((await f.send(f.event(updated, f.subscription, 2))).code, 'stripe_dispute_unknown');
  assert.equal(f.observe().entitlement, null);
  f.state.fail = '';
  let id = 3;
  for (const changes of [
    { data: [] }, { has_more: true }, { data: [win, win] },
    { data: [{ ...win, charge: 'ch_else' }] }, { data: [{ ...win, livemode: true }] },
    { data: [{ ...win, status: 'warning_closed' }] }, { data: [{ ...win, status: 'lost' }] },
    { data: [win, { ...win, id: 'dp_two', status: 'under_review' }] },
  ]) {
    f.responses[path] = { ...wins, ...changes };
    assert.equal((await f.send(f.event('invoice.paid', f.invoice, id++))).status, 'processed');
    assert.equal(f.observe().entitlement, null);
  }
  f.responses[path] = wins;
  await f.send(f.event(updated, f.subscription, id++));
  assert.equal(f.observe().entitlement?.active, true);
  const { nextInvoice, nextCharge } = f.renew();
  f.responses['disputes?charge=ch_two'] = wins;
  await f.send(f.event('invoice.paid', nextInvoice, id++));
  assert.equal(f.observe().entitlement, null);
  f.responses['disputes?charge=ch_two'] = { ...wins, data: [{ ...win, id: 'dp_two', charge: 'ch_two' }] };
  await f.send(f.event(updated, f.subscription, id++));
  assert.equal(f.observe().entitlement?.active, true);
  f.responses['charges/ch_two'] = { ...nextCharge, disputed: undefined };
  await f.send(f.event('invoice.paid', nextInvoice, id++));
  assert.equal(f.observe().entitlement, null);
  assert.deepEqual(f.db.prepare('SELECT * FROM stripe_web_cancellations').all(), []);
});

test('a signed win must match the dispute list and cannot clear a second unresolved dispute on that charge', async t => {
  const f = fixture(t);
  await f.bind();
  const won = { id: 'dp_one', object: 'dispute', livemode: false, charge: 'ch_one', amount: 2000, currency: 'usd', status: 'won' };
  const second = { ...won, id: 'dp_two' };
  f.charge.disputed = true;
  await f.send(f.event('charge.dispute.created', { ...won, status: 'needs_response' }, 2));
  assert.equal(f.observe().status, 'pending');
  const list = { object: 'list', has_more: false, data: [second] };
  f.responses['disputes?charge=ch_one'] = list;
  await f.send(f.event('charge.dispute.closed', won, 3));
  assert.equal(f.observe().entitlement, null);
  list.data = [won, { ...second, status: 'under_review' }];
  await f.send(f.event('charge.dispute.closed', won, 4));
  assert.equal(f.observe().entitlement, null);
  list.data = [won, second];
  await f.send(f.event('charge.dispute.closed', won, 5));
  assert.equal(f.observe().entitlement?.active, true);
  await f.send(f.event('invoice.paid', f.invoice, 6));
  assert.equal(f.observe().entitlement?.active, true);
});

test('disputes suspend, a verified win restores, and a full refund remains revoked with cancellation pending', async t => {
  const f = fixture(t);
  await f.bind();
  const dispute = { id: 'dp_one', object: 'dispute', livemode: false, charge: 'ch_one', amount: 2000, currency: 'usd' };
  await f.send(f.event('charge.dispute.created', { ...dispute, status: 'needs_response' }, 2));
  assert.equal(f.observe().status, 'pending');
  await f.send(f.event('charge.dispute.closed', { ...dispute, status: 'won' }, 3));
  assert.equal(f.observe().entitlement?.active, true);
  await f.send(f.event('charge.refunded', { ...f.charge, amount_refunded: 100 }, 4));
  assert.equal(f.observe().entitlement?.active, true);
  await f.send(f.event('charge.refunded', { ...f.charge, amount_refunded: 2000, refunded: true }, 5));
  await f.send(f.event(updated, f.subscription, 6));
  assert.equal(f.observe().entitlement?.active, false);
  assert.deepEqual(f.db.prepare('SELECT reason,state FROM stripe_web_cancellations').all(),
    [{ reason: 'revoked', state: 'pending_external' }]);
  await assert.rejects(f.checkout(), { code: 'already_subscribed_stripe' });
});

test('a full refund on an older paid invoice preserves the independently paid renewal only', async t => {
  const f = fixture(t);
  await f.bind();
  const stale = { ...f.subscription };
  const { nextInvoice, nextCharge } = f.renew();
  const renewal = f.event('invoice.paid', nextInvoice, 2, { created: f.state.now });
  assert.equal((await f.send(renewal)).code, 'stripe_event_applied');
  const expected = { productId: 'form.plus.month', active: true, effectiveExpiresAtMs: (f.state.now + 3600) * 1000 };
  assert.deepEqual(f.observe().entitlement, expected);
  const historical = f.event('charge.refunded', { ...f.charge, amount_refunded: 2000, refunded: true }, 3);
  f.responses['subscriptions/sub_one'] = stale;
  assert.equal((await f.send(historical)).code, 'stripe_refund_period_unknown');
  assert.deepEqual(f.observe().entitlement, expected);
  f.responses['subscriptions/sub_one'] = f.subscription;
  assert.equal((await f.send(historical)).code, 'stripe_historical_refund');
  assert.equal((await f.send(historical)).code, 'stripe_event_replay');
  assert.deepEqual(f.observe().entitlement, expected);
  assert.equal(f.observe().evidence.eventHighWater, f.state.now);
  assert.deepEqual(f.db.prepare('SELECT * FROM stripe_web_cancellations').all(), []);
  const current = f.event('charge.refunded', { ...nextCharge, amount_refunded: 2000, refunded: true }, 4);
  assert.equal((await f.send(current)).code, 'stripe_revoked');
  assert.equal(f.observe().entitlement?.active, false);
  assert.deepEqual(f.db.prepare('SELECT reason,state FROM stripe_web_cancellations').all(),
    [{ reason: 'revoked', state: 'pending_external' }]);
});

test('a different invoice alone cannot settle a refund or grant a renewal, and uncertainty remains replayable', async t => {
  const f = fixture(t);
  await f.bind();
  const { nextInvoice, nextCharge } = f.renew();
  const refund = f.event('charge.refunded', { ...f.charge, amount_refunded: 2000, refunded: true }, 2);
  const line = nextInvoice.lines.data[0]!;
  const previousLine = f.invoice.lines.data[0]!;
  const variants: [string, Json][] = [
    ['invoices/in_one', { lines: { has_more: false, data: [{ ...previousLine, period: line.period }] } }],
    ['invoices/in_two', { paid: false }],
    ['invoices/in_two', { lines: { has_more: true, data: [line] } }],
    ['invoices/in_two', { lines: { has_more: false, data: [{ ...line, proration: true }] } }],
    ['charges/ch_two', { paid: false }], ['charges/ch_two', { disputed: true }],
    ['charges/ch_two', { amount: 1 }],
  ];
  for (const [path, changes] of variants) {
    const previous = f.responses[path]!;
    f.responses[path] = { ...previous, ...changes };
    assert.equal((await f.send(refund)).status, 'unknown');
    assert.equal(f.observe().entitlement?.active, false);
    f.responses[path] = previous;
  }
  assert.deepEqual(f.db.prepare('SELECT event_id FROM stripe_web_events').all(), [{ event_id: 'evt_1' }]);
  assert.deepEqual(f.db.prepare('SELECT * FROM stripe_web_cancellations').all(), []);
  assert.equal((await f.send(refund)).code, 'stripe_historical_refund');
  assert.equal(f.observe().entitlement?.active, true);
  Object.assign(nextCharge, { refunded: true, amount_refunded: nextCharge.amount });
  assert.equal((await f.send(f.event(updated, f.subscription, 3))).code, 'stripe_revoked');
  assert.equal(f.observe().entitlement?.active, false);
});

const cancelCalls = ['account', 'subscriptions/sub_one', 'DELETE subscriptions/sub_one'];
const lostDispute = { id: 'dp_one', object: 'dispute', livemode: false, charge: 'ch_one', amount: 2000, currency: 'usd', status: 'lost' };

test('a full refund cancels the bound subscription once and commits unknown before dispatch', async t => {
  const f = fixture(t);
  await f.bind();
  Object.assign(f.charge, { amount_refunded: 2000, refunded: true });
  const refund = f.event('charge.refunded', f.charge, 2);
  assert.equal((await f.send(refund)).code, 'stripe_revoked');
  const before = f.calls.length;
  const state = f.db.prepare('SELECT state FROM stripe_web_cancellations').pluck();
  const atSend: unknown[] = [];
  f.state.cancel = () => {
    atSend.push(f.db.inTransaction, state.get());
    return Response.json({ ...f.subscription, status: 'canceled' });
  };
  await Promise.all([f.service().sendCancellations(), f.service().sendCancellations()]);
  assert.deepEqual(atSend, [false, 'unknown']);
  assert.equal(state.get(), 'canceled');
  assert.deepEqual(f.db.prepare('SELECT status,revoked,cancel_at_period_end FROM stripe_web_subscriptions').get(),
    { status: 'canceled', revoked: 1, cancel_at_period_end: 0 });
  assert.equal((await f.send(refund)).code, 'stripe_event_replay');
  await f.service().sendCancellations();
  assert.deepEqual(f.calls.slice(before), ['account', 'subscriptions/sub_one', 'invoices/in_one', 'charges/ch_one',
    'DELETE subscriptions/sub_one']);
});

test('a lost dispute retries a failed send only after a new subscription read', async t => {
  const f = fixture(t);
  await f.bind();
  assert.equal((await f.send(f.event('charge.dispute.closed', lostDispute, 2))).code, 'stripe_revoked');
  const before = f.calls.length;
  const state = f.db.prepare('SELECT state FROM stripe_web_cancellations').pluck();
  const succeed = f.state.cancel;
  f.state.cancel = () => new Response(null, { status: 503 });
  await f.service().sendCancellations();
  assert.equal(state.get(), 'unknown');
  await assert.rejects(f.checkout(), { code: 'already_subscribed_stripe' });
  f.state.cancel = succeed;
  await f.service().sendCancellations();
  assert.equal(state.get(), 'canceled');
  assert.deepEqual(f.calls.slice(before), [...cancelCalls, ...cancelCalls]);
});

test('a lost response is settled by readback without another cancellation', async t => {
  const f = fixture(t);
  await f.bind();
  await f.send(f.event('charge.dispute.closed', lostDispute, 2));
  const before = f.calls.length;
  f.state.cancel = () => { f.subscription.status = 'canceled'; throw new Error('lost response'); };
  await f.service().sendCancellations();
  assert.equal(f.db.prepare('SELECT state FROM stripe_web_cancellations').pluck().get(), 'unknown');
  await f.service().sendCancellations();
  assert.equal(f.db.prepare('SELECT state FROM stripe_web_cancellations').pluck().get(), 'canceled');
  assert.deepEqual(f.calls.slice(before), [...cancelCalls, 'account', 'subscriptions/sub_one']);
});

test('unverified accounts, subscriptions or cancellation replies cannot settle or target another customer', async t => {
  const f = fixture(t);
  await f.bind();
  await f.send(f.event('charge.dispute.closed', lostDispute, 2));
  const before = f.calls.length, state = f.db.prepare('SELECT state FROM stripe_web_cancellations').pluck();
  const key = f.state.key;
  f.state.key = 'sk_live_' + randomBytes(24).toString('hex');
  await f.service().sendCancellations();
  assert.equal(f.calls.length, before);
  f.state.key = key;
  f.responses.account!.id = 'acct_other';
  await f.service().sendCancellations();
  assert.deepEqual(f.calls.slice(before), ['account']);
  f.responses.account!.id = config.stripeAccount;
  f.state.fail = 'subscriptions/sub_one';
  await f.service().sendCancellations();
  assert.equal(state.get(), 'unknown');
  f.state.fail = '';
  const wrongIdentity = [{ customer: 'cus_other' }, { id: 'sub_other' }, { object: 'charge' }, { livemode: true }, { created: at }];
  for (const patch of [...wrongIdentity, { status: 'incomplete_expired' }, { status: 'unexpected' }]) {
    f.responses['subscriptions/sub_one'] = { ...f.subscription, ...patch };
    await f.service().sendCancellations();
    assert.equal(state.get(), 'unknown');
  }
  assert.ok(!f.calls.some(call => call.startsWith('DELETE')));
  f.responses['subscriptions/sub_one'] = f.subscription;
  const wrongReply = [...wrongIdentity, { status: 'active' }];
  for (const patch of wrongReply) {
    f.state.cancel = () => Response.json({ ...f.subscription, status: 'canceled', ...patch });
    await f.service().sendCancellations();
    assert.equal(state.get(), 'unknown');
    assert.equal(f.db.prepare('SELECT status FROM stripe_web_subscriptions').pluck().get(), 'active');
  }
  assert.equal(f.calls.filter(call => call.startsWith('DELETE')).length, wrongReply.length);
});

test('a new dispute conflict during readback stops dispatch unless verified account closure independently requires it', async t => {
  const f = fixture(t);
  await f.bind();
  await f.send(f.event('charge.dispute.closed', lostDispute, 2));
  f.state.hook = async path => {
    if (path !== 'subscriptions/sub_one') return;
    f.state.hook = null;
    await f.send(f.event('charge.dispute.closed', { ...lostDispute, status: 'won' }, 3));
  };
  await f.service().sendCancellations();
  await f.service().sendCancellations();
  assert.equal(f.observe().status, 'rejected');
  assert.ok(!f.calls.some(call => call.startsWith('DELETE')));
  f.disabled.set(actor.accountId, { accountId: actor.accountId, authUserId: actor.authUserId, epoch: 1, requestId: 'disable',
    disabledAtMs: at * 1000, sequence: 1 });
  assert.equal(f.service().lifecycle().suppress(actor.accountId, 1).status, 'complete');
  await f.service().sendCancellations();
  assert.equal(f.db.prepare('SELECT state FROM stripe_web_cancellations').pluck().get(), 'canceled');
  assert.equal(f.calls.filter(call => call.startsWith('DELETE')).length, 1);
  assert.equal(f.service().lifecycle().purge('disable', actor.accountId).reason, 'pending_external');
});

test('a late paid webhook records suppression without publishing or canceling externally', async t => {
  const f = fixture(t);
  await f.checkout();
  f.finish();
  f.disabled.set(actor.accountId, { accountId: actor.accountId, authUserId: actor.authUserId, epoch: 1, requestId: 'disable',
    disabledAtMs: at * 1000, sequence: 1 });
  assert.equal((await f.send(f.event(completed, f.session))).code, 'stripe_recorded_suppressed');
  assert.equal(f.observe().status, 'unavailable');
  assert.equal(f.service().lifecycle().purge('disable', actor.accountId).reason, 'pending_external');
  assert.deepEqual(f.db.prepare('SELECT reason,state FROM stripe_web_cancellations').all(),
    [{ reason: 'suppressed', state: 'pending_external' }]);
});

const cancellation = (f: ReturnType<typeof fixture>) => f.db.prepare(`SELECT s.status,s.revoked,c.state
  FROM stripe_web_subscriptions s LEFT JOIN stripe_web_cancellations c USING(namespace,subscription_id)`).get();
const deletes = (f: ReturnType<typeof fixture>) => f.calls.filter(call => call.startsWith('DELETE')).length;

test('a stale subscription read cannot roll back a paid renewal or turn an old refund into a cancellation', async t => {
  const f = fixture(t);
  await f.bind();
  const stale = { ...f.subscription };
  const { nextInvoice } = f.renew();
  assert.equal((await f.send(f.event('invoice.paid', nextInvoice, 2))).code, 'stripe_event_applied');
  const renewed = f.observe().entitlement;
  assert.equal(renewed?.active, true);
  const update = f.event(updated, f.subscription, 3);
  f.responses['subscriptions/sub_one'] = stale;
  assert.equal((await f.send(update)).code, 'stripe_subscription_unverified');
  assert.equal(f.db.prepare('SELECT period_start FROM stripe_web_subscriptions').pluck().get(), f.subscription.current_period_start);
  assert.deepEqual(f.observe().entitlement, renewed);
  Object.assign(f.charge, { refunded: true, amount_refunded: 2000 });
  const refund = f.event('charge.refunded', f.charge, 4);
  assert.equal((await f.send(refund)).code, 'stripe_refund_period_unknown');
  f.responses['subscriptions/sub_one'] = f.subscription;
  assert.equal((await f.send(refund)).code, 'stripe_historical_refund');
  assert.equal((await f.send(update)).code, 'stripe_event_applied');
  await f.service().sendCancellations();
  assert.deepEqual(f.observe().entitlement, renewed);
  assert.equal(deletes(f), 0);
});

test('an old refund waits for a current read when the renewal has not been seen locally', async t => {
  const f = fixture(t);
  await f.bind();
  const stale = { ...f.subscription };
  f.renew();
  Object.assign(f.charge, { refunded: true, amount_refunded: 2000 });
  const refund = f.event('charge.refunded', f.charge, 2, { created: f.state.now });
  f.responses['subscriptions/sub_one'] = stale;
  assert.equal((await f.send(refund)).code, 'stripe_refund_period_unknown');
  assert.deepEqual(cancellation(f), { status: 'active', revoked: 0, state: null });
  f.responses['subscriptions/sub_one'] = f.subscription;
  assert.equal((await f.send(refund)).code, 'stripe_historical_refund');
  assert.equal(f.observe().entitlement?.active, true);
});

test('a refund revocation is requalified before DELETE and still cancels when it predates the renewal', async t => {
  for (const predates of [false, true]) {
    const f = fixture(t);
    await f.bind();
    Object.assign(f.charge, { refunded: true, amount_refunded: 2000 });
    // The second case resets billing early, so the stale read still looks like a current period.
    const created = predates ? at : at + 1800;
    assert.equal((await f.send(f.event('charge.refunded', f.charge, 2, { created }))).code, 'stripe_revoked');
    const { nextCharge } = f.renew();
    if (!predates) f.subscription.current_period_start = created;
    Object.assign(nextCharge, { refunded: false, amount_refunded: 0 });
    await f.service().sendCancellations();
    assert.equal(deletes(f), Number(predates));
    assert.deepEqual(cancellation(f), predates ? { status: 'canceled', revoked: 1, state: 'canceled' }
      : { status: 'active', revoked: 1, state: 'unknown' });
  }
});

test('a refund found by recovery still cancels after a failed DELETE and a renewal, without any event', async t => {
  const f = fixture(t);
  await f.checkout();
  f.finish();
  Object.assign(f.charge, { refunded: true, amount_refunded: 2000 });
  await assert.rejects(f.resume(), { code: 'stripe_checkout_closed' });
  const succeed = f.state.cancel;
  f.state.cancel = () => new Response(null, { status: 503 });
  await f.service().sendCancellations();
  assert.deepEqual(cancellation(f), { status: 'active', revoked: 1, state: 'unknown' });
  const { nextCharge } = f.renew();
  Object.assign(nextCharge, { refunded: false, amount_refunded: 0 });
  f.state.cancel = succeed;
  await f.service().sendCancellations();
  assert.deepEqual(cancellation(f), { status: 'canceled', revoked: 1, state: 'canceled' });
  assert.deepEqual(f.db.prepare('SELECT * FROM stripe_web_events').all(), []);
});

test('an old refund after a renewal waits for a current read even when the local clock runs behind', async t => {
  const f = fixture(t);
  await f.bind();
  const stale = { ...f.subscription };
  f.renew();
  const renewedAt = f.state.now;
  f.state.now -= 5;
  Object.assign(f.charge, { refunded: true, amount_refunded: 2000 });
  const refund = f.event('charge.refunded', f.charge, 2, { created: renewedAt });
  f.responses['subscriptions/sub_one'] = stale;
  assert.equal((await f.send(refund)).code, 'stripe_refund_period_unknown');
  assert.deepEqual(cancellation(f), { status: 'active', revoked: 0, state: null });
  f.state.now = renewedAt;
  f.responses['subscriptions/sub_one'] = f.subscription;
  assert.equal((await f.send(refund)).code, 'stripe_historical_refund');
  assert.equal(f.observe().entitlement?.active, true);
});

test('a webhook cannot confirm a cancellation from a subscription with a different creation time', async t => {
  const f = fixture(t);
  await f.bind();
  await f.send(f.event('charge.dispute.closed', lostDispute, 2));
  const before = cancellation(f);
  const mismatched = { ...f.subscription, status: 'canceled', created: f.subscription.created + 60 };
  f.responses['subscriptions/sub_one'] = mismatched;
  const deleted = f.event('customer.subscription.deleted', mismatched, 3);
  assert.equal((await f.send(deleted)).code, 'stripe_subscription_unverified');
  assert.deepEqual(cancellation(f), before);
  f.responses['subscriptions/sub_one'] = { ...f.subscription, status: 'canceled' };
  assert.equal((await f.send(deleted)).code, 'stripe_event_applied');
  assert.deepEqual(cancellation(f), { status: 'canceled', revoked: 1, state: 'canceled' });
});

test('a failed dispute lookup withholds access but the same winning event restores it on redelivery', async t => {
  const f = fixture(t);
  await f.bind();
  const won = { ...lostDispute, status: 'won' };
  f.charge.disputed = true;
  await f.send(f.event('charge.dispute.created', { ...won, status: 'needs_response' }, 2));
  const path = 'disputes?charge=ch_one';
  f.responses[path] = { object: 'list', has_more: false, data: [won] };
  f.state.fail = path;
  const raw = f.event('charge.dispute.closed', won, 3, { created: at + 1 });
  assert.equal((await f.send(raw)).code, 'stripe_dispute_unknown');
  assert.equal(f.observe().entitlement, null);
  assert.equal(f.observe().evidence.eventHighWater, at);
  f.state.fail = '';
  assert.equal((await f.send(raw)).code, 'stripe_restored');
  assert.equal(f.observe().entitlement?.active, true);
  assert.equal((await f.send(raw)).code, 'stripe_event_replay');
});

test('a completion with a failed dispute lookup binds without access and stays retryable', async t => {
  const f = fixture(t);
  await f.checkout();
  f.finish();
  f.charge.disputed = true;
  const path = 'disputes?charge=ch_one';
  f.responses[path] = { object: 'list', has_more: false, data: [{ ...lostDispute, status: 'won' }] };
  f.state.fail = path;
  const raw = f.event(completed, f.session);
  assert.equal((await f.send(raw)).code, 'stripe_dispute_unknown');
  assert.equal(f.observe().entitlement, null);
  assert.equal(f.observe().evidence.eventHighWater, null);
  f.state.fail = '';
  assert.equal((await f.send(raw)).code, 'stripe_event_applied');
  assert.equal(f.observe().entitlement?.active, true);
});

test('resume closes a checkout whose first payment expired, without access or a completion webhook', async t => {
  const f = fixture(t);
  await f.checkout();
  f.finish();
  f.session.payment_status = 'unpaid';
  f.subscription.status = 'incomplete';
  await assert.rejects(f.resume(), { code: 'stripe_checkout_pending' });
  f.subscription.status = 'incomplete_expired';
  f.state.now += 86_400;
  f.session.payment_status = 'paid';
  await assert.rejects(f.resume(), { code: 'stripe_checkout_pending' });
  assert.deepEqual(f.reservations(), [{ state: 'pending', session_id: 'cs_test_one' }]);
  f.session.payment_status = 'unpaid';
  await assert.rejects(f.resume(), { code: 'stripe_checkout_closed' });
  assert.deepEqual(f.reservations(), [{ state: 'completed', session_id: 'cs_test_one' }]);
  assert.equal(f.observe().entitlement?.active, false);
  const late = f.event(completed, f.session);
  Object.assign(f.session, { id: 'cs_test_two', status: 'open', subscription: null, customer: null, invoice: null,
    url: 'https://checkout.stripe.com/c/pay/cs_test_two' });
  await f.service().checkout(actor, monthly, 'request2');
  assert.equal(f.posts.length, 2);
  f.responses['checkout/sessions/cs_test_one'] = JSON.parse(late.toString()).data.object;
  assert.equal((await f.send(late)).code, 'stripe_event_applied');
  assert.equal(f.observe().entitlement?.active, false);
});

test('an expired first payment ends cancellation polling without a DELETE and keeps its own status', async t => {
  for (const webhook of [true, false]) {
    const f = fixture(t);
    await f.checkout();
    f.finish();
    f.session.payment_status = 'unpaid';
    f.subscription.status = 'incomplete';
    assert.equal((await f.send(f.event(completed, f.session))).code, 'stripe_event_applied');
    f.disabled.set(actor.accountId, { accountId: actor.accountId, authUserId: actor.authUserId, epoch: 1, requestId: 'disable',
      disabledAtMs: at * 1000, sequence: 1 });
    f.service().lifecycle().suppress(actor.accountId, 1);
    f.subscription.status = 'incomplete_expired';
    if (webhook) await f.send(f.event(updated, f.subscription, 2));
    await f.service().sendCancellations();
    const before = f.calls.length;
    assert.deepEqual(cancellation(f), { status: 'incomplete_expired', revoked: 0, state: 'canceled' });
    await f.service().sendCancellations();
    assert.equal(f.calls.length, before);
    assert.equal(deletes(f), 0);
  }
});
