import React from 'react';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo, Dimensions } from 'react-native';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react-native';
import { CoreLab } from '../../src/coreLab';
import type { Edition } from '../../src/coreLab/contract';
import * as motion from '../../src/features/shared/motion';

beforeEach(() => {
  jest.useFakeTimers({ now: new Date(2026, 11, 12, 12) });
  jest.spyOn(motion, 'haptic').mockImplementation(() => undefined);
  jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined);
});
afterEach(async () => {
  await cleanup();
  jest.useRealTimers();
});

const welcome = (edition: Edition) => render(<CoreLab launch={{ edition, at: 'welcome', still: true }} />);
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const press = (name: string | RegExp) => fireEvent.press(button(name));
const choose = (name: string | RegExp) => fireEvent.press(screen.getByRole('radio', { name }));

/** Grove names the workout on its Ready page. The start there is a second, separate press. */
async function startFromReady() {
  await press('Start workout');
  expect(screen.getByTestId('studio-ready')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Confirm set' })).toBeNull();
  await act(async () => { jest.advanceTimersByTime(1000); });
  await press('Start workout');
}

function expectChoice(group: string, name: string) {
  const options = screen.getByLabelText(group);
  expect(options.props.accessibilityRole).toBe('radiogroup');
  expect(within(options).getByRole('radio', { checked: true })).toHaveAccessibleName(name);
}

function expectStep(now: number, max: number, name = 'First workout') {
  expect(screen.getByRole('progressbar', { name, value: { now, max, text: `Step ${now} of ${max}` } })).toBeTruthy();
}

async function answer(choice: string | RegExp) {
  await choose(choice);
  await press('Continue');
}

describe('Core first run', () => {
  test('Dawn confirms one editable practice set, keeps it out of history and starts the adjusted workout as previewed', async () => {
    await welcome('dawn');
    expect(screen.getByText('Step onto the mat.')).toBeTruthy();
    await press('Get started');
    expect(screen.queryByRole('button', { name: 'Log a rep' })).toBeNull();
    await press('Increase reps');
    expect(button('9 reps')).toBeTruthy();
    await press('Confirm set');
    expect(screen.getByText('Squat · 9 reps')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Confirm set' })).toBeNull();
    await press('Undo set');
    expect(button('9 reps')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'See sample progress' })).toBeNull();
    await press('9 reps');
    await fireEvent.changeText(screen.getByLabelText('Reps'), '0');
    expect(screen.getByRole('button', { name: 'Done', disabled: true })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Confirm set' })).toBeNull();
    await fireEvent.changeText(screen.getByLabelText('Reps'), '5');
    await press('Done');
    await press('Confirm set');
    await press('See sample progress');
    expect(screen.getByText('6 reps')).toBeTruthy();
    expect(screen.getByText('5 reps')).toBeTruthy();
    expect(screen.getByText('Your practice set has 1 fewer rep.')).toBeTruthy();
    await press('What goes in Progress?');
    expect(screen.getByText(/compare sets of the same movement at the same weight/)).toBeTruthy();
    await press('Back');
    expect(screen.getByText('Squat · 5 reps')).toBeTruthy();
    await press('Set up my plan');

    expectStep(1, 9);
    expectChoice('Focus', 'Everyday strength');
    await answer('Get stronger');
    expectChoice('Experience', 'Getting back to it, I’ve taken some time away.');
    await choose(/^Training regularly,/);
    expect(screen.getByText('Goblet squat starts with 3 sets of 10 reps.')).toBeTruthy();
    await press('Continue');
    expectStep(3, 9);
    await choose('Full gym');
    await choose('Kilograms, kg');
    expect(screen.getByText('Goblet squat · 5 kg')).toBeTruthy();
    await press('Continue');
    await choose('2 days');
    expectChoice('Workout days per week', '2 days');
    expect(screen.getByText('Sat, Tue')).toBeTruthy();
    await press('Continue');
    await choose('10 min');
    expectChoice('Time per workout', '10 min');
    expect(screen.getByText('20 min total')).toBeTruthy();
    await press('Continue');
    expectStep(6, 9);
    await choose('Knees');
    expectChoice('Work around', 'Knees');
    await press('Check movements');
    expectStep(7, 10);
    const row = 'Supported row, 2 sets of 10 reps, 5 kg';
    expect(screen.queryByText('Goblet squat')).toBeNull();
    await press(row);
    expect(screen.getByText('Draw your elbow toward your hip.')).toBeTruthy();
    await press('Keep these movements');
    expectStep(8, 10);
    expect(screen.getByText('2 workouts a week')).toBeTruthy();
    expect(screen.getByText('Strength foundations · 2 movements and 3 sets per workout')).toBeTruthy();
    await press('Today, Saturday, December 12, 10 min');
    await press('Wednesday, December 16, Move here');
    expect(button('Edit, Workout days, Tue, Wed')).toBeTruthy();
    await press('Review choices');
    expectStep(9, 10);
    expect(button('Edit, Schedule, Tue, Wed')).toBeTruthy();
    expect(button('Edit, Equipment, Full gym · kg')).toBeTruthy();
    expect(screen.getByText('Strength foundations')).toBeTruthy();
    await press('Edit, Nickname, No nickname');
    await fireEvent.changeText(screen.getByLabelText('Nickname, optional'), '  Rowan  ');
    await press('Done');
    expect(button('Edit, Nickname, Rowan')).toBeTruthy();
    await press('Edit, Focus, Get stronger');
    expect(screen.getByText(/^Hi, Rowan\./)).toBeTruthy();
    await press('Done');
    await press('Explore measurements, Optional preview');
    expect(screen.getByText('Body proportions')).toBeTruthy();
    await press('Skip');
    await press('Account options');
    expect(screen.queryByRole('button', { name: 'Continue as guest' })).toBeNull();
    await press('Keep exploring');
    expect(button('Edit, Nickname, Rowan')).toBeTruthy();
    await press('Continue as guest');
    expectStep(10, 10);
    expect(screen.getByText(/Strength practice using gym dumbbells/)).toBeTruthy();
    expect(screen.getByText('2 movements and 3 sets in 10 min')).toBeTruthy();
    expect(screen.getByText('First planned day · Tue, Dec 15')).toBeTruthy();
    expect(screen.getByLabelText('Today, Saturday, December 12. Workout days, Tuesday, December 15, Wednesday, December 16')).toBeTruthy();
    await press('Set a weekly aim');
    await choose('Aim for 2 workouts');
    expectChoice('Weekly aim', 'Aim for 2 workouts');
    expect(screen.getByText('Aim for 2 workouts in the next seven days.')).toBeTruthy();
    expect(button(row)).toBeTruthy();
    expect(button('Glute bridge, 1 set of 10 reps, No added weight')).toBeTruthy();
    await press('Start workout');
    expect(screen.getByText('Supported row')).toBeTruthy();
    expect(screen.getByText('Set 1 of 2')).toBeTruthy();
    expect(screen.getByText('0 of 3 sets')).toBeTruthy();
    expect(button('10 reps')).toBeTruthy();
    expect(button('Weight, 5 kg')).toBeTruthy();
    expect(button('Confirm set')).toBeTruthy();
    await press('Back');
    expect(screen.getByText('Hi, Rowan')).toBeTruthy();
    await fireEvent.press(screen.getByRole('tab', { name: 'Progress' }));
    expect(screen.getByText('Start with one set.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Workout history' })).toBeNull();
    await fireEvent.press(screen.getByRole('tab', { name: 'Today' }));
    await press('Resume workout');
    await press('Confirm set');
    await press('Finish');
    await press('Save workout');
    expect(screen.getByText('Rowan, 1 of 2 workouts saved toward your first-week aim.')).toBeTruthy();
  });

  test('Pace skips to review, keeps nested week edits in calendar order and allows removing a preview aim', async () => {
    await welcome('pace');
    expect(screen.getByText('Strength, set by set.')).toBeTruthy();
    await press('Get started');
    await press('Skip practice');
    await choose('Steady balance');
    await press('Review');
    expectStep(2, 3);
    expect(button('Edit, Nickname, No nickname')).toBeTruthy();
    await press('Back');
    expect(screen.getByRole('radio', { name: 'Steady balance', checked: true })).toBeTruthy();
    await press('Review');

    await press('Edit, Schedule, Mon, Wed, Fri');
    expect(screen.queryByTestId('intake-progress')).toBeNull();
    await press('Today, Saturday, December 12, Open');
    expect(screen.getByText('Pick the workout you want to move first.')).toBeTruthy();
    await press(/^Monday, .+, 20 min$/);
    await press(/^Monday, .+, Cancel move$/);
    expect(screen.getByText('Kept Monday.')).toBeTruthy();
    await press(/^Monday, .+, 20 min$/);
    await press('Today, Saturday, December 12, Move here');
    expect(screen.getByText('Moved Monday to Saturday.')).toBeTruthy();
    await press('Edit, Time per workout, 20 min');
    await choose('35 min');
    await press('Done');
    expect(screen.getByText('105 min total')).toBeTruthy();
    await press(/^Wednesday, .+, 35 min$/);
    await press('Back');
    expect(button('Edit, Schedule, Sat, Wed, Fri')).toBeTruthy();
    expect(screen.getByText('5 movements and 11 sets')).toBeTruthy();

    await press('Continue as guest');
    expectStep(3, 3);
    expect(screen.getByText('First planned day · Sat, Dec 12')).toBeTruthy();
    await press('Set a weekly aim');
    await choose('Start with one');
    await press('Back');
    await press('Continue as guest');
    await press('Aim for 1 workout in the next seven days.');
    await choose('No aim');
    expect(screen.queryByText(/^Aim for 1 workout/)).toBeNull();
    await press('Go to Today');
    expect(screen.getByText('Steady on your feet')).toBeTruthy();
    expect(screen.getByText('Calf raise')).toBeTruthy();
    expect(screen.getByText('5 exercises, 11 sets')).toBeTruthy();
    expect(screen.getByText('0 workouts saved this week')).toBeTruthy();
  });

  test('Grove quick demo keeps the unit choice when switching setups and replaces weighted movements through the first set', async () => {
    await welcome('grove');
    expect(screen.getByText('Grow stronger at your pace.')).toBeTruthy();
    await press('Try a quick demo');
    expect(screen.getByText('Try a sample plan.')).toBeTruthy();
    expectStep(1, 2);
    await press('See workout');
    expectStep(2, 2);
    expect(button('Supported row, 2 sets of 8 reps, 15 lb')).toBeTruthy();
    await press('Back');
    await press('Edit, Equipment, Dumbbells · lb');
    expectChoice('Equipment', 'Dumbbells');
    expectChoice('Weight units', 'Pounds, lb');
    await choose('Kilograms, kg');
    expectChoice('Weight units', 'Kilograms, kg');
    expectChoice('Equipment', 'Dumbbells');
    await choose('Body weight only');
    expectChoice('Equipment', 'Body weight only');
    expect(screen.queryByLabelText('Weight units')).toBeNull();
    expect(screen.queryByText('Weight units')).toBeNull();
    await choose('Dumbbells');
    expectChoice('Weight units', 'Kilograms, kg');
    expect(screen.getByRole('radio', { name: 'Kilograms, kg', checked: true })).toBeTruthy();
    await choose('Body weight only');
    await press('Done');
    expect(button('Edit, Equipment, Body weight only')).toBeTruthy();
    await press('Edit, Work around, No preference');
    await choose('Knees');
    await press('Check movements');
    await press('Keep these movements');
    await press('See workout');
    expect(screen.queryByText('Supported row')).toBeNull();
    expect(screen.queryByText('Squat')).toBeNull();
    expect(button('Wall push-up, 3 sets of 8 reps, No added weight')).toBeTruthy();

    // The end of the setup lists the workout itself, so it starts from there.
    await press('Start workout');
    expect(screen.getByText('Wall push-up')).toBeTruthy();
    expect(screen.getByText('Set 1 of 3')).toBeTruthy();
    expect(button('8 reps')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Increase weight' })).toBeNull();
  });

  test('at double text size, a guest can skip the comparison and reach the preview without optional questions', async () => {
    jest.spyOn(Dimensions, 'get').mockReturnValue({ width: 375, height: 667, scale: 2, fontScale: 2 } as never);
    await welcome('grove');
    await press('Get started');
    await press('Confirm set');
    expect(screen.getByText('Squat · 8 reps')).toBeTruthy();
    await press('Set up my plan');
    await answer('Get stronger');
    await answer(/^Just starting,/);
    expect(screen.getByText('Squat · No added weight')).toBeTruthy();
    await answer('Full gym');
    await answer('2 days');
    await answer('10 min');
    await press('Continue');
    expectStep(7, 9);
    await press('Review choices');
    await press('Continue as guest');
    expectStep(9, 9);
    expect(screen.getByText('Today · Sat, Dec 12')).toBeTruthy();
    expect(screen.getByText('Tue, Dec 15')).toBeTruthy();
    await press('Squat, 2 sets of 6 reps, No added weight');
    expect(screen.getByText('Let your hips move back as you bend.')).toBeTruthy();
    expect(button('Start workout')).toBeTruthy();
    expect(button('Go to Today')).toBeTruthy();
  });

  test('pausing at movement review prevents starting even from the Workout tab until preferences change', async () => {
    await welcome('grove');
    await press('Get started');
    await press('Skip practice');
    await press('Review');
    await press('Edit, Work around, No preference');
    await choose('Back');
    await press('Check movements');
    await press('Pause training instead');
    await press('Keep training paused');
    expectStep(2, 3, 'Your plan');
    expect(screen.queryByRole('button', { name: 'Start workout' })).toBeNull();
    await press('Continue as guest');
    expect(screen.getByText('Training is paused.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Start workout' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Set a weekly aim' })).toBeNull();
    await press('Go to Today');
    expect(screen.getByText('Training is paused')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Start workout' })).toBeNull();

    await fireEvent.press(screen.getByRole('tab', { name: 'Workout' }));
    expect(screen.queryByRole('button', { name: 'Confirm set' })).toBeNull();
    await press('Edit, Work around, Pause training for now');
    await choose('No preference');
    await press('Done');
    await press('Done');
    await startFromReady();
    expect(screen.getByText('0 of 7 sets done')).toBeTruthy();
    expect(button('Confirm set')).toBeTruthy();
  });
});
