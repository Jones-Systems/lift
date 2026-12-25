import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, expect, jest, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import type { Account, Plan } from '../../src/api/domain';
import { FormResources } from '../../src/api/resources';
import { createSourceTrainingResources } from '../../src/api/sourceTrainingResources';
import { FormTransport } from '../../src/api/transport';
import type { Offer, Selection } from '../../src/features/adaptive/replies';
import { FoundationProvider } from '../../src/features/shared/foundation';
import { TrainingSlot } from '../../src/features/training/TrainingSlot';

jest.mock('expo-crypto', () => ({
  ...jest.requireActual<typeof import('expo-crypto')>('expo-crypto'),
  randomUUID: () => require('node:crypto').randomUUID(),
}));

const at = '2026-01-02T12:00:00.000Z';
const account: Account = {
  accountId: 'synthetic', appAccountToken: 'synthetic-token',
  onboarding: { revision: 1, status: 'completed', completedAt: at, step: 'review', answers: {}, preferences: {} },
  profile: { revision: 2, name: 'Sam', age: null, heightCm: null, weightKg: null, trainingBackground: null,
    goals: ['stronger'], injuryHistory: '' },
  preferences: { revision: 3, appMode: 'basic', mascot: 'none', animationStyle: 'short', loadUnit: 'kg', heightUnit: 'cm',
    coachVoice: 'calm', communication: 'concise', trainingDaysPerWeek: 3, sessionMinutes: 30,
    equipment: ['dumbbells'], remindersEnabled: false },
};
const plan: Plan = {
  id: 'plan', revision: 4, name: 'Morning session', minutes: 30, archived: false, createdAt: at, updatedAt: at,
  items: [{ id: 'item', exerciseId: 'row', setTarget: 2, repMin: 6, repMax: 8, targetKg: 10 }],
};
const shorter = { name: 'Short session', minutes: 20, items: plan.items };

function proposal(request: Selection['request']): Offer {
  const evidenceIds = [`plan:${plan.id}@${plan.revision}`, `profile:${account.profile.revision}`,
    `preferences:${account.preferences.revision}`, ...request.turns.flatMap(turn => turn.facts.map(fact => fact.id))];
  return {
    status: 'proposed', applied: false, requiresConfirmation: true, proposalId: 'synthetic-offer',
    planId: plan.id, expectedRevision: plan.revision, evidenceIds, alternatives: [], excluded: [],
    limitations: ['Duration is an estimate.'],
    recommended: {
      id: 'short', plan: shorter, effort: 'steady', evidenceIds, reasons: ['Keeps the planned movements.'],
      comparison: { minutes: shorter.minutes, minutesDelta: shorter.minutes - plan.minutes, preservedPurposes: ['strength'],
        lostPurposes: [], addedPurposes: [], missingPreferredPurposes: [], removedItemIds: [], changedItemIds: [],
        addedItemIds: [], preferences: [] },
    },
  };
}

function json(value: unknown) {
  const text = JSON.stringify(value);
  const response = new Response(text);
  // The training decoder checks plain-object prototypes in the renderer's realm.
  response.json = async () => JSON.parse(text);
  return response;
}

async function mount({ adaptiveChanges = false } = {}) {
  const calls: { route: string; key: string | null; body: string }[] = [];
  let applyAttempts = 0;
  const api = new FormTransport('https://form.renderer.invalid', {
    async load() { return null; }, async save() {}, async clear() {},
  }, async (url, init) => {
    const route = `${init?.method} ${new URL(String(url)).pathname}`;
    if (route === 'GET /v1/history') return json({ items: [], nextBefore: null });
    if (route === 'GET /v1/workout-sessions/active') return json({ session: null });
    if (route === 'GET /v1/stats') return json({ completedSessions: 0, confirmedSets: 0, repetitions: 0,
      volumeKg: 0, byExercise: [], units: { load: 'kg', volume: 'kg-repetitions' }, includesActiveConfirmedSets: true });
    const key = new Headers(init?.headers).get('Idempotency-Key'), body = String(init?.body);
    // The check made before any answer exists carries none, so it is not one of the person's requests.
    if (route === 'POST /v1/adaptive/propose' && !JSON.parse(body).turns.length) return json({ status: 'clarify', applied: false,
      field: 'symptoms', evidenceIds: [], message: 'Synthetic opening.', question: 'Any symptoms?' });
    calls.push({ route, key, body });
    if (route === 'POST /v1/adaptive/propose') return json(proposal(JSON.parse(body)));
    if (route === 'POST /v1/adaptive/decide') {
      const offer = proposal(JSON.parse(body).request);
      return json({ status: 'selected', applied: false, proposalId: offer.proposalId,
        planId: plan.id, expectedRevision: plan.revision, option: offer.recommended });
    }
    if (route === 'POST /v1/adaptive/apply') {
      if (++applyAttempts === 1) throw new Error('Synthetic lost response');
      return json({ status: 'applied', changeId: key, planId: plan.id, fromRevision: plan.revision, toRevision: plan.revision + 1 });
    }
    throw new Error(`Unexpected request ${route}`);
  });
  const auth = api.captureAuthContext();
  const resources = new FormResources(api);
  // Load the source port statically to keep FormResources' dynamic import out of Jest.
  resources.sourceTraining = async () => createSourceTrainingResources(api.request.bind(api), () => {
    if (!auth.isCurrent()) throw new Error('Expired synthetic session');
  });
  const props: React.ComponentProps<typeof TrainingSlot> = {
    account, resources, appMode: 'basic', sessionGeneration: 'first', isCurrentSession: auth.isCurrent,
    adaptiveCoach: true, adaptiveChanges, plans: [plan], storedPlans: [plan], activePlan: plan,
    exercises: [{ id: 'row', name: 'Dumbbell row', loadLabel: 'kg', retired: false, provenance: {}, requiredConstraints: [], cues: [] }],
    entitlements: null, openAccount() {}, openPlans() {}, openPlan() {}, openCues() {}, openSettings() {},
    savedFirstPlanDestination: () => null, async reload() {},
  };
  const view = await render(<TrainingSlot {...props} />, {
    wrapper: ({ children }: React.PropsWithChildren) => <FoundationProvider reduceMotion>{children}</FoundationProvider>,
  });
  return { view, props, calls };
}

const press = async (name: string) => fireEvent.press(await screen.findByRole('button', { name, disabled: false }));
async function tab(name: string) {
  await fireEvent.press(screen.getByRole('tab', { name }));
  expect(screen.getByRole('tab', { name, selected: true })).toBeTruthy();
}
async function openCheckIn() {
  await tab('Coach');
  const entry = screen.queryByRole('button', { name: /Session check-in/i });
  if (entry) await fireEvent.press(entry);
}
afterEach(async () => { await cleanup(); });

test('a warning survives a tab round trip and clears when the sign-in generation or account changes while Coach is hidden', async () => {
  const { view, props, calls } = await mount();
  const warning = /Keep weight off the hot, swollen joint/;
  await openCheckIn();
  await press('More symptoms');
  await fireEvent.press(screen.getByRole('radio', { name: 'A hot, swollen joint' }));
  expect(screen.getByText(warning)).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Other warning signs' })).toBeTruthy();

  await tab('Today');
  expect(screen.queryByTestId('screen-coach')).toBeNull();
  expect(screen.queryByText(warning)).toBeNull();
  expect(screen.queryByRole('button', { name: 'Other warning signs' })).toBeNull();
  await openCheckIn();
  expect(screen.getByText(warning)).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Review answers' })).toBeNull();

  await tab('Workout');
  await view.rerender(<TrainingSlot {...props} sessionGeneration="second" />);
  await openCheckIn();
  expect(await screen.findByRole('button', { name: 'Review answers', disabled: true })).toBeTruthy();
  expect(screen.queryByText(warning)).toBeNull();

  await press('More symptoms');
  await fireEvent.press(screen.getByRole('radio', { name: 'A hot, swollen joint' }));
  expect(screen.getByText(warning)).toBeTruthy();
  await tab('Workout');
  await view.rerender(<TrainingSlot {...props} sessionGeneration="second" account={{ ...account, accountId: 'replacement' }} />);
  await openCheckIn();
  expect(await screen.findByRole('button', { name: 'Review answers', disabled: true })).toBeTruthy();
  expect(screen.queryByText(warning)).toBeNull();
  expect(calls).toHaveLength(0);
});

test('an uncertain Apply survives navigation and a matching plan refresh until an explicit same-key retry', async () => {
  const { view, props, calls } = await mount({ adaptiveChanges: true });
  await openCheckIn();
  await fireEvent.press(await screen.findByRole('radio', { name: 'No symptoms' }));
  await press('Review answers');
  await press('Confirm and check');
  await press('Choose recommendation');
  await press('Apply changes');
  expect(await screen.findByRole('button', { name: 'Retry Apply', disabled: false })).toBeTruthy();
  expect(screen.getByText(/Retry sends the same request/)).toBeTruthy();
  expect(calls.map(call => call.route)).toEqual(['POST /v1/adaptive/propose', 'POST /v1/adaptive/decide', 'POST /v1/adaptive/apply']);
  const original = calls[2]!;
  expect(original.key).toBeTruthy();
  expect(JSON.parse(original.body)).toEqual(JSON.parse(calls[1]!.body));

  await tab('Today');
  const refreshed = { ...plan, ...shorter, revision: plan.revision + 1 };
  await view.rerender(<TrainingSlot {...props} plans={[refreshed]} storedPlans={[refreshed]} activePlan={refreshed} />);
  expect(screen.queryByRole('button', { name: 'Retry Apply' })).toBeNull();
  expect(screen.queryByText(/Retry sends the same request/)).toBeNull();
  await openCheckIn();
  expect(await screen.findByRole('button', { name: 'Retry Apply', disabled: false })).toBeTruthy();
  expect(screen.queryByText('Changes applied')).toBeNull();
  expect(calls).toHaveLength(3);
  await press('Retry Apply');
  expect(await screen.findByText('Changes applied')).toBeTruthy();
  expect(calls.slice(2)).toEqual([original, original]);
});
