import React from 'react';
import { afterEach, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo, Text } from 'react-native';
import * as Haptics from 'expo-haptics';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { FormRuntime } from '../../src/FormRuntime';
import type { Account, Onboarding, SourcePlan } from '../../src/api/domain';
import { FormResources } from '../../src/api/resources';
import { FormTransport } from '../../src/api/transport';
import { MotionProvider } from '../../src/features/shared/motionProvider';

jest.mock('expo-crypto', () => ({
  ...jest.requireActual<typeof import('expo-crypto')>('expo-crypto'),
  randomUUID: () => require('node:crypto').randomUUID(),
}));

afterEach(async () => { await cleanup(); });

const origin = 'https://form.renderer.invalid';
const at = '2026-12-01T10:00:00.000Z';
function json(value: unknown, status = 200) {
  // Node's Response belongs to the host realm. Decode the body inside the app's
  // test realm so the production plain-object and array prototype checks apply.
  const response = new Response(JSON.stringify(value), { status });
  response.json = async () => JSON.parse(await response.text());
  return response;
}
const press = async (id: string) => fireEvent.press(await screen.findByTestId(id));
const retrySave = async () => fireEvent.press(await screen.findByText('Try again'));
const source: SourcePlan = {
  id: 'source', revision: 1, schema: 'form.source-prescription-plan/v1', name: 'Two short sessions',
  archived: false, createdAt: at, updatedAt: at,
  origin: { kind: 'form-adaptation', id: 'recipe', revision: '1' },
  duration: { kind: 'estimated-range', minMinutes: 15, maxMinutes: 25 },
  items: [{ id: 'item', native: { exercise_id: 'native', movement_pattern: 'reach', role: 'practice', sets: 2, rest_seconds: 0 },
    load: { kind: 'unspecified', basis: 'unknown' },
    registeredDomain: { exerciseId: 'registered', variantId: 'variant', recordDigest: 'a'.repeat(64),
      identity: { nativeId: 'native', repository: 'synthetic', revision: '1', path: 'item', sha256: 'b'.repeat(64) },
      registration: { id: 'registration', revision: '1', digest: 'c'.repeat(64), bytes: 1 } } }],
};

async function mount(journey?: 'harbor' | 'tempo', step?: Onboarding['step'],
  scenario?: 'unavailable' | 'changed' | 'commit_then_lose' | 'lose_before_save') {
  const answers: Onboarding['answers'] = {
    name: 'Sam', age: 40, trainingBackground: 'returning', injuryHistory: '', goals: ['stronger'],
  };
  const schedule = { trainingDaysPerWeek: 3, sessionMinutes: 35, equipment: ['dumbbells'] };
  const account: Account = {
    accountId: 'synthetic', appAccountToken: 'synthetic',
    onboarding: { revision: 4, step: step ?? 'welcome', answers, preferences: schedule, status: 'draft', completedAt: null },
    profile: { revision: 3, name: 'Sam', age: null, heightCm: null, weightKg: null,
      trainingBackground: 'new', injuryHistory: '', goals: [] },
    preferences: { revision: 6, appMode: 'basic', mascot: 'none', animationStyle: 'short', loadUnit: 'kg', heightUnit: 'cm',
      coachVoice: 'direct', communication: 'concise', ...schedule, remindersEnabled: false },
  };
  const calls: { path: string; key: string | null; body: unknown }[] = [];
  const requests = (path: string) => calls.filter(call => call.path === path);
  const plans = () => requests('/v1/plans/first');
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
  jest.spyOn(Haptics, 'selectionAsync').mockResolvedValue(undefined);
  const api = new FormTransport(origin, {
    async load() { return step ? JSON.stringify({ version: 1, baseURL: origin, token: 'synthetic' }) : null; },
    async save() { throw new Error('Unexpected authentication'); }, async clear() {},
  }, async (url, init) => {
    const path = new URL(String(url)).pathname;
    const body = init?.body ? JSON.parse(String(init.body)) : {};
    calls.push({ path, key: new Headers(init?.headers).get('Idempotency-Key'), body });
    const draft = account.onboarding;
    switch (path) {
      case '/api/auth/get-session': return json({ session: { id: 'synthetic-session', token: 'synthetic',
        userId: account.accountId, expiresAt: new Date(Date.now() + 3_600_000).toISOString() }, user: { id: account.accountId } });
      case '/v1/capabilities': return json({ authentication: {
        emailPassword: { status: 'configured', registration: 'closed', passwordRecovery: 'unconfigured' },
        apple: { status: 'configured_unverified' }, google: { status: 'unconfigured' }, phone: { status: 'unconfigured' },
        session: { transport: 'bearer', expiresInSeconds: 3600 } } });
      case '/v1/me': return json(account);
      case '/v1/me/settings': return json({ accountId: account.accountId });
      case '/v1/entitlements': return json({ accountId: account.accountId, grants: [], active: [] });
      case '/v1/plans': return json({ items: plans().length === 2 ? [source] : [] });
      case '/v1/exercises': return json({ items: [] });
      case '/v1/me/onboarding':
        if (body.expectedRevision !== draft.revision) return json({ error: { code: 'stale_revision' } }, 409);
        if (scenario === 'lose_before_save' && requests(path).length === 1) throw new Error('Lost PATCH request');
        account.onboarding = { ...draft, step: body.step, revision: draft.revision + 1,
          answers: { ...draft.answers, ...body.answers }, preferences: { ...draft.preferences, ...body.preferences } };
        if (scenario === 'commit_then_lose' && requests(path).length === 1) throw new Error('Lost PATCH response');
        return json(account.onboarding);
      case '/v1/me/onboarding/complete':
        if (body.expectedRevision !== draft.revision) return json({ error: { code: 'stale_revision' } }, 409);
        account.onboarding = { ...draft, status: 'completed', completedAt: at, revision: draft.revision + 1 };
        account.profile = { ...account.profile, ...draft.answers, revision: account.profile.revision + 1 };
        account.preferences = { ...account.preferences, ...draft.preferences, revision: account.preferences.revision + 1 };
        if (scenario === 'changed') account.profile = { ...account.profile, revision: 5, goals: ['independent'] };
        return json(account.onboarding);
      case '/v1/plans/first':
        if (scenario === 'unavailable') return json({ error: { code: 'first_plan_unavailable', message: 'Unavailable' } }, 501);
        if (plans().length === 1) return json({ plan: source }); // Missing provenance leaves the effect unknown.
        return json({ plan: source, provenance: { schema: 'form.first-plan-provenance/v1', contextKey: 'context:v1',
          selectedCandidateId: 'match', profileRevision: 4, preferencesRevision: 7, sources: [{ id: 'recipe', revision: '1' }],
          candidates: [{ id: 'match', status: 'eligible', gapCodes: [] }] } });
      default: throw new Error('Unexpected route ' + path);
    }
  });
  await render(
    <MotionProvider reduceMotion>
      <FormRuntime journey={journey} resources={new FormResources(api)} renderSettings={() => null}
        renderHome={ctx => <Text testID="home">{ctx.storedPlans?.[0]?.name ?? 'No plan'}</Text>} />
    </MotionProvider>,
  );
  return { account, calls, requests, plans };
}

test('omitting the journey keeps the original sign-in and pending-provider notice', async () => {
  await mount();
  expect(await screen.findByText('Step onto the mat.')).toBeTruthy();
  expect(screen.getByTestId('a-signin-pending')).toBeTruthy();
  expect(screen.queryByTestId('intake-try')).toBeNull();
});

test.each(['harbor', 'tempo'] as const)('%s practice stays local and respects motion, provider and registration gates', async variant => {
  const f = await mount(variant);
  expect(await screen.findByText(variant === 'harbor' ? 'Strength for everyday life.' : 'Stronger, set by set.')).toBeTruthy();
  expect(screen.queryByTestId('a-signin-apple')).toBeNull();
  await press('intake-try');
  if (variant === 'tempo') {
    await fireEvent.press(screen.getByRole('button', { name: 'Show squat position' }));
    expect(screen.getByRole('button', { name: 'Show standing position' })).toBeTruthy();
  } else {
    // Harbor's 3D person opens on its held position and steps through four key poses by hand.
    expect(screen.getByRole('radio', { name: 'Hold' }).props.accessibilityState.checked).toBe(true);
    await fireEvent.press(screen.getByRole('radio', { name: 'Start' }));
    expect(screen.getByRole('radio', { name: 'Start' }).props.accessibilityState.checked).toBe(true);
    expect(screen.queryByRole('button', { name: 'Play demo' })).toBeNull();
  }
  await fireEvent.press(screen.getByRole('button', { name: 'Increase Reps' }));
  await press('practice-log');
  expect(screen.getByText('One practice set · 2 reps')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Return to sign in' }));
  await press('a-signin-email');
  expect(screen.queryByTestId('a-email-mode')).toBeNull();
  expect(screen.getByTestId('a-email-submit').props.accessibilityState.disabled).toBe(true);
  expect(f.calls.map(call => call.path)).toEqual(['/v1/capabilities']);
});

test('skipping age and injury advances after the exact save, and the research is optional', async () => {
  const f = await mount('harbor', 'measurements');
  await press('a-footer-secondary');
  await press('a-skip');
  expect(screen.getByText('Strength across adulthood')).toBeTruthy();
  await press('a-sources');
  expect(screen.getByRole('link', { name: /American College of Sports Medicine/ })).toBeTruthy();
  await press('a-continue');
  expect(screen.getByTestId('screen-onboarding-experience')).toBeTruthy();
  await press('a-continue');
  await press('a-skip');
  expect(await screen.findByTestId('screen-onboarding-coach')).toBeTruthy();
  const saves = f.requests('/v1/me/onboarding');
  expect(saves[0].body).toEqual({ step: 'measurements', expectedRevision: 4, answers: { age: null } });
  expect(saves[3].body).toEqual({ step: 'injuries', expectedRevision: 7, answers: { injuryHistory: '' } });
});

test.each(['harbor', 'tempo'] as const)('%s reconciles a lost age skip after the identical retry goes stale', async variant => {
  const f = await mount(variant, 'measurements', 'commit_then_lose');
  await press('a-footer-secondary');
  const reads = f.requests('/v1/me').length;
  expect(screen.getByTestId('a-footer-secondary').props.accessibilityState.disabled).toBe(true);
  await retrySave();
  expect(await screen.findByTestId('screen-onboarding-body')).toBeTruthy();
  expect(screen.queryByTestId('a-onboarding-notice')).toBeNull();
  const skip = { step: 'measurements', expectedRevision: 4, answers: { age: null } };
  expect(f.requests('/v1/me/onboarding').map(call => call.body)).toEqual([skip, skip]);
  expect(f.requests('/v1/me')).toHaveLength(reads + 1);
  await press('a-continue');
  expect(f.requests('/v1/me/onboarding')[2].body).toEqual({
    step: 'measurements', expectedRevision: 5, answers: {}, preferences: { heightUnit: 'cm', loadUnit: 'kg' },
  });
});

test('a newer local edit survives reconciliation and saves only on another Continue', async () => {
  const f = await mount('harbor', 'name', 'commit_then_lose');
  await press('a-continue');
  await fireEvent.changeText(screen.getByTestId('a-name-field-input'), 'Alex');
  await retrySave();
  expect(screen.getByTestId('a-name-field-input').props.value).toBe('Alex');
  expect(screen.getByText(/Check your latest edits and save again/)).toBeTruthy();
  expect(f.requests('/v1/me/onboarding')).toHaveLength(2);
  await press('a-continue');
  expect(await screen.findByTestId('screen-onboarding-age')).toBeTruthy();
  const original = { step: 'name', expectedRevision: 4, answers: { name: 'Sam' } };
  expect(f.requests('/v1/me/onboarding').map(call => call.body)).toEqual([
    original, original, { step: 'name', expectedRevision: 5, answers: { name: 'Alex' } },
  ]);
});

test.each(['step', 'missing age'] as const)('a conflicting %s unlocks the draft for explicit resubmission', async conflict => {
  const f = await mount('tempo', 'measurements', 'commit_then_lose');
  await press('a-footer-secondary');
  const draft = f.account.onboarding;
  draft.revision++;
  if (conflict === 'step') draft.step = 'goals';
  else delete draft.answers.age;
  await retrySave();
  expect(screen.getByText(/Your saved draft changed/)).toBeTruthy();
  expect(screen.queryByText('Try again')).toBeNull();
  expect(screen.getByTestId('screen-onboarding-age')).toBeTruthy();
  expect(f.requests('/v1/me/onboarding')).toHaveLength(2);
  await press('a-footer-secondary');
  expect(await screen.findByTestId('screen-onboarding-body')).toBeTruthy();
  expect(f.requests('/v1/me/onboarding')[2].body).toEqual({ step: 'measurements', expectedRevision: 6, answers: { age: null } });
});

test('a lost review PATCH continues to keyed completion once when the whole draft matches', async () => {
  const f = await mount('tempo', 'review', 'commit_then_lose');
  await press('a-days-2');
  await press('a-build');
  expect(f.requests('/v1/me/onboarding/complete')).toHaveLength(0);
  await retrySave();
  expect(await screen.findByText('2 days a week · 35 minutes each')).toBeTruthy();
  const patch = { step: 'review', expectedRevision: 4, preferences: { trainingDaysPerWeek: 2, sessionMinutes: 35, equipment: ['dumbbells'] } };
  expect(f.requests('/v1/me/onboarding').map(call => call.body)).toEqual([patch, patch]);
  expect(f.requests('/v1/me/onboarding/complete')).toMatchObject([{ key: expect.any(String), body: { expectedRevision: 5 } }]);
  expect(f.plans()).toHaveLength(0);
});

test('a matching schedule cannot complete another client’s answers after a lost review PATCH', async () => {
  const f = await mount('tempo', 'review', 'commit_then_lose');
  await press('a-days-2');
  await press('a-build');
  const draft = f.account.onboarding;
  expect(draft).toMatchObject({ revision: 5, step: 'review', preferences: { trainingDaysPerWeek: 2 } });
  draft.revision++;
  draft.answers.goals = ['independent'];
  await retrySave();

  expect(screen.getByText(/Your saved draft changed/)).toBeTruthy();
  expect(screen.getByText('Goals · Stay independent as I age')).toBeTruthy();
  expect(screen.queryByText('Try again')).toBeNull();
  expect(screen.getByTestId('a-build').props.accessibilityState.disabled).toBe(true);
  await press('a-build');
  expect(f.requests('/v1/me/onboarding/complete')).toHaveLength(0);
  const [original, retry] = f.requests('/v1/me/onboarding');
  expect(retry).toEqual(original);
  expect(f.account.onboarding.status).toBe('draft');

  await press('intake-edit');
  await press('a-continue');
  await press('a-continue');
  await press('a-skip');
  expect(screen.getByTestId('a-goal-1').props.accessibilityState.checked).toBe(true);
  expect(screen.getByTestId('a-goal-3').props.accessibilityState.checked).toBe(false);
  await press('a-continue');
  await press('a-continue');
  await press('a-skip');
  await press('a-continue');
  expect(screen.getByTestId('a-days-2').props.accessibilityState.checked).toBe(true);
  expect(screen.queryByTestId('intake-accept-changes')).toBeNull();
  expect(f.requests('/v1/me/onboarding/complete')).toHaveLength(0);
  await press('a-build');
  expect(await screen.findByTestId('intake-create')).toBeTruthy();
  expect(f.account.profile.goals).toEqual(['stronger']);
  expect(f.account.preferences.trainingDaysPerWeek).toBe(2);
  expect(f.requests('/v1/me/onboarding/complete')).toMatchObject([{ key: expect.any(String), body: { expectedRevision: 13 } }]);
  expect(f.plans()).toHaveLength(0);
});

test('a competing save at the expected next revision still requires explicit review of unpatched fields', async () => {
  const f = await mount('harbor', 'review', 'lose_before_save');
  await press('a-days-2');
  await press('a-build');
  const draft = f.account.onboarding;
  draft.revision++;
  draft.preferences.trainingDaysPerWeek = 2;
  draft.answers.name = 'Alex';
  draft.preferences.remindersEnabled = true;
  await retrySave();
  expect(screen.getByText('Name · Alex')).toBeTruthy();
  expect(screen.getByText('Workout reminders · On')).toBeTruthy();
  await press('a-minutes-45');
  await press('a-build');
  expect(f.requests('/v1/me/onboarding')).toHaveLength(2);
  expect(f.requests('/v1/me/onboarding/complete')).toHaveLength(0);
  await press('intake-accept-changes');
  expect(screen.queryByTestId('intake-accept-changes')).toBeNull();
  expect(screen.getByTestId('a-minutes-45').props.accessibilityState.checked).toBe(true);
  expect(f.requests('/v1/me/onboarding/complete')).toHaveLength(0);
  await press('a-build');
  expect(await screen.findByTestId('intake-create')).toBeTruthy();
  expect(f.account.profile.name).toBe('Alex');
  expect(f.account.preferences).toMatchObject({ trainingDaysPerWeek: 2, sessionMinutes: 45, remindersEnabled: true });
  expect(f.requests('/v1/me/onboarding/complete')).toMatchObject([{ key: expect.any(String), body: { expectedRevision: 6 } }]);
  expect(f.plans()).toHaveLength(0);
});

test('a later identical draft needs confirmation and a change during completion reopens review', async () => {
  const f = await mount('harbor', 'review', 'commit_then_lose');
  await press('a-days-2');
  await press('a-build');
  const draft = f.account.onboarding;
  draft.revision++;
  await retrySave();
  expect(screen.getByText(/Your saved draft changed/)).toBeTruthy();
  expect(f.requests('/v1/me/onboarding/complete')).toHaveLength(0);
  draft.revision++;
  draft.preferences.loadUnit = 'lb';
  await press('a-build');
  expect(screen.getByText('Weight unit · lb')).toBeTruthy();
  expect(screen.getByTestId('a-build').props.accessibilityState.disabled).toBe(true);
  expect(f.account.onboarding.status).toBe('draft');
  await press('intake-accept-changes');
  await press('a-build');
  expect(await screen.findByTestId('intake-create')).toBeTruthy();
  const completions = f.requests('/v1/me/onboarding/complete');
  expect(completions.map(call => call.body)).toEqual([{ expectedRevision: 6 }, { expectedRevision: 7 }]);
  expect(completions[1].key).not.toBe(completions[0].key);
  expect(f.account.preferences.loadUnit).toBe('lb');
});

test('a conflicting equipment list stops review completion and keeps the local selection', async () => {
  const f = await mount('harbor', 'review', 'commit_then_lose');
  await press('a-days-2');
  await press('a-build');
  f.account.onboarding.revision++;
  f.account.onboarding.preferences.equipment = ['dumbbells', 'bands'];
  await retrySave();
  expect(screen.getByText(/Your saved draft changed/)).toBeTruthy();
  expect(screen.getByTestId('a-equipment-bands').props.accessibilityState.checked).toBe(false);
  expect(f.requests('/v1/me/onboarding/complete')).toHaveLength(0);
  await press('a-build');
  expect(await screen.findByTestId('intake-create')).toBeTruthy();
  expect(f.requests('/v1/me/onboarding')[2].body).toEqual({ step: 'review', expectedRevision: 6,
    preferences: { trainingDaysPerWeek: 2, sessionMinutes: 35, equipment: ['dumbbells'] } });
  expect(f.requests('/v1/me/onboarding/complete')).toMatchObject([{ key: expect.any(String), body: { expectedRevision: 7 } }]);
  expect(f.plans()).toHaveLength(0);
});

test('an unsure safety answer still reaches the pause screen with the saved constraint', async () => {
  const f = await mount('tempo', 'injuries');
  await press('a-area-knee');
  await press('a-continue');
  await press('a-check-unsure');
  await press('a-continue');
  expect(await screen.findByTestId('a-pause-notice')).toBeTruthy();
  expect(screen.getByTestId('a-urgent-care')).toBeTruthy();
  expect(f.requests('/v1/me/onboarding')[1].body).toMatchObject({
    expectedRevision: 5, answers: { injuryHistory: JSON.stringify({ format: 'form.injury.v1', areas: ['knee'], worsening: 'unsure', note: '' }) },
  });
  expect(f.plans()).toHaveLength(0);
});

test('completion requires explicit review and an unknown plan save retries the identical request for a source receipt', async () => {
  const f = await mount('tempo', 'review');
  await press('a-days-2');
  await press('a-build');
  expect(await screen.findByText('2 days a week · 35 minutes each')).toBeTruthy();
  expect(f.requests('/v1/me/onboarding/complete')).toMatchObject([{ key: expect.any(String), body: { expectedRevision: 5 } }]);
  expect(f.plans()).toHaveLength(0);
  const reads = f.requests('/v1/me').length;
  await press('intake-create');
  expect(await screen.findByTestId('intake-retry')).toBeTruthy();
  expect(screen.queryByTestId('a-ready-plan')).toBeNull();
  expect(screen.queryByTestId('a-go-today')).toBeNull();
  const [original] = f.plans();
  expect(original).toMatchObject({ key: expect.any(String), body: { profileRevision: 4, preferencesRevision: 7 } });
  await press('intake-retry');
  expect(await screen.findByText('Estimated 15–25 minutes')).toBeTruthy();
  expect(f.plans()).toEqual([original, original]);
  expect(f.requests('/v1/me')).toHaveLength(reads);
  await press('a-go-today');
  expect(await screen.findByText(source.name)).toBeTruthy();
});

test('a changed profile after completion prevents a plan request for the new answers', async () => {
  const f = await mount('harbor', 'review', 'changed');
  await press('a-build');
  expect(await screen.findByTestId('a-onboarding-notice')).toBeTruthy();
  expect(screen.queryByTestId('intake-create')).toBeNull();
  await press('a-go-today');
  expect(await screen.findByText('No plan')).toBeTruthy();
  expect(f.plans()).toHaveLength(0);
});

test('a draft can be revisited and the user can leave the saved review without requesting a plan', async () => {
  const f = await mount('tempo', 'review');
  await press('intake-edit');
  expect(await screen.findByTestId('screen-onboarding-name')).toBeTruthy();
  expect(screen.getByTestId('a-name-field-input').props.value).toBe('Sam');
  expect(f.requests('/v1/me/onboarding/complete')).toHaveLength(0);
  await press('a-continue');
  await press('a-footer-secondary');
  await press('a-skip');
  await press('a-continue');
  await press('a-continue');
  await press('a-skip');
  await press('a-continue');
  await press('a-build');
  expect(await screen.findByTestId('intake-create')).toBeTruthy();
  await press('a-go-today');
  expect(await screen.findByText('No plan')).toBeTruthy();
  expect(f.plans()).toHaveLength(0);
});

test('an unavailable plan leaves setup saved and offers a way to Today without a plan', async () => {
  const f = await mount('harbor', 'review', 'unavailable');
  await press('a-build');
  await press('intake-create');
  expect(await screen.findByText(/Plan creation is unavailable/)).toBeTruthy();
  expect(screen.queryByTestId('a-ready-plan')).toBeNull();
  await press('a-go-today');
  expect(await screen.findByText('No plan')).toBeTruthy();
  expect(f.plans()).toHaveLength(1);
});
