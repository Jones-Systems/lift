import React from 'react';
import { expect, jest, test } from '@jest/globals';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { ApiError, FormApi } from '../../src/api/client';
import { FormResources } from '../../src/api/resources';
import type { TrainingFeedbackEventRequest } from '../../src/api/training-feedback';
import type { HomeSlotContext } from '../../src/features/contract';
import { Reflection, useReflection } from '../../src/journeys/account/reflection';
import type { Journey } from '../../src/journeys/model';
import type { Session } from '../../src/journeys/port';
import { initialPrefs, initialSetup, routineFor } from '../../src/journeys/sample/routine';

jest.mock('expo-crypto', () => ({
  ...jest.requireActual<typeof import('expo-crypto')>('expo-crypto'),
  randomUUID: () => require('node:crypto').randomUUID(),
}));

const plan = { ...routineFor(initialSetup), id: 'plan' };
const move = plan.moves[1];
const workout: Session = {
  id: 'workout', routine: plan, startedAt: '2026-12-10T11:00:00Z', completedAt: '2026-12-10T11:17:00Z',
  sets: [{ key: move.key, id: 'logged-set', number: 1, reps: 8, kg: 10 }],
};
const base = '/v1/training-feedback';
const analysis = { contextId: 'current', profileRevision: 3, preferencesRevision: 4, basis: 'current_profile_and_goals' };
const read = { analysis, result: { ledgerRevision: 7, projectionRevision: 11, records: [], sources: [], derivations: [] } };
const selection = { sessionId: workout.id, occurrenceId: move.key };
const scope = { kind: 'session', contextId: analysis.contextId, sessionId: workout.id, planId: plan.id };
const source = {
  source: { accountId: 'synthetic', kind: 'session', id: workout.id, revision: 6, itemId: move.key },
  occurrence: { id: move.key, itemId: 'plan-item', exerciseId: move.id }, sessionStatus: 'completed',
  planSnapshot: { planId: plan.id, planRevision: 2 }, sets: [{ id: 'logged-set', status: 'confirmed', revision: 1 }],
};
const witness = {
  contextId: analysis.contextId, profileRevision: 3, preferencesRevision: 4, sessionSource: source, targetPlan: null,
};
const button = (name: string) => screen.getByRole('button', { name });
const press = (name: string) => fireEvent.press(button(name));
const noop = () => {};

function journey(session?: Session): Journey {
  return {
    variant: 'tempo', tab: 'progress', route: { page: 'reflection', session }, back: jest.fn(), quiet: true, large: false,
    week: { days: [], completed: 1, target: 3, minutes: 17, label: 'Dec 7–13' },
    run: null, setup: initialSetup, preview: plan, setSetup: noop, acceptSetup: noop, begin: noop,
    go: noop, select: noop, home: noop, leave: noop, notify: noop,
    data: {
      variant: 'tempo', name: '', prefs: initialPrefs, updatePrefs: noop, catalog: plan.moves, primary: {}, pin: noop,
      account: { settings: noop, plans: noop, cues: noop }, plans: [plan], plan, selectPlan: noop,
      history: session ? [session] : [], historyLoading: false, receipt: workout, clearReceipt: noop,
      active: null, paused: null, busy: false, locked: false, start: noop, resume: noop, leave: noop,
      save: noop, remove: noop, finish: noop,
    },
  };
}

function Home({ ctx, j }: { ctx: HomeSlotContext; j: Journey | null }) {
  const controls = useReflection(ctx);
  return j && <Reflection j={j} controls={controls} />;
}

function fixture() {
  const resources = new FormResources(new FormApi());
  const request = jest.spyOn(resources.api, 'request').mockRejectedValue(new Error('synthetic diagnostic'));
  let current = true;
  const ctx: HomeSlotContext = {
    resources, sessionGeneration: 'first', isCurrentSession: () => current, appMode: 'basic',
    account: {
      accountId: 'synthetic', appAccountToken: 'synthetic-only',
      profile: { revision: 3, name: 'Test', age: null, heightCm: null, weightKg: null, trainingBackground: null,
        injuryHistory: '', goals: [] },
      preferences: { revision: 4, appMode: 'basic', mascot: 'none', animationStyle: 'short', loadUnit: 'kg',
        heightUnit: 'cm', coachVoice: 'calm', communication: 'concise', trainingDaysPerWeek: 3, sessionMinutes: 30,
        equipment: [], remindersEnabled: false },
      onboarding: { revision: 1, step: 'review', status: 'completed', answers: {}, preferences: {}, completedAt: null },
    },
    activePlan: null, exercises: [], plans: [], storedPlans: [], entitlements: null, savedFirstPlanDestination: () => null,
    openSettings: noop, openPlans: noop, openCues: noop, openPlan: noop, openAccount: noop, async reload() {},
  };
  return {
    show: (j: Journey | null = journey(), context = ctx) => <Home ctx={context} j={j} />,
    request, ctx, expire() { current = false; },
    review(sessionSource = source) {
      request.mockResolvedValueOnce(read).mockResolvedValueOnce(read)
        .mockResolvedValueOnce({ analysis, result: { ...witness, sessionSource } });
    },
    writes: () => request.mock.calls.filter(([path]) => path === base + '/events'),
  };
}

test('an effort is optional, local until review and can only be saved after checking the logged occurrence', async () => {
  const f = fixture();
  const j = journey();
  const view = await render(f.show(j));
  expect(button('Review effort').props.accessibilityState.disabled).toBe(true);
  await press('Skip');
  expect(j.back).toHaveBeenCalledTimes(1);
  await view.rerender(f.show(journey({ ...workout, completedAt: null })));
  expect(screen.queryByLabelText('Review effort')).toBeNull();
  await view.rerender(f.show(journey({ ...workout, sets: [] })));
  expect(screen.queryByLabelText('Review effort')).toBeNull();
  const sample = journey();
  sample.data.sample = { setup: initialSetup, firstVisit: false, configure: noop, changeToday: noop, reset: noop };
  await view.rerender(f.show(sample));
  expect(screen.queryByLabelText('Review effort')).toBeNull();
  await view.rerender(f.show());
  await press('Moderate');
  expect(f.request).not.toHaveBeenCalled();
  f.review();
  await press('Review effort');
  expect(f.request.mock.calls).toEqual([
    [base, 'GET', undefined], [base, 'GET', undefined], [base + '/witness', 'POST', { scope, selection }],
  ]);
  expect(screen.getByText(/Save “Moderate”/)).toBeTruthy();
  await press('Hard');
  expect(screen.queryByLabelText('Save effort')).toBeNull();
  f.review();
  await press('Review effort');
  f.expire();
  await press('Save effort');
  expect(f.writes()).toHaveLength(0);
  expect(globalThis.fetch).not.toHaveBeenCalled();
});

test('an uncertain save survives leaving and can only retry the same event for the original workout', async () => {
  const f = fixture();
  const view = await render(f.show());
  f.review();
  await press('Hard');
  await press('Review effort');
  let lose!: () => void;
  f.request.mockReturnValueOnce(new Promise((_, reject) => { lose = () => reject(new ApiError(0, 'offline', 'Lost', true)); }));
  await press('Save effort');
  expect(button('Save effort').props.accessibilityState.disabled).toBe(true);
  await press('Save effort');
  expect(f.writes()).toHaveLength(1);
  const [, method, body, key] = f.writes()[0];
  const { event } = body as TrainingFeedbackEventRequest;
  if (event.kind !== 'record') throw new Error('Expected an effort record');
  expect(method).toBe('POST');
  expect(key).toEqual(expect.any(String));
  expect(body).toEqual({ expectedLedgerRevision: 7, selection, expectedWitness: witness, event: {
    kind: 'record', eventId: key, recordId: 'workout-effort:workout', expectedRevision: 0,
    content: { scope, sourceRefs: [{ sourceId: key, revision: '1', locator: 'workout/effort', qualification: 'self-report' }],
      qualifications: ['Self-reported effort for the whole workout'], payload: { kind: 'feedback', signals: [
        { dimension: 'effort', state: 'reported', value: 'Hard', unit: null, scale: 'Easy / Moderate / Hard' },
      ] } },
  } });
  await view.rerender(f.show(null));
  await act(async () => { lose(); });
  const other = journey({ ...workout, id: 'other' });
  await view.rerender(f.show(other));
  expect(screen.getByText(/different workout/)).toBeTruthy();
  expect(screen.queryByLabelText('Retry save')).toBeNull();
  expect(button('Review effort').props.accessibilityState.disabled).toBe(true);
  await press('Review effort');
  await view.rerender(f.show(journey(workout)));
  expect(f.writes()).toHaveLength(1);
  const { recordId, eventId, content } = event;
  f.request.mockResolvedValueOnce({ analysis, result: {
    receipt: { recordId, eventId, cause: 'record', outcome: 'changed', reason: null, acceptedLedgerRevision: 8, revision: 1 },
    replayed: true, current: { ledgerRevision: 8, projectionRevision: 12, derivations: [],
      records: [{ recordId, content, revision: 1, status: 'active', confirmed: false }],
      sources: [{ recordId, state: 'current', binding: { scope, selection, witness } }] },
  } });
  await press('Retry save');
  expect(f.writes()).toEqual([f.writes()[0], f.writes()[0]]);
  expect(screen.getByText('Saved effort · Hard')).toBeTruthy();
  await view.rerender(f.show(other));
  expect(screen.queryByText(/Saved effort/)).toBeNull();
  expect(screen.queryByLabelText('Save effort')).toBeNull();
  await view.rerender(f.show());
  expect(screen.getByText('Saved effort · Hard')).toBeTruthy();
  expect(f.request).toHaveBeenCalledTimes(5);
});

test('a matching receipt without a current record is not displayed as a saved rating', async () => {
  const f = fixture();
  f.review();
  await render(f.show());
  await press('Easy');
  await press('Review effort');
  let finish!: (value: unknown) => void;
  f.request.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
  await press('Save effort');
  const { event } = f.writes()[0][2] as TrainingFeedbackEventRequest;
  await act(async () => finish({ analysis, result: {
    receipt: { recordId: event.recordId, eventId: event.eventId, cause: 'record', outcome: 'changed',
      reason: null, acceptedLedgerRevision: 8, revision: 1 },
    replayed: true, current: { ...read.result, ledgerRevision: 9 },
  } }));
  expect(screen.getByText(/couldn’t verify the current rating/)).toBeTruthy();
  expect(screen.queryByText(/Saved effort/)).toBeNull();
  expect(screen.queryByLabelText('Save effort')).toBeNull();
  expect(f.writes()).toHaveLength(1);
});

test('unavailable reads, an active witness and another workout’s set never unlock a save', async () => {
  const f = fixture();
  await render(f.show());
  await press('Easy');
  await press('Review effort');
  expect(screen.getByText(/rating wasn’t sent/)).toBeTruthy();
  expect(screen.queryByText(/synthetic diagnostic/)).toBeNull();
  for (const changed of [{ ...source, sessionStatus: 'active' },
    { ...source, sets: [{ ...source.sets[0], id: 'other-set' }] }]) {
    f.review(changed);
    await press('Review effort');
    expect(screen.getByText(/details don’t match/)).toBeTruthy();
    expect(screen.queryByLabelText('Save effort')).toBeNull();
  }
  expect(f.writes()).toHaveLength(0);
});

test('a delayed review cannot follow a new sign-in to the same account', async () => {
  const f = fixture();
  const view = await render(f.show());
  let finish!: () => void;
  f.request.mockReturnValueOnce(new Promise(resolve => { finish = () => resolve(read); }));
  await press('Easy');
  await press('Review effort');
  await view.rerender(f.show(journey(), { ...f.ctx, sessionGeneration: 'next' }));
  await act(async () => { finish(); });
  expect(f.request).toHaveBeenCalledTimes(1);
  expect(screen.queryByLabelText('Save effort')).toBeNull();
  expect(screen.queryByLabelText('Review effort')).toBeNull();
});
