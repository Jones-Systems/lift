// "Flip it over": the main path through a workout on the two-sided panel. The turn itself and the live 3D person need a
// browser; here the panel turns at once and a still picture stands in, as with Reduce Motion on a phone.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, describe, expect, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { FlowWk2 } from '../../src/features/flows/wk2';
import { launch, reducer, setNow, sideOf, type Action, type State } from '../../src/features/flows/wk2/model';
import { MotionProvider } from '../../src/features/shared/motionProvider';

afterEach(async () => { await cleanup(); });
const now = Date.UTC(2026, 11, 29, 12), run = (st: State, ...list: Action[]) => list.reduce(reducer, st);
const start: Action = { type: 'start' }, log: Action = { type: 'log', now };
const press = async (id: string) => { await fireEvent.press(screen.getByTestId(id)); };
const facing = () => (screen.queryByTestId('wk2-to-cues') ? 'move' : 'cues');

describe('doing a set on a panel with two sides', () => {
  test('asks before it starts, turns over, and logs from either side', async () => {
    await render(<MotionProvider reduceMotion><FlowWk2 /></MotionProvider>);
    expect(screen.queryByTestId('wk2-log')).toBeNull();
    await press('wk2-start');
    expect(facing()).toBe('move');
    await press('wk2-to-cues');
    expect(facing()).toBe('cues');
    expect(screen.getByTestId('wk2-cue-now')).toHaveTextContent('Sit down between your feet');
    await press('wk2-log');
    expect(facing()).toBe('cues');
    expect(screen.getByTestId('wk2-cue-now')).toHaveTextContent('Knees point where your toes point');
    expect(screen.getByTestId('wk2-rest')).toBeTruthy();
    await press('wk2-undo');
    expect(screen.queryByTestId('wk2-rest')).toBeNull();
    expect(screen.getByTestId('wk2-log')).toHaveTextContent('Log set 1');
  });

  test('each exercise keeps the side it was left on, into the next workout', () => {
    let st = run(launch(), start, { type: 'turn', side: 'cues' }, log, log, log, { type: 'next' });
    expect(sideOf(st)).toBe('cues');
    st = run(st, { type: 'turn', side: 'move' }, { type: 'open', at: 0 });
    expect(sideOf(st)).toBe('cues');
    st = run(st, { type: 'finish' }, { type: 'close' });
    expect(st.started).toBe(false);
    expect(st.side).toEqual({ 'back-squat': 'cues', 'push-up': 'move' });
  });

  test('undo puts back a change, a cleared set and an added set, and leaves the side alone', () => {
    const st = run(launch(), start, log, log);
    const changed = run(st, { type: 'edit', set: 0 }, { type: 'step', field: 'reps', by: 2 }, log);
    expect(changed.sets[0][0]).toEqual({ reps: 10, weight: 95 });
    expect(run(changed, { type: 'turn', side: 'cues' }, { type: 'undo' })).toMatchObject({ sets: st.sets, editing: null, side: { 'back-squat': 'cues' } });
    const cleared = run(st, { type: 'edit', set: 0 }, { type: 'clear' });
    expect(setNow(cleared)).toBe(0);
    expect(run(cleared, { type: 'undo' }).sets).toEqual(st.sets);
    expect(run(st, { type: 'add' }, { type: 'undo' }).sets).toEqual(st.sets);
  });
});
