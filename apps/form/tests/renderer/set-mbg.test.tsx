// The ten versions of "when the workout has to change halfway": saved sets survive every change and every Undo, the minutes
// are never overspent, pain never leads to a swap, and all ten open on every state.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, describe, expect, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { Shown, VERSIONS } from '../../src/features/sets/mbg';
import { changedFlow, current, fit, linesOf, outText, plan, reducer, secondsOf, setsIn, START, STATES, swapped, understand, USUAL_CHOICES, type Action, type Flow } from '../../src/features/sets/mbg/model';

afterEach(async () => { await cleanup(); });
const run = (f: Flow, ...actions: Action[]) => actions.reduce(reducer, f), save: Action[] = [{ type: 'did' }, { type: 'save', now: 0 }, { type: 'begin' }];

describe('changing a workout halfway', () => {
  test('saved sets survive a swap, a shorter time and every Undo', () => {
    const squats = START.saved, mid = run(changedFlow(), ...save);
    expect(mid.saved.slice(0, 2)).toEqual(squats);
    expect(mid.saved[2]).toMatchObject({ slot: 'bench-press', move: 'push-up' });
    const back = mid.changes.reduce((f, c) => reducer(f, { type: 'undo', id: c.id }), mid);
    expect(back.saved).toEqual(mid.saved);
    expect(back.choices).toEqual(USUAL_CHOICES);
    expect(current(back)).toMatchObject({ move: 'bench-press', todo: 2 });
  });

  test('one change can be undone while the other stays', () => {
    const f = changedFlow(), swap = f.changes.find((c) => c.kind === 'swap')!, left = reducer(f, { type: 'undo', id: swap.id });
    expect(current(left)?.move).toBe('bench-press');
    expect(left.choices.minutes).toBe(12);
    expect(setsIn(plan(left))).toBe(5);
  });

  test('the plan fits the minutes, and says what waits', () => {
    for (const minutes of [2, 3, 5, 8, 12, 15, 20]) for (const way of ['main', 'each'] as const) for (const rest of [60, 90, 120]) {
      const c = fit({ ...USUAL_CHOICES, rest }, START.saved, minutes, way), lines = linesOf(c, START.saved);
      expect(secondsOf(lines, rest)).toBeLessThanOrEqual(minutes * 60);
      expect(lines.reduce((n, l) => n + l.todo + l.out, 0)).toBe(9);
    }
    expect(outText(linesOf(fit(swapped(USUAL_CHOICES, 'bench-press', 'push-up'), START.saved, 12), START.saved))).toBe('one row, two Romanian deadlifts and one calf raise');
  });

  test('reusing the last set fills the numbers and saves nothing', () => {
    const f = reducer(changedFlow(), { type: 'fill' });
    expect(f.draft).toEqual({ reps: 9, kg: null, from: 'last' });
    expect(f.saved).toHaveLength(2);
    expect(reducer(f, { type: 'unfill' }).draft.reps).toBe(10);
    expect(run(f, { type: 'did' }).saved).toHaveLength(2);
  });

  test('pain is heard before anything else', () => {
    expect(understand('the bench is busy and I have 12 minutes')).toEqual({ busy: 'bench', minutes: 12 });
    expect(understand('my shoulder hurts, 12 minutes, bench is busy')).toEqual({ hurt: true });
  });
});

describe('the ten versions', () => {
  test('there are ten, spread over the three styles', () => {
    expect(VERSIONS.map((x) => x.skin)).toEqual([...Array(4).fill('standard'), ...Array(3).fill('refined'), ...Array(3).fill('clinical')]);
  });
  for (let v = 1; v <= 10; v += 1) test(`version ${v} opens on every state`, async () => {
    for (const state of STATES) { await render(<Shown v={v} state={state} live3d={false} />); expect(screen.getByTestId('mbg-root')).toBeTruthy(); await cleanup(); }
  });
  test('something hurts leads to stopping, not to another movement', async () => {
    await render(<Shown v={1} live3d={false} />);
    await fireEvent.press(screen.getByTestId('mbg-pause'));
    await fireEvent.press(screen.getByTestId('mbg-hurts'));
    expect(screen.getByTestId('mbg-hurt')).toBeTruthy();
    expect(screen.queryByText(/push-up/i)).toBeNull();
    await fireEvent.press(screen.getByTestId('mbg-hurt-stop'));
    expect(screen.getByTestId('mbg-saved')).toBeTruthy();
  });
});
