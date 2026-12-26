import assert from 'node:assert/strict';
import test from 'node:test';
import { offerPreview } from '../live/browser/auth-billing.mjs';
import { createTransport } from '../live/browser/transport.mjs';
import { billingPage } from '../live/src/auth-billing-pages.mjs';

const path = '/v1/me/plus-preview';
const eligible = { accountId: 'tester', eligible: true, skipped: false };
const skipped = { ...eligible, skipped: true };
const grant = { entitlement: 'form_plus', source: 'preview', environment: 'zero_charge', active: true, expiresAt: null };
const access = { accountId: 'tester', active: ['form_plus'], grants: [grant] };

async function setup(...responses) {
  const calls = [], accepted = [], button = {}, message = {};
  const panel = {
    isConnected: true, hidden: true,
    querySelector: (selector) => ({ '#skip-payment': button, '#preview-status': message })[selector],
  };
  const client = createTransport({
    fetchImpl: async (url, init) => {
      calls.push({ url, ...init });
      const next = await responses.shift();
      return next instanceof Response ? next : Response.json(next);
    },
  });
  const offered = await offerPreview(client, 'tester', panel, (value) => accepted.push(value));
  return { calls, accepted, button, message, panel, client, offered };
}

test('pricing and account keep Skip outside the renewal form and hidden by default', () => {
  for (const page of [billingPage(true), billingPage(false)]) {
    assert.match(page, /id="checkout"[\s\S]*?name="consent" required[\s\S]*?<\/form>\s*<div id="preview"[^>]* hidden>/);
    assert.match(page, /<button type="button"[^>]+id="skip-payment"[^>]*>Skip payment<\/button>/);
  }
});

test('unknown, disabled, different and previously activated accounts never get an actionable Skip', async () => {
  for (const response of [new Response(null, { status: 404 }), null, {}, { ...eligible, eligible: false },
    { ...eligible, eligible: 'true' }, { ...eligible, accountId: 'other' }, skipped]) {
    const state = await setup(response);
    assert.equal(state.offered, false);
    assert.equal(state.panel.hidden, true);
    assert.equal(state.button.onclick, undefined);
    assert.equal(state.calls.length, 1);
  }
});

test('one tap confirms account-bound access without sending payment or calling checkout', async () => {
  const { calls, accepted, button, panel } = await setup(eligible, skipped, access);
  assert.equal(panel.hidden, false);
  await Promise.all([button.onclick(), button.onclick()]);
  assert.deepEqual(calls.map(c => [c.method, c.url]), [['GET', path], ['POST', path], ['GET', '/v1/entitlements']]);
  assert.deepEqual(JSON.parse(calls[1].body), { accountId: 'tester' });
  assert.ok(calls[1].headers.get('Idempotency-Key'));
  assert.deepEqual(accepted, [access]);
});

test('Skip only confirms an active zero-charge Form Plus preview even with mixed grants', async () => {
  const other = { ...grant, source: 'promo' };
  for (const grants of [[], [null], [other], [{ ...grant, active: false }], [{ ...grant, environment: 'sandbox' }],
    [{ ...grant, entitlement: 'other' }], [{ ...grant, expiresAt: '2027-01-01' }]]) {
    const state = await setup(eligible, skipped, { ...access, grants });
    await state.button.onclick();
    assert.deepEqual(state.accepted, []);
    assert.equal(state.button.disabled, false);
  }
  const mixed = { ...access, grants: [other, grant] };
  const state = await setup(eligible, skipped, mixed);
  await state.button.onclick();
  assert.deepEqual(state.accepted, [mixed]);
});

test('a failed confirmation keeps the same request key and requires a fresh entitlement', async () => {
  const { calls, accepted, button, message } = await setup(eligible, skipped, { ...access, active: [] }, skipped, access);
  await button.onclick();
  assert.deepEqual(accepted, []);
  assert.match(message.textContent, /Could not confirm/);
  assert.equal(button.disabled, false);
  await button.onclick();
  assert.equal(calls[1].headers.get('Idempotency-Key'), calls[3].headers.get('Idempotency-Key'));
  assert.deepEqual(accepted, [access]);
});

test('switching accounts or leaving during confirmation prevents continuation', async () => {
  for (const leave of [state => state.client.invalidate(), state => { state.panel.isConnected = false; }]) {
    const pending = Promise.withResolvers();
    const state = await setup(eligible, pending.promise, access);
    const task = state.button.onclick();
    leave(state);
    pending.resolve(skipped);
    await task;
    assert.equal(state.calls.length, 2);
    assert.deepEqual(state.accepted, []);
  }
  for (const replies of [[{ ...skipped, accountId: 'other' }], [skipped, { ...access, accountId: 'other' }]]) {
    const state = await setup(eligible, ...replies);
    await state.button.onclick();
    assert.deepEqual(state.accepted, []);
  }
});

test('the live membership form allows plan review and Skip without billing or consent', async (t) => {
  const { session } = await import('../live/browser/session.mjs');
  const { api } = await import('../live/browser/transport.mjs');
  const checkout = { setAttribute(key, value) { this[key] = value; } };
  const form = { elements: { plan: { value: 'monthly' }, consent: { checked: false } }, querySelector: () => checkout };
  const button = {}, message = {}, terms = {}, availability = {};
  const panel = { isConnected: true, hidden: true, querySelector: key => key === '#skip-payment' ? button : message };
  const nodes = { '#preview': panel, '#checkout': form, '#availability': availability, '#terms': terms };
  const calls = [], destinations = [];
  t.mock.method(session, 'refresh', async () => ({ accountId: 'tester' }));
  t.mock.method(api, 'get', async url => {
    calls.push(url);
    if (url === path) return eligible;
    if (url !== '/v1/entitlements') throw new Error('unexpected request');
    return calls.length === 1 ? { ...access, active: [], grants: [], purchases: { status: 'unconfigured' } } : access;
  });
  t.mock.method(api, 'post', async (url, body) => {
    calls.push(url);
    assert.deepEqual(body, { accountId: 'tester' });
    return skipped;
  });
  globalThis.document = { querySelector: key => nodes[key] };
  globalThis.location = { replace: url => destinations.push(url) };
  t.after(() => { delete globalThis.document; delete globalThis.location; });
  await import('../live/browser/auth-billing.mjs?show-preview');
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(panel.hidden, false);
  assert.match(terms.textContent, /Standard price is \$20\.00/);
  form.elements.plan.value = 'yearly';
  form.onchange();
  assert.match(terms.textContent, /Standard price is \$150\.00/);
  assert.equal(checkout['aria-disabled'], 'true');
  assert.equal(form.elements.consent.checked, false);
  await button.onclick();
  assert.deepEqual(calls, ['/v1/entitlements', path, path, '/v1/entitlements']);
  assert.deepEqual(destinations, ['/app/']);
  assert.equal(panel.hidden, true);
});

test('Skip reopens the original gated workspace once and ignores late replies after departure', async (t) => {
  const { billing } = await import('../live/browser/auth-billing.mjs');
  const { api } = await import('../live/browser/transport.mjs');
  const page = new EventTarget(), button = {}, message = {};
  const panel = { isConnected: true, hidden: true, querySelector: key => key === '#skip-payment' ? button : message };
  const form = { elements: { plan: { value: 'monthly' }, consent: {} }, querySelector: () => ({ setAttribute() {} }) };
  const nodes = { '#preview': panel, '#checkout': form, '#availability': {}, '#terms': {} };
  globalThis.document = Object.assign(page, { querySelector: key => nodes[key] });
  globalThis.addEventListener = page.addEventListener.bind(page);
  const replaced = [];
  globalThis.location = { pathname: '/studio/', replace: url => replaced.push(url) };
  t.after(() => { delete globalThis.document; delete globalThis.location; delete globalThis.addEventListener; });
  let reply;
  t.mock.method(api, 'get', async url => url === path ? eligible : access);
  t.mock.method(api, 'post', () => reply.promise);
  for (const depart of [false, true]) {
    const controller = new AbortController();
    const resumes = [];
    panel.hidden = true;
    button.disabled = false;
    reply = Promise.withResolvers();
    try {
      await billing({ member: { accountId: 'tester' }, signal: controller.signal,
        access: { accountId: 'tester', active: [], grants: [], purchases: { status: 'unconfigured' } },
        onActive: () => resumes.push(location.pathname) });
      assert.equal(panel.hidden, false);
      const confirmation = button.onclick();
      if (depart) controller.abort();
      reply.resolve(skipped);
      await confirmation;
      assert.deepEqual(resumes, depart ? [] : ['/studio/']);
      assert.deepEqual(replaced, []);
    } finally {
      controller.abort();
    }
  }
});
