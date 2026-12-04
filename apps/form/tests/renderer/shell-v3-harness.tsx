// Shared fixtures for the shell's v3 onboarding renderer tests (not a test file): the signed-in shell mounted through
// FormRuntime over a synthetic transport, with in-memory onboarding device stores and the v3 flag on. Nothing here
// reaches a real server. The Reanimated mock jumps to final values, so these tests prove structure and state.
import React from 'react';
import { jest } from '@jest/globals';
import { AccessibilityInfo, AppState } from 'react-native';
import { act, render, screen } from '@testing-library/react-native';
import { FormRuntime } from '../../src/FormRuntime';
import { FormResources } from '../../src/api/resources';
import * as scheduleCodec from '../../src/api/schedule';
import { createSourceTrainingResources } from '../../src/api/sourceTrainingResources';
import { ApiError, FormTransport, type SessionStorage } from '../../src/api/transport';
import type { HomeSlotContext } from '../../src/features/contract';
import { setOnboardingStoresForTests } from '../../src/features/onboarding/v3/OnboardingEntry';
import { setOnboardingV3ForTests } from '../../src/features/onboarding/v3/flags';
import { TrainingSlot } from '../../src/features/training';
import { SettingsScreen } from '../../src/settings/SettingsScreen';
import { stores as deviceStores } from './onboarding-v3-harness';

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

export const origin = 'https://form.renderer.invalid';
export const stamp = '2026-12-01T00:00:00.000Z';
export const TODAY = '2026-12-09';
// `Response.json()` builds its objects in Node's realm; the strict wire decoders only accept this realm's plain objects.
export const json = (value: unknown, status = 200, headers = {}) => {
  const text = JSON.stringify(value);
  const response = new Response(text, { status, headers });
  Object.defineProperty(response, 'json', { value: async () => JSON.parse(text) });
  return response;
};

export const planWire = (id: string, name: string, extra: object = {}) => ({
  id, revision: 1, archived: false, createdAt: stamp, updatedAt: stamp, name, minutes: 40,
  items: [{ id: `${id}-item`, exerciseId: 'squat', setTarget: 3, repMin: 6, repMax: 10, targetKg: 0 }], ...extra,
});
export const EXERCISES = [{ id: 'squat', name: 'Squat', loadLabel: 'kg', retired: false, provenance: {}, requiredConstraints: [], cues: [] }];

export const accountWire = (id: string, status: 'draft' | 'completed') => ({ accountId: id, appAccountToken: `synthetic-${id}`,
  onboarding: { revision: 1, step: status === 'completed' ? 'review' : 'name', answers: {}, preferences: {}, status, completedAt: null },
  profile: { revision: 4, name: 'Rowan', age: null, heightCm: null, weightKg: null, trainingBackground: 'returning', injuryHistory: '', goals: ['stronger'] },
  preferences: { revision: 7, appMode: 'basic', mascot: 'none', animationStyle: 'short', loadUnit: 'kg', heightUnit: 'cm', coachVoice: 'direct',
    communication: 'concise', trainingDaysPerWeek: 3, sessionMinutes: 35, equipment: ['dumbbells'], remindersEnabled: false } });

/** A schedule with no template: Today resolves from the plans and the account alone. */
export const emptyWeek = () => ({ revision: 3, derived: false, zone: 'America/New_York', today: TODAY, template: [], changes: [], days: [] });

export type ShellOptions = {
  /** The v3 mount gate; default on. */
  v3?: boolean;
  /** Runs against the in-memory device stores (a draft, a commitment, a handoff marker) before the shell mounts. */
  seed?: (device: ReturnType<typeof deviceStores>) => Promise<void>;
  signedIn?: boolean;
  status?: 'draft' | 'completed';
  /** One entry per `GET /v1/plans`, in order; the last one repeats. A function waits (a held request). */
  plans?: (unknown[] | (() => Promise<unknown[]>))[];
  renderHome?: (ctx: HomeSlotContext) => React.ReactNode;
  /** Extra routes: return a Response to answer, or undefined to fall through. */
  route?: (path: string, init: RequestInit | undefined, url: URL) => Response | undefined | Promise<Response | undefined>;
};

/** Mounts the shell with the v3 flag on and fresh in-memory device stores (draft, commitment and handoff marker). */
export async function mountShellV3(options: ShellOptions = {}) {
  jest.spyOn(AppState, 'addEventListener').mockImplementation(() => ({ remove() {} }) as ReturnType<typeof AppState.addEventListener>);
  jest.spyOn(AccessibilityInfo, 'addEventListener').mockImplementation((() => ({ remove() {} })) as unknown as typeof AccessibilityInfo.addEventListener);
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
  jest.spyOn(AccessibilityInfo, 'setAccessibilityFocus').mockImplementation(() => undefined);
  setOnboardingV3ForTests(options.v3 ?? true);
  const device = deviceStores();
  setOnboardingStoresForTests({ drafts: device.drafts, commitments: device.commitments, handoffs: device.handoffs });
  await options.seed?.(device);
  const status = options.status ?? 'completed';
  let stored: string | null = options.signedIn === false ? null : JSON.stringify({ version: 1, baseURL: origin, token: 'synthetic-original' });
  const storage: SessionStorage = {
    async load() { return stored; },
    async save(value) { stored = value; },
    async clear() { stored = null; },
  };
  const calls: string[] = [];
  const queue = [...(options.plans ?? [[]])];
  const nextPlans = async () => {
    const entry = queue.length > 1 ? queue.shift()! : queue[0]!;
    return typeof entry === 'function' ? entry() : entry;
  };
  const api = new FormTransport(origin, storage, async (url, init) => {
    const parsed = new URL(String(url)), path = parsed.pathname;
    calls.push(`${String(init?.method ?? 'GET').toUpperCase()} ${path}`);
    const authorization = new Headers(init?.headers).get('Authorization');
    const custom = await options.route?.(path, init, parsed);
    if (custom) return custom;
    switch (path) {
      case '/api/auth/get-session': return json({ session: { id: 's', token: authorization?.slice(7), userId: 'acct-1', expiresAt: new Date(Date.now() + 3_600_000).toISOString() }, user: { id: 'acct-1' } });
      case '/api/auth/sign-out': return json({ success: true });
      case '/v1/capabilities': return json({ authentication: { emailPassword: { status: 'configured', registration: 'closed', passwordRecovery: 'unconfigured' },
        apple: { status: 'unconfigured' }, google: { status: 'unconfigured' }, phone: { status: 'unconfigured' }, session: { transport: 'bearer', expiresInSeconds: 3600 } } });
      case '/v1/me': return json(accountWire('acct-1', status));
      case '/v1/me/settings': return json({ accountId: 'acct-1', identity: { displayName: 'Rowan', email: 'rowan@example.invalid',
        signInMethods: ['emailPassword'], displayNameSource: 'formProfile', phoneNumber: null, emailVerified: true }, capabilities: {}, policies: {} });
      case '/v1/entitlements': return json({ accountId: 'acct-1', grants: [], active: [], purchases: { status: 'unconfigured', environment: 'Sandbox',
        chargesEnabled: false, verification: 'apple_jws_offline', onlineCertificateRevocation: false } });
      case '/v1/plans': return json({ items: await nextPlans() });
      case '/v1/exercises': return json({ items: EXERCISES });
      case '/v1/history': return json({ items: [], nextBefore: null });
      case '/v1/stats': return json({ confirmedSets: 0, repetitions: 0, volumeKg: 0, completedSessions: 0, byExercise: [],
        units: { load: 'kg', volume: 'kg-repetitions' }, includesActiveConfirmedSets: true });
      case '/v1/schedule': return json(emptyWeek());
      default: return json({ error: { code: 'not_found', message: `Unexpected synthetic request: ${path}` } }, 404);
    }
  });
  const resources = new JestResources(api);
  const homes: HomeSlotContext[] = [];
  const home = options.renderHome ?? (ctx => <TrainingSlot {...ctx} />);
  const view = await render(<FormRuntime resources={resources}
    renderHome={ctx => { homes.push(ctx); return home(ctx); }}
    renderSettings={ctx => <SettingsScreen {...ctx} />} />);
  return { view, calls, device, homes, ctx: () => homes[homes.length - 1]! };
}

export const flush = async () => { await act(async () => { await new Promise(resolve => setImmediate(resolve)); }); };
export const reset = () => { setOnboardingV3ForTests(null); setOnboardingStoresForTests(null); };
export const present = (testID: string) => screen.queryByTestId(testID) !== null;
