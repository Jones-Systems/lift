import React from 'react';
import { afterEach, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo } from 'react-native';
import * as Haptics from 'expo-haptics';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import type { Account, Plan, SourcePlan, StoredPlan } from '../../src/api/domain';
import { FormResources } from '../../src/api/resources';
import { FormTransport } from '../../src/api/transport';
import { AccountHome } from '../../src/journeys/account';
import type { Direction } from '../../src/journeys/port';

jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('expo-crypto', () => ({
  ...jest.requireActual<typeof import('expo-crypto')>('expo-crypto'),
  randomUUID: () => require('node:crypto').randomUUID(),
}));

let mockResources: FormResources;
jest.mock('../../src/api/resources', () => ({
  FormResources: jest.requireActual<typeof import('../../src/api/resources')>('../../src/api/resources').FormResources,
  get formResources() { return mockResources; },
}));

afterEach(async () => { await cleanup(); });

const origin = 'https://form.renderer.invalid';
const at = '2026-12-01T10:00:00.000Z';
const legacy: Plan = {
  id: 'strength', name: 'Midweek strength', minutes: 25, revision: 7, archived: false, createdAt: at, updatedAt: at,
  items: [{ id: 'row', exerciseId: 'seated-row', setTarget: 3, repMin: 6, repMax: 9, targetKg: 12 }],
};
const source: SourcePlan = {
  id: 'practice', name: 'Morning mobility', revision: 1, archived: false, createdAt: at, updatedAt: at,
  schema: 'form.source-prescription-plan/v1', origin: { kind: 'form-adaptation', id: 'recipe', revision: '1' },
  duration: { kind: 'estimated-range', minMinutes: 10, maxMinutes: 15 },
  items: [{ id: 'reach', native: { exercise_id: 'reach', movement_pattern: 'reach', role: 'practice', sets: 2, rest_seconds: 0 },
    load: { kind: 'unspecified', basis: 'unknown' },
    registeredDomain: { exerciseId: 'standing-reach', variantId: 'variant', recordDigest: 'a'.repeat(64),
      identity: { nativeId: 'reach', repository: 'synthetic', revision: '1', path: 'item', sha256: 'b'.repeat(64) },
      registration: { id: 'registration', revision: '1', digest: 'c'.repeat(64), bytes: 1 } } }],
};

function workout(plan: StoredPlan) {
  return {
    id: 'workout', planId: plan.id, planRevision: plan.revision, planSnapshot: plan,
    status: 'active', startedAt: at, completedAt: null, revision: 1, sets: [],
    occurrences: plan.items.map((target, position) => ({
      id: 'occ-' + target.id, position, itemId: target.id, target,
      exerciseId: 'native' in target ? target.registeredDomain.exerciseId : target.exerciseId,
    })),
  };
}

function json(value: unknown, status = 200) {
  const response = new Response(JSON.stringify(value), { status });
  response.json = async () => JSON.parse(await response.text());
  return response;
}

async function mount(variant: Direction, scenario: 'review' | 'unavailable' | 'legacy' | 'expired' | 'unfinished') {
  const review = scenario === 'review' || scenario === 'unavailable';
  const schedule = { trainingDaysPerWeek: 3, sessionMinutes: 35, equipment: ['dumbbells'] };
  const answers = { name: 'Avery', trainingBackground: 'returning' as const, injuryHistory: '', goals: ['stronger'] };
  const account: Account = {
    accountId: 'synthetic', appAccountToken: 'synthetic',
    onboarding: { revision: 2, step: 'review', answers, preferences: schedule,
      status: review ? 'draft' : 'completed', completedAt: review ? null : at },
    profile: { revision: 3, ...answers, age: null, heightCm: null, weightKg: null },
    preferences: { revision: 4, appMode: 'basic', mascot: 'none', animationStyle: 'short', loadUnit: 'kg', heightUnit: 'cm',
      coachVoice: 'direct', communication: 'concise', ...schedule, remindersEnabled: false },
  };
  const resumed = scenario === 'unfinished';
  const plans: StoredPlan[] = scenario === 'unavailable' ? [] : resumed ? [legacy, source] : [legacy];
  const empty = { ...workout(legacy), id: 'unfinished-row' };
  const exercises = [
    { id: 'standing-reach', name: 'Standing reach', loadLabel: 'No load' },
    { id: 'seated-row', name: 'Seated row', loadLabel: 'Weight' },
  ].map(item => ({ ...item, retired: false, provenance: {}, cues: [],
    requiredConstraints: [{ id: 'required', text: 'Stop if this hurts.', required: true }] }));
  const starts: { authorization: string | null; key: string | null; body: unknown }[] = [];
  const firstPlans: (string | null)[] = [];
  const unexpected: string[] = [];
  const clear = jest.fn(async () => {});
  const api = new FormTransport(origin, {
    async load() { return JSON.stringify({ version: 1, baseURL: origin, token: 'synthetic' }); },
    async save() { throw new Error('Unexpected sign-in'); }, clear,
  }, async (url, init) => {
    const route = (init?.method ?? 'GET') + ' ' + new URL(String(url)).pathname;
    switch (route) {
      case 'GET /api/auth/get-session': return json({ session: { id: 'session', token: 'synthetic',
        userId: account.accountId, expiresAt: new Date(Date.now() + 3_600_000).toISOString() }, user: { id: account.accountId } });
      case 'GET /v1/capabilities': return json({ authentication: {
        emailPassword: { status: 'configured', registration: 'closed', passwordRecovery: 'unconfigured' },
        apple: { status: 'unconfigured' }, google: { status: 'unconfigured' }, phone: { status: 'unconfigured' },
        session: { transport: 'bearer', expiresInSeconds: 3600 } } });
      case 'GET /v1/me': return json(account);
      case 'GET /v1/me/settings': return json({ accountId: account.accountId });
      case 'GET /v1/entitlements': return json({ accountId: account.accountId, grants: [], active: [] });
      case 'GET /v1/plans': return json({ items: plans });
      case 'GET /v1/exercises': return json({ items: exercises });
      case 'GET /v1/exercises/seated-row/cue-preferences':
      case 'GET /v1/exercises/standing-reach/cue-preferences': {
        const exercise = exercises.find(item => route.includes('/' + item.id + '/'))!;
        return json({ exerciseId: exercise.id, revision: 1, requiredConstraints: exercise.requiredConstraints,
          availableCues: exercise.cues, kept: [], order: [], rejected: [], replacementRequested: [] });
      }
      case 'GET /v1/history': return json({ items: resumed ? [empty] : [], nextBefore: null });
      case 'GET /v1/workout-sessions/unfinished-row': return json(empty);
      case 'GET /v1/schedule': return json({ revision: 1, zone: 'UTC', today: '2026-12-01', derived: false,
        template: [], changes: [], days: plans.length ? [{ date: '2026-12-01', status: 'planned', planId: legacy.id, planName: legacy.name }] : [] });
      case 'POST /v1/me/onboarding/complete':
        account.onboarding = { ...account.onboarding, revision: 3, status: 'completed', completedAt: at };
        return json(account.onboarding);
      case 'POST /v1/plans/first':
        firstPlans.push(new Headers(init?.headers).get('Idempotency-Key'));
        if (scenario === 'unavailable') return json({ error: { code: 'first_plan_preparation_unavailable' } }, 503);
        plans.push(source);
        return json({ plan: source, provenance: { schema: 'form.first-plan-provenance/v1', contextKey: 'context:v1',
          profileRevision: 3, preferencesRevision: 4, selectedCandidateId: 'match', sources: [{ id: 'recipe', revision: '1' }],
          candidates: [{ id: 'match', status: 'eligible', gapCodes: [] }] } });
      case 'POST /v1/workout-sessions': {
        const headers = new Headers(init?.headers);
        const body = JSON.parse(String(init?.body));
        starts.push({ authorization: headers.get('Authorization'), key: headers.get('Idempotency-Key'), body });
        if (scenario === 'expired') return json({ error: { code: 'unauthenticated', message: 'Session expired' } }, 401);
        const saved = plans.find(plan => plan.id === body.planId && plan.revision === body.expectedPlanRevision);
        return saved ? json(workout(saved)) : json({ error: { code: 'stale_revision' } }, 409);
      }
      default:
        unexpected.push(route);
        throw new Error('Unexpected synthetic request ' + route);
    }
  });
  mockResources = new FormResources(api);
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
  jest.spyOn(Haptics, 'selectionAsync').mockResolvedValue(undefined);
  const view = await render(<AccountHome variant={variant} />);
  if (review) await screen.findByTestId('a-build');
  else await screen.findByText(legacy.name);
  return { view, starts, firstPlans, clear, auth: api.captureAuthContext(), unexpected };
}

const press = async (name: string | RegExp) => fireEvent.press(await screen.findByRole('button', { name, disabled: false }));
const pressId = async (id: string) => fireEvent.press(await screen.findByTestId(id));

test('initial preparation unavailability lets the user reach the manual editor without another write', async () => {
  const f = await mount('harbor', 'unavailable');
  await pressId('a-build');
  await pressId('intake-create');
  expect(await screen.findByText(/No plan was saved.*Plan tab.*Manage plans.*Create a plan/)).toBeTruthy();
  expect(screen.queryByTestId('intake-retry')).toBeNull();
  expect(screen.getByRole('button', { name: 'Review saved answers', disabled: false })).toBeTruthy();
  await press('Go to Today');
  expect(await screen.findByTestId('harbor-today')).toBeTruthy();
  await fireEvent.press(screen.getByRole('tab', { name: 'Plan' }));
  await press(/Manage plans/);
  await pressId('a-plan-create');
  expect(await screen.findByTestId('a-pick-sheet')).toBeTruthy();
  expect(f.firstPlans).toEqual([expect.any(String)]);
  expect(f.starts).toHaveLength(0);
  expect(f.unexpected).toEqual([]);
});

test('selecting the verified source plan overrides today’s scheduled plan without starting or losing the account session', async () => {
  const f = await mount('harbor', 'review');
  await pressId('a-build');
  await pressId('intake-create');
  await pressId('intake-open');
  expect(await screen.findByText('Estimated 10–15 min')).toBeTruthy();
  expect(screen.getByText('2 sets · Controlled practice · 0 s rest')).toBeTruthy();
  expect(await screen.findByText(legacy.name, { includeHiddenElements: true })).toBeTruthy();
  await f.view.rerender(<AccountHome variant="harbor" />);
  await press('Select this plan');
  expect(await screen.findByTestId('harbor-today')).toBeTruthy();
  expect(screen.getByText(source.name)).toBeTruthy();
  expect(screen.queryByText(legacy.name)).toBeNull();
  expect(screen.queryByTestId('journey-workout')).toBeNull();
  expect(f.starts).toHaveLength(0);
  expect(f.auth.isCurrent()).toBe(true);

  await press('Start workout');
  expect(await screen.findByTestId('harbor-workout')).toBeTruthy();
  expect(screen.getByText('Controlled practice · no rep count')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Confirm set', disabled: false })).toBeTruthy();
  expect(f.starts).toEqual([{ authorization: 'Bearer synthetic', key: expect.any(String),
    body: { planId: source.id, expectedPlanRevision: source.revision } }]);
  expect(f.auth.isCurrent()).toBe(true);
  expect(f.unexpected).toEqual([]);
  expect(fetch).not.toHaveBeenCalled();
});

test('an empty account workout remains resumable by ID after choosing and starting another plan', async () => {
  const f = await mount('harbor', 'unfinished');
  expect(await screen.findByLabelText('Resume workout')).toBeTruthy();
  await fireEvent.press(screen.getByRole('tab', { name: 'Plan' }));
  await press(source.name);
  expect(screen.getByText('Resume ' + legacy.name)).toBeTruthy();
  expect(f.starts).toHaveLength(0);
  await press('Start workout');
  expect(await screen.findByText('Controlled practice · no rep count')).toBeTruthy();
  await press('Leave and resume later');
  await fireEvent.press(await screen.findByRole('tab', { name: 'Plan' }));
  await press(/Resume Midweek strength/);
  expect(await screen.findByText('Seated row')).toBeTruthy();
  expect(f.starts.map(row => row.body)).toEqual([{ planId: source.id, expectedPlanRevision: source.revision }]);
  expect(f.unexpected).toEqual([]);
});

test('a restored legacy plan opens the account workout with its editable weight and reps', async () => {
  const f = await mount('tempo', 'legacy');
  // Tempo names the workout and asks before any session is created.
  await press('Start workout');
  expect(f.starts).toEqual([]);
  await press('Start now');
  expect(await screen.findByTestId('tempo-workout')).toBeTruthy();
  expect(screen.getByText('form · ' + legacy.name)).toBeTruthy();
  expect(screen.getByRole('adjustable', { name: /Weight/ }).props.accessibilityValue.text).toBe('12 kg');
  expect(screen.getByRole('adjustable', { name: 'Reps' }).props.accessibilityValue.now).toBe(6);
  await press('Increase Reps');
  expect(screen.getByRole('adjustable', { name: 'Reps' }).props.accessibilityValue.now).toBe(7);
  expect(screen.getByRole('button', { name: 'Log set 1', disabled: false })).toBeTruthy();
  expect(f.starts).toEqual([{ authorization: 'Bearer synthetic', key: expect.any(String),
    body: { planId: legacy.id, expectedPlanRevision: legacy.revision } }]);
  expect(f.unexpected).toEqual([]);
  expect(fetch).not.toHaveBeenCalled();
});

test('a rejected workout session returns to Journey sign-in and drops the authenticated plan', async () => {
  const f = await mount('tempo', 'expired');
  await press('Start workout');
  await press('Start now');
  expect(await screen.findByTestId('screen-sign-in')).toBeTruthy();
  expect(screen.getByTestId('intake-try')).toBeTruthy();
  expect(screen.queryByText(legacy.name)).toBeNull();
  expect(screen.queryByTestId('journey-workout')).toBeNull();
  expect(f.starts).toHaveLength(1);
  expect(f.auth.isCurrent()).toBe(false);
  expect(f.clear).toHaveBeenCalledTimes(1);
  expect(f.unexpected).toEqual([]);
  expect(fetch).not.toHaveBeenCalled();
});
