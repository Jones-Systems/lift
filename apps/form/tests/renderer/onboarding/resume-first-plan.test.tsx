import React from 'react';
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo, Text } from 'react-native';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import type { Account, Plan } from '../../../src/api/domain';
import { FormResources } from '../../../src/api/resources';
import { createSourceTrainingResources } from '../../../src/api/sourceTrainingResources';
import { FormTransport } from '../../../src/api/transport';
import { FormRuntime } from '../../../src/FormRuntime';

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
const refuse = (status: number, code: string, final?: true) => () => json({ error: { code, message: 'Synthetic refusal', ...(final ? { final } : {}) } }, status);
const lost = () => { throw new TypeError('Network request failed'); };
const settle = () => act(async () => { for (let i = 0; i < 12; i++) await new Promise(resolve => setImmediate(resolve)); });
const press = async (name: string) => { await fireEvent.press(screen.getByRole('button', { name })); await settle(); };

/** Sam finished setup, changed the name and goal since, and still has no plan. `pending` is what the server says about it. */
function finishedSetup(pending?: boolean) {
  const answers: (() => Response)[] = [], asked: { key: string | null; body: unknown }[] = [];
  const server = { pending, plans: [] as Plan[], answers, asked };
  const account = (): Account => ({ accountId: 'sam', appAccountToken: 'token', ...(server.pending ? { firstPlanPending: true } : {}),
    onboarding: { revision: 7, step: 'review', status: 'completed', completedAt: at,
      answers: { name: 'Sam', goals: ['stronger'], trainingBackground: 'new', injuryHistory: '' },
      preferences: { trainingDaysPerWeek: 3, sessionMinutes: 35, equipment: ['bodyweight'] } },
    profile: { revision: 9, name: 'Samira', age: null, heightCm: null, weightKg: null, trainingBackground: 'new', goals: ['build-muscle'], injuryHistory: '' },
    preferences: { revision: 5, appMode: 'basic', mascot: 'none', animationStyle: 'short', loadUnit: 'kg', heightUnit: 'cm',
      coachVoice: 'direct', communication: 'concise', trainingDaysPerWeek: 3, sessionMinutes: 35, equipment: ['bodyweight'], remindersEnabled: false } });
  const fetcher = async (url: unknown, init?: RequestInit) => {
    const route = `${init?.method ?? 'GET'} ${new URL(String(url)).pathname}`;
    switch (route) {
      case 'GET /api/auth/get-session': return json({ session: { id: 'session', token: 'sam', userId: 'sam',
        expiresAt: new Date(Date.now() + 3_600_000).toISOString() }, user: { id: 'sam' } });
      case 'GET /v1/capabilities': return json({ authentication: {
        emailPassword: { status: 'configured', registration: 'closed', passwordRecovery: 'unconfigured' },
        apple: { status: 'unconfigured' }, google: { status: 'unconfigured' }, phone: { status: 'unconfigured' },
        session: { transport: 'bearer', expiresInSeconds: 3600 } } });
      case 'GET /v1/me': return json(account());
      case 'GET /v1/me/settings': return json({ accountId: 'sam', identity: { displayName: 'Samira', email: 'sam@example.invalid',
        signInMethods: ['emailPassword'], displayNameSource: 'formProfile', phoneNumber: null, emailVerified: true }, capabilities: {}, policies: {} });
      case 'GET /v1/entitlements': return json({ accountId: 'sam', grants: [], active: [], purchases: { status: 'unconfigured' } });
      case 'GET /v1/plans': return json({ items: server.plans });
      case 'GET /v1/exercises': return json({ items: [] });
      case 'POST /v1/plans/first': {
        asked.push({ key: new Headers(init?.headers).get('Idempotency-Key'), body: JSON.parse(String(init?.body)) });
        const answer = answers.shift(); if (answer) return answer();
        server.pending = false; server.plans = [starter];
        return json({ plan: starter, provenance: { schema: 'form.first-plan-provenance/v1', contextKey: 'context',
          profileRevision: 9, preferencesRevision: 5, selectedCandidateId: 'starter-bodyweight-1x1',
          sources: [{ id: 'form-generic-starter', revision: '1' }],
          candidates: [{ id: 'starter-bodyweight-1x1', status: 'eligible', gapCodes: [] }] } }, 201);
      }
      default: throw new Error(`Unexpected synthetic request: ${route}`);
    }
  };
  return Object.assign(server, {
    /** A fresh launch of the app on the same phone. */
    async open() {
      await cleanup();
      const api = new FormTransport(origin, { async load() { return JSON.stringify({ version: 1, baseURL: origin, token: 'sam' }); },
        async save() {}, async clear() {} }, fetcher as typeof fetch);
      await render(<FormRuntime resources={new FormResources(api)} reminders={null} renderSettings={() => null}
        renderHome={ctx => <Text testID="today">{ctx.activePlan?.name ?? 'No plan'}</Text>} />);
      await settle();
    },
  });
}
const request = { key: 'setup-first-plan', body: { profileRevision: 9, preferencesRevision: 5 } };

test('opening the app again asks once more for the first plan that was never answered, from the details saved now', async () => {
  const server = finishedSetup(true);
  await server.open();
  expect(server.asked).toEqual([request]);
  expect(screen.getByText('Your first plan is ready, Samira.')).toBeTruthy();
  await press('Go to Today');
  expect(screen.getByTestId('today')).toHaveTextContent('Starter session');

  await server.open();
  expect(screen.getByTestId('today')).toHaveTextContent('Starter session');
  expect(server.asked).toHaveLength(1);
});

test('an account the server has answered, or a server that does not say, goes straight to Today', async () => {
  for (const pending of [false, undefined]) {
    const server = finishedSetup(pending);
    await server.open();
    expect(screen.getByTestId('today')).toHaveTextContent('No plan');
    expect(server.asked).toEqual([]);
  }
});

test.each([['lost', lost], ['server error', refuse(500, 'internal_error')], ['too many requests', refuse(429, 'rate_limited')]])(
  'an answer that fails again (%s) can be tried again or left, and the next launch repeats the same request', async (_name, fail) => {
    const server = finishedSetup(true);
    server.answers.push(fail, fail);
    await server.open();
    expect(screen.getByText('Check your training details')).toBeTruthy();
    expect(screen.getByText('Build muscle')).toBeTruthy();
    await press(screen.queryByRole('button', { name: 'Try again' }) ? 'Try again' : 'Build my plan');
    await press('Go to Today');
    expect(screen.getByTestId('today')).toHaveTextContent('No plan');

    await server.open();
    expect(screen.getByText('Your first plan is ready, Samira.')).toBeTruthy();
    expect(server.asked).toEqual([request, request, request]);
  });

test('a refusal for good is shown once and offers the person their own plan', async () => {
  const server = finishedSetup(true);
  server.answers.push(refuse(422, 'first_plan_infeasible', true));
  await server.open();
  expect(screen.getByText(/No plan was created/)).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Create my own plan' })).toBeTruthy();
  server.pending = false;
  await server.open();
  expect(screen.getByTestId('today')).toBeTruthy();
  expect(server.asked).toHaveLength(1);
});

test.each([false, true])('when another phone already saved the plan from other details, setup ends without claiming that no plan was made (first reply lost: %s)', async first => {
  const server = finishedSetup(true);
  server.answers.push(...(first ? [lost] : []), refuse(409, 'idempotency_mismatch'));
  server.plans = [starter];
  await server.open();
  if (first) await press('Try again');
  expect(screen.queryByText(/No plan was created/)).toBeNull();
  await press('Go to Today');
  expect(screen.getByTestId('today')).toHaveTextContent('Starter session');
});
