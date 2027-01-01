// The whole app: every screen opens with the shared navigation, and one plan, one workout and one history run through all of them.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, describe, expect, jest, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { screens } from '../../src/whole/areas';
import { addDays, TODAY } from '../../src/whole/core/dates';
import { beginWorkout, endRest, finishWorkout, fromFirst, heaviest, lastTime, logSet, moveWorkout, pause, resume, sayLast, sayMove, swapNow, todays, totalLifted, workoutOn } from '../../src/whole/core/facts';
import { standIns } from '../../src/whole/core/standIns';
import { sample } from '../../src/whole/core/sample';
import { launch } from '../../src/whole/core/store';
import { WholeApp } from '../../src/whole/Shell';

// The small moving pictures need a frame clock the test runtime does not have.
jest.mock('../../src/movements/figure/Moving', () => ({ Moving: () => null }));
afterEach(async () => { await cleanup(); });
const open = (at: string, state?: string) => render(<WholeApp start={() => launch(at, state)} />), T0 = Date.UTC(2027, 0, 6, 12);

describe('screens', () => {
  test.each(Object.keys(screens))('%s opens from its own address', async (name) => {
    await open(name); const { place } = screens[name];
    if (place === 'cover') expect(screen.getByTestId(name)).toBeTruthy(); else expect(screen.getByTestId('tab-today', { includeHiddenElements: true })).toBeTruthy();
    if (place === 'sheet') expect(screen.getByTestId('sheet')).toBeTruthy();
  });
  test('Start goes straight into the workout, and leaving keeps the place', async () => {
    await open('today'); await fireEvent.press(screen.getByTestId('start')); expect(screen.getByTestId('log')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('pause')); await fireEvent.press(screen.getByTestId('leave')); expect(screen.getByTestId('live-strip').props.accessibilityLabel).toBe('Back to your workout, Goblet squat, set 1 of 3');
    await fireEvent.press(screen.getByTestId('tab-plan')); await fireEvent.press(screen.getByTestId('live-strip')); expect(screen.getByTestId('log')).toBeTruthy();
  });
  test('Coach changes the screen under it, and Undo puts it back', async () => {
    await open('today'); await fireEvent.press(screen.getByTestId('coach-button')); await fireEvent.press(screen.getByLabelText('Make today shorter'));
    expect(screen.getByTestId('notice')).toBeTruthy(); expect(screen.getByTestId('start', { includeHiddenElements: true }).props.accessibilityLabel).toBe('Start Full body, 20 minutes');
    await fireEvent.press(screen.getByTestId('undo')); expect(screen.getByTestId('start', { includeHiddenElements: true }).props.accessibilityLabel).toBe('Start Full body, 35 minutes');
  });
});

test('every stand-in names a real screen', () => { expect(Object.values(standIns).flat().filter((name) => !screens[name] && name !== 'first' && name !== 'coach')).toEqual([]); });

describe('one set of facts', () => {
  test('a workout that is logged becomes history, the plan and the last time', () => {
    let f = beginWorkout(sample(), todays(sample())!, T0); for (let i = 0; i < 40 && f.live!.at < f.live!.moves.length; i += 1) f = endRest(logSet(f, T0));
    f = finishWorkout(f, T0 + 34 * 60_000); const [done] = f.sessions;
    expect(done).toMatchObject({ date: TODAY, minutes: 34, name: 'Full body' }); expect(todays(f)!.done).toBe(done.id); expect(lastTime(f, 'goblet-squat')!.session).toBe(done.id);
    expect(totalLifted(done.moves)).toBe(250 + 240 + 240 + 750 + 1200); expect(heaviest(done.moves)!.set.load).toBe(30);
    expect(sayLast(f, 'goblet-squat')).toBe('Goblet squat, Jan 6.\nSet 1: 10 reps, 25 lb\nSet 2: 8 reps, 30 lb\nSet 3: 8 reps, 30 lb');
  });
  test('nothing logged saves nothing', () => { const f = finishWorkout(beginWorkout(sample(), todays(sample())!, T0), T0); expect(f.live).toBeNull(); expect(f.sessions).toHaveLength(sample().sessions.length); });
  test('pausing stops both clocks', () => { const f = resume(pause(logSet(beginWorkout(sample(), todays(sample())!, T0), T0), T0 + 10_000), T0 + 70_000); expect(f.live!.startedAt).toBe(T0 + 60_000); expect(f.live!.restEnds).toBe(T0 + 75_000 + 60_000); });
  test('swapping keeps the sets already done', () => { let f = endRest(logSet(beginWorkout(sample(), todays(sample())!, T0), T0)); f = swapNow(f, 'sit-to-stand'); expect(f.live!.moves[1].id).toBe('sit-to-stand'); expect(f.live!.moves[1].sets).toHaveLength(2); expect(Object.values(f.live!.done)[0]).toHaveLength(1); });
  test('moving onto a busy day changes places', () => { const f = moveWorkout(sample(), 'w1-full', addDays(TODAY, 2)); expect(workoutOn(f, TODAY)!.id).toBe('w1-hips'); expect(workoutOn(f, addDays(TODAY, 2))!.id).toBe('w1-full'); });
  test('first launch starts with no history and no made-up weights', () => {
    const f = fromFirst(sample(), { name: 'Kai', planName: 'Full body', minutes: 20, days: ['wed', 'sat'], units: 'lb', moves: [{ id: 'goblet-squat', sets: 2, amount: 8, unit: 'reps' }], onHold: false });
    expect(f.sessions).toEqual([]); expect(todays(f)!.name).toBe('Full body'); expect(sayMove(todays(f)!.moves[0])).toBe('2 sets, 8 reps, weight found in your first workout');
  });
});
