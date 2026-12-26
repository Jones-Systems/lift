import React from 'react';
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo, StyleSheet } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import type { Account } from '../../src/api/domain';
import { FormResources } from '../../src/api/resources';
import { FormTransport } from '../../src/api/transport';
import { FormRuntime } from '../../src/FormRuntime';
import { renderMembership } from '../../src/membership/MembershipHost';
import { SettingsSlot } from '../../src/settings';
import { testHome } from './testHome';

// Where the back labels and Settings rows lead, through the real shell and Settings.
const origin = 'https://form.renderer.invalid';
const json = (value: unknown) => new Response(JSON.stringify(value), { status: 200 });

beforeEach(() => { jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false); });
afterEach(async () => { await cleanup(); });

async function openSettings({ top = 0, membership = false, purchases = 'configured_unverified' as 'unconfigured' | 'configured_unverified' } = {}) {
  const account: Account = {
    accountId: 'synthetic', appAccountToken: 'synthetic-token',
    onboarding: { revision: 1, step: 'review', answers: {}, preferences: {}, status: 'completed', completedAt: null },
    profile: { revision: 4, name: 'Rowan', age: 40, heightCm: null, weightKg: null, trainingBackground: 'new',
      trainingContext: '', injuryHistory: '', goals: ['stronger'] },
    preferences: { revision: 7, appMode: 'basic', mascot: 'none', animationStyle: 'short', loadUnit: 'kg', heightUnit: 'cm',
      coachVoice: 'direct', communication: 'concise', trainingDaysPerWeek: 3, sessionMinutes: 35,
      equipment: ['dumbbells'], remindersEnabled: false },
  };
  const api = new FormTransport(origin, {
    async load() { return JSON.stringify({ version: 1, baseURL: origin, token: 'synthetic' }); }, async save() {}, async clear() {},
  }, async (url) => {
    switch (new URL(String(url)).pathname) {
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
      case '/v1/entitlements': return json({ accountId: account.accountId, appAccountToken: account.appAccountToken,
        grants: [], active: [], purchases: { status: purchases, environment: 'Sandbox', chargesEnabled: false,
          verification: 'apple_jws_offline', onlineCertificateRevocation: false } });
      case '/v1/plans': case '/v1/exercises': return json({ items: [] });
      default: throw new Error(`Unexpected synthetic request: ${String(url)}`);
    }
  });
  await render(<SafeAreaInsetsContext.Provider value={{ top, left: 0, right: 0, bottom: 0 }}>
    <FormRuntime resources={new FormResources(api)} renderSettings={ctx => <SettingsSlot {...ctx} />}
      renderMembership={membership ? renderMembership : undefined} renderHome={testHome} />
  </SafeAreaInsetsContext.Provider>);
  await fireEvent.press(await screen.findByTestId('a-account-entry'));
  await screen.findByTestId('screen-settings');
}

const press = async (id: string) => { await fireEvent.press(await screen.findByTestId(id)); };
const back = async (to: string) => { await fireEvent.press(screen.getByLabelText(`Back to ${to}`)); };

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
