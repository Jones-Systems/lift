import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, describe, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, screen } from '@testing-library/react-native';
import { COMMITMENT_KEY, DRAFT_KEY, makeCommitment } from '../../src/features/onboarding/draft';
import { HANDOFF_KEY, type HandoffInput } from '../../src/features/onboarding/v3/handoff';
import { draftAt, NOW } from './onboarding-v3-harness';
import { flush, json, mountShellV3, planWire, present, reset, type ShellOptions } from './shell-v3-harness';

// The shell's v3 onboarding seam (I1b): a signed-out Welcome, a launch that reads the handoff marker, the plan Ready
// hands back, and the device state a confirmed sign-out clears. With the flag off, the shell is what it was.

// Records the props every AuthFlow element receives (the shell's sign-in and v3's Save and sign-in variants).
const mockAuthProps: Record<string, unknown>[] = [];
jest.mock('../../src/features/auth/AuthFlow', () => {
  const actual = jest.requireActual<typeof import('../../src/features/auth/AuthFlow')>('../../src/features/auth/AuthFlow');
  const react = jest.requireActual<typeof import('react')>('react');
  const Spy = (props: Record<string, unknown>) => {
    mockAuthProps.push(props);
    return react.createElement(actual.AuthFlow as React.ComponentType<Record<string, unknown>>, props);
  };
  return { ...actual, AuthFlow: Spy };
});

afterEach(async () => { await cleanup(); reset(); mockAuthProps.length = 0; });

const tap = async (testID: string) => { await fireEvent.press(screen.getByTestId(testID)); await flush(); };
const PLAN = planWire('pa', 'Full body A');
const created: HandoffInput = { stage: 'ready', outcome: 'created', planId: 'pa', planRevision: 1, weekdays: [3, 5, 7] };
const unavailable: HandoffInput = { stage: 'ready', outcome: 'unavailable', weekdays: [3, 5, 7] };

describe('signed out', () => {
  test('with v3 on, the shell shows Welcome and opens no sign-in screen of its own', async () => {
    await mountShellV3({ signedIn: false });
    await screen.findByTestId('a-start');
    expect(screen.getByTestId('a-sign-in')).toBeTruthy();
    expect(present('screen-sign-in')).toBe(false);
    expect(mockAuthProps).toHaveLength(0);
  });

  test('Welcome’s "I already have an account" opens the sign-in variant with the shell’s props, and its Back returns to Welcome', async () => {
    await mountShellV3({ signedIn: false });
    await screen.findByTestId('a-start');
    await tap('a-sign-in');
    await screen.findByTestId('screen-sign-in');
    const props = mockAuthProps[mockAuthProps.length - 1]!;
    expect(props.variant).toBe('returning');
    expect(typeof props.onBack).toBe('function');
    expect(typeof props.onAuthenticated).toBe('function');
    expect(typeof props.onRetryCapabilities).toBe('function');
    await tap('a-back');
    await screen.findByTestId('a-start');
  });

  test('with v3 off, the shell renders its AuthFlow exactly as before: trunk’s props (closure status included), and no variant, back or prefill', async () => {
    await mountShellV3({ signedIn: false, v3: false });
    await screen.findByTestId('screen-sign-in');
    expect(present('a-start')).toBe(false);
    expect(mockAuthProps.length).toBeGreaterThan(0);
    for (const props of mockAuthProps) {
      expect(Object.keys(props).sort()).toEqual(['capabilities', 'identity', 'notice', 'onAuthenticated', 'onOpenClosureStatus', 'onRetryCapabilities', 'resources']);
    }
  });
});

describe('launch', () => {
  test('a completed account with no marker goes straight to Today', async () => {
    await mountShellV3({ plans: [[PLAN]] });
    await screen.findByTestId('screen-today');
    expect(present('a-onboarding')).toBe(false);
  });

  test('a completed account with a plan marker returns to onboarding, and Ready shows the plan the server holds', async () => {
    await mountShellV3({ plans: [[PLAN]], seed: d => d.handoffs.save('acct-1', created) });
    await screen.findByTestId('a-ready');
    expect(screen.getByTestId('a-ready-plan')).toBeTruthy();
    expect(present('screen-today')).toBe(false);
  });

  test('a marker for an unavailable plan returns to Unavailable', async () => {
    await mountShellV3({ plans: [[]], seed: d => d.handoffs.save('acct-1', unavailable) });
    await screen.findByTestId('a-ready-unavailable');
  });

  test('an unfinished account resumes its answers in v3; with v3 off it opens the legacy flow', async () => {
    await mountShellV3({ status: 'draft' });
    await screen.findByTestId('a-onboarding');
    expect(screen.queryByTestId(/^screen-onboarding-/)).toBeNull();
    await cleanup(); reset();
    await mountShellV3({ status: 'draft', v3: false });
    await screen.findByTestId(/^screen-onboarding-/);
    expect(present('a-onboarding')).toBe(false);
  });
});

describe('leaving onboarding', () => {
  test('Go to Today adopts the verified plan into the shell at once, before the plans reload answers', async () => {
    let release!: () => void;
    const reload = new Promise<void>(resolve => { release = resolve; });
    // Reads in order: the shell's load (nothing yet), v3's own read (the plan), then the reload after Ready.
    const h = await mountShellV3({
      plans: [[], [PLAN], async () => { await reload; return [PLAN]; }],
      seed: d => d.handoffs.save('acct-1', created),
    });
    await screen.findByTestId('a-ready');
    expect(h.homes).toHaveLength(0);
    await tap('a-go-today');
    await screen.findByTestId('screen-today');
    // Home's very first render already has the plan: Today never flashes "no plan".
    expect(h.homes[0]!.storedPlans.map(plan => plan.id)).toEqual(['pa']);
    expect(h.calls.filter(call => call === 'GET /v1/plans')).toHaveLength(3);
    // Ready is done with the marker.
    expect(h.device.port.items.has(HANDOFF_KEY)).toBe(false);
    await act(async () => { release(); });
  });

  test('"Make my own plan" leaves Ready for the plans list, with Back to Today', async () => {
    await mountShellV3({ plans: [[]], seed: d => d.handoffs.save('acct-1', unavailable) });
    await screen.findByTestId('a-ready-unavailable');
    await tap('a-make-plan');
    await screen.findByTestId('screen-plans');
    expect(screen.getByTestId('a-back').props.accessibilityLabel).toBe('Back to Today');
  });
});

describe('signing out', () => {
  const seedAll: NonNullable<ShellOptions['seed']> = async d => {
    await d.drafts.save(draftAt('welcome'));
    await d.commitments.save(makeCommitment(3, NOW));
  };

  test('a confirmed sign-out clears the draft, the commitment and the handoff marker from this device', async () => {
    const h = await mountShellV3({
      plans: [[PLAN]],
      // A finished account with a stale draft and commitment, and no marker (so it lands on Today).
      seed: seedAll,
    });
    await screen.findByTestId('screen-today');
    expect(h.device.port.items.has(DRAFT_KEY)).toBe(true);
    expect(h.device.port.items.has(COMMITMENT_KEY)).toBe(true);
    await h.device.handoffs.save('acct-1', created);
    expect(h.device.port.items.has(HANDOFF_KEY)).toBe(true);
    await tap('a-account-entry');
    await tap('a-sign-out');
    await tap('a-signout-confirm');
    await screen.findByTestId('a-start');
    for (const key of [DRAFT_KEY, COMMITMENT_KEY, HANDOFF_KEY]) expect(h.device.port.items.has(key)).toBe(false);
  });

  test('a 401 returns to sign-in without clearing the draft the person can still finish', async () => {
    const h = await mountShellV3({
      plans: [[PLAN]], seed: seedAll,
      route: path => (path === '/v1/plans' ? json({ error: { code: 'unauthenticated', message: 'Signed out.' } }, 401) : undefined),
    });
    await screen.findByTestId('a-onboarding');
    expect(present('screen-today')).toBe(false);
    expect(h.device.port.items.has(DRAFT_KEY)).toBe(true);
    expect(h.device.port.items.has(COMMITMENT_KEY)).toBe(true);
  });
});
