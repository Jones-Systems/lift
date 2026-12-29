// Straight into the workout: the ten arrangements share one set of rules, and each one asks before it starts, logs a set
// and moves on. How they look, and the live 3D person, need a browser.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, describe, expect, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Lq3Page } from '../../src/features/layouts/lq3/Lq3Page';
import { cueOf, loadWords, MOVES, nowOf, reduce, restLeft, sceneOf, setsDone, setsLeft, START, type Action, type State } from '../../src/features/layouts/lq3/plan';
import { VERSIONS } from '../../src/features/layouts/lq3/versions';
import { MotionProvider } from '../../src/features/shared/motionProvider';

afterEach(async () => { await cleanup(); });
const now = Date.UTC(2026, 11, 29, 12), run = (st: State, ...list: Action[]) => list.reduce(reduce, st), log: Action = { type: 'log', now };
const metrics = { frame: { x: 0, y: 0, width: 402, height: 874 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const press = async (id: string) => { await fireEvent.press(screen.getByTestId(id)); };
const label = () => String(screen.getByTestId('lq3-log').props.accessibilityLabel);

describe('going straight into a workout', () => {
  test.each(VERSIONS.map((v, i) => [v.title, i + 1] as const))('%s: asks first, logs a set and moves to the next', async (_, v) => {
    await render(<SafeAreaProvider initialMetrics={metrics}><MotionProvider reduceMotion><Lq3Page v={v} /></MotionProvider></SafeAreaProvider>);
    expect(screen.queryByTestId('lq3-log')).toBeNull();
    await press('lq3-start');
    expect(label()).toContain('Log set 1');
    await press('lq3-log');
    expect(label()).toContain('Log set 2');
    // In version 1 Undo is on the folded panel, which is only there once the page has been measured.
    if (v === 1) return;
    await press('lq3-undo');
    expect(label()).toContain('Log set 1');
  });

  test('every set brings its own cue, and undo brings back the last one', () => {
    const on = run(START, { type: 'start' }), one = run(on, log);
    expect(cueOf(nowOf(on)).say).toBe('Sit down between your feet');
    expect(cueOf(nowOf(one)).say).toBe('Push the floor away');
    expect(run(one, { type: 'undo' })).toEqual(on);
  });

  test('a change of mind can be taken back, and a half-done workout keeps its sets', () => {
    const short = run(START, { type: 'pick', pick: 'short' });
    expect([setsLeft(START), setsLeft(short)]).toEqual([10, 5]);
    expect(run(short, { type: 'undo' })).toEqual(START);
    expect(run(START, { type: 'pick', pick: 'tomorrow' }, { type: 'today' }).phase).toBe('ready');
    const half = run(START, { type: 'start' }, log, log, { type: 'leave', now });
    expect([half.phase, setsDone(half), setsLeft(half)]).toEqual(['half', 2, 8]);
    expect(run(half, { type: 'carry-on' })).toMatchObject({ phase: 'on', exs: half.exs });
    expect(run(half, { type: 'again' }, { type: 'undo' })).toMatchObject({ phase: 'half', exs: half.exs });
  });

  test('rest is an end time, and the plates add up', () => {
    const one = sceneOf('logged', now);
    expect([restLeft(one, now), restLeft(one, now + 60_000), restLeft(one, now + 500_000)]).toEqual([90, 30, 0]);
    expect(loadWords(MOVES['back-squat'])).toBe('25 lb on each side of the bar');
    expect(loadWords(MOVES['bent-over-row'])).toBe('10 lb on each side of the bar');
    expect(loadWords(MOVES['push-up'])).toBe('No weight needed');
  });
});
