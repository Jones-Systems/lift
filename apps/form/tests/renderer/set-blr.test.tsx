// "Left and right, over time": the rules every version reads differences by, and the emergency path on screen.
import React from 'react';
import { afterEach, describe, expect, jest, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { behind, change, gap, looksSwapped, lunges, readSides, rows, sudden, swapDay, tests, usual, warmups } from '../../src/features/sets/blr/model';
import { SetBlrGallery, versions } from '../../src/features/sets/blr';
import { CarePage, looks, StageContext, type Stage } from '../../src/features/sets/blr/kit';
import { findGalleryPage } from '../../src/gallery/registry';

jest.mock('expo-font', () => ({ ...(jest.requireActual('expo-font') as object), useFonts: () => [true, null] }));
afterEach(async () => { await cleanup(); });

const STAGE: Stage = { look: looks.standard, scale: 1, calm: true, width: 402, height: 874, short: false, top: 62, bottom: 34, announce: () => undefined, care: () => undefined };

describe('left and right, over time', () => {
  test('the gallery page offers ten versions', () => {
    expect(findGalleryPage('set-blr')?.title).toMatch(/Left and right/);
    expect(new Set(versions.map((v) => v.title)).size).toBe(10);
  });

  test('one number is both sides, and two are left then right', () => {
    expect(readSides('10')).toEqual({ left: 10, right: 10 });
    expect(readSides('10/8')).toEqual({ left: 10, right: 8 });
    expect(readSides('10/')).toEqual({ left: 10, right: null });
    expect(readSides('r8 l10')).toEqual({ left: 10, right: 8 });
    expect(readSides('left 12 right 9')).toEqual({ left: 12, right: 9 });
    expect(readSides('12 left 9 right')).toEqual({ left: 12, right: 9 });
    expect(readSides('')).toBeNull();
    expect(readSides('ten')).toBeNull();
  });

  test('a side is mentioned only when it stays behind, and small or missing differences are not', () => {
    expect(behind(lunges)).toEqual({ side: 'left', by: 2 });
    expect(behind(lunges, 3)).toBeNull();
    expect(behind(rows)).toBeNull();
    expect(behind(lunges.slice(0, 2))).toBeNull();
    expect(gap({ left: 10, right: null })).toBeNull();
    expect(change(tests.stand.done[0], tests.stand.done[1], tests.stand.least)).toBe('closer');
    expect(change({ left: null, right: 5 }, { left: 5, right: 5 })).toBe('unknown');
  });

  test('only the mixed-up day is queried, and swapping it settles that', () => {
    expect(lunges.filter((d) => looksSwapped(lunges, d.id)).map((d) => d.id)).toEqual(['Nov24']);
    const fixed = swapDay(lunges, 'Nov24');
    expect(fixed.some((d) => looksSwapped(fixed, d.id))).toBe(false);
    expect(rows.some((d) => looksSwapped(rows, d.id))).toBe(false);
  });

  test('a usual range needs enough tries and leaves out the best and the worst', () => {
    expect(usual([10, 20, 30])).toBeNull();
    expect(usual(warmups.left)).toEqual({ from: 17, to: 22 });
  });

  test('sudden one-sided signs are caught, and ordinary questions are not', () => {
    for (const text of ['my left arm suddenly went numb', 'I woke up and my right side is weak', 'my face is drooping', 'my speech is slurred']) expect(sudden(text)).toBe(true);
    for (const text of ['is my left leg weaker?', 'how is my balance', 'my left feels heavy on lunges']) expect(sudden(text)).toBe(false);
  });

  test('the workout opens on the left, and a sudden sign typed to Coach goes straight to emergency help', async () => {
    await render(<SetBlrGallery />);
    await fireEvent.press(screen.getByTestId('start'));
    expect(screen.getByTestId('side')).toHaveTextContent('Left leg first');
    await cleanup();
    const Ask = versions[2].View, care = jest.fn();
    await render(<StageContext.Provider value={{ ...STAGE, care }}><Ask state="" /></StageContext.Provider>);
    await fireEvent.changeText(screen.getByTestId('say'), 'my left arm suddenly went numb');
    await fireEvent.press(screen.getByTestId('say-send'));
    expect(care).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('answer')).toBeNull();
    await cleanup();
    const away = jest.fn();
    await render(<CarePage onAway={away} onMistake={() => undefined} />);
    expect(screen.getByText('Call emergency services now')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('care-away'));
    expect(away).toHaveBeenCalledTimes(1);
  });
});
