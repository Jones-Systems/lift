// Goals from everyday life (gallery page set-sgl): every take opens in every state, worrying words lead to seeing someone,
// a paused goal starts again from today, and the sums behind the plans add up. The 3D person needs WebGL and is not drawn here.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, describe, expect, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react-native';
import { GOAL_LIST, movesIn, STATES, worrying } from '../../src/features/sets/sgl/data';
import { SetSgl } from '../../src/features/sets/sgl/SetSglPage';
import { lay } from '../../src/features/sets/sgl/V5';
import { grew, smaller } from '../../src/features/sets/sgl/V7';
import { share, spare } from '../../src/features/sets/sgl/V8';
import { together } from '../../src/features/sets/sgl/V9';
import { cover } from '../../src/features/sets/sgl/V10';
import { VERSIONS } from '../../src/features/sets/sgl/versions';

afterEach(async () => { await cleanup(); });

describe('the ten takes', () => {
  test('ten versions: four standard, three refined, three clinical', () => {
    expect(VERSIONS.map((x) => x.look)).toEqual([...Array(4).fill('standard'), ...Array(3).fill('refined'), ...Array(3).fill('clinical')]);
    expect(new Set(VERSIONS.map((x) => x.title)).size).toBe(10);
  });
  test.each(VERSIONS.map((x, i) => [x.title, i + 1] as const))('%s opens in every state', async (_title, v) => {
    for (const start of STATES) {
      await render(<SetSgl v={v} start={start} reduced />);
      expect(screen.toJSON()).toBeTruthy();
      expect(JSON.stringify(screen.toJSON())).not.toMatch(/undefined|NaN/);
      await cleanup();
    }
  });
});

describe('what the takes promise', () => {
  test('pain or something suddenly lost is noticed, ordinary effort is not', () => {
    for (const words of ['my knee hurts on the stairs', 'sharp pain in my back', 'suddenly I can’t lift my arm']) expect(worrying(words)).toBe(true);
    for (const words of ['two stops, it felt harder', 'my arms were tired', ...GOAL_LIST.map((g) => g.words)]) expect(worrying(words)).toBe(false);
  });
  test('every offered goal has movements in the plan', () => { for (const g of GOAL_LIST) expect(movesIn(g.words).length).toBeGreaterThan(0); });
  test('something lost all at once leads to seeing someone, and nothing moves', async () => {
    await render(<SetSgl v={1} start="going" reduced />);
    await fireEvent.press(screen.getByTestId('sgl-card-stairs'));
    await fireEvent.press(screen.getByTestId('sgl-to-not'));
    await fireEvent.press(screen.getByTestId('sgl-slip-2'));
    expect(screen.getByTestId('sgl-see-someone')).toBeTruthy();
    expect(within(screen.getByTestId('sgl-group-effort')).getByTestId('sgl-card-stairs')).toBeTruthy();
  });
  test('a rested goal is picked up from today, and Undo takes it back', async () => {
    await render(<SetSgl v={7} start="paused" reduced />);
    await fireEvent.press(screen.getByTestId('sgl-pick-up'));
    expect(screen.getByText(/from today/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('sgl-undo'));
    expect(screen.getByTestId('sgl-pick-up')).toBeTruthy();
  });
});

describe('the sums', () => {
  test('weeks before a trip never step past the longest walk, and the last one is easy', () => {
    const plan = lay(2.25, 4, 10);
    expect(plan).toHaveLength(10);
    expect(Math.max(...plan)).toBeLessThanOrEqual(4);
    expect(plan.at(-1)!).toBeLessThan(Math.max(...plan));
  });
  test('a job’s sets are all shared out, and the week keeps its total', () => {
    expect(Object.values(share(7, ['carry', 'lunge'])).reduce((a, b) => a! + b!, 0)).toBe(7);
    expect(spare({ total: 30, jobs: [{ id: 'a', name: 'a', moves: ['carry'], sets: 12, done: 0 }] })).toBe(18);
  });
  test('a rehearsal knows how many settings grew, and never goes below its smallest', () => {
    expect([grew([2, 1, 1], [1, 1, 1]), grew([2, 2, 0], [1, 1, 1]), grew([1, 1, 1])]).toEqual([1, 2, 0]);
    expect(smaller([2, 0, 1])).toEqual([1, 0, 0]);
  });
  test('three readings are compared in words, never as proof', () => {
    const week = (say: number | null) => ({ date: '4 Jan', say, did: null });
    expect(together([week(3), week(3), week(3), week(6)], 3, 'carry')).toMatch(/doesn’t prove/);
    expect(together([week(6), week(5), week(5), week(3)], 3, 'carry')).toMatch(/don’t say it goes easier/);
    expect(together([week(null), week(4)], 1, 'carry')).toMatch(/One answer/);
  });
  test('real life and training are only compared when both are measured', () => {
    expect([cover({ home: 7, gym: 12, unit: 'kg' }), cover({ home: 75, gym: 40, unit: 'sec' }), cover({ home: null, gym: 40, unit: 'sec' }), cover({ home: 6, gym: null, unit: 'kg' })]).toEqual(['more', 'less', 'open', 'none']);
  });
});
