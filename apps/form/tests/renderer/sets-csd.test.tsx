// "Simple or detailed" (CSD): the rules no version may break. Hiding never deletes, care notes and logged sets show at every
// level, missing weeks are never zero, and borrowed detail goes back only when the person said it should.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, describe, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { readAddress, SetCsdPage } from '../../src/features/sets/csd';
import { difference, EVERYTHING, factsOf, helpFor, loanEnds, logSet, piecesOf, SCREENS, shouldAsk, startWorkout, timesOf, toggle, trendFor, undoSet, USUAL, VERSIONS } from '../../src/features/sets/csd/model';
import { matchQuestion } from '../../src/features/sets/csd/V7';

jest.mock('expo-font', () => ({ useFonts: () => [true, null] }));
afterEach(async () => { await cleanup(); });

describe('what shows', () => {
  test('a change names exactly what it adds and takes away, and can be undone', () => {
    const more = toggle(USUAL, 'rest');
    expect(difference(USUAL, more).find((d) => d.screen === 'set')).toEqual({ screen: 'set', adds: ['rest'], removes: [] });
    expect(toggle(more, 'rest')).toEqual(USUAL);
  });
  test('help follows how often a movement was done, and the row is new only in the mixed sample', () => {
    expect([0, 2, 3, 9, 10, 14].map(helpFor)).toEqual([2, 2, 1, 1, 0, 0]);
    expect([0, 1, 2].map((i) => timesOf('mixed', i))).toEqual([14, 9, 0]);
    expect(trendFor('mixed', 2)).toMatchObject({ empty: true, value: '' });
  });
  test('a week with nothing logged is missing, not zero, and a new account says so in words', () => {
    expect(factsOf('usual').workouts).toContain(null);
    expect(factsOf('usual').workouts).not.toContain(0);
    for (const p of piecesOf('new', 'progress')) expect(p).toMatchObject({ empty: true, value: '' });
  });
  test('every number carries a unit or a time span', () => {
    for (const s of SCREENS) for (const p of piecesOf('usual', s, 0, startWorkout('usual', 'on').logged)) expect(p.span.length).toBeGreaterThan(5);
  });
});

describe('asking and borrowing', () => {
  test('Form asks at the third look and never after an answer', () => {
    expect([2, 3, 9].map((opened) => shouldAsk({ opened, answer: 'none' }))).toEqual([false, true, true]);
    expect(shouldAsk({ opened: 9, answer: 'never' })).toBe(false);
  });
  test('a loan ends only when it was said to', () => {
    expect(loanEnds('set', 'log-set')).toBe(true);
    expect(loanEnds('set', 'leave-screen')).toBe(false);
    expect(loanEnds('workout', 'log-set')).toBe(false);
    expect(loanEnds('stay', 'next-day')).toBe(false);
  });
  test('a typed question finds its answer or says there is none', () => {
    expect(matchQuestion('How long should I rest?', 'set')).toBe('rest');
    expect(matchQuestion('banana', 'set')).toBeNull();
  });
  test('a logged set comes back exactly with Undo', () => {
    const w = startWorkout('usual', 'on');
    expect(undoSet(logSet('usual', w))).toEqual(w);
  });
});

describe('the ten versions', () => {
  test('an unknown address opens the first version at its start', () => {
    expect(readAddress(new URLSearchParams('v=99&state=nope'))).toMatchObject({ v: 1, state: 'start' });
    expect(VERSIONS).toHaveLength(10);
  });
  test('version 8 asks before it shortens a movement, and a choice made by hand goes back with one press', async () => {
    await render(<SetCsdPage v={8} state="today" />);
    await act(async () => { await Promise.resolve(); });
    expect(screen.getByText('Last time: 10, 10, 10 with 30 kg.')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('offer-yes'));
    expect(screen.queryByText('Last time: 10, 10, 10 with 30 kg.')).toBeNull();
    await fireEvent.press(screen.getByTestId('undo'));
    expect(screen.getByTestId('offer')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('know-back-squat'));
    await fireEvent.press(screen.getByTestId('help-2'));
    await fireEvent.press(screen.getByTestId('tab-progress'));
    await fireEvent.press(screen.getByTestId('put-back'));
    expect(screen.getByText('The back squat is back to one line.')).toBeTruthy();
  });
  test('version 9 shows more only after a set is logged, and goes short again when you say you are ready', async () => {
    await render(<SetCsdPage v={9} state="today" />);
    await act(async () => { await Promise.resolve(); });
    await fireEvent.press(screen.getByTestId('start'));
    expect(screen.queryByTestId('resting')).toBeNull();
    await fireEvent.press(screen.getByTestId('log'));
    expect(screen.getByTestId('resting')).toBeTruthy();
    expect(screen.getByText('set 2 on Sunday 22 November, with 40 kg')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('ready'));
    expect(screen.queryByTestId('resting')).toBeNull();
    expect(screen.getByTestId('cue')).toBeTruthy();
  });
  test.each(VERSIONS.map((title, i) => [i + 1, title] as const))('version %i keeps the care note, logged sets and controls in a set', async (v) => {
    await render(<SetCsdPage v={v} state="set" />);
    await act(async () => { await Promise.resolve(); });
    expect(screen.getByTestId('care')).toBeTruthy();
    expect(screen.getByLabelText('Set 1, logged: 8 reps with 40 kg')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('log'));
    expect(screen.getByLabelText('Set 2, logged: 8 reps with 40 kg')).toBeTruthy();
    expect(screen.queryByText(/\b(basic|beginner|advanced|pro)\b/i)).toBeNull();
  });
});
