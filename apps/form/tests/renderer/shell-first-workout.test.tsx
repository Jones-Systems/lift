import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, describe, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react-native';
import type { HandoffInput } from '../../src/features/onboarding/v3/handoff';
import { flush, json, mountShellV3, planWire, present, reset } from './shell-v3-harness';

// The shell's side of Ready's Start and Today's Build my plan (D5 §3.8): the started workout handed to Home once, the
// predicate that offers Build my plan, and the recovery launch. The v3 flag is on through `setOnboardingV3ForTests`.

// The jest preset has no native expo-crypto: give every command a real, unique key (as phone-recovery.test.tsx does).
jest.mock('expo-crypto', () => ({
  ...jest.requireActual<typeof import('expo-crypto')>('expo-crypto'),
  randomUUID: () => require('node:crypto').randomUUID(),
}));

// Records every render of the signed-in onboarding entry, and how many times it mounted.
const mockEntry = { props: [] as Record<string, unknown>[], mounts: 0 };
jest.mock('../../src/features/onboarding/v3/OnboardingEntry', () => {
  const actual = jest.requireActual<typeof import('../../src/features/onboarding/v3/OnboardingEntry')>('../../src/features/onboarding/v3/OnboardingEntry');
  const react = jest.requireActual<typeof import('react')>('react');
  const Spy = (props: Record<string, unknown>) => {
    mockEntry.props.push(props);
    react.useEffect(() => { mockEntry.mounts += 1; }, []);
    return react.createElement(actual.SignedInOnboarding as React.ComponentType<Record<string, unknown>>, props);
  };
  return { ...actual, SignedInOnboarding: Spy };
});

afterEach(async () => { await cleanup(); reset(); mockEntry.props = []; mockEntry.mounts = 0; });

const tap = async (testID: string) => { await fireEvent.press(screen.getByTestId(testID)); await flush(); };
const PLAN = planWire('pa', 'Full body A');
const created: HandoffInput = { stage: 'ready', outcome: 'created', planId: 'pa', planRevision: 1, weekdays: [3, 5, 7] };
const stamp = '2026-12-01T00:00:00.000Z';
const sessionWire = {
  id: 'session-1', planId: 'pa', planRevision: 1, revision: 1, status: 'active', planSnapshot: PLAN,
  occurrences: [{ id: 'occ-1', itemId: 'pa-item', exerciseId: 'squat', position: 0, target: PLAN.items[0] }],
  sets: [], startedAt: stamp, completedAt: null,
};
const startRoute = (path: string, init: RequestInit | undefined) =>
  (path === '/v1/workout-sessions' && init?.method === 'POST' ? json(sessionWire, 201) : undefined);
const lastEntry = () => mockEntry.props[mockEntry.props.length - 1] as { mode: string; marker: unknown; backToToday: boolean; firstWorkout: unknown };

describe('Ready starts the first workout', () => {
  test('the started workout reaches Home on its first render, the plan is adopted, and it is handed over once', async () => {
    const h = await mountShellV3({ plans: [[PLAN]], seed: d => d.handoffs.save('acct-1', created), route: startRoute });
    await screen.findByTestId('a-ready');
    // The shell tells Ready what Home can present.
    expect(lastEntry().firstWorkout).toEqual({ renderHome: true, renderSourceTraining: false });
    expect(h.homes).toHaveLength(0);
    await tap('a-start-workout');
    await screen.findByTestId('screen-workout');
    expect(h.calls.filter(call => call === 'POST /v1/workout-sessions')).toHaveLength(1);
    expect(present('a-onboarding')).toBe(false);
    // Home's very first render has the plan and the session: Today never shows, and nothing starts it a second time.
    expect(h.homes[0]!.storedPlans.map(plan => plan.id)).toEqual(['pa']);
    expect(h.homes[0]!.firstWorkout?.session.id).toBe('session-1');
    expect(present('screen-today')).toBe(false);
    // Home acknowledged it, so no later render offers it again.
    await flush();
    expect(h.ctx().firstWorkout).toBeUndefined();
    expect(h.calls.filter(call => call === 'POST /v1/workout-sessions')).toHaveLength(1);
  });

  test('a Home that has not acknowledged still holds the session, and acknowledging it ends the hand-off', async () => {
    const h = await mountShellV3({ plans: [[PLAN]], seed: d => d.handoffs.save('acct-1', created), route: startRoute, renderHome: () => null });
    await screen.findByTestId('a-ready');
    await tap('a-start-workout');
    // The Ready head is captured first (the measure gives up after 250 ms in a host that never answers).
    await waitFor(() => expect(h.homes.length).toBeGreaterThan(0));
    expect(h.ctx().firstWorkout?.session.id).toBe('session-1');
    h.ctx().firstWorkout?.acknowledge();
    await act(async () => { await h.ctx().reload(); });
    expect(h.ctx().firstWorkout).toBeUndefined();
    expect(h.calls.filter(call => call === 'POST /v1/workout-sessions')).toHaveLength(1);
  });
});

describe('Build my plan is offered', () => {
  test('to a finished account whose plans loaded as none, with Today showing the first-plan card', async () => {
    const h = await mountShellV3({ plans: [[]] });
    await screen.findByTestId('a-today-first-plan');
    expect(h.ctx().firstPlanRecovery).toBeDefined();
    expect(typeof h.ctx().firstPlanRecovery?.start).toBe('function');
  });

  test('not before the plans loaded, and then only once they did', async () => {
    let release!: () => void;
    const held = new Promise<void>(resolve => { release = resolve; });
    const h = await mountShellV3({ plans: [async () => { await held; return []; }] });
    await screen.findByTestId('screen-today');
    expect(h.homes.length).toBeGreaterThan(0);
    expect(h.homes.every(ctx => ctx.firstPlanRecovery === undefined)).toBe(true);
    expect(present('a-today-first-plan')).toBe(false);
    await act(async () => { release(); });
    await screen.findByTestId('a-today-first-plan');
    expect(h.ctx().firstPlanRecovery).toBeDefined();
  });

  test('not when the plans read failed', async () => {
    const h = await mountShellV3({
      plans: [[]], route: path => (path === '/v1/plans' ? json({ error: { code: 'server_unavailable', message: 'Down.' } }, 503) : undefined),
    });
    await screen.findByTestId('screen-today');
    await flush();
    expect(h.homes.every(ctx => ctx.firstPlanRecovery === undefined)).toBe(true);
    expect(present('a-today-first-plan')).toBe(false);
  });

  test('not when the account has any plan at all, archived ones included', async () => {
    const h = await mountShellV3({ plans: [[planWire('pz', 'Old plan', { archived: true })]] });
    await screen.findByTestId('screen-today');
    await flush();
    expect(h.homes.every(ctx => ctx.firstPlanRecovery === undefined)).toBe(true);
    expect(present('a-today-first-plan')).toBe(false);
  });

  test('not with the v3 flag off, and never to an account that has not finished onboarding', async () => {
    const off = await mountShellV3({ plans: [[]], v3: false });
    await screen.findByTestId('screen-today');
    await flush();
    expect(off.homes.every(ctx => ctx.firstPlanRecovery === undefined)).toBe(true);
    expect(present('a-today-first-plan')).toBe(false);
    await cleanup(); reset();

    const draft = await mountShellV3({ plans: [[]], status: 'draft' });
    await screen.findByTestId('a-onboarding');
    await flush();
    expect(draft.homes).toHaveLength(0);
  });
});

describe('Build my plan', () => {
  test('with no marker the flow opens at the plan stage, from Today, with a way back', async () => {
    const h = await mountShellV3({ plans: [[]] });
    await screen.findByTestId('a-today-first-plan');
    await tap('a-build-first-plan');
    await screen.findByTestId('a-onboarding');
    expect(lastEntry()).toMatchObject({ mode: 'first-plan-recovery', backToToday: true });
    expect(lastEntry().marker).toBeNull();
    expect(present('screen-today')).toBe(false);
    expect(h.homes.length).toBeGreaterThan(0);
  });

  test('with a stored plan marker it replays that marker, so a lost response never builds a second plan', async () => {
    const h = await mountShellV3({ plans: [[]] });
    await screen.findByTestId('a-today-first-plan');
    const marker: HandoffInput = { stage: 'plan', weekdays: [3, 5, 7], planCommand: { key: 'key-lost', profileRevision: 4, preferencesRevision: 7 } };
    await h.device.handoffs.save('acct-1', marker);
    await tap('a-build-first-plan');
    await screen.findByTestId('a-onboarding');
    expect(lastEntry()).toMatchObject({ mode: 'resume-handoff', backToToday: true });
    expect(lastEntry().marker).toMatchObject({ stage: 'plan', planCommand: { key: 'key-lost' } });
  });

  test('a double start launches once', async () => {
    const h = await mountShellV3({ plans: [[]] });
    await screen.findByTestId('a-today-first-plan');
    await act(async () => { h.ctx().firstPlanRecovery?.start(); h.ctx().firstPlanRecovery?.start(); });
    await screen.findByTestId('a-onboarding');
    await flush();
    expect(mockEntry.mounts).toBe(1);
  });

  test('Back to Today returns to Today with the card, and the flag-off shell keeps exactly the keys it always had', async () => {
    const h = await mountShellV3({ plans: [[]] });
    await screen.findByTestId('a-today-first-plan');
    await tap('a-build-first-plan');
    await screen.findByTestId('a-onboarding');
    // The synthetic server has no first-plan route, so the plan row stops: nothing is running and Back is offered.
    await screen.findByTestId('a-back');
    expect(screen.getByTestId('a-back').props.accessibilityLabel).toBe('Back to Today');
    await tap('a-back');
    await screen.findByTestId('a-today-first-plan');
    expect(present('a-onboarding')).toBe(false);
    await cleanup(); reset();

    const off = await mountShellV3({ plans: [[PLAN]], v3: false });
    await screen.findByTestId('screen-today');
    expect(Object.keys(off.ctx()).sort()).toEqual([
      'account', 'activePlan', 'appMode', 'entitlements', 'exercises', 'isCurrentSession', 'openAccount', 'openBody', 'openCues',
      'openCuesIndex', 'openEdit', 'openPlan', 'openPlans', 'openSettings', 'plans', 'presentation', 'registerSourceTraining', 'reload',
      'renderSourceTraining', 'resources', 'savedFirstPlanDestination', 'schedule', 'sessionGeneration', 'storedPlans',
    ]);
  });
});
