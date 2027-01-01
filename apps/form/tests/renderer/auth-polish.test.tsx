// Auth and phone polish: one status per sign-in screen, field-level messages on the email form, the code cells and the
// "request in progress" notice. Everything renders AuthFlow against synthetic ports and a synthetic transport; nothing
// here reaches a network, and no screen reader or Reduce Motion setting is exercised.
import React from 'react';
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
import { ApiError } from '../../src/api/client';
import type { Capabilities } from '../../src/api/domain';
import { FormResources } from '../../src/api/resources';
import { FormTransport } from '../../src/api/transport';
import { AuthFlow, type AuthVariant } from '../../src/features/auth/AuthFlow';
import type { IdentityPorts, PhoneAuthPort, PhoneChallenge } from '../../src/features/contract';
import { COPY } from '../../src/features/shared/copy';
import { TextScaleOverride } from '../../src/variants/a/theme';

const json = (value: unknown, status = 200, headers = {}) => new Response(JSON.stringify(value), { status, headers });
const pendingCleanup: (() => void)[] = [];
function deferred<T>(fallback: () => T) {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((done, fail) => { resolve = done; reject = fail; });
  pendingCleanup.push(() => resolve(fallback()));
  return { promise, resolve, reject };
}

function capabilitiesWith(phone: 'unconfigured' | 'configured_unverified'): Capabilities {
  return {
    authentication: {
      emailPassword: { status: 'configured', registration: 'allowlist', passwordRecovery: 'unconfigured' },
      google: { status: 'unconfigured' }, apple: { status: 'unconfigured' }, phone: { status: phone },
      session: { transport: 'bearer', expiresInSeconds: 3600 },
    },
    transcription: { grok: { status: 'unconfigured' }, appleOnDevice: { status: 'unconfigured' } },
    purchases: { apple: { status: 'unconfigured' }, chargesEnabled: false },
    promos: { status: 'unconfigured', chargesEnabled: false },
  };
}
const noProviders = capabilitiesWith('unconfigured');
const withPhone = capabilitiesWith('configured_unverified');

type EmailReply = () => Response;
function resourcesFor(signIn: EmailReply = () => json({}, 200, { 'set-auth-token': 'synthetic-session' })) {
  const requests: string[] = [];
  const api = new FormTransport('https://form.renderer.invalid', {
    async load() { return null; }, async save() {}, async clear() {},
  }, async (url) => {
    const path = new URL(String(url)).pathname;
    requests.push(path);
    if (path === '/api/auth/sign-in/email' || path === '/api/auth/sign-up/email') return signIn();
    throw new Error(`Unexpected synthetic request: ${path}`);
  });
  return { resources: new FormResources(api), requests };
}

type Mount = {
  capabilities?: Capabilities | null; capabilitiesFailed?: boolean; notice?: string | null; variant?: AuthVariant;
  identity?: IdentityPorts; signIn?: EmailReply; onAuthenticated?: () => void;
  /** The text scale. Standard (1) by default: the test renderer's own scale is already Large. */
  fontScale?: number;
};
async function mount(options: Mount = {}) {
  const { resources, requests } = resourcesFor(options.signIn);
  const view = await render(
    <TextScaleOverride fontScale={options.fontScale ?? 1}>
      <AuthFlow resources={resources} capabilities={options.capabilities === undefined ? noProviders : options.capabilities}
        capabilitiesFailed={options.capabilitiesFailed} identity={options.identity} notice={options.notice ?? null}
        variant={options.variant} onBack={options.variant ? jest.fn() : undefined}
        onAuthenticated={options.onAuthenticated ?? jest.fn()} onRetryCapabilities={jest.fn()} />
    </TextScaleOverride>,
  );
  return { ...view, requests };
}

type PhoneScript = {
  challenge?: (number: string) => Promise<PhoneChallenge>;
  verify?: (code: string) => Promise<unknown>;
};
function challengeFor(number: string): PhoneChallenge {
  return {
    challengeId: '00000000-0000-4000-8000-000000000001', phoneNumber: number, status: 'pending',
    expiresAt: new Date(Date.now() + 600_000).toISOString(), resendAfter: new Date(Date.now() + 30_000).toISOString(),
  };
}
function phoneIdentity(script: PhoneScript = {}) {
  const calls = { challenge: [] as string[], verify: [] as string[] };
  const port: PhoneAuthPort & { dispose(): void } = {
    challenge: async (number) => { calls.challenge.push(number); return script.challenge ? script.challenge(number) : challengeFor(number); },
    resend: async (challenge) => challenge,
    verify: async (_challenge, code) => { calls.verify.push(code); return script.verify ? script.verify(code) : undefined; },
    dispose() {},
  };
  const identity: IdentityPorts = { phoneFactory: () => port };
  return { identity, calls };
}

const enter = (id: string, value: string) => fireEvent.changeText(screen.getByTestId(`${id}-input`), value);

async function reachCodeStep(number = '(202) 555-0101') {
  await fireEvent.press(await screen.findByTestId('a-signin-phone'));
  await enter('a-phone-field', number);
  await fireEvent.press(screen.getByRole('button', { name: 'Text me a code' }));
  await screen.findByTestId('a-otp-field');
}

beforeEach(() => {
  jest.spyOn(Haptics, 'notificationAsync').mockResolvedValue(undefined);
  jest.spyOn(Haptics, 'impactAsync').mockResolvedValue(undefined);
  jest.spyOn(Haptics, 'selectionAsync').mockResolvedValue(undefined);
});
afterEach(async () => {
  await cleanup();
  pendingCleanup.splice(0).forEach((finish) => finish());
});

/* ---------------- sign-in: one status ---------------- */

test('a failed capabilities load is the one status, with Try again, and email stays available', async () => {
  await mount({ capabilities: null, capabilitiesFailed: true, notice: 'You were signed out.' });
  expect(screen.getAllByTestId('a-signin-error')).toHaveLength(1);
  expect(screen.getByText(COPY.network)).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
  expect(screen.queryByTestId('a-signin-notice')).toBeNull();
  expect(screen.queryByTestId('a-signin-pending')).toBeNull();
  expect(screen.getByTestId('a-signin-email')).toBeTruthy();
});

test('with no word on why capabilities are missing, a null load still counts as failed', async () => {
  await mount({ capabilities: null });
  expect(screen.getByTestId('a-signin-error')).toBeTruthy();
});

test('while capabilities are still loading nothing is said about providers and email is available', async () => {
  await mount({ capabilities: null, capabilitiesFailed: false });
  expect(screen.queryByTestId('a-signin-error')).toBeNull();
  expect(screen.queryByTestId('a-signin-pending')).toBeNull();
  expect(screen.queryByText(COPY.providersPending)).toBeNull();
  expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
  expect(screen.getByTestId('a-signin-email')).toBeTruthy();
});

test('loaded capabilities with no usable provider show the pending status once', async () => {
  await mount({ capabilities: noProviders });
  expect(screen.getAllByTestId('a-signin-pending')).toHaveLength(1);
  expect(screen.getByText(COPY.providersPending)).toBeTruthy();
  expect(screen.queryByTestId('a-signin-error')).toBeNull();
});

test('the shell notice outranks providers pending, and stays hidden once the person has gone to email and back', async () => {
  await mount({ notice: 'You were signed out.' });
  expect(screen.getAllByTestId('a-signin-notice')).toHaveLength(1);
  expect(screen.queryByTestId('a-signin-pending')).toBeNull();

  await fireEvent.press(screen.getByTestId('a-signin-email'));
  await screen.findByTestId('screen-email');
  await fireEvent.press(screen.getByTestId('a-back'));
  await screen.findByTestId('screen-sign-in');
  expect(screen.queryByTestId('a-signin-notice')).toBeNull();
  expect(screen.getAllByTestId('a-signin-pending')).toHaveLength(1);
});

/* ---------------- email form ---------------- */

async function openEmail(options: Mount = {}) {
  const view = await mount(options);
  await fireEvent.press(screen.getByTestId('a-signin-email'));
  await screen.findByTestId('a-email-title');
  return view;
}

async function fillAndSubmit() {
  await enter('a-email-field', 'rowan@example.com');
  await enter('a-password-field', 'not-the-password');
  await fireEvent.press(screen.getByTestId('a-email-submit'));
}

test('a rejected sign-in speaks at the password field, once, and editing the email clears it', async () => {
  const error = jest.mocked(Haptics.notificationAsync);
  await openEmail({ signIn: () => json({ error: { code: 'invalid_credentials', message: 'no' } }, 401) });
  await fillAndSubmit();
  const message = await screen.findByTestId('a-password-field-error');
  expect(message).toBeTruthy();
  expect(screen.getAllByText(COPY.invalidCredentials)).toHaveLength(1);
  expect(screen.queryByTestId('a-email-error')).toBeNull();
  expect(error).toHaveBeenCalledWith(Haptics.NotificationFeedbackType.Error);

  await enter('a-email-field', 'rowan@example.org');
  expect(screen.queryByTestId('a-password-field-error')).toBeNull();
  expect(screen.queryByText(COPY.invalidCredentials)).toBeNull();
});

test('editing the password also clears a rejected sign-in', async () => {
  await openEmail({ signIn: () => json({ error: { code: 'invalid_credentials', message: 'no' } }, 401) });
  await fillAndSubmit();
  await screen.findByTestId('a-password-field-error');
  await enter('a-password-field', 'another-attempt');
  expect(screen.queryByTestId('a-password-field-error')).toBeNull();
});

test('a server failure is an inline status above Sign in and puts no message on a field', async () => {
  const error = jest.mocked(Haptics.notificationAsync);
  await openEmail({ signIn: () => json({ error: { code: 'unavailable', message: 'down' } }, 503) });
  await fillAndSubmit();
  await screen.findByTestId('a-email-error');
  expect(screen.getByText(COPY.network)).toBeTruthy();
  expect(screen.queryByTestId('a-password-field-error')).toBeNull();
  expect(error).not.toHaveBeenCalled();
});

test('creating an account counts the password up to 12 and flags a short one once the person moves on', async () => {
  await openEmail({ variant: 'save-plan', capabilities: noProviders });
  expect(screen.getByTestId('a-password-hint')).toBeTruthy();
  expect(screen.getByText('At least 12 characters. A passphrase works well.')).toBeTruthy();
  await enter('a-password-field', 'abcde');
  expect(screen.getByText('5 of 12 characters')).toBeTruthy();
  expect(screen.queryByTestId('a-password-field-error')).toBeNull();
  await enter('a-password-field', 'x'.repeat(12));
  expect(screen.getByText('12 or more characters.')).toBeTruthy();
});

test('a blank first name is flagged once the person has moved on to the email field, and not before', async () => {
  await openEmail({ variant: 'save-plan' });
  expect(screen.queryByTestId('a-name-field-error')).toBeNull();
  await enter('a-email-field', 'r');
  expect(screen.getByTestId('a-name-field-error')).toBeTruthy();
  await enter('a-name-field', 'Rowan');
  expect(screen.queryByTestId('a-name-field-error')).toBeNull();
});

test('an email with no @ is flagged only after something is typed, and fixing it clears the message', async () => {
  await openEmail();
  expect(screen.queryByTestId('a-email-field-error')).toBeNull();
  await enter('a-email-field', 'rowan');
  await enter('a-password-field', 'p');
  expect(screen.getByTestId('a-email-field-error')).toBeTruthy();
  await enter('a-email-field', 'rowan@example.com');
  expect(screen.queryByTestId('a-email-field-error')).toBeNull();
});

test('switching between creating an account and signing in keeps the same screen and its title', async () => {
  await openEmail();
  expect(String(screen.getByTestId('a-email-title').props.children)).toBe('Sign in with email');
  await fireEvent.press(screen.getByTestId('a-email-mode'));
  await waitFor(() => expect(String(screen.getByTestId('a-email-title').props.children)).toBe('Create your account'));
  expect(screen.getAllByTestId('screen-email')).toHaveLength(1);
});

/* ---------------- phone ---------------- */

test('the number step says which number will be texted once it is valid', async () => {
  const { identity } = phoneIdentity();
  await mount({ capabilities: withPhone, identity });
  await fireEvent.press(await screen.findByTestId('a-signin-phone'));
  expect(screen.queryByTestId('a-phone-echo')).toBeNull();
  await enter('a-phone-field', '20255501');
  expect(screen.queryByTestId('a-phone-echo')).toBeNull();
  await enter('a-phone-field', '2025550101');
  expect(screen.getByText('We’ll text (202) 555-0101.')).toBeTruthy();
});

test('the code field has no native length limit, reports its digits to a screen reader and cleans a pasted message', async () => {
  const { identity } = phoneIdentity();
  await mount({ capabilities: withPhone, identity });
  await reachCodeStep();
  const field = () => screen.getByTestId('a-otp-field-input');
  expect(field().props.maxLength).toBeUndefined();
  expect(field().props.accessibilityLabel).toBe('6-digit code');
  expect(field().props.accessibilityValue).toEqual({ text: '0 of 6 digits entered' });

  await enter('a-otp-field', '123');
  expect(field().props.accessibilityValue).toEqual({ text: '3 of 6 digits entered' });

  await enter('a-otp-field', 'Your Form code is 123456');
  expect(field().props.value).toBe('123456');
  expect(field().props.accessibilityValue).toEqual({ text: '6 of 6 digits entered' });

  await enter('a-otp-field', '1234567890123');
  expect(field().props.value).toBe('1234567890');
  expect(field().props.accessibilityValue).toEqual({ text: '10 of 10 digits entered' });
});

test('at Large text the cells give way to one labelled field with the same id, no length limit and its own error', async () => {
  const rejected = new ApiError(400, 'invalid_phone_code', 'That code is not right.');
  const { identity } = phoneIdentity({ verify: async () => { throw rejected; } });
  await mount({ capabilities: withPhone, identity, fontScale: 2 });
  await reachCodeStep();
  const field = () => screen.getByTestId('a-otp-field-input');
  expect(field().props.maxLength).toBeUndefined();
  expect(field().props.keyboardType).toBe('number-pad');
  expect(field().props.textContentType).toBe('oneTimeCode');
  await enter('a-otp-field', 'Your Form code is 123456');
  expect(field().props.value).toBe('123456');
  await fireEvent.press(screen.getByRole('button', { name: 'Verify' }));
  await screen.findByTestId('a-otp-field-error');
  expect(screen.getAllByText('That code is not right.')).toHaveLength(1);
});

test('a rejected code shows one message at the cells, not in the status slot, and the haptic is an error', async () => {
  const error = jest.mocked(Haptics.notificationAsync);
  const rejected = new ApiError(400, 'invalid_phone_code', 'That code is not right.');
  const { identity, calls } = phoneIdentity({ verify: async () => { throw rejected; } });
  await mount({ capabilities: withPhone, identity });
  await reachCodeStep();
  await enter('a-otp-field', '123456');
  await fireEvent.press(screen.getByRole('button', { name: 'Verify' }));
  await screen.findByTestId('a-otp-field-error');
  expect(calls.verify).toEqual(['123456']);
  expect(screen.getAllByText('That code is not right.')).toHaveLength(1);
  expect(screen.queryByTestId('a-phone-error')).toBeNull();
  expect(error).toHaveBeenCalledWith(Haptics.NotificationFeedbackType.Error);
});

test('a code that verifies signs in with a success haptic and no message', async () => {
  const success = jest.mocked(Haptics.notificationAsync);
  const done = jest.fn();
  const { identity } = phoneIdentity();
  await mount({ capabilities: withPhone, identity, onAuthenticated: done });
  await reachCodeStep();
  await enter('a-otp-field', '123456');
  await fireEvent.press(screen.getByRole('button', { name: 'Verify' }));
  await waitFor(() => expect(done).toHaveBeenCalledTimes(1));
  expect(success).toHaveBeenCalledWith(Haptics.NotificationFeedbackType.Success);
  expect(screen.queryByTestId('a-otp-field-error')).toBeNull();
  expect(screen.queryByTestId('a-phone-error')).toBeNull();
});

test('going Back while a code is being checked says a request is in progress once and cannot start another', async () => {
  const check = deferred<unknown>(() => undefined);
  const { identity, calls } = phoneIdentity({ verify: () => check.promise });
  await mount({ capabilities: withPhone, identity });
  await reachCodeStep();
  await enter('a-otp-field', '123456');
  await fireEvent.press(screen.getByRole('button', { name: 'Verify' }));
  await waitFor(() => expect(calls.verify).toHaveLength(1));
  // The step's own request is shown on its own button, never as a status.
  expect(screen.queryByTestId('a-phone-error')).toBeNull();

  await fireEvent.press(screen.getByTestId('a-back'));
  await screen.findByTestId('screen-phone-number');
  expect(screen.getAllByText('A phone request is in progress.')).toHaveLength(1);
  const send = screen.getByRole('button', { name: 'Text me a code', disabled: true });
  expect(send).toBeTruthy();
  expect(send.props.accessibilityState?.busy).not.toBe(true);
  expect(screen.getAllByTestId('a-phone-error')).toHaveLength(1);
});

test('a request the step started shows on its own button and not as a status', async () => {
  const send = deferred<PhoneChallenge>(() => challengeFor('+12025550101'));
  const { identity, calls } = phoneIdentity({ challenge: () => send.promise });
  await mount({ capabilities: withPhone, identity });
  await fireEvent.press(await screen.findByTestId('a-signin-phone'));
  await enter('a-phone-field', '(202) 555-0101');
  await fireEvent.press(screen.getByRole('button', { name: 'Text me a code' }));
  await waitFor(() => expect(calls.challenge).toHaveLength(1));
  expect(screen.queryByText('A phone request is in progress.')).toBeNull();
  expect(screen.queryByTestId('a-phone-error')).toBeNull();
});
