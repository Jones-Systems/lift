// "Moving your week: ten takes" (gallery page set-tmw): the shared plan keeps its promises, and each version can make a
// change, show it, and take it back.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, describe, expect, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { MovingYourWeek, VERSIONS } from '../../src/features/sets/tmw';
import { apply, change, clashText, fitWeek, get, leftOut, minutes, missed, newClashes, PLAN, restore, setsIn, strengthOn, wait, type Change } from '../../src/features/sets/tmw/week';

afterEach(async () => { await cleanup(); });
const press = async (...ids: string[]) => { for (const id of ids) await fireEvent.press(screen.getByTestId(id)); };

describe('the plan', () => {
  test('two hard days for the same area are said plainly, and still allowed', () => {
    const next = apply(PLAN, [{ do: 'move', id: 'lower-0', to: 3 }]), [clash] = newClashes(PLAN, next);
    expect(get(next, 'lower-0').day).toBe(3);
    expect(clash.areas).toEqual(['legs']);
    expect(clashText(clash)).toBe('Lower body tomorrow and Full body on Friday both work your legs hard, with no day between. You can still do it.');
  });
  test('two into one names everything it leaves out', () => {
    const both = get(apply(PLAN, [{ do: 'join', id: 'lower-0', into: 'full-0', day: 4, mins: 45 }]), 'full-0'), planned = setsIn(get(PLAN, 'lower-0').parts) + setsIn(get(PLAN, 'full-0').parts);
    expect(minutes(both)).toBeLessThanOrEqual(45);
    expect(setsIn(both.parts) + leftOut(both.parts).reduce((n, p) => n + p.sets, 0)).toBe(planned);
  });
  test('a change can happen once or every week', () => {
    const move: Change[] = [{ do: 'move', id: 'lower-0', to: 3 }];
    expect(get(apply(PLAN, move), 'lower-1').day).toBe(9);
    expect(['lower-0', 'lower-1', 'lower-2', 'lower-3'].map((id) => get(apply(PLAN, move, true), id).day)).toEqual([3, 10, 17, 24]);
  });
  test('waiting keeps the training days, and a pause keeps every workout', () => {
    const waited = apply(PLAN, wait(PLAN, 'lower-0'));
    expect([4, 7, 9].map((d) => strengthOn(waited, d)?.id)).toEqual(['lower-0', 'full-0', 'upper-1']);
    const paused = change(PLAN, { do: 'pause', weeks: 1 });
    expect(paused.backOn).toBe(7); expect(missed(paused)).toBeUndefined();
  });
  test('no time today finds the workout another day, and putting it back restores the week', () => {
    const next = apply(PLAN, fitWeek(PLAN, [45, 30, 0, 30, 45, 60, 45], false));
    expect(get(next, 'lower-0').day).toBeGreaterThan(2);
    expect(get(restore(next, 'lower-0'), 'lower-0')).toEqual(get(PLAN, 'lower-0'));
  });
});

/** From where a version opens to a saved change, by tapping. */
const PATHS: string[][] = [
  ['came-up', 'why-late', 'use'], ['v2-day-2', 'v2-time-0', 'v2-keep'], ['v3-lower-0', 'v3-keep'], ['v4-share', 'v4-keep'], ['v5-change', 'v5-keep'],
  ['v6-less', 'v6-keep'], ['v7-today', 'v7-move', 'v7-keep'], ['v8-later', 'v8-keep'], ['v9-start', 'v9-save'], ['v10-day-2', 'v10-day-3', 'v10-keep'],
];
test.each(VERSIONS.map((v, i) => [v.title, i] as const))('%s: a change is made, shown and undone', async (_, i) => {
  await render(<MovingYourWeek version={i + 1} state={null} motion="reduced" />);
  await press(...PATHS[i]);
  expect(screen.getByTestId('note')).toBeTruthy();
  await press('undo');
  expect(screen.queryByTestId('note')).toBeNull();
});
test.each(VERSIONS.map((v, i) => [v.title, i] as const))('%s: every named state opens', async (_, i) => {
  for (const state of ['choose', 'changed', 'clash', 'squeeze', 'missed', 'every', 'later']) { await render(<MovingYourWeek version={i + 1} state={state} motion="reduced" />); expect(screen.getByTestId('tmw-root')).toBeTruthy(); await cleanup(); }
});
