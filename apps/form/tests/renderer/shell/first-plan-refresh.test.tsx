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
  const server = { plans: [] as object[], next, settings: null as SettingsSlotContext | null, writes: [] as string[],
    creates: [] as { key: string | null; body: object }[],
    lose: (route: string) => { (next[route] ??= []).push(async () => { throw new TypeError('Network request failed'); }); } };
  const api = new FormTransport(origin, { async load() { return stored; }, async save(value) { stored = value; }, async clear() { stored = null; } },
    async (url, init) => {
      const route = `${init?.method ?? 'GET'} ${new URL(String(url)).pathname}`, planned = next[route]?.shift();
      if (route === 'POST /v1/plans') server.creates.push({ key: new Headers(init?.headers).get('Idempotency-Key'), body: JSON.parse(String(init?.body)) });
      if (route.startsWith('PATCH /v1/plans/')) server.writes.push(route);
      if (route === 'POST /v1/workout-sessions') server.writes.push(JSON.parse(String(init?.body)).planId);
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
        case 'GET /v1/schedule': return json({ revision: 0, derived: true, zone: 'UTC', today: '2027-03-03',
          template: [], changes: [], days: [] });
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

const second = { ...starter, id: 'second', name: 'Second plan' };
const later = { ...starter, schema: 'form.source-prescription-plan/v2' };

test('an omitted B never brings an older week’s B into Today or Start after A', async () => {
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  const server = await openSetup({ finished: true });
  const day = (letter: string, place: number) => ({ ...starter, id: letter, name: `Full body ${letter}`,
    items: [{ ...starter.items[0]!, id: `starter-w${place}of3-row` }] });
  const a = day('A', 1), b = day('B', 2), old = '2025-12-01T12:00:00.000Z';
  server.plans = [a, { ...b, schema: later.schema }, day('C', 3),
    { ...b, id: 'old-B', name: 'Old B', createdAt: old, updatedAt: old }];
  const target = a.items[0]!;
  const done = workout('done', a.name, { planId: a.id, planRevision: a.revision, planSnapshot: a, status: 'completed', completedAt: at,
    occurrences: [{ id: 'occ', itemId: target.id, position: 0, exerciseId: target.exerciseId, target }] });
  server.next['GET /v1/history'] = [async () => json({ items: [done], nextBefore: null })];
  await server.open();
  expect(today()).toHaveTextContent('Update the app to see one more plan.', { exact: false });
  expect(today()).toHaveTextContent('Full body C', { exact: false });
  await press('a-today-primary');
  expect(screen.queryByTestId('a-start-plan-B')).toBeNull();
  server.next['POST /v1/workout-sessions'] = [async () => json({ code: 'stale_revision' }, 409)];
  await press('a-start');
  expect(server.writes).toEqual(['C']);
});

test.each(['chosen', 'default'])('a stale start never substitutes another plan for the %s plan after refresh', async choice => {
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  const server = await openSetup({ finished: true });
  server.plans = [starter, second];
  await server.open();
  await fireEvent.press(screen.getByRole('tab', { name: 'Workout' })); await settle();
  if (choice === 'chosen') await press('a-start-plan-starter');
  server.next['POST /v1/workout-sessions'] = [async () => {
    server.plans = [later, second];
    return json({ code: 'stale_revision' }, 409);
  }, async () => json({ code: 'plan_archived' }, 409)];
  await press('a-start');
  expect(server.writes).toEqual(['starter']);
  expect(screen.queryByTestId('a-start-plan-starter')).toBeNull();
  expect(screen.queryByTestId('a-start')).toBeNull();
  expect(screen.getByText('Choose a plan to start.')).toBeTruthy();
  expect(screen.getByText('Update the app to see one more plan.')).toBeTruthy();
  await press('a-start-plan-second');
  expect(screen.queryByText('Choose a plan to start.')).toBeNull();
  await press('a-start');
  expect(server.writes).toEqual(['starter', 'second']);
});

test('Today and Workout explain a mixed list before starting a readable plan', async () => {
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  const server = await openSetup({ finished: true });
  server.plans = [later, second];
  await server.open();
  expect(today()).toHaveTextContent('Update the app to see one more plan.', { exact: false });
  await press('a-today-primary');
  expect(screen.getByText('Update the app to see one more plan.')).toBeTruthy();
  expect(screen.getByTestId('a-start')).toBeEnabled();
});

async function reopenDuringRefresh(plans: object[], initial: object[] = [starter]) {
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  const server = await openSetup({ finished: true });
  server.plans = initial;
  await server.open();
  await openPlans(server);
  await press('a-plan-edit');
  await fireEvent.changeText(screen.getByLabelText('Plan name'), 'First edit');
  server.lose('PATCH /v1/plans/starter');
  await press('a-plan-done');
  let release!: () => void;
  const held = new Promise<void>(resolve => { release = resolve; });
  server.next['GET /v1/plans'] = [async () => { await held; return json({ items: plans }); }];
  await press('a-back');
  await press('a-plan-leave-discard');
  await press('a-plan-edit');
  await fireEvent.changeText(screen.getByLabelText('Plan name'), 'Keep my draft');
  return { server, finishRefresh: async () => { await act(async () => { release(); }); await settle(); } };
}

test.each([
  { state: 'newer', plans: [later] },
  { state: 'newer and archived', plans: [{ ...later, archived: true }] },
  { state: 'archived', plans: [{ ...starter, archived: true }] },
  { state: 'missing', plans: [] },
])('a late list keeps the reopened draft until its owner discards it when the plan is $state', async ({ state, plans }) => {
  const { server, finishRefresh } = await reopenDuringRefresh(plans);
  await finishRefresh();
  expect(screen.getByDisplayValue('Keep my draft')).toBeTruthy();
  expect(screen.getByTestId('a-plan-done')).toBeDisabled();
  await press('a-back');
  expect(screen.getByTestId('a-plan-leave-save')).toBeDisabled();
  await press('a-plan-leave-keep');
  expect(screen.getByDisplayValue('Keep my draft')).toBeTruthy();
  await press('a-back');
  await press('a-plan-leave-discard');
  expect(screen.getByTestId('screen-plans')).toBeTruthy();
  expect(screen.queryByTestId('a-plans-newer') !== null).toBe(state === 'newer');
  expect(screen.queryByTestId('a-plan-edit')).toBeNull();
  expect(server.writes).toEqual(['PATCH /v1/plans/starter']);
});

test.each([
  { state: 'newer', plans: [later] },
  { state: 'archived', plans: [{ ...starter, archived: true }] },
  { state: 'missing', plans: [] },
])('a catalog failure cannot leave a $state plan writable', async ({ plans }) => {
  const { server, finishRefresh } = await reopenDuringRefresh(plans);
  server.lose('GET /v1/exercises');
  await finishRefresh();
  expect(screen.getByDisplayValue('Keep my draft')).toBeTruthy();
  expect(screen.getByTestId('a-plan-done')).toBeDisabled();
  await press('a-plan-done');
  await press('a-back');
  expect(screen.getByTestId('a-plan-leave-save')).toBeDisabled();
  expect(server.writes).toEqual(['PATCH /v1/plans/starter']);
});

test('a list requested before a confirmed edit cannot replace it', async () => {
  const { server, finishRefresh } = await reopenDuringRefresh([starter]);
  server.next['PATCH /v1/plans/starter'] = [async () => json({ ...starter, revision: 1, name: 'Keep my draft' })];
  await press('a-plan-done');
  expect(screen.getByTestId('a-plan-active')).toHaveTextContent('Keep my draft', { exact: false });
  await finishRefresh();
  expect(screen.getByTestId('a-plan-active')).toHaveTextContent('Keep my draft', { exact: false });
  await press('a-plan-edit');
  expect(screen.getByDisplayValue('Keep my draft')).toBeTruthy();
});

test.each([
  { state: 'newer', sibling: [{ ...later, id: second.id }] },
  { state: 'archived', sibling: [{ ...second, archived: true }] },
  { state: 'missing', sibling: [] },
])('saving one plan cannot hide a $state sibling in a held list', async ({ state, sibling }) => {
  const { server, finishRefresh } = await reopenDuringRefresh([starter, ...sibling], [starter, second]);
  server.next['PATCH /v1/plans/starter'] = [async () => json({ ...starter, revision: 1, name: 'Keep my draft' })];
  await press('a-plan-done');
  expect(screen.getByTestId('a-plan-2')).toHaveTextContent(second.name, { exact: false });
  await finishRefresh();
  expect(screen.getByTestId('a-plan-active')).toHaveTextContent('Keep my draft', { exact: false });
  expect(screen.queryByTestId('a-plan-2')).toBeNull();
  expect(screen.queryByTestId('a-plans-newer') !== null).toBe(state === 'newer');
});

test('an older revision in a fresh list cannot roll back a plan', async () => {
  const { finishRefresh } = await reopenDuringRefresh([starter], [{ ...starter, revision: 2, name: 'Updated on another device' }]);
  await finishRefresh();
  await press('a-back');
  await press('a-plan-leave-discard');
  expect(screen.getByTestId('a-plan-active')).toHaveTextContent('Updated on another device', { exact: false });
});

test.each(['list', 'receipt'])('a higher plan revision wins even when the %s arrives last', async last => {
  const { server, finishRefresh } = await reopenDuringRefresh([{ ...starter, revision: 2, name: 'Updated on another device' }]);
  let release!: () => void;
  const held = new Promise<void>(resolve => { release = resolve; });
  server.next['PATCH /v1/plans/starter'] = [async () => {
    await held;
    return json({ ...starter, revision: 1, name: 'Keep my draft' });
  }];
  await press('a-plan-done');
  expect(server.writes).toHaveLength(2);
  if (last === 'receipt') await finishRefresh();
  await act(async () => { release(); });
  await settle();
  if (last === 'list') await finishRefresh();
  expect(screen.getByTestId('a-plan-active')).toHaveTextContent('Updated on another device', { exact: false });
  await press('a-plan-edit');
  expect(screen.getByDisplayValue('Updated on another device')).toBeTruthy();
});

test('only an account match admits a newer plan alongside a readable one', async () => {
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  const server = await openSetup({ finished: true });
  server.plans = [{ ...later, accountId: 'ben' }, second];
  await server.open();
  await openPlans(server);
  expect(screen.queryByTestId('a-plan-active')).toBeNull();
  server.plans = [{ ...later, accountId: 'ada' }, second];
  await tryAgain();
  expect(screen.getByTestId('a-plan-active')).toHaveTextContent('Second plan', { exact: false });
  expect(screen.getByTestId('a-plans-newer')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
});

test.each([{}, { accountId: 'ada' }])('stale readback of a newer plan %j blocks another PATCH and replaces the old list entry', async identity => {
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  const server = await openSetup({ finished: true });
  server.plans = [starter];
  await server.open();
  await openPlans(server);
  await press('a-plan-edit');
  await fireEvent.changeText(screen.getByLabelText('Plan name'), 'Keep my draft');
  server.next['PATCH /v1/plans/starter'] = [async () => json({ code: 'stale_revision' }, 409)];
  server.plans = [{ ...later, ...identity }, second];
  await press('a-plan-done');
  expect(screen.getByText(/Update the app/)).toBeTruthy();
  expect(screen.getByDisplayValue('Keep my draft')).toBeTruthy();
  expect(screen.getByTestId('a-plan-done')).toBeDisabled();
  await press('a-plan-done');
  expect(server.writes).toEqual(['PATCH /v1/plans/starter']);
  server.lose('GET /v1/plans');
  await press('a-back');
  expect(screen.getByTestId('a-plan-leave-save')).toBeDisabled();
  await press('a-plan-leave-discard');
  expect(screen.getByTestId('a-plans-newer')).toBeTruthy();
  expect(screen.getByTestId('a-plan-active')).toHaveTextContent('Second plan', { exact: false });
});

test('a rejected create receipt keeps the original command through Done and Try again', async () => {
  const server = await openSetup({ finished: true });
  server.next['GET /v1/exercises'] = [async () => json({ items: [{ id: 'goblet-squat', name: 'Goblet squat', retired: false }] })];
  server.next['POST /v1/plans'] = [
    async () => json({ ...starter, ...server.creates[0]!.body, addedLater: true }, 201),
    async () => json({ ...starter, ...server.creates[0]!.body }, 201),
  ];
  await server.open();
  await openPlans(server);
  await press('a-plan-create');
  await fireEvent.press(screen.getByText('Goblet squat'));
  await press('a-move-save');
  await press('a-plan-done');
  const original = server.creates[0]!;
  expect(original.key).toBeTruthy();
  await press('a-plan-done');
  expect(server.creates).toEqual([original]);
  expect(screen.getByTestId('a-plan-done')).toBeDisabled();
  await tryAgain();
  expect(server.creates).toEqual([original, original]);
  expect(screen.getByTestId('a-plan-active')).toHaveTextContent('New plan', { exact: false });
});

test('a rejected edit receipt leaves the original edit available for retry', async () => {
  const server = await openSetup({ finished: true });
  server.plans = [starter];
  const saved = { ...starter, revision: 1, name: 'My draft' };
  server.next['PATCH /v1/plans/starter'] = [async () => json({ ...saved, addedLater: true }), async () => json(saved)];
  await server.open();
  await openPlans(server);
  await press('a-plan-edit');
  await fireEvent.changeText(screen.getByLabelText('Plan name'), saved.name);
  await press('a-plan-done');
  expect(screen.getByTestId('a-plan-done')).toBeDisabled();
  await tryAgain();
  expect(server.writes).toEqual(['PATCH /v1/plans/starter', 'PATCH /v1/plans/starter']);
  expect(screen.getByTestId('a-plan-active')).toHaveTextContent(saved.name, { exact: false });
});

test.each(['readable', 'newer'])('a wrong edit reply never redirects a retry to a %s plan', async other => {
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  const server = await openSetup({ finished: true });
  server.plans = [second, other === 'newer' ? later : starter];
  await server.open();
  await openPlans(server);
  await press('a-plan-edit');
  await fireEvent.changeText(screen.getByLabelText('Plan name'), 'My draft');
  server.next['PATCH /v1/plans/second'] = [async () => json(starter), async () => json({ ...second, revision: 1, name: 'My draft' })];
  await press('a-plan-done');
  expect(screen.getByDisplayValue('My draft')).toBeTruthy();
  expect(screen.getByTestId('a-plan-done')).toBeDisabled();
  await tryAgain();
  expect(server.writes).toEqual(['PATCH /v1/plans/second', 'PATCH /v1/plans/second']);
  expect(screen.getByTestId('a-plan-active')).toHaveTextContent('My draft', { exact: false });
});

test('Account counts readable and newer plans and excludes both kinds of archived plan', async () => {
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  const server = await openSetup({ finished: true });
  server.plans = [later, second, { ...later, id: 'old', archived: true }, { ...second, id: 'older', archived: true }];
  await server.open();
  await press('a-account-entry');
  await act(async () => { server.settings!.openAccount(); }); await settle();
  expect(screen.getByTestId('a-row-plans')).toHaveTextContent('2 plans', { exact: false });
});

test('a plan newer than the app is one line in Plans, and the other plans load as usual', async () => {
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  const newer = { ...starter, id: 'later', name: 'Made by a newer app', schema: 'form.source-prescription-plan/v2' };
  const server = await openSetup({ finished: true });
  server.plans = [newer, starter];
  await server.open();
  expect(today()).toHaveTextContent('Starter session', { exact: false });
  await openPlans(server);
  expect(screen.getByTestId('a-plan-active')).toHaveTextContent('Starter session', { exact: false });
  expect(screen.getByTestId('a-plans-newer')).toHaveTextContent('Update the app to see this');
  expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
  expect(screen.queryByText('Made by a newer app', { includeHiddenElements: true })).toBeNull();
});

test('an account whose only plans are newer than the app is asked to update, not to make a first plan', async () => {
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  const newer = { ...starter, schema: 'form.source-prescription-plan/v2' };
  const server = await openSetup({ finished: true });
  server.plans = [newer, { ...newer, id: 'later' }];
  await server.open();
  expect(today()).toHaveTextContent('Update the app to see newer items', { exact: false });
  expect(today()).not.toHaveTextContent('Create a plan', { exact: false });
  await openPlans(server);
  expect(screen.getByTestId('a-plans-newer')).toHaveTextContent('Update the app to see newer items');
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

test.each([true, false])('Skip unlocks plan reads on a gated server, setup finished = %s', async finished => {
  const server = await openSetup({ preview: true, finished });
  const preview = { accountId: 'ada', eligible: true, skipped: false, requiresPlus: true };
  let allowed = false;
  const early = async () => allowed ? json({ items: [starter] }) : json({ error: 'subscription_required' }, 402);
  server.next['GET /v1/plans'] = [early, early];
  const workoutReads: boolean[] = [];
  const readWorkout = async () => {
    workoutReads.push(allowed);
    return allowed ? json({ session: null }) : json({ error: 'subscription_required' }, 402);
  };
  server.next['GET /v1/workout-sessions/active'] = [readWorkout, readWorkout];
  server.next['GET /v1/me/plus-preview'] = [async () => json(preview)];
  server.next['POST /v1/me/plus-preview'] = [async () => {
    allowed = true;
    return json({ ...preview, skipped: true });
  }];
  await server.open();
  expect(screen.getByTestId('membership-continue')).toBeVisible();
  server.next['GET /v1/entitlements'] = [async () => json({
    accountId: 'ada', appAccountToken: '11111111-1111-4111-8111-111111111111',
    active: ['form_plus'], purchases: { status: 'unconfigured' },
    grants: [{ id: '9c3cc82b-c418-4543-9a85-4289db6ef65e', source: 'preview', entitlement: 'form_plus',
      environment: 'zero_charge', active: true, grantedAt: at, expiresAt: null }],
  })];
  await press('membership-continue');
  await press('membership-skip');
  expect(allowed).toBe(true);
  if (finished) expect(workoutReads).toContain(true);
  if (!finished) {
    await buildPlan();
    await press('a-go-today');
  }
  expect(screen.queryByTestId('screen-membership')).toBeNull();
  expect(today()).toHaveTextContent('Starter session', { exact: false });
});


test('a failed week read keeps the saved plan available without treating it as a confirmed date', async () => {
  const server = await openSetup();
  await server.open();
  await buildPlan();
  server.lose('GET /v1/schedule');
  await press('a-go-today');
  expect(today()).toHaveTextContent('Starter session', { exact: false });
  expect(today()).toHaveTextContent('Couldn’t load your week.', { exact: false });
  expect(screen.getByTestId('a-today-primary')).toHaveTextContent('View workout');
  expect(screen.queryByTestId('a-today-move')).toBeNull();
  await tryAgain();
  expect(today()).not.toHaveTextContent('Couldn’t load your week.', { exact: false });
  expect(screen.getByTestId('a-today-primary')).toHaveTextContent('Start');
});
