// "How long have you got?" (gallery page flow-to1): choosing a time, changing your mind, checking the list, starting, and
// running short of time part way through.
import React from 'react';
import { afterEach, describe, expect, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { FlowTO1 } from '../../src/features/flows/to1';
import { current, doneCount, kept, minutesLeft, planOf, reducer, START, stateFor, STATES, SUGGESTED, TIMES, total, totalOf, type Action, type State } from '../../src/features/flows/to1/model';

afterEach(async () => { await cleanup(); });
const T0 = Date.UTC(2026, 9, 6, 9), run = (s: State, ...actions: Action[]) => actions.reduce(reducer, s);
const press = (id: string) => fireEvent.press(screen.getByTestId(`to1-${id}`));

describe('the plan', () => {
  test('every suggestion takes exactly the time you said', () => {
    for (const time of TIMES) expect(total(SUGGESTED[time], time)).toBe(time);
  });

  test('adding a movement back goes over; fitting trims the others and spares it; undo returns it', () => {
    const over = run(START, { type: 'time', time: 30 }, { type: 'in', row: 'lunge' }), fitted = run(over, { type: 'fit' });
    expect(totalOf(over)).toBe(36);
    expect(totalOf(fitted)).toBeLessThanOrEqual(30);
    expect(planOf(fitted).find((l) => l.row === 'lunge')?.sets).toBe(2);
    expect(planOf(run(fitted, { type: 'undo' }))).toEqual(planOf(over));
  });

  test('each length keeps its own changes', () => {
    const s = run(START, { type: 'time', time: 15 }, { type: 'out', row: 'press' }, { type: 'time', time: 5 }, { type: 'time', time: 15 });
    expect(kept(planOf(s)).map((l) => l.row)).toEqual(['squat']);
  });
});

test('from time to a started workout: nothing starts before the list has been checked', async () => {
  await render(<FlowTO1 initial={START} />);
  await press('time-15');
  expect(screen.getByTestId('to1-out-calf')).toBeTruthy();
  await press('go');
  expect(screen.getByTestId('to1-check-squat')).toBeTruthy();
  expect(screen.queryByTestId('to1-check-calf')).toBeNull();
  expect(screen.queryByTestId('to1-log')).toBeNull();
  await press('start');
  await press('warmed');
  await press('log');
  expect(screen.getByText('Log set 2')).toBeTruthy();
  await press('pause');
  await press('resume');
  expect(screen.getByText('Log set 2')).toBeTruthy();
});

test('less time part way keeps logged sets, fits what is left, and can be undone', () => {
  const s = stateFor('less-time', T0), shorter = run(s, { type: 'use' });
  expect(shorter.session!.logged).toHaveLength(1);
  expect(minutesLeft(shorter.session!)).toBeLessThanOrEqual(10);
  expect(current(shorter.session!)?.row).toBe('squat');
  expect(run(shorter, { type: 'undo-shorter' }).session!.plan).toEqual(s.session!.plan);
  let end = shorter; while (end.screen === 'workout') end = run(end, { type: 'log', now: T0 });
  expect(end.screen).toBe('done');
  expect(doneCount(end.session!).squat).toBeGreaterThan(1);
});

test.each(STATES)('the %s state opens', async (name) => {
  await render(<FlowTO1 initial={stateFor(name, T0)} />);
  expect(screen.toJSON()).not.toBeNull();
});
