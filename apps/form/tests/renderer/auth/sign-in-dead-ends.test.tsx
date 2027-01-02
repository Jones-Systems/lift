import React from 'react';
import { afterEach, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react-native';
import type { Capabilities } from '../../../src/api/domain';
import { FormResources } from '../../../src/api/resources';
import { FormTransport } from '../../../src/api/transport';
import { AuthFlow } from '../../../src/features/auth/AuthFlow';
import type { PhoneChallenge } from '../../../src/features/contract';
import { ApiError } from '../../../src/api/client';
import { errorCopy } from '../../../src/features/shared/copy';

let mockAppleAvailable = true;
jest.mock('expo-apple-authentication', () => ({
  isAvailableAsync: async () => mockAppleAvailable, AppleAuthenticationButton: 'AppleAuthenticationButton',
  AppleAuthenticationButtonType: { SIGN_IN: 0 }, AppleAuthenticationButtonStyle: { WHITE_OUTLINE: 1 },
}));

afterEach(async () => { await cleanup(); mockAppleAvailable = true; });

const email = 'invited@example.invalid', password = 'synthetic-pass-phrase';
const json = (value: unknown, status = 200, headers = {}) => new Response(JSON.stringify(value), { status, headers });
const capabilities = { authentication: {
  emailPassword: { status: 'configured', registration: 'allowlist', passwordRecovery: 'unconfigured' },
  apple: { status: 'unconfigured' }, google: { status: 'unconfigured' }, phone: { status: 'configured_unverified' },
  session: { transport: 'bearer', expiresInSeconds: 3600 },
} } as unknown as Capabilities;

/** The account server as the app sees it: it can keep a sign-up whose reply never arrives. */
function server(existing: Record<string, string> = {}) {
  const accounts = new Map(Object.entries(existing)), calls: string[] = [];
  let loseNext = false;
  const api = new FormTransport('https://form.renderer.invalid', { load: async () => null, save: async () => {}, clear: async () => {} },
    async (url, init) => {
      const path = new URL(String(url)).pathname, body = JSON.parse(String(init?.body ?? '{}')) as { email: string; password: string };
      calls.push(path);
      const signedIn = () => json({}, 200, { 'set-auth-token': 'synthetic-issued' });
      if (path === '/api/auth/sign-in/email') return accounts.get(body.email) === body.password ? signedIn()
        : json({ code: 'INVALID_EMAIL_OR_PASSWORD', message: 'Invalid email or password' }, 401);
      if (path !== '/api/auth/sign-up/email') throw new Error(`Unexpected synthetic request: ${path}`);
      if (accounts.has(body.email)) return json({ code: 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL', message: 'User already exists. Use another email.' }, 422);
      accounts.set(body.email, body.password);
      if (loseNext) { loseNext = false; throw new Error('Synthetic lost reply'); }
      return signedIn();
    });
  return { api, calls, loseNextReply: () => { loseNext = true; } };
}

const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));
const fill = (id: string, value: string) => fireEvent.changeText(screen.getByTestId(`${id}-input`), value);

async function openSignUp(api: FormTransport) {
  const onAuthenticated = jest.fn();
  await render(<AuthFlow resources={new FormResources(api)} capabilities={capabilities} notice={null}
    onAuthenticated={onAuthenticated} onRetryCapabilities={jest.fn()} />);
  await press('Continue with email');
  await press('Create an account');
  await fill('a-name-field', 'Synthetic');
  await fill('a-email-field', email);
  await fill('a-password-field', password);
  return onAuthenticated;
}

test('trying a sign-up again after its reply was lost lets the person into the account it made', async () => {
  const f = server();
  const onAuthenticated = await openSignUp(f.api);
  f.loseNextReply();
  await press('Create account');
  expect(screen.getByTestId('a-email-error')).toBeTruthy();
  expect(onAuthenticated).not.toHaveBeenCalled();
  await press('Create account');
  expect(screen.queryByTestId('a-email-error')).toBeNull();
  expect(onAuthenticated).toHaveBeenCalledTimes(1);
  expect(f.calls).toEqual(['/api/auth/sign-up/email', '/api/auth/sign-up/email', '/api/auth/sign-in/email']);
});

test('signing up with an email that already has an account says to sign in, not to use another email', async () => {
  const f = server({ [email]: 'a-different-password' });
  const onAuthenticated = await openSignUp(f.api);
  await press('Create account');
  expect(screen.getByText('There’s already an account with this email. Choose “I already have an account” to sign in.')).toBeTruthy();
  expect(screen.queryByText(/Use another email/)).toBeNull();
  expect(onAuthenticated).not.toHaveBeenCalled();
});

test('a refusal shows between the password and the button, where a small phone is scrolled to', async () => {
  await openSignUp(server({ [email]: 'a-different-password' }).api);
  await press('Create account');
  const page = JSON.stringify(screen.toJSON());
  const [password, refusal, button] = ['a-password-field-input', 'a-email-error', 'a-email-submit'].map(id => page.indexOf(`"testID":"${id}"`));
  expect(password).toBeGreaterThan(0);
  expect(refusal).toBeGreaterThan(password);
  expect(button).toBeGreaterThan(refusal);
});

test('the sign-up page opens at its top and keeps what was typed', async () => {
  await render(<AuthFlow resources={new FormResources(server().api)} capabilities={capabilities} notice={null}
    onAuthenticated={jest.fn()} onRetryCapabilities={jest.fn()} />);
  await press('Continue with email');
  await fill('a-email-field', email);
  // A page kept from sign-in keeps its scroll position, which hides the name box at large text sizes.
  const signIn = screen.getByTestId('screen-email');
  await press('Create an account');
  expect(screen.getByTestId('screen-email')).not.toBe(signIn);
  expect(screen.getByTestId('a-email-field-input').props.value).toBe(email);
});

const number = '+12025550101';
const challenge: PhoneChallenge = { challengeId: '00000000-0000-4000-8000-000000000001', phoneNumber: number, status: 'pending',
  expiresAt: new Date(Date.now() + 600_000).toISOString(), resendAfter: new Date(Date.now() - 1_000).toISOString() };
/** The server sends these refusals with the code as their only wording. */
const refused = (code: string, status: number) => new ApiError(status, code, code);

async function openPhone(port: { challenge?: ApiError; verify?: ApiError; resend?: ApiError }) {
  const reply = async (error?: ApiError) => { if (error) throw error; return challenge; };
  await render(<AuthFlow resources={new FormResources(server().api)} capabilities={capabilities} notice={null}
    identity={{ phoneFactory: () => ({ challenge: () => reply(port.challenge), resend: () => reply(port.resend),
      verify: async () => { await reply(port.verify); }, reset() {}, dispose() {} }) } as never}
    onAuthenticated={jest.fn()} onRetryCapabilities={jest.fn()} />);
  await press('Continue with phone number');
  await fill('a-phone-field', number);
  await press('Text me a code');
}

test.each<[string, number, RegExp]>([
  ['phone_challenge_cooldown', 429, /10 minutes/],
  ['phone_send_limit', 429, /an hour/],
  ['phone_login_unavailable', 403, /invite/],
  ['invalid_phone', 422, /Check the number/],
  ['a_refusal_added_later', 409, /Try again/],
])('asking for a code: %s is explained in words', async (code, status, words) => {
  await openPhone({ challenge: refused(code, status) });
  expect(within(screen.getByTestId('a-phone-error')).getByText(words)).toBeTruthy();
  expect(screen.queryByText(code)).toBeNull();
});

test.each<[string, number, RegExp]>([
  ['INVALID_OTP', 400, /didn’t work/],
  ['invalid_phone_code', 400, /didn’t work/],
  ['phone_attempt_limit', 429, /10 minutes/],
])('checking a code: %s is explained in words', async (code, status, words) => {
  await openPhone({ verify: code === 'INVALID_OTP' ? new ApiError(status, code, 'Invalid OTP') : refused(code, status) });
  await fill('a-otp-field', '123456');
  await press('Verify');
  expect(within(screen.getByTestId('a-phone-error')).getByText(words)).toBeTruthy();
  expect(screen.queryByText(/invalid.otp|_/i)).toBeNull();
});

test('asking for another code too often says when to try again', async () => {
  await openPhone({ resend: refused('phone_resend_limit', 429) });
  await press('Send a new code');
  expect(within(screen.getByTestId('a-phone-error')).getByText(/10 minutes/)).toBeTruthy();
});

test('closing the Facebook sheet returns to a usable sign-in page without an error', async () => {
  const attempts: { resolve(): void; reject(error: Error): void }[] = [];
  const facebook = jest.fn(() => new Promise<void>((resolve, reject) => { attempts.push({ resolve, reject }); }));
  const onAuthenticated = jest.fn();
  const configured = { status: 'configured_unverified', nativeChallenge: 'nonce-v1' };
  await render(<AuthFlow resources={new FormResources(server().api)} notice={null}
    capabilities={{ authentication: { ...capabilities.authentication, apple: configured, facebook: configured } } as unknown as Capabilities}
    identity={{ apple: async () => {}, facebook }} onAuthenticated={onAuthenticated} onRetryCapabilities={jest.fn()} />);
  const button = () => screen.getByTestId('a-signin-facebook');
  const settle = (finish: () => void) => act(async () => { finish(); });
  await screen.findByTestId('a-signin-facebook');

  await fireEvent.press(button());
  expect(screen.getByText('Waiting for Facebook…')).toBeTruthy();
  await fireEvent.press(button());
  expect(facebook).toHaveBeenCalledTimes(1);
  await settle(() => attempts[0].reject(new ApiError(0, 'ERR_REQUEST_CANCELED', 'Facebook sign-in was canceled.')));
  expect(screen.queryByText('Waiting for Facebook…')).toBeNull();
  expect(screen.queryByTestId('a-signin-error')).toBeNull();
  expect(button().props.accessibilityState).toEqual({ disabled: false, busy: false });
  expect(onAuthenticated).not.toHaveBeenCalled();

  // A real failure on the next attempt still explains itself, and does not block a third.
  await fireEvent.press(button());
  await settle(() => attempts[1].reject(new ApiError(401, 'invalid_facebook_response', 'Facebook sign-in could not be verified.')));
  expect(screen.getByText('We couldn’t confirm your Facebook sign-in. Try again, or use your email.')).toBeTruthy();
  await fireEvent.press(button());
  await settle(() => attempts[2].resolve());
  expect(screen.queryByTestId('a-signin-error')).toBeNull();
  expect(onAuthenticated).toHaveBeenCalledTimes(1);
});

test('only usable choices are named on sign-in, and offline retry stays available without build diagnostics', async () => {
  const retry = jest.fn(), props = { resources: new FormResources(server().api), notice: null,
    onAuthenticated: jest.fn(), onRetryCapabilities: retry };
  const view = await render(<AuthFlow {...props} capabilities={capabilities} />);
  expect(screen.getByRole('button', { name: 'Continue with email' })).toBeTruthy();
  expect(screen.queryByText(/Apple|Google|Facebook|phone sign-in/)).toBeNull();
  await view.rerender(<AuthFlow {...props} capabilities={null} />);
  expect(screen.queryByText(/Apple|Google|Facebook|phone sign-in|training service|Tailscale/i)).toBeNull();
  await press('Try again');
  expect(retry).toHaveBeenCalledTimes(1);
  await press('Continue with email');
  expect(screen.getByTestId('screen-email')).toBeTruthy();
});

test('only usable choices appear when the device cannot offer Apple or the server status is unknown', async () => {
  mockAppleAvailable = false;
  const props = { resources: new FormResources(server().api), identity: { apple: async () => {} }, notice: null,
    onAuthenticated: jest.fn(), onRetryCapabilities: jest.fn() };
  const available = (status: string) => ({ authentication: { ...capabilities.authentication, apple: { status } } } as Capabilities);
  const view = await render(<AuthFlow {...props} capabilities={available('verified')} />);
  expect(screen.queryByTestId('a-signin-apple')).toBeNull();
  expect(screen.getByRole('button', { name: 'Continue with email' })).toBeTruthy();
  mockAppleAvailable = true;
  await view.rerender(<AuthFlow {...props} capabilities={available('future')} />);
  expect(screen.queryByTestId('a-signin-apple')).toBeNull();
  await view.rerender(<AuthFlow {...props} capabilities={available('verified')} />);
  expect(await screen.findByTestId('a-signin-apple')).toBeTruthy();
});

/** An account server that refuses every request with the code as its only wording. */
const refusing = (code: string, status = 422) => new FormTransport('https://form.renderer.invalid',
  { load: async () => null, save: async () => {}, clear: async () => {} }, async () => json({ error: { code, message: code } }, status));
const emailCapabilities = (authentication: object) => ({ authentication: { ...capabilities.authentication, ...authentication } }) as unknown as Capabilities;

async function openEmail(api: FormTransport, create: boolean) {
  const onAuthenticated = jest.fn();
  await render(<AuthFlow resources={new FormResources(api)} notice={null} onAuthenticated={onAuthenticated} onRetryCapabilities={jest.fn()}
    capabilities={emailCapabilities({ phone: { status: 'unconfigured' } })} />);
  await press('Continue with email');
  if (create) { await press('Create an account'); await fill('a-name-field', 'Synthetic'); }
  await fill('a-password-field', password);
  return onAuthenticated;
}

test.each<[string, boolean]>([['sign-in', false], ['sign-up', true]])('%s with an incomplete email explains it at the email field', async (_, create) => {
  const onAuthenticated = await openEmail(refusing('invalid_request'), create);
  await fill('a-email-field', 'invited@');
  await press(create ? 'Create account' : 'Sign in');
  const guidance = 'Enter a full email address, like name@example.com.';
  expect(within(screen.getByTestId('a-email-field-error')).getByText(guidance)).toBeTruthy();
  expect(screen.queryByText(/invalid_request/)).toBeNull();
  expect(screen.queryByTestId('a-email-error')).toBeNull();
  expect(onAuthenticated).not.toHaveBeenCalled();
  await fill('a-email-field', email);
  expect(screen.queryByText(guidance)).toBeNull();
});

test.each<[string, boolean]>([['sign-in', false], ['sign-up', true]])('%s never shows a code the app doesn’t know', async (_, create) => {
  await openEmail(refusing('a_refusal_added_later', 409), create);
  await fill('a-email-field', email);
  await press(create ? 'Create account' : 'Sign in');
  expect(within(screen.getByTestId('a-email-error')).getByText('That didn’t work. Try again.')).toBeTruthy();
  expect(screen.queryByText(/a_refusal_added_later/)).toBeNull();
});

test('password recovery needs a full email and never shows a code', async () => {
  await render(<AuthFlow resources={new FormResources(refusing('invalid_request'))} notice={null} onAuthenticated={jest.fn()} onRetryCapabilities={jest.fn()}
    capabilities={emailCapabilities({ phone: { status: 'unconfigured' }, emailPassword: { ...capabilities.authentication.emailPassword, passwordRecovery: 'verified' } })} />);
  await press('Continue with email');
  await press('Forgot password?');
  await fill('a-reset-email-field', 'invited@');
  expect(screen.getByRole('button', { name: 'Email me a code', disabled: true })).toBeTruthy();
  await fill('a-reset-email-field', email);
  await press('Email me a code');
  expect(within(screen.getByTestId('a-reset-notice')).getByText(/Check your details and try again/)).toBeTruthy();
  expect(screen.queryByText(/invalid_request/)).toBeNull();
});

test.each(['a_refusal_added_later', 'invalid-request', 'request.refused', ''])('the shared error wording never repeats the bare code "%s"', code => {
  for (const known of [code, 'invalid_response']) expect(errorCopy(new ApiError(422, known, code))).toBe('That didn’t work. Try again.');
  expect(errorCopy(new ApiError(422, code, 'Choose a later date.'))).toBe('Choose a later date.');
});
