// Settings → Email and password through the real shell, controllers and transport. Only the server is synthetic.
import React from 'react';
import { afterEach, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo, AppState, type AppStateStatus } from 'react-native';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { FormRuntime } from '../../src/FormRuntime';
import { FormResources } from '../../src/api/resources';
import { FormTransport } from '../../src/api/transport';
import { AccountSecurityScreen } from '../../src/features/credentials/account-security/AccountSecurityScreen';
import type { AccountSecuritySlotContext } from '../../src/features/contract';
import { SettingsScreen } from '../../src/settings';
import { testHome } from './testHome';

jest.mock('expo-crypto', () => ({
  ...jest.requireActual<typeof import('expo-crypto')>('expo-crypto'),
  randomUUID: () => require('node:crypto').randomUUID(),
}));

const origin = 'https://form.renderer.invalid', oldEmail = 'original@example.invalid', newEmail = 'next@example.invalid';
const oldPassword = 'synthetic-current', newPassword = 'synthetic-next-password', code = '12345678';
const json = (value: unknown, status = 200, headers = {}) => new Response(JSON.stringify(value), { status, headers });
const offline = () => Promise.reject(new TypeError('Network request failed'));
const account = {
  accountId: 'original', onboarding: { status: 'completed', completedAt: '2026-01-01T00:00:00.000Z', skipped: [] },
  profile: { revision: 1, name: 'Synthetic', age: null, heightCm: null, weightKg: null, trainingBackground: 'returning', injuryHistory: '', goals: ['strength'] },
  preferences: { revision: 1, appMode: 'basic', mascot: 'none', animationStyle: 'short', loadUnit: 'kg', heightUnit: 'cm', coachVoice: 'direct',
    communication: 'detailed', trainingDaysPerWeek: 3, sessionMinutes: 30, equipment: ['dumbbell'], remindersEnabled: false },
};

type Reply = () => Response | Promise<Response>;
type Server = {
  methods: string[]; email: string; verified: boolean; mail: 'unconfigured' | 'configured_unverified';
  offline: boolean; sessionEnded: boolean; password?: Reply; request?: Reply; confirm?: Reply;
};

const renderSecurity = (ctx: AccountSecuritySlotContext) => <AccountSecurityScreen key={ctx.sessionGeneration} {...ctx} />;

async function mount(options: Partial<Server> = {}) {
  const server: Server = { methods: ['emailPassword'], email: oldEmail, verified: true, mail: 'configured_unverified',
    offline: false, sessionEnded: false, ...options };
  const calls: { path: string; body: Record<string, unknown> }[] = [], saved: string[] = [];
  const appState = new Set<(state: AppStateStatus) => void>();
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_event, listener) => {
    const change = listener as (state: AppStateStatus) => void;
    appState.add(change); return { remove: () => { appState.delete(change); } };
  });
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
  const consoles = (['log', 'info', 'warn', 'error', 'debug'] as const).map(level => jest.spyOn(console, level));
  const supported = server.methods.includes('emailPassword');
  const api = new FormTransport(origin, {
    async load() { return JSON.stringify({ version: 1, baseURL: origin, token: 'synthetic-original' }); },
    async save(value) { saved.push(value); }, async clear() {},
  }, async (url, init) => {
    const path = new URL(String(url)).pathname;
    calls.push({ path, body: init?.body ? JSON.parse(String(init.body)) : {} });
    if (server.offline) return offline();
    if (server.sessionEnded && path.startsWith('/v1/me')) return json({ error: { code: 'unauthenticated' } }, 401);
    switch (path) {
      case '/api/auth/get-session': return json({});
      case '/api/auth/change-password': return server.password ? server.password()
        : json({}, 200, { 'set-auth-token': 'synthetic-replacement' });
      case '/api/auth/email-otp/request-email-change': return server.request ? server.request() : json({ success: true });
      case '/api/auth/email-otp/change-email':
        if (server.confirm) return server.confirm();
        server.email = newEmail; server.verified = true; return json({ success: true });
      case '/v1/capabilities': return json({ authentication: {
        emailPassword: { status: 'configured', registration: 'closed', passwordRecovery: server.mail },
        apple: { status: 'unconfigured' }, google: { status: 'unconfigured' }, phone: { status: 'unconfigured' },
        session: { transport: 'bearer', expiresInSeconds: 3600 } } });
      case '/v1/me': return json(account);
      case '/v1/me/settings': return json({ accountId: 'original', policies: {},
        identity: { displayName: 'Synthetic', displayNameSource: 'formProfile', phoneNumber: null,
          email: server.email, emailVerified: server.verified, signInMethods: server.methods },
        // The same rule as services/api/src/settings.ts.
        capabilities: { changePassword: { supported, status: supported ? 'available' : 'unavailable' },
          changeEmail: { supported: supported && server.mail !== 'unconfigured', status: server.mail },
          passwordRecovery: { supported: supported && server.mail !== 'unconfigured', status: server.mail } } });
      case '/v1/entitlements': return json({ accountId: 'original', grants: [], active: [] });
      case '/v1/plans': case '/v1/exercises': return json({ items: [] });
      default: throw new Error(`Unexpected synthetic request: ${path}`);
    }
  });
  await render(<FormRuntime renderHome={testHome} resources={new FormResources(api)} renderAccountSecurity={renderSecurity}
    renderSettings={ctx => <SettingsScreen {...ctx} />} />);
  await screen.findByTestId('screen-today');
  await fireEvent.press(screen.getByTestId('a-account-entry'));
  return { server, saved, count: (path: string) => calls.filter(call => call.path === path).length,
    last: (path: string) => calls.filter(call => call.path === path).at(-1)?.body,
    async background() { await act(async () => { for (const state of ['inactive', 'background', 'active'] as const) [...appState].forEach(change => change(state)); }); },
    expectSecretsUnseen() {
      const seen = JSON.stringify([saved, consoles.map(spy => spy.mock.calls)]);
      for (const secret of [oldPassword, newPassword, code]) expect(seen).not.toContain(secret);
    } };
}
const changePath = '/api/auth/change-password', requestPath = '/api/auth/email-otp/request-email-change', confirmPath = '/api/auth/email-otp/change-email';
const row = () => screen.getByTestId('a-row-sign-in-emailPassword');
const press = async (id: string) => { await fireEvent.press(screen.getByTestId(id)); };
const type = async (id: string, value: string) => { await fireEvent.changeText(screen.getByTestId(`${id}-input`), value); };
const field = (id: string) => screen.getByTestId(`${id}-input`).props.value;
const disabled = (id: string) => screen.getByTestId(id).props.accessibilityState?.disabled === true;

async function openPassword() { await press('a-row-sign-in-emailPassword'); await press('a-security-change-password'); }
async function submitPassword(current = oldPassword, next = newPassword, again = next) {
  await type('a-password-current', current); await type('a-password-new', next); await type('a-password-confirm', again);
  await press('a-password-submit');
}
async function sendCode() {
  await press('a-row-sign-in-emailPassword'); await press('a-security-change-email');
  await type('a-email-change-address', newEmail); await type('a-email-change-password', oldPassword);
  await press('a-email-change-send');
}
async function confirmCode() { await type('a-email-change-code', code); await press('a-email-change-confirm'); }

afterEach(async () => { await cleanup(); });

/* ---------------- what is offered ---------------- */

test.each(['apple', 'google', 'phone'])('an account that only uses %s is offered no password or email change', async method => {
  await mount({ methods: [method] });
  expect(screen.queryByTestId('a-row-sign-in-emailPassword')).toBeNull();
  await press(`a-row-sign-in-${method}`);
  expect(screen.getByTestId('screen-settings')).toBeTruthy();
  expect(screen.queryByTestId('screen-account-security')).toBeNull();
});

test('without email delivery the screen offers only the password change', async () => {
  await mount({ mail: 'unconfigured' });
  await press('a-row-sign-in-emailPassword');
  expect(screen.getByTestId('a-security-change-password')).toBeTruthy();
  expect(screen.queryByTestId('a-security-change-email')).toBeNull();
  expect(screen.getByText('You can’t change your email in the app yet.')).toBeTruthy();
});

test('an unconfirmed email says so without offering a confirmation the server lacks, and can still be changed', async () => {
  const f = await mount({ verified: false });
  await press('a-row-sign-in-emailPassword');
  expect(screen.getByText('Not confirmed')).toBeTruthy();
  expect(screen.getByText(/Password reset codes go there/)).toBeTruthy();
  await press('a-back'); await sendCode(); await confirmCode();
  expect(screen.getByTestId('screen-email-changed')).toBeTruthy();
  await press('a-email-change-done'); await press('a-row-sign-in-emailPassword');
  expect(screen.queryByText('Not confirmed')).toBeNull();
  expect(f.count(confirmPath)).toBe(1);
});

test('leaving without a change needs no connection', async () => {
  const f = await mount(); await press('a-row-sign-in-emailPassword');
  f.server.offline = true; await press('a-back');
  expect(screen.getByTestId('screen-settings')).toBeTruthy();
});

/* ---------------- password ---------------- */

test('a password change says other devices were signed out, keeps this one and returns to Settings', async () => {
  const f = await mount(); await openPassword();
  expect(screen.getByText('This signs out your other devices. You stay signed in here.')).toBeTruthy();
  await submitPassword();
  expect(screen.getByTestId('screen-password-changed')).toBeTruthy();
  expect(screen.getByText(/Your other devices were signed out/)).toBeTruthy();
  expect(f.last(changePath)).toEqual({ currentPassword: oldPassword, newPassword });
  await press('a-password-done');
  expect(screen.getByTestId('screen-settings')).toBeTruthy(); expect(row()).toBeTruthy();
  expect(f.saved).toHaveLength(1); expect(f.saved[0]).toContain('synthetic-replacement');
  f.expectSecretsUnseen();
});

test('a wrong current password can be corrected without retyping the new one', async () => {
  const f = await mount({ password: () => json({ code: 'INVALID_PASSWORD' }, 400) }); await openPassword();
  await submitPassword('synthetic-wrong');
  expect(screen.getByText("That isn't your current password.")).toBeTruthy();
  expect(field('a-password-current')).toBe(''); expect(field('a-password-new')).toBe(newPassword);
  f.server.password = undefined; await type('a-password-current', oldPassword); await press('a-password-submit');
  expect(screen.getByTestId('screen-password-changed')).toBeTruthy();
});

test('short and mismatched passwords never reach the server', async () => {
  const f = await mount(); await openPassword();
  await submitPassword(oldPassword, 'short'); expect(disabled('a-password-submit')).toBe(true);
  await submitPassword(oldPassword, newPassword, 'synthetic-different');
  expect(screen.getByText('Your new passwords do not match.')).toBeTruthy();
  expect(f.count(changePath)).toBe(0);
});

test('a rate limited password change says to wait and changes nothing', async () => {
  const f = await mount({ password: () => json({ message: 'Too many requests' }, 429) }); await openPassword(); await submitPassword();
  expect(screen.getByText('Too many requests. Try again in a few minutes.')).toBeTruthy();
  expect(screen.getByTestId('screen-change-password')).toBeTruthy(); expect(f.count(changePath)).toBe(1);
});

test('there is no way back while a password change is in flight', async () => {
  let answer!: (value: Response) => void;
  await mount({ password: () => new Promise<Response>(resolve => { answer = resolve; }) });
  await openPassword(); await submitPassword();
  expect(screen.queryByTestId('a-back')).toBeNull(); expect(disabled('a-password-submit')).toBe(true);
  await act(async () => { answer(json({ code: 'INVALID_PASSWORD' }, 400)); });
  expect(screen.getByTestId('a-back')).toBeTruthy();
});

test('no connection leaves the password unknown; checking the account shows the old one still stands', async () => {
  const f = await mount(); await openPassword(); f.server.offline = true; await submitPassword();
  expect(screen.getByText('We don’t know if your password changed')).toBeTruthy();
  expect(screen.getByText(/We lost the connection to Form before it answered/)).toBeTruthy();
  await press('a-password-check');
  expect(screen.getByText('Couldn’t reach Form. Check your connection, then try again.')).toBeTruthy();
  await press('a-back'); expect(screen.getByTestId('screen-password-unconfirmed')).toBeTruthy();
  f.server.offline = false; await press('a-password-check');
  expect(screen.getByText(/It looks like your password didn’t change/)).toBeTruthy();
  expect(field('a-password-new')).toBe(''); expect(f.count(changePath)).toBe(1);
  f.expectSecretsUnseen();
});

test('a change that landed without a reply ends at sign-in with the new password named', async () => {
  const f = await mount({ password: () => json({ error: { code: 'unavailable' } }, 503) }); await openPassword(); await submitPassword();
  expect(screen.getByText(/Form didn’t confirm the change/)).toBeTruthy();
  f.server.sessionEnded = true; await press('a-password-check');
  expect(await screen.findByTestId('screen-sign-in')).toBeTruthy();
  expect(screen.getByText(/your password probably changed. Sign in with the new one/)).toBeTruthy();
  expect(f.count(changePath)).toBe(1);
});

/* ---------------- email ---------------- */

test('an email change survives reading the code in another app, and says other devices stay signed in', async () => {
  const f = await mount(); await sendCode();
  expect(f.last(requestPath)).toEqual({ newEmail, currentPassword: oldPassword });
  expect(screen.getByText('If that email can be used, we sent it an 8-digit code.')).toBeTruthy();
  await f.background(); await confirmCode();
  expect(f.last(confirmPath)).toEqual({ newEmail, otp: code });
  expect(screen.getByText(`Sign in with ${newEmail} from now on. Your password is the same.`)).toBeTruthy();
  expect(screen.getByText(/Your other devices are still signed in/)).toBeTruthy();
  await press('a-email-change-done');
  expect(screen.getByTestId('screen-settings')).toBeTruthy(); expect(screen.getByText(newEmail)).toBeTruthy();
  expect(f.saved).toEqual([]); f.expectSecretsUnseen();
});

test.each([
  ['a wrong password', () => json({ code: 'INVALID_PASSWORD' }, 400), "That isn't your current password."],
  ['a rate limit', () => json({ code: 'TOO_MANY_REQUESTS' }, 429), 'Too many requests. Try again in a few minutes.'],
  ['no connection', offline, 'Couldn’t reach Form, so we don’t know if the code was sent. Check your connection, then try again.'],
  ['no confirmation', () => json({}, 503), "We couldn't confirm the code was sent. Try again."],
] as [string, Reply, string][])('%s while asking for a code is explained and can be retried', async (_name, request, text) => {
  const f = await mount({ request }); await sendCode();
  expect(screen.getByText(text)).toBeTruthy();
  expect(field('a-email-change-password')).toBe(''); expect(field('a-email-change-address')).toBe(newEmail);
  f.server.request = undefined; await type('a-email-change-password', oldPassword); await press('a-email-change-send');
  expect(screen.getByTestId('screen-change-email-code')).toBeTruthy();
});

test.each([
  ['wrong', 'INVALID_OTP', 400, /^That code (didn't work|is wrong)/],
  ['expired', 'OTP_EXPIRED', 400, /^That code has expired/],
  ['exhausted', 'TOO_MANY_ATTEMPTS', 403, /^Too many tries/],
] as [string, string, number, RegExp][])('%s code: refused plainly and a new one can be sent', async (_name, issue, status, text) => {
  const f = await mount({ confirm: () => json({ code: issue }, status) }); await sendCode(); await confirmCode();
  expect(screen.getByText(text)).toBeTruthy();
  await press('a-email-change-resend');
  expect(field('a-email-change-address')).toBe(newEmail); expect(field('a-email-change-password')).toBe('');
  expect(f.server.email).toBe(oldEmail);
});

test.each([true, false])('an unconfirmed email change is settled by reading the account (it changed: %s)', async changed => {
  const f = await mount(); await sendCode();
  f.server.confirm = () => { if (changed) f.server.email = newEmail; f.server.offline = true; return offline(); };
  await confirmCode();
  expect(screen.getByText('We don’t know if your email changed')).toBeTruthy();
  await press('a-email-change-check');
  expect(screen.getByText('Couldn’t reach Form. Check your connection, then try again.')).toBeTruthy();
  f.server.offline = false; await press('a-email-change-check');
  if (changed) expect(screen.getByTestId('screen-email-changed')).toBeTruthy();
  else expect(screen.getByText(`Your email is still ${oldEmail}. Send a new code to try again.`)).toBeTruthy();
  expect(f.count(confirmPath)).toBe(1);
});
