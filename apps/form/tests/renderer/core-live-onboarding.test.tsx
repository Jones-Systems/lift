import React from 'react';
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo, StyleSheet } from 'react-native';
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react-native';
import type { StoredWorkoutSession } from '../../src/api/domain';
import { ApiError } from '../../src/api/transport';
import { AthleteEdition, studioAthlete } from '../../src/coreLab/athlete';
import type { Direction, SceneProps } from '../../src/coreLab/contract';
import { dawn } from '../../src/coreLab/dawn';
import { grove } from '../../src/coreLab/grove';
import { LiveDesign } from '../../src/coreLab/live/context';
import { pace } from '../../src/coreLab/pace';
import type { StoredFirstPlanCommand } from '../../src/features/onboarding/commit';
import { DRAFT_KEY } from '../../src/features/onboarding/draft';
import type { FirstWorkoutPort } from '../../src/features/onboarding/v3/firstWorkout';
import { IllustrationProvider } from '../../src/features/shared/illustration';
import * as motion from '../../src/features/shared/motion';
import {
  byId, draftAt, fakeServer, FIRST_PLAN, INSTANT, maybeId, mountFlow, stores, type MountOptions,
} from './onboarding-v3-harness';

beforeEach(() => {
  jest.spyOn(motion, 'haptic').mockImplementation(() => undefined);
  jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockClear().mockImplementation(() => undefined);
});
afterEach(async () => { await cleanup(); jest.restoreAllMocks(); });

const press = (id: string) => fireEvent.press(byId(id));
const tap = (name: string) => fireEvent.press(screen.getByRole('button', { name }));

function edition(design: Direction): NonNullable<MountOptions['wrap']> {
  return tree => (
    <LiveDesign.Provider value={design}>
      <AthleteEdition.Provider value={design.theme.id}>
        <IllustrationProvider renderers={[studioAthlete]}>{tree}</IllustrationProvider>
      </AthleteEdition.Provider>
    </LiveDesign.Provider>
  );
}

test('without an edition V3 retains the original stage and practice card', async () => {
  await mountFlow({ reduceMotion: true });
  await screen.findByTestId('a-start');
  expect(screen.getByText('Step onto the mat.')).toBeTruthy();
  expect(screen.getByTestId('a-figure-paper-rig-svg', { includeHiddenElements: true })).toBeTruthy();
  await press('a-start');
  expect(screen.getByTestId('a-try-progress', { includeHiddenElements: true }).props.accessibilityRole).toBe('progressbar');
  expect(maybeId('a-practice-confirm')).toBeNull();
  for (let rep = 0; rep < 3; rep++) {
    expect(maybeId('a-continue')).toBeNull();
    await press('a-rep');
  }
  expect(byId('a-rep').props.accessibilityValue.text).toBe('3 of 3');
  expect(byId('a-continue')).toBeTruthy();
});

for (const design of [dawn, pace, grove]) {
  test(`${design.theme.id} confirms and undoes a practice set without starting a workout`, async () => {
    const scene = jest.fn((props: SceneProps) => <design.Scene {...props} />);
    const wrap = edition({ ...design, Scene: scene });
    const start = jest.fn<FirstWorkoutPort['start']>();
    const { device, onSignInInstead, onDone } = await mountFlow({
      wrap, reduceMotion: true, firstWorkout: { canStart: () => true, start },
    });
    await screen.findByTestId('a-start');
    expect(scene.mock.calls.at(-1)?.[0]).toMatchObject({ kind: 'welcome', reduced: true });
    expect(StyleSheet.flatten(byId('a-question').props.style)).toMatchObject({ fontFamily: design.theme.display });
    if (design.theme.id === 'dawn') {
      expect(byId('a-question').props.children).toBe('Step onto\nthe mat.');
      expect(byId('a-question').props.accessibilityLabel).toBe('Step onto the mat.');
    }
    await press('a-sign-in');
    expect(onSignInInstead).toHaveBeenCalledTimes(1);
    await press('a-start');
    expect(byId('a-skip').props.accessibilityLabel).toBe('Skip practice');
    expect(maybeId('a-rep')).toBeNull();
    expect(maybeId('a-continue')).toBeNull();
    expect(screen.getByRole('button', { name: '8 reps' })).toBeTruthy();
    expect(screen.getByText(/This set won’t be saved/)).toBeTruthy();
    await tap('Increase reps');
    expect(scene.mock.calls.at(-1)?.[0]).toMatchObject({ kind: 'practice', movement: 'squat', count: 0, total: 1, reduced: true });
    expect(byId('a-practice-confirm').props.accessibilityHint).toContain('9 reps');
    await tap('Confirm set');
    expect(scene.mock.calls.at(-1)?.[0]).toMatchObject({ kind: 'recap', count: 1, total: 1, reduced: true });
    expect(screen.getByText('Squat · 9 reps')).toBeTruthy();
    expect(motion.haptic).toHaveBeenLastCalledWith('success');
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith('Practice set confirmed. 9 reps.');
    expect(AccessibilityInfo.announceForAccessibility).not.toHaveBeenCalledWith('Practice set done. 3 reps.');
    expect(maybeId('a-practice-confirm')).toBeNull();
    expect(maybeId('a-skip')).toBeNull();
    expect(byId('a-continue')).toBeTruthy();
    await tap('Undo set');
    expect(maybeId('a-continue')).toBeNull();
    expect(screen.getByRole('button', { name: '9 reps' })).toBeTruthy();
    expect(scene.mock.calls.at(-1)?.[0]).toMatchObject({ kind: 'practice', count: 0, total: 1 });
    await tap('Decrease reps');
    await tap('Confirm set');
    expect(screen.getByText('Squat · 8 reps')).toBeTruthy();
    await press('a-continue');
    expect(byId('a-continue').props.accessibilityState.disabled).toBe(true);
    expect(start).not.toHaveBeenCalled();
    expect(onDone).not.toHaveBeenCalled();
    expect((await device.drafts.load())?.metrics?.skipped).toEqual([]);
    expect(device.port.items.get(DRAFT_KEY)).not.toMatch(/"reps"|"practice"|"sets"/);
  });
}

test('Pace keeps typed practice reps local and starts fresh after Back to Welcome', async () => {
  await mountFlow({ wrap: edition(pace), fontScale: 2 });
  await screen.findByTestId('a-start');
  await press('a-start');
  await tap('8 reps');
  await fireEvent.changeText(screen.getByLabelText('Reps'), '0');
  expect(screen.getByRole('button', { name: 'Done', disabled: true })).toBeTruthy();
  expect(maybeId('a-practice-confirm')).toBeNull();
  expect(maybeId('a-continue')).toBeNull();
  await fireEvent.changeText(screen.getByLabelText('Reps'), '1');
  await tap('Done');
  await tap('Confirm set');
  expect(screen.getByText('Squat · 1 rep')).toBeTruthy();
  await press('a-continue');
  await press('a-back');
  expect(screen.getByText('Squat · 1 rep')).toBeTruthy();
  await press('a-back');
  await press('a-start');
  expect(screen.getByRole('button', { name: '8 reps' })).toBeTruthy();
  expect(maybeId('a-continue')).toBeNull();
});

test('Dawn resumes the device draft with the selected goal and without practice reps', async () => {
  const wrap = edition(dawn);
  const { device } = await mountFlow({ wrap });
  await screen.findByTestId('a-start');
  await press('a-start');
  await tap('Increase reps');
  await press('a-skip');
  await fireEvent.changeText(byId('a-name-field-input'), '  Rowan  ');
  await press('a-continue');
  expect(screen.getAllByTestId(/^a-goal-(count|[1-5])$/).map(node => node.props.testID)).toEqual([
    'a-goal-count', 'a-goal-1', 'a-goal-2', 'a-goal-3', 'a-goal-4', 'a-goal-5',
  ]);
  expect(byId('a-goal-count').props).toMatchObject({ accessibilityLiveRegion: 'polite', children: '0 of 3 picked' });
  expect(screen.getByText('Move with less pain')).toBeTruthy();
  await press('a-goal-1');
  expect(byId('a-goal-echo').props.children).toBe('Move with less pain.');
  expect(byId('a-goal-count').props.children).toBe('1 of 3 picked');
  await press('a-continue');
  await screen.findByTestId('a-exp-new');
  await cleanup();
  const saved = await device.drafts.load();
  expect(saved).toMatchObject({ screen: 'experience', answers: { name: 'Rowan', goals: ['less-pain'] }, metrics: { skipped: ['try'] } });
  expect(saved).not.toHaveProperty('reps');
  await mountFlow({ wrap, drafts: device.drafts, reduceMotion: true });
  await screen.findByTestId('a-exp-new');
  expect(byId('a-step').props.children).toBe('You · 3 of 8');
  await press('a-back');
  expect(byId('a-goal-1').props.accessibilityState.checked).toBe(true);
});

test('Grove shows the proposed four-week total separately from a saved commitment', async () => {
  const seed = draftAt('week');
  seed.preferences.trainingDaysPerWeek = 2;
  seed.weekdays = [1, 4];
  const { device } = await mountFlow({ wrap: edition(grove), seed, reduceMotion: true });
  await screen.findByTestId('a-week-confirm');
  expect(screen.getByTestId('live-grove-today', { includeHiddenElements: true })).toBeTruthy();
  await press('a-week-confirm');
  expect(screen.getByTestId('live-grove-community', { includeHiddenElements: true })).toBeTruthy();
  expect(byId('a-commit-total').props.children).toBe('8 workouts in all');
  expect(screen.getByText('2 workouts a week · Thu, Mon')).toBeTruthy();
  expect(screen.getByText('Week 1 starts Wed, Dec 2. Week 4 ends Tue, Dec 29.')).toBeTruthy();
  expect(await device.commitments.load()).toBeNull();
  await press('a-skip');
  expect(await screen.findByText('Save Rowan')).toBeTruthy();
  expect(await device.commitments.load()).toBeNull();
});

test('Pace carries the edited week through Save, waits for the schedule and starts the confirmed plan once', async () => {
  const wrap = edition(pace);
  const { device } = await mountFlow({ wrap, seed: draftAt('week'), fontScale: 2 });
  await screen.findByTestId('a-week-confirm');
  await press('a-week-day-3');
  expect(screen.getByText('Moving Wednesday’s workout')).toBeTruthy();
  await press('a-week-day-2');
  expect(screen.getByText('Tap a workout to move it.')).toBeTruthy();
  await press('a-week-confirm');
  expect(byId('a-commit-total').props.children).toBe('12 workouts in all');
  expect(screen.getByText('3 workouts a week · Fri, Sun, Tue')).toBeTruthy();
  await press('a-commit');
  await screen.findByTestId('a-commit-stamp', { includeHiddenElements: true });
  await press('a-continue');
  expect(await screen.findByText('Save Rowan')).toBeTruthy();
  await cleanup();

  const server = fakeServer({ name: 'Rowan' });
  const release = server.hold('scheduleWrite');
  let finish!: (session: StoredWorkoutSession) => void;
  const pending = new Promise<StoredWorkoutSession>(resolve => { finish = resolve; });
  const start = jest.fn<FirstWorkoutPort['start']>(() => pending);
  const { onDone } = await mountFlow({
    wrap, mode: 'signed-in-resume', drafts: device.drafts, handoffs: device.handoffs,
    account: server.account(), resources: server.resources, storedFirstPlanCommand: server.storedFirstPlanCommand,
    schedule: server.schedule, firstWorkout: { canStart: () => true, start },
  });
  await waitFor(() => expect(server.calls).toContainEqual([
    'PUT /v1/schedule/template', 0, [2, 5, 7].map(weekday => ({ weekday, planId: FIRST_PLAN.id })),
  ]));
  expect(byId('a-build-row-schedule')).toBeTruthy();
  expect(maybeId('a-ready-plan')).toBeNull();
  expect(maybeId('a-start-workout')).toBeNull();
  await act(async () => { release(); });
  await screen.findByTestId('a-ready-plan');
  expect(byId('a-ready-title').props.children).toBe('Rowan, your first plan is ready!');
  expect(byId('a-ready-count').props.children).toBe('2 movements per workout');
  expect(screen.getByText('Repeats every week')).toBeTruthy();
  expect(byId('a-ready-days').props.children).toBe('Tue · Fri · Sun');
  expect(screen.getByText(FIRST_PLAN.name)).toBeTruthy();
  expect(screen.getByTestId('live-pace-ready', { includeHiddenElements: true })).toBeTruthy();
  await press('a-start-workout');
  expect(byId('a-start-workout').props.accessibilityState).toMatchObject({ disabled: true, busy: true });
  await press('a-start-workout');
  await press('a-go-today');
  expect(start).toHaveBeenCalledTimes(1);
  expect(start).toHaveBeenCalledWith(FIRST_PLAN, expect.any(String));
  expect(onDone).not.toHaveBeenCalled();
  if ('schema' in FIRST_PLAN) throw new Error('Expected the legacy plan fixture');
  const session: StoredWorkoutSession = {
    id: 'synthetic-workout', planId: FIRST_PLAN.id, planRevision: FIRST_PLAN.revision, planSnapshot: FIRST_PLAN,
    status: 'active', revision: 1, occurrences: [], sets: [], startedAt: INSTANT, completedAt: null,
  };
  await act(async () => { finish(session); });
  expect(onDone).toHaveBeenCalledWith({ next: 'start-workout', plan: FIRST_PLAN, session });
});

test('Grove offers recovery without celebrating an unavailable plan, then shows the returned source plan', async () => {
  const server = fakeServer({ name: 'Rowan', firstPlan: 'unavailable' });
  await mountFlow({
    wrap: edition(grove), seed: draftAt('building'), mode: 'signed-in-resume', reduceMotion: true,
    account: server.account(), resources: server.resources, storedFirstPlanCommand: server.storedFirstPlanCommand,
    schedule: server.schedule,
  });
  await screen.findByTestId('a-ready-unavailable');
  expect(screen.queryByTestId('live-grove-ready', { includeHiddenElements: true })).toBeNull();
  expect(maybeId('a-ready-plan')).toBeNull();
  expect(screen.queryByText('Repeats every week')).toBeNull();
  server.state.firstPlan = 'source';
  await press('a-plan-retry');
  await screen.findByTestId('a-ready');
  expect(screen.getByTestId('live-grove-ready', { includeHiddenElements: true })).toBeTruthy();
  expect(byId('a-ready-duration').props.children).toBe('30–40 min');
  expect(byId('a-ready-count').props.children).toBe('2 movements per workout');
  expect(screen.queryByText(/editable defaults/)).toBeNull();
  expect(screen.getByText('Goblet squat')).toBeTruthy();
  expect(screen.getByText('and 1 more')).toBeTruthy();
  expect(maybeId('a-start-workout')).toBeNull();
  expect(byId('a-go-today')).toBeTruthy();
});

test.each([
  { design: dawn, status: 422, code: 'first_plan_blocked' },
  { design: pace, status: 422, code: 'first_plan_infeasible' },
  { design: grove, status: 503, code: 'first_plan_preparation_unavailable' },
])('$code offers the editor once with no plan, schedule or workout', async ({ design, status, code }) => {
  const server = fakeServer({ name: 'Rowan' });
  server.faults.first = [{ error: new ApiError(status, code, 'Synthetic server detail', status >= 500) }];
  const onCreatePlan = jest.fn(), start = jest.fn<FirstWorkoutPort['start']>();
  const { device, onAccount, onDone } = await mountFlow({
    wrap: edition(design), mode: 'signed-in-resume', seed: draftAt('building'), reduceMotion: true,
    account: server.account(), resources: server.resources, storedFirstPlanCommand: server.storedFirstPlanCommand,
    schedule: server.schedule, firstWorkout: { canStart: () => true, start }, onCreatePlan,
  });
  await screen.findByTestId('a-ready-unavailable');
  expect(onAccount).toHaveBeenCalledWith(server.account());
  expect(server.account().onboarding.status).toBe('completed');
  expect(await device.handoffs.load('acct-1')).toMatchObject({ stage: 'ready', outcome: 'unavailable', weekdays: [3, 5, 7] });
  expect(maybeId('a-ready-plan')).toBeNull();
  expect(maybeId('a-start-workout')).toBeNull();
  expect(screen.queryByText('Synthetic server detail')).toBeNull();
  expect(onCreatePlan).not.toHaveBeenCalled();
  await press('a-make-plan');
  await press('a-make-plan');
  await press('a-go-today');
  await press('a-plan-retry');
  expect(onCreatePlan).toHaveBeenCalledTimes(1);
  expect(onDone).not.toHaveBeenCalled();
  expect(start).not.toHaveBeenCalled();
  expect(await device.handoffs.load('acct-1')).toBeNull();
  expect(server.names().filter(path => path.includes('/plans') || path.includes('/schedule'))).toEqual(['POST /v1/plans/first']);
});

test('without a first-plan command the edition can open the editor and the original flow keeps the Plans handoff', async () => {
  const server = fakeServer({ completed: true });
  const onCreatePlan = jest.fn();
  const options = { mode: 'first-plan-recovery' as const, reduceMotion: true, account: server.account(), resources: server.resources, onCreatePlan };
  const live = await mountFlow({ ...options, wrap: edition(dawn) });
  await screen.findByTestId('a-ready-unavailable');
  expect(maybeId('a-plan-retry')).toBeNull();
  await press('a-make-plan');
  expect(onCreatePlan).toHaveBeenCalledTimes(1);
  expect(live.onDone).not.toHaveBeenCalled();
  await cleanup();
  const original = await mountFlow(options);
  await screen.findByTestId('a-ready-unavailable');
  await press('a-make-plan');
  expect(original.onDone).toHaveBeenCalledWith({ next: 'create-plan', plan: null });
  expect(onCreatePlan).toHaveBeenCalledTimes(1);
  expect(server.names()).toEqual(['GET /v1/me', 'GET /v1/me']);
});

test('an expired session cannot open the editor or retry a held plan', async () => {
  const server = fakeServer({ completed: true, firstPlan: 'unavailable' });
  let current = true;
  const onCreatePlan = jest.fn();
  const { device, onDone } = await mountFlow({
    wrap: edition(grove), mode: 'first-plan-recovery', account: server.account(), resources: server.resources,
    storedFirstPlanCommand: server.storedFirstPlanCommand, isCurrentSession: () => current, onCreatePlan, reduceMotion: true,
  });
  await screen.findByTestId('a-ready-unavailable');
  current = false;
  await press('a-make-plan');
  await press('a-plan-retry');
  await press('a-go-today');
  expect(server.names()).toEqual(['GET /v1/me', 'POST /v1/plans/first']);
  expect(await device.handoffs.load('acct-1')).toMatchObject({ stage: 'ready', outcome: 'unavailable' });
  expect(onCreatePlan).not.toHaveBeenCalled();
  expect(onDone).not.toHaveBeenCalled();
});

test('an uncertain starter survives relaunch and a later hold with the same key, edited week and saved defaults', async () => {
  const server = fakeServer({ name: 'Rowan' });
  server.faults.first = [
    { error: new ApiError(409, 'first_plan_confirmation_stale', 'Synthetic stale confirmation') },
    { error: new ApiError(0, 'network_error', 'Synthetic lost receipt', true), applied: true },
    { error: new ApiError(422, 'first_plan_blocked', 'Synthetic hold') },
  ];
  const issue: StoredFirstPlanCommand = server.storedFirstPlanCommand;
  const storedFirstPlanCommand: StoredFirstPlanCommand = async (confirmation, key) => {
    const receipt = await issue(confirmation, key);
    return { ...receipt, provenance: { ...receipt.provenance, sources: [{ id: 'form-generic-starter', revision: '1' }] } };
  };
  const start = jest.fn<FirstWorkoutPort['start']>(), onCreatePlan = jest.fn();
  const options = {
    wrap: edition(pace), reduceMotion: true, resources: server.resources, storedFirstPlanCommand,
    schedule: server.schedule, firstWorkout: { canStart: () => true, start }, onCreatePlan,
  };
  const { device } = await mountFlow({
    ...options, mode: 'signed-in-resume', seed: draftAt('building', { weekdays: [2, 4, 6] }), account: server.account(),
  });
  await screen.findByTestId('a-build-check');
  const marker = await device.handoffs.load('acct-1');
  expect(marker).toMatchObject({ stage: 'plan', weekdays: [2, 4, 6],
    planCommand: { key: 'key-3', profileRevision: 2, preferencesRevision: 2, unconfirmed: true } });
  await cleanup();
  const { onDone } = await mountFlow({
    ...options, mode: 'resume-handoff', account: server.account(), marker, handoffs: device.handoffs, drafts: device.drafts,
  });
  await screen.findByTestId('a-build-check');
  expect(maybeId('a-make-plan')).toBeNull();
  expect(maybeId('a-start-workout')).toBeNull();
  expect(server.names()).not.toContain('GET /v1/schedule');
  const release = server.hold('scheduleWrite');
  await press('a-build-check');
  await waitFor(() => expect(server.calls).toContainEqual([
    'PUT /v1/schedule/template', 0, [2, 4, 6].map(weekday => ({ weekday, planId: FIRST_PLAN.id })),
  ]));
  const verified = { planId: FIRST_PLAN.id, planRevision: FIRST_PLAN.revision, starter: true, weekdays: [2, 4, 6] };
  expect(await device.handoffs.load('acct-1')).toMatchObject({ ...verified, stage: 'schedule' });
  expect(maybeId('a-ready-plan')).toBeNull();
  await act(async () => { release(); });
  await screen.findByTestId('a-ready-plan');
  expect(byId('a-ready-days').props.children).toBe('Tue · Thu · Sat');
  expect(screen.getByText(/editable defaults/)).toBeTruthy();
  const ready = await device.handoffs.load('acct-1');
  expect(ready).toMatchObject({ ...verified, stage: 'ready', outcome: 'created' });
  const sends = server.calls.filter(call => call[0] === 'POST /v1/plans/first');
  expect(sends.map(call => call[2])).toEqual(['key-2', 'key-3', 'key-3', 'key-3']);
  expect(sends.slice(1)).toEqual([sends[1], sends[1], sends[1]]);
  expect(server.state.plans).toEqual([FIRST_PLAN]);
  expect(onDone).not.toHaveBeenCalled();
  await cleanup();
  const resumed = await mountFlow({
    ...options, mode: 'resume-handoff', marker: ready, handoffs: device.handoffs, account: server.account(),
  });
  expect(await screen.findByText(/editable defaults/)).toBeTruthy();
  expect(byId('a-ready-days').props.children).toBe('Tue · Thu · Sat');
  await press('a-go-today');
  expect(resumed.onDone).toHaveBeenCalledWith({ next: 'today', plan: FIRST_PLAN });
  expect(start).not.toHaveBeenCalled();
  expect(onCreatePlan).not.toHaveBeenCalled();
});

test('Dawn resumes a verified plan without inventing workout days or missing movement names', async () => {
  const server = fakeServer({ completed: true, plans: [FIRST_PLAN] });
  const account = server.account();
  const { handoffs } = stores();
  await handoffs.save(account.accountId, {
    stage: 'ready', outcome: 'created', planId: FIRST_PLAN.id, planRevision: FIRST_PLAN.revision,
  });
  const { onDone } = await mountFlow({
    wrap: edition(dawn), mode: 'resume-handoff', marker: await handoffs.load(account.accountId), handoffs,
    account, resources: server.resources, exercises: [], reduceMotion: true,
  });
  await screen.findByTestId('a-ready-plan');
  expect(byId('a-ready-title').props.children).toBe('Your first plan is ready!');
  expect(byId('a-ready-count').props.children).toBe('2 movements per workout');
  expect(screen.queryByText('and 2 more')).toBeNull();
  expect(screen.queryByText('Repeats every week')).toBeNull();
  expect(maybeId('a-ready-days')).toBeNull();
  expect(server.names()).toEqual(['GET /v1/plans']);
  await press('a-go-today');
  await waitFor(() => expect(onDone).toHaveBeenCalledWith({ next: 'today', plan: FIRST_PLAN }));
});
