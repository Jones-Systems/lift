// The person leads: every page opens, a day opens where you are, a workout goes from Start to Finish, the week changes on its
// panel and goes back, and what someone can't do is pointed out.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { open as version } from '../../src/daylight/open';
import { Host } from '../../src/daylight/shared/Host';
import { screens } from '../../src/whole/areas';
import { spotsFrom } from '../../src/whole/core/care';
import { launch } from '../../src/whole/core/store';
import type { Facts } from '../../src/whole/core/types';

jest.mock('../../src/movements/figure/Moving', () => ({ Moving: () => null }));
beforeEach(() => { jest.useFakeTimers(); Object.assign(screens, version.screens); });
afterEach(async () => { await cleanup(); jest.useRealTimers(); });

const wait = async (ms: number) => { await act(async () => { jest.advanceTimersByTime(ms); }); };
const open = async (at?: string, state?: string, change?: (f: Facts) => Facts) => { await render(<Host version={version} start={() => { const s = launch(at, state); return change ? { ...s, ...change(s) } : s; }} />); await wait(50); };
const top = (id: string) => screen.getAllByTestId(id).at(-1)!;
const press = async (id: string) => { await fireEvent.press(top(id)); await wait(450); };
const has = (id: string) => screen.queryAllByTestId(id).length > 0;
const says = (id: string) => top(id).props.accessibilityLabel as string;

describe('every page of this version', () => {
  const all = Object.keys(version.screens).flatMap((name) => Object.keys({ start: 0, ...version.screens[name].states }).map((state) => [name, state] as const));
  test.each(all)('%s (%s) opens with a way on', async (name, state) => {
    await open(name, state);
    expect(has('placeholder-screen')).toBe(false);
    expect(['tab-today', 'back', 'sheet-close', 'pause', 'finish', 'finish-done', 'to-today', 'to-hold'].some(has)).toBe(true);
  });
});

describe('today', () => {
  test('lists the movements with the body parts they work, and a tap shows one', async () => {
    await open('today');
    expect(says('show-0')).toContain('Front thighs, glutes'); expect(top('show-0').props.accessibilityState.checked ?? top('show-0').props.accessibilityState.selected).toBe(true);
    await press('show-2'); expect(says('show-2')).toContain('Incline push-up'); expect(top('show-2').props.accessibilityState.checked ?? top('show-2').props.accessibilityState.selected).toBe(true);
  });
  test('a tapped day opens its workout here, and Do it today brings it over', async () => {
    await open('today'); await press('day-2027-01-08');
    expect(screen.getAllByText('Hips and back').length).toBeGreaterThan(0); expect(has('back-today')).toBe(true); expect(has('start')).toBe(false);
    await press('bring'); expect(has('start')).toBe(true); expect(screen.getAllByText('Hips and back').length).toBeGreaterThan(0);
    await press('undo'); expect(screen.getAllByText('Full body').length).toBeGreaterThan(0);
  });
  test('the Workout tab never starts anything by itself', async () => {
    await open('today'); await press('tab-ready'); expect(has('ready')).toBe(true); expect(has('log')).toBe(false);
    await press('do-short'); expect(says('start')).toMatch(/^Start /);
  });
});

describe('a workout', () => {
  test('starts from Today with a warm-up, and goes to the finish with the real numbers', async () => {
    await open('today'); await press('start'); expect(has('warm-up')).toBe(true); await press('warm-skip'); expect(has('log')).toBe(true);
    for (let i = 0; i < 13; i += 1) { await press('log'); if (has('skip-rest')) await press('skip-rest'); }
    expect(has('finish')).toBe(true); expect(screen.getAllByText(/13 sets of 5 movements/).length).toBe(1);
    await press('feel-right'); await press('finish-done'); expect(has('see-log')).toBe(true);
  });
  test('the cues take over after two showings, and a tap goes back and forth', async () => {
    await open('workout', 'movement'); expect(has('cues')).toBe(false); await wait(20_000); expect(has('cues')).toBe(true);
    await press('person'); expect(has('cues')).toBe(false); await press('mat-tap'); expect(has('cues')).toBe(true);
  });
  test('a rest shows the time and what comes next, and can be made longer or shorter', async () => {
    await open('workout', 'rest'); expect(has('between')).toBe(true); const before = screen.getByRole('timer').props.accessibilityLabel as string;
    await press('more-rest'); expect(screen.getByRole('timer').props.accessibilityLabel).not.toBe(before); await press('skip-rest'); expect(has('log')).toBe(true);
  });
});

describe('plan and progress', () => {
  test('the week changes as you choose, and goes back in one tap', async () => {
    await open('plan'); const sat = () => screen.getByTestId('day-2027-01-09', { includeHiddenElements: true }).props.accessibilityLabel as string; expect(sat()).toContain('nothing planned');
    await press('edit-week'); await press('train-sat'); expect(sat()).toContain('planned'); expect(sat()).not.toContain('nothing planned');
    await press('put-back'); expect(sat()).toContain('nothing planned');
    await press('train-sat'); await press('week-done'); expect(has('sheet')).toBe(false); expect(sat()).not.toContain('nothing planned'); await press('undo'); expect(sat()).toContain('nothing planned');
  });
  test('a movement opens to its sets and cues, and one set can change', async () => {
    await open('plan'); await press('move-goblet-squat'); expect(has('cue-0')).toBe(true); const was = says('set-0'); await press('set-0'); await press('edit-reps-up'); expect(says('set-0')).not.toBe(was);
  });
  test('Progress switches what it counts, how far back, and to one movement', async () => {
    await open('progress'); const first = says('bar-0'); await press('what-minutes'); expect(says('bar-0')).not.toBe(first); await press('span-year'); expect(has('bar-11')).toBe(true);
    await press('only-goblet-squat'); expect(has('rise')).toBe(true); expect(has('what-minutes')).toBe(false); await press('bar-11'); expect(has('inside')).toBe(true);
  });
});

test('a sore knee is pointed out on Today and can be worked around on Plan', async () => {
  await open('plan', undefined, (f) => ({ ...f, areas: { ...f.areas, body: { ...f.areas.body, sore: spotsFrom(['knee'], false) } } }));
  expect(has('work-around')).toBe(true); await press('work-around'); expect(has('work-around')).toBe(false); expect(has('undo')).toBe(true);
});
