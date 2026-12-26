import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo } from 'react-native';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import type { Account, Plan } from '../../../src/api/domain';
import type { SettingsSlotContext } from '../../../src/features/contract';
import { FormResources } from '../../../src/api/resources';
import { createSourceTrainingResources } from '../../../src/api/sourceTrainingResources';
import { FormTransport } from '../../../src/api/transport';
import { FormRuntime } from '../../../src/FormRuntime';
import { membershipSlots } from '../../../src/membership/MembershipHost';
import { TrainingSlot } from '../../../src/features/training/TrainingSlot';
import { workout } from '../support/trainingHome';

// The plan setup just made has to stay on Today and in Plans, whatever happens to the refresh that follows.
jest.mock('expo-crypto', () => ({
  randomUUID: () => require('node:crypto').randomUUID(),
  CryptoDigestAlgorithm: { SHA256: 'sha256' },
  digestStringAsync: async (algorithm: string, value: string) => require('node:crypto').createHash(algorithm).update(value).digest('hex'),
}));
jest.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'device-only', isAvailableAsync: async () => true,
  getItemAsync: async () => null, setItemAsync: async () => {}, deleteItemAsync: async () => {},
}));
beforeEach(() => {
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
  // Load the source port statically to keep FormResources' dynamic import out of Jest.
  jest.spyOn(FormResources.prototype, 'sourceTraining').mockImplementation(async function (this: FormResources) {
    return createSourceTrainingResources(this.api.request.bind(this.api), () => {});
  });
});
afterEach(async () => { await cleanup(); jest.restoreAllMocks(); });

const origin = 'https://form.renderer.invalid', at = '2026-01-02T12:00:00.000Z';
const starter: Plan = { id: 'starter', name: 'Starter session', minutes: 35, revision: 0, archived: false, createdAt: at, updatedAt: at,
  items: [{ id: 'one', exerciseId: 'goblet-squat', setTarget: 1, repMin: 8, repMax: 12, targetKg: 0 }] };
const json = (value: unknown, status = 200, headers = {}) => {
  const text = JSON.stringify(value), response = new Response(text, { status, headers });
  response.json = async () => JSON.parse(text);
  return response;
};
const newAccount = (accountId: string): Account => ({
  accountId, appAccountToken: `token-${accountId}`,
  onboarding: { revision: 6, step: 'review', status: 'draft', completedAt: null,
    answers: { name: accountId, goals: ['stronger'], trainingBackground: 'new', injuryHistory: '' },
    preferences: { trainingDaysPerWeek: 3, sessionMinutes: 35, equipment: ['bodyweight'] } },
  profile: { revision: 2, name: accountId, age: null, heightCm: null, weightKg: null, trainingBackground: null, goals: [], injuryHistory: '' },
  preferences: { revision: 4, appMode: 'basic', mascot: 'none', animationStyle: 'short', loadUnit: 'kg', heightUnit: 'cm',
    coachVoice: 'direct', communication: 'concise', trainingDaysPerWeek: 3, sessionMinutes: 35, equipment: [], remindersEnabled: false },
});
const settle = () => act(async () => { for (let i = 0; i < 12; i++) await new Promise(resolve => setImmediate(resolve)); });
const press = async (id: string) => { await fireEvent.press(screen.getByTestId(id)); await settle(); };
const tryAgain = async () => { await fireEvent.press(screen.getByRole('button', { name: 'Try again' })); await settle(); };

/** Ada opens the app on the last step of setup, or with setup finished. The next answers to a route come from `next`, in order. */
async function openSetup({ finished = false, preview = false } = {}) {
  let account = newAccount('ada'), stored: string | null = JSON.stringify({ version: 1, baseURL: origin, token: 'ada' });
  if (preview) account.appAccountToken = '11111111-1111-4111-8111-111111111111';
  if (finished) account.onboarding = { ...account.onboarding, status: 'completed', completedAt: at };
  const next: Record<string, (() => Promise<Response>)[]> = {};
  const server = { plans: [] as Plan[], next, settings: null as SettingsSlotContext | null,
    lose: (route: string) => { (next[route] ??= []).push(async () => { throw new TypeError('Network request failed'); }); } };
  const api = new FormTransport(origin, { async load() { return stored; }, async save(value) { stored = value; }, async clear() { stored = null; } },
    async (url, init) => {
      const route = `${init?.method ?? 'GET'} ${new URL(String(url)).pathname}`, planned = next[route]?.shift();
      if (planned) return planned();
      switch (route) {
        case 'GET /api/auth/get-session': return json({ session: { id: 'session', token: account.accountId, userId: account.accountId,
          expiresAt: new Date(Date.now() + 3_600_000).toISOString() }, user: { id: account.accountId } });
        case 'POST /api/auth/sign-out': return json({ success: true });
        case 'POST /api/auth/sign-in/email':
          account = newAccount('ben'); server.plans = [];
          account.onboarding = { ...account.onboarding, status: 'completed', completedAt: at };
          return json({}, 200, { 'set-auth-token': 'ben' });
        case 'GET /v1/capabilities': return json({ authentication: {
          emailPassword: { status: 'configured', registration: 'closed', passwordRecovery: 'unconfigured' },
          apple: { status: 'unconfigured' }, google: { status: 'unconfigured' }, phone: { status: 'unconfigured' },
          session: { transport: 'bearer', expiresInSeconds: 3600 } } });
        case 'GET /v1/me': return json(account);
        case 'GET /v1/me/settings': return json({ accountId: account.accountId, identity: { displayName: account.accountId,
          email: `${account.accountId}@example.invalid`, signInMethods: ['emailPassword'], displayNameSource: 'formProfile',
          phoneNumber: null, emailVerified: true }, capabilities: {}, policies: {} });
        case 'GET /v1/entitlements': return json({ accountId: account.accountId, grants: [], active: [], purchases: { status: 'unconfigured' } });
        case 'GET /v1/plans': return json({ items: server.plans });
        case 'GET /v1/exercises': return json({ items: [] });
        case 'GET /v1/workout-sessions/active': return json({ session: null });
        case 'GET /v1/history': return json({ items: [], nextBefore: null });
        case 'GET /v1/stats': return json({ completedSessions: 0, confirmedSets: 0, repetitions: 0, volumeKg: 0, byExercise: [],
          units: { load: 'kg', volume: 'kg-repetitions' }, includesActiveConfirmedSets: true });
        case 'POST /v1/me/onboarding/complete':
          account = { ...account, onboarding: { ...account.onboarding, revision: 7, status: 'completed', completedAt: at },
            profile: { ...account.profile, ...account.onboarding.answers, revision: 3 },
            preferences: { ...account.preferences, ...account.onboarding.preferences, revision: 5 } };
          return json(account.onboarding);
        case 'POST /v1/plans/first':
          server.plans = [starter];
          return json({ plan: starter, provenance: { schema: 'form.first-plan-provenance/v1', contextKey: 'context',
            profileRevision: 3, preferencesRevision: 5, selectedCandidateId: 'starter-bodyweight-1x1',
            sources: [{ id: 'form-generic-starter', revision: '1' }],
            candidates: [{ id: 'starter-bodyweight-1x1', status: 'eligible', gapCodes: [] }] } }, 201);
        default: throw new Error(`Unexpected synthetic request: ${route}`);
      }
    });
  return Object.assign(server, { async open() {
    await render(<FormRuntime resources={new FormResources(api)} reminders={null} renderHome={ctx => <TrainingSlot {...ctx} />}
      {...(preview ? membershipSlots(null) : {})}
      renderSettings={ctx => { server.settings = ctx; return null; }} />);
    await settle();
  } });
}
type Setup = Awaited<ReturnType<typeof openSetup>>;
const buildPlan = async () => {
  await fireEvent.press(screen.getByRole('button', { name: 'Build my plan' })); await settle();
  expect(screen.getByTestId('screen-onboarding-ready')).toHaveTextContent('Starter session', { exact: false });
};
const today = () => screen.getByTestId('screen-today', { includeHiddenElements: true });
/** Opens Plans the way Settings does. Today stays mounted underneath. */
const openPlans = async (server: Setup) => {
  await press('a-account-entry');
  await act(async () => { server.settings!.openPlans(); }); await settle();
};

test('an approved account finishes setup before Plus and keeps its grant when the setup refresh finishes late', async () => {
  const server = await openSetup({ preview: true });
  const preview = { accountId: 'ada', eligible: true, skipped: false };
  server.next['GET /v1/me/plus-preview'] = [async () => json(preview)];
  await server.open();
  await buildPlan();
  expect(screen.queryByTestId('screen-membership')).toBeNull();
  const before = { accountId: 'ada', appAccountToken: '11111111-1111-4111-8111-111111111111',
    grants: [], active: [], purchases: { status: 'unconfigured' } };
  let finish!: (response: Response) => void;
  const slow = new Promise<Response>(resolve => { finish = resolve; });
  server.next['GET /v1/entitlements'] = [() => slow, async () => json({ ...before, active: ['form_plus'],
    grants: [{ id: 'synthetic', source: 'preview', entitlement: 'form_plus', environment: 'zero_charge',
      active: true, grantedAt: at, expiresAt: null }] })];
  server.next['POST /v1/me/plus-preview'] = [async () => json({ ...preview, skipped: true })];
  try {
    await press('a-go-today');
    await press('membership-continue');
    await press('membership-skip');
    expect(screen.getByTestId('screen-today')).toHaveTextContent('Starter session', { exact: false });
  } finally {
    await act(async () => { finish(json(before)); });
  }
  await settle();
  await press('a-account-entry');
  expect(server.settings!.entitlements?.active).toEqual(['form_plus']);
});

test.each(['GET /v1/me', 'GET /v1/entitlements', 'GET /v1/plans', 'GET /v1/exercises'])(
  'the new plan is on Today and in Plans although %s failed right after setup', async route => {
    const server = await openSetup();
    await server.open();
    await buildPlan();
    server.lose(route);
    await press('a-go-today');
    expect(today()).toHaveTextContent('Starter session', { exact: false });
    expect(today()).not.toHaveTextContent('Create a plan', { exact: false });
    expect(screen.getByTestId('a-today-primary')).toHaveTextContent('Start');

    await openPlans(server);
    expect(screen.getByTestId('a-plan-active')).toHaveTextContent('Starter session', { exact: false });
    await tryAgain();
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
    expect(screen.getByTestId('a-plan-active')).toHaveTextContent('Starter session', { exact: false });
  });

test.each([
  { now: 'removed', plans: [] },
  { now: 'archived', plans: [{ ...starter, revision: 1, archived: true }] },
  { now: 'renamed', plans: [{ ...starter, revision: 1, name: 'Renamed session' }] },
])('the next refresh that works replaces the new plan when it was $now meanwhile', async ({ plans }) => {
  const server = await openSetup();
  await server.open();
  await buildPlan();
  server.lose('GET /v1/me');
  await press('a-go-today');
  server.plans = plans;
  await openPlans(server);
  await tryAgain();
  expect(screen.queryByText('Starter session', { includeHiddenElements: true })).toBeNull();
  expect(screen.queryAllByText('Renamed session', { includeHiddenElements: true }).length > 0).toBe(plans[0]?.name === 'Renamed session');
});

test('leaving a plan edit whose reply was lost shows the plan the server saved', async () => {
  const server = await openSetup();
  await server.open();
  await buildPlan();
  await press('a-go-today');
  await openPlans(server);
  await press('a-plan-edit');
  await fireEvent.changeText(screen.getByLabelText('Plan name'), 'Renamed session');
  server.next['PATCH /v1/plans/starter'] = [async () => {
    server.plans = [{ ...starter, revision: 1, name: 'Renamed session' }];
    throw new TypeError('Network request failed');
  }];
  await press('a-plan-done');
  await press('a-back');
  await press('a-plan-leave-discard');
  expect(screen.getByTestId('a-plan-active')).toHaveTextContent('Renamed session', { exact: false });
});

test.each(['empty', 'failed'] as const)('a plan list requested before setup finished cannot replace the new plan when it comes back %s', async late => {
  const server = await openSetup();
  let release!: () => void;
  const held = new Promise<void>(resolve => { release = resolve; });
  server.next['GET /v1/plans'] = [async () => { await held; if (late === 'failed') throw new TypeError('Network request failed'); return json({ items: [] }); }];
  await server.open();
  await buildPlan();
  if (late === 'empty') server.lose('GET /v1/me');
  await press('a-go-today');
  await act(async () => { release(); }); await settle();
  expect(today()).toHaveTextContent('Starter session', { exact: false });
  await openPlans(server);
  expect(screen.getByTestId('a-plan-active')).toHaveTextContent('Starter session', { exact: false });
  // Only the newest request says whether Plans is up to date.
  expect(!!screen.queryByRole('button', { name: 'Try again' })).toBe(late === 'empty');
});

test.each(['answered', 'failed'] as const)('the new plan is gone after signing out, and the next person never sees it when their plan list is %s', async reply => {
  const server = await openSetup();
  await server.open();
  await buildPlan();
  // Ada's refresh is still on its way when she signs out.
  let release!: () => void;
  const held = new Promise<void>(resolve => { release = resolve; }), hers = server.plans;
  server.next['GET /v1/plans'] = [async () => { await held; return json({ items: hers }); }];
  await press('a-go-today');
  expect(today()).toHaveTextContent('Starter session', { exact: false });
  await press('a-account-entry');
  await act(async () => { await server.settings!.signOut(); }); await settle();
  expect(screen.queryByText('Starter session', { includeHiddenElements: true })).toBeNull();

  if (reply === 'failed') server.lose('GET /v1/plans');
  await press('a-signin-email');
  await fireEvent.changeText(screen.getByTestId('a-email-field-input'), 'ben@example.invalid');
  await fireEvent.changeText(screen.getByTestId('a-password-field-input'), 'Synthetic-password-1');
  await press('a-email-submit');
  await act(async () => { release(); }); await settle();
  expect(today()).toHaveTextContent('Hello, ben.', { exact: false });
  expect(screen.queryByText('Starter session', { includeHiddenElements: true })).toBeNull();
});

test.each([
  { what: 'the plans', lost: ['plans'] }, { what: 'the plans and the open workout', lost: ['plans', 'workout-sessions/active'] },
])('Today and Workout do not say there is no plan when $what could not be read', async ({ lost }) => {
  const server = await openSetup({ finished: true });
  server.plans = [starter];
  for (const route of lost) server.lose(`GET /v1/${route}`);
  await server.open();
  expect(screen.queryByText('Create a plan')).toBeNull();
  expect(today()).toHaveTextContent('Check your connection', { exact: false });

  await fireEvent.press(screen.getByRole('tab', { name: 'Workout' })); await settle();
  expect(screen.queryByText('No plans yet.')).toBeNull();
  expect(screen.queryByText('Create a plan')).toBeNull();
  await tryAgain();
  expect(screen.getByTestId('a-start-plan-starter')).toHaveTextContent('Starter session', { exact: false });

  await fireEvent.press(screen.getByRole('tab', { name: 'Today' })); await settle();
  expect(screen.getByTestId('a-today-primary')).toHaveTextContent('Start');
});

test('a failed exercise refresh warns on resume alongside the last known constraints', async () => {
  const server = await openSetup({ finished: true });
  const session = workout('open', 'Morning session');
  server.next['GET /v1/exercises'] = [async () => json({ items: [{
    id: 'row', name: 'Dumbbell row', loadLabel: 'kg', retired: false, provenance: {}, cues: [],
    requiredConstraints: [{ id: 'range', text: 'Comfortable range', required: true }],
  }] })];
  server.next['GET /v1/workout-sessions/active'] = [async () => json({ session })];
  server.next['GET /v1/workout-sessions/open'] = [async () => json(session), async () => json(session)];
  await server.open();
  await press('a-account-entry');
  server.lose('GET /v1/exercises');
  await act(async () => { await server.settings!.reload(); server.settings!.close(); });
  await settle();
  await press('a-today-primary');
  expect(screen.getByText('Comfortable range')).toBeVisible();
  expect(screen.getByText('Current safety constraints are unavailable for this movement.')).toBeVisible();
});

test('plans still being read are not shown as none, and an account without any is still offered one', async () => {
  const server = await openSetup({ finished: true });
  let release!: () => void;
  const held = new Promise<void>(resolve => { release = resolve; });
  server.next['GET /v1/plans'] = [async () => { await held; return json({ items: [] }); }];
  await server.open();
  expect(screen.queryByText('Create a plan')).toBeNull();
  await act(async () => { release(); }); await settle();
  expect(screen.getByTestId('a-today-primary')).toHaveTextContent('Create a plan');
});
