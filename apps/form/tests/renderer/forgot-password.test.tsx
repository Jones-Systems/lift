import React from 'react';
import { afterEach, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo, AppState, Dimensions, type AppStateStatus } from 'react-native';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { FormRuntime } from '../../src/FormRuntime';
import { FormResources } from '../../src/api/resources';
import { FormTransport } from '../../src/api/transport';
import { testHome } from './testHome';

const email = 'member@synthetic.invalid', password = 'Synthetic replacement password', code = '12345678';
const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status });
const requestPath = '/api/auth/email-otp/request-password-reset', resetPath = '/api/auth/email-otp/reset-password';
type Reply = () => Response | Promise<Response>;
const lost: Reply = () => { throw new Error('lost response'); };
const originalWindow = Dimensions.get('window'), originalScreen = Dimensions.get('screen');

afterEach(async () => {
  await cleanup();
  jest.useRealTimers();
  Dimensions.set({ window: originalWindow, screen: originalScreen });
});

async function mount(passwordRecovery: string) {
  const calls: { path: string; body: Record<string, unknown> }[] = [];
  const replies: Record<string, Reply> = { [requestPath]: () => json({ success: true }), [resetPath]: () => json({ success: true }) };
  const listeners = new Set<(state: AppStateStatus) => void>();
  jest.spyOn(AppState, 'addEventListener').mockImplementation((event, listener) => {
    const change = listener as (state: AppStateStatus) => void;
    if (event === 'change') listeners.add(change);
    return { remove: () => { listeners.delete(change); } };
  });
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
  const announced = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined);
  const api = new FormTransport('https://form.renderer.invalid', { async load() { return null; }, async save() {}, async clear() {} },
    async (url, init) => {
      const path = new URL(String(url)).pathname;
      if (path === '/v1/capabilities') return json({ authentication: {
        emailPassword: { status: 'configured', registration: 'allowlist', passwordRecovery },
        apple: { status: 'unconfigured' }, google: { status: 'unconfigured' }, phone: { status: 'unconfigured' },
        session: { transport: 'bearer', expiresInSeconds: 3600 },
      } });
      calls.push({ path, body: JSON.parse(String(init?.body)) });
      const reply = replies[path];
      if (!reply) throw new Error(`Unexpected synthetic request: ${path}`);
      return reply();
    });
  await render(<FormRuntime renderHome={testHome} resources={new FormResources(api)} renderSettings={() => null} />);
  await waitFor(() => expect(screen.queryByText('Couldn’t reach Form. Check your connection, then try again.')).toBeNull());
  await press('Continue with email');
  return { calls, replies, announced,
    changeAppState: (state: AppStateStatus) => act(async () => listeners.forEach(listener => listener(state))) };
}

const button = (name: string) => screen.getByRole('button', { name });
const press = async (name: string) => { await fireEvent.press(button(name)); };
const type = (label: string, value: string) => fireEvent.changeText(screen.getByLabelText(label), value);
async function reachCode() {
  await type('Email', ` ${email} `);
  await press('Forgot password?');
  expect(screen.getByLabelText('Email').props.value).toBe(email);
  await press('Email me a code');
  await screen.findByRole('header', { name: 'Choose a new password' });
}

test.each(['unconfigured', 'some-future-status'])('no reset entry appears while the server reports %s', async status => {
  await mount(status);
  expect(button('Sign in')).toBeTruthy();
  expect(screen.queryByText('Forgot password?')).toBeNull();
});

test('a person can leave to read the code, correct a wrong one, and sign in with the new password', async () => {
  const f = await mount('configured_unverified');
  await reachCode();
  const sent = 'If this email has a Form password, an 8-digit code is on its way. It works for up to 10 minutes.';
  expect(f.announced).toHaveBeenCalledWith(sent);
  await type('8-digit code', '1111 1111'); await type('New password', 'too short');
  expect(button('Change password').props.accessibilityState).toMatchObject({ disabled: true });
  await type('New password', password);

  // Opening Mail backgrounds Form; the typed fields and the flow must both survive.
  await f.changeAppState('background'); await f.changeAppState('active');
  f.replies[resetPath] = () => json({ code: 'INVALID_OTP', message: 'Invalid OTP' }, 400);
  await press('Change password');
  const wrong = 'That code is wrong or no longer works. Check it, or send a new one.';
  expect(await screen.findByText(wrong)).toBeTruthy(); expect(f.announced).toHaveBeenCalledWith(wrong);
  expect(screen.getByLabelText('New password').props.value).toBe(password);

  f.replies[resetPath] = () => json({ success: true });
  await type('8-digit code', code); await press('Change password');
  const done = 'Your password is changed and you’re signed out everywhere. Sign in with the new one.';
  expect(await screen.findByText(done)).toBeTruthy(); expect(f.announced).toHaveBeenCalledWith(done);
  expect(screen.getByLabelText('Email').props.value).toBe(email);
  expect(screen.getByLabelText('Password').props.value).toBe('');
  expect(f.calls).toEqual([
    { path: requestPath, body: { email } },
    { path: resetPath, body: { email, otp: '11111111', password } },
    { path: resetPath, body: { email, otp: code, password } },
  ]);
});

test('an unconfirmed change offers sign-in or a new code instead of repeating itself', async () => {
  jest.useFakeTimers({ doNotFake: ['setTimeout', 'clearTimeout', 'nextTick', 'setImmediate', 'queueMicrotask'] });
  const f = await mount('verified');
  await reachCode();
  expect(button('Send a new code').props.accessibilityState).toMatchObject({ disabled: true });
  expect(screen.getByText('Send a new code in 1:00')).toBeTruthy();
  f.replies[resetPath] = lost;
  await type('8-digit code', code); await type('New password', password); await press('Change password');
  expect(await screen.findByRole('header', { name: 'Try your new password' })).toBeTruthy();
  expect(screen.queryByText('Change password')).toBeNull();
  await act(async () => { jest.advanceTimersByTime(60_000); });
  f.replies[requestPath] = lost;
  await press('Send a new code');
  expect(await screen.findByRole('header', { name: 'Choose a new password' })).toBeTruthy();
  expect(screen.getByLabelText('8-digit code').props.value).toBe('');
  f.replies[resetPath] = lost;
  await type('8-digit code', code); await press('Change password');
  await screen.findByRole('header', { name: 'Try your new password' });
  await press('Go to sign in');
  expect(screen.getByLabelText('Email').props.value).toBe(email);
  expect(screen.queryByTestId('a-email-notice')).toBeNull();
});

test('a lost reply still offers code entry, a refusal says why, and Back starts over with the email kept', async () => {
  const f = await mount('verified');
  await type('Email', email); await press('Forgot password?');
  f.replies[requestPath] = lost; await press('Email me a code');
  expect(await screen.findByText('We couldn’t confirm the code was sent. If it arrives, enter it here. If not, send a new one.')).toBeTruthy();
  expect(screen.getByLabelText('8-digit code')).toBeTruthy();
  expect(button('Send a new code').props.accessibilityState).toMatchObject({ disabled: false });
  await press('Back to Email');
  f.replies[requestPath] = () => json({}, 429); await press('Email me a code');
  expect(await screen.findByText('Too many requests. Try again in a few minutes.')).toBeTruthy();
  f.replies[requestPath] = () => json({ success: true }); await press('Email me a code');
  await screen.findByRole('header', { name: 'Choose a new password' });
  await press('Back to Email');
  expect(screen.getByLabelText('Email').props.value).toBe(email);
  await press('Email me a code');
  expect(await screen.findByRole('header', { name: 'Choose a new password' })).toBeTruthy();
  await press('Back to Email'); await press('Back to Sign in');
  expect(button('Forgot password?')).toBeTruthy();
});

test('at the largest text size every reset control keeps its label and nothing is cut to one line', async () => {
  Dimensions.set({ window: { ...originalWindow, fontScale: 3.1 }, screen: { ...originalScreen, fontScale: 3.1 } });
  await mount('verified');
  const complete = () => {
    for (const node of screen.root!.queryAll(item => item.props.numberOfLines !== undefined)) throw new Error(`Cut text: ${JSON.stringify(node.props.children)}`);
  };
  complete(); await type('Email', email); await press('Forgot password?'); complete();
  await press('Email me a code'); await screen.findByRole('header', { name: 'Choose a new password' }); complete();
  for (const name of ['Back to Email', 'Show password', 'Change password', 'Send a new code']) expect(button(name)).toBeTruthy();
  for (const label of ['8-digit code', 'New password']) expect(screen.getByLabelText(label)).toBeTruthy();
});
