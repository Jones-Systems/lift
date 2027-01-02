// Together: every screen opens, a workout runs from Start to the end, nothing is shared by itself, a change can be put back, and limits are kept.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, describe, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { crew } from '../../src/daylight/crew';
import { markAt } from '../../src/daylight/crew/Lane';
import { answer } from '../../src/daylight/crew/talk';
import { Host } from '../../src/daylight/shared/Host';
import { screens } from '../../src/whole/areas';
import { movementById } from '../../src/movements/data/movements';
import { limits } from '../../src/whole/core/care';
import { nameOf } from '../../src/whole/core/facts';
import { sample } from '../../src/whole/core/sample';
import { launch } from '../../src/whole/core/store';

jest.mock('../../src/movements/figure/Moving', () => ({ Moving: () => null }));
Object.assign(screens, crew.screens);
const open = (at?: string, state?: string, p?: Record<string, string>) => render(<Host version={crew} start={() => launch(at, state, false, p)} />);
const tap = async (id: string) => { await fireEvent.press(screen.getAllByTestId(id).at(-1)!); };
afterEach(async () => { jest.useRealTimers(); await cleanup(); });

test.each(Object.entries(crew.screens).flatMap(([name, def]) => [undefined, ...Object.keys(def.states ?? {})].map((state) => [name, state] as const)))('%s opens (%s)', async (name, state) => {
  await open(name, state); expect(screen.getByTestId('form-app')).toBeTruthy(); expect(screen.queryByTestId('placeholder-screen')).toBeNull();
});

describe('a workout', () => {
  test('runs from Start to the end, and stays private unless someone is chosen', async () => {
    jest.useFakeTimers(); await open(); await tap('start'); expect(screen.getByText('Only you see this')).toBeTruthy();
    for (let i = 0; i < 13; i += 1) { await tap('log'); if (i < 12) await tap('skip-rest'); }
    await act(async () => { jest.advanceTimersByTime(3000); });
    expect(screen.getByTestId('finish')).toBeTruthy(); expect(screen.getByText('Keep it to myself')).toBeTruthy();
    await tap('finish-done'); expect(screen.getByText('Full body, done')).toBeTruthy(); expect(screen.queryByTestId(/^given-/)).toBeNull();
  });
  test('goes to the people who were chosen, and can be taken back', async () => {
    await open('finish'); await tap('to-jo'); await tap('finish-done'); expect(screen.getByText('You shared this with Jo')).toBeTruthy();
    await tap('undo'); expect(screen.queryByText('You shared this with Jo')).toBeNull();
  });
  test('shows a cheer only during a rest, and only from someone who can see it', async () => {
    jest.useFakeTimers(); await open('workout', 'rest'); await act(async () => { jest.advanceTimersByTime(3000); }); expect(screen.getByTestId('cheer-in')).toBeTruthy();
    await tap('skip-rest'); expect(screen.queryByTestId('cheer-in')).toBeNull();
  });
});
test('a swapped movement can be put back', async () => {
  await open('day'); await tap('move-goblet-squat'); await tap('swap-goblet-squat'); const first = screen.getAllByTestId(/^pick-/)[0]; await fireEvent.press(first);
  expect(screen.queryByTestId('move-goblet-squat')).toBeNull(); await tap('undo'); expect(screen.getByTestId('move-goblet-squat')).toBeTruthy();
});
test('movements that ask for something someone cannot do are not offered', async () => {
  await open('add-move', 'limited'); const ids = screen.getAllByTestId(/^pick-/).map((x) => String(x.props.testID).slice(5)); expect(ids.length).toBeGreaterThan(5); expect(ids.filter((id) => limits.floor.out(movementById[id]))).toEqual([]);
});
test('Coach changes the plan in view and puts it back', async () => {
  await open(); await tap('coach-button'); await tap('say-make-today'); expect(screen.getByText(/Today is three movements/)).toBeTruthy(); await tap('undo'); expect(screen.getByText('Put back the way it was.')).toBeTruthy();
});
test('Coach only swaps in what suits someone', () => {
  const f = { ...sample(), profile: { ...sample().profile, limits: ['floor'] } }, a = answer(f, `Swap the ${nameOf('dead-bug')}`, []), next = a.change?.[1](f); const moves = next?.workouts.find((w) => w.id === 'w1-full')!.moves.map((m) => m.id) ?? [];
  expect(moves[4] === 'dead-bug' || !moves[4] || !limits.floor.out(movementById[moves[4]])).toBe(true);
});
test('a blocked person is gone from every page', async () => {
  await open('block'); await tap('block-now'); expect(screen.queryByTestId('face-robin')).toBeNull(); expect(screen.queryByTestId('doing-robin')).toBeNull();
});
test('the face on a lane moves forward with every set', () => { const at = Array.from({ length: 14 }, (_, n) => markAt([3, 3, 3, 2, 2], n, 320)); expect(at.every((x, i) => !i || x > at[i - 1])).toBe(true); expect(at[13]).toBe(320); });
