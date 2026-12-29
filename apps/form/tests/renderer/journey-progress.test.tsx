import React from 'react';
import { Platform } from 'react-native';
import { describe, expect, jest, test } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { makeWeek } from '../../src/journeys/dates';
import type { Journey } from '../../src/journeys/model';
import type { Entry, JourneyPort, Move, Session } from '../../src/journeys/port';
import { Progress, SessionDetail } from '../../src/journeys/progress';
import { loadOf, nextLoad, shownLoad } from '../../src/journeys/tempo/load';
import { completed, highlights, ledger, summarize, workout } from '../../src/journeys/progress/records';

const press: Move = {
  key: 'a', id: 'press', name: 'Floor press', kind: 'weighted', loadLabel: 'Each dumbbell',
  sets: 2, reps: 8, kg: 40, restSeconds: 60, focus: '', steps: [], cues: [], constraints: [], movement: null, equipment: '',
};
const entry = (id: string, patch: Partial<Entry> = {}): Entry =>
  ({ id, key: press.key, number: 1, reps: 8, kg: 10, ...patch });
function session(day: string, sets = [entry(day)], moves = [press]): Session {
  return {
    id: day, startedAt: day + 'T12:00:00Z', completedAt: day + 'T12:15:30Z', sets,
    routine: { name: 'Full body', id: 'plan', minutes: 30, moves },
  };
}

function journey(patch: Partial<JourneyPort> = {}): Journey {
  const noop = () => {};
  const data: JourneyPort = {
    variant: 'harbor', name: '', prefs: { unit: 'kg', reducedMotion: true, largeText: false,
      advanced: false, rate: 1, speak: false, restSeconds: 60 },
    history: [], receipt: null, active: null, paused: null, historyLoading: false, busy: false, locked: false,
    catalog: [], primary: {}, plans: [], plan: null, selectPlan: noop, updatePrefs: noop, pin: noop,
    clearReceipt: noop, start: noop, resume: noop, leave: noop, save: noop, remove: noop, finish: noop,
    schedule: { value: { revision: 1, derived: false, zone: 'America/New_York', today: '2026-12-12',
      template: [], changes: [], days: [] }, change: noop, busy: false },
    ...patch,
  };
  return {
    data, variant: data.variant, route: { page: 'progress' }, tab: 'progress', week: makeWeek(data),
    quiet: true, large: false, run: null, setup: { aim: 'strength', gear: 'dumbbells', minutes: 10,
      experience: 'new', days: [1], unit: 'kg', practiceKg: 5, practiceReps: 10 },
    preview: session('2026-12-01').routine, setSetup: noop, acceptSetup: noop, begin: noop,
    go: jest.fn<Journey['go']>(), back: jest.fn(), select: jest.fn<Journey['select']>(), home: noop, leave: noop, notify: noop,
  };
}
const button = (name: string | RegExp) => screen.getByRole('button', { name });

describe('Journey progress', () => {
  test('volume reflects the entered pounds after gram-precision storage without rounding arbitrary kg', () => {
    const first = session('2026-12-01', [entry('set-1', { kg: 22.68 })]); // 50 lb
    const next = session('2026-12-03', [entry('set-2', { kg: 22.793 })]); // 50.25 lb
    const rows = completed({ history: [first, next], receipt: first }, 'lb');
    expect(workout(first, 'lb').volumes.get('Each dumbbell')).toBe(400);
    expect(summarize(rows).volumes.get('Each dumbbell')?.total).toBe(802);
    expect(workout(first, 'kg').volumes.get('Each dumbbell')).toBeCloseTo(181.44, 8);
  });

  test('keeps load bases separate, counts the entered weight once and never fills gaps from targets or reports', () => {
    const moves: Move[] = [press, { ...press, id: 'row', key: 'b', loadLabel: 'One dumbbell · reps per side' },
      { ...press, id: 'pull', key: 'c', kind: 'source-reps' }];
    const logged = session('2026-12-02', [
      entry('first'), entry('missing', { number: 2, kg: null }), entry('row', { key: 'b', reps: 4, kg: 5 }),
      entry('source', { key: 'c', kg: null, reported: { state: 'knownValue', value: 100, unit: 'lb', basis: 'total' } }),
      entry('orphan', { key: 'missing' }),
    ], moves);
    const rows = completed({ history: [logged, { ...logged, id: 'unfinished', completedAt: null }], receipt: logged }, 'kg');
    const totals = summarize(rows);
    expect(totals).toMatchObject({ sets: 5, counted: 2, seconds: 930 });
    expect([...rows[0].volumes]).toEqual([['Each dumbbell', 80], ['One dumbbell · reps per side', 20]]);
    expect(workout(logged, 'lb').volumes.get('Each dumbbell')).toBeCloseTo(176.36981);
    expect(totals.movements.size).toBe(3);
  });

  test('matches exercise across occurrences and computes one maximum per workout at the same reps and basis', () => {
    const a = session('2026-12-01', [entry('a'), entry('b', { key: 'other', kg: 12 })],
      [press, { ...press, key: 'other' }]);
    const b = session('2026-12-03', [entry('c', { key: 'later', kg: 14 }), entry('d', { key: 'later', reps: 4, kg: 30 })],
      [{ ...press, key: 'later' }]);
    const c = session('2026-12-04', [entry('new')], [{ ...press, loadLabel: 'Total weight' }]);
    const { movements } = summarize(completed({ history: [c, b, a], receipt: null }, 'kg'));
    const movement = movements.get('press')!;
    expect(movement.history.map(h => h.sets.length)).toEqual([2, 2, 1]);
    // The heaviest set per workout comes first, then one maximum per workout at each rep count and basis.
    expect([...movement.series.values()].map(item => item.points.map(p => p.value))).toEqual([[12, 30], [12, 14], [30], [10], [10]]);
    expect([...movement.series.values()][0].metric.label).toBe('Heaviest set · Each dumbbell');
  });

  test('uses civil completion dates, keeps active work separate and drills into the selected chart session', async () => {
    const sunday = { ...session('2026-12-07'), startedAt: '2026-12-07T01:00:00Z', completedAt: '2026-12-07T01:15:30Z' };
    const friday = session('2026-12-11', [entry('f', { kg: 15 })]);
    const active = { ...session('2026-12-12'), completedAt: null };
    const j = journey({ history: [friday, sunday, session('2026-11-03'), session('2025-10-01')], active, receipt: friday });
    const view = await render(<Progress j={j} />);
    expect(screen.getByLabelText('Workouts, 2')).toBeTruthy();
    expect(screen.getByText('100 kg per workout · 2 workouts')).toBeTruthy();
    expect(screen.getByLabelText('This month, 200 kg lifted')).toBeTruthy();
    expect(screen.getByLabelText('This year, 280 kg lifted')).toBeTruthy();
    expect(screen.getByLabelText('All time, 360 kg lifted')).toBeTruthy();
    expect(screen.getByText('Total lifted · 120 kg')).toBeTruthy();
    expect(screen.getByText(/1 confirmed set · separate/)).toBeTruthy();
    const trend = () => screen.getByRole('adjustable', { name: 'Total lifted by workout' });
    // A missing pointer coordinate must never open the latest workout by accident.
    await fireEvent(trend(), 'press', { nativeEvent: {} });
    expect(j.go).not.toHaveBeenCalled();
    expect(trend().props.accessibilityValue.now).toBe(2);
    await fireEvent.press(trend(), { nativeEvent: { locationX: 0 } });
    expect(trend().props.accessibilityValue.text).toContain('Dec 6, 2026, 80 kg');
    await fireEvent.press(button(/Open Full body, Dec 6, 2026, 80 kg/));
    expect(j.go).toHaveBeenCalledWith('detail', { session: sunday });
    await fireEvent(trend(), 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
    await fireEvent(trend(), 'accessibilityAction', { nativeEvent: { actionName: 'activate' } });
    expect(j.go).toHaveBeenLastCalledWith('detail', { session: friday });
    // Four weeks ends today; twelve weeks reaches Nov 3; all time includes last year.
    await fireEvent.press(button('12 weeks'));
    expect(screen.getByLabelText('Workouts, 3')).toBeTruthy();
    await fireEvent.press(button('All time'));
    expect(screen.getByLabelText('Workouts, 4')).toBeTruthy();
    await fireEvent.press(button('4 weeks'));
    expect(screen.getByLabelText('Workouts, 2')).toBeTruthy();
    await view.rerender(<Progress j={journey({ history: [friday] })} />);
    expect(screen.getByLabelText('Workout, 1')).toBeTruthy();
  });

  test('maps scaled web taps, drags and keyboard selection to the workout that opens', async () => {
    const os = Platform.OS;
    Object.defineProperty(Platform, 'OS', { value: 'web', configurable: true });
    try {
      const history = ['2026-12-11', '2026-12-08', '2026-12-01'].map(day => session(day));
      const j = journey({ history });
      await render(<Progress j={j} />);
      const slider = () => screen.getByLabelText('Total lifted by workout');
      const currentTarget = {
        getBoundingClientRect: () => ({ left: 60, width: 160 }),
        setPointerCapture: jest.fn(), hasPointerCapture: () => true,
      };
      const key = (key: string) => fireEvent(slider(), 'keyDown', { key, preventDefault: jest.fn() });
      expect(slider().props.role).toBe('slider');
      expect(slider().props['aria-valuenow']).toBe(3);
      await fireEvent(slider(), 'pointerDown', { currentTarget, button: 0, pointerId: 9, isPrimary: true, clientX: 66 });
      expect(currentTarget.setPointerCapture).toHaveBeenCalledWith(9);
      expect(slider().props['aria-valuetext']).toContain('Dec 1, 2026');
      await fireEvent(slider(), 'pointerMove', { currentTarget, pointerId: 9, clientX: 140 });
      expect(slider().props['aria-valuenow']).toBe(2);
      await key('End');
      expect(slider().props['aria-valuenow']).toBe(3);
      await key('ArrowLeft');
      expect(slider().props['aria-valuetext']).toContain('Dec 8, 2026');
      await key('Home');
      expect(j.go).not.toHaveBeenCalled();
      await key('Enter');
      expect(j.go).toHaveBeenCalledWith('detail', { session: history[2] });
    } finally {
      Object.defineProperty(Platform, 'OS', { value: os, configurable: true });
    }
  });

  test('keeps the first visit, partial history, loading and unloaded movement comparison distinct', async () => {
    const j = journey({ variant: 'tempo', historyLoading: true });
    j.large = true;
    const view = await render(<Progress j={j} />);
    expect(screen.getByText('Loading workouts…')).toBeTruthy();
    expect(screen.queryByText(/Your first workout/)).toBeNull();
    j.data.historyLoading = false;
    await view.rerender(<Progress j={j} />);
    await fireEvent.press(button('Go to Today'));
    expect(j.select).toHaveBeenCalledWith('today');
    const squat: Move = { ...press, key: 'b', id: 'squat', name: 'Squat', kind: 'unloaded', loadLabel: 'Bodyweight', kg: null };
    const make = (day: string, reps: number) => session(day,
      [entry('a', { kg: null }), entry('b', { key: 'b', reps, kg: null })], [press, squat]);
    const more = jest.fn();
    j.data = { ...j.data, history: [make('2026-12-04', 12), make('2026-12-03', 9)], moreHistory: more };
    await view.rerender(<Progress j={j} />);
    expect(screen.getByText(/Partial history/)).toBeTruthy();
    expect(screen.queryByText(/Total lifted/)).toBeNull();
    expect(screen.getByText('Confirmed sets')).toBeTruthy();
    await fireEvent.press(button('Choose movement, Floor press'));
    await fireEvent.press(button('Squat'));
    expect(screen.getByRole('adjustable', { name: 'Squat strength history' }).props.accessibilityValue.text).toContain('12 reps');
    expect(screen.getByText('Previous · Dec 3, 2026 · 9 reps')).toBeTruthy();
    await fireEvent.press(button('Load older workouts'));
    expect(more).toHaveBeenCalledTimes(1);
    j.data = { ...j.data, historyLoading: true };
    await view.rerender(<Progress j={j} />);
    expect(button('Load older workouts').props.accessibilityState.disabled).toBe(true);
  });

  test('totals lifted weight by calendar month, year and all time, and names records only against earlier saved work', () => {
    const rows = completed({ history: [session('2026-12-11', [entry('a', { kg: 20 })]), session('2026-11-20'),
      session('2025-12-30')], receipt: null }, 'kg');
    expect(ledger(rows, '2026-12-12')).toEqual({ month: 160, year: 240, all: 320 });
    const earlier = session('2026-12-01', [entry('e', { kg: 12 })]);
    const today = session('2026-12-12', [entry('t1', { kg: 14, reps: 6 }), entry('t2', { number: 2, kg: 16, reps: 5 })]);
    const all = completed({ history: [earlier, today], receipt: today }, 'kg');
    expect(highlights(today, all, 'kg')).toEqual([{ name: 'Floor press', basis: 'Each dumbbell', value: 16, reps: 5, unit: 'kg', best: 'record' }]);
    expect(highlights(earlier, all, 'kg')[0].best).toBe('first');
    const later = session('2026-12-13', [entry('l', { kg: 15 })]);
    expect(highlights(later, completed({ history: [earlier, today, later], receipt: null }, 'kg'), 'kg')[0].best).toBe('steady');
  });

  test('logs body weight for today in the display unit and shows the change across the chosen range', async () => {
    const log = jest.fn();
    const entries = [{ date: '2026-10-05', kg: 85 }, { date: '2026-11-23', kg: 84.2 }, { date: '2026-12-07', kg: 83.6 }];
    const j = journey({ prefs: { unit: 'lb', reducedMotion: true, largeText: false, advanced: false, rate: 1, speak: false, restSeconds: 60 },
      body: { entries, log } });
    const view = await render(<Progress j={j} />);
    expect(screen.getByText('Body weight')).toBeTruthy();
    expect(screen.getAllByText('184.3')).toHaveLength(2); // The latest reading and today's check-in field.
    expect(screen.getByText('Last check-in Dec 7, 2026 · −1.3 lb since Nov 23, 2026')).toBeTruthy();
    expect(screen.getByLabelText(/Body weight trend, 2 check-ins/)).toBeTruthy();
    await fireEvent.press(button('Increase Body weight'));
    await fireEvent.press(button('Save check-in'));
    expect(log).toHaveBeenCalledTimes(1);
    expect(log.mock.calls[0][0]).toBeCloseTo(84.05, 1);
    await view.rerender(<Progress j={journey({ body: undefined })} />);
    expect(screen.queryByText('Body weight')).toBeNull();
  });

  test('reveals actual elapsed time, plan note and original reports without inventing volume or active time', async () => {
    const j = journey({ variant: 'tempo' });
    const logged = session('2026-12-09', [
      entry('a', { kg: null, reported: { state: 'knownValue', unit: 'lb', value: 35, basis: 'assistance' } }),
      entry('b', { kg: null, number: 2, reported: { state: 'unknown', confirmed: true } }),
      entry('c', { key: 'practice', kg: null, reps: null, reported: { state: 'notApplicable', reason: 'timedActivity' } }),
    ], [{ ...press, kind: 'source-reps' }, { ...press, id: 'hold', key: 'practice', kind: 'source-practice' }]);
    logged.routine.note = 'Short plan';
    j.route = { page: 'detail', session: logged };
    await render(<SessionDetail j={j} />);
    expect(screen.getByLabelText('Elapsed, 15 min 30 sec')).toBeTruthy();
    expect(screen.getByText(/Active time is unavailable/)).toBeTruthy();
    expect(screen.getByText('Short plan')).toBeTruthy();
    expect(screen.getByText('8 reps · 35 lb assistance')).toBeTruthy();
    expect(screen.getByText('8 reps · Load unknown')).toBeTruthy();
    expect(screen.getByText('Practice · Timed activity')).toBeTruthy();
    expect(screen.getByText(/Separately reported loads/)).toBeTruthy();
    expect(screen.queryByText(/kg·reps|lb·reps|0 kg/)).toBeNull();
    expect(screen.queryByText(/^Total lifted ·/)).toBeNull();
    await fireEvent.press(button('Back'));
    expect(j.back).toHaveBeenCalledTimes(1);
  });
});

test('Tempo reads a weight the way a dumbbell is marked, in either unit', () => {
  const twenty = 20 * 0.45359237;
  expect(shownLoad(twenty, 'lb')).toBe(20);
  expect(shownLoad(twenty, 'kg')).toBe(9);
  expect(shownLoad(9.3, 'kg')).toBe(9.3);
  expect(shownLoad(10, 'lb')).toBe(22);
  expect(loadOf(twenty, 'kg')).toBe('9');
  expect(loadOf(102.5, 'lb')).toBe('102.5');
  expect([nextLoad(9, 2.5, 1), nextLoad(10, 2.5, 1), nextLoad(12.5, 2.5, -1), nextLoad(8, 1, 1)]).toEqual([10, 12.5, 10, 9]);
});
