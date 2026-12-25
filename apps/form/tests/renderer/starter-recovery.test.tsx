import React from 'react';
import { afterEach, expect, jest, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import type { Account, Plan } from '../../src/api/domain';
import type { FirstPlanReceipt } from '../../src/api/firstPlan';
import { FormResources } from '../../src/api/resources';
import { FormTransport } from '../../src/api/transport';
import type { SpeechPort } from '../../src/features/contract';
import { OnboardingFlow } from '../../src/features/onboarding/OnboardingFlow';

jest.mock('expo-crypto', () => ({
  ...jest.requireActual<typeof import('expo-crypto')>('expo-crypto'),
  randomUUID: () => require('node:crypto').randomUUID(),
}));

const instant = '2026-01-02T12:00:00Z';
const confirmation = { profileRevision: 3, preferencesRevision: 5 };
const starter: FirstPlanReceipt = {
  plan: {
    id: 'synthetic-plan', name: 'Standing calf raise practice', minutes: 10, revision: 0,
    archived: false, createdAt: instant, updatedAt: instant,
    items: [{ id: 'starter-calf-raise', exerciseId: 'calf-raise', setTarget: 1, repMin: 8, repMax: 12, targetKg: 0 }],
  },
  provenance: {
    schema: 'form.first-plan-provenance/v1', contextKey: 'synthetic-context', ...confirmation,
    selectedCandidateId: 'starter-bodyweight-1x1',
    sources: [{ id: 'form-generic-starter', revision: '1' }, { id: 'form-seed:calf-raise', revision: 'synthetic' }],
    candidates: [{ id: 'starter-bodyweight-1x1', status: 'eligible', gapCodes: [] }],
  },
};
function json(body: unknown, status = 200) {
  const response = new Response(JSON.stringify(body), { status });
  // Parse in the app's Jest realm so the receipt decoder can check plain-object prototypes.
  response.json = async () => JSON.parse(await response.text());
  return response;
}
const failure = (status: number, code: string, message = 'Synthetic server detail') => json({ error: { code, message } }, status);
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));
const manual = 'Create my own plan';

function unexpectedSpeech(): never { throw new Error('Unexpected speech request'); }
const speech: SpeechPort = {
  availability: unexpectedSpeech, requestPermissions: unexpectedSpeech, start: unexpectedSpeech,
  stop: async () => {}, cancel: async () => {}, subscribe: unexpectedSpeech, acceptReview: unexpectedSpeech,
  dispose: async () => {},
};

async function mount(reply: (attempt: number) => Response, options: { skip?: boolean; withoutEditor?: boolean } = {}) {
  const account: Account = {
    accountId: 'synthetic', appAccountToken: 'synthetic-token',
    onboarding: {
      revision: 6, step: 'review', status: 'draft', completedAt: null,
      answers: { name: 'Sam', goals: ['stronger'], trainingBackground: 'new',
        injuryHistory: options.skip ? '' : JSON.stringify({ format: 'form.injury.v1', areas: [], worsening: null, note: '' }) },
      preferences: { trainingDaysPerWeek: 3, sessionMinutes: 35, equipment: ['bodyweight'] },
    },
    profile: { revision: 2, name: '', age: null, heightCm: null, weightKg: null,
      trainingBackground: null, goals: [], injuryHistory: '' },
    preferences: { revision: 4, appMode: 'basic', mascot: 'none', animationStyle: 'short', loadUnit: 'kg', heightUnit: 'cm',
      coachVoice: 'direct', communication: 'concise', trainingDaysPerWeek: 2, sessionMinutes: 20,
      equipment: [], remindersEnabled: false },
  };
  const fresh: Account = {
    ...account,
    onboarding: { ...account.onboarding, revision: 7, status: 'completed', completedAt: instant },
    profile: { ...account.profile, ...account.onboarding.answers, revision: confirmation.profileRevision },
    preferences: { ...account.preferences, ...account.onboarding.preferences, revision: confirmation.preferencesRevision },
  };
  const calls: { path: string; key: string | null; body: unknown }[] = [];
  let attempts = 0, current = true;
  const api = new FormTransport('https://form.renderer.invalid', {
    async load() { return null; }, async save() { throw new Error('Unexpected session save'); }, async clear() {},
  }, async (url, init) => {
    const path = `${init?.method} ${new URL(String(url)).pathname}`;
    calls.push({ path, key: new Headers(init?.headers).get('Idempotency-Key'),
      body: init?.body ? JSON.parse(String(init.body)) : null });
    switch (path) {
      case 'POST /v1/me/onboarding/complete': return json(fresh.onboarding);
      case 'GET /v1/me': return json(fresh);
      case 'POST /v1/plans/first': return reply(++attempts);
      default: throw new Error(`Unexpected request ${path}`);
    }
  });
  const resources = new FormResources(api).boundTo(() => current);
  const onAccount = jest.fn(), onUnauthenticated = jest.fn(), onDone = jest.fn(), onCreatePlan = jest.fn();
  const generator = jest.fn(() => null);
  await render(<OnboardingFlow resources={resources} account={account} speech={speech}
    isCurrentSession={() => current} firstPlanCommand={resources.createFirstPlan} firstPlan={generator}
    onAccount={onAccount} onUnauthenticated={onUnauthenticated} onDone={onDone}
    onCreatePlan={options.withoutEditor ? undefined : onCreatePlan} />);
  expect(calls).toHaveLength(0);
  await press('Build my plan');
  return { calls, fresh, generator, onAccount, onUnauthenticated, onDone, onCreatePlan, expire() { current = false; } };
}

afterEach(async () => { await cleanup(); });

test('a confirmed starter uses the saved plan and only leaves once on an explicit tap', async () => {
  const f = await mount(() => json(starter, 201));
  expect(await screen.findByText(starter.plan.name)).toBeTruthy();
  expect(screen.getByText(/editable defaults/)).toBeTruthy();
  expect(screen.queryByText(manual)).toBeNull();
  expect(f.onDone).not.toHaveBeenCalled();
  await press('Go to Today');
  await press('Go to Today');
  expect(f.onDone).toHaveBeenCalledTimes(1);
  expect(f.onDone).toHaveBeenCalledWith(starter.plan);
  expect(f.onAccount).toHaveBeenCalledWith(f.fresh);
  expect(f.generator).not.toHaveBeenCalled();
  expect(f.calls.map(call => call.path)).toEqual(['POST /v1/me/onboarding/complete', 'GET /v1/me', 'POST /v1/plans/first']);
  expect(f.calls[0].body).toEqual({ expectedRevision: 6 });
  expect(f.calls[2].body).toEqual(confirmation);
  expect(f.calls[2].key).toBeTruthy();
  expect(f.calls[2].key).not.toEqual(f.calls[0].key);
});

const { minutes: _, items: __, ...saved } = starter.plan as Plan;
/** The same plan in the server's other format, which has a range of minutes and no weights. */
const sourced: FirstPlanReceipt = {
  provenance: { ...starter.provenance, sources: [{ id: 'synthetic-source', revision: '1' }] },
  plan: {
    ...saved, schema: 'form.source-prescription-plan/v1', origin: { kind: 'form-adaptation', id: 'synthetic-origin', revision: '1' },
    duration: { kind: 'estimated-range', minMinutes: 15, maxMinutes: 25 },
    items: [{
      id: 'source-item', native: { exercise_id: 'native-calf-raise', movement_pattern: 'calf', role: 'main', sets: 2, rest_seconds: 60, rep_range: [8, 12] },
      registeredDomain: {
        exerciseId: 'calf-raise', variantId: 'synthetic:calf-raise', recordDigest: 'c'.repeat(64),
        identity: { repository: 'synthetic/repository', revision: '1', path: 'synthetic.json', sha256: 'a'.repeat(64), nativeId: 'native-calf-raise' },
        registration: { id: 'synthetic-registration', revision: '1', digest: 'b'.repeat(64), bytes: 123 },
      },
      load: { kind: 'unspecified', basis: 'unknown' },
    }],
  },
};
test('setup finishes with a plan in the source format, also when its first reply was lost', async () => {
  const f = await mount(attempt => attempt === 1 ? failure(502, 'bad_gateway') : json(sourced, 201));
  expect(await screen.findByText(/Retry this same action/)).toBeTruthy();
  await press('Try again');
  expect(await screen.findByTestId('a-ready-plan')).toBeTruthy();
  expect(screen.getByText('15–25 minutes')).toBeTruthy();
  expect(f.calls[3]).toEqual(f.calls[2]);
  await press('Go to Today');
  expect(f.onDone).toHaveBeenCalledTimes(1);
  expect(f.onDone).toHaveBeenCalledWith(sourced.plan);
});

test.each([
  { status: 422, code: 'first_plan_blocked', reason: /confirm a match/ },
  { status: 422, code: 'first_plan_infeasible', reason: /fit your preferences/ },
  { status: 503, code: 'first_plan_preparation_unavailable', reason: /unavailable right now/ },
])('$code preserves onboarding and offers a single manual handoff without a plan', async ({ status, code, reason }) => {
  const f = await mount(() => failure(status, code, status === 422 ? 'No qualified plan was saved.' : undefined), { skip: code === 'first_plan_blocked' });
  expect(await screen.findByText(reason)).toBeTruthy();
  expect(screen.getByText(/No plan was created/)).toBeTruthy();
  expect(screen.getByText('Your answers are saved.')).toBeTruthy();
  expect(screen.queryByText('Synthetic server detail')).toBeNull();
  expect(screen.queryByTestId('a-ready-plan')).toBeNull();
  expect(screen.queryByText('Try again')).toBeNull();
  expect(f.onAccount).toHaveBeenCalledTimes(1);
  expect(f.onAccount).toHaveBeenCalledWith(f.fresh);
  expect(f.onCreatePlan).not.toHaveBeenCalled();
  await press(manual);
  await press(manual);
  await press('Go to Today');
  expect(f.onCreatePlan).toHaveBeenCalledTimes(1);
  expect(f.onDone).not.toHaveBeenCalled();
  expect(f.onUnauthenticated).not.toHaveBeenCalled();
  expect(f.generator).not.toHaveBeenCalled();
  expect(f.calls.map(call => call.path)).toEqual(['POST /v1/me/onboarding/complete', 'GET /v1/me', 'POST /v1/plans/first']);
});

test('the answer that stopped a plan is named, with the same ways forward', async () => {
  const told = 'Starter plans don’t cover your goal of moving with less pain yet.';
  await mount(() => failure(422, 'first_plan_blocked', told));
  expect(await screen.findByText(`${told} No plan was created.`)).toBeTruthy();
  expect(screen.getByRole('button', { name: manual })).toBeTruthy();
});

test('a plan shorter than the session asked for says so', async () => {
  await mount(() => json(starter, 201));
  expect(await screen.findByText(/^You asked for 35 minutes\. This plan is shorter/)).toBeTruthy();
  await cleanup();
  await mount(() => json({ ...starter, plan: { ...starter.plan, minutes: 35 } }, 201));
  await screen.findByText(starter.plan.name);
  expect(screen.queryByText(/You asked for/)).toBeNull();
});

test('a shell without the editor hook still offers Today and explains how to find Plans', async () => {
  const f = await mount(() => failure(422, 'first_plan_blocked'), { withoutEditor: true });
  expect(await screen.findByText(/open Plans in Settings/)).toBeTruthy();
  expect(screen.queryByText(manual)).toBeNull();
  await press('Go to Today');
  expect(f.onDone).toHaveBeenCalledWith(null);
});

test('a missing receipt stays unresolved through a later block until the original command succeeds', async () => {
  const f = await mount(attempt => {
    if (attempt === 1) return json({ plan: starter.plan }, 201);
    if (attempt === 2) return failure(422, 'first_plan_blocked');
    return json(starter, 201);
  });
  for (let attempt = 1; attempt <= 2; attempt++) {
    expect(await screen.findByText(/Retry this same action/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Build my plan', disabled: true })).toBeTruthy();
    expect(screen.queryByText(manual)).toBeNull();
    expect(screen.queryByTestId('screen-onboarding-ready')).toBeNull();
    expect(f.onAccount).not.toHaveBeenCalled();
    await press('Try again');
  }
  expect(await screen.findByText(starter.plan.name)).toBeTruthy();
  expect(f.calls[2].key).toBeTruthy();
  expect(f.calls.slice(2)).toEqual([f.calls[2], f.calls[2], f.calls[2]]);
});

test('unrelated 422 errors do not authorize a manual handoff', async () => {
  const f = await mount(() => failure(422, 'invalid_request'));
  expect(await screen.findByTestId('a-onboarding-notice')).toBeTruthy();
  expect(screen.getByTestId('screen-onboarding-plan')).toBeTruthy();
  expect(screen.queryByText(manual)).toBeNull();
  expect(f.onAccount).not.toHaveBeenCalled();
});

test('neither recovery action can escape the session that completed onboarding', async () => {
  const f = await mount(() => failure(501, 'first_plan_unavailable'));
  expect(await screen.findByText(/unavailable right now/)).toBeTruthy();
  expect(screen.getByText(manual)).toBeTruthy();
  f.expire();
  await press(manual);
  await press('Go to Today');
  expect(f.onCreatePlan).not.toHaveBeenCalled();
  expect(f.onDone).not.toHaveBeenCalled();
});
