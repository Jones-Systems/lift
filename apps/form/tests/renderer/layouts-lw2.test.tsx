// Ten refined layouts of the workout: the shared rules, and that every version runs from the start page to a saved workout.
import React from 'react';
import { afterEach, describe, expect, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { Workout, VERSIONS } from '../../src/features/layouts/lw2';
import { current, launch, readSet, reducer, setsAll, setsDone, start, type Action, type State } from '../../src/features/layouts/lw2/data';

afterEach(async () => { await cleanup(); });
const run = (s: State, ...list: Action[]) => list.reduce(reducer, s);

describe('the shared workout', () => {
  test('a set is saved once, rests, and can be taken back', () => {
    const one = run(start(), { type: 'begin' }, { type: 'reps', to: 7 }, { type: 'log' }, { type: 'log' });
    expect(one).toMatchObject({ phase: 'rest', undo: { text: 'Set 1 saved: 7 reps, 6 kg each.' } });
    expect(setsDone(one)).toBe(1);
    expect(run(one, { type: 'undo' })).toMatchObject({ phase: 'set', draft: { reps: 7, kg: 6 } });
  });
  test('swapping half way keeps the sets already done and the number of sets', () => {
    const s = run(start(), { type: 'begin' }, { type: 'log' }, { type: 'ready' }, { type: 'swap', to: 'back-squat' });
    expect(current(s)).toMatchObject({ move: 'back-squat', sets: 2 });
    expect([setsDone(s), setsAll(s)]).toEqual([1, 10]);
    expect(current(run(s, { type: 'undo' })).move).toBe('reverse-lunge');
  });
  test('how a set felt changes only the next weight, and later moves an exercise to the end', () => {
    expect(run(launch('rest'), { type: 'feel', feel: 'easy' }).draft.kg).toBe(7);
    expect(run(start(), { type: 'begin' }, { type: 'later' }).items.map((i) => i.move)).toEqual(['push-up', 'lateral-raise', 'calf-raise', 'reverse-lunge']);
  });
  test('reads a set from ordinary words', () => {
    expect(readSet('9 reps with 7 kg')).toEqual({ reps: 9, kg: 7 });
    expect(readSet('I did eight')).toEqual({ reps: 8, kg: null });
    expect(readSet('is this right?')).toBeNull();
  });
});

test.each(VERSIONS.map(({ title }, n) => [title, n + 1] as const))('%s: starts only when asked and ends saved', async (_title, version) => {
  await render(<Workout version={version} />);
  expect(screen.queryByTestId('lw2-log')).toBeNull();
  const order = ['save', 'log', 'ready', 'next', 'skip', 'begin'];
  for (let n = 0; n < 80; n += 1) {
    const id = order.find((x) => screen.queryAllByTestId(`lw2-${x}`).length > 0); if (!id) break;
    await fireEvent.press(screen.getAllByTestId(`lw2-${id}`)[0]); if (id === 'save') break;
  }
  expect(screen.getAllByText(/^Saved/).length).toBeGreaterThan(0);
});
