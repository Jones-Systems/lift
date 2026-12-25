import React from 'react';
import { afterEach, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';
import type { Account, Entitlements } from '../../src/api/domain';
import { FormResources } from '../../src/api/resources';
import { FormTransport } from '../../src/api/transport';
import type { FeatureSlotContext } from '../../src/features/contract';
import { MembershipHost, renderMembership, type MembershipConfiguration } from '../../src/membership/MembershipHost';
import * as runtime from '../../src/native/runtime';
import type { FormStoreKitNative, StoreKitProduct, StoreKitProof } from '../../src/native/storeKit.types';

jest.mock('expo-crypto', () => ({
  ...jest.requireActual<typeof import('expo-crypto')>('expo-crypto'),
  randomUUID: () => require('node:crypto').randomUUID(),
  CryptoDigestAlgorithm: { SHA256: 'sha256' },
  digestStringAsync: async (algorithm: string, value: string) => require('node:crypto').createHash(algorithm).update(value).digest('hex'),
}));

const mockDevice = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'device-only',
  isAvailableAsync: async () => true,
  getItemAsync: async (key: string) => mockDevice.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => { mockDevice.set(key, value); },
  deleteItemAsync: async (key: string) => { mockDevice.delete(key); },
}));

afterEach(async () => { await cleanup(); mockDevice.clear(); });

const origin = 'https://form.renderer.invalid';
const accountId = '11111111-1111-4111-8111-111111111111';
const account: Account = {
  accountId, appAccountToken: accountId,
  onboarding: { revision: 1, step: 'review', answers: {}, preferences: {}, status: 'completed', completedAt: null },
  profile: { revision: 1, name: 'Synthetic', age: null, heightCm: null, weightKg: null, trainingBackground: null,
    injuryHistory: '', goals: [] },
  preferences: { revision: 1, appMode: 'basic', mascot: 'none', animationStyle: 'short', loadUnit: 'kg', heightUnit: 'cm',
    coachVoice: 'direct', communication: 'concise', trainingDaysPerWeek: 3, sessionMinutes: 30,
    equipment: [], remindersEnabled: false },
};
const monthly: StoreKitProduct = {
  id: 'synthetic.month', displayName: 'Monthly', description: 'Monthly access', type: 'autoRenewable',
  price: '12.30', currencyCode: 'EUR', displayPrice: '12,30 €', subscriptionPeriod: 'month', displayPeriod: '1 mois',
};
const yearly: StoreKitProduct = {
  ...monthly, id: 'synthetic.year', displayName: 'Annual', description: 'Yearly access',
  price: '99', displayPrice: '99 €', subscriptionPeriod: 'year', displayPeriod: '1 an',
};
const config: MembershipConfiguration = {
  environment: 'Sandbox', plans: [{ productId: monthly.id, period: 'month' }, { productId: yearly.id, period: 'year' }],
  privacyURL: origin + '/privacy', termsURL: origin + '/terms',
};
const bundleId = 'invalid.example.synthetic';
const allowed = { accountId, environment: 'Sandbox', bundleId, allowed: true, productIds: [monthly.id, yearly.id] };
type Reservation = { productId: string; requestId: string };
const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status });
const press = (id: string) => fireEvent.press(screen.getByTestId(id));
const subscribe = () => press('membership-purchase');
const check = () => press('membership-check');
const button = () => screen.getByTestId('membership-purchase');

async function mount(configuration: MembershipConfiguration | null = config) {
  const entitlements: Entitlements = {
    accountId, appAccountToken: accountId, active: [], grants: [],
    purchases: { status: 'configured_unverified', environment: 'Sandbox', chargesEnabled: false,
      verification: 'apple_jws_offline', onlineCertificateRevocation: false },
  };
  const state = { products: [yearly, monthly], eligibility: async () => json(allowed),
    reserve: async (body: Reservation) => json({ ...body, accountId, status: 'reserved' }),
    dispatch: async (body: Reservation) => json({ ...body, accountId, status: 'dispatched' }) };
  const events: string[] = [];
  const authorizations: (string | null)[] = [];
  const commandKeys: (string | null)[] = [];
  const commands: { request: string; authorization: string | null; body: unknown }[] = [];
  const purchases: string[][] = [];
  let token = 'synthetic-session';
  const api = new FormTransport(origin, {
    async load() { return JSON.stringify({ version: 1, baseURL: origin, token }); },
    async save() {}, async clear() {},
  }, async (url, init) => {
    const request = init?.method + ' ' + new URL(String(url)).pathname;
    if (request === 'GET /v1/me') return json(account);
    events.push(request);
    if (request.startsWith('POST /v1/purchases/apple/')) {
      const headers = new Headers(init?.headers);
      commandKeys.push(headers.get('Idempotency-Key'));
      commands.push({ request, authorization: headers.get('Authorization'), body: JSON.parse(String(init?.body)) });
    }
    switch (request) {
      case 'GET /v1/entitlements': return json(entitlements);
      case 'GET /v1/purchases/apple/eligibility':
        authorizations.push(new Headers(init?.headers).get('Authorization'));
        return state.eligibility();
      case 'POST /v1/purchases/apple/reserve': return state.reserve(JSON.parse(String(init?.body)));
      case 'POST /v1/purchases/apple/dispatch': return state.dispatch(JSON.parse(String(init?.body)));
      case 'POST /v1/purchases/apple/recover':
        state.eligibility = async () => json(allowed);
        return json({ ...JSON.parse(String(init?.body)), accountId, status: 'cancelled' });
      case 'POST /v1/purchases/apple/cancel':
        return json({ ...JSON.parse(String(init?.body)), accountId, status: 'cancelled' });
      case 'POST /v1/purchases/apple/restore': return json({ status: 'reconciled' });
      case 'POST /v1/purchases/apple/verify': {
        entitlements.active = ['form_plus'];
        const grant = { id: 'synthetic-grant', source: 'apple', sourceId: '42', environment: 'Sandbox', entitlement: 'form_plus',
          active: true, grantedAt: '2026-01-01T00:00:00Z', expiresAt: null };
        entitlements.grants = [grant];
        return json({ status: 'delivered', accountId, transactionId: '42', productId: yearly.id, serverDeliveryId: 'delivery' });
      }
      default: throw new Error('Unexpected request ' + request);
    }
  });
  expect(await api.restore()).toBe(true);
  let emit!: (proof: StoreKitProof) => void;
  const empty = async () => ({ transactions: [], truncated: false });
  const native: FormStoreKitNative = {
    async availability() { return { available: true, reason: 'available', configured: true, environment: 'Sandbox', bundleId }; },
    async configure() { return { configured: true }; },
    addListener(name, listener) {
      if (name === 'onTransaction') emit = listener as typeof emit;
      return { remove() {} };
    },
    async startObserving() { events.push('observe'); return { observing: true }; },
    async stopObserving() { return { observing: false }; },
    unfinishedTransactions: empty, currentEntitlements: empty,
    async restore() { events.push('restore'); return empty(); },
    async products() { events.push('products'); return { products: state.products, missingProductIds: [] }; },
    async purchase(productId, token) {
      purchases.push([productId, token]);
      return { status: 'pending', productId };
    },
    async acknowledgeServerDelivery(transactionId, _proof, serverDeliveryId) {
      events.push('finish');
      return { finished: true, transactionId, serverDeliveryId };
    },
  };
  const bind = jest.spyOn(runtime, 'bindFormNativeModule').mockReturnValue({ module: native });
  const listeners = new Set<(value: AppStateStatus) => void>();
  jest.spyOn(AppState, 'addEventListener').mockImplementation((type, listener) => {
    if (type === 'change') listeners.add(listener);
    return { remove() { listeners.delete(listener); } };
  });
  let ctx: FeatureSlotContext = { account, appMode: 'basic', resources: new FormResources(api),
    sessionGeneration: 'signed-in', isCurrentSession: () => true, close() {} };
  const onEntitlements = jest.fn();
  const host = (open: boolean) => (
    <MembershipHost ctx={ctx} configuration={configuration} onEntitlements={onEntitlements}>
      {open ? renderMembership(ctx) : null}
    </MembershipHost>
  );
  const view = await render(host(true));
  if (configuration) await screen.findByRole('button', { name: /Subscribe in Sandbox/, disabled: false });
  return { api, bind, state, events, entitlements, purchases, authorizations, commands, commandKeys, onEntitlements,
    signInAgain: async () => {
      token = 'synthetic-new-session';
      expect(await api.restore()).toBe(true);
      ctx = { ...ctx, sessionGeneration: 'signed-in-again' };
      await view.rerender(host(true));
    },
    leave: () => view.rerender(host(false)),
    resume: () => act(async () => { listeners.forEach(listener => { listener('background'); listener('active'); }); }),
    approved: () => emit({ environment: 'Sandbox', transactionId: '42', originalTransactionId: '42', productId: yearly.id,
      productType: 'autoRenewable', appAccountToken: accountId, purchaseDateMs: Date.now(), expirationDateMs: null, revocationDateMs: null,
      localVerification: 'verified', productAllowed: true, jwsRepresentation: 'synthetic-proof', source: 'update' }) };
}

test('unconfigured membership never binds StoreKit or requests eligibility', async () => {
  const f = await mount(null);
  expect(screen.queryByTestId('membership-purchase')).toBeNull();
  expect(f.bind).not.toHaveBeenCalled();
  expect(f.events).toEqual([]);
});

test('a pending checkout blocks the tap despite empty grants, while restore and explicit recheck still work', async () => {
  const f = await mount();
  f.state.eligibility = async () => json({ ...allowed, allowed: false });
  await subscribe();
  expect(f.authorizations).toEqual(['Bearer synthetic-session', 'Bearer synthetic-session']);
  expect(button().props.accessibilityState.disabled).toBe(true);
  expect(button().props.accessibilityLabel).toContain('pending checkout');
  await press('membership-restore');
  expect(f.events).toContain('restore');
  expect(button().props.accessibilityState.disabled).toBe(true);
  f.state.eligibility = async () => json(allowed);
  await check();
  expect(button().props.accessibilityState.disabled).toBe(false);
  expect(f.purchases).toEqual([]);
});

test('a competing checkout between eligibility and reserve blocks StoreKit without cancelling the other attempt', async () => {
  const f = await mount();
  f.state.reserve = async () => json({ error: { code: 'apple_purchase_blocked' } }, 409);
  await subscribe();
  expect(button().props.accessibilityState.disabled).toBe(true);
  expect(button().props.accessibilityLabel).toContain('pending checkout');
  expect(f.commands.map(call => call.request)).toEqual(['POST /v1/purchases/apple/reserve']);
  expect(f.purchases).toEqual([]);
});

test('mismatched, malformed or unavailable eligibility never authorizes a purchase', async () => {
  const f = await mount();
  for (const reply of [{ ...allowed, accountId: 'other' }, { ...allowed, environment: 'sandbox' },
    { ...allowed, bundleId: undefined }, { ...allowed, bundleId: 'invalid.example.other' }, { ...allowed, bundleId: null },
    { ...allowed, environment: 'Production' }, { ...allowed, allowed: 'true' }, { allowed: true },
    { ...allowed, productIds: undefined }, { ...allowed, productIds: [monthly.id, 1] },
    { ...allowed, productIds: [monthly.id, monthly.id] }, { ...allowed, productIds: ['bad/product'] },
    { ...allowed, status: 'unknown' }]) {
    f.state.eligibility = async () => json(reply);
    await check();
    expect(button().props.accessibilityState.disabled).toBe(true);
    expect(screen.getByText(/couldn’t confirm whether this account can subscribe/)).toBeTruthy();
  }
  // A field added by a newer server is not a malformed answer.
  f.state.eligibility = async () => json({ ...allowed, addedLater: 1 });
  await check();
  expect(button().props.accessibilityState.disabled).toBe(false);
  f.state.eligibility = async () => json({ error: { message: 'private server detail' } }, 503);
  await subscribe();
  expect(button().props.accessibilityState.disabled).toBe(true);
  expect(screen.queryByText(/private server detail/)).toBeNull();
  expect(f.purchases).toEqual([]);
});

test('only the intersection of displayed, native and server plans can be selected or reserved', async () => {
  const f = await mount();
  await press('membership-plan-' + yearly.id);
  f.state.products = [monthly, yearly, { ...monthly, id: 'synthetic.other' }];
  f.state.eligibility = async () => json({ ...allowed, productIds: ['synthetic.other', monthly.id] });
  await subscribe();
  expect(screen.getByText(/offer changed/)).toBeTruthy();
  expect(screen.queryByTestId('membership-plan-' + yearly.id)).toBeNull();
  expect(button().props.accessibilityLabel).toContain('12,30 € / 1 mois');
  expect(f.commands).toEqual([]);
  f.state.eligibility = async () => json({ ...allowed, productIds: ['synthetic.other'] });
  await subscribe();
  expect(screen.queryByTestId('membership-purchase')).toBeNull();
  expect(f.commands).toEqual([]);
  expect(f.purchases).toEqual([]);
});

test('a refreshed account token mismatch or newly active web membership stops an otherwise eligible offer', async () => {
  const f = await mount();
  f.entitlements.appAccountToken = '22222222-2222-4222-8222-222222222222';
  await subscribe();
  expect(screen.getByText(/Sign in again before subscribing/)).toBeTruthy();
  expect(button().props.accessibilityState.disabled).toBe(true);
  f.entitlements.appAccountToken = accountId;
  await check();
  f.entitlements.active = ['form_plus'];
  f.entitlements.grants = [{ id: 'c'.repeat(64), source: 'stripe', environment: 'test', entitlement: 'form_plus',
    active: true, grantedAt: '2026-01-01T00:00:00.000Z', expiresAt: '2027-01-01T00:00:00.000Z' }];
  await subscribe();
  expect(screen.getByText('Form Plus is active on this account.')).toBeTruthy();
  expect(screen.queryByTestId('membership-purchase')).toBeNull();
  expect(f.purchases).toEqual([]);
});

test('changed display requires review and a mismatched native period cannot substitute another plan', async () => {
  const f = await mount();
  expect(button().props.accessibilityLabel).toContain('12,30 € / 1 mois');
  f.state.products = [{ ...monthly, displayPeriod: '1 month' }, yearly];
  await subscribe();
  expect(screen.getByText(/offer changed/)).toBeTruthy();
  expect(button().props.accessibilityLabel).toContain('12,30 € / 1 month');
  f.state.products = [{ ...monthly, subscriptionPeriod: 'year', displayPeriod: '1 month' }, yearly];
  await subscribe();
  expect(button().props.accessibilityLabel).toContain('99 € / 1 an');
  expect(f.purchases).toEqual([]);
});

test('the selected offer is refreshed by ID and a pending approval finishes after leaving the screen', async () => {
  const f = await mount();
  await press('membership-plan-' + yearly.id);
  f.state.products = [monthly, yearly];
  await subscribe();
  expect(f.events.slice(-5)).toEqual(['GET /v1/entitlements', 'products', 'GET /v1/purchases/apple/eligibility',
    'POST /v1/purchases/apple/reserve', 'POST /v1/purchases/apple/dispatch']);
  expect(f.commands).toEqual([
    { request: 'POST /v1/purchases/apple/reserve', authorization: 'Bearer synthetic-session',
      body: { productId: yearly.id, requestId: expect.stringMatching(/^[0-9a-f-]{36}$/) } },
    { ...f.commands[0], request: 'POST /v1/purchases/apple/dispatch' },
  ]);
  expect(f.purchases).toEqual([[yearly.id, accountId]]);
  expect(button().props.accessibilityState.disabled).toBe(true);
  await press('membership-restore');
  expect(f.events.slice(-3)).toEqual(['restore', 'POST /v1/purchases/apple/restore', 'GET /v1/entitlements']);
  expect(f.commands[2]).toEqual({ request: 'POST /v1/purchases/apple/restore', authorization: 'Bearer synthetic-session', body: {} });
  expect(button().props.accessibilityState.disabled).toBe(true);
  await check();
  expect(screen.getByText(/Waiting for Apple/)).toBeTruthy();
  await f.leave();
  await act(async () => { f.approved(); });
  await waitFor(() => expect(f.onEntitlements).toHaveBeenLastCalledWith(expect.objectContaining({ active: ['form_plus'] })));
  expect(f.events.slice(-3)).toEqual(['POST /v1/purchases/apple/verify', 'finish', 'GET /v1/entitlements']);
  expect(f.purchases).toHaveLength(1);
});

const interruptions = ['leave', 'resume', 'replace session', 'receive transaction'] as const;
test.each(interruptions)('an outstanding eligibility check cannot buy after %s', async action => {
  const f = await mount();
  let release!: (response: Response) => void;
  const pending = new Promise<Response>(resolve => { release = resolve; });
  f.state.eligibility = () => pending;
  try {
    await subscribe();
    await waitFor(() => expect(f.authorizations).toHaveLength(2));
    expect(button().props.accessibilityState.disabled).toBe(true);
    if (action === 'leave') await f.leave();
    if (action === 'resume') await f.resume();
    if (action === 'replace session') await f.api.restore();
    if (action === 'receive transaction') f.approved();
  } finally {
    await act(async () => { release(json(allowed)); });
  }
  if (action === 'receive transaction') await waitFor(() => expect(f.events).toContain('finish'));
  expect(f.events).not.toContain('POST /v1/purchases/apple/reserve');
  expect(f.purchases).toEqual([]);
});

const delayedCommands = (['reserve', 'dispatch'] as const).flatMap(step => interruptions.map(action => ({ step, action })));
test.each(delayedCommands)('a delayed $step response cannot buy after $action', async ({ step, action }) => {
  const f = await mount();
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  const reply = f.state[step];
  const count = step === 'reserve' ? 1 : 2;
  f.state[step] = async body => { await pending; return reply(body); };
  try {
    await subscribe();
    await waitFor(() => expect(f.commands).toHaveLength(count));
    expect(f.purchases).toEqual([]);
    expect(button().props.accessibilityState.disabled).toBe(true);
    if (action === 'leave') await f.leave();
    if (action === 'resume') await f.resume();
    if (action === 'replace session') await f.api.restore();
    if (action === 'receive transaction') f.approved();
  } finally {
    await act(async () => { release(); });
  }
  if (action === 'replace session') expect(f.commands).toHaveLength(count);
  else {
    await waitFor(() => expect(f.commands[count]).toEqual({ ...f.commands[0], request: 'POST /v1/purchases/apple/cancel' }));
    if (action === 'receive transaction') await waitFor(() => expect(f.events).toContain('finish'));
  }
  expect(f.purchases).toEqual([]);
});

test('Check again uses the replacement sign-in and original proof only for an interrupted pre-StoreKit dispatch', async () => {
  const f = await mount();
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  const dispatch = f.state.dispatch;
  f.state.dispatch = async body => { await pending; return dispatch(body); };
  try {
    await subscribe();
    await waitFor(() => expect(f.commands).toHaveLength(2));
    f.state.eligibility = async () => json({ ...allowed, allowed: false });
    await f.signInAgain();
    await waitFor(() => expect(button().props.accessibilityLabel).toContain('pending checkout'));
    await f.resume();
    expect(f.commands).toHaveLength(2);
    expect(mockDevice.size).toBe(1);
    await check();
    await waitFor(() => expect(button().props.accessibilityState.disabled).toBe(false));
  } finally {
    await act(async () => { release(); });
  }
  expect(f.commands[2]).toEqual({ request: 'POST /v1/purchases/apple/recover',
    authorization: 'Bearer synthetic-new-session', body: f.commands[0].body });
  expect(f.commandKeys).toEqual([null, expect.stringMatching(/^[a-f0-9-]{36}$/), f.commandKeys[1]]);
  expect(f.commandKeys[1]).not.toBe((f.commands[0].body as Reservation).requestId);
  expect(f.events.at(-1)).toEqual('GET /v1/purchases/apple/eligibility');
  expect(mockDevice.size).toBe(0);
  expect(f.purchases).toEqual([]);
});
