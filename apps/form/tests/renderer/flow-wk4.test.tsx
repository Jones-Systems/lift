// The log leads (flow WK4): the main path from the workout to a saved one, and the changes of mind along it. The 3D person
// needs WebGL and is not drawn here; the cues stand alone, as on a phone build.
import React from 'react';
import { afterEach, describe, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react-native';
import { Flow } from '../../src/features/flows/wk4/Flow';
import { carry, stepsAt } from '../../src/features/flows/wk4/line';
import { compared, fresh, isDone, MOVEMENTS, numbers, openAt, reducer, screenOf, setsWritten, STATES, type Action, type State } from '../../src/features/flows/wk4/model';

afterEach(async () => { await cleanup(); jest.useRealTimers(); });
const T0 = Date.UTC(2026, 11, 29, 9), run = (s: State, ...actions: Action[]) => actions.reduce(reducer, s);

describe('the log leads', () => {
  test('a workout is named and asked about; one tap then writes a set and starts the rest', async () => {
    jest.useFakeTimers({ now: T0 });
    const heard: string[] = [], onScreen = (name: string) => { heard.push(name); };
    await render(<Flow reduceMotion onScreen={onScreen} />);
    expect(screen.getByText('Full-body strength')).toBeTruthy();
    expect(screen.queryByTestId('wk4-log')).toBeNull();
    await fireEvent.press(screen.getByTestId('wk4-start'));
    await fireEvent(screen.getByTestId('wk4-reps'), 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
    expect(screen.getByTestId('wk4-log').props.accessibilityLabel).toBe('Log set 1: 60 kilograms, 9 reps');
    await fireEvent.press(screen.getByTestId('wk4-log'));
    expect(screen.getByTestId('wk4-set-1').props.accessibilityLabel).toMatch(/^Set 1, written: 60 kilograms, 9 reps/);
    expect(screen.getByTestId('wk4-zone-rest')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('wk4-undo'));
    expect(screen.getByTestId('wk4-set-1').props.accessibilityLabel).toMatch(/^Set 1, next: 60 kilograms, 9 reps/);
    expect(heard).toEqual(['Before you start', 'Set 1', 'Rest', 'Set 1']);
  });

  test('the end of a rest only says so: nothing is written by itself', async () => {
    jest.useFakeTimers({ now: T0 });
    await render(<Flow start="rest" reduceMotion />);
    await act(async () => { jest.advanceTimersByTime(MOVEMENTS[0].restSeconds * 1000); });
    expect(within(screen.getByTestId('wk4-zone-rest')).getByText('Rest is over')).toBeTruthy();
    expect(screen.getByTestId('wk4-set-2').props.accessibilityLabel).toMatch(/^Set 2, next/);
  });

  test('a tap takes the number under it, and only a moving finger carries on', () => {
    expect([-170, -100, -20, 20, 100, 170].map((x) => stepsAt(x, 102, 172))).toEqual([-2, -1, 0, 0, 1, 2]);
    expect(carry(-1, 10, 100)).toBeCloseTo(1.5);
    expect(carry(-1, 200, 100)).toBe(0);
    expect(carry(-40, 10, 100)).toBe(5);
  });

  test('a second tap straight after a log is a slip', () => {
    const s = run(fresh(), { type: 'begin' }, { type: 'log', now: T0 }, { type: 'log', now: T0 + 200 });
    expect(setsWritten(s)).toBe(1);
    expect(setsWritten(run(s, { type: 'log', now: T0 + 5000 }))).toBe(2);
  });

  test('changing a written set keeps the numbers waiting for the next one', () => {
    const s = run(fresh(), { type: 'begin' }, { type: 'log', now: T0 }, { type: 'number', field: 'kg', value: 65 }, { type: 'edit', set: 0 }, { type: 'number', field: 'reps', value: 6 });
    expect(numbers(s)).toEqual({ kg: 60, reps: 6 });
    const saved = run(s, { type: 'save-edit' });
    expect(saved.log[0].done).toEqual([{ kg: 60, reps: 6 }]);
    expect(numbers(saved)).toEqual({ kg: 65, reps: 8 });
    expect(run(saved, { type: 'undo' }).log[0].done).toEqual([{ kg: 60, reps: 8 }]);
    expect(run(s, { type: 'leave-edit' }).log[0].done).toEqual([{ kg: 60, reps: 8 }]);
  });

  test('stopping early, leaving part way and throwing away can all be taken back', () => {
    const two = run(fresh(), { type: 'begin' }, { type: 'log', now: T0 }, { type: 'log', now: T0 + 5000 }), stopped = run(two, { type: 'ask', set: 2 }, { type: 'stop-before', set: 2 });
    expect(isDone(stopped.log[0])).toBe(true);
    expect(isDone(run(stopped, { type: 'undo' }).log[0])).toBe(false);
    const thrown = run(two, { type: 'home' }, { type: 'throw-away' });
    expect(setsWritten(thrown)).toBe(0);
    expect(setsWritten(run(thrown, { type: 'undo' }))).toBe(2);
  });

  test('every named state opens on its own screen', () => {
    const names = STATES.map((name) => screenOf(openAt(name, T0)));
    expect(names).toEqual(['Before you start', 'Set 1', 'Rest', 'Changing a set', 'How it goes', 'Leave a set out', 'Movement done', 'Set 1', 'Workout in progress', 'Look it over', 'Saved']);
    expect(compared(MOVEMENTS[0], openAt('review', T0).log[0].done)).toBe('2.5 kg heavier, 1 rep fewer than last time');
  });
});
