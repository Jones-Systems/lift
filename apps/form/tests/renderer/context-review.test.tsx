import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo, StyleSheet } from 'react-native';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import App from '../../App';
import type { Account, Plan } from '../../src/api/domain';
import { FormResources } from '../../src/api/resources';
import { createSourceTrainingResources } from '../../src/api/sourceTrainingResources';
import { FormTransport } from '../../src/api/transport';
import type { FormRuntime } from '../../src/FormRuntime';

// The real App, runtime and shell render; only the transport is synthetic.
let mockCrash = false;
let mockFontFailure = false;
let mockResources: FormResources | undefined;
jest.mock('../../src/FormRuntime', () => {
  const actual = jest.requireActual<typeof import('../../src/FormRuntime')>('../../src/FormRuntime');
  return { ...actual, FormRuntime: (props: React.ComponentProps<typeof FormRuntime>) => {
    if (mockCrash) throw new Error('Synthetic internal diagnostic');
    return <actual.FormRuntime {...props} resources={mockResources} />;
  } };
});
jest.mock('expo-crypto', () => ({ randomUUID: () => require('node:crypto').randomUUID() }));
jest.mock('expo-font', () => ({ useFonts: () => mockFontFailure ? [false, new Error('Font unavailable')] : [true, null] }));

const buildSwitch = process.env.EXPO_PUBLIC_FORM_NEW_PLAN;
const setSwitch = (value: string | undefined) => {
  if (value === undefined) delete process.env.EXPO_PUBLIC_FORM_NEW_PLAN; else process.env.EXPO_PUBLIC_FORM_NEW_PLAN = value;
};
beforeEach(() => setSwitch('1'));
afterEach(async () => { await cleanup(); mockCrash = mockFontFailure = false; mockResources = undefined; setSwitch(buildSwitch); });

const origin = 'https://form.renderer.invalid', at = '2026-01-02T12:00:00.000Z';
const planNamed = (id: string, name: string, updatedAt = at): Plan => ({ id, name, minutes: 30, revision: 1, archived: false, createdAt: at, updatedAt,
  items: [{ id: 'item', exerciseId: 'row', setTarget: 3, repMin: 8, repMax: 12, targetKg: 10 }] });
const saved = () => planNamed('saved', 'Dumbbell starter', '2026-01-03T12:00:00.000Z');

function server() {
  const account: Account = { accountId: 'person', appAccountToken: 'synthetic',
    onboarding: { revision: 1, step: 'review', answers: {}, preferences: {}, status: 'completed', completedAt: at },
    profile: { revision: 4, name: 'Sam', age: null, heightCm: null, weightKg: null, trainingBackground: 'returning', goals: ['stronger'],
      injuryHistory: JSON.stringify({ format: 'form.injury.v1', areas: ['knee'], worsening: 'no', note: 'Stairs ache' }) },
    preferences: { revision: 7, appMode: 'basic', mascot: 'none', animationStyle: 'short', loadUnit: 'kg', heightUnit: 'cm', coachVoice: 'direct',
      communication: 'concise', trainingDaysPerWeek: 3, sessionMinutes: 35, equipment: ['dumbbells'], remindersEnabled: false } };
  const state = { account, plans: [planNamed('old', 'Morning session')], offline: false, reads: 0,
    posts: [] as { key: string | null; body: unknown }[],
    me: null as null | (() => Promise<Response>), post: null as null | (() => Response | Promise<Response>) };
  return state;
}
const json = (value: unknown, status = 200) => {
  const text = JSON.stringify(value), response = new Response(text, { status });
  response.json = async () => JSON.parse(text);
  return response;
};
const refused = (status: number, code: string, final = false) => json({ error: { code, message: 'Synthetic', ...(final ? { final } : {}) } }, status);
const settle = () => act(async () => { for (let i = 0; i < 12; i++) await new Promise(resolve => setImmediate(resolve)); });
const press = async (id: string) => { await fireEvent.press(screen.getByTestId(id)); await settle(); };

async function openApp(backend: ReturnType<typeof server>) {
  const receipt = () => {
    backend.plans = [saved(), ...backend.plans.filter(plan => plan.id !== 'saved')];
    return json({ plan: saved(), provenance: { schema: 'form.first-plan-provenance/v1', contextKey: 'context', selectedCandidateId: 'candidate',
      profileRevision: backend.account.profile.revision, preferencesRevision: backend.account.preferences.revision, sources: [], candidates: [] } }, 201);
  };
  const api = new FormTransport(origin, { async load() { return JSON.stringify({ version: 1, baseURL: origin, token: 'synthetic' }); },
    async save() {}, async clear() {} }, async (url, init) => {
    const path = new URL(String(url)).pathname, route = `${init?.method ?? 'GET'} ${path}`;
    if (route === 'POST /v1/plans/first') backend.posts.push({ key: new Headers(init?.headers).get('Idempotency-Key'), body: JSON.parse(String(init?.body)) });
    if (backend.offline) throw new Error('Synthetic offline');
    switch (route) {
      case 'GET /api/auth/get-session': return json({ session: { id: 'session', token: 'synthetic', userId: 'person',
        expiresAt: new Date(Date.now() + 3_600_000).toISOString() }, user: { id: 'person' } });
      case 'GET /v1/capabilities': return json({});
      case 'GET /v1/me': backend.reads++; return backend.me ? backend.me() : json(backend.account);
      case 'GET /v1/me/settings': return json({ accountId: 'person', identity: { displayName: 'Sam', email: 'sam@example.invalid',
        signInMethods: ['emailPassword'], displayNameSource: 'formProfile', phoneNumber: null, emailVerified: true }, capabilities: {}, policies: {} });
      case 'GET /v1/entitlements': return json({ accountId: 'person', grants: [], active: [] });
      case 'GET /v1/plans': return json({ items: backend.plans });
      case 'GET /v1/exercises': return json({ items: [{ id: 'row', name: 'Dumbbell row', loadLabel: 'kg', retired: false, provenance: {}, requiredConstraints: [], cues: [] }] });
      case 'GET /v1/workout-sessions/active': return json({ session: null });
      case 'GET /v1/history': return json({ items: [], nextBefore: null });
      case 'GET /v1/stats': return json({ completedSessions: 0, confirmedSets: 0, repetitions: 0, volumeKg: 0, byExercise: [],
        units: { load: 'kg', volume: 'kg-repetitions' }, includesActiveConfirmedSets: true });
      case 'POST /v1/plans/first': return backend.post ? backend.post() : receipt();
      default: throw new Error(`Unexpected request ${route}`);
    }
  });
  const bind = (resources: FormResources) => {
    // Load the source port statically to keep FormResources' dynamic import out of Jest.
    const auth = api.captureAuthContext(), bound = resources.boundTo.bind(resources);
    resources.sourceTraining = async () => createSourceTrainingResources(api.request.bind(api), () => {
      if (!auth.isCurrent()) throw new Error('Expired synthetic session');
    });
    resources.boundTo = current => bind(bound(current));
    return resources;
  };
  mockResources = bind(new FormResources(api));
  await render(<App />);
  await screen.findByTestId(mockCrash ? 'screen-recovery' : 'screen-today');
  await settle();
}
const openReview = async (backend: ReturnType<typeof server>) => { await openApp(backend); await press('a-entry-context-review'); };

test('Today hides the new plan entry by default', async () => {
  setSwitch(undefined);
  await openApp(server());
  expect(screen.getByText('Morning session')).toBeTruthy();
  expect(screen.queryByTestId('a-entry-context-review')).toBeNull();
});

test('Today shows the new plan entry when the build switch is 1', async () => {
  await openApp(server());
  expect(screen.getByTestId('a-entry-context-review')).toBeTruthy();
});

test('Today opens the details a plan is built from, and Make my plan saves one plan that opens and reaches Today', async () => {
  const backend = server();
  await openReview(backend);
  expect(screen.getByText('Get stronger')).toBeTruthy();
  expect(screen.getByText('Knee. Stairs ache')).toBeTruthy();
  expect(screen.getByText('3 days a week, 35 minutes')).toBeTruthy();
  expect(screen.getByText('Dumbbells')).toBeTruthy();
  expect(backend.posts).toHaveLength(0);

  await press('a-context-confirm');
  expect(backend.posts).toEqual([{ key: expect.any(String), body: { profileRevision: 4, preferencesRevision: 7, workouts: 'rotation-v1' } }]);
  expect(screen.getByText('Your plan is saved')).toBeTruthy();
  await press('a-context-open');
  expect(screen.getByText('Dumbbell row')).toBeTruthy();
  await press('a-back');
  expect(screen.getByText('Your plan is saved')).toBeTruthy();
  await press('a-back');
  expect(screen.getByTestId('screen-today')).toBeTruthy();
  expect(screen.getByText('Dumbbell starter')).toBeTruthy();
  expect(backend.posts).toHaveLength(1);
});

test('Today offers a plan that was saved but never opened, and another plan needs its own request', async () => {
  const backend = server();
  await openReview(backend);
  await press('a-context-confirm');
  await press('a-back');
  expect(screen.getByText('Dumbbell starter')).toBeTruthy();
  await press('a-entry-context-review');
  await press('a-context-another');
  expect(screen.getByText('Get stronger')).toBeTruthy();
  expect(backend.posts).toHaveLength(1);
  await press('a-context-confirm');
  expect(backend.posts).toHaveLength(2);
  expect(backend.posts[1]!.key).not.toBe(backend.posts[0]!.key);
});

test('details changed in Settings are read again on return', async () => {
  const backend = server();
  await openReview(backend);
  await press('a-context-settings');
  expect(screen.getByTestId('screen-settings')).toBeTruthy();
  backend.account.profile = { ...backend.account.profile, revision: 5, goals: ['build-muscle'] };
  await press('a-back');
  expect(screen.getByText('Build muscle')).toBeTruthy();
  await press('a-context-confirm');
  expect(backend.posts[0]!.body).toEqual({ profileRevision: 5, preferencesRevision: 7, workouts: 'rotation-v1' });
});

test('loading, offline and recovery each show their own state', async () => {
  const backend = server();
  await openApp(backend);
  let answer!: (value: Response) => void;
  backend.me = () => new Promise(resolve => { answer = resolve; });
  await press('a-entry-context-review');
  expect(screen.getByLabelText('Loading')).toBeTruthy();
  expect(screen.queryByTestId('a-context-confirm')).toBeNull();
  await act(async () => { answer(json(backend.account)); });
  await settle();
  expect(screen.getByTestId('a-context-confirm')).toBeTruthy();
  await press('a-back');

  backend.me = null; backend.offline = true;
  await press('a-entry-context-review');
  expect(screen.getByText('Couldn’t reach Form. Check your connection, then try again.')).toBeTruthy();
  expect(screen.queryByTestId('a-context-confirm')).toBeNull();
  backend.offline = false;
  await press('a-context-recheck');
  expect(screen.getByText('Get stronger')).toBeTruthy();
});

test('an account without answers says what to add', async () => {
  const backend = server();
  backend.account.profile = { ...backend.account.profile, goals: [], trainingBackground: null, injuryHistory: '' };
  backend.account.preferences = { ...backend.account.preferences, equipment: [] };
  await openReview(backend);
  expect(screen.getByTestId('a-context-missing')).toBeTruthy();
  expect(screen.getAllByText('Not set')).toHaveLength(3);
  expect(screen.getByText('Nothing noted')).toBeTruthy();
});

test('a save lost offline stays on screen and the retry repeats the same request', async () => {
  const backend = server();
  await openReview(backend);
  backend.offline = true;
  await press('a-context-confirm');
  expect(screen.getByText(/We couldn’t confirm your plan was saved/)).toBeTruthy();
  expect(screen.queryByTestId('a-back')).toBeNull();
  await press('a-context-retry');
  expect(screen.getByText(/We couldn’t confirm your plan was saved/)).toBeTruthy();
  backend.offline = false;
  await press('a-context-retry');
  expect(screen.getByText('Your plan is saved')).toBeTruthy();
  expect(backend.posts).toHaveLength(3);
  expect(new Set(backend.posts.map(post => JSON.stringify(post))).size).toBe(1);
});

test.each([
  [503, 'first_plan_preparation_unavailable', 'Starter plans are unavailable right now. No plan was created.'],
  [422, 'first_plan_blocked', 'Form couldn’t confirm a match for your answers. No plan was created.'],
  [409, 'first_plan_confirmation_stale', 'Your details changed on another device. No plan was created. Check them again.'],
])('a %i %s refusal explains itself and leaves the person free to go on', async (status, code, text) => {
  const backend = server();
  await openReview(backend);
  backend.post = () => refused(status, code);
  await press('a-context-confirm');
  expect(screen.getByText(text)).toBeTruthy();
  expect(screen.getByTestId('a-context-settings')).toBeTruthy();
  await press('a-context-recheck');
  expect(screen.getByTestId('a-context-confirm')).toBeTruthy();
  await press('a-back');
  expect(screen.getByTestId('screen-today')).toBeTruthy();
});

test('a save lost offline and then finally refused does not trap the person', async () => {
  const backend = server();
  await openReview(backend);
  backend.offline = true;
  await press('a-context-confirm');
  backend.offline = false;
  backend.post = () => refused(422, 'first_plan_blocked', true);
  await press('a-context-retry');
  expect(screen.getByText('Form couldn’t confirm a match for your answers. No plan was created.')).toBeTruthy();
  await press('a-context-settings');
  expect(screen.getByTestId('screen-settings')).toBeTruthy();
  await press('a-back');
  await press('a-context-recheck');
  expect(screen.getByTestId('a-context-confirm')).toBeTruthy();
  backend.post = null;
  await press('a-context-confirm');
  expect(screen.getByText('Your plan is saved')).toBeTruthy();
  expect(backend.posts.at(-1)!.key).not.toBe(backend.posts[0]!.key);
});

test('a save that an older server keeps refusing lets the person go back, and keeps its key', async () => {
  const backend = server();
  await openReview(backend);
  backend.offline = true;
  await press('a-context-confirm');
  backend.offline = false;
  backend.post = () => refused(501, 'first_plan_unavailable');
  await press('a-context-retry');
  expect(screen.queryByTestId('a-back')).toBeNull();
  await press('a-context-retry');
  await press('a-back');
  expect(screen.getByTestId('screen-today')).toBeTruthy();
  await press('a-entry-context-review');
  expect(screen.queryByTestId('a-context-confirm')).toBeNull();
  await press('a-context-retry');
  expect(backend.posts).toHaveLength(4);
  for (const post of backend.posts) expect(post).toEqual(backend.posts[0]);
});

test('a save whose key keeps belonging to another request lets the person go back, and never sends it again', async () => {
  const backend = server();
  await openReview(backend);
  backend.offline = true;
  await press('a-context-confirm');
  backend.offline = false;
  backend.post = () => refused(409, 'idempotency_mismatch');
  await press('a-context-retry');
  expect(screen.queryByTestId('a-back')).toBeNull();
  await press('a-context-retry');
  expect(screen.getByText(/check your plans before you make another/)).toBeTruthy();
  expect(screen.queryByTestId('a-context-retry')).toBeNull();
  expect(screen.queryByTestId('a-context-recheck')).toBeNull();
  await press('a-back');
  expect(screen.getByTestId('screen-today')).toBeTruthy();
  await press('a-entry-context-review');
  expect(screen.getByText(/check your plans before you make another/)).toBeTruthy();
  expect(screen.queryByTestId('a-context-confirm')).toBeNull();
  expect(backend.posts).toHaveLength(3);
});

test('a saved plan that cannot be opened offline keeps its retry', async () => {
  const backend = server();
  await openReview(backend);
  await press('a-context-confirm');
  backend.offline = true;
  await press('a-context-open');
  expect(screen.getByText(/Your plan is saved, but Form couldn’t open it/)).toBeTruthy();
  backend.offline = false;
  await press('a-context-open');
  expect(screen.getByText('Dumbbell row')).toBeTruthy();
});

test('VoiceOver hears that the plan is saved', async () => {
  const say = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {});
  say.mockClear();
  await openReview(server());
  expect(say).not.toHaveBeenCalledWith('Your plan is saved');
  await press('a-context-confirm');
  expect(say.mock.calls.filter(([text]) => text === 'Your plan is saved')).toHaveLength(1);
  say.mockRestore();
});

test('a font load error opens the actual app with system text', async () => {
  mockFontFailure = true;
  await openApp(server());
  const title = screen.getByTestId('a-today-title');
  expect(StyleSheet.flatten(title.props.style).fontFamily).toBeUndefined();
  expect(StyleSheet.flatten(title.props.style).fontWeight).toBe(700);
});

test('a render error at the runtime root offers a clean retry without exposing details', async () => {
  mockCrash = true;
  await openApp(server());
  expect(screen.queryByText(/Synthetic internal diagnostic/)).toBeNull();
  mockCrash = false;
  await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByTestId('a-today-title')).toBeTruthy();
  expect(screen.queryByTestId('screen-recovery')).toBeNull();
});
