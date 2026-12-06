// Ready's "Start my first workout" (D5 §3) and the recovery Building from Today (D5 §4.4), through the real flow over
// the synthetic account server. The port is a jest.fn, so every claim is about what Ready does for what the port said:
// one start per tap, the marker gone before the command, the same key after an unknown result, a new key after a
// definite failure, and a hand-off only once the workout exists. The Reanimated mock jumps to final values, so these
// prove structure and state, not feel.
import React from 'react';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react-native';
import type { StoredPlan, StoredWorkoutSession } from '../../src/api/domain';
import { ApiError } from '../../src/api/transport';
import { createFlowRecorder } from '../../src/features/onboarding/draft';
import { createFirstWorkoutPort, type FirstWorkoutPort } from '../../src/features/onboarding/v3/firstWorkout';
import { FoundationProvider } from '../../src/features/shared/foundation';
import * as motion from '../../src/features/shared/motion';
import { TC } from '../../src/features/training/copy';
import {
  byId, draftAt, fakeServer, INSTANT, maybeId, mountFlow, stores, type MountOptions, type Server,
} from './onboarding-v3-harness';

let haptic: jest.SpiedFunction<typeof motion.haptic>;
let announce: jest.SpiedFunction<typeof AccessibilityInfo.announceForAccessibility>;
const count = (intent: string) => haptic.mock.calls.filter(call => call[0] === intent).length;
const press = (id: string) => fireEvent.press(byId(id));
const label = (id: string) => byId(id).props.accessibilityLabel as string;
const state = (id: string) => byId(id).props.accessibilityState as { busy?: boolean; disabled?: boolean };

// The continuity capture measures the Ready head. Record which views were asked, and answer with a usable rect.
const viewProto = View.prototype as unknown as { measureInWindow: unknown };
const originalMeasure = viewProto.measureInWindow;
let measured: string[] = [];
beforeEach(() => {
  haptic = jest.spyOn(motion, 'haptic').mockImplementation(() => undefined);
  announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined);
  measured = [];
  viewProto.measureInWindow = function measureInWindow(this: { props: { testID?: string } }, callback: (...rect: number[]) => void) {
    measured.push(this.props.testID ?? '');
    callback(16, 120, 358, 56);
  };
});
afterEach(async () => { viewProto.measureInWindow = originalMeasure; await cleanup(); jest.restoreAllMocks(); });

const sessionFor = (plan: StoredPlan): StoredWorkoutSession => ({
  id: 'session-1', planId: plan.id, planRevision: plan.revision, revision: 1, status: 'active', planSnapshot: plan,
  occurrences: [], sets: [], startedAt: INSTANT, completedAt: null,
}) as unknown as StoredWorkoutSession;

function deferred<T>() {
  let resolve!: (value: T) => void, reject!: (error: unknown) => void;
  const promise = new Promise<T>((ok, no) => { resolve = ok; reject = no; });
  return { promise, resolve, reject };
}

/** A port whose `start` is a jest.fn: it resolves a session by default; give it `mockImplementation*` to change that. */
function fakePort(canStart = true) {
  const start = jest.fn<FirstWorkoutPort['start']>(async plan => sessionFor(plan));
  const port: FirstWorkoutPort = { canStart: jest.fn(() => canStart), start };
  return { port, start };
}

const withFoundation: NonNullable<MountOptions['wrap']> = tree => <FoundationProvider>{tree}</FoundationProvider>;

/** A signed-in flow whose device draft is at Building: the commit runs on mount and ends on Ready. */
async function toReady(server: Server, options: MountOptions = {}) {
  const device = stores();
  await device.drafts.save(draftAt('building'));
  const mounted = await mountFlow({
    mode: 'signed-in-resume', account: server.account(), resources: server.resources,
    storedFirstPlanCommand: server.storedFirstPlanCommand, schedule: server.schedule, wrap: withFoundation,
    drafts: device.drafts, commitments: device.commitments, handoffs: device.handoffs, ...options,
  });
  await screen.findByTestId('a-ready');
  return { ...mounted, device };
}
const marker = (device: ReturnType<typeof stores>) => device.handoffs.load('acct-1');

describe('what Ready offers', () => {
  test('a port that can start offers "Start my first workout" over "Go to Today"', async () => {
    const { port } = fakePort();
    await toReady(fakeServer({ name: 'Rowan' }), { firstWorkout: port });
    expect(label('a-start-workout')).toBe('Start my first workout');
    expect(screen.getByText('Start my first workout')).toBeTruthy();
    expect(screen.getByText('Go to Today')).toBeTruthy();
    expect(state('a-go-today').disabled).toBe(false);
    expect(maybeId('a-start-status')).toBeNull();
  });

  test('a port that cannot start, no port, and a source plan without a source renderer all offer Go to Today alone', async () => {
    const cannot = fakePort(false);
    await toReady(fakeServer({ name: 'Rowan' }), { firstWorkout: cannot.port });
    expect(maybeId('a-start-workout')).toBeNull();
    expect(screen.getByText('Go to Today')).toBeTruthy();
    await cleanup();

    await toReady(fakeServer({ name: 'Rowan' }));
    expect(maybeId('a-start-workout')).toBeNull();
    expect(maybeId('a-go-today')).not.toBeNull();
    await cleanup();

    const server = fakeServer({ name: 'Rowan', firstPlan: 'source' });
    const noSourceRenderer = createFirstWorkoutPort(server.resources, { renderHome: true, renderSourceTraining: false });
    await toReady(server, { firstWorkout: noSourceRenderer });
    expect(maybeId('a-start-workout')).toBeNull();
    expect(maybeId('a-go-today')).not.toBeNull();
    await cleanup();

    const withRenderer = createFirstWorkoutPort(fakeServer({ name: 'Rowan', firstPlan: 'source' }).resources, { renderHome: true, renderSourceTraining: true });
    expect(withRenderer?.canStart({ schema: 'form.source-prescription-plan/v1', archived: false } as unknown as StoredPlan)).toBe(true);
  });
});

describe('starting', () => {
  test('the marker is gone before the command goes out; the pill reads "Starting your workout…", busy; Go to Today is disabled; a second tap sends nothing', async () => {
    const { port, start } = fakePort();
    const gate = deferred<StoredWorkoutSession>();
    start.mockImplementation(() => gate.promise);
    const { device, onDone } = await toReady(fakeServer({ name: 'Rowan' }), { firstWorkout: port });
    expect(await marker(device)).toMatchObject({ stage: 'ready', outcome: 'created' });
    await press('a-start-workout');
    await waitFor(() => expect(start).toHaveBeenCalledTimes(1));
    // The command is in flight and the marker is already gone.
    expect(await marker(device)).toBeNull();
    expect(label('a-start-workout')).toBe('Starting your workout…');
    expect(state('a-start-workout').busy).toBe(true);
    expect(state('a-go-today').disabled).toBe(true);
    await press('a-start-workout');
    await press('a-go-today');
    expect(start).toHaveBeenCalledTimes(1);
    expect(onDone).not.toHaveBeenCalled();
    gate.resolve(sessionFor({ id: 'plan-first', revision: 0 } as StoredPlan));
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
  });

  test('success captures the Ready head, then reports the started workout once and finishes the flow', async () => {
    const { port, start } = fakePort();
    const metrics = createFlowRecorder();
    const finished = jest.spyOn(metrics, 'flowFinished');
    const seen: string[][] = [];
    const { onDone } = await toReady(fakeServer({ name: 'Rowan' }), { firstWorkout: port, metrics });
    onDone.mockImplementation(() => { seen.push([...measured]); });
    await press('a-start-workout');
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    const result = onDone.mock.calls[0][0] as { plan: StoredPlan; next: string; session: StoredWorkoutSession };
    expect(result.next).toBe('start-workout');
    expect(result.plan.id).toBe('plan-first');
    expect(result.session).toBe(await start.mock.results[0].value);
    expect(start.mock.calls[0][0]).toBe(result.plan);
    // The head row was measured for the continuity id before the hand-off, and the flow was reported finished once.
    expect(seen[0]).toContain('a-ready-continuity');
    expect(finished).toHaveBeenCalledTimes(1);
    expect(count('success')).toBe(1);
  });

  test('an unknown result says so once, then Try again repeats the same key and a success hands off', async () => {
    const { port, start } = fakePort();
    start.mockRejectedValueOnce(new ApiError(0, 'network_unavailable', 'Offline.', true));
    const { onDone } = await toReady(fakeServer({ name: 'Rowan' }), { firstWorkout: port });
    await press('a-start-workout');
    expect(await screen.findByTestId('a-start-status')).toBeTruthy();
    expect(screen.getByText(TC.writeUnknown)).toBeTruthy();
    expect(count('warning')).toBe(1);
    expect(announce).toHaveBeenCalledWith(TC.writeUnknown);
    expect(label('a-start-workout')).toBe('Try again');
    expect(state('a-start-workout').busy).toBe(false);
    expect(onDone).not.toHaveBeenCalled();
    await press('a-start-workout');
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    expect(start).toHaveBeenCalledTimes(2);
    expect(start.mock.calls[1][1]).toBe(start.mock.calls[0][1]);
    expect(count('warning')).toBe(1);
  });

  test('a definite failure says Form can’t be reached, plays one error haptic, and Try again sends a new key', async () => {
    const { port, start } = fakePort();
    start.mockRejectedValueOnce(new ApiError(503, 'server_unavailable', 'Down.'));
    const { onDone } = await toReady(fakeServer({ name: 'Rowan' }), { firstWorkout: port });
    await press('a-start-workout');
    expect(await screen.findByTestId('a-start-status')).toBeTruthy();
    expect(screen.getByText('Can’t reach Form. Check your connection and try again.')).toBeTruthy();
    expect(count('error')).toBe(1);
    expect(announce).toHaveBeenCalledWith(TC.getUnavailable);
    expect(label('a-start-workout')).toBe('Try again');
    await press('a-start-workout');
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    expect(start.mock.calls[1][1]).not.toBe(start.mock.calls[0][1]);
    // The status left with the retry: nothing stale sits under the card now.
    expect(count('error')).toBe(1);
  });

  test('a plan that was archived is a conflict: its own words, and only Go to Today is left', async () => {
    const { port, start } = fakePort();
    start.mockRejectedValueOnce(new ApiError(409, 'plan_archived', 'Archived.'));
    const { onDone } = await toReady(fakeServer({ name: 'Rowan' }), { firstWorkout: port });
    await press('a-start-workout');
    expect(await screen.findByTestId('a-start-status')).toBeTruthy();
    expect(screen.getByText('This plan was archived. Choose another plan.')).toBeTruthy();
    expect(maybeId('a-start-workout')).toBeNull();
    expect(screen.getByText('Go to Today')).toBeTruthy();
    expect(onDone).not.toHaveBeenCalled();
    await press('a-go-today');
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    expect((onDone.mock.calls[0][0] as { next: string }).next).toBe('today');
    expect(start).toHaveBeenCalledTimes(1);
  });

  test('a 401 returns to sign-in: no status, no hand-off', async () => {
    const { port, start } = fakePort();
    start.mockRejectedValueOnce(new ApiError(401, 'unauthenticated', 'Signed out.'));
    const { onDone, onUnauthenticated } = await toReady(fakeServer({ name: 'Rowan' }), { firstWorkout: port });
    await press('a-start-workout');
    await waitFor(() => expect(onUnauthenticated).toHaveBeenCalledTimes(1));
    expect(maybeId('a-start-status')).toBeNull();
    expect(onDone).not.toHaveBeenCalled();
  });

  test('a flow that unmounts while the start is in flight reports nothing and writes no state', async () => {
    const { port, start } = fakePort();
    const gate = deferred<StoredWorkoutSession>();
    start.mockImplementation(() => gate.promise);
    const errors = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const { onDone, view } = await toReady(fakeServer({ name: 'Rowan' }), { firstWorkout: port });
    await press('a-start-workout');
    await waitFor(() => expect(start).toHaveBeenCalledTimes(1));
    view.unmount();
    gate.resolve(sessionFor({ id: 'plan-first', revision: 0 } as StoredPlan));
    await new Promise(resolve => setTimeout(resolve, 20));
    expect(onDone).not.toHaveBeenCalled();
    expect(errors).not.toHaveBeenCalled();
  });

  test('a session that changed before the result reports nothing: the shell has moved on', async () => {
    const { port, start } = fakePort();
    const gate = deferred<StoredWorkoutSession>();
    start.mockImplementation(() => gate.promise);
    let current = true;
    const { onDone } = await toReady(fakeServer({ name: 'Rowan' }), { firstWorkout: port, isCurrentSession: () => current });
    await press('a-start-workout');
    await waitFor(() => expect(start).toHaveBeenCalledTimes(1));
    current = false;
    gate.resolve(sessionFor({ id: 'plan-first', revision: 0 } as StoredPlan));
    await new Promise(resolve => setTimeout(resolve, 20));
    expect(onDone).not.toHaveBeenCalled();
  });
});

describe('Reduce Motion', () => {
  test('the card does not fold in, and a failed start still shows its status', async () => {
    const { port, start } = fakePort();
    start.mockRejectedValueOnce(new ApiError(0, 'network_unavailable', 'Offline.', true));
    await toReady(fakeServer({ name: 'Rowan' }), { firstWorkout: port, reduceMotion: true });
    const card = StyleSheet.flatten(byId('a-ready-plan').parent!.props.style) as { transform?: Record<string, unknown>[] };
    expect(JSON.stringify(card.transform ?? [])).not.toContain('rotateX');
    await press('a-start-workout');
    expect(await screen.findByTestId('a-start-status')).toBeTruthy();
    expect(screen.getByText(TC.writeUnknown)).toBeTruthy();
  });
});

describe('Build my plan from Today (first-plan-recovery)', () => {
  /** A finished account with no plan, opened from Today. `faults.first` makes the plan row stop so Back is offered. */
  async function recovery(server: Server, options: MountOptions = {}) {
    const device = stores();
    const mounted = await mountFlow({
      mode: 'first-plan-recovery', account: server.account(), resources: server.resources,
      storedFirstPlanCommand: server.storedFirstPlanCommand, schedule: server.schedule, wrap: withFoundation,
      drafts: device.drafts, commitments: device.commitments, handoffs: device.handoffs, ...options,
    });
    return { ...mounted, device };
  }

  test('the answers and account rows read as already done, and Back to Today appears only while nothing is running', async () => {
    const server = fakeServer({ completed: true, name: 'Rowan' });
    const release = server.hold('first');
    const { onDone } = await recovery(server, { backToToday: true });
    await screen.findByTestId('a-build-row-plan');
    expect(screen.getByText('Kept the answers already on your account.')).toBeTruthy();
    expect(screen.getByText('Account already set up.')).toBeTruthy();
    // The plan row is running (its command is held): no way out yet.
    await waitFor(() => expect(server.names()).toContain('POST /v1/plans/first'));
    expect(maybeId('a-back')).toBeNull();
    expect(onDone).not.toHaveBeenCalled();
    release();
    expect(await screen.findByTestId('a-ready')).toBeTruthy();
    expect(maybeId('a-back')).toBeNull();
  });

  test('Back to Today leaves from a stopped row, without clearing the marker the plan command wrote', async () => {
    const server = fakeServer({ completed: true, name: 'Rowan' });
    server.faults.first = [{ error: new ApiError(0, 'network_error', 'Synthetic lost response.', true), applied: true }];
    const { onDone, device } = await recovery(server, { backToToday: true });
    await screen.findByTestId('a-build-check');
    expect(label('a-back')).toBe('Back to Today');
    expect(screen.getByText('Today')).toBeTruthy();
    await press('a-back');
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(onDone).toHaveBeenCalledWith({ plan: null, next: 'today' });
    expect(await marker(device)).toMatchObject({ stage: 'plan' });
  });

  test('without backToToday (a launch-time recovery) Building has no Back at all', async () => {
    const server = fakeServer({ completed: true, name: 'Rowan' });
    server.faults.first = [{ error: new ApiError(0, 'network_error', 'Synthetic lost response.', true), applied: true }];
    await recovery(server);
    await screen.findByTestId('a-build-check');
    expect(maybeId('a-back')).toBeNull();
  });

  test('a late result after Back to Today is dropped: no Ready, no second hand-off', async () => {
    const server = fakeServer({ completed: true, name: 'Rowan' });
    server.faults.first = [{ error: new ApiError(0, 'network_error', 'Synthetic lost response.', true), applied: true }];
    const { onDone } = await recovery(server, { backToToday: true });
    await screen.findByTestId('a-build-check');
    await press('a-back');
    await new Promise(resolve => setTimeout(resolve, 20));
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(maybeId('a-ready')).toBeNull();
  });
});
