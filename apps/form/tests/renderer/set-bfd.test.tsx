// Food and protein, ten takes: a guess stays a guess, Undo works, and numbers or the whole feature can be turned off.
import React from 'react';
import { afterEach, describe, expect, jest, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { SetBfd, TAKES } from '../../src/features/sets/bfd';
import { begin, guess, itemsOf, MEALS, mealRange, read, say, START_PREFS, step, takeBack, total } from '../../src/features/sets/bfd/model';

jest.mock('expo-font', () => ({ ...jest.requireActual<object>('expo-font'), useFonts: () => [true, null] }));
afterEach(async () => { await cleanup(); });

describe('food and protein', () => {
  test('a sentence keeps every word, and a food it does not know is marked, never dropped', () => {
    const pieces = read('Two eggs with kofte and toast');
    expect(pieces.map((p) => p.text).join('')).toBe('Two eggs with kofte and toast');
    expect(itemsOf(pieces).map((i) => [i.food, i.n])).toEqual([['egg', 2], ['toast', 1]]);
    expect(pieces.filter((p) => p.unknown).map((p) => p.text)).toEqual(['kofte']);
  });

  test('a guess is a range that tightens once you confirm it, and words carry no number', () => {
    const [low, high] = guess({ food: 'salmon', n: 1 }), [a, b] = guess({ food: 'salmon', n: 1, sure: true });
    expect(low).toBeLessThan(high);
    expect(b - a).toBeLessThan(high - low);
    for (const id of Object.keys(MEALS) as (keyof typeof MEALS)[]) {
      expect(say(mealRange(id), 'grams')).toMatch(/^roughly \d+( to \d+)?\sg of protein$/);
      expect(say(mealRange(id), 'words')).not.toMatch(/\d/);
    }
    expect(total([])).toEqual([0, 0]);
  });

  test('undo puts back what changed and leaves you where you are', () => {
    const start = begin({ prefs: START_PREFS, view: 'home', open: null, n: 1 }), changed = step(step(start, { n: 2 }, { at: 'here', text: 'Changed' }), { view: 'week' });
    expect(changed.said?.text).toBe('Changed');
    expect(takeBack(changed).now).toMatchObject({ n: 1, view: 'week' });
  });

  test.each(TAKES.map((t, i) => [t.title, i + 1] as const))('%s opens, mentions no calories, and can be turned off', async (_, take) => {
    await render(<SetBfd take={take} start="choices" />);
    expect(screen.queryByText(/calorie/i)).toBeNull();
    await fireEvent.press(screen.getByTestId('bfd-lead-words'));
    expect(screen.getByText('Numbers are hidden everywhere')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('bfd-off'));
    expect(screen.getByText(/Form won’t ask or show anything about food/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('bfd-undo'));
    expect(screen.getByTestId('bfd-off')).toBeTruthy();
  });

  test('half a pot of yogurt keeps its place', async () => {
    await render(<SetBfd take={3} />);
    await fireEvent.press(screen.getByTestId('v3-open'));
    await fireEvent.press(screen.getByTestId('v3-had-half'));
    await fireEvent.press(screen.getByTestId('v3-keep'));
    expect(screen.getByText('The rest of the yogurt')).toBeTruthy();
  });
});
