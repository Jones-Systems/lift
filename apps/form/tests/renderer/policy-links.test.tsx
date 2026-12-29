import React from 'react';
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { Linking, StyleSheet } from 'react-native';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { buildConfig } from '../../src/api/client';
import { FormTransport } from '../../src/api/transport';
import { FormResources } from '../../src/api/resources';
import type { Account } from '../../src/api/domain';
import type { SettingsSlotContext } from '../../src/features/contract';
import { AuthFlow } from '../../src/features/auth/AuthFlow';
import { policyLinks } from '../../src/features/shared/policyLinks';
import { SettingsScreen } from '../../src/settings/SettingsScreen';

jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: { name: 'Form', slug: 'form', extra: {} } } }));

const site = 'https://form.example';
const extra = buildConfig!.extra!;
const openURL = jest.spyOn(Linking, 'openURL');
beforeEach(() => { delete extra.siteUrl; openURL.mockReset().mockResolvedValue(true); });
afterEach(async () => { await cleanup(); });

const resources = new FormResources(new FormTransport('https://form.renderer.invalid',
  { load: async () => null, save: async () => {}, clear: async () => {} }));
const signIn = () => render(<AuthFlow resources={resources} capabilities={null} notice={null}
  onAuthenticated={() => {}} onRetryCapabilities={() => {}} />);

async function privacySettings() {
  const account: Account = { accountId: 'synthetic', appAccountToken: 'synthetic-token',
    onboarding: { revision: 1, step: 'review', answers: {}, preferences: {}, status: 'completed', completedAt: null },
    profile: { revision: 1, name: 'Synthetic', age: null, heightCm: null, weightKg: null,
      trainingBackground: 'returning', injuryHistory: '', goals: ['strength'] },
    preferences: { revision: 1, appMode: 'basic', mascot: 'none', animationStyle: 'short', loadUnit: 'kg', heightUnit: 'cm',
      coachVoice: 'direct', communication: 'detailed', trainingDaysPerWeek: 3, sessionMinutes: 30,
      equipment: ['dumbbell'], remindersEnabled: false } };
  const unused = async () => { throw new Error('Unexpected settings request'); };
  const context = { account, appMode: 'basic', resources, settings: null, capabilities: null, entitlements: null,
    sessionKey: 'synthetic', isCurrentSession: () => true, savePreferences: unused, saveProfile: unused, signOut: unused,
    openAccess() {}, openPlans() {}, openAccount() {}, close() {}, reload: async () => {} } as unknown as SettingsSlotContext;
  await render(<SettingsScreen {...context} />);
  await fireEvent.press(screen.getByRole('button', { name: /^Privacy & data/ }));
  expect(screen.getByTestId('screen-settings-privacy')).toBeTruthy();
}

test('only a configured https site address produces links', () => {
  const config = (siteUrl?: unknown) => ({ name: 'Form', slug: 'form', extra: { siteUrl } });
  for (const value of [undefined, '', 7, 'http://form.example', 'javascript:alert(1)']) expect(policyLinks(config(value))).toBeNull();
  expect(policyLinks(config(`${site}/`))).toEqual({
    privacy: `${site}/privacy/`, terms: `${site}/terms/`, support: `${site}/support/` });
});

test('sign-in claims no agreement when there is no address to open', async () => {
  await signIn();
  expect(screen.getByTestId('screen-sign-in')).toBeTruthy();
  expect(screen.queryByText(/By continuing/)).toBeNull();
  expect(screen.queryByRole('link')).toBeNull();
});

test('both names in the sign-in sentence open their page, and a failure is shown until the next try', async () => {
  extra.siteUrl = site;
  await signIn();
  expect(screen.getByTestId('a-signin-consent')).toHaveTextContent(/^By continuing you agree to the\s*Terms\s*and\s*Privacy Policy\.$/);
  for (const name of ['Terms', 'Privacy Policy']) {
    const link = screen.getByRole('link', { name });
    expect(StyleSheet.flatten(link.props.style).minHeight).toBeGreaterThanOrEqual(44);
    expect(StyleSheet.flatten(link.props.style).minWidth).toBeGreaterThanOrEqual(44);
  }
  await fireEvent.press(screen.getByRole('link', { name: 'Terms' }));
  expect(openURL).toHaveBeenLastCalledWith(`${site}/terms/`);
  openURL.mockRejectedValueOnce(new Error('synthetic'));
  await fireEvent.press(screen.getByRole('link', { name: 'Privacy Policy' }));
  expect(openURL).toHaveBeenLastCalledWith(`${site}/privacy/`);
  expect(await screen.findByText('Couldn’t open this link. Please try again.')).toBeTruthy();
  await fireEvent.press(screen.getByRole('link', { name: 'Privacy Policy' }));
  expect(screen.queryByText('Couldn’t open this link. Please try again.')).toBeNull();
});

test('Settings, Privacy & data lists the three pages only when there is an address', async () => {
  await privacySettings();
  expect(screen.queryByText('Policies and help')).toBeNull();
  expect(screen.queryByTestId('a-row-privacy-policy')).toBeNull();
  await cleanup();

  extra.siteUrl = site;
  await privacySettings();
  for (const [name, path] of [['Privacy Policy', 'privacy'], ['Terms', 'terms'], ['Get help', 'support']]) {
    await fireEvent.press(screen.getByRole('button', { name }));
    expect(openURL).toHaveBeenLastCalledWith(`${site}/${path}/`);
  }
});
