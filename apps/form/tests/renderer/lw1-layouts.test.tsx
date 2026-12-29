// The ten clinical workout layouts: the shared workout rules, and that every version starts only when asked, logs, and undoes.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { describe, expect, test } from '@jest/globals';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Lw1App, VERSIONS } from '../../src/features/layouts/lw1';
import { launch, minutesLeft, plates, readSet, reduce, totalSets, type State } from '../../src/features/layouts/lw1/model';

const T0 = 1_760_000_000_000;
const log = (s: State) => reduce(reduce(s, { type: 'log', now: T0 }), { type: 'go' });

describe('the workout', () => {
  test('nothing starts by itself, and every set can be logged through to a save', () => {
    let s = launch('start', T0); expect(s.phase).toBe('start'); expect(reduce(s, { type: 'log', now: T0 })).toBe(s);
    s = reduce(s, { type: 'start', now: T0 }); for (let i = 0; i < 40 && s.phase !== 'done'; i += 1) s = log(s);
    expect(s.log).toHaveLength(16); expect(reduce(s, { type: 'save' }).phase).toBe('saved');
  });
  test('Undo takes a logged set back, and a swap keeps the sets already done', () => {
    const s = launch('set', T0), logged = reduce(s, { type: 'log', now: T0 }); expect(logged.phase).toBe('rest'); expect(reduce(logged, { type: 'undo' })).toMatchObject({ phase: 'set', set: 3, note: null }); expect(reduce(logged, { type: 'undo' }).log).toHaveLength(2);
    const swapped = reduce(s, { type: 'swap', to: 'reverse-lunge' }); expect(swapped.items[0]).toMatchObject({ name: 'Back squat', sets: 2 }); expect(swapped.items[1]).toMatchObject({ name: 'Reverse lunge', sets: 2, was: 'Back squat' }); expect(totalSets(swapped)).toBe(16);
  });
  test('pairs take turns, a time limit takes sets out, a pause stops the rest', () => {
    const paired = log(reduce(launch('start', T0, true), { type: 'start', now: T0 })); expect(paired.at).toBe(4); expect(log(paired).at).toBe(0);
    const s = launch('start', T0), short = reduce(s, { type: 'fit', minutes: 30 }); expect(minutesLeft(short)).toBeLessThanOrEqual(30); expect(short.items.every((i) => i.sets > 0)).toBe(true); expect(totalSets(reduce(short, { type: 'undo' }))).toBe(16);
    const rest = launch('rest', T0), back = reduce(reduce(rest, { type: 'pause', now: T0 }), { type: 'resume', now: T0 + 5000 }); expect(back.restFrom).toBe(rest.restFrom + 5000);
  });
  test('reads a set the way people type it, and works out the plates', () => {
    expect(readSet('5 at 70')).toEqual({ reps: 5, kg: 70 }); expect(readSet('5x67.5 kg')).toEqual({ reps: 5, kg: 67.5 }); expect(readSet('6 reps')).toEqual({ reps: 6 }); expect(readSet('too heavy')).toBeNull(); expect(plates(72.5)).toEqual([25, 1.25]);
  });
});

test.each(VERSIONS.map((v, i) => [v.title, i] as const))('%s: start, log, Undo', async (_title, index) => {
  await render(<Lw1App index={index} name="start" />);
  await fireEvent(screen.getByTestId('lw1-root'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 402, height: 874 } } });
  expect(screen.queryByTestId('lw1-main')).toBeNull();
  await fireEvent.press(screen.getByTestId('lw1-start')); await fireEvent.press(screen.getByTestId('lw1-main'));
  expect(screen.getByTestId('lw1-rest')).toBeTruthy();
  await fireEvent.press(screen.getByTestId('lw1-undo')); expect(screen.queryByTestId('lw1-rest')).toBeNull();
  await act(async () => {});
});
