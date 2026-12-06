import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { Dimensions, StyleSheet } from 'react-native';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import type { History, Plan, Schedule, Stats, StoredWorkoutSession, WorkoutSession } from '../../src/api/domain';
import { FoundationProvider } from '../../src/features/shared/foundation';
import { IDLE } from '../../src/features/training/ResumeFeedback';
import { TodayScreen } from '../../src/features/training/screens';
import { TrainingSlot } from '../../src/features/training';
import { TC } from '../../src/features/training/copy';
import { HC } from '../../src/features/training/hubCopy';
import type { Remote } from '../../src/features/training/model';
import { flush, mountShellV3, planWire, present, reset } from './shell-v3-harness';

// Today's "Your first plan isn't built yet." card (D5 §4) and Home presenting a workout Ready already started (D5 §3.9).
// The Reanimated mock jumps to final values, so these prove structure and wiring, not how anything feels.

// Counts how many times each screen rendered, and records what ActiveWorkout was given.
const mockRenders = { today: 0, activeWorkoutProps: [] as Record<string, unknown>[] };
jest.mock('../../src/features/training/screens', () => {
  const actual = jest.requireActual<typeof import('../../src/features/training/screens')>('../../src/features/training/screens');
  const react = jest.requireActual<typeof import('react')>('react');
  const CountedToday = (props: Record<string, unknown>) => {
    mockRenders.today += 1;
    return react.createElement(actual.TodayScreen as React.ComponentType<Record<string, unknown>>, props);
  };
  return { ...actual, TodayScreen: CountedToday };
});
jest.mock('../../src/features/training/ActiveWorkout', () => {
  const actual = jest.requireActual<typeof import('../../src/features/training/ActiveWorkout')>('../../src/features/training/ActiveWorkout');
  const react = jest.requireActual<typeof import('react')>('react');
  const Recorded = (props: Record<string, unknown>) => {
    mockRenders.activeWorkoutProps.push(props);
    return react.createElement(actual.ActiveWorkout as React.ComponentType<Record<string, unknown>>, props);
  };
  return { ...actual, ActiveWorkout: Recorded };
});

const stamp = '2026-12-01T00:00:00.000Z';
const TODAY = '2026-12-09';
const plan = (id: string, name: string): Plan => ({
  id, name, minutes: 40, revision: 1, archived: false, createdAt: stamp, updatedAt: stamp,
  items: [{ id: `${id}-item`, exerciseId: 'squat', setTarget: 3, repMin: 6, repMax: 10, targetKg: 0 }],
});
const PA = plan('pa', 'Full body A');
const emptyWeek = (): Schedule => ({ revision: 3, derived: false, zone: 'America/New_York', today: TODAY, template: [], changes: [], days: [] });
const ready = <T,>(value: T): Remote<T> => ({ status: 'ready', value, refreshing: false, refreshError: null });
const HISTORY = ready<History>({ items: [], nextBefore: null });
const STATS = ready<Stats>({ completedSessions: 0, confirmedSets: 0, repetitions: 0, volumeKg: 0, byExercise: [],
  units: { load: 'kg', volume: 'kg-repetitions' } } as unknown as Stats);
const ACTIVE: WorkoutSession = {
  id: 'session-1', planId: 'pa', planRevision: 1, revision: 1, status: 'active', startedAt: '2026-12-09T22:05:00.000Z', completedAt: null,
  planSnapshot: { name: 'Full body A', minutes: 40, items: PA.items }, occurrences: [], sets: [],
};

const setFontScale = (fontScale: number) => {
  jest.spyOn(Dimensions, 'get').mockReturnValue({ width: 390, height: 844, scale: 3, fontScale } as never);
};
beforeEach(() => { setFontScale(1); mockRenders.today = 0; mockRenders.activeWorkoutProps = []; });
afterEach(async () => { await cleanup(); reset(); jest.restoreAllMocks(); });

const id = (value: string) => screen.getByTestId(value);
const text = (value: string) => {
  const children = id(value).props.children;
  return Array.isArray(children) ? children.join('') : String(children ?? '');
};

function today(overrides: Partial<React.ComponentProps<typeof TodayScreen>> = {}) {
  const noop = jest.fn();
  const props: React.ComponentProps<typeof TodayScreen> = {
    name: 'Rowan', appMode: 'basic', schedule: ready(emptyWeek()), legacyPlans: [], activePlan: null, active: null, history: HISTORY,
    stats: STATS, start: null, resume: IDLE, entries: [], selectedDate: null, canReschedule: true,
    onSelectDate: noop, onSettings: noop, onStart: noop, onRetryStart: noop, onResume: noop, onGoToWorkout: noop, onReschedule: noop,
    onDoToday: noop, onRestore: noop, onOpenWeek: noop, onOpenWeekly: noop, onChoosePlan: noop, onCreatePlan: noop,
    onRetrySchedule: noop, onRetryHistory: noop, ...overrides,
  };
  return <FoundationProvider reduceMotion scopeKey="s"><TodayScreen {...props} /></FoundationProvider>;
}

describe('the first-plan card', () => {
  test('says what is true, offers Build my plan and Make my own plan, and takes the place of Create a plan', async () => {
    const onBuild = jest.fn(), onCreatePlan = jest.fn();
    await render(today({ firstPlan: { onBuild }, onCreatePlan }));
    expect(id('a-today-first-plan')).toBeTruthy();
    expect(id('a-today-card')).toBeTruthy();
    expect(text('a-first-plan-title')).toBe('Your first plan isn’t built yet.');
    expect(id('a-first-plan-title').props.accessibilityRole).toBe('header');
    expect(text('a-first-plan-body')).toBe('Your answers are saved. Build it now, or make your own.');
    expect(screen.getByText('Build my plan')).toBeTruthy();
    expect(screen.getByText('Make my own plan')).toBeTruthy();
    // D2's own actions and strip stay out of this state.
    expect(screen.queryByTestId('a-today-primary')).toBeNull();
    expect(screen.queryByText('Create a plan')).toBeNull();
    expect(screen.queryByTestId('a-week-strip')).toBeNull();
    await fireEvent.press(id('a-build-first-plan'));
    expect(onBuild).toHaveBeenCalledTimes(1);
    expect(onCreatePlan).not.toHaveBeenCalled();
    await fireEvent.press(id('a-first-plan-make'));
    expect(onCreatePlan).toHaveBeenCalledTimes(1);
    expect(onBuild).toHaveBeenCalledTimes(1);
  });

  test('it also replaces a scheduled day, and an active workout still wins', async () => {
    const week: Schedule = { ...emptyWeek(), template: [{ weekday: 3, planId: 'pa' }],
      days: [{ date: TODAY, planId: 'pa', planName: 'Full body A', status: 'planned' }] };
    await render(today({ schedule: ready(week), legacyPlans: [PA], activePlan: PA, firstPlan: { onBuild: jest.fn() } }));
    expect(screen.queryByTestId('a-today-first-plan')).not.toBeNull();
    expect(screen.queryByTestId('a-week-strip')).toBeNull();
    await cleanup();

    await render(today({ schedule: ready(week), legacyPlans: [PA], activePlan: PA, active: ACTIVE, firstPlan: { onBuild: jest.fn() } }));
    expect(screen.queryByTestId('a-today-first-plan')).toBeNull();
    expect(id('a-today-primary')).toBeTruthy();
    expect(screen.getByText(HC.resumeWorkout)).toBeTruthy();
  });

  test('without the overlay Today is unchanged: Create a plan, and no first-plan card', async () => {
    const onCreatePlan = jest.fn();
    await render(today({ onCreatePlan }));
    expect(screen.queryByTestId('a-today-first-plan')).toBeNull();
    expect(screen.getByText('Create a plan')).toBeTruthy();
    expect(id('a-today-primary')).toBeTruthy();
    await fireEvent.press(id('a-today-primary'));
    expect(onCreatePlan).toHaveBeenCalledTimes(1);
  });

  test('at Large text nothing is given a fixed height, and the copy is the shared training copy', async () => {
    setFontScale(2.35);
    await render(today({ firstPlan: { onBuild: jest.fn() } }));
    for (const testID of ['a-today-card', 'a-first-plan-title', 'a-first-plan-body', 'a-build-first-plan', 'a-first-plan-make']) {
      const style = StyleSheet.flatten(id(testID).props.style) as Record<string, unknown> | undefined;
      expect([testID, style?.height]).toEqual([testID, undefined]);
      expect([testID, style?.maxHeight]).toEqual([testID, undefined]);
      expect([testID, id(testID).props.numberOfLines]).toEqual([testID, undefined]);
    }
    // The actions stack: the card is a column, never a row.
    expect((StyleSheet.flatten(id('a-today-card').props.style) as { flexDirection?: string }).flexDirection ?? 'column').toBe('column');
    expect(text('a-first-plan-title')).toBe(TC.firstPlan.title);
    expect(text('a-first-plan-body')).toBe(TC.firstPlan.body);
  });
});

describe('Home presenting a workout Ready started', () => {
  const PLAN = planWire('pa', 'Full body A');
  const session = (): StoredWorkoutSession => ({
    id: 'session-1', planId: 'pa', planRevision: 1, revision: 1, status: 'active', startedAt: '2026-12-09T22:05:00.000Z', completedAt: null,
    planSnapshot: PLAN, occurrences: [{ id: 'occ-1', itemId: 'pa-item', exerciseId: 'squat', position: 0, target: PLAN.items[0] }], sets: [],
  }) as unknown as StoredWorkoutSession;

  test('the first frame is the workout: Today never renders, the hand-off is acknowledged once, and nothing is started', async () => {
    const acknowledge = jest.fn();
    const handoff = { session: session(), acknowledge };
    const h = await mountShellV3({ plans: [[PLAN]], renderHome: ctx => <TrainingSlot {...ctx} firstWorkout={handoff} /> });
    await screen.findByTestId('screen-workout');
    await flush();
    expect(mockRenders.today).toBe(0);
    expect(present('screen-today')).toBe(false);
    expect(acknowledge).toHaveBeenCalledTimes(1);
    expect(h.calls).not.toContain('POST /v1/workout-sessions');
    // The workout's plan-name line carries the id Ready's head row flew from.
    expect(mockRenders.activeWorkoutProps.length).toBeGreaterThan(0);
    expect(mockRenders.activeWorkoutProps.every(props => props.continuityId === 'today-workout:pa')).toBe(true);
  });

  test('a session that is not active, or from another session, is not presented', async () => {
    const acknowledge = jest.fn();
    await mountShellV3({
      plans: [[PLAN]],
      renderHome: ctx => <TrainingSlot {...ctx} firstWorkout={{ session: { ...session(), status: 'completed' } as StoredWorkoutSession, acknowledge }} />,
    });
    await screen.findByTestId('screen-today');
    expect(present('screen-workout')).toBe(false);
    expect(acknowledge).not.toHaveBeenCalled();
  });

  test('without a hand-off Home starts on Today, as it always has', async () => {
    const h = await mountShellV3({ plans: [[PLAN]] });
    await screen.findByTestId('screen-today');
    expect(present('screen-workout')).toBe(false);
    expect(mockRenders.today).toBeGreaterThan(0);
    expect(h.ctx().firstWorkout).toBeUndefined();
    await act(async () => { await Promise.resolve(); });
  });
});
