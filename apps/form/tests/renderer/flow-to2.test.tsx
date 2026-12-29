// "Your week, then today" (gallery page flow-to2): the main path through the flow, and the rules that keep the week workable.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, describe, expect, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { FlowTo2 } from '../../src/features/flows/to2';
import { launch, reducer, START, type Action, type State } from '../../src/features/flows/to2/model';
import { doneDetail, moveTo, optionsFor, SAMPLE_WEEK, TODAY, workoutOf, type Week } from '../../src/features/flows/to2/plan';

afterEach(async () => { await cleanup(); });
const run = (s: State, ...actions: Action[]) => actions.reduce(reducer, s);
const days = (week: Week) => Object.fromEntries(week.items.map((i) => [i.id, i.day]));
const words = (id: string) => screen.getByTestId(id).props.children;

test('move today’s workout, see what else moved, undo it, then do the workout', async () => {
  await render(<FlowTo2 state="week" />);
  expect(words('to2-title')).toBe('Lower body');
  await fireEvent.press(screen.getByTestId('to2-move'));
  await fireEvent.press(screen.getByTestId('to2-to-3'));
  expect(words('to2-note')).toBe('Lower body moved to Thursday. Full body to Sunday, to keep a day between.');
  await fireEvent.press(screen.getByTestId('to2-undo'));
  expect(words('to2-title')).toBe('Lower body');
  expect(screen.queryByTestId('to2-undo')).toBeNull();
  await fireEvent.press(screen.getByTestId('to2-start'));
  await fireEvent.press(screen.getByTestId('to2-log'));
  await fireEvent.press(screen.getByTestId('to2-pause'));
  await fireEvent.press(screen.getByTestId('to2-continue'));
  for (let i = 0; i < 9; i += 1) await fireEvent.press(screen.getByTestId('to2-log'));
  await fireEvent.press(screen.getByTestId('to2-finish'));
  expect(words('to2-note')).toBe('Lower body is done, with 10 sets logged.');
});

describe('the rest of the week', () => {
  test('nothing else moves when it does not have to', () => {
    expect(days(moveTo(SAMPLE_WEEK, 'legs', 6).week)).toEqual({ ...days(SAMPLE_WEEK), legs: 6 });
  });

  test('wherever anything goes: the chosen day wins, one strength workout a day, nothing new lands on today or in the past', () => {
    for (const start of [SAMPLE_WEEK, run(START, { type: 'fit-in', id: 'upper' }).week]) for (const { id } of start.items.filter((i) => !i.done)) for (const { day, outcome } of optionsFor(start, id)) {
      const before = days(start), after = days(outcome.week), heavy = outcome.week.items.filter((i) => i.day !== null && i.day >= TODAY && !workoutOf(i).light).map((i) => i.day);
      expect(after[id]).toBe(day);
      expect(new Set(heavy).size).toBe(heavy.length);
      for (const other of Object.keys(after)) if (other !== id && after[other] !== before[other] && after[other] !== null) expect(after[other]).toBeGreaterThan(TODAY);
    }
  });

  test('a day kept free stays free, and a workout with no room is said to be left out', () => {
    const moved = run(START, { type: 'keep-free', day: 3 }, { type: 'keep-free', day: 6 }, { type: 'move', id: 'legs', to: 4 });
    expect(moved.week.items.some((i) => i.day === 3 || i.day === 6)).toBe(false);
    const tight = run(START, { type: 'keep-free', day: 3 }, { type: 'keep-free', day: 5 }, { type: 'keep-free', day: 6 }, { type: 'move', id: 'legs', to: 4 });
    expect(days(tight.week)).toMatchObject({ legs: 4, full: null, 'walk-2': 5 });
    expect(tight.note?.text).toBe('Lower body moved to Friday. No room for full body, so left out.');
  });

  test('a change of mind: what only made room goes back, and what the person placed or left out stays', () => {
    const there = run(START, { type: 'move', id: 'legs', to: 4 }), back = run(there, { type: 'move', id: 'legs', to: TODAY });
    expect(days(there.week).full).toBe(6);
    expect(days(back.week)).toEqual(days(SAMPLE_WEEK));
    expect(back.note?.text).toBe('Lower body moved to today. Full body back to Friday.');
    const chosen = run(START, { type: 'move', id: 'full', to: 6 }, { type: 'move', id: 'legs', to: 3 }, { type: 'move', id: 'legs', to: TODAY });
    expect(days(chosen.week).full).toBe(6);
    const left = run(START, { type: 'leave-out', id: 'full' }, { type: 'move', id: 'legs', to: 3 });
    expect(days(left.week).full).toBeNull();
  });

  test('a workout with no room comes back when there is room again', () => {
    const tight = run(START, { type: 'keep-free', day: 3 }, { type: 'keep-free', day: 5 }, { type: 'keep-free', day: 6 }, { type: 'move', id: 'legs', to: 4 });
    expect(days(tight.week).full).toBeNull();
    expect(days(run(tight, { type: 'move', id: 'legs', to: TODAY }).week)).toEqual(days(SAMPLE_WEEK));
  });

  test('a done day shows what was logged, not what was planned', () => {
    const s = run(launch('workout'), { type: 'log-set' }, { type: 'log-set' }, { type: 'step', field: 'reps', by: -1 }, { type: 'step', field: 'kg', by: 1 }, { type: 'log-set' }, { type: 'finish' }), { log } = s.week.items.find((i) => i.id === 'legs')!;
    expect(doneDetail(0, log!)).toBe('8 and 8 reps, 40 kg, then 7 reps, 42.5 kg');
    expect(doneDetail(1, log!)).toBe('Not this time');
  });

  test('a missed workout can be left alone, added back, or marked as done', () => {
    const missed = launch('missed');
    expect(missed.note).toBeNull();
    expect(days(run(missed, { type: 'fit-in', id: 'upper' }).week).upper).toBe(6);
    expect(run(missed, { type: 'mark-done', id: 'upper' }).week.items[0]).toMatchObject({ day: 0, done: true });
  });

  test('every change can be undone, one at a time', () => {
    const changed = run(START, { type: 'fit-in', id: 'upper' }, { type: 'keep-free', day: 3 }, { type: 'leave-out', id: 'legs' }, { type: 'add', workout: 'walk', day: 1 });
    expect(run(changed, ...Array.from({ length: 4 }, (): Action => ({ type: 'undo' })))).toMatchObject({ week: SAMPLE_WEEK, note: null, past: [], selected: TODAY });
  });
});

describe('the workout', () => {
  test('ending early asks first and keeps what was logged', async () => {
    await render(<FlowTo2 state="workout" />);
    await fireEvent.press(screen.getByTestId('to2-log'));
    await fireEvent.press(screen.getByTestId('to2-end'));
    expect(screen.getByText('You have logged 1 of 10 sets. What you did counts.')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('to2-save-end'));
    expect(words('to2-note')).toBe('Lower body is done, with 1 set logged.');
  });

  test('taking back the last set returns to it, across movements', () => {
    const s = run(launch('workout'), { type: 'log-set' }, { type: 'log-set' }, { type: 'step', field: 'reps', by: -1 }, { type: 'log-set' });
    expect(s.session).toMatchObject({ line: 1, set: 1, reps: 8 });
    expect(run(s, { type: 'undo-set' }).session).toMatchObject({ line: 0, set: 3, reps: 7 });
  });

  test('a workout under way cannot be moved', () => {
    const s = launch('paused');
    expect(run(s, { type: 'move', id: 'legs', to: 4 })).toBe(s);
  });
});
