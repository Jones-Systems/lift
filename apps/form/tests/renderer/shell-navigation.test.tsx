import 'react-native-gesture-handler/jestSetup';
import React, { useEffect, useRef, useState } from 'react';
import { afterEach, describe, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo, AppState, Pressable, Text, View } from 'react-native';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { FormRuntime } from '../../src/FormRuntime';
import { FormResources } from '../../src/api/resources';
import * as scheduleCodec from '../../src/api/schedule';
import { createSourceTrainingResources } from '../../src/api/sourceTrainingResources';
import { ApiError, FormTransport, type SessionStorage } from '../../src/api/transport';
import type { HomeSlotContext } from '../../src/features/contract';
import { useReduceMotion } from '../../src/features/shared/motionProvider';
import { useToast, type ToastApi } from '../../src/features/shared/toast';
import { TrainingSlot } from '../../src/features/training';
import { SettingsScreen } from '../../src/settings/SettingsScreen';

// The test renderer has no native tags, so findNodeHandle would return null and focus could never be observed.
jest.mock('react-native/Libraries/ReactNative/RendererProxy', () => ({
  ...jest.requireActual<object>('react-native/Libraries/ReactNative/RendererProxy'),
  findNodeHandle: (ref: unknown) => (ref ? 7 : null),
}));

// The signed-in shell mounted through FormRuntime over a synthetic transport: layers, Back labels, toasts across
// phases, Reduce Motion and focus return. Nothing here reaches a real server.

// Jest cannot run the lazy `import()` the resources use for the schedule codec and source training, so the same
// modules are handed over synchronously; everything else is the production class.
class JestResources extends FormResources {
  constructor(api: FormTransport, private readonly alive?: () => boolean) {
    super(api, alive);
    Object.assign(this, { scheduleCodec: async () => scheduleCodec });
  }
  override boundTo(isCurrent: () => boolean): FormResources {
    const auth = this.api.captureAuthContext();
    return new JestResources(this.api as FormTransport, () => auth.isCurrent() && isCurrent() && (this.alive?.() ?? true));
  }
  override async sourceTraining() {
    const assertCurrent = (write = false) => {
      if (!this.alive || !this.alive()) throw new ApiError(409, 'session_changed', 'Source training requires the original bound account session.', write, write);
    };
    assertCurrent();
    return createSourceTrainingResources((path, method, body, key) => (this as unknown as { request(...args: unknown[]): Promise<never> })
      .request(path, method, body, key), assertCurrent);
  }
}

const origin = 'https://form.renderer.invalid';
const stamp = '2026-12-01T00:00:00.000Z';
const TODAY = '2026-12-09';
// `Response.json()` builds its objects in Node's realm; the strict wire decoders only accept this realm's plain objects.
const json = (value: unknown, status = 200, headers = {}) => {
  const text = JSON.stringify(value);
  const response = new Response(text, { status, headers });
  Object.defineProperty(response, 'json', { value: async () => JSON.parse(text) });
  return response;
};
const wire = <T,>(value: T): T => JSON.parse(JSON.stringify(value));

const planWire = (id: string, name: string) => ({
  id, revision: 1, archived: false, createdAt: stamp, updatedAt: stamp, name, minutes: 40,
  items: [{ id: `${id}-item`, exerciseId: 'squat', setTarget: 3, repMin: 6, repMax: 10, targetKg: 0 }],
});
const PLANS = [planWire('pa', 'Full body A'), planWire('pb', 'Full body B')];
const EXERCISES = [{ id: 'squat', name: 'Squat', loadLabel: 'kg', retired: false, provenance: {}, requiredConstraints: [], cues: [] }];
const account = (id: string) => ({ accountId: id, appAccountToken: `synthetic-${id}`,
  onboarding: { revision: 1, step: 'review', answers: {}, preferences: {}, status: 'completed', completedAt: null },
  profile: { revision: 4, name: id, age: null, heightCm: null, weightKg: null, trainingBackground: 'returning', injuryHistory: '', goals: ['stronger'] },
  preferences: { revision: 7, appMode: 'basic', mascot: 'none', animationStyle: 'short', loadUnit: 'kg', heightUnit: 'cm', coachVoice: 'direct',
    communication: 'concise', trainingDaysPerWeek: 3, sessionMinutes: 35, equipment: ['dumbbells'], remindersEnabled: false } });
const week = () => ({ revision: 3, derived: false, zone: 'America/New_York', today: TODAY,
  template: [{ weekday: 1, planId: 'pa' }, { weekday: 3, planId: 'pb' }, { weekday: 5, planId: 'pa' }], changes: [],
  days: [{ date: TODAY, planId: 'pb', planName: 'Full body B', status: 'planned' }] });

type Harness = Awaited<ReturnType<typeof mountShell>>;
let motionListeners: ((enabled: boolean) => void)[] = [];

async function mountShell(options: { renderHome?: (ctx: HomeSlotContext) => React.ReactNode; holdRestore?: boolean; initial?: 'signed-in' | 'signed-out' } = {}) {
  motionListeners = [];
  jest.spyOn(AppState, 'addEventListener').mockImplementation(() => ({ remove() {} }) as ReturnType<typeof AppState.addEventListener>);
  jest.spyOn(AccessibilityInfo, 'addEventListener').mockImplementation(((event: string, listener: (enabled: boolean) => void) => {
    if (event === 'reduceMotionChanged') motionListeners.push(listener);
    return { remove() { motionListeners = motionListeners.filter(entry => entry !== listener); } };
  }) as unknown as typeof AccessibilityInfo.addEventListener);
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
  const focus = jest.spyOn(AccessibilityInfo, 'setAccessibilityFocus').mockImplementation(() => undefined);
  let current = 'original';
  let stored: string | null = options.initial === 'signed-out' ? null : JSON.stringify({ version: 1, baseURL: origin, token: 'synthetic-original' });
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  const storage: SessionStorage = {
    async load() { if (options.holdRestore) await gate; return stored; },
    async save(value) { stored = value; },
    async clear() { stored = null; },
  };
  const calls: string[] = [];
  const api = new FormTransport(origin, storage, async (url, init) => {
    const path = new URL(String(url)).pathname;
    calls.push(`${String(init?.method ?? 'GET').toUpperCase()} ${path}`);
    const authorization = new Headers(init?.headers).get('Authorization');
    switch (path) {
      case '/api/auth/get-session': return json({ session: { id: 's', token: authorization?.slice(7), userId: current, expiresAt: new Date(Date.now() + 3_600_000).toISOString() }, user: { id: current } });
      case '/api/auth/sign-out': return json({ success: true });
      case '/api/auth/sign-in/email': current = 'replacement'; return json({}, 200, { 'set-auth-token': 'synthetic-replacement' });
      case '/v1/capabilities': return json({ authentication: { emailPassword: { status: 'configured', registration: 'closed', passwordRecovery: 'unconfigured' },
        apple: { status: 'unconfigured' }, google: { status: 'unconfigured' }, phone: { status: 'unconfigured' }, session: { transport: 'bearer', expiresInSeconds: 3600 } } });
      case '/v1/me': return json(account(current));
      case '/v1/me/settings': return json({ accountId: current, identity: { displayName: current, email: `${current}@example.invalid`,
        signInMethods: ['emailPassword'], displayNameSource: 'formProfile', phoneNumber: null, emailVerified: true }, capabilities: {}, policies: {} });
      case '/v1/entitlements': return json({ accountId: current, grants: [], active: [], purchases: { status: 'unconfigured', environment: 'Sandbox',
        chargesEnabled: false, verification: 'apple_jws_offline', onlineCertificateRevocation: false } });
      case '/v1/plans': return json({ items: PLANS });
      case '/v1/exercises': return json({ items: EXERCISES });
      case '/v1/history': return json({ items: [], nextBefore: null });
      case '/v1/stats': return json({ confirmedSets: 0, repetitions: 0, volumeKg: 0, completedSessions: 0, byExercise: [],
        units: { load: 'kg', volume: 'kg-repetitions' }, includesActiveConfirmedSets: true });
      case '/v1/schedule': return json(week());
      default: return json({ error: { code: 'not_found', message: `Unexpected synthetic request: ${path}` } }, 404);
    }
  });
  const resources = new JestResources(api);
  let homeCtx!: HomeSlotContext;
  const home = options.renderHome ?? (ctx => <TrainingSlot {...ctx} />);
  const view = await render(<FormRuntime resources={resources}
    renderHome={ctx => { homeCtx = ctx; return home(ctx); }}
    renderSettings={ctx => <SettingsScreen {...ctx} />} />);
  return { view, calls, focus, release, ctx: () => homeCtx, setCurrent: (id: string) => { current = id; } };
}

const flush = async () => { await act(async () => { await new Promise(resolve => setImmediate(resolve)); }); };
const tap = async (testID: string) => { await fireEvent.press(screen.getByTestId(testID)); await flush(); };
/** A retained Home under a pushed screen is display:none, so hidden elements count for it. */
const retained = (testID: string) => screen.getByTestId(testID, { includeHiddenElements: true });
const backLabel = () => screen.getByTestId('a-back').props.accessibilityLabel as string;
const hosts = () => screen.queryAllByTestId('toast-host').length;
async function signOutThroughSettings() {
  await tap('a-sign-out');
  await tap('a-signout-confirm');
  await screen.findByTestId('screen-sign-in');
}
async function signInAgain() {
  await fireEvent.press(screen.getByTestId('a-signin-email'));
  await fireEvent.changeText(screen.getByTestId('a-email-field'), 'replacement@example.invalid');
  await fireEvent.changeText(screen.getByTestId('a-password-field'), 'synthetic-password');
  await fireEvent.press(screen.getByTestId('a-email-submit'));
}

afterEach(async () => { await cleanup(); });

/** A stand-in Home: counts its mounts, keeps local state (what a retained workout is), reports Reduce Motion, exposes a toast. */
const probe = { mounts: 0, unmounts: 0, toast: null as ToastApi | null };
function ProbeHome({ ctx }: { ctx: HomeSlotContext }) {
  const [count, setCount] = useState(0);
  const reduce = useReduceMotion();
  const toast = useToast();
  const latest = useRef(toast); latest.current = toast;
  useEffect(() => { probe.mounts += 1; probe.toast = latest.current; return () => { probe.unmounts += 1; }; }, []);
  useEffect(() => { probe.toast = toast; }, [toast]);
  return (
    <View testID="screen-today">
      <Text testID="probe-count">{`count:${count}`}</Text>
      <Text testID="probe-motion">{reduce ? 'motion:reduced' : 'motion:full'}</Text>
      <Pressable testID="probe-bump" onPress={() => setCount(value => value + 1)}><Text>bump</Text></Pressable>
      <Pressable testID="a-account-entry" onPress={() => ctx.openSettings()}><Text>settings</Text></Pressable>
      <Pressable testID="probe-settings-from-coach" onPress={() => ctx.openSettings('Coach')}><Text>settings from coach</Text></Pressable>
    </View>
  );
}
const probeHome = (ctx: HomeSlotContext) => <ProbeHome ctx={ctx} />;
const resetProbe = () => { probe.mounts = 0; probe.unmounts = 0; probe.toast = null; };

describe('one foundation across every shell phase', () => {
  test('a single toast host exists while restoring, signed in, in Settings and after signing out', async () => {
    resetProbe();
    const h = await mountShell({ renderHome: probeHome, holdRestore: true });
    expect(screen.queryByTestId('screen-today')).toBeNull();
    expect(hosts()).toBe(1);
    await act(async () => { h.release(); });
    await screen.findByTestId('screen-today');
    expect(hosts()).toBe(1);
    await tap('a-account-entry');
    expect(hosts()).toBe(1);
    await signOutThroughSettings();
    expect(hosts()).toBe(1);
  });

  test('a toast shown in one session is gone after sign-out and does not return when signing in again', async () => {
    resetProbe();
    await mountShell({ renderHome: probeHome });
    await screen.findByTestId('screen-today');
    await act(async () => { probe.toast!.show({ tone: 'info', title: 'Saved for later', testID: 'probe', persistent: true }); });
    expect(screen.getByTestId('toast-probe')).toBeTruthy();
    await tap('a-account-entry');
    expect(screen.getByTestId('toast-probe')).toBeTruthy();
    await signOutThroughSettings();
    expect(screen.queryByTestId('toast-probe')).toBeNull();
    await signInAgain();
    await screen.findByTestId('screen-today');
    expect(screen.queryByTestId('toast-probe')).toBeNull();
    expect(hosts()).toBe(1);
  });
});

describe('Home stays mounted under pushed screens', () => {
  test('Settings, Access and Plans push and pop without remounting Home or losing its state', async () => {
    resetProbe();
    await mountShell({ renderHome: probeHome });
    await screen.findByTestId('screen-today');
    await fireEvent.press(screen.getByTestId('probe-bump'));
    await fireEvent.press(screen.getByTestId('probe-bump'));
    expect(retained('probe-count').props.children).toBe('count:2');
    expect(probe.mounts).toBe(1);
    await tap('a-account-entry');
    expect(screen.getByTestId('screen-settings')).toBeTruthy();
    expect(retained('shell-home-layer')).toBeTruthy();
    expect(retained('probe-count').props.children).toBe('count:2');
    await tap('a-row-plans');
    expect(retained('probe-count').props.children).toBe('count:2');
    await tap('a-back');
    expect(screen.getByTestId('screen-settings')).toBeTruthy();
    await tap('a-back');
    expect(screen.queryByTestId('screen-settings')).toBeNull();
    expect(retained('probe-count').props.children).toBe('count:2');
    expect(probe.mounts).toBe(1);
    expect(probe.unmounts).toBe(0);
  });

  test('signing in again starts Home fresh: the previous session’s Home state does not survive', async () => {
    resetProbe();
    await mountShell({ renderHome: probeHome });
    await screen.findByTestId('screen-today');
    await fireEvent.press(screen.getByTestId('probe-bump'));
    await tap('a-account-entry');
    await signOutThroughSettings();
    expect(probe.unmounts).toBe(1);
    await signInAgain();
    await screen.findByTestId('screen-today');
    expect(retained('probe-count').props.children).toBe('count:0');
    expect(probe.mounts).toBe(2);
  });
});

describe('Back labels name the screen that opened the pushed one', () => {
  test('Settings opened from Today says Today; from Coach says Coach; Access from Settings says Settings', async () => {
    resetProbe();
    await mountShell({ renderHome: probeHome });
    await screen.findByTestId('screen-today');
    await tap('a-account-entry');
    expect(backLabel()).toBe('Back to Today');
    await tap('a-row-access');
    expect(backLabel()).toBe('Back to Settings');
    await tap('a-back');
    await tap('a-back');
    await tap('probe-settings-from-coach');
    expect(screen.getByTestId('screen-settings')).toBeTruthy();
    expect(backLabel()).toBe('Back to Coach');
  });

  test('from the real tabs: Today → Settings, Plan → Plans, Coach → Plans, Coach → All movements, Coach → Edit plan', async () => {
    await mountShell();
    await screen.findByTestId('a-today-title');
    await tap('a-account-entry');
    expect(backLabel()).toBe('Back to Today');
    await tap('a-back');

    await fireEvent.press(screen.getByLabelText('Plan'));
    await screen.findByTestId('screen-week');
    await tap('a-week-plans');
    expect(backLabel()).toBe('Back to Plan');
    await tap('a-back');

    await fireEvent.press(screen.getByLabelText('Coach'));
    await screen.findByTestId('screen-coach');
    await tap('a-coach-plans');
    expect(backLabel()).toBe('Back to Coach');
    await tap('a-back');

    await tap('a-coach-cues-all');
    expect(backLabel()).toBe('Back to Coach');
    await tap('a-back');

    await tap('a-coach-edit-plan');
    expect(backLabel()).toBe('Back to Coach');
    await tap('a-back');
    expect(screen.getByTestId('screen-coach')).toBeTruthy();
  });

  test('a movement opened from the Coach hub reads Coach, and Back returns to the hub', async () => {
    await mountShell();
    await screen.findByTestId('a-today-title');
    await fireEvent.press(screen.getByLabelText('Coach'));
    await screen.findByTestId('screen-coach');
    await tap('a-coach-cue-squat');
    expect(backLabel()).toBe('Back to Coach');
    await tap('a-back');
    expect(screen.getByTestId('screen-coach')).toBeTruthy();
  });
});

describe('Reduce Motion', () => {
  test('a system change re-renders the retained Home and the pushed screens’ shell without a remount', async () => {
    resetProbe();
    await mountShell({ renderHome: probeHome });
    await screen.findByTestId('screen-today');
    await flush();
    expect(retained('probe-motion').props.children).toBe('motion:full');
    expect(motionListeners.length).toBeGreaterThan(0);
    await act(async () => { motionListeners.forEach(listener => listener(true)); });
    expect(retained('probe-motion').props.children).toBe('motion:reduced');
    await tap('a-account-entry');
    expect(retained('probe-motion').props.children).toBe('motion:reduced');
    await act(async () => { motionListeners.forEach(listener => listener(false)); });
    expect(retained('probe-motion').props.children).toBe('motion:full');
    expect(probe.mounts).toBe(1);
  });
});

describe('focus returns to the row that opened a sheet', () => {
  const wait = (ms: number) => act(async () => { await new Promise(resolve => setTimeout(resolve, ms)); });
  const toCoach = async () => {
    const h = await mountShell();
    await screen.findByTestId('a-today-title');
    await fireEvent.press(screen.getByLabelText('Coach'));
    await screen.findByTestId('screen-coach');
    h.focus.mockClear();
    return h;
  };

  test('after the sheet closes, focus goes back to the Coach row that opened it', async () => {
    const h = await toCoach();
    await tap('a-coach-equipment');
    expect(screen.getByTestId('a-edit-equipment-sheet')).toBeTruthy();
    await tap('a-edit-equipment-close');
    expect(screen.queryByTestId('a-edit-equipment-sheet')).toBeNull();
    expect(h.focus).not.toHaveBeenCalled();
    await wait(700);
    expect(h.focus).toHaveBeenCalledTimes(1);
    expect(h.focus).toHaveBeenCalledWith(7);
    await wait(700);
    expect(h.focus).toHaveBeenCalledTimes(1);
  });

  test('a sheet opened again before the restore keeps its own focus: nothing is restored while it is open', async () => {
    const h = await toCoach();
    await tap('a-coach-equipment');
    await tap('a-edit-equipment-close');
    await tap('a-coach-style');
    await wait(700);
    expect(screen.getByText('How should your coach talk to you?')).toBeTruthy();
    expect(h.focus).not.toHaveBeenCalled();
  });

  test('the Settings rows mark themselves the same way', async () => {
    const h = await mountShell({ renderHome: probeHome });
    await screen.findByTestId('screen-today');
    await tap('a-account-entry');
    h.focus.mockClear();
    await tap('a-row-name');
    await tap('a-edit-name-close');
    await wait(700);
    expect(h.focus).toHaveBeenCalledTimes(1);
  });
});
