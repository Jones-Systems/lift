import React from 'react';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo } from 'react-native';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react-native';
import { CoreLab, type Visit } from '../../src/coreLab';
import type { Edition, Session } from '../../src/coreLab/contract';
import { canResume, isSavable, makePlan, movesFor, newWorkout, starter } from '../../src/coreLab/demoStore';
import { inPlaceOf, isValid, limits, planKey, sameMoves, stepLoad, withMoves } from '../../src/coreLab/editor/model';
import { displayLoad } from '../../src/features/training/model';
import * as motion from '../../src/features/shared/motion';

const open = (at: Visit, edition: Edition = 'grove') => render(<CoreLab launch={{ edition, at, still: true }} />);
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const press = (name: string | RegExp) => fireEvent.press(button(name));
const tab = (name: string) => fireEvent.press(screen.getByRole('tab', { name }));
const wait = (seconds = 1) => act(async () => { jest.advanceTimersByTime(seconds * 1000); });
const squat = 'Squat, 3 sets of 8 reps, Body weight';
const row = 'Supported row, 2 sets of 8 reps, 15 lb';
const bridge = 'Glute bridge, 2 sets of 8 reps, Body weight';
/** The exercises on the editor's page, in order. */
const listed = () => screen.getAllByRole('button', { name: /, \d+ sets? of \d+ reps?, / }).map(item => item.props.accessibilityLabel);

beforeEach(() => {
  jest.useFakeTimers({ now: new Date(2026, 11, 7, 12) });
  jest.spyOn(motion, 'haptic').mockImplementation(() => undefined);
  jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined);
});
afterEach(async () => {
  await cleanup();
  jest.useRealTimers();
});

describe('an edited workout stays one that can be done', () => {
  const plan = makePlan(starter);

  test('the total and the time follow the exercises, and nothing changes for the same ones', () => {
    expect(withMoves(plan, plan.moves)).toEqual(plan);
    const [first, ...rest] = plan.moves;
    const longer = withMoves(plan, [{ ...first, sets: 5 }, ...rest]);
    expect(longer.total).toBe(9);
    expect(longer.minutes).toBeGreaterThan(plan.minutes);
    expect(withMoves(plan, [{ ...first, sets: 1, reps: 1 }]).minutes).toBeGreaterThanOrEqual(1);
  });

  test('it needs an exercise, each one once, whole sets and reps in range, and no weight on body weight', () => {
    const [move, weighted] = plan.moves;
    expect(isValid(plan.moves)).toBe(true);
    expect(isValid([])).toBe(false);
    expect(isValid([move, move])).toBe(false);
    for (const wrong of [{ sets: 0 }, { sets: 1.5 }, { sets: limits.sets + 1 }, { reps: 0 }, { reps: limits.reps + 1 }, { kg: -1 }, { kg: 5 }, { kg: NaN }]) {
      expect(isValid([{ ...move, ...wrong }])).toBe(false);
    }
    expect(isValid([{ ...weighted, kg: 0 }])).toBe(true);
    expect(isValid([{ ...weighted, kg: limits.kg + 1 }])).toBe(false);
  });

  test('weights step in the unit on screen, meet the next step from in between and stop at none', () => {
    const lb = (shown: number, up: boolean) => displayLoad(stepLoad(shown * 0.45359237, 'lb', up), 'lb');
    expect([lb(15, true), lb(15, false), lb(16, true), lb(16, false), lb(0, false)]).toEqual([17.5, 12.5, 17.5, 15, 0]);
    expect([stepLoad(5, 'kg', true), stepLoad(6.8, 'kg', false), stepLoad(0, 'kg', false)]).toEqual([6, 6, 0]);
    expect(stepLoad(limits.kg, 'kg', true)).toBe(limits.kg);
  });

  test('a swap keeps the sets and reps and brings its own weight', () => {
    const goblet = movesFor(starter).find(move => move.id === 'goblet')!;
    expect(inPlaceOf({ ...plan.moves[0], sets: 4, reps: 12 }, goblet)).toMatchObject({ id: 'goblet', sets: 4, reps: 12, kg: goblet.kg, weighted: true });
  });

  test('only exercises that fit the settings are offered', () => {
    const names = (change: object) => movesFor({ ...starter, ...change }).map(move => move.id);
    expect(names({ avoid: 'knees' })).not.toContain('squat');
    expect(names({ equipment: 'bodyweight' })).not.toContain('row');
    expect(names({})).toContain('row');
  });

  test('its sets can be saved, resumed and told apart from another plan', () => {
    const edited = withMoves(plan, [plan.moves[2], { ...plan.moves[1], sets: 1 }]);
    const log = (count: number): Session => ({
      ...newWorkout(edited, 1), seconds: 60,
      entries: edited.moves.flatMap(move => Array.from({ length: move.sets }, () => ({ moveId: move.id, reps: 8, kg: move.kg }))).slice(0, count),
    });
    expect(isSavable(log(3))).toBe(true);
    expect(canResume(log(1), starter)).toBe(true);
    expect(canResume(log(3), starter)).toBe(false);
    expect(sameMoves(edited.moves, plan.moves)).toBe(false);
    expect(planKey({ ...starter, minutes: 10 })).not.toBe(planKey(starter));
    expect(planKey({ ...starter, unit: 'kg', days: [1], name: 'Alex' })).toBe(planKey(starter));
  });
});

describe('Edit workout', () => {
  test('changes the workout that Today, Ready, Plan and the session show', async () => {
    await open('today');
    await press('Edit workout');
    expect(screen.getByRole('header', { name: 'Edit workout' })).toBeTruthy();
    expect(screen.queryByText('Training settings')).toBeNull();
    expect(listed()).toEqual([squat, row, bridge]);

    await press(row);
    await press('Move Supported row up');
    await press('Increase weight');
    await press('Increase reps');
    await press('Decrease sets');
    expect(button('Decrease sets')).toHaveProp('accessibilityState', { disabled: true });
    await press(squat);
    await press('Change Squat for another exercise');
    await press('Goblet squat, 15 lb');
    await press('Add exercise');
    await press('Calf raise, Body weight');
    expect(listed()).toEqual(['Supported row, 1 set of 9 reps, 17.5 lb', 'Goblet squat, 3 sets of 8 reps, 15 lb', bridge, 'Calf raise, 2 sets of 8 reps, Body weight']);
    await press('Save');

    const notice = within(screen.getByTestId('studio-notice'));
    expect(notice.getByText('Workout updated')).toBeTruthy();
    expect(notice.getByText(/^4 exercises, 8 sets, \d+ min$/)).toBeTruthy();
    await tab('Plan');
    expect(screen.getByText('4 movements · 8 sets')).toBeTruthy();
    expect(screen.getByText('Your edited version. The original plan is kept.')).toBeTruthy();
    await tab('Workout');
    expect(screen.getByLabelText('Goblet squat, 3 sets of 8 reps, 15 lb')).toBeTruthy();
    expect(screen.getByText('Your edited version')).toBeTruthy();
    await wait();
    await press('Start workout');
    await wait();
    expect(screen.getByText('0 of 8 sets done')).toBeTruthy();
    expect(screen.getByText('Supported row')).toBeTruthy();
    expect(button('Weight, 17.5 lb')).toBeTruthy();
    await press('Confirm set');
    await press('Finish');
    await press('Save workout');
    expect(screen.getByText('Full-body strength')).toBeTruthy();
  });

  test('a removed exercise can be brought back, and the last one stays', async () => {
    await open('plan');
    await press('Edit workout');
    await press(row);
    await press('Remove Supported row');
    expect(listed()).toEqual([squat, bridge]);
    expect(within(screen.getByTestId('edit-undo')).getByText('Supported row removed')).toBeTruthy();
    await press('Undo');
    expect(listed()).toEqual([squat, row, bridge]);
    for (const [name, label] of [['Squat', squat], ['Supported row', row]]) {
      await press(label);
      await press(`Remove ${name}`);
    }
    await press(bridge);
    expect(screen.getByRole('button', { name: 'Remove Glute bridge', disabled: true })).toBeTruthy();
    await press('Back to the original plan');
    expect(listed()).toEqual([squat, row, bridge]);
    expect(screen.queryByRole('button', { name: 'Back to the original plan' })).toBeNull();
  });

  test('saving without a change does nothing, and leaving with one asks first', async () => {
    await open('today');
    await press('Edit workout');
    await press('Save');
    expect(screen.queryByTestId('studio-notice')).toBeNull();

    await press('Edit workout');
    await press('Cancel');
    expect(screen.queryByTestId('edit-leave')).toBeNull();

    await press('Edit workout');
    await press(squat);
    await press('Increase sets');
    await press('Cancel');
    const question = within(screen.getByTestId('edit-leave'));
    await fireEvent.press(question.getByRole('button', { name: 'Keep editing' }));
    expect(listed()[0]).toBe('Squat, 4 sets of 8 reps, Body weight');
    await press('Cancel');
    await press('Discard changes');
    expect(screen.getByText('20 min 3 exercises 7 sets')).toBeTruthy();

    await press('Edit workout');
    await press(squat);
    await press('Increase sets');
    await press('Cancel');
    await press('Save changes');
    expect(screen.getByText(/3 exercises 8 sets/)).toBeTruthy();
    // One tap on the notice takes the whole edit back.
    await press('Undo');
    expect(screen.getByText('20 min 3 exercises 7 sets')).toBeTruthy();
  });

  test('another length keeps the edited workout for when its own length returns', async () => {
    await open('plan');
    await press(/^Squat/);
    await press('Change Squat for another exercise');
    await press('Goblet squat, 15 lb');
    expect(screen.getByText('Squat is now Goblet squat')).toBeTruthy();
    expect(button(/^Goblet squat/)).toHaveProp('accessibilityState', { expanded: true });
    await press('10 min');
    expect(screen.queryByText('Goblet squat')).toBeNull();
    await press('20 min');
    expect(screen.getByText('Goblet squat')).toBeTruthy();
  });

  test('an open workout stays as it was started, and the page says so', async () => {
    await open('workout');
    await press('Back');
    await tab('Plan');
    expect(screen.getByText('This workout is open, so it stays as you started it. Finish it to make changes.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Edit workout' })).toBeNull();
    await press(/^Squat/);
    expect(screen.queryByRole('button', { name: /^Change Squat/ })).toBeNull();
    await tab('Today');
    expect(screen.queryByRole('button', { name: 'Edit workout' })).toBeNull();
  });
});

describe('settings and schedule', () => {
  test('have their own ways in from Plan and Profile, and the schedule opens on the days', async () => {
    await open('plan');
    await press(/^Weekly schedule/);
    expect(screen.getByText('Your next seven days')).toBeTruthy();
    await press(/^Wednesday, .+, 20 min$/);
    await press(/^Thursday, .+, Move here$/);
    await press('Done');
    expect(screen.getByTestId('studio-plan')).toBeTruthy();
    expect(screen.getAllByText('Mon, Thu, Fri').length).toBeGreaterThan(0);
    await press(/^Training settings/);
    expect(screen.getByRole('header', { name: 'Training settings' })).toBeTruthy();
    await press('Done');

    await cleanup();
    await open('profile');
    expect(screen.queryByRole('button', { name: 'Edit profile and plan' })).toBeNull();
    await press('Weekly schedule');
    expect(screen.getByText('Your next seven days')).toBeTruthy();
    await press('Back');
    await press('Training settings');
    expect(screen.getByRole('header', { name: 'Training settings' })).toBeTruthy();
  });

  test.each(['dawn', 'pace'] as const)('%s keeps its own plan page and settings', async edition => {
    await open('plan', edition);
    expect(screen.queryByRole('button', { name: 'Edit workout' })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Weekly schedule/ })).toBeNull();
    await press('Edit my plan');
    expect(screen.getByRole('header', { name: 'Your profile' })).toBeTruthy();
  });
});
