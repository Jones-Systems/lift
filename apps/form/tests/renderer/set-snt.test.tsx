// Notifications you control (set SNT): the rules the ten versions share, and that every named state opens.
import React from 'react';
import { afterEach, describe, expect, jest, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { SntVersion, VERSIONS } from '../../src/features/sets/snt/SetSntGallery';
import { afterQuiet, clock, LEVELS, noteFor, privateWord, QUIET, sendsFor, spend, suggested, understand, usualStart, weekAt, WORKOUTS } from '../../src/features/sets/snt/state';

jest.mock('expo-font', () => ({ ...(jest.requireActual('expo-font') as object), useFonts: () => [true, null] }));
afterEach(async () => { await cleanup(); });

describe('notifications you control', () => {
  test('suggested times come from when people really start, and one late evening does not move them', () => {
    expect(WORKOUTS.map((w) => clock(usualStart(w.starts)))).toEqual(['7:12 AM', '7:16 AM', '9:35 AM']);
    expect(WORKOUTS.map((w) => clock(suggested(w)))).toEqual(['6:40 AM', '6:45 AM', '9:05 AM']);
  });

  test('ceilings, quiet hours and empty days hold', () => {
    LEVELS.forEach((l, i) => expect(weekAt(i as 0 | 1 | 2).length).toBeLessThanOrEqual(l.most));
    expect(afterQuiet(22 * 60, QUIET)).toBe(QUIET.to);
    expect(noteFor(3, [])).toEqual([]);
    expect(noteFor(4, []).map((l) => l.line)).toEqual(['change', 'tomorrow']);
    expect(noteFor(4, ['tomorrow']).map((l) => l.line)).toEqual(['change']);
    expect(spend(['change', 'before'], 3).map((r) => r.gets)).toEqual([1, 2]);
    expect(sendsFor(['before', 'evening'], 0)).toEqual([]);
  });

  test('nothing about a body reaches the lock screen, and no reminder names the workout', () => {
    expect(privateWord('Your knee felt fine')).toBe('knee');
    expect(privateWord('Be back by nine')).toBeNull();
    for (const x of weekAt(2)) { expect(privateWord(x.words)).toBeNull(); for (const w of WORKOUTS) expect(x.words).not.toContain(w.name); }
  });

  test('typed requests are read plainly, and an unclear one is not guessed at', () => {
    expect(understand('not on Saturday')?.days).toEqual([0, 2]);
    expect(understand('only mondays at 6:30')).toMatchObject({ days: [0], time: 390 });
    expect(understand('please stop')).toEqual({ on: false });
    expect(understand('hmm, maybe')).toBeNull();
  });

  test.each(VERSIONS.map((v, i) => [v.title, i + 1, v.states] as const))('%s opens in every named state', async (title, n, states) => {
    for (const state of states) { const heard = jest.fn(); await render(<SntVersion n={n} start={state} calm onScreen={heard} />); expect(heard).toHaveBeenCalledWith(title); await cleanup(); }
  });

  test('a no to the phone sends nothing and offers the calendar instead', async () => {
    await render(<SntVersion n={1} start="ask" calm />);
    await fireEvent.press(screen.getByTestId('continue'));
    await fireEvent.press(screen.getByTestId('phone-no'));
    await fireEvent.press(screen.getByTestId('calendar'));
    expect(screen.getByText(/Your calendar sends it, not Form/)).toBeTruthy();
  });
});
