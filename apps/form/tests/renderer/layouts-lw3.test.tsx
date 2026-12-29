// The ten workout layouts share one session: nothing starts by itself, a set is logged once and can be taken back, a swap
// keeps what was logged, and a shorter workout never drops a finished set.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, describe, expect, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { Layouts } from '../../src/features/layouts/lw3/Layouts';
import { current, fresh, launch, logsOf, minutesLeft, parseSet, reducer, restLeft, setNumber, setsDone, setsLeft, type Action, type State } from '../../src/features/layouts/lw3/state';

afterEach(async () => { await cleanup(); });
const T0 = Date.UTC(2026, 9, 7, 9), run = (s: State, ...actions: Action[]) => actions.reduce(reducer, s);

describe('the shared workout', () => {
  test('a set is logged as set, and Undo gives back exactly what was there', () => {
    const before = run(fresh(), { type: 'start', now: T0 }, { type: 'reps', by: -1 }), after = run(before, { type: 'log', now: T0 });
    expect(logsOf(after, current(after))).toEqual([{ reps: 9, weight: 40 }]);
    expect(after.phase).toBe('rest'); expect(restLeft(after, T0)).toBe(90); expect(setNumber(after)).toBe(2);
    expect(run(after, { type: 'undo' })).toEqual(before);
    expect(run(fresh(), { type: 'log', now: T0 })).toEqual(fresh());
  });
  test('a swap keeps logged sets, and finishing sooner keeps them too', () => {
    const s = run(launch('rest', T0), { type: 'swap', to: 'deadlift' });
    expect(s.items.slice(0, 2).map((i) => [i.name, i.sets])).toEqual([['Back squat', 1], ['Deadlift', 2]]);
    expect(setsDone(s)).toBe(1); expect(setsLeft(s)).toBe(10);
    const short = run(s, { type: 'fit', minutes: 15 });
    expect(setsDone(short)).toBe(1); expect(minutesLeft(short)).toBeLessThanOrEqual(17); expect(current(short).name).toBe('Deadlift');
  });
  test('a pause stops the rest clock', () => {
    const s = run(launch('rest', T0), { type: 'panel', to: 'pause', now: T0 + 30000 }, { type: 'panel', to: null, now: T0 + 90000 });
    expect(restLeft(s, T0 + 90000)).toBe(60);
  });
  test('a set can be said in words', () => {
    expect(parseSet('nine at 37.5', { reps: 10, weight: 40 })).toEqual({ reps: 9, weight: 37.5 });
    expect(parseSet('8 reps', { reps: 10, weight: 40 })).toEqual({ reps: 8, weight: 40 });
    expect(parseSet('my knee hurts', { reps: 10, weight: 40 })).toBeNull();
  });
});

test('a layout names the workout and waits to be asked', async () => {
  await render(<Layouts />);
  expect(screen.getByText('Full-body strength')).toBeTruthy(); expect(screen.queryByTestId('lw3-main')).toBeNull();
  await fireEvent.press(screen.getByTestId('lw3-start')); await fireEvent.press(screen.getByTestId('lw3-main'));
  expect(screen.getByText('Set 1 logged, 10 at 40 kg')).toBeTruthy();
});
