import React from 'react';
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo, StyleSheet } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { Account, Entitlements } from '../../src/api/domain';
import * as client from '../../src/api/client';
import { FormResources } from '../../src/api/resources';
import { FormTransport } from '../../src/api/transport';
import { FormRuntime } from '../../src/FormRuntime';
import { membershipSlots, renderMembership } from '../../src/membership/MembershipHost';
import * as runtime from '../../src/native/runtime';
import { SettingsSlot } from '../../src/settings';
import { testHome } from './testHome';

jest.mock('expo-crypto', () => ({
  ...jest.requireActual<typeof import('expo-crypto')>('expo-crypto'),
  randomUUID: () => require('node:crypto').randomUUID(),
}));

// Where the back labels and Settings rows lead, through the real shell and Settings.
const origin = 'https://form.renderer.invalid';
const json = (value: unknown) => new Response(JSON.stringify(value), { status: 200 });
const accountId = '11111111-1111-4111-8111-111111111111';
const approved = { accountId, eligible: true, skipped: false };
const skipped = { ...approved, skipped: true };
const grant = { id: 'preview-grant', source: 'preview', environment: 'zero_charge', entitlement: 'form_plus',
  active: true, grantedAt: '2026-01-01T00:00:00.000Z', expiresAt: null };
type Access = Pick<Entitlements, 'grants' | 'active'>;
const active: Access = { grants: [grant], active: ['form_plus'] };

beforeEach(() => { jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false); });
afterEach(async () => { await cleanup(); jest.restoreAllMocks(); });

async function openApp({ top = 0, membership = false, purchases = 'configured_unverified', preview, initialAccess }: {
  top?: number; membership?: boolean; purchases?: 'unconfigured' | 'configured_unverified';
  preview?: () => Response; initialAccess?: Access;
} = {}) {
  const account: Account = {
    accountId, appAccountToken: accountId,
    onboarding: { revision: 1, step: 'review', answers: {}, preferences: {}, status: 'completed', completedAt: null },
    profile: { revision: 4, name: 'Rowan', age: 40, heightCm: null, weightKg: null, trainingBackground: 'new',
      trainingContext: '', injuryHistory: '', goals: ['stronger'] },
    preferences: { revision: 7, appMode: 'basic', mascot: 'none', animationStyle: 'short', loadUnit: 'kg', heightUnit: 'cm',
      coachVoice: 'direct', communication: 'concise', trainingDaysPerWeek: 3, sessionMinutes: 35,
      equipment: ['dumbbells'], remindersEnabled: false },
  };
  const calls: { method: string; authorization: string | null; key: string | null; body: unknown }[] = [];
  const server = { access: initialAccess ?? { grants: [], active: [] },
    submit: async () => json(skipped), calls, apple: [] as string[] };
  const api = new FormTransport(origin, {
    async load() { return JSON.stringify({ version: 1, baseURL: origin, token: 'synthetic' }); }, async save() {}, async clear() {},
  }, async (url, init) => {
    const path = new URL(String(url)).pathname;
    if (path.startsWith('/v1/purchases/')) server.apple.push(path);
    switch (path) {
      case '/api/auth/get-session': return json({ session: { id: 'synthetic-session', token: 'synthetic', userId: account.accountId,
        expiresAt: new Date(Date.now() + 3_600_000).toISOString() }, user: { id: account.accountId } });
      case '/v1/capabilities': return json({ authentication: {
        emailPassword: { status: 'configured', registration: 'closed', passwordRecovery: 'unconfigured' },
        apple: { status: 'unconfigured' }, google: { status: 'unconfigured' }, phone: { status: 'unconfigured' },
        session: { transport: 'bearer', expiresInSeconds: 3600 } } });
      case '/v1/me': return json(account);
      case '/v1/me/settings': return json({ accountId: account.accountId, identity: { displayName: 'Rowan',
        email: 'rowan@example.invalid', signInMethods: ['emailPassword'], displayNameSource: 'formProfile', phoneNumber: null,
        emailVerified: true }, capabilities: {}, policies: {} });
      case '/v1/me/plus-preview': {
        const headers = new Headers(init?.headers);
        calls.push({ method: init?.method ?? 'GET', authorization: headers.get('Authorization'), key: headers.get('Idempotency-Key'),
          body: init?.body ? JSON.parse(String(init.body)) : null });
        if (init?.method === 'POST') return server.submit();
        if (!preview) throw new Error('Unexpected preview request');
        return preview();
      }
      case '/v1/entitlements': return json({ accountId: account.accountId, appAccountToken: account.appAccountToken,
        ...server.access, purchases: { status: purchases, environment: 'Sandbox', chargesEnabled: false,
          verification: 'apple_jws_offline', onlineCertificateRevocation: false } });
      case '/v1/plans': case '/v1/exercises': return json({ items: [] });
      default: throw new Error(`Unexpected synthetic request: ${String(url)}`);
    }
  });
  await render(<SafeAreaInsetsContext.Provider value={{ top, left: 0, right: 0, bottom: 0 }}>
    <FormRuntime resources={new FormResources(api)} renderSettings={ctx => <SettingsSlot {...ctx} />}
      {...(preview ? membershipSlots(null) : { renderMembership: membership ? renderMembership : undefined })} renderHome={testHome} />
  </SafeAreaInsetsContext.Provider>);
  return server;
}

async function openSettings(options: Parameters<typeof openApp>[0] = {}) {
  await openApp(options);
  await fireEvent.press(await screen.findByTestId('a-account-entry'));
  await screen.findByTestId('screen-settings');
}

const press = async (id: string) => { await fireEvent.press(await screen.findByTestId(id)); };
const back = async (to: string) => { await fireEvent.press(screen.getByLabelText(`Back to ${to}`)); };

test('an eligible sign-in walks through Plus and skips payment without any store or billing configuration', async () => {
  const bind = jest.spyOn(runtime, 'bindFormNativeModule');
  const server = await openApp({ purchases: 'unconfigured', preview: () => json(approved) });
  expect(await screen.findByText('Form Plus')).toBeTruthy();
  expect(screen.queryByTestId('membership-skip')).toBeNull();
  await press('membership-continue');
  expect(screen.getByText('Payment')).toBeTruthy();
  expect(screen.getByText('No charge')).toBeTruthy();
  expect(screen.queryByTestId('membership-purchase')).toBeNull();
  expect(server.calls).toEqual([{ method: 'GET', authorization: 'Bearer synthetic', key: null, body: null }]);
  server.submit = async () => { server.access = active; return json({ ...skipped, extra: true }); };
  await fireEvent.press(screen.getByRole('button', { name: 'Skip' }));
  await press('a-account-entry');
  expect(screen.getByTestId('a-row-access')).toHaveTextContent(/Form Plus preview · No end date$/);
  expect(server.calls.slice(1)).toEqual([{ method: 'POST', authorization: 'Bearer synthetic',
    key: expect.stringMatching(/^[a-f0-9-]{36}$/i), body: { accountId } }]);
  await press('a-row-promo');
  expect(screen.getByTestId('a-access-active')).toHaveTextContent('Form access is active. You won’t be charged.');
  await press('a-see-memberships');
  await press('membership-continue');
  await press('membership-skip');
  expect(screen.getByTestId('screen-access')).toBeTruthy();
  expect(server.calls).toHaveLength(2);
  expect(server.apple).toEqual([]);
  expect(bind).not.toHaveBeenCalledWith('FormStoreKit');
});

test('returning testers land on Today and can revisit the payment step via Form access', async () => {
  const server = await openApp({ purchases: 'unconfigured', preview: () => json(skipped), initialAccess: active });
  await press('a-account-entry');
  await press('a-row-access');
  await press('membership-continue');
  await press('membership-skip');
  expect(screen.getByTestId('screen-settings')).toBeTruthy();
  expect(server.calls.map(call => call.method)).toEqual(['GET']);
});

test.each([
  () => json({ ...approved, eligible: false }), () => json({ ...approved, accountId: 'other' }),
  () => json({ ...approved, eligible: 'true' }), () => json({ ...approved, skipped: null }),
  () => new Response('{}', { status: 404 }), () => new Response('{}', { status: 503 }),
])('missing or invalid preview approval keeps the ordinary no-store Settings route (%#)', async preview => {
  await openSettings({ preview });
  expect(screen.queryByTestId('a-row-promo')).toBeNull();
  await press('a-row-access');
  expect(screen.getByTestId('screen-access')).toBeTruthy();
  expect(screen.queryByTestId('a-see-memberships')).toBeNull();
});

test('Skip needs the same approved account and its actual preview grant, even when the POST succeeds', async () => {
  const server = await openApp({ preview: () => json(approved) });
  await press('membership-continue');
  for (const reply of [{ ...skipped, accountId: 'other' }, { ...skipped, eligible: false }, approved, skipped]) {
    server.submit = async () => json(reply);
    await press('membership-skip');
    expect(await screen.findByText(/Couldn’t confirm Form Plus/)).toBeTruthy();
  }
  expect(server.calls).toHaveLength(5);
  expect(new Set(server.calls.slice(1).map(call => call.key)).size).toBe(1);
  server.access = active;
  await press('membership-skip');
  expect(await screen.findByTestId('screen-today')).toBeTruthy();
  expect(server.calls).toHaveLength(5);
});

test('leaving a payment step fences its pending reply, even after reopening it', async () => {
  const server = await openApp({ preview: () => json(approved) });
  await press('membership-continue');
  let release!: (reply: Response) => void;
  server.submit = () => new Promise(resolve => { release = resolve; });
  await press('membership-skip');
  await waitFor(() => expect(screen.getByTestId('membership-skip')).toBeDisabled());
  await back('Membership');
  await press('membership-continue');
  server.access = active;
  await act(async () => { release(json(skipped)); });
  expect(screen.getByTestId('membership-payment')).toBeTruthy();
  await back('Membership');
  await back('Today');
  await press('a-account-entry');
  expect(screen.getByTestId('a-row-access')).toHaveTextContent(/Not active$/);
});

test('Back stays below the status bar while scrolling and one press returns to the previous page', async () => {
  await openSettings({ top: 62 });
  await press('a-row-access');
  await screen.findByTestId('screen-access');
  for (const to of ['Settings', 'Today']) {
    // Padding on the content scrolls away. The viewport itself must start below the clock.
    let list = screen.getByLabelText(`Back to ${to}`).parent;
    while (list && list.type !== 'RCTScrollView') list = list.parent;
    expect(StyleSheet.flatten(list!.props.style as object)).toMatchObject({ marginTop: 62 });
    await back(to);
  }
  expect(screen.queryByTestId('screen-settings')).toBeNull();
  expect(screen.getByTestId('screen-today')).toBeTruthy();
});

test('Form access names Settings when it was opened from Settings', async () => {
  await openSettings();
  await press('a-row-access');
  await screen.findByTestId('screen-access');
  expect(screen.queryByLabelText('Back to Account')).toBeNull();
  await back('Settings');
  expect(screen.getByTestId('screen-settings')).toBeTruthy();
});

test('Privacy & data opens the body data choices page and Close returns there', async () => {
  await openSettings();
  await press('a-row-privacy');
  await press('a-body-choices-page');
  expect(screen.getByTestId('body-choices')).toBeTruthy();
  expect(screen.getByTestId('body-privacy-retainedPhotos')).toBeTruthy();
  await press('body-close');
  expect(screen.queryByTestId('body-choices')).toBeNull();
  expect(screen.getByTestId('screen-settings-privacy')).toBeTruthy();
});

test('with membership switched on, Form access offers memberships and returns from them', async () => {
  await openSettings({ membership: true });
  await press('a-row-promo');
  await press('a-see-memberships');
  expect(screen.getByTestId('screen-membership')).toBeTruthy();
  await back('Form access');
  expect(screen.getByTestId('screen-access')).toBeTruthy();
});

test('membership opened straight from Settings still returns to Settings', async () => {
  await openSettings({ membership: true });
  await press('a-row-access');
  await screen.findByTestId('screen-membership');
  await back('Settings');
  expect(screen.getByTestId('screen-settings')).toBeTruthy();
});

test('memberships are not offered with membership switched off', async () => {
  await openSettings({ membership: false });
  await press('a-row-access');
  await screen.findByTestId('screen-access');
  expect(screen.queryByTestId('a-see-memberships')).toBeNull();
});

test('memberships are not offered while the server has no purchases set up', async () => {
  await openSettings({ membership: true, purchases: 'unconfigured' });
  await press('a-row-promo');
  await screen.findByTestId('screen-access');
  expect(screen.queryByTestId('a-see-memberships')).toBeNull();
});

test('a temporary eligibility failure can recover without another sign-in or opening the store', async () => {
  let reads = 0;
  const server = await openApp({ preview: () => ++reads === 1 ? new Response('{}', { status: 503 }) : json(approved) });
  expect(await screen.findByTestId('membership-continue')).toBeTruthy();
  expect(server.calls.map(call => call.method)).toEqual(['GET', 'GET']);
  expect(server.apple).toEqual([]);
});

test('free release ignores an eligible preview and keeps Settings, manual measurements and privacy accessible', async () => {
  jest.replaceProperty(client, 'freeRelease', true);
  const service = await openApp({ preview: () => json(approved), initialAccess: active });
  await press('a-account-entry');
  await screen.findByTestId('screen-settings');
  for (const id of ['a-row-access', 'a-row-promo', 'a-row-health', 'a-row-community', 'form-build-stamp'])
    expect(screen.queryByTestId(id)).toBeNull();
  expect(screen.queryByText(/Form Plus|membership|Check training service|Redeem a code/i)).toBeNull();
  expect(service.calls).toEqual([]);
  expect(service.apple).toEqual([]);
  await press('a-row-privacy');
  expect(screen.queryByTestId('a-body-choices-page')).toBeNull();
  expect(screen.queryByTestId('a-body-scan-privacy')).toBeNull();
  expect(screen.getByTestId('a-form-check-privacy')).toBeTruthy();
  await back('Settings');
  await press('a-row-body-assessment');
  expect(screen.queryByText(/Body Scan|not available yet|Photo setup checklist/i)).toBeNull();
  await press('body-continue');
  await press('body-session-only');
  await press('body-purpose-continue');
  expect(screen.getByTestId('body-measure')).toBeTruthy();
  await back('Session');
  expect(screen.getByTestId('body-purpose')).toBeTruthy();
});
