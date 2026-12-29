// Today, standard: the rules all ten arrangements share, and that each of them opens and can start a workout. The live 3D
// body needs WebGL and is not drawn here.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, describe, expect, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { LT3, VERSIONS } from '../../src/features/layouts/lt3';
import { allDone, movesOf, reducer, setsIn, start, type Action, type State } from '../../src/features/layouts/lt3/state';

afterEach(async () => { await cleanup(); });
const run = (s: State, ...actions: Action[]) => actions.reduce(reducer, s);

describe('the shared state', () => {
  test('looking at a workout does not start it, and only Log set records a set', () => {
    const seen = run(start('planned'), { type: 'open' });
    expect(seen.session).toBeNull();
    const going = run(seen, { type: 'begin' }, { type: 'reps', by: -1 }, { type: 'next' }, { type: 'tick' });
    expect(going.session?.logged).toEqual([]);
    expect(run(going, { type: 'log' }).session?.logged).toEqual([{ move: 0, set: 1, reps: 9, kg: 40 }]);
  });
  test('Undo takes back the last set or change and nothing else', () => {
    const logged = run(start('planned'), { type: 'begin' }, { type: 'log' });
    expect(run(logged, { type: 'undo' }).session).toMatchObject({ logged: [], set: 1, rest: null });
    const moved = run(start('missed'), { type: 'move', from: 5, to: 7 });
    expect(moved.days[7].kind).toBe('workout');
    expect(run(moved, { type: 'undo' }).days).toEqual(start('missed').days);
  });
  test('every set leads to a saved day, and a sore spot keeps the workout its length', () => {
    let s = run(start('planned'), { type: 'length', length: 20 }, { type: 'begin' });
    while (!allDone(s.session!)) s = run(s, { type: 'log' });
    s = run(s, { type: 'finish' });
    expect(s.finished?.sets).toBe(7);
    expect(s.days[7].done).toBe(true);
    const day = start('planned').days[7], easy = movesOf(day, 'Knees');
    expect(easy.map((m) => m.id)).not.toContain('back-squat');
    expect(setsIn(easy, 35)).toBe(setsIn(movesOf(day, null), 35));
  });
});

test.each(VERSIONS.map((x, i) => [x.title, i + 1] as const))('%s shows what is in the workout, then starts it when asked', async (_title, v) => {
  await render(<LT3 v={v} scenario="preview" />);
  expect(screen.queryByTestId('lt3-log')).toBeNull();
  expect(screen.getAllByText(/Bent-over row/i).length).toBeGreaterThan(0);
  await fireEvent.press(screen.getByTestId('lt3-begin'));
  await fireEvent.press(screen.getByTestId('lt3-log'));
  await fireEvent.press(screen.getByTestId('lt3-undo'));
  expect(screen.queryByTestId('lt3-undo')).toBeNull();
});
