import React from 'react';
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo, Dimensions } from 'react-native';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react-native';
import { CoreLab } from '../../src/coreLab';
import { example, makePlan, starter } from '../../src/coreLab/demoStore';
import { grove } from '../../src/coreLab/grove';
import type { Visit } from '../../src/coreLab/launch';
import { Progress } from '../../src/coreLab/progress';
import * as motion from '../../src/features/shared/motion';

const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }));
const open = (at: Visit, still = true, mode: 'basic' | 'advanced' = 'basic') =>
  render(<CoreLab launch={{ edition: 'grove', at, still, mode }} />);
const flowers = () => screen.getAllByRole('button', { name: /^\w+ \d+, 2026, .+, \d+ reps/ });
const chosen = () => flowers().filter(flower => flower.props.accessibilityState.selected);

beforeEach(() => {
  jest.useFakeTimers({ now: new Date(2026, 11, 7, 12) });
  jest.spyOn(Dimensions, 'get').mockReturnValue({ width: 393, height: 852, scale: 2, fontScale: 1 } as never);
  jest.spyOn(motion, 'haptic').mockImplementation(() => undefined);
  jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined);
});

afterEach(async () => {
  await cleanup();
  jest.useRealTimers();
});

test.each([true, false])('every workout is a flower with its own number, and one tap chooses it (reduced motion: %s)', async still => {
  await open('progress', still);
  const bed = flowers();
  expect(bed.length).toBeGreaterThan(2);
  for (const flower of bed) {
    const reps = /(\d+) reps/.exec(flower.props.accessibilityLabel)![1];
    expect(within(flower).getByText(reps)).toBeTruthy();
  }
  // The latest workout is chosen first. Choosing another moves the choice and the words above the chart.
  expect(chosen()).toHaveLength(1);
  expect(chosen()[0].props.accessibilityLabel).toBe(bed.at(-1)!.props.accessibilityLabel);
  const first = bed[0].props.accessibilityLabel;
  await fireEvent.press(bed[0]);
  expect(chosen().map(flower => flower.props.accessibilityLabel)).toEqual([first]);
  expect(screen.getByLabelText(new RegExp(`^Squat, Body weight\\. Most reps in one set on ${first.split(', ')[0]} at `))).toBeTruthy();
});

test('changing the exercise or the page swaps the whole bed, and Values lists the same workouts', async () => {
  await open('progress');
  const squats = flowers().map(flower => flower.props.accessibilityLabel);
  await press('Older workouts');
  const older = flowers().map(flower => flower.props.accessibilityLabel);
  expect(older.some(label => squats.includes(label))).toBe(false);
  expect(chosen()[0].props.accessibilityLabel).toBe(older.at(-1));
  await press('Show values');
  expect(screen.getByRole('button', { name: new RegExp(`^${older[1]}`) })).toBeTruthy();
  await press('Show chart');
  await press('Choose movement and weight. Squat, Body weight');
  await press(/^Glute bridge, Body weight, \d+ workouts$/);
  expect(screen.queryByText('All saved movements and weights')).toBeNull();
  expect(screen.getByLabelText(/^Glute bridge, Body weight\. Most reps/)).toBeTruthy();
  expect(chosen()).toHaveLength(1);
  // A movement with nothing in this period says so, and comes back with its flowers over all time.
  await press('Choose movement and weight. Glute bridge, Body weight');
  await press(/^Supported row, 10 lb, \d+ workouts$/);
  expect(screen.getByText('No sets for this movement and weight in this period.')).toBeTruthy();
  await press('Show all time');
  expect(chosen()).toHaveLength(1);
});

test('a history row says little when closed and shows its sets side by side when open', async () => {
  await open('progress');
  await press('History');
  const row = () => screen.getByRole('button', { name: /^Saturday, December 5, 2026, 9:15 AM, Full-body strength, 7 sets · / });
  expect(within(row()).getByText('Sat')).toBeTruthy();
  expect(within(row()).getByText('5')).toBeTruthy();
  expect(within(row()).getByText(/^7 sets · [\d,]+ lb$/)).toBeTruthy();
  // The time and length wait inside.
  expect(within(row()).queryByText(/9:15 AM|min/)).toBeNull();
  expect(screen.queryByText('Supported row')).toBeNull();
  await fireEvent.press(row());
  expect(row().props.accessibilityState.expanded).toBe(true);
  expect(screen.getByText('Supported row')).toBeTruthy();
  expect(screen.getByLabelText('Set 1, 7 reps, 15 lb')).toBeTruthy();
  expect(screen.getAllByLabelText('Set 3, 7 reps, Body weight')).toHaveLength(1);
  expect(screen.getByText(/^9:15 AM · \d+ min$/)).toBeTruthy();
  await fireEvent.press(row());
  expect(screen.queryByText('Supported row')).toBeNull();
});

test('history marks partial workouts, keeps months and pages, and adds the heaviest set in Advanced', async () => {
  await open('progress', true, 'advanced');
  await press('History');
  await fireEvent.press(screen.getByRole('radio', { name: 'All time' }));
  expect(screen.getByText('December')).toBeTruthy();
  expect(screen.getByText('November')).toBeTruthy();
  const rows = () => screen.getAllByTestId(/^history-/).length;
  expect(rows()).toBe(8);
  expect(screen.getByText('Partial · 2 of 11 sets')).toBeTruthy();
  await press('Show older workouts');
  expect(rows()).toBe(15);
  expect(screen.queryByRole('button', { name: 'Show older workouts' })).toBeNull();
  await press(/ · Partial, 2 sets · /);
  // Two of three squats were done. The third stays a closed bud.
  expect(screen.getByLabelText('Set 3, not done')).toBeTruthy();
  await press(/^Saturday, December 5, 2026, /);
  expect(screen.getByText(/^Heaviest set 15 lb × \d+$/)).toBeTruthy();
});

test('View workout after a recap opens history with that workout expanded, and its recap is one tap away', async () => {
  await open('recap');
  await press('View workout');
  await act(async () => { jest.advanceTimersByTime(1000); });
  expect(screen.getByRole('button', { name: /^Monday, December 7, 2026, .+, Full-body strength, /, expanded: true })).toBeTruthy();
  expect(screen.getByLabelText('Set 3, 8 reps, Body weight')).toBeTruthy();
  await press('View recap');
  expect(screen.queryByText('Workout history')).toBeNull();
});

test('a movement done once grows one flower for each of its sets', async () => {
  const plan = makePlan(starter);
  await render(<Progress design={grove} reduced profile={starter} plan={plan} history={[example(starter, Date.now())]}
    openRecap={() => undefined} start={() => undefined} back={() => undefined} />);
  expect(screen.queryByRole('button', { name: 'Show values' })).toBeNull();
  expect(screen.getAllByLabelText(/^Set \d, 8 reps, Body weight$/).map(flower => flower.props.accessibilityLabel))
    .toEqual(['Set 1, 8 reps, Body weight', 'Set 2, 8 reps, Body weight', 'Set 3, 8 reps, Body weight']);
});
