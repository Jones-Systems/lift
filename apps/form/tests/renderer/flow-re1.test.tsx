// RE1, between sets: logging a set opens a rest that says what to change on the bar, corrections and undo keep that true,
// and the set is laid out when rest ends. The live 3D person needs WebGL and is not drawn here.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { FlowRe1 } from '../../src/features/flows/re1';
import { changePlates, initial, openAt, reducer, setup, type Action, type State } from '../../src/features/flows/re1/model';

const T0 = 1_000_000, run = (s: State, ...actions: Action[]) => actions.reduce(reducer, s);
const words = (id: string) => [screen.getByTestId(id).props.children].flat().join('');

describe('the plates', () => {
  test('plates already on the bar stay on where that works', () => {
    expect(changePlates([10], 45)).toEqual({ off: [], add: [2.5], result: [10, 2.5] });
    expect(changePlates([10, 2.5, 2.5], 45)).toEqual({ off: [2.5], add: [], result: [10, 2.5] });
    expect(changePlates([15], 45)).toEqual({ off: [15], add: [10, 2.5], result: [10, 2.5] });
    expect(changePlates([], 20)).toEqual({ off: [], add: [], result: [] });
  });
  test('correcting the last weight corrects what is on the bar, and Undo puts it back', () => {
    const rest = openAt('rest', T0), fixed = run(rest, { type: 'select', index: 1 }, { type: 'step', field: 'kg', dir: -1 }, { type: 'save-edit' });
    expect(rest.plates).toEqual([10, 2.5]);
    expect(fixed.plates).toEqual([10, 1.25]);
    expect(setup(fixed)).toMatchObject({ kind: 'plates', change: { add: [2.5, 1.25] } });
    expect(run(fixed, { type: 'undo-edit' })).toMatchObject({ plates: [10, 2.5], fixed: null, sets: rest.sets });
  });
});

describe('the clock', () => {
  test('a tap on Start cannot also log the set, and going back to rest keeps the time and the job', () => {
    const rest = openAt('rest', T0), early = run(rest, { type: 'open', now: T0 + 30_000 });
    expect(run(early, { type: 'log', now: T0 + 30_200 })).toBe(early);
    expect(run(early, { type: 'log', now: T0 + 31_000 }).sets[2].done).toBe(true);
    const back = run(early, { type: 'rest-again', now: T0 + 40_000 });
    expect(back).toMatchObject({ phase: 'ready', plates: rest.plates, rest: { endAt: T0 + 100_000 } });
  });
  test('taking off more time than is left opens the set', () => {
    expect(run(openAt('rest', T0), { type: 'time', by: -15, now: T0 + 80_000 })).toMatchObject({ phase: 'set', at: 2 });
  });
  test('a correction is not lost when rest ends', () => {
    expect(run(openAt('correct', T0), { type: 'open', now: T0 + 90_000 })).toMatchObject({ phase: 'set', edit: { index: 1 } });
  });
  test('nothing starts by itself before the first set', () => { expect(initial()).toMatchObject({ phase: 'start', rest: null }); });
});

describe('the screen', () => {
  beforeEach(() => { jest.useFakeTimers({ now: T0 }); });
  afterEach(async () => { await cleanup(); jest.useRealTimers(); });
  test('log, change the next weight, rest out, and the set is laid out', async () => {
    await render(<FlowRe1 />);
    await fireEvent.press(screen.getByTestId('re1-main'));
    expect(words('re1-job')).toBe('Add 2.5 kg to each side');
    await fireEvent.press(screen.getByTestId('re1-more-kg'));
    expect(words('re1-job')).toBe('Add 2.5 and 1.25 kg to each side');
    await fireEvent.press(screen.getByTestId('re1-was-kg'));
    await fireEvent.press(screen.getByTestId('re1-done'));
    expect(words('re1-job')).toBe('The bar is ready');
    await act(async () => { jest.advanceTimersByTime(91_000); });
    expect(words('re1-time-note')).toBe('Rest is over');
    expect(screen.getByTestId('re1-main').props.accessibilityLabel).toBe('Log set 2, 45 kg × 8');
  });
});
