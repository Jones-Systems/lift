import React from 'react';
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo, Dimensions } from 'react-native';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react-native';
import { CoreLab } from '../../src/coreLab';
import { liftedKg, sampleHistory } from '../../src/coreLab/demoStore';
import { weightLabels, type Series } from '../../src/coreLab/progress/model';
import { KG_PER_LB } from '../../src/features/training/model';
import * as motion from '../../src/features/shared/motion';

const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }));
const tab = (name: string) => fireEvent.press(screen.getByRole('tab', { name }));
const advance = (seconds: number) => act(async () => { jest.advanceTimersByTime(seconds * 1000); });

function expectSets(now: number, max: number) {
  expect(screen.getByRole('progressbar', { name: 'Confirmed sets', value: { min: 0, now, max } })).toBeTruthy();
}

beforeEach(() => {
  const mondayNoon = new Date(2026, 11, 7, 12);
  jest.useFakeTimers({ now: mondayNoon });
  jest.spyOn(motion, 'haptic').mockImplementation(() => undefined);
  jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined);
});

afterEach(async () => {
  await cleanup();
  jest.useRealTimers();
});

test.each(['dawn','pace','grove'] as const)('%s ignores a burst across Confirm, Skip rest and the first set of a different movement', async edition => {
  await render(<CoreLab launch={{ edition, at: 'workout', still: true }} />);
  for (let i = 0; i < 2; i++) {
    await press('Confirm set');
    await advance(1);
    await press('Skip rest');
    await advance(1);
  }
  await press('Finish');
  await press('Keep going');
  expectSets(2, 7);
  await press('Confirm set');
  // A triple tap lands on whichever action is occupying the same position.
  for (let i = 0; i < 2; i++) {
    await advance(0.08);
    await press(/^(Skip rest|Confirm set)$/);
  }
  expectSets(3, 7);
  expect(screen.getByLabelText('Rest, 90 seconds left')).toBeTruthy();
  await advance(1);
  await press('Skip rest');
  await press('Confirm set'); // a double tap on Skip must not log a set either
  expectSets(3, 7);
  await press('Finish');
  await press('Save workout');
  // View workout lands in history with this workout's sets already showing.
  await press('View workout');
  expect(screen.getByText('Workout history')).toBeTruthy();
  expect(screen.getByRole('button', { name: /, Full-body strength · Partial, 3 sets · /, expanded: true })).toBeTruthy();
});

test('the chosen unit survives a partial save, direct resume and review', async () => {
  await render(<CoreLab launch={{ edition: 'dawn', at: 'workout', still: true }} />);
  for (let i = 0; i < 3; i++) {
    await press('Confirm set');
    await advance(1);
    await press('Skip rest');
    await advance(1);
  }
  await press('Weight in lb. Switch to kg');
  await press('Increase weight');
  await press('Confirm set');
  await press('Finish');
  await press('Save workout');
  await press('Done');
  await press('Resume workout');
  expectSets(4, 7);
  // The 15 lb row reads 7 kg after the switch, and one step up is 7.5 kg.
  expect(screen.getByRole('button', { name: 'Weight, 7.5 kg' })).toBeTruthy();
  await press('Finish');
  expect(screen.getByText('8 reps at 7.5 kg')).toBeTruthy();
});

test('Dawn corrects an undone set, holds rest through pause and review, and resumes an unsaved workout from Today', async () => {
  await render(<CoreLab launch={{ edition: 'dawn', at: 'today', still: true }} />);
  await press('Start workout');
  await press('Finish');
  expect(screen.getByRole('button', { name: 'Save workout', disabled: true })).toBeTruthy();
  await press('Keep going');

  await press('Increase reps');
  await press('Confirm set');
  expectSets(1, 7);
  expect(screen.getByText('9 reps, body weight')).toBeTruthy();
  await press('Undo');
  expectSets(0, 7);
  expect(screen.queryByRole('button', { name: 'Skip rest' })).toBeNull();
  await press('9 reps');
  expect(screen.getByText('Squat')).toBeTruthy();
  expect(screen.getByLabelText('Squat demonstration')).toBeTruthy();
  expect(screen.getByText('Set 1 of 3')).toBeTruthy();
  expect(screen.getByText('Target  8 reps, body weight')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Confirm set' })).toBeNull();
  await fireEvent.changeText(screen.getByLabelText('Reps'), '0');
  expect(screen.getByRole('button', { name: 'Done', disabled: true })).toBeTruthy();
  await fireEvent.changeText(screen.getByLabelText('Reps'), '10');
  expect(screen.getByDisplayValue('10')).toBeTruthy();
  expectSets(0, 7);
  await press('Done');
  await press('Confirm set');

  expect(screen.getByLabelText('Rest, 90 seconds left')).toBeTruthy();
  await advance(5);
  await press('Pause rest');
  await press('Subtract 15 seconds');
  await advance(10);
  expect(screen.getByLabelText('Rest paused, 70 seconds left')).toBeTruthy();
  await press('Resume rest');
  await press('Pause workout');
  await press('Finish');
  expect(screen.getByText('10 reps, body weight')).toBeTruthy();
  await press('Back');
  expect(screen.getByText('Workout paused')).toBeTruthy();
  await advance(20);
  await press('Resume workout');
  expect(screen.getByLabelText('Rest, 70 seconds left')).toBeTruthy();
  await advance(70);
  expect(screen.getByText('Rest complete')).toBeTruthy();
  await press('Start next set');
  expect(screen.getByText('Set 2 of 3')).toBeTruthy();
  expect(screen.getByText('Target  8 reps, body weight')).toBeTruthy();
  expect(screen.getByText('Copied from set 1 · 10 reps, body weight')).toBeTruthy();
  expect(screen.getByRole('button', { name: '10 reps' })).toBeTruthy();
  await press('10 reps');
  await fireEvent.changeText(screen.getByLabelText('Reps'), '9');
  expect(screen.getByText('Set 1 · 10 reps, body weight')).toBeTruthy();
  expect(screen.getByText('Target  8 reps, body weight')).toBeTruthy();
  await press('Cancel');
  expect(screen.getByRole('button', { name: '10 reps' })).toBeTruthy();

  await press('Pause workout');
  await press('Leave for now');
  expect(screen.getByText('1 of 7 sets logged')).toBeTruthy();
  await tab('Progress');
  expect(screen.getByText('No workouts saved this week.')).toBeTruthy();
  await tab('Today');
  await press('Resume workout');
  expectSets(1, 7);
  await press('Decrease reps');
  await press('Confirm set');
  await press('Finish');
  expect(screen.getByText('Finish early?')).toBeTruthy();
  await press('Save workout');
  expect(screen.getByText('Full-body strength · Partial workout')).toBeTruthy();
  expect(screen.getByLabelText('19 reps')).toBeTruthy();
  await press('This week');
  expect(screen.getByText('1 workout saved · 2 sets')).toBeTruthy();
});

test('Pace reopens a partial from history and replaces it with one complete workout including the corrected load', async () => {
  await render(<CoreLab launch={{ edition: 'pace', at: 'quick', still: true }} />);
  await press('See workout');
  await press('Go to Today');
  await tab('Progress');
  expect(screen.getByText('Start with one set.')).toBeTruthy();
  await tab('Plan');
  await press('10 min');
  await press('Start workout');
  await advance(7);
  await press('Increase reps');
  await press('Confirm set');
  await press('Finish');
  expect(screen.getByText(/^1 of 3 sets confirmed in 0:07\./)).toBeTruthy();
  await press('Save workout');
  expect(screen.getByText('Workout saved')).toBeTruthy();
  expect(screen.getByLabelText('9 reps in total')).toBeTruthy();
  await press('This week');
  expect(screen.getByText('1 workout saved · 1 set')).toBeTruthy();
  await press('History');
  expect(screen.getByText('1 workout saved')).toBeTruthy();
  await press(/, Full-body strength · Partial, 1 set · 7 sec$/);
  expect(screen.getByLabelText('Set 1, 9 reps, Body weight')).toBeTruthy();
  await press('View recap');
  await advance(60);
  await press('Resume workout');
  expectSets(1, 3);
  expect(screen.getByText('Set 2 of 2')).toBeTruthy();
  await press('Decrease reps');
  await press('Confirm set');
  await advance(0.5);
  await press('Skip rest');
  expect(screen.getByText('Supported row')).toBeTruthy();
  await advance(5);
  await press('Confirm set');
  expect(screen.getByText('All sets confirmed')).toBeTruthy();
  await press('Review workout');
  await press('Undo last set');
  expectSets(2, 3);
  // The weight opens the wheel. Typing an exact number stays one tap away.
  await press('Weight, 15 lb');
  expect(screen.getByTestId('weight-wheel')).toBeTruthy();
  expect(screen.getByRole('adjustable', { name: 'Weight in lb', value: { text: '15 lb' } })).toBeTruthy();
  await press('Type a number');
  expect(screen.queryByTestId('weight-wheel')).toBeNull();
  expect(screen.getByText('Supported row')).toBeTruthy();
  expect(screen.getByText('Target  8 reps at 15 lb')).toBeTruthy();
  expect(screen.getByText('8 reps')).toBeTruthy();
  await fireEvent.changeText(screen.getByLabelText('Weight in lb'), '12.5');
  await press('Cancel');
  expect(screen.getByRole('button', { name: 'Weight, 15 lb' })).toBeTruthy();
  await press('Increase weight');
  await press('Confirm set');
  await press('Review workout');
  expect(screen.getByText('Finish workout?')).toBeTruthy();
  expect(screen.getByText('8 reps at 16 lb')).toBeTruthy();
  await press('Save workout');

  expect(screen.getByText('Workout complete')).toBeTruthy();
  expect(screen.getByLabelText('25 reps in total')).toBeTruthy();
  expect(screen.getByText('1 workout saved this week')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Resume workout' })).toBeNull();
  await press('This week');
  expect(screen.getByText('1 workout saved · 3 sets')).toBeTruthy();
  expect(screen.getByLabelText('Last workout, Mon, Dec 7, 128 lb')).toBeTruthy();
  expect(screen.getByText('2 sets · 9, 8 reps')).toBeTruthy();
  await press('Choose movement and weight. Squat, Body weight');
  await press('Supported row, 16 lb, 1 workout');
  expect(screen.getByText('One set · 16 lb')).toBeTruthy();
  await press('History');
  expect(screen.getByText('1 workout saved')).toBeTruthy();
  expect(screen.getByText('3 sets · 128 lb lifted · 12 sec active')).toBeTruthy();
  expect(screen.queryByRole('button', { name: /Partial/ })).toBeNull();
  await press(/^Monday, December 7, 2026, .+, Full-body strength, 3 sets · 128 lb · 12 sec$/);
  expect(screen.getByLabelText('Set 1, 8 reps, 16 lb')).toBeTruthy();
  await press('View recap');
  expect(screen.getByText('Workout complete')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Resume workout' })).toBeNull();
});

test('Grove protects a different workout in progress when an earlier partial is opened from Progress', async () => {
  await render(<CoreLab launch={{ edition: 'grove', at: 'partial', still: true }} />);
  expect(screen.getByLabelText('2 of 7 sets')).toBeTruthy();
  await press('Done');
  await advance(60);
  await press('Start another');
  // The Ready page names the workout first. Nothing has started yet.
  expect(screen.queryByRole('button', { name: 'Confirm set' })).toBeNull();
  await advance(1);
  await press('Start workout');
  await advance(1);
  await press('Increase reps');
  await press('Confirm set');
  await press('Back');
  await tab('Progress');
  expect(screen.getByText('1 workout saved · 2 sets')).toBeTruthy();
  await press(/^View workout, .+, partial$/);
  expect(screen.getByText('2 of 7 sets recorded')).toBeTruthy();
  await press('View recap');
  await press('Resume workout');
  expect(screen.getByText('A workout is already open.')).toBeTruthy();
  await press('Go back');
  expect(screen.getByLabelText('16 reps')).toBeTruthy();
  await press('Resume workout');
  await press('Resume current workout');
  expectSets(1, 7);
  expect(screen.getByRole('button', { name: '9 reps' })).toBeTruthy();
  await press('Finish');
  await press('Save workout');
  expect(screen.getByLabelText('9 reps')).toBeTruthy();
  await press('This week');
  expect(screen.getByText('2 workouts saved · 3 sets')).toBeTruthy();
  expect(screen.getByLabelText(/, today\. 2 workouts saved\.$/)).toBeTruthy();
  await press(/, 8 reps, partial workout$/);
  await press(/^View workout, .+, partial$/);
  expect(screen.getByText('2 of 7 sets recorded')).toBeTruthy();
  expect(screen.getByLabelText('Set 2, 8 reps, Body weight')).toBeTruthy();
});

test.each(['dawn', 'pace', 'grove'] as const)('%s edges the rest dock only while the break scrolls beneath it', async edition => {
  await render(<CoreLab launch={{ edition, at: 'workout', still: true }} />);
  await press('Confirm set');
  const dock = () => within(screen.getByTestId('workout-actions'));
  const edge = () => dock().queryByTestId('dock-edge', { includeHiddenElements: true });
  const page = screen.getByTestId('workout-break');
  await fireEvent(page, 'layout', { nativeEvent: { layout: { width: 320, height: 300 } } });
  await fireEvent(page, 'contentSizeChange', 320, 300);
  expect(edge()).toBeNull();
  await fireEvent(page, 'contentSizeChange', 320, 520);
  // The fade and hairline take no touches and stay out of the accessibility tree.
  expect(edge()?.props).toMatchObject({ pointerEvents: 'none', accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' });
  expect(dock().getByRole('button', { name: 'Skip rest' })).toBeTruthy();
  await fireEvent.scroll(page, { nativeEvent: { contentOffset: { x: 0, y: 220 } } });
  expect(edge()).toBeNull();
  await fireEvent.scroll(page, { nativeEvent: { contentOffset: { x: 0, y: 120 } } });
  expect(edge()).not.toBeNull();
});

test('leaving a workout keeps the next draft without crediting that set', async () => {
  jest.spyOn(Dimensions, 'get').mockReturnValue({ width: 320, height: 526, scale: 2, fontScale: 1 } as never);
  await render(<CoreLab launch={{ edition: 'grove', at: 'workout', still: true }} />);
  await press('Increase reps');
  await press('Confirm set');
  expect(within(screen.getByTestId('workout-rest-dial')).getByText('1:30')).toBeTruthy();
  await advance(0.5);
  await press('Skip rest');
  await press('Increase reps');
  await press('Pause workout');
  const actions = within(screen.getByTestId('workout-actions'));
  expect(actions.getByRole('button', { name: 'Leave for now' })).toBeTruthy();
  await fireEvent.press(actions.getByRole('button', { name: 'Resume workout' }));
  await press('Back');
  await press('Resume workout');
  expectSets(1, 7);
  expect(screen.getByText('Set 1 · 9 reps, body weight')).toBeTruthy();
  expect(screen.queryByText(/Copied from/)).toBeNull();
  expect(screen.getByRole('button', { name: '10 reps' })).toBeTruthy();
  await press('Finish');
  await press('Save workout');
  expect(screen.getByLabelText('9 reps')).toBeTruthy();
});

test('compact double text keeps the movement and editable values together ahead of copied history', async () => {
  jest.spyOn(Dimensions, 'get').mockReturnValue({ width: 320, height: 520, scale: 2, fontScale: 2 } as never);
  await render(<CoreLab launch={{ edition: 'dawn', at: 'partial', still: true }} />);
  await press('Resume workout');
  const nextSet = async () => {
    await press('Confirm set');
    await advance(1);
    await press('Skip rest');
    await advance(1);
  };
  await nextSet();
  await nextSet();
  const exercise = () => within(screen.getByTestId('workout-exercise'));
  const row = exercise();
  expect(row.getByText('Supported row')).toBeTruthy();
  expect(row.getByRole('button', { name: '8 reps' })).toBeTruthy();
  expect(row.getByRole('button', { name: 'Weight, 15 lb' })).toBeTruthy();
  await press('Weight in lb. Switch to kg');
  for (const weight of ['7.5', '8']) {
    await press('Increase weight');
    expect(exercise().getByRole('button', { name: `Weight, ${weight} kg` })).toBeTruthy();
  }
  await nextSet();
  await nextSet();
  const bridge = exercise();
  expect(bridge.getByText('Glute bridge')).toBeTruthy();
  expect(bridge.getByText('Set 2 of 2')).toBeTruthy();
  expect(bridge.getByText('Copied from set 1 · 8 reps, body weight')).toBeTruthy();
  expect(bridge.getByText('6 of 7 sets')).toBeTruthy();
  expect(bridge.getAllByRole('button').slice(0, 4).map(button => button.props.accessibilityLabel))
    .toEqual(['Decrease reps', '8 reps', 'Increase reps', 'Undo']);
  expect(bridge.queryByRole('button', { name: 'Confirm set' })).toBeNull();
  await press('8 reps');
  await fireEvent.changeText(exercise().getByLabelText('Reps'), '10');
  await press('Done');
  expect(exercise().getByRole('button', { name: '10 reps' })).toBeTruthy();
  await press('Confirm set');
  expectSets(7, 7);
});

test.each(['dawn', 'pace', 'grove'] as const)('%s puts the running and paused clock outside the dial at double text size', async edition => {
  jest.spyOn(Dimensions, 'get').mockReturnValue({ width: 375, height: 580, scale: 2, fontScale: 2 } as never);
  await render(<CoreLab launch={{ edition, at: 'workout', still: true }} />);
  await press('Confirm set');
  await advance(4);
  const expectClock = (label: string, time: string) => {
    const timer = within(screen.getByLabelText(label));
    expect(timer.getByText(time)).toBeTruthy();
    expect(within(timer.getByTestId('workout-rest-dial')).queryByText(time)).toBeNull();
  };
  expectClock('Rest, 86 seconds left', '1:26');
  await press('Pause rest');
  await advance(4);
  expectClock('Rest paused, 86 seconds left', '1:26');
  await press('Add 15 seconds');
  expectClock('Rest paused, 101 seconds left', '1:41');
  await press('Resume rest');
  await advance(3);
  expectClock('Rest, 98 seconds left', '1:38');
});

for (const edition of ['dawn', 'pace', 'grove'] as const) {
  test(edition + ' resumes a saved partial directly from Today and credits one workout', async () => {
    await render(<CoreLab launch={{ edition, at: 'partial', still: true }} />);
    await press('Done');
    expect(screen.getByRole('button', { name: 'View recap' })).toBeTruthy();
    await press('Resume workout');
    expectSets(2, 7);
    await press('Confirm set');
    await press('Finish');
    await press('Save workout');
    await press('This week');
    expect(screen.getByText('1 workout saved · 3 sets')).toBeTruthy();
  });
}

const lb = (label: string) => Number(/([\d,]+) lb(?:, \d+ workouts)?$/.exec(label)?.[1].replaceAll(',', ''));
const range = (name: string) => fireEvent.press(screen.getByRole('radio', { name }));
const rowValue = (prefix: string) => lb(screen.getByLabelText(new RegExp('^' + prefix + ', ')).props.accessibilityLabel);

test('Progress leads with weight lifted by period and never repeats the same total twice', async () => {
  await render(<CoreLab launch={{ edition: 'pace', at: 'progress', still: true }} />);
  const headline = screen.getByLabelText(/^Total weight lifted in the last 4 weeks, /);
  expect(headline.props.accessibilityLabel).toMatch(/^Total weight lifted in the last 4 weeks, [\d,]+ lb, 8 workouts$/);
  expect(screen.getByText('8 workouts in the last 4 weeks')).toBeTruthy();
  const last = rowValue('Last workout, Sat, Dec 5');
  const month = rowValue('This month, December');
  // Every sample workout is from this year, so This year carries the all-time span and All time has no row.
  const all = rowValue('This year, 2026 · Since Oct 12');
  expect(screen.queryByLabelText(/^All time, /)).toBeNull();
  expect(last).toBeGreaterThan(0);
  expect(month).toBeGreaterThan(last);
  expect(all).toBeGreaterThan(month);
  expect(lb(headline.props.accessibilityLabel)).toBeLessThan(all);
  // Trends belong to Advanced.
  expect(screen.queryByLabelText(/^Heaviest set, /)).toBeNull();
  expect(screen.queryByLabelText(/^Body weight, /)).toBeNull();

  await range('All time');
  expect(screen.getByLabelText(`Total weight lifted in all time, ${all.toLocaleString('en-US')} lb, 15 workouts`)).toBeTruthy();
  expect(screen.getByText('15 workouts since Oct 12')).toBeTruthy();
  expect(screen.queryByLabelText(/^All time, /)).toBeNull();
  expect(screen.queryByLabelText(/^This year, /)).toBeNull();
  expect(screen.getByLabelText(/^This month, December, /)).toBeTruthy();
});

test('Progress keeps This year and All time apart once the workouts span two calendar years', async () => {
  // In mid-February the sample history reaches back to mid-December, across the turn of the year.
  const now = new Date(2027, 1, 10, 12);
  jest.setSystemTime(now);
  const history = sampleHistory(now.getTime());
  const pounds = (workouts: typeof history) => Math.round(workouts.reduce((sum, workout) => sum + liftedKg(workout), 0) / KG_PER_LB);
  const thisYear = history.filter(workout => new Date(workout.savedAt!).getFullYear() === 2027);
  const thisMonth = thisYear.filter(workout => new Date(workout.savedAt!).getMonth() === 1);
  expect([thisMonth.length, thisYear.length, history.length]).toEqual([4, 12, 15]);

  await render(<CoreLab launch={{ edition: 'dawn', at: 'progress', still: true }} />);
  const month = rowValue('This month, February');
  // This year reads only 2027, without the all-time span it carries when every workout falls in one year.
  const year = rowValue('This year, 2027');
  const all = rowValue('All time, Since Dec 16, 2026');
  expect([month, year, all]).toEqual([pounds(thisMonth), pounds(thisYear), pounds(history)]);
  expect(month).toBeGreaterThan(0);
  expect(year).toBeGreaterThan(month);
  expect(all).toBeGreaterThan(year);
  expect(screen.queryByLabelText(/^This year, 2027 · /)).toBeNull();

  // With All time as the headline, This year keeps its own row and All time is not repeated below.
  await range('All time');
  expect(screen.getByLabelText(`Total weight lifted in all time, ${all.toLocaleString('en-US')} lb, 15 workouts`)).toBeTruthy();
  expect(screen.getByText('15 workouts since Dec 16, 2026')).toBeTruthy();
  expect(rowValue('This year, 2027')).toBe(year);
  expect(screen.queryByLabelText(/^All time, /)).toBeNull();
});

test('Advanced adds the heaviest set and body weight over the chosen period', async () => {
  await render(<CoreLab launch={{ edition: 'grove', at: 'progress', still: true, mode: 'advanced' }} />);
  expect(screen.getByLabelText(/^Heaviest set, 15 lb × \d+, .+ · Dec 5\. Steady at 15 lb across \d+ workouts\.$/)).toBeTruthy();
  expect(screen.getByLabelText('Body weight, 172.2 lb, Dec 6. 1.1 lb lower than on Nov 17.')).toBeTruthy();
  await range('All time');
  // Four weeks back the same movements were one 5 lb dumbbell size lighter. The trend draws the latest 12 weighted workouts.
  expect(screen.getByLabelText(/^Heaviest set, 15 lb × \d+, .+ · Dec 5\. 10 lb on Oct 25, 15 lb on Dec 5\.$/)).toBeTruthy();
  await press('History');
  expect(screen.getByRole('button', {
    name: /^Saturday, December 5, 2026, 9:15 AM, Full-body strength, \d+ sets · [\d,]+ lb · \d+ min \d+ sec, Heaviest set 15 lb × \d+$/,
  })).toBeTruthy();
});

test('Progress weights read in half units and gain a digit only to tell two weights apart', () => {
  const labels = (unit: 'lb' | 'kg', ...kg: number[]) => {
    const weight = weightLabels(kg.map(value => ({ kg: value }) as Series), unit);
    return kg.map(value => weight(value));
  };
  // 15 lb and 10 lb dumbbells round-trip exactly, and a converted 5 kg reads 11 lb, never 11.02 lb.
  expect(labels('lb', 6.804, 4.536, 5, 0)).toEqual(['15 lb', '10 lb', '11 lb', 'Body weight']);
  expect(weightLabels([{ kg: 0 } as Series], 'lb')(0, true)).toBe('No added weight');
  expect(labels('lb', 5, 5.1)).toEqual(['11 lb', '11.2 lb']);
  expect(labels('kg', 6.804, 7)).toEqual(['6.8 kg', '7 kg']);
  expect(labels('lb', 0.1)).toEqual(['0.2 lb']);
});

test('Reschedule moves the open workout with its logged set, and a failed change keeps the choice beside Retry', async () => {
  await render(<CoreLab launch={{ edition: 'dawn', at: 'today', still: true, fault: 'save' }} />);
  await press('Start workout');
  await press('Confirm set');
  await press('Back');
  await press('Reschedule');
  expect(screen.getByText('Your logged set stays with this workout.')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Save', disabled: true })).toBeTruthy();
  await fireEvent.press(screen.getByRole('radio', { name: 'Tuesday, December 8' }));
  await fireEvent.press(screen.getByRole('radio', { name: 'Evening' }));
  await fireEvent.press(screen.getByRole('radio', { name: '6:30 PM' }));
  await press('Save');

  // The rehearsed failure: nothing moved, the choice is still selected and Retry sits beside Cancel.
  expect(screen.getByTestId('reschedule-failed')).toBeTruthy();
  expect(screen.getByText('Still set for Today. Your new choice is still selected.')).toBeTruthy();
  expect(screen.getByRole('radio', { name: 'Tuesday, December 8', checked: true })).toBeTruthy();
  expect(screen.getByRole('radio', { name: '6:30 PM', checked: true })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Cancel' })).toBeTruthy();
  await press('Retry');

  expect(screen.queryByTestId('reschedule')).toBeNull();
  const notice = within(screen.getByTestId('studio-notice'));
  expect(notice.getByText('Moved to Tomorrow · 6:30 PM')).toBeTruthy();
  expect(notice.getByText('1 logged set kept with this workout.')).toBeTruthy();
  // Today repeats the new time beside the workout's facts.
  expect(screen.getAllByText('Moved to Tomorrow · 6:30 PM')).toHaveLength(2);
  await press('Dismiss');
  expect(screen.queryByTestId('studio-notice')).toBeNull();
  await press('Resume workout');
  expectSets(1, 7);
});

test.each(['dawn', 'pace', 'grove'] as const)('%s keeps every confirmed set when a save fails and saves once on Retry', async edition => {
  await render(<CoreLab launch={{ edition, at: 'workout', still: true, fault: 'save' }} />);
  await press('Confirm set');
  await press('Finish');
  await press('Save workout');
  expect(screen.getByTestId('workout-save-failed')).toBeTruthy();
  expect(screen.getByText('Your confirmed set is still here. Nothing was lost.')).toBeTruthy();
  expect(screen.getByText(/^1 of 7 sets confirmed in /)).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Save workout' })).toBeNull();
  await press('Retry save');
  await press('View workout');
  // One save, not two: today holds a single workout in history.
  expect(screen.getAllByRole('button', { name: /^Monday, December 7, 2026, / })).toHaveLength(1);
  expect(screen.getByRole('button', { name: /, Full-body strength · Partial, 1 set · /, expanded: true })).toBeTruthy();
});

test('Grove celebrates the last set and saves from there, and the tap that logged it never saves', async () => {
  await render(<CoreLab launch={{ edition: 'grove', at: 'workout', still: true }} />);
  expect(screen.getByLabelText('Weight, body weight')).toBeTruthy();
  for (let i = 0; i < 6; i++) {
    await press('Confirm set');
    await advance(1);
    await press('Skip rest');
    await advance(1);
  }
  await press('Confirm set');
  expectSets(7, 7);
  expect(screen.getByText('You did it!')).toBeTruthy();
  // One flower for each logged set, across the workout's three exercises.
  expect(screen.getAllByLabelText(/^Set \d, 8 reps, /)).toHaveLength(7);
  await advance(0.1);
  await press('Save workout'); // the second half of a double tap on Confirm
  expect(screen.getByText('You did it!')).toBeTruthy();
  await advance(1);
  await press('Undo');
  expectSets(6, 7);
  await press('Confirm set');
  await advance(1);
  await press('Save workout');
  expect(screen.getByText(/^Workout complete/)).toBeTruthy();
});

test('Grove keeps a finished workout on its celebration when the save fails, then saves on retry', async () => {
  await render(<CoreLab launch={{ edition: 'grove', at: 'workout', still: true, fault: 'save' }} />);
  for (let i = 0; i < 6; i++) {
    await press('Confirm set');
    await advance(1);
    await press('Skip rest');
    await advance(1);
  }
  await press('Confirm set');
  await advance(1);
  await press('Save workout');
  expect(screen.getByTestId('workout-save-failed')).toBeTruthy();
  await advance(1);
  await press('Retry save');
  expect(screen.getByText(/^Workout complete/)).toBeTruthy();
});
