import React from 'react';
import { afterEach, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo, AppState, View } from 'react-native';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { FormRuntime } from '../../src/FormRuntime';
import { FormTransport, type SessionStorage } from '../../src/api/transport';
import { FormResources } from '../../src/api/resources';
import type { Account } from '../../src/api/domain';
import type { AccountSecuritySlotContext, SaveResult, SettingsSlotContext } from '../../src/features/contract';
import { SettingsScreen } from '../../src/settings/SettingsScreen';
import { BuildInfo, buildStamp } from '../../src/features/shared/BuildInfo';
import { createMemoryReminders, type MemoryReminders } from '../../src/reminders/memory';
import { testHome } from './testHome';

// An installed app that predates the notifications component: the registry has no such module and the package throws.
const mockNotifications = { installed: true, probes: 0, loads: 0 };
jest.mock('expo', () => {
  const actual = jest.requireActual<typeof import('expo')>('expo');
  return Object.create(actual, { requireOptionalNativeModule: { enumerable: true, value: (name: string) => {
    if (mockNotifications?.installed !== false || !name.startsWith('ExpoNotification')) return actual.requireOptionalNativeModule(name);
    mockNotifications.probes++; return null;
  } } });
});
jest.mock('expo-notifications', () => { mockNotifications.loads++; throw new Error('Cannot find native module'); });

const origin = 'https://form.renderer.invalid';
const pendingCleanup: (() => Promise<void>)[] = [];
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(done => { resolve = done; });
  return { promise, resolve };
}
const json = (value: unknown, status = 200, headers = {}) => new Response(JSON.stringify(value), { status, headers });
const denied = () => json({ error: { code: 'unauthenticated', message: 'Synthetic authoritative 401' } }, 401);

test('build info distinguishes disabled configuration from an unreachable service and supports retry', async () => {
  const disabled = await render(<BuildInfo apiBaseUrl="http://127.0.0.1:9" />);
  expect(screen.getByText('Training service disabled in this build.')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Check training service' })).toBeNull();
  expect(fetch).not.toHaveBeenCalled();
  await disabled.unmount();

  jest.mocked(fetch).mockRejectedValueOnce(new Error(origin));
  await render(<BuildInfo apiBaseUrl={origin} />);
  await fireEvent.press(screen.getByRole('button', { name: 'Check training service' }));
  expect(await screen.findByText('Training service unreachable. Check Tailscale or your network.')).toBeTruthy();
  expect(screen.queryByText(origin)).toBeNull();
  expect(fetch).toHaveBeenLastCalledWith(`${origin}/health`, expect.objectContaining({ credentials: 'omit' }));

  jest.mocked(fetch).mockResolvedValueOnce(json({ service: 'form-api', status: 'ok' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Check training service' }));
  expect(await screen.findByText('Training service reachable.')).toBeTruthy();
  expect(buildStamp({ name: 'Form', slug: 'form', version: '1.2.3', ios: { buildNumber: '123' },
    extra: { buildSha: 'abcdef012345', slotId: 'exp-02', experimentKey: 'strength' } })).toBe('1.2.3 (123) · abcdef0 · exp-02 · strength');
});

function account(id: string): Account {
  return { accountId: id, appAccountToken: `synthetic-${id}`,
    onboarding: { revision: 1, step: 'review', answers: {}, preferences: {}, status: 'completed', completedAt: null },
    profile: { revision: 4, name: id, age: null, heightCm: null, weightKg: null,
      trainingBackground: 'returning', injuryHistory: '', goals: ['strength'] },
    preferences: { revision: 7, appMode: 'basic', mascot: 'none', animationStyle: 'short', loadUnit: 'kg', heightUnit: 'cm',
      coachVoice: 'direct', communication: 'detailed', trainingDaysPerWeek: 3, sessionMinutes: 30,
      equipment: ['dumbbell'], remindersEnabled: false } };
}

async function mountRuntime(options: { sameAccount?: boolean; passwordDenials?: number; signOutUnknown?: boolean; revokeAll?: boolean;
  reminders?: MemoryReminders; nativeReminders?: boolean; remindersEnabled?: boolean } = {}) {
  const calls: { path: string; authorization: string | null }[] = [];
  const storageEvents: { kind: string; value: string | null }[] = [];
  const appSubscriptions = new Set<() => void>();
  const motionSubscriptions = new Set<() => void>();
  jest.spyOn(AppState, 'addEventListener').mockImplementation(() => {
    const remove = () => { appSubscriptions.delete(remove); };
    appSubscriptions.add(remove); return { remove };
  });
  jest.spyOn(AccessibilityInfo, 'addEventListener').mockImplementation(() => {
    const remove = () => { motionSubscriptions.delete(remove); };
    motionSubscriptions.add(remove);
    return { remove } as ReturnType<typeof AccessibilityInfo.addEventListener>;
  });
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
  let stored: string | null = JSON.stringify({ version: 1, baseURL: origin, token: 'synthetic-original' });
  let current = account('original');
  if (options.remindersEnabled) current.preferences.remindersEnabled = true;
  let blocked: ReturnType<typeof deferred<Response>> | null = null;
  let blockedSignOut: ReturnType<typeof deferred<Response>> | null = null;
  let settings!: SettingsSlotContext;
  let security!: AccountSecuritySlotContext;
  let signOutCalls = 0;
  let passwordDenials = options.passwordDenials ?? 0;
  const storage: SessionStorage = {
    async load() { return stored; },
    async save(value) { storageEvents.push({ kind: 'save', value }); stored = value; },
    async clear() { storageEvents.push({ kind: 'clear', value: stored }); stored = null; },
  };
  const api = new FormTransport(origin, storage, async (url, init) => {
    const path = new URL(String(url)).pathname;
    const authorization = new Headers(init?.headers).get('Authorization');
    calls.push({ path, authorization });
    switch (path) {
      case '/api/auth/get-session': return json({ session: { id: 'synthetic-session', token: authorization?.slice(7),
        userId: current.accountId, expiresAt: new Date(Date.now() + 3_600_000).toISOString() }, user: { id: current.accountId } });
      case '/api/auth/sign-out':
        if (blockedSignOut) return blockedSignOut.promise;
        if (options.signOutUnknown && signOutCalls++ === 0) return json({ error: { code: 'unavailable' } }, 503);
        return json({ success: true });
      case '/api/auth/revoke-sessions':
        if (options.signOutUnknown && signOutCalls++ === 0) return json({ error: { code: 'unavailable' } }, 503);
        return json({ status: true });
      case '/v1/me/preferences': {
        const { expectedRevision, ...changes } = JSON.parse(String(init?.body));
        current = { ...current, preferences: { ...current.preferences, ...changes, revision: expectedRevision + 1 } };
        return json(current.preferences);
      }
      case '/api/auth/change-password':
        return passwordDenials-- > 0 ? json({ code: 'INVALID_PASSWORD', message: 'Synthetic invalid password' }, 400)
          : json({}, 200, { 'set-auth-token': 'synthetic-password-replacement' });
      case '/api/auth/sign-in/email':
        current = account(options.sameAccount ? 'original' : 'replacement');
        return json({}, 200, { 'set-auth-token': 'synthetic-replacement' });
      case '/v1/capabilities': return json({ authentication: {
        emailPassword: { status: 'configured', registration: 'closed', passwordRecovery: 'unconfigured' },
        apple: { status: 'unconfigured' }, google: { status: 'unconfigured' }, phone: { status: 'unconfigured' },
        session: { transport: 'bearer', expiresInSeconds: 3600 } } });
      case '/v1/me': return json(current);
      case '/v1/me/settings': return json({ accountId: current.accountId, identity: {
        displayName: current.profile.name, email: `${current.accountId}@example.invalid`, signInMethods: ['emailPassword'],
        displayNameSource: 'formProfile', phoneNumber: null, emailVerified: true },
        capabilities: options.revokeAll ? { revokeAllSessions: { supported: true } } : {}, policies: {} });
      case '/v1/entitlements': return json({ accountId: current.accountId, grants: [], active: [] });
      case '/v1/plans': case '/v1/exercises': return json({ items: [] });
      case '/v1/stats':
        if (!blocked) throw new Error('Missing controlled stats response');
        return blocked.promise;
      default: throw new Error(`Unexpected synthetic request: ${path}`);
    }
  });
  const authSubscriptions = new Set<() => void>();
  const subscribe = api.subscribeAuthChanges.bind(api);
  jest.spyOn(api, 'subscribeAuthChanges').mockImplementation(observer => {
    const subscription = subscribe(observer);
    const remove = () => { subscription.remove(); authSubscriptions.delete(remove); };
    authSubscriptions.add(remove); return { remove };
  });
  const resources = new FormResources(api);
  const result = await render(<FormRuntime renderHome={testHome} resources={resources} reminders={options.nativeReminders ? undefined : options.reminders ?? null}
    renderAccountSecurity={ctx => { security = ctx; return <View testID="screen-security-slot" />; }}
    renderSettings={ctx => { settings = ctx; return <SettingsScreen {...ctx} />; }} />);
  await screen.findByTestId('screen-today');
  await fireEvent.press(screen.getByTestId('a-account-entry'));
  expect(screen.getByTestId('screen-settings')).toBeTruthy();
  expect(screen.getByText('original · original@example.invalid')).toBeTruthy();
  return { api, calls, storageEvents, stored: () => stored, settings: () => settings, security: () => security,
    subscriptions: { appSubscriptions, motionSubscriptions, authSubscriptions },
    async denyLater() {
      blocked = deferred<Response>();
      let outcome!: Promise<unknown>;
      await act(async () => { outcome = api.request('/v1/stats').catch(error => error); });
      expect(calls.at(-1)).toEqual({ path: '/v1/stats', authorization: 'Bearer synthetic-original' });
      const response = blocked;
      pendingCleanup.push(async () => { response.resolve(denied()); await outcome; });
      return { async release() {
        let error: unknown;
        await act(async () => { response.resolve(denied()); error = await outcome; });
        return error;
      } };
    },
    async signOutLater() {
      blockedSignOut = deferred<Response>();
      let outcome!: Promise<SaveResult<null>>;
      await act(async () => { outcome = settings.signOut(); });
      expect(calls.at(-1)?.path).toBe('/api/auth/sign-out');
      const response = blockedSignOut;
      pendingCleanup.push(async () => { response.resolve(json({ success: true })); await outcome; });
      return { async release() {
        let value!: SaveResult<null>;
        await act(async () => { response.resolve(json({ success: true })); value = await outcome; });
        return value;
      } };
    },
    holdSignOut() {
      const response = blockedSignOut = deferred<Response>();
      return { async fail() {
        blockedSignOut = null;
        await act(async () => { response.resolve(json({ error: { code: 'unavailable' } }, 503)); });
      } };
    },
    async unmount() { await result.unmount(); },
  };
}

afterEach(async () => {
  await cleanup();
  await act(async () => { await Promise.all(pendingCleanup.splice(0).map(finish => finish())); });
});

const deletionCapabilities = (complete: boolean) => ({ authentication: {
  emailPassword: { status: 'configured', registration: 'closed', passwordRecovery: 'unconfigured' },
  apple: { status: 'unconfigured' }, google: { status: 'unconfigured' }, phone: { status: 'unconfigured' },
  session: { transport: 'bearer', expiresInSeconds: 3600 } },
runtimeModules: { accountDeletion: { supported: false, complete } } });

test('a ledger-disabled account can reach signed-out closure status after a restart', async () => {
  let saved: string | null = JSON.stringify({ version: 1, baseURL: origin, token: 'synthetic-disabled' });
  const calls: Array<[string, string | null]> = [];
  const api = new FormTransport(origin, {
    async load() { return saved; }, async save() { throw new Error('Unexpected sign-in'); },
    async clear() { saved = null; },
  }, async (url, init) => {
    const path = new URL(String(url)).pathname;
    calls.push([path, new Headers(init?.headers).get('authorization')]);
    if (path === '/v1/me') return json({ error: { code: 'account_disabled', message: 'Unavailable' } }, 403);
    if (path === '/v1/capabilities') return json(deletionCapabilities(true));
    throw new Error('Unexpected request');
  });
  await render(<FormRuntime renderHome={testHome} resources={new FormResources(api)} renderSettings={() => null} />);
  await fireEvent.press(await screen.findByText('Check an account deletion request'));
  expect(await screen.findByTestId('screen-signed-out-recovery')).toBeTruthy();
  expect(saved).toBeNull();
  expect(calls).toEqual([['/v1/me', 'Bearer synthetic-disabled'], ['/v1/capabilities', null]]);
});

test('unrelated or malformed restore denial retains custody', async () => {
  for (const { status, code } of [
    { status: 403, code: 'feature_unavailable' },
    { status: 503, code: 'account_disabled' },
    { status: 403, code: ['account_disabled'] },
  ]) {
    const original = JSON.stringify({ version: 1, baseURL: origin, token: 'synthetic-still-active' });
    let saved: string | null = original;
    const api = new FormTransport(origin, {
      async load() { return saved; }, async save() { throw new Error('Unexpected sign-in'); },
      async clear() { saved = null; },
    }, async () => json({ error: { code, message: 'Unavailable' } }, status));
    await expect(api.restore()).rejects.toMatchObject({ status });
    expect(saved).toBe(original);
  }
});

test('a disabled response for a replaced login cannot clear the newer session', async () => {
  const pending = deferred<Response>();
  const requested = deferred<void>();
  let saved: string | null = JSON.stringify({ version: 1, baseURL: origin, token: 'synthetic-older' });
  const api = new FormTransport(origin, {
    async load() { return saved; }, async save(value) { saved = value; },
    async clear() { saved = null; },
  }, async (url, init) => {
    if (new Headers(init?.headers).get('authorization') === 'Bearer synthetic-older') {
      requested.resolve();
      return pending.promise;
    }
    return json({ accountId: 'newer' });
  });
  const old = api.restore();
  await requested.promise;
  const next = JSON.stringify({ version: 1, baseURL: origin, token: 'synthetic-newer' });
  saved = next;
  expect(await api.restore()).toBe(true);
  pending.resolve(json({ error: { code: 'account_disabled', message: 'Unavailable' } }, 403));
  await expect(old).rejects.toMatchObject({ code: 'session_changed' });
  expect(saved).toBe(next);
});

test('only a server that can finish deletions exposes a cold-start status lookup without signing in', async () => {
  const calls: string[] = [];
  const storage: SessionStorage = {
    async load() { return null; },
    async save() { throw new Error('Receipt lookup cannot sign in'); },
    async clear() {},
  };
  const resources = (complete: boolean) => new FormResources(new FormTransport(origin, storage, async url => {
    const path = new URL(String(url)).pathname;
    calls.push(path);
    if (path !== '/v1/capabilities') throw new Error('Unexpected lookup');
    return json(deletionCapabilities(complete));
  }));
  const without = await render(<FormRuntime renderHome={testHome} resources={resources(false)} renderSettings={() => null} />);
  expect(await screen.findByText('Continue with email')).toBeTruthy();
  expect(screen.queryByText('Check an account deletion request')).toBeNull();
  await without.unmount();
  await render(<FormRuntime renderHome={testHome} resources={resources(true)} renderSettings={() => null} />);
  await fireEvent.press(await screen.findByText('Check an account deletion request'));
  expect(await screen.findByTestId('screen-signed-out-recovery')).toBeTruthy();
  expect(screen.getByLabelText('Request ID').props.value).toBe('');
  expect(calls).toEqual(['/v1/capabilities', '/v1/capabilities']);
});

test.each(['allowlist', 'closed'] as const)('empty-session startup applies deferred %s registration capabilities', async registration => {
  const response = deferred<Response>();
  const capabilities = { authentication: {
    emailPassword: { status: 'configured', registration, passwordRecovery: 'unconfigured' },
    apple: { status: 'unconfigured' }, google: { status: 'unconfigured' }, phone: { status: 'unconfigured' },
    session: { transport: 'bearer', expiresInSeconds: 3600 } } };
  pendingCleanup.push(async () => { response.resolve(json(capabilities)); });
  const storage: SessionStorage = {
    async load() { return null; },
    async save() { throw new Error('Empty-session startup must not save a session'); },
    async clear() {},
  };
  const calls: string[] = [];
  const api = new FormTransport(origin, storage, async url => {
    const path = new URL(String(url)).pathname;
    calls.push(path);
    if (path !== '/v1/capabilities') throw new Error(`Unexpected startup request: ${path}`);
    return response.promise;
  });
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
  await render(<FormRuntime renderHome={testHome} resources={new FormResources(api)} renderSettings={() => null} />);
  expect(await screen.findByTestId('screen-sign-in')).toBeTruthy();
  expect(screen.queryByText('Check an account deletion request')).toBeNull();
  await fireEvent.press(screen.getByTestId('a-signin-email'));
  expect(screen.queryByTestId('a-email-mode')).toBeNull();

  await act(async () => { response.resolve(json(capabilities)); });

  expect(calls).toEqual(['/v1/capabilities']);
  if (registration === 'allowlist') expect(screen.getByText('Create an account')).toBeTruthy();
  else expect(screen.queryByTestId('a-email-mode')).toBeNull();
});

async function assertRetainedBlocked(f: Awaited<ReturnType<typeof mountRuntime>>, retained: SettingsSlotContext) {
  const before = f.calls.length;
  await act(async () => {
    await expect(retained.resources.account()).rejects.toMatchObject({ code: 'session_changed' });
    await expect(retained.resources.profile(retained.account.profile, { name: 'stale' })).rejects.toMatchObject({ code: 'session_changed' });
    expect(await retained.saveProfile({ name: 'stale' })).toMatchObject({ status: 'failed', error: { code: 'session_changed' } });
    retained.openAccount(); retained.close(); await retained.reload();
  });
  expect(f.calls).toHaveLength(before);
}

function expectSubscriptionsRemoved(f: Awaited<ReturnType<typeof mountRuntime>>) {
  for (const subscriptions of Object.values(f.subscriptions)) expect(subscriptions.size).toBe(0);
}

test.each(['/v1/me', '/v1/entitlements', '/v1/me/settings'])(
  'expired %s during startup exits loading before slow secure storage or sibling reads finish',
  async expired => {
    const clearing = deferred<void>(), flushed = deferred<void>(), other = deferred<Response>();
    let seenMe = false, siblingPending = false;
    const original = account('original');
    const api = new FormTransport(origin, {
      async load() { return JSON.stringify({ version: 1, baseURL: origin, token: 'synthetic-original' }); },
      async save() { throw new Error('No new session expected'); },
      async clear() { clearing.resolve(); await flushed.promise; },
    }, async url => {
      const route = new URL(String(url)).pathname;
      if (route === '/v1/me' && !seenMe) { seenMe = true; return json(original); } // restore probe
      if (route === expired) return denied();
      if (route === '/v1/capabilities') return json({});
      if (expired !== '/v1/me/settings' && (route === '/v1/me' || route === '/v1/entitlements')) {
        siblingPending = true;
        return other.promise;
      }
      if (route === '/v1/me') return json(original);
      if (route === '/v1/entitlements') return json({ accountId: 'original', grants: [], active: [] });
      throw new Error('Unexpected path ' + route);
    });
    const result = await render(<FormRuntime renderHome={testHome} resources={new FormResources(api)}
      renderSettings={ctx => <SettingsScreen {...ctx} />} />);
    const expectSignedOut = () => {
      expect(screen.getByTestId('screen-sign-in')).toBeTruthy();
      expect(screen.queryByTestId('screen-today')).toBeNull();
    };
    try {
      await act(async () => { await clearing.promise; });
      expectSignedOut();
      if (expired !== '/v1/me/settings') {
        expect(siblingPending).toBe(true);
        const sibling = expired === '/v1/me' ? { accountId: 'original', grants: [], active: [] } : original;
        await act(async () => { other.resolve(json(sibling)); });
        expectSignedOut();
      }
      await act(async () => { flushed.resolve(); });
      expectSignedOut();
    } finally {
      await act(async () => { flushed.resolve(); other.resolve(json({})); });
      await result.unmount();
    }
  },
);

test('current authenticated 401 clears custody, fences retained Settings across same-account sign-in, and unmount removes subscriptions', async () => {
  const f = await mountRuntime({ sameAccount: true });
  const retained = f.settings();
  for (const subscriptions of Object.values(f.subscriptions)) expect(subscriptions.size).toBeGreaterThan(0);
  const pending = await f.denyLater();
  expect(screen.getByTestId('screen-settings')).toBeTruthy();
  expect(f.stored()).toContain('synthetic-original');
  expect(await pending.release()).toMatchObject({ status: 401, code: 'unauthenticated' });
  expect(f.storageEvents).toEqual([{ kind: 'clear', value: JSON.stringify({ version: 1, baseURL: origin, token: 'synthetic-original' }) }]);
  expect(f.stored()).toBeNull();
  expect(await screen.findByTestId('screen-sign-in')).toBeTruthy();
  expect(screen.getByText('Step onto the mat.')).toBeTruthy();
  expect(screen.queryByTestId('screen-settings')).toBeNull();
  await assertRetainedBlocked(f, retained);
  expect(screen.getByTestId('screen-sign-in')).toBeTruthy();

  await signInThroughScreen();
  expect(screen.getByText('original · original@example.invalid')).toBeTruthy();
  expect(f.stored()).toContain('synthetic-replacement');
  const nextSettings = f.settings();
  expect(nextSettings.resources).not.toBe(retained.resources);
  await act(async () => { expect((await nextSettings.resources.account()).accountId).toBe('original'); });
  await assertRetainedBlocked(f, retained);
  expect(screen.getByTestId('screen-settings')).toBeTruthy();
  await f.unmount(); expectSubscriptionsRemoved(f);
  await assertRetainedBlocked(f, nextSettings);
});

test('delayed old 401 cannot clear replacement custody or replace actual replacement Settings presentation', async () => {
  const f = await mountRuntime();
  const retained = f.settings();
  const pending = await f.denyLater();
  await fireEvent.press(screen.getByTestId('a-sign-out'));
  await fireEvent.press(screen.getByTestId('a-signout-confirm'));
  await screen.findByTestId('screen-sign-in');
  await fireEvent.press(screen.getByTestId('a-signin-email'));
  expect(screen.queryByTestId('a-email-mode')).toBeNull();
  await fireEvent.changeText(screen.getByTestId('a-email-field'), 'replacement@example.invalid');
  await fireEvent.changeText(screen.getByTestId('a-password-field'), 'synthetic-password');
  await fireEvent.press(screen.getByTestId('a-email-submit'));
  await screen.findByTestId('screen-today');
  await fireEvent.press(screen.getByTestId('a-account-entry'));
  expect(screen.getByText('replacement · replacement@example.invalid')).toBeTruthy();
  const stored = f.stored(), events = [...f.storageEvents];
  expect(stored).toContain('synthetic-replacement');
  expect(await pending.release()).toMatchObject({ status: 409, code: 'session_changed' });
  expect(f.stored()).toBe(stored); expect(f.storageEvents).toEqual(events);
  expect(screen.getByTestId('screen-settings')).toBeTruthy();
  expect(screen.getByText('replacement · replacement@example.invalid')).toBeTruthy();
  expect(screen.queryByTestId('screen-sign-in')).toBeNull();
  await assertRetainedBlocked(f, retained);
  expect(screen.getByText('replacement · replacement@example.invalid')).toBeTruthy();
  await f.unmount(); expectSubscriptionsRemoved(f);
});

async function signInThroughScreen() {
  await fireEvent.press(screen.getByTestId('a-signin-email'));
  await fireEvent.changeText(screen.getByTestId('a-email-field'), 'replacement@example.invalid');
  await fireEvent.changeText(screen.getByTestId('a-password-field'), 'synthetic-password');
  await fireEvent.press(screen.getByTestId('a-email-submit'));
  await screen.findByTestId('screen-today');
  await fireEvent.press(screen.getByTestId('a-account-entry'));
}

test.each(['denial only', 'denial then successful retry'] as const)('password replacement (%s) fences a late old 401', async scenario => {
  const f = await mountRuntime({ passwordDenials: 1 }), retained = f.settings();
  const original = f.stored(), originalEvents = [...f.storageEvents];
  const pending = await f.denyLater();
  await act(async () => { retained.openAccountSecurity!(); });
  expect(screen.getByTestId('screen-security-slot')).toBeTruthy();
  const security = f.security();
  await act(async () => {
    const deniedOutcome = await security.credentials.changePassword({ currentPassword: 'synthetic-wrong', newPassword: 'synthetic-next-password' });
    expect(deniedOutcome.status).toBe('failed');
    expect(security.isCurrentSession()).toBe(true);
  });
  expect(screen.queryByTestId('screen-sign-in')).toBeNull();
  expect(screen.getByTestId('screen-security-slot')).toBeTruthy();
  expect(f.stored()).toContain('synthetic-original');
  if (scenario === 'denial then successful retry') {
    await act(async () => {
      const savedOutcome = await security.credentials.changePassword({ currentPassword: 'synthetic-current', newPassword: 'synthetic-next-password' });
      expect(savedOutcome.status).toBe('saved');
      expect(security.isCurrentSession()).toBe(true);
    });
    expect(screen.queryByTestId('screen-sign-in')).toBeNull();
    expect(screen.getByTestId('screen-security-slot')).toBeTruthy();
    expect(f.stored()).toContain('synthetic-password-replacement');
  }
  await act(async () => { await security.reload(); });
  expect(screen.getByTestId('screen-settings')).toBeTruthy();
  expect(f.settings().resources).not.toBe(retained.resources);
  const stored = f.stored(), events = [...f.storageEvents];
  if (scenario === 'denial only') {
    expect(stored).toBe(original);
    expect(events).toEqual(originalEvents);
  }
  expect(await pending.release()).toMatchObject({ status: 409, code: 'session_changed' });
  expect(f.stored()).toBe(stored); expect(f.storageEvents).toEqual(events);
  await assertRetainedBlocked(f, retained);
  await act(async () => { expect((await f.settings().resources.account()).accountId).toBe('original'); });
  expect(screen.getByTestId('screen-settings')).toBeTruthy();
  await f.unmount(); expectSubscriptionsRemoved(f);
});

test('unknown owned sign-out retains custody and its retry until confirmed revocation', async () => {
  const f = await mountRuntime({ signOutUnknown: true });
  let result!: SaveResult<null>;
  await act(async () => { result = await f.settings().signOut(); });
  expect(result.status).toBe('unknown');
  expect(f.stored()).toContain('synthetic-original');
  expect(screen.getByTestId('screen-settings')).toBeTruthy();
  expect(screen.queryByTestId('screen-sign-in')).toBeNull();
  if (result.status !== 'unknown') throw new Error('Expected original unknown retry');
  const retry = result.retry;
  await act(async () => { expect(await retry()).toEqual({ status: 'saved', value: null }); });
  expect(f.calls.filter(call => call.path === '/api/auth/sign-out')).toHaveLength(2);
  expect(f.stored()).toBeNull();
  expect(screen.getByTestId('screen-sign-in')).toBeTruthy();
  await f.unmount(); expectSubscriptionsRemoved(f);
});

test.each<[string, string, boolean]>([['Sign out', 'a-sign-out', false], ['Sign out everywhere', 'a-revoke-all', true]])(
  'after %s fails to reach the server, Cancel leaves the app working normally', async (_label, row, revokeAll) => {
    const f = await mountRuntime({ signOutUnknown: true, revokeAll });
    await fireEvent.press(screen.getByTestId(row));
    await fireEvent.press(screen.getByTestId('a-signout-confirm'));
    expect(screen.getByText(/still (be )?signed in/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('a-signout-cancel'));

    await act(async () => { await fireEvent.press(screen.getByText('lb')); });
    expect(f.calls.at(-1)).toEqual({ path: '/v1/me/preferences', authorization: 'Bearer synthetic-original' });
    expect(f.settings().account.preferences.loadUnit).toBe('lb');
    await fireEvent.press(screen.getByTestId('a-back'));
    expect(screen.getByTestId('screen-today')).toBeTruthy();

    // Signing out still works once the server can be reached.
    await fireEvent.press(screen.getByTestId('a-account-entry'));
    await fireEvent.press(screen.getByTestId(row));
    await act(async () => { await fireEvent.press(screen.getByTestId('a-signout-confirm')); });
    expect(f.stored()).toBeNull();
    expect(screen.getByTestId('screen-sign-in')).toBeTruthy();
    await f.unmount(); expectSubscriptionsRemoved(f);
  });

test('a sign-out cancelled while it was still waiting does not lock Settings when it then fails', async () => {
  const f = await mountRuntime(), held = f.holdSignOut();
  await fireEvent.press(screen.getByTestId('a-sign-out'));
  await fireEvent.press(screen.getByTestId('a-signout-confirm'));
  await fireEvent.press(screen.getByTestId('a-signout-cancel'));
  await held.fail();
  await act(async () => { await fireEvent.press(screen.getByText('lb')); });
  expect(f.settings().account.preferences.loadUnit).toBe('lb');
  await f.unmount(); expectSubscriptionsRemoved(f);
});

test('unknown old sign-out retry cannot dispatch after a replacement sign-in', async () => {
  const f = await mountRuntime({ signOutUnknown: true });
  let result!: SaveResult<null>;
  await act(async () => { result = await f.settings().signOut(); });
  if (result.status !== 'unknown') throw new Error('Expected original unknown retry');
  const retry = result.retry;
  await act(async () => { await f.api.signIn('replacement@example.invalid', 'synthetic-password'); });
  expect(screen.getByTestId('screen-sign-in')).toBeTruthy();
  await signInThroughScreen();
  const before = f.calls.length;
  await act(async () => { expect(await retry()).toMatchObject({ status: 'failed', error: { code: 'session_changed', originalEffectUnknown: true } }); });
  expect(f.calls).toHaveLength(before);
  expect(f.stored()).toContain('synthetic-replacement');
  expect(screen.getByText('replacement · replacement@example.invalid')).toBeTruthy();
  await f.unmount(); expectSubscriptionsRemoved(f);
});

test('owned revoke-all completes after auth invalidation and removes the rendered account', async () => {
  const f = await mountRuntime();
  await act(async () => { expect(await f.settings().sessionAction!('revokeAllSessions')).toEqual({ status: 'saved', value: null }); });
  expect(f.stored()).toBeNull();
  expect(screen.getByTestId('screen-sign-in')).toBeTruthy();
  expect(screen.queryByTestId('screen-settings')).toBeNull();
  await f.unmount(); expectSubscriptionsRemoved(f);
});

test('foreign auth during pending owned sign-out expires presentation immediately and fences its late result', async () => {
  const f = await mountRuntime(), retained = f.settings();
  const pending = await f.signOutLater();
  expect(screen.getByTestId('screen-settings')).toBeTruthy();
  await act(async () => { await f.api.signIn('replacement@example.invalid', 'synthetic-password'); });
  expect(screen.getByTestId('screen-sign-in')).toBeTruthy();
  expect(screen.queryByTestId('screen-settings')).toBeNull();
  await signInThroughScreen();
  const stored = f.stored(), events = [...f.storageEvents];
  expect(await pending.release()).toMatchObject({ status: 'failed', error: { code: 'session_changed' } });
  expect(f.stored()).toBe(stored); expect(f.storageEvents).toEqual(events);
  expect(screen.getByText('replacement · replacement@example.invalid')).toBeTruthy();
  await assertRetainedBlocked(f, retained);
  await f.unmount(); expectSubscriptionsRemoved(f);
});

test('local reminders follow the saved preference and are cancelled when the account signs out', async () => {
  const device = createMemoryReminders({ permission: 'granted' });
  const f = await mountRuntime({ reminders: device, remindersEnabled: true });
  expect(device.scheduled).toHaveLength(1);
  expect([...device.scheduled[0].weekdays]).toEqual([1, 3, 5]);
  expect(device.calls.includes('requestPermission')).toBe(false);
  expect(screen.getByLabelText('Workout reminders').props.value).toBe(true);
  await act(async () => { expect(await f.settings().signOut()).toEqual({ status: 'saved', value: null }); });
  expect(screen.getByTestId('screen-sign-in')).toBeTruthy();
  expect(device.scheduled).toEqual([]);
  expect(device.calls.at(-1)).toBe('cancelAll');
  await f.unmount(); expectSubscriptionsRemoved(f);
});

test('an app update on a phone without the notifications component keeps working with reminders unavailable', async () => {
  Object.assign(mockNotifications, { installed: false, probes: 0, loads: 0 });
  const f = await mountRuntime({ nativeReminders: true, remindersEnabled: true });
  expect(mockNotifications.probes).toBeGreaterThan(0);
  expect(screen.queryByLabelText('Workout reminders')).toBeNull();
  expect(screen.getByText('Not available')).toBeTruthy();
  expect(screen.getByText(/aren't available in this version of Form/)).toBeTruthy();
  await act(async () => { expect(await f.settings().signOut()).toEqual({ status: 'saved', value: null }); });
  expect(screen.getByTestId('screen-sign-in')).toBeTruthy();
  expect(mockNotifications.loads).toBe(0); // loading the package without its component is what would crash
  await f.unmount(); expectSubscriptionsRemoved(f);
});
