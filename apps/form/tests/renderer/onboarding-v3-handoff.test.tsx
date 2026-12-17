// Building, the exit states and relaunch recovery, signed in. The server is synthetic (see the harness) and
// every claim here is about what the screen says for what the server did: Ready only for a plan that was
// read back, Unavailable and Existing otherwise, and a marker that survives a kill until the person leaves.
import React from 'react';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo } from 'react-native';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { Account } from '../../src/api/domain';
import { ApiError } from '../../src/api/transport';
import { OnboardingFlow } from '../../src/features/onboarding/OnboardingFlow';
import type { HandoffInput } from '../../src/features/onboarding/v3/handoff';
import * as illustration from '../../src/features/shared/illustration';
import * as motion from '../../src/features/shared/motion';
import { byId, draftAt, fakeServer, FIRST_PLAN, INSTANT, maybeId, mountFlow, stores, type MountOptions, type Server } from './onboarding-v3-harness';

let haptic: jest.SpiedFunction<typeof motion.haptic>;
const intents = () => haptic.mock.calls.map(call => call[0]);
const count = (intent: string) => intents().filter(value => value === intent).length;
const press = (id: string) => fireEvent.press(byId(id));
const children = (id: string) => {
  const value = byId(id).props.children;
  return Array.isArray(value) ? value.join('') : String(value ?? '');
};

beforeEach(() => {
  haptic = jest.spyOn(motion, 'haptic').mockImplementation(() => undefined);
  jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined);
});
afterEach(async () => { await cleanup(); jest.restoreAllMocks(); });

/** A signed-in flow whose device draft is already at Building: the commit starts on mount. */
async function building(server: Server, options: MountOptions = {}) {
  const device = stores();
  await device.drafts.save(draftAt('building'));
  const mounted = await mountFlow({
    mode: 'signed-in-resume', account: server.account(), resources: server.resources,
    storedFirstPlanCommand: server.storedFirstPlanCommand, schedule: server.schedule,
    drafts: device.drafts, commitments: device.commitments, handoffs: device.handoffs, ...options,
  });
  return { ...mounted, device };
}

const marker = (device: ReturnType<typeof stores>) => device.handoffs.load('acct-1');
const sun = () => screen.queryByTestId('a-sun', { includeHiddenElements: true });
const save = (device: ReturnType<typeof stores>, input: HandoffInput) => device.handoffs.save('acct-1', input);

describe('a verified plan: Ready', () => {
  test('the commit runs in order, the marker follows it, and Ready shows only what was read back', async () => {
    const server = fakeServer({ name: 'Rowan' });
    const { device, onAccount, onDone } = await building(server);
    expect(await screen.findByTestId('a-ready')).toBeTruthy();
    expect(server.names()).toEqual([
      'GET /v1/me', 'PATCH /v1/me/onboarding', 'POST /v1/me/onboarding/complete', 'GET /v1/me', 'POST /v1/plans/first', 'GET /v1/schedule',
      'PUT /v1/schedule/template',
    ]);
    expect(String(byId('a-ready-title').props.children)).toBe('Rowan, your first plan is ready.');
    expect(screen.getByText('Synthetic first plan')).toBeTruthy();
    expect(children('a-ready-duration')).toBe('35 min');
    expect(screen.getByText('Goblet squat')).toBeTruthy();
    expect(screen.getByText('Dumbbell row')).toBeTruthy();
    expect(children('a-ready-days')).toBe('Wed · Fri · Sun');
    expect(children('a-ready-injury')).toBe('Your knee is noted.');
    // One success for the plan, Go to Today is the only way out, and no start-workout is offered yet.
    expect(count('success')).toBe(1);
    expect(maybeId('a-start-workout')).toBeNull();
    expect(onAccount).toHaveBeenCalledTimes(1);
    expect(await device.drafts.load()).toBeNull();
    expect(await marker(device)).toMatchObject({ stage: 'ready', outcome: 'created', planId: 'plan-first', weekdays: [3, 5, 7] });
    await press('a-go-today');
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    expect(onDone.mock.calls[0][0]).toMatchObject({ next: 'today', plan: { id: 'plan-first' } });
    expect(await marker(device)).toBeNull();
  });

  test('a source plan shows its estimated range and names the movements it can; the rest become "and n more"', async () => {
    const server = fakeServer({ name: 'Rowan', firstPlan: 'source' });
    await building(server);
    await screen.findByTestId('a-ready');
    expect(children('a-ready-duration')).toBe('30–40 min');
    expect(screen.getByText('Goblet squat')).toBeTruthy();
    expect(screen.getByText('and 1 more')).toBeTruthy();
  });

  test('the first-plan key of the marker is the key that was sent', async () => {
    const server = fakeServer({ name: 'Rowan' });
    await building(server);
    await screen.findByTestId('a-ready');
    const sent = server.calls.find(call => call[0] === 'POST /v1/plans/first');
    expect(sent?.[2]).toBe('key-2');
  });
});

describe('Building', () => {
  test('a stage skipped because the account was already set up says so, in the row', async () => {
    const server = fakeServer({ completed: true, name: 'Rowan' });
    const release = server.hold('first');
    await building(server);
    await screen.findByTestId('a-build-row-plan');
    expect(screen.getByText('Kept the answers already on your account.')).toBeTruthy();
    expect(screen.getByText('Account already set up.')).toBeTruthy();
    expect(maybeId('a-back')).toBeNull();
    await act(async () => { release(); });
    expect(await screen.findByTestId('a-ready')).toBeTruthy();
  });

  test('a definite failure shows Try again and Edit answers, with one error haptic; retrying carries on', async () => {
    const server = fakeServer({ name: 'Rowan' });
    server.faults.complete = [{ error: new ApiError(422, 'onboarding_incomplete', 'Synthetic incomplete.') }];
    await building(server);
    await screen.findByTestId('a-build-retry');
    expect(count('error')).toBe(1);
    expect(maybeId('a-build-edit')).not.toBeNull();
    await press('a-build-retry');
    expect(await screen.findByTestId('a-ready')).toBeTruthy();
    expect(count('error')).toBe(1);
  });

  test('an unknown result shows Check again with one warning, and resends the same key', async () => {
    const server = fakeServer({ name: 'Rowan' });
    server.faults.first = [{ error: new ApiError(0, 'network_error', 'Synthetic lost response.', true), applied: true }];
    await building(server);
    await screen.findByTestId('a-build-check');
    expect(count('warning')).toBe(1);
    expect(screen.getByText('We couldn’t confirm this step.')).toBeTruthy();
    await press('a-build-check');
    expect(await screen.findByTestId('a-ready')).toBeTruthy();
    const sends = server.calls.filter(call => call[0] === 'POST /v1/plans/first');
    expect(sends).toHaveLength(2);
    expect(sends[1][2]).toBe(sends[0][2]);
    expect(count('warning')).toBe(1);
  });

  test('Edit answers abandons the run and returns to Week with Back rebuilt', async () => {
    const server = fakeServer({ name: 'Rowan' });
    server.faults.onboarding = [{ error: new ApiError(422, 'invalid_request', 'Synthetic invalid.') }];
    const { device } = await building(server);
    await press(await screen.findByTestId('a-build-edit').then(() => 'a-build-edit'));
    expect(await screen.findByTestId('a-week-card')).toBeTruthy();
    // The seeded draft has a knee, so the branch behind Week is the check.
    await press('a-back');
    expect(await screen.findByTestId('a-check-no')).toBeTruthy();
    await press('a-back');
    expect(await screen.findByTestId('a-area-knee')).toBeTruthy();
    // The device draft is written again once the commit has been abandoned.
    await waitFor(async () => expect((await device.drafts.load())?.screen).toBe('work-around'));
    expect(server.names().filter(name => name.startsWith('POST'))).toEqual([]);
  });

  test('a 401 returns to sign-in and leaves the device draft where it was', async () => {
    const server = fakeServer({ name: 'Rowan' });
    server.faults.account = [{ error: new ApiError(401, 'unauthenticated', 'Synthetic signed out.') }];
    const { device, onUnauthenticated } = await building(server);
    await waitFor(() => expect(onUnauthenticated).toHaveBeenCalledTimes(1));
    expect((await device.drafts.load())?.screen).toBe('building');
    expect(maybeId('a-ready')).toBeNull();
  });

  test('a session that changed mid-commit stops quietly: no screen, no callback', async () => {
    const server = fakeServer({ name: 'Rowan' });
    const release = server.hold('first');
    let current = true;
    const { onUnauthenticated, onDone } = await building(server, { isCurrentSession: () => current });
    await screen.findByTestId('a-build-row-plan');
    current = false;
    await act(async () => {
      release();
      await new Promise(resolve => setTimeout(resolve, 50));
    });
    expect(maybeId('a-ready')).toBeNull();
    expect(maybeId('a-ready-unavailable')).toBeNull();
    expect(onUnauthenticated).not.toHaveBeenCalled();
    expect(onDone).not.toHaveBeenCalled();
  });
});

describe('Unavailable', () => {
  test('says only that the answers are saved, claims nothing about the plan and fires no success haptic', async () => {
    const server = fakeServer({ name: 'Rowan', firstPlan: 'unavailable' });
    const { device } = await building(server);
    await screen.findByTestId('a-ready-unavailable');
    expect(String(byId('a-ready-title').props.children)).toBe('Your answers are saved, Rowan.');
    expect(screen.getByText('We couldn’t build your first plan just now.')).toBeTruthy();
    expect(screen.queryByText(/set up/i)).toBeNull();
    expect(screen.queryByText(/ready/i)).toBeNull();
    expect(count('success')).toBe(0);
    expect(sun()).toBeNull();
    expect(await marker(device)).toMatchObject({ stage: 'ready', outcome: 'unavailable' });
  });

  test('Try again re-runs only the plan with a fresh key and ends on Ready', async () => {
    const server = fakeServer({ name: 'Rowan', firstPlan: 'unavailable' });
    await building(server);
    await screen.findByTestId('a-ready-unavailable');
    server.state.firstPlan = 'plan';
    server.calls.length = 0;
    await press('a-plan-retry');
    expect(await screen.findByTestId('a-ready')).toBeTruthy();
    expect(server.names()).toEqual(['GET /v1/me', 'POST /v1/plans/first', 'GET /v1/schedule', 'PUT /v1/schedule/template']);
    expect(server.calls[1][2]).toBe('key-3');
    expect(count('success')).toBe(1);
  });

  test('Make my own plan and Go to Today leave with no plan', async () => {
    const server = fakeServer({ name: 'Rowan', firstPlan: 'unavailable' });
    const { onDone, device } = await building(server);
    await screen.findByTestId('a-ready-unavailable');
    await press('a-go-today');
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    expect(onDone.mock.calls[0][0]).toEqual({ plan: null, next: 'today' });
    expect(await marker(device)).toBeNull();
  });

  test('with no way to make a plan at all, Try again is not offered', async () => {
    const server = fakeServer({ name: 'Rowan' });
    const { onDone } = await building(server, { storedFirstPlanCommand: undefined, firstPlan: undefined });
    await screen.findByTestId('a-ready-unavailable');
    expect(maybeId('a-plan-retry')).toBeNull();
    await press('a-make-plan');
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    expect(onDone.mock.calls[0][0]).toEqual({ plan: null, next: 'create-plan' });
  });
});

describe('an account that already has a plan', () => {
  test('is left alone: the Existing state names the account, clears the draft and fires no haptic', async () => {
    const server = fakeServer({ completed: true, name: 'Rowan', plans: [FIRST_PLAN] });
    const { device, onDone } = await building(server);
    await screen.findByTestId('a-ready-existing');
    expect(String(byId('a-ready-title').props.children)).toBe('You already have a plan, Rowan.');
    expect(screen.getByText('Your account is unchanged. The answers from this iPhone weren’t used.')).toBeTruthy();
    expect(server.names()).toEqual(['GET /v1/me', 'GET /v1/plans']);
    expect(intents()).toEqual([]);
    expect(await device.drafts.load()).toBeNull();
    await press('a-go-today');
    await waitFor(() => expect(onDone).toHaveBeenCalledWith({ plan: null, next: 'today' }));
  });
});

describe('relaunch with a handoff marker', () => {
  const resumed = async (server: Server, device: ReturnType<typeof stores>, options: MountOptions = {}) => {
    const found = await device.handoffs.load('acct-1');
    return mountFlow({
      mode: 'resume-handoff', marker: found, account: server.account(), resources: server.resources,
      storedFirstPlanCommand: server.storedFirstPlanCommand, schedule: server.schedule,
      drafts: device.drafts, commitments: device.commitments, handoffs: device.handoffs, ...options,
    });
  };

  test('a plan command that was in flight is replayed with its own key and confirmation', async () => {
    const server = fakeServer({ completed: true, name: 'Rowan' });
    const device = stores();
    await save(device, { stage: 'plan', weekdays: [3, 5, 7], planCommand: { key: 'key-from-marker', profileRevision: 1, preferencesRevision: 1 } });
    await resumed(server, device);
    expect(await screen.findByTestId('a-ready')).toBeTruthy();
    const sent = server.calls.find(call => call[0] === 'POST /v1/plans/first');
    expect(sent?.[1]).toEqual({ profileRevision: 1, preferencesRevision: 1 });
    expect(sent?.[2]).toBe('key-from-marker');
    expect(await marker(device)).toMatchObject({ stage: 'ready', outcome: 'created', planId: 'plan-first' });
  });

  test('a plan the server already made is adopted, not made again', async () => {
    const server = fakeServer({ completed: true, name: 'Rowan', plans: [FIRST_PLAN] });
    const device = stores();
    await save(device, { stage: 'ready', outcome: 'created', planId: 'plan-first', planRevision: 0, weekdays: [3, 5, 7] });
    await resumed(server, device);
    expect(await screen.findByTestId('a-ready')).toBeTruthy();
    expect(server.names()).toEqual(['GET /v1/plans']);
    expect(count('success')).toBe(1);
    await press('a-go-today');
    await waitFor(async () => expect(await marker(device)).toBeNull());
  });

  test('a marker at the schedule stage finishes the schedule, then shows Ready', async () => {
    const server = fakeServer({ completed: true, name: 'Rowan', plans: [FIRST_PLAN] });
    const device = stores();
    await save(device, { stage: 'schedule', planId: 'plan-first', planRevision: 0, weekdays: [3, 5, 7] });
    await resumed(server, device);
    expect(await screen.findByTestId('a-ready')).toBeTruthy();
    expect(server.names()).toEqual(['GET /v1/plans', 'GET /v1/schedule', 'PUT /v1/schedule/template']);
    expect(children('a-ready-days')).toBe('Wed · Fri · Sun');
  });

  test('an unavailable marker shows Unavailable again, whatever the plans say', async () => {
    const server = fakeServer({ completed: true, name: 'Rowan' });
    const device = stores();
    await save(device, { stage: 'ready', outcome: 'unavailable', weekdays: [3, 5, 7] });
    await resumed(server, device);
    expect(await screen.findByTestId('a-ready-unavailable')).toBeTruthy();
    expect(count('success')).toBe(0);
    expect(maybeId('a-plan-retry')).not.toBeNull();
  });

  test('a marked plan that is gone or archived has nothing to claim: it leaves for Today and clears the marker', async () => {
    const server = fakeServer({ completed: true, name: 'Rowan', plans: [{ ...FIRST_PLAN, archived: true }] });
    const device = stores();
    await save(device, { stage: 'ready', outcome: 'created', planId: 'plan-first', planRevision: 0 });
    const { onDone } = await resumed(server, device);
    await waitFor(() => expect(onDone).toHaveBeenCalledWith({ plan: null, next: 'today' }));
    expect(await marker(device)).toBeNull();
    expect(maybeId('a-ready')).toBeNull();
  });

  test('a marker for another account is ignored and removed', async () => {
    const device = stores();
    await device.handoffs.save('someone-else', { stage: 'ready', outcome: 'unavailable' });
    expect(await device.handoffs.load('acct-1')).toBeNull();
    expect(await device.handoffs.load('someone-else')).toBeNull();
  });
});

describe('legacy Ready, null plan (P1-8)', () => {
  test('a finished account with no plan reads "Your answers are saved", never "Your first plan is ready"', async () => {
    const account: Account = {
      accountId: 'synthetic-legacy', appAccountToken: 'synthetic-token',
      onboarding: { revision: 4, step: 'review', answers: {}, preferences: {}, status: 'completed', completedAt: INSTANT },
      profile: { revision: 1, name: 'Synthetic', age: null, heightCm: null, weightKg: null, trainingBackground: 'returning', injuryHistory: '', goals: ['stronger'] },
      preferences: { revision: 1, appMode: 'basic', mascot: 'none', animationStyle: 'short', loadUnit: 'kg', heightUnit: 'cm', coachVoice: 'direct',
        communication: 'concise', trainingDaysPerWeek: 3, sessionMinutes: 35, equipment: ['dumbbells'], remindersEnabled: false },
    };
    const unexpected = () => { throw new Error('Ready must not touch the server'); };
    await render(<OnboardingFlow resources={{ account: unexpected, plans: unexpected } as never} account={account} speech={{} as never}
      isCurrentSession={() => true} onAccount={jest.fn()} onUnauthenticated={jest.fn()} onDone={jest.fn()} />);
    const heading = await screen.findByTestId('a-ready-title');
    expect(String(heading.props.children)).toBe('Your answers are saved, Synthetic.');
  });
});

describe('the stage during Building and at each exit', () => {
  const lastFigure = (figure: jest.SpiedFunction<typeof illustration.PaperFigure>) => figure.mock.calls.at(-1)![0];

  test('Building loops the squat; under Reduce Motion it is still and the row says "In progress"', async () => {
    const figure = jest.spyOn(illustration, 'PaperFigure');
    const server = fakeServer({ name: 'Rowan' });
    const release = server.hold('first');
    await building(server);
    await screen.findByTestId('a-build-row-plan');
    expect(lastFigure(figure)).toMatchObject({ movement: 'squat', state: 'demo', size: 160 });
    await act(async () => { release(); });
    await screen.findByTestId('a-ready');
    await cleanup();
    figure.mockClear();
    const quiet = fakeServer({ name: 'Rowan' });
    const releaseQuiet = quiet.hold('first');
    await building(quiet, { reduceMotion: true });
    await screen.findByTestId('a-build-row-plan');
    expect(lastFigure(figure)).toMatchObject({ state: 'still' });
    expect(screen.getByText('In progress')).toBeTruthy();
    await act(async () => { releaseQuiet(); });
  });

  test('a verified Ready celebrates with the sun; Unavailable and Existing stand still with none', async () => {
    const figure = jest.spyOn(illustration, 'PaperFigure');
    await building(fakeServer({ name: 'Rowan' }));
    await screen.findByTestId('a-ready');
    expect(lastFigure(figure)).toMatchObject({ movement: 'squat', state: 'celebrate', size: 200 });
    expect(sun()).not.toBeNull();
    expect(maybeId('a-ready-plan')).not.toBeNull();
    await cleanup();
    await building(fakeServer({ name: 'Rowan', firstPlan: 'unavailable' }));
    await screen.findByTestId('a-ready-unavailable');
    expect(lastFigure(figure)).toMatchObject({ movement: 'stand', state: 'still' });
    expect(sun()).toBeNull();
    await cleanup();
    await building(fakeServer({ completed: true, name: 'Rowan', plans: [FIRST_PLAN] }));
    await screen.findByTestId('a-ready-existing');
    expect(lastFigure(figure)).toMatchObject({ state: 'still' });
    expect(sun()).toBeNull();
  });

  test('the sun and hinge flags only change the extras: the verified plan and its single action are the same', async () => {
    await building(fakeServer({ name: 'Rowan' }), { features: { paperSun: false, readyHingeUnfold: false } });
    await screen.findByTestId('a-ready');
    expect(sun()).toBeNull();
    expect(maybeId('a-ready-plan')).not.toBeNull();
    expect(maybeId('a-go-today')).not.toBeNull();
  });

  test('under Reduce Motion Ready still celebrates in a still pose and keeps its haptic', async () => {
    const figure = jest.spyOn(illustration, 'PaperFigure');
    await building(fakeServer({ name: 'Rowan' }), { reduceMotion: true });
    await screen.findByTestId('a-ready');
    expect(lastFigure(figure)).toMatchObject({ state: 'celebrate' });
    expect(count('success')).toBe(1);
  });
});
