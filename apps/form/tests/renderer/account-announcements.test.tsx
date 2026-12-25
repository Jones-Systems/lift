import React from 'react';
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo } from 'react-native';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { SignedOutRecovery } from '../../src/account-lifecycle/SignedOutRecovery';
import type { CredentialsPort } from '../../src/api/credentials';
import { loadNativeSignInButtons } from '../../src/features/auth/NativeSignInButtons';
import { ChangeEmailScreen } from '../../src/features/credentials/change-email/ChangeEmailScreen';
import { ChangePasswordScreen } from '../../src/features/credentials/change-password/ChangePasswordScreen';
import * as lifecycle from '../../src/integration/lifecycleSession';

jest.mock('expo', () => ({ ...jest.requireActual<object>('expo'), requireNativeView: () => 'FormGoogleSignIn' }));
jest.mock('expo-apple-authentication', () => ({
  isAvailableAsync: async () => true, AppleAuthenticationButton: 'AppleAuthenticationButton',
  AppleAuthenticationButtonType: { SIGN_IN: 0 }, AppleAuthenticationButtonStyle: { WHITE_OUTLINE: 1 },
}));
jest.mock('../../src/native/googleSignIn', () => ({ googleSignInAvailable: () => true }));

// VoiceOver on iPhone says only what is announced: React Native does nothing there with accessibilityLiveRegion.
let said: string[];
beforeEach(() => {
  said = [];
  jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(text => { said.push(text); });
});
afterEach(async () => { await cleanup(); });

type Outcome = Awaited<ReturnType<CredentialsPort['changePassword']>>;
const saved = { status: 'saved' } as Outcome;
const unknown = { status: 'unknown', issue: { code: 'network_unavailable', status: 0, effectUnknown: true } } as Outcome;
const credentials = (outcome: Outcome) => ({
  isCurrent: () => true, dispose() {}, changePassword: async () => outcome, requestEmailChange: async () => saved, changeEmail: async () => outcome,
}) as unknown as CredentialsPort;
const shared = { readSettings: async () => null, onBack() {}, onDone() {}, leaving: false, leaveNotice: null };
const type = (id: string, value: string) => fireEvent.changeText(screen.getByTestId(`${id}-input`), value);
const press = (id: string) => fireEvent.press(screen.getByTestId(id));

test.each([
  [saved, 'Password changed'],
  [unknown, 'We don’t know if your password changed'],
])('changing a password says the result aloud (%#)', async (outcome, result) => {
  await render(<ChangePasswordScreen {...shared} credentials={credentials(outcome)} />);
  await type('a-password-current', 'Synthetic old password');
  await type('a-password-new', 'Synthetic new password');
  await type('a-password-confirm', 'Synthetic new password');
  expect(said).toEqual([]);
  await press('a-password-submit');
  expect(screen.getByText(result)).toBeTruthy();
  expect(said).toEqual([result]);
});

test.each([
  [saved, 'Email changed'],
  [unknown, 'We don’t know if your email changed'],
])('changing an email says the result aloud (%#)', async (outcome, result) => {
  await render(<ChangeEmailScreen {...shared} currentEmail="old@synthetic.invalid" credentials={credentials(outcome)} />);
  await type('a-email-change-address', 'new@synthetic.invalid');
  await type('a-email-change-password', 'Synthetic password');
  await press('a-email-change-send');
  await type('a-email-change-code', '12345678');
  said.length = 0;
  await press('a-email-change-confirm');
  expect(screen.getByText(result)).toBeTruthy();
  expect(said).toEqual([result]);
});

test('looking up a deletion request says that it is looking, and when the visit has ended', async () => {
  let current = true, answer!: (value: null) => void;
  jest.spyOn(lifecycle, 'openSignedOutLifecycleRecovery').mockImplementation(() => new Promise(resolve => { answer = resolve; }));
  const props = { api: { baseURL: 'https://form.renderer.invalid', captureAuthContext: () => ({ isCurrent: () => true }) },
    isCurrent: () => current, sessionKey: 'synthetic', onBack() {} };
  const view = await render(<SignedOutRecovery {...props} />);
  await type('lifecycle-request-id', 'synthetic-request');
  await press('lifecycle-open-request');
  expect(said).toEqual(['Looking for the saved request on this device…']);
  await act(async () => { answer(null); });
  current = false;
  await view.rerender(<SignedOutRecovery {...props} />);
  expect(said.at(-1)).toBe('Return to sign in and open deletion status again.');
});

test('the Apple and Google buttons say which one Form is waiting for', async () => {
  const Buttons = (await loadNativeSignInButtons())!;
  const view = await render(<Buttons active={null} onPress={() => {}} />);
  expect(said).toEqual([]);
  await view.rerender(<Buttons active="apple" onPress={() => {}} />);
  expect(said).toEqual(['Waiting for Apple…']);
});
