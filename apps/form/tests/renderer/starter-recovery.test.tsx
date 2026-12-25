import React from 'react';
import { afterEach, expect, jest, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import type { Account } from '../../src/api/domain';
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
const failure = (status: number, code: string, final = false) => json({ error: { code, message: 'Synthetic server detail', ...(final ? { final } : {}) } }, status);
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));
const manual = 'Create my own plan';

function unexpectedSpeech(): never { throw new Error('Unexpected speech request'); }
const speech: SpeechPort = {
  availability: unexpectedSpeech, requestPermissions: unexpectedSpeech, start: unexpectedSpeech,
  stop: async () => {}, cancel: async () => {}, subscribe: unexpectedSpeech, acceptReview: unexpectedSpeech,
  dispose: async () => {},
};

async function mount(reply: (attempt: number) => Response | Promise<Response>,
  options: { skip?: boolean; withoutEditor?: boolean; me?: (saved: Account, read: number) => Account; complete?: (attempt: number) => Response | Promise<Response> | null } = {}) {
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
  let attempts = 0, completions = 0, reads = 0, current = true;
  const api = new FormTransport('https://form.renderer.invalid', {
    async load() { return null; }, async save() { throw new Error('Unexpected session save'); }, async clear() {},
  }, async (url, init) => {
    const path = `${init?.method} ${new URL(String(url)).pathname}`;
    calls.push({ path, key: new Headers(init?.headers).get('Idempotency-Key'),
      body: init?.body ? JSON.parse(String(init.body)) : null });
    switch (path) {
      case 'POST /v1/me/onboarding/complete': return (await options.complete?.(++completions)) ?? json(fresh.onboarding);
      case 'GET /v1/me': return json(options.me ? options.me(fresh, ++reads) : fresh);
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

test.each([
  { status: 422, code: 'first_plan_blocked', reason: /confirm a match/ },
  { status: 422, code: 'first_plan_infeasible', reason: /fit your preferences/ },
  { status: 503, code: 'first_plan_preparation_unavailable', reason: /unavailable right now/ },
])('$code preserves onboarding and offers a single manual handoff without a plan', async ({ status, code, reason }) => {
  const f = await mount(() => failure(status, code), { skip: code === 'first_plan_blocked' });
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

test('a shell without the editor hook still offers Today and explains how to find Plans', async () => {
  const f = await mount(() => failure(422, 'first_plan_blocked'), { withoutEditor: true });
  expect(await screen.findByText(/open Plans in Settings/)).toBeTruthy();
  expect(screen.queryByText(manual)).toBeNull();
  await press('Go to Today');
  expect(f.onDone).toHaveBeenCalledWith(null);
});

test('a missing receipt stays unresolved through a later rate limit until the original command succeeds', async () => {
  const f = await mount(attempt => {
    if (attempt === 1) return json({ plan: starter.plan }, 201);
    if (attempt === 2) return failure(429, 'rate_limited');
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

const lost = () => Promise.reject(new TypeError('Network request failed'));

test('after a lost reply, a final plan refusal ends the wait instead of asking for the same retry until a restart', async () => {
  const f = await mount(attempt => attempt === 1 ? lost() : failure(422, 'first_plan_infeasible', true));
  expect(await screen.findByText(/Retry this same action/)).toBeTruthy();
  await press('Try again');
  expect(await screen.findByText(/fit your preferences/)).toBeTruthy();
  expect(screen.queryByText('Try again')).toBeNull();
  expect(f.calls[3]).toEqual(f.calls[2]);
  await press(manual);
  expect(f.onCreatePlan).toHaveBeenCalledTimes(1);
});

test('after a lost finish, a final refusal returns the step to the person', async () => {
  const f = await mount(() => json(starter, 201), { complete: attempt => attempt === 1 ? lost() : attempt === 2 ? failure(422, 'onboarding_incomplete', true) : null });
  expect(await screen.findByText(/Retry this same action/)).toBeTruthy();
  await press('Try again');
  expect(screen.queryByText(/Retry this same action/)).toBeNull();
  expect(screen.getByTestId('screen-onboarding-name')).toBeTruthy();
  expect(f.calls[1]).toEqual(f.calls[0]);
});

test('a server that does not say its refusal is final keeps the same request waiting, even when it is unavailable', async () => {
  const f = await mount(attempt => attempt === 1 ? lost() : attempt === 2 ? failure(503, 'first_plan_preparation_unavailable') : json(starter, 201));
  expect(await screen.findByText(/Retry this same action/)).toBeTruthy();
  await press('Try again');
  expect(await screen.findByText(/Retry this same action/)).toBeTruthy();
  expect(f.onAccount).not.toHaveBeenCalled();
  await press('Try again');
  expect(await screen.findByText(starter.plan.name)).toBeTruthy();
  expect(f.calls.slice(2)).toEqual([f.calls[2], f.calls[2], f.calls[2]]);
});

test('after a lost reply, an older server that keeps refusing lets the person go on, and the same request can still be retried', async () => {
  for (const later of ['leave', 'retry']) {
    const f = await mount(attempt => attempt === 1 ? lost() : attempt < 4 ? failure(501, 'first_plan_unavailable') : json(starter, 201));
    expect(await screen.findByText(/Retry this same action/)).toBeTruthy();
    await press('Try again');
    expect(await screen.findByTestId('screen-onboarding-plan')).toBeTruthy();
    await press('Try again');
    expect(await screen.findByTestId('screen-onboarding-ready')).toBeTruthy();
    // Whether a plan was saved is still unknown, so the screen neither says so nor offers to make another.
    expect(screen.getByText(/couldn’t confirm your plan was saved/)).toBeTruthy();
    expect(screen.queryByText(/No plan was created/)).toBeNull();
    expect(screen.queryByText(manual)).toBeNull();
    if (later === 'retry') { await press('Try again'); expect(await screen.findByText(starter.plan.name)).toBeTruthy(); }
    await press('Go to Today');
    expect(f.onDone).toHaveBeenCalledTimes(1);
    expect(f.onDone).toHaveBeenCalledWith(later === 'retry' ? starter.plan : null);
    expect(f.onAccount).toHaveBeenCalledWith(f.fresh);
    for (const call of f.calls.slice(2)) expect(call).toEqual(f.calls[2]);
    await cleanup();
  }
});

test('details changed on another device are shown before a plan is built from them', async () => {
  const f = await mount(attempt => attempt === 1 ? lost() : attempt === 2 ? failure(409, 'first_plan_confirmation_stale', true)
    : json({ ...starter, provenance: { ...starter.provenance, profileRevision: 9 } }, 201), {
    me: (saved, read) => read === 1 ? saved : { ...saved, profile: { ...saved.profile, revision: 9, name: 'Alex', goals: ['build-muscle'] } },
  });
  expect(await screen.findByText(/Retry this same action/)).toBeTruthy();
  await press('Try again');
  expect(await screen.findByText('Check your training details')).toBeTruthy();
  expect(screen.getByText('Build muscle')).toBeTruthy();
  expect(screen.getByText('Body weight only')).toBeTruthy();
  expect(screen.getByText(/changed on another device/)).toBeTruthy();
  const sent = f.calls.filter(call => call.path === 'POST /v1/plans/first');
  expect(sent).toHaveLength(2);
  await press('Build my plan');
  expect(await screen.findByText(starter.plan.name)).toBeTruthy();
  const last = f.calls.at(-1)!;
  expect(last.body).toEqual({ ...confirmation, profileRevision: 9 });
  expect(last.key).not.toBe(sent[0]!.key);
  expect(f.onAccount).toHaveBeenCalledWith(expect.objectContaining({ profile: expect.objectContaining({ name: 'Alex' }) }));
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
