// Exercise snack, from a nudge to done: the main path by tapping, stepping back, and what is kept. The live 3D person needs
// WebGL and is not drawn here.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, describe, expect, jest, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { FRESH, nextAsk, openState, reducer, resultText, screenOf, STATE_NAMES, whenText, type Action, type State } from '../../src/features/flows/sn1/model';
import { SnackFlow } from '../../src/features/flows/sn1/SnackFlow';
import { findGalleryPage } from '../../src/gallery/registry';

afterEach(async () => { jest.restoreAllMocks(); await cleanup(); });
const run = (s: State, ...actions: Action[]) => actions.reduce(reducer, s), tap = (id: string) => fireEvent.press(screen.getByTestId(id));

describe('exercise snack', () => {
  test('one tap on the nudge starts, one tap per movement finishes, and nothing has to be recorded', async () => {
    expect(findGalleryPage('flow-sn1')?.Component).toBe(SnackFlow);
    let now = 10_000; jest.spyOn(Date, 'now').mockImplementation(() => now);
    await render(<SnackFlow initial="nudge" />);
    await tap('sn1-start');
    expect(screen.getByText('Calf raise')).toBeTruthy();
    await tap('sn1-done'); await tap('sn1-done');
    expect(screen.getByText('Reverse lunge')).toBeTruthy();
    now += 1000; await tap('sn1-done'); now += 1000; await tap('sn1-done');
    expect(screen.getByTestId('sn1-finished')).toBeTruthy();
    expect(screen.getByTestId('sn1-result-1').props.children).toBe('Done');
    await tap('sn1-close');
    expect(screen.getByTestId('sn1-finished')).toBeTruthy();
    now += 1000; await tap('sn1-close');
    expect(screen.getByTestId('sn1-lock')).toBeTruthy();
  });

  test('recorded sets are kept as shown, and stay open for the next movement', () => {
    const s = run(FRESH, { type: 'start' }, { type: 'tray', tray: 'record' }, { type: 'reps', by: 1 }, { type: 'weight', by: 1 }, { type: 'add-set' }, { type: 'done' });
    expect(resultText(s.snack!.items[0])).toBe('13, 13 reps · 5 lb');
    expect(s.snack).toMatchObject({ at: 1, tray: 'record' });
    expect(s.snack!.items[1].sets).toEqual([{ reps: 8, weight: 0 }]);
  });

  test('undo takes back a swap, a finish and turning nudges off', () => {
    const moving = run(FRESH, { type: 'start' }), swapped = run(moving, { type: 'tray', tray: 'swap' }, { type: 'swap', to: 'biceps-curl' });
    expect(swapped.snack!.items[0].move).toBe('biceps-curl');
    expect(run(swapped, { type: 'undo' })).toEqual(moving);
    expect(run(moving, { type: 'finish' }, { type: 'undo' })).toMatchObject({ place: 'move', snack: { at: 0 } });
    const off = run(FRESH, { type: 'open-when' }, { type: 'turn-off' });
    expect(nextAsk(off)).toBeNull();
    expect(nextAsk(run(off, { type: 'undo' }))).toEqual({ day: 1, time: 630 });
  });

  test('not now, a week off and other days move the next nudge', () => {
    expect(run(FRESH, { type: 'later' }, { type: 'skip-ahead' })).toMatchObject({ nudge: 'asking', day: 0, clock: 660 });
    expect(whenText(run(FRESH, { type: 'not-today' }))).toBe('tomorrow at 10:30 am');
    expect(whenText(run(FRESH, { type: 'week-off' }))).toBe('on Tuesday, March 16 at 10:30 am');
    expect(whenText(run(FRESH, { type: 'day', day: 2 }))).toBe('on Thursday at 10:30 am');
  });

  test('every named state opens as itself', () => {
    for (const name of STATE_NAMES) expect(screenOf(openState(name))).toBe(name);
  });
});
