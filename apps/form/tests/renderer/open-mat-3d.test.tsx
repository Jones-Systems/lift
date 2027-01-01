// Open Mat 3D (variant D): starting, logging, resting, pausing and saving a workout, and the name the gallery passes to a
// page that frames it. The live 3D body needs WebGL and is not drawn here; its still pictures stand in, as on a phone.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, describe, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import VariantD from '../../src/variants/d';
import { elapsed, entriesIn, launchState, moveDone, planMoves, planTotals, reducer, type Action, type State } from '../../src/variants/d/model';
import { MOVE_LIST } from '../../src/variants/d/moves';
import { EXERCISE_FILES } from '../../src/features/shared/figure3d/exercises';

afterEach(async () => { await cleanup(); });
const T0 = Date.UTC(2026, 9, 7, 9), run = (s: State, ...actions: Action[]) => actions.reduce(reducer, s);

describe('the workout', () => {
  test('opening the Workout tab lists the workout and does not start it', async () => {
    await render(<VariantD initialScreen="today" />);
    await fireEvent.press(screen.getByTestId('d-tab-workout'));
    expect(screen.getByTestId('d-screen-workout-start')).toBeTruthy();
    expect(screen.queryByTestId('d-log')).toBeNull();
    for (const m of planMoves('full')) expect(screen.getByTestId(`d-start-${m.id}`)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('d-begin'));
    expect(screen.getByTestId('d-log')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('d-tab-today'));
    expect(screen.getByTestId('d-in-progress').props.accessibilityLabel).toBe('Workout in progress: Back squat, set 1 of 3');
  });

  test('only Log set records a set, and a set is recorded once', () => {
    const s = run(launchState('workout'), { type: 'begin', now: T0 }, { type: 'step', field: 'reps', direction: -1 });
    expect(s.logged).toEqual([]);
    const logged = run(s, { type: 'log-set', now: T0 }, { type: 'log-set', now: T0 });
    expect(logged.logged).toEqual([{ move: 0, set: 1, reps: 9, kg: 40 }]);
    expect(logged.session).toMatchObject({ status: 'resting', set: 2 });
    expect(run(logged, { type: 'end-rest' }).logged).toHaveLength(1);
  });

  test('every set of the plan leads to a saved workout with its sets', () => {
    let s = run(launchState('workout'), { type: 'begin', now: T0 });
    for (let i = 0; i < planTotals('full').sets; i += 1) { s = run(s, { type: 'log-set', now: T0 }); if (s.session?.status === 'resting') s = run(s, { type: 'end-rest' }, { type: 'next-set' }); }
    expect(s.session?.status).toBe('complete');
    s = run(s, { type: 'save', now: T0 + 30 * 60_000 });
    expect(s).toMatchObject({ tab: 'progress', session: null, party: { minutes: 30 } });
    expect(s.history[0]).toMatchObject({ sets: 11, min: 30, partial: false });
    expect(entriesIn(s, s.history[0].id).map((e) => e.reps.length)).toEqual([3, 3, 3, 1, 1]);
    expect(run(s, { type: 'party-over', see: true })).toMatchObject({ sheet: 'history', historyOpen: s.history[0].id, party: null });
  });

  test('a pause stops every clock, and going on takes up where it was', () => {
    let s = run(launchState('workout'), { type: 'begin', now: T0 }, { type: 'log-set', now: T0 + 10_000 }, { type: 'pause', now: T0 + 20_000 });
    expect(elapsed(s.session!, T0 + 500_000)).toBe(20);
    s = run(s, { type: 'close-sheet', now: T0 + 120_000 });
    expect(elapsed(s.session!, T0 + 120_000)).toBe(20);
    expect(s.session!.restEndsAt).toBe(T0 + 70_000 + 100_000);
  });

  test('help from a pause: lighter, skipping, or the coach with the workout still paused', () => {
    const s = run(launchState('workout'), { type: 'begin', now: T0 }, { type: 'pause', now: T0 });
    expect(run(s, { type: 'lighter' }).draft.kg).toBe(35);
    const skipped = run(s, { type: 'skip-move' });
    expect(skipped.session).toMatchObject({ move: 1, set: 1, status: 'active' });
    expect(moveDone(skipped)).toBe(false);
    const coach = run(s, { type: 'close-sheet', now: T0 }, { type: 'ask-coach', now: T0 + 1000 });
    expect(coach).toMatchObject({ tab: 'coach', session: { pausedAt: T0 + 1000 } });
    expect(run(coach, { type: 'go', to: 'workout', now: T0 + 5000 }).session?.pausedAt).toBeNull();
  });

  test('a rest has pages to step through both ways', async () => {
    await render(<VariantD initialScreen="workout" initialState="resting" />);
    expect(screen.getByText('Breathe in')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('d-rest-forward'));
    expect(screen.getByText('Back squat · 40 kg')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('d-rest-forward'));
    expect(screen.getByText('Back squat, set 2')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('d-rest-back'));
    expect(screen.getByText('Back squat · 40 kg')).toBeTruthy();
    expect(screen.queryByTestId('d-log')).toBeNull();
  });
});

describe('the screens', () => {
  test('every movement in the app is one the 3D body has', () => {
    expect(MOVE_LIST).toHaveLength(12);
    for (const m of MOVE_LIST) expect(EXERCISE_FILES[m.id]).toBeTruthy();
  });

  test.each(['today', 'plan', 'workout', 'coach', 'progress'] as const)('%s shows the credit the 3D model needs', async (tab) => {
    await render(<VariantD initialScreen={tab} />);
    expect(screen.getByText(/BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4\.0 International/)).toBeTruthy();
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  test('Movements covers the screen by name and gives it back', async () => {
    const onOverlayChange = jest.fn();
    await render(<VariantD initialScreen="today" onOverlayChange={onOverlayChange} />);
    await act(async () => { await Promise.resolve(); });
    await fireEvent.press(screen.getByTestId('d-all-moves'));
    expect(onOverlayChange).toHaveBeenLastCalledWith('Movements');
    await fireEvent.press(screen.getByTestId('d-pick-deadlift'));
    expect(screen.getByTestId('d-moves-heading').props.children).toBe('Deadlift');
    await fireEvent.press(screen.getByTestId('d-moves-close'));
    expect(onOverlayChange).toHaveBeenLastCalledWith(null);
  });
});
