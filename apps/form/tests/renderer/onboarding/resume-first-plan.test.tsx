import React from 'react';
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo, Text, View } from 'react-native';
import { act, cleanup, fireEvent, render, within } from '@testing-library/react-native';
import type { Account, Plan } from '../../../src/api/domain';
import { FormResources } from '../../../src/api/resources';
import { createSourceTrainingResources } from '../../../src/api/sourceTrainingResources';
import { FormTransport } from '../../../src/api/transport';
import { FormRuntime } from '../../../src/FormRuntime';

jest.mock('../../../src/features/baseline/store', () => ({ createBaselineStore: () => ({ load: async () => null }) }));

// Setup finishes and asks for the first plan in two requests. The app can close between them, or before the second is answered.
jest.mock('expo-crypto', () => ({
  ...jest.requireActual<typeof import('expo-crypto')>('expo-crypto'),
  randomUUID: () => require('node:crypto').randomUUID(),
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
const json = (value: unknown, status = 200) => {
  const text = JSON.stringify(value), response = new Response(text, { status });
  response.json = async () => JSON.parse(text);
  return response;
};
const error = (code: string, final?: true) => ({ error: { code, message: 'Synthetic refusal', ...(final ? { final } : {}) } });
type Reply = (land: () => Response) => Response | Promise<Response>;
const lost: Reply = () => { throw new TypeError('Network request failed'); };
const fails = (status: number, code: string): Reply => () => json(error(code), status);
const settle = () => act(async () => { for (let i = 0; i < 12; i++) await new Promise(resolve => setImmediate(resolve)); });
type Phone = ReturnType<typeof within>;
const press = async (phone: Phone, name: string) => { await fireEvent.press(phone.getByRole('button', { name })); await settle(); };

/**
 * Sam's account on a server that keeps one answer for each key and refuses details that are no longer the saved ones.
 * `replies` go first for a first-plan request, and `land` lets it reach the server. An older server neither
 * keeps refusals nor says that they are final, and it doesn't say that a first plan is missing.
 */
function server({ finished = true, older = false } = {}) {
  const answers = { name: 'Sam', goals: ['stronger'], trainingBackground: 'new' as const, injuryHistory: '' };
  const schedule = { trainingDaysPerWeek: 3, sessionMinutes: 35, equipment: ['bodyweight'] };
  const account: Account = { accountId: 'sam', appAccountToken: 'token',
    onboarding: { revision: 6, step: 'review', status: 'draft', completedAt: null, answers, preferences: schedule },
    profile: { ...answers, revision: 8, age: null, heightCm: null, weightKg: null },
    preferences: { revision: 4, appMode: 'basic', mascot: 'none', animationStyle: 'short', loadUnit: 'kg', heightUnit: 'cm',
      coachVoice: 'direct', communication: 'concise', ...schedule, remindersEnabled: false } };
  const plans: Plan[] = [], asked: string[] = [], replies: Reply[] = [], receipts = new Map<string, { details: string; status: number; body: unknown }>();
  const change = <K extends 'profile' | 'preferences'>(kind: K, changes: Partial<Account[K]>) => {
    account[kind] = { ...account[kind], ...changes, revision: account[kind].revision + 1 };
  };
  const finish = () => {
    account.onboarding = { ...account.onboarding, revision: 7, status: 'completed', completedAt: at };
    change('profile', {}); change('preferences', {});
  };
  if (finished) { finish(); change('profile', { name: 'Samira', goals: ['build-muscle'] }); }
  const revisions = () => ({ profileRevision: account.profile.revision, preferencesRevision: account.preferences.revision });
  const current = () => JSON.stringify(revisions());
  const weekly = () => JSON.stringify({ ...revisions(), workouts: 'rotation-v1' });
  const me = () => ({ ...account, ...(!older && account.onboarding.status === 'completed' && !plans.length &&
    ![...receipts.values()].some(receipt => receipt.details === current() || receipt.details === weekly()) ? { firstPlanPending: true } : {}) });
  const state = { plans, asked, replies, change, current, fits: true };
  /** A first-plan request as it reaches the server, from whichever phone. */
  const make = (key: string, details: string): Response => {
    const saved = receipts.get(key);
    if (saved) return saved.details === details ? json(saved.body, saved.status) : json(error('idempotency_mismatch'), 409);
    const refusal = details !== current() && details !== weekly() ? [409, 'first_plan_confirmation_stale'] as const : state.fits ? null : [422, 'first_plan_infeasible'] as const;
    if (refusal && older) return json(error(refusal[1]), refusal[0]);
    if (!refusal) plans.push({ ...starter, id: `starter-${plans.length + 1}` });
    const receipt = refusal ? { details, status: refusal[0], body: error(refusal[1], true) } : { details, status: 201,
      body: { plan: plans.at(-1), provenance: { schema: 'form.first-plan-provenance/v1', contextKey: 'context', ...revisions(),
        selectedCandidateId: 'starter-bodyweight-1x1', sources: [{ id: 'form-generic-starter', revision: '1' }],
        candidates: [{ id: 'starter-bodyweight-1x1', status: 'eligible', gapCodes: [] }] } } };
    receipts.set(key, receipt);
    return json(receipt.body, receipt.status);
  };
  const fetcher = async (url: unknown, init?: RequestInit) => {
    const route = `${init?.method ?? 'GET'} ${new URL(String(url)).pathname}`, body = String(init?.body);
    switch (route) {
      case 'GET /api/auth/get-session': return json({ session: { id: 'session', token: 'sam', userId: 'sam',
        expiresAt: new Date(Date.now() + 3_600_000).toISOString() }, user: { id: 'sam' } });
      case 'GET /v1/capabilities': return json({ authentication: {
        emailPassword: { status: 'configured', registration: 'closed', passwordRecovery: 'unconfigured' },
        apple: { status: 'unconfigured' }, google: { status: 'unconfigured' }, phone: { status: 'unconfigured' },
        session: { transport: 'bearer', expiresInSeconds: 3600 } } });
      case 'GET /v1/me': return json(me());
      case 'GET /v1/me/settings': return json({ accountId: 'sam', identity: { displayName: 'Sam', email: 'sam@example.invalid',
        signInMethods: ['emailPassword'], displayNameSource: 'formProfile', phoneNumber: null, emailVerified: true }, capabilities: {}, policies: {} });
      case 'GET /v1/entitlements': return json({ accountId: 'sam', grants: [], active: [], purchases: { status: 'unconfigured' } });
      case 'GET /v1/plans': return json({ items: plans });
      case 'GET /v1/exercises': return json({ items: [] });
      case 'POST /v1/me/onboarding/complete':
        if (JSON.parse(body).expectedRevision !== account.onboarding.revision) return json(error('stale_revision'), 409);
        finish(); return json(account.onboarding);
      case 'POST /v1/plans/first': {
        const key = new Headers(init?.headers).get('Idempotency-Key')!, land = () => make(key, body), reply = replies.shift();
        asked.push(key);
        return reply ? reply(land) : land();
      }
      default: throw new Error(`Unexpected synthetic request: ${route}`);
    }
  };
  return Object.assign(state, {
    make,
    /** Opens the app on this many phones. They share one tree, because the test library only presses in the last one rendered. */
    async open(count = 1, firstPlan?: () => null): Promise<Phone[]> {
      const resources = Array.from({ length: count }, () => new FormResources(new FormTransport(origin, {
        async load() { return JSON.stringify({ version: 1, baseURL: origin, token: 'sam' }); }, async save() {}, async clear() {} },
      fetcher as typeof fetch)));
      const view = await render(<>{resources.map((phone, index) => <View key={index} testID="phone">
        <FormRuntime resources={phone} reminders={null} firstPlan={firstPlan} renderSettings={() => null}
          renderHome={ctx => <Text testID="today">{ctx.activePlan?.name ?? 'No plan'}</Text>} />
      </View>)}</>);
      await settle();
      return view.getAllByTestId('phone').map(phone => within(phone));
    },
  });
}

test('opening the app again asks once more for the first plan that was never answered, from the details saved now', async () => {
  const f = server();
  let [phone] = await f.open() as [Phone];
  expect(f.asked).toHaveLength(1);
  expect(phone.getByText('Your first plan is ready, Samira.')).toBeTruthy();
  await press(phone, 'Go to Today');
  expect(phone.getByTestId('today')).toHaveTextContent('Starter session');

  await cleanup(); [phone] = await f.open() as [Phone];
  expect(phone.getByTestId('today')).toHaveTextContent('Starter session');
  expect(f.asked).toHaveLength(1);
});

test.each([['lost', lost], ['server error', fails(500, 'internal_error')], ['too many requests', fails(429, 'rate_limited')]])(
  'an answer that fails again (%s) can be tried again or left, and the next launch repeats the same request', async (_name, fail) => {
    const f = server();
    f.replies.push(fail, fail);
    let [phone] = await f.open() as [Phone];
    expect(phone.getByText('Check your training details')).toBeTruthy();
    expect(phone.getByText('Build muscle')).toBeTruthy();
    await press(phone, phone.queryByRole('button', { name: 'Try again' }) ? 'Try again' : 'Build my plan');
    await press(phone, 'Go to Today');
    expect(phone.getByTestId('today')).toHaveTextContent('No plan');

    await cleanup(); [phone] = await f.open() as [Phone];
    expect(phone.getByText('Your first plan is ready, Samira.')).toBeTruthy();
    expect(f.asked).toEqual(Array(3).fill(f.asked[0]));
  });

test('a request that arrives after the app was closed and opened again makes no second plan', async () => {
  const f = server({ finished: false }), late: (() => Response)[] = [];
  f.replies.push(land => { late.push(land); throw new TypeError('Network request failed'); });
  let [phone] = await f.open() as [Phone];
  await press(phone, 'Build my plan');
  await cleanup(); [phone] = await f.open() as [Phone];
  expect(phone.getByText('Your first plan is ready, Sam.')).toBeTruthy();
  expect(late[0]!().status).toBe(201);
  expect(f.plans).toHaveLength(1);
});

test.each([['a new server', false], ['an older server', true]])('two phones that finish setup at the same time get one plan from %s', async (_name, older) => {
  const f = server({ finished: false, older }), [one, two] = await f.open(2) as [Phone, Phone];
  let release!: () => void;
  const both = new Promise<void>(resolve => { release = resolve; });
  const wait: Reply = async land => { await both; return land(); };
  f.replies.push(wait, wait);
  await press(one, 'Build my plan');
  await press(two, 'Build my plan'); // Setup was finished on the first phone, so this one shows the saved details.
  await press(two, 'Build my plan');
  expect(f.asked).toHaveLength(2);
  release(); await settle();
  for (const phone of [one, two]) expect(phone.getByText('Your first plan is ready, Sam.')).toBeTruthy();
  expect(f.plans).toHaveLength(1);
});

test.each([['a new server', false], ['an older server', true]])(
  'a phone that finishes setup after the other one, from details changed since, uses the plan that is there on %s', async (_name, older) => {
    const f = server({ finished: false, older }), [one, two] = await f.open(2) as [Phone, Phone];
    await press(one, 'Build my plan');
    expect(one.getByText('Your first plan is ready, Sam.')).toBeTruthy();
    f.change('preferences', { trainingDaysPerWeek: 2 });
    await press(two, 'Build my plan');
    await press(two, 'Build my plan');
    expect(two.queryByText(/No plan was created/)).toBeNull();
    await press(two, 'Go to Today');
    expect(two.getByTestId('today')).toHaveTextContent('Starter session');
    expect(f.plans).toHaveLength(1);
  });

test('a plan made on a phone with an older app, under a key of its own, is the only one', async () => {
  const f = server({ finished: false }), [phone] = await f.open() as [Phone];
  f.replies.push(fails(429, 'rate_limited'));
  await press(phone, 'Build my plan');
  expect(f.make('own-key-of-an-older-app', f.current()).status).toBe(201);
  await press(phone, 'Build my plan');
  await press(phone, 'Go to Today');
  expect(phone.getByTestId('today')).toHaveTextContent('Starter session');
  expect(f.plans).toHaveLength(1);
});

test('details changed while the request was on its way are shown, and the plan is then built from them', async () => {
  const f = server({ finished: false }), [phone] = await f.open() as [Phone];
  f.replies.push(land => { f.change('preferences', { trainingDaysPerWeek: 2 }); return land(); });
  await press(phone, 'Build my plan');
  expect(phone.getByText('2 days a week, 35 minutes')).toBeTruthy();
  await press(phone, 'Build my plan');
  expect(phone.getByText('Your first plan is ready, Sam.')).toBeTruthy();
  expect(f.plans).toHaveLength(1);
});

test('a final refusal is shown once, and corrected details get a plan', async () => {
  const f = server();
  f.fits = false;
  let [phone] = await f.open() as [Phone];
  expect(phone.getByText(/No plan was created/)).toBeTruthy();
  expect(phone.getByRole('button', { name: 'Create my own plan' })).toBeTruthy();
  await cleanup(); [phone] = await f.open() as [Phone];
  expect(phone.getByTestId('today')).toHaveTextContent('No plan');
  expect(f.asked).toHaveLength(1);

  f.fits = true; f.change('preferences', { equipment: ['dumbbells'] });
  await cleanup(); [phone] = await f.open() as [Phone];
  expect(phone.getByText('Your first plan is ready, Samira.')).toBeTruthy();
  expect(f.plans).toHaveLength(1);
});

test('an older server, which does not say that the first plan is missing, still opens on Today', async () => {
  const f = server({ older: true }), [phone] = await f.open() as [Phone];
  expect(phone.getByTestId('today')).toHaveTextContent('No plan');
  expect(f.asked).toEqual([]);
});

test('an app that makes first plans itself, so never asks the server for one, opens on Today', async () => {
  const f = server(), [phone] = await f.open(1, () => null) as [Phone];
  expect(phone.getByTestId('today')).toHaveTextContent('No plan');
  expect(f.asked).toEqual([]);
});
