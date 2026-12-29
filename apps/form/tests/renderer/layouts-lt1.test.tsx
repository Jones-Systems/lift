// The ten clinical Today layouts: each goes from Today to a saved workout, a change can be undone, and nothing starts unasked.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, describe, expect, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { TodayApp } from '../../src/features/layouts/lt1';
import { minutesOf, planFor, setsIn, TODAY } from '../../src/features/layouts/lt1/data';
import { initial, reduce, weekLoad, type Action, type State } from '../../src/features/layouts/lt1/model';
import { VERSIONS } from '../../src/features/layouts/lt1/versions';

afterEach(async () => { await cleanup(); });
const T0 = Date.UTC(2026, 9, 7, 9, 41), run = (s: State, ...actions: Action[]) => actions.reduce(reduce, s);

describe('the ten versions', () => {
  test.each(VERSIONS.map((v, i) => [v.title, i + 1] as const))('%s goes from Today to a logged set, back out, and home', async (_, version) => {
    await render(<TodayApp version={version} />);
    expect(screen.getByTestId('today')).toBeTruthy();
    expect(screen.queryByTestId('log')).toBeNull();
    await fireEvent.press(screen.getByTestId('start'));
    if (screen.queryByTestId('begin')) await fireEvent.press(screen.getByTestId('begin'));
    await fireEvent.press(screen.getByTestId('log'));
    expect(screen.getByTestId('rest')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('undo'));
    expect(screen.queryByTestId('rest')).toBeNull();
    await fireEvent.press(screen.getByTestId('log'));
    await fireEvent.press(screen.getByTestId('end'));
    await fireEvent.press(screen.getByTestId('end'));
    await fireEvent.press(screen.getByTestId('save'));
    expect(screen.getByTestId('today')).toBeTruthy();
  });
});

describe('the shared state', () => {
  test('a workout fits the minutes asked for and keeps the first movements', () => {
    for (const m of [10, 15, 20, 25, 30, 35, 40, 45, 50]) expect(minutesOf(planFor(m))).toBeLessThanOrEqual(m);
    expect(setsIn(planFor(35))).toBe(12);
    expect(planFor(10)[0].id).toBe('back-squat');
  });
  test('moving today to another day can be undone', () => {
    const s = initial('ready', T0), moved = run(s, { type: 'move-to', date: 8 });
    expect([moved.days[TODAY], moved.days[8]]).toEqual(['rest', 'planned']);
    expect(run(moved, { type: 'undo' }).days).toEqual(s.days);
  });
  test('a drag through several times is taken back with one undo', () => {
    const s = initial('ready', T0), moved = run(run(s, { type: 'at', at: s.at + 15 }), { type: 'at', at: s.at + 30 });
    expect([moved.at, moved.notice?.place]).toEqual([s.at + 30, 'time']);
    expect(run(moved, { type: 'undo' }).at).toBe(s.at);
  });
  test('every set leads to the end, and the week counts them', () => {
    let s = run(initial('ready', T0), { type: 'start', now: T0 });
    const before = weekLoad(s).Chest.done;
    for (let i = 0; i < 12; i += 1) s = run(s, { type: 'log', now: T0 });
    expect(s.phase).toBe('done');
    expect(weekLoad(s).Chest.done).toBe(before + 3);
    expect(run(s, { type: 'close' }).days[TODAY]).toBe('done');
  });
  test('a pause holds the rest and the clock', () => {
    const s = run(initial('ready', T0), { type: 'start', now: T0 }, { type: 'log', now: T0 }, { type: 'pause', now: T0 + 10_000 }, { type: 'resume', now: T0 + 70_000 });
    expect(s.startedAt).toBe(T0 + 60_000);
    expect(s.rest?.ends).toBe(T0 + 150_000);
  });
});
