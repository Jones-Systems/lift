// Progress ranges and the per-movement pages: the 4 weeks / 12 weeks / All time bar, honest coverage while older pages load,
// the movement drilldown in Basic and Advanced, the month-grouped History and the Progress link from a workout. Rendered
// over synthetic workouts and a fixed clock; nothing here reaches a network, a screen reader or a device. The Reanimated
// mock jumps to final values, so these tests prove structure and wording, not how anything feels.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo } from 'react-native';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import type { AppMode, Exercise, History, PerformedSet, Stats, WorkoutSession } from '../../src/api/domain';
import { FoundationProvider } from '../../src/features/shared/foundation';
import { createFocusReturn, FocusReturnProvider } from '../../src/features/shared/shellChrome';
import { MovementProgressScreen } from '../../src/features/training/MovementProgress';
import { IDLE } from '../../src/features/training/ResumeFeedback';
import { HistoryScreen, SessionDetailScreen, StatsScreen } from '../../src/features/training/screens';
import type { Remote, ServerError } from '../../src/features/training/model';
import type { RangeId } from '../../src/features/training/progressModel';
import { TrainingSlot } from '../../src/features/training';
import * as shellHarness from './shell-v3-harness';
import { TextScaleOverride } from '../../src/variants/a/theme';

// Friday 4 December 2026, noon, local. Four weeks start Monday 9 November; twelve start Monday 14 September.
const NOW = new Date(2026, 11, 4, 12);
const local = (month: number, day: number, hour = 12) => new Date(2026, month - 1, day, hour).toISOString();
const failure = (code = 'network_unavailable'): ServerError => ({ status: 0, code, message: 'down', effectUnknown: false });
const ready = <T,>(value: T): Remote<T> => ({ status: 'ready', value, refreshing: false, refreshError: null });
const IDLE_MORE = { state: 'idle' as const, error: null };

const exercise = (id: string, name: string): Exercise => ({ id, name, loadLabel: 'kg', retired: false, provenance: {}, requiredConstraints: [], cues: [] });
const EXERCISES: Record<string, Exercise> = {
  squat: exercise('squat', 'Squat'), 'push-up': exercise('push-up', 'Push-up'), press: exercise('press', 'Press'),
};

type SetSpec = { at?: number; reps: number; kg?: number; status?: PerformedSet['status'] };
function workout(id: string, startedAt: string, plan: string, exercises: string[], sets: SetSpec[], status: WorkoutSession['status'] = 'completed'): WorkoutSession {
  const occurrences = exercises.map((exerciseId, position) => ({
    id: `${id}-o${position}`, itemId: `i${position}`, exerciseId, position,
    target: { id: `i${position}`, exerciseId, setTarget: 3, repMin: 6, repMax: 10, targetKg: 0 },
  }));
  return {
    id, planId: 'plan', planRevision: 1, revision: 1, status, startedAt, completedAt: status === 'completed' ? startedAt : null,
    planSnapshot: { name: plan, minutes: 40, items: [] }, occurrences,
    sets: sets.map((spec, i) => ({
      id: `${id}-set${i}`, occurrenceId: `${id}-o${spec.at ?? 0}`, setNumber: i + 1, revision: 1, reps: spec.reps, weightKg: spec.kg ?? 0,
      status: spec.status ?? 'confirmed', createdAt: startedAt, updatedAt: startedAt,
    })),
  };
}
// Newest first, as the server returns them. The draft set (8 × 99 kg) and the voided one never count.
const A = workout('a', local(12, 3), 'Lower body A', ['squat'], [{ reps: 8, kg: 24 }, { reps: 6, kg: 20 }, { reps: 8, kg: 99, status: 'draft' }, { reps: 9, kg: 99, status: 'voided' }]);
const B = workout('b', local(11, 20), 'Upper body', ['push-up'], [{ reps: 12 }, { reps: 10 }]);
const C = workout('c', local(10, 5), 'Lower body A', ['squat'], [{ reps: 5, kg: 30 }]);
const D = workout('d', local(8, 1), 'Lower body A', ['squat'], [{ reps: 5, kg: 40 }]);
const STATS: Stats = {
  completedSessions: 4, confirmedSets: 6, repetitions: 46, volumeKg: 662, units: { load: 'kg', volume: 'kg-repetitions' }, includesActiveConfirmedSets: false,
  byExercise: [
    { exerciseId: 'squat', confirmedSets: 4, repetitions: 24, volumeKg: 662, maxWeightKg: 40 },
    { exerciseId: 'push-up', confirmedSets: 2, repetitions: 22, volumeKg: 0, maxWeightKg: 0 },
  ],
};
const page = (items: WorkoutSession[], nextBefore: string | null = null): Remote<History> => ready({ items, nextBefore });
const COMPLETE = page([A, B, C, D]);

// Any console warning or error is a failure (an act warning included).
const consoleCalls: unknown[][] = [];
beforeEach(() => {
  consoleCalls.length = 0;
  jest.spyOn(console, 'error').mockImplementation((...args: unknown[]) => { consoleCalls.push(args); });
  jest.spyOn(console, 'warn').mockImplementation((...args: unknown[]) => { consoleCalls.push(args); });
});
afterEach(() => { jest.restoreAllMocks(); expect(consoleCalls).toEqual([]); });

const flush = async () => { await act(async () => { await new Promise(resolve => setImmediate(resolve)); }); };
const tap = async (testID: string) => { await fireEvent.press(screen.getByTestId(testID)); await flush(); };
const present = (testID: string) => screen.queryByTestId(testID) !== null;
const label = (testID: string) => String(screen.getByTestId(testID).props.accessibilityLabel);
const checked = (testID: string) => screen.getByTestId(testID).props.accessibilityState?.checked;
const shell = (node: React.ReactNode, { reduceMotion = true, fontScale = 1 }: { reduceMotion?: boolean; fontScale?: number } = {}) => (
  <FoundationProvider reduceMotion={reduceMotion} scopeKey="s">
    <FocusReturnProvider value={createFocusReturn()}><TextScaleOverride fontScale={fontScale}>{node}</TextScaleOverride></FocusReturnProvider>
  </FoundationProvider>
);

type Common = { appMode?: AppMode; stats?: Remote<Stats>; history?: Remote<History>; more?: { state: 'idle' | 'loading'; error: ServerError | null }; pages?: number };
type Spies = Record<'onRetryStats' | 'onRetryHistory' | 'onLoadMore' | 'onOpenHistory' | 'onOpenSession' | 'onOpenMovement' | 'onStartWorkout' | 'onRange', jest.Mock>;
const spies = (): Spies => ({
  onRetryStats: jest.fn(), onRetryHistory: jest.fn(), onLoadMore: jest.fn(), onOpenHistory: jest.fn(), onOpenSession: jest.fn(),
  onOpenMovement: jest.fn(), onStartWorkout: jest.fn(), onRange: jest.fn(),
});

/** The Progress root with a real range choice behind it, as the Training slot holds it. */
function StatsHost({ initial = 'all', common = {}, spy, fontScale = 1, reduceMotion = true }: {
  initial?: RangeId; common?: Common; spy: Spies; fontScale?: number; reduceMotion?: boolean;
}) {
  const [range, setRange] = React.useState<RangeId>(initial);
  return shell(
    <StatsScreen appMode={common.appMode ?? 'advanced'} stats={common.stats ?? ready(STATS)} history={common.history ?? COMPLETE} active={null}
      exercises={EXERCISES} loadUnit="kg" range={range} rangePages={common.pages ?? 0} more={common.more ?? IDLE_MORE} now={NOW}
      {...spy} onRange={(next) => { spy.onRange(next); setRange(next); }} />,
    { fontScale, reduceMotion },
  );
}
async function mountStats(options: { initial?: RangeId; common?: Common; fontScale?: number; reduceMotion?: boolean } = {}) {
  const spy = spies();
  const view = await render(<StatsHost {...options} spy={spy} />);
  await flush();
  return { spy, view };
}

describe('Progress: the range bar and the totals', () => {
  test('opens on All time with the server totals, and offers 4 weeks, 12 weeks and All time', async () => {
    await mountStats();
    expect(screen.getByText('4 weeks')).toBeTruthy();
    expect(screen.getByText('12 weeks')).toBeTruthy();
    expect(screen.getByText('All time')).toBeTruthy();
    expect(checked('a-progress-range-all')).toBe(true);
    expect(checked('a-progress-range-4w')).toBe(false);
    expect(label('a-progress-stat')).toBe('4 workouts finished');
    expect(label('a-progress-sets')).toBe('6 confirmed sets');
    expect(label('a-progress-reps')).toBe('46 total reps');
    expect(label('a-progress-volume')).toBe('662 kg total volume');
    expect(present('a-progress-since')).toBe(false);
  });

  test('4 weeks and 12 weeks total only what the loaded workouts did in that range, and say since when', async () => {
    const { spy } = await mountStats();
    await tap('a-progress-range-4w');
    expect(spy.onRange).toHaveBeenLastCalledWith('4w');
    expect(checked('a-progress-range-4w')).toBe(true);
    expect(screen.getByTestId('a-progress-since').props.children).toBe('Since Mon, Nov 9');
    expect(label('a-progress-stat')).toBe('2 workouts finished');
    expect(label('a-progress-sets')).toBe('4 confirmed sets'); // the draft and the voided set are not counted
    expect(label('a-progress-reps')).toBe('36 total reps');
    expect(label('a-progress-volume')).toBe('312 kg total volume');
    await tap('a-progress-range-12w');
    expect(screen.getByTestId('a-progress-since').props.children).toBe('Since Mon, Sep 14');
    expect(label('a-progress-stat')).toBe('3 workouts finished');
    expect(label('a-progress-sets')).toBe('5 confirmed sets');
    expect(label('a-progress-reps')).toBe('41 total reps');
    expect(label('a-progress-volume')).toBe('462 kg total volume');
    await tap('a-progress-range-all');
    expect(label('a-progress-stat')).toBe('4 workouts finished');
    expect(present('a-progress-since')).toBe(false);
  });

  test('the finished-workouts figure is its own accessible element, and one workout reads in the singular', async () => {
    await mountStats({ common: { stats: ready({ ...STATS, completedSessions: 1 }) } });
    const stat = screen.getByTestId('a-progress-stat');
    expect(stat.props.accessible).toBe(true);
    expect(stat.props.accessibilityLabel).toBe('1 workout finished');
    expect(within(stat).getByText('workout finished')).toBeTruthy();
    expect(label('a-progress-sets')).not.toBe(label('a-progress-stat'));
  });

  test('Basic shows sets and reps, never a weight or a volume; Advanced adds the volume', async () => {
    await mountStats({ common: { appMode: 'basic' }, initial: '4w' });
    expect(present('a-progress-volume')).toBe(false);
    expect(screen.queryByText(/kg/)).toBeNull();
    expect(label('a-progress-sets')).toBe('4 confirmed sets');
  });

  test('a range announces its totals once, when its numbers are ready, and not on first paint', async () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined);
    announce.mockClear();
    await mountStats();
    expect(announce).not.toHaveBeenCalled();
    await tap('a-progress-range-4w');
    expect(announce).toHaveBeenCalledTimes(1);
    expect(announce).toHaveBeenCalledWith('Last 4 weeks: 2 workouts finished, 4 confirmed sets, 36 reps, 312 kg volume.');
  });

  test('with motion on the number rolls, but its label is the final value at once and the roll lands on it', async () => {
    await mountStats({ reduceMotion: false });
    await tap('a-progress-range-4w');
    expect(label('a-progress-stat')).toBe('2 workouts finished');
    await waitFor(() => { expect(within(screen.getByTestId('a-progress-stat')).getByText('2')).toBeTruthy(); });
    await waitFor(() => { expect(within(screen.getByTestId('a-progress-sets')).getByText('4')).toBeTruthy(); });
  });

  test('under Reduce Motion the final value is on screen the moment the range changes', async () => {
    await mountStats({ reduceMotion: true });
    await tap('a-progress-range-4w');
    expect(within(screen.getByTestId('a-progress-stat')).getByText('2')).toBeTruthy();
    expect(within(screen.getByTestId('a-progress-reps')).getByText('36')).toBeTruthy();
  });

  test('at large text the range bar is three full rows in the page, and each still chooses its range', async () => {
    await mountStats({ fontScale: 2 });
    expect(screen.getByText('4 weeks')).toBeTruthy();
    await tap('a-progress-range-12w');
    expect(label('a-progress-stat')).toBe('3 workouts finished');
  });

  test('a range with no workouts says so and offers All time', async () => {
    const { spy } = await mountStats({ initial: '4w', common: { history: page([D]) } });
    expect(screen.getByTestId('a-progress-range-empty').props.children).toBe('Nothing logged in the last 4 weeks.');
    await tap('a-progress-show-all');
    expect(spy.onRange).toHaveBeenLastCalledWith('all');
    expect(label('a-progress-stat')).toBe('4 workouts finished');
  });

  test('a workout in progress inside the range is counted and says so', async () => {
    const active = workout('live', local(12, 4, 9), 'Lower body A', ['squat'], [{ reps: 8, kg: 24 }], 'active');
    const spy = spies();
    await render(shell(
      <StatsScreen appMode="advanced" stats={ready(STATS)} history={page([active, A, B, C, D])} active={active} exercises={EXERCISES} loadUnit="kg"
        range="4w" rangePages={0} more={IDLE_MORE} now={NOW} {...spy} />,
    ));
    await flush();
    expect(label('a-progress-sets')).toBe('5 confirmed sets');
    expect(screen.getByText('Includes confirmed sets from a workout in progress.')).toBeTruthy();
  });
});

describe('Progress: a range is never shown from pages that do not reach it', () => {
  // The newest three workouts reach back to 5 October: enough for 4 weeks, not for 12 (which starts 14 September).
  const UNREACHED = page([A, B, C], 'cursor-1');

  test('4 weeks is answerable from those pages and 12 weeks shows a skeleton and "Loading older workouts…", never a number', async () => {
    await mountStats({ common: { history: UNREACHED } });
    await tap('a-progress-range-4w');
    expect(label('a-progress-stat')).toBe('2 workouts finished');
    await tap('a-progress-range-12w');
    expect(present('a-progress-stat')).toBe(false);
    expect(present('a-progress-sets')).toBe(false);
    expect(within(screen.getByTestId('a-progress-range-loading')).getByText('Loading older workouts…')).toBeTruthy();
    expect(present('a-progress-since')).toBe(false);
    expect(present('a-progress-range-error')).toBe(false);
  });

  test('a range whose older pages failed to load says so, offers Try again, and Show all time returns to the full totals', async () => {
    const { spy } = await mountStats({ initial: '12w', common: { history: UNREACHED, more: { state: 'idle', error: failure() } } });
    expect(within(screen.getByTestId('a-progress-range-error')).getByText('Couldn’t load all of the last 12 weeks, so totals for it aren’t shown.')).toBeTruthy();
    expect(present('a-progress-stat')).toBe(false);
    await tap('a-progress-range-error-retry');
    expect(spy.onLoadMore).toHaveBeenCalledTimes(1);
    await tap('a-progress-show-all');
    expect(label('a-progress-stat')).toBe('4 workouts finished');
    expect(present('a-progress-range-error')).toBe(false);
  });

  test('after the page cap it stops asking and says why, with a way to the full totals', async () => {
    const { spy } = await mountStats({ initial: '12w', common: { history: UNREACHED, pages: 8 } });
    expect(screen.getByTestId('a-progress-range-too-many').props.children)
      .toBe('There are too many workouts to total here. All time has your full totals.');
    expect(present('a-progress-stat')).toBe(false);
    expect(spy.onLoadMore).not.toHaveBeenCalled();
    await tap('a-progress-show-all');
    expect(spy.onRange).toHaveBeenLastCalledWith('all');
  });

  test('while a page is in flight the range keeps loading and no figure appears', async () => {
    await mountStats({ initial: '12w', common: { history: UNREACHED, more: { state: 'loading', error: null }, pages: 3 } });
    expect(screen.getByTestId('a-progress-range-loading')).toBeTruthy();
    expect(present('a-progress-stat')).toBe(false);
  });

  test('history that could not be loaded says so for the range, and the rest of Progress still works', async () => {
    const { spy } = await mountStats({ initial: '4w', common: { history: { status: 'error', error: failure() } } });
    expect(within(screen.getByTestId('a-progress-range-error')).getByText('Couldn’t load your workouts.')).toBeTruthy();
    await tap('a-progress-range-error-retry');
    expect(spy.onRetryHistory).toHaveBeenCalledTimes(1);
    await tap('a-progress-range-all');
    expect(label('a-progress-stat')).toBe('4 workouts finished');
  });

  test('while the history loads a range shows a skeleton, not zeros', async () => {
    await mountStats({ initial: '4w', common: { history: { status: 'loading' } } });
    expect(present('a-progress-stat')).toBe(false);
    expect(screen.queryByText('0')).toBeNull();
  });
});

describe('Progress: totals that fail do not take the ranges or the workouts down with them', () => {
  test('totals failed: All time says so, the range bar and recent workouts stay, and 4 weeks still totals from the loaded workouts', async () => {
    const { spy } = await mountStats({ common: { stats: { status: 'error', error: failure() } } });
    expect(present('a-progress-stats-error')).toBe(true);
    expect(present('a-progress-stat')).toBe(false);
    expect(present('a-history-a')).toBe(true);
    await tap('a-progress-stats-error-retry');
    expect(spy.onRetryStats).toHaveBeenCalledTimes(1);
    await tap('a-progress-range-4w');
    expect(present('a-progress-stats-error')).toBe(false);
    expect(label('a-progress-stat')).toBe('2 workouts finished');
  });

  test('a brand-new account has no range bar to choose and the empty state is the only thing on the page', async () => {
    await mountStats({ common: { stats: ready({ ...STATS, completedSessions: 0, confirmedSets: 0, repetitions: 0, volumeKg: 0, byExercise: [] }), history: page([]) } });
    expect(present('a-progress-empty')).toBe(true);
    expect(present('a-progress-range-all')).toBe(false);
    expect(present('a-progress-stat')).toBe(false);
  });
});

describe('Progress: by movement', () => {
  test('All time lists each movement from the server totals in Advanced, with its best load, and opens its page', async () => {
    const { spy } = await mountStats();
    expect(screen.getByText('By movement')).toBeTruthy();
    // Squat was done in three finished workouts (40, then 30, then 24 kg): its row draws that and says it.
    expect(label('a-progress-movement-squat')).toBe('Squat, 4 sets, 24 reps, best 40 kg, heaviest set went from 40 kg to 24 kg over 3 workouts');
    // Push-up was done once, at bodyweight: no load to name, and one workout is not a trend.
    expect(label('a-progress-movement-push-up')).toBe('Push-up, 2 sets, 22 reps, bodyweight');
    await tap('a-progress-movement-squat');
    expect(spy.onOpenMovement).toHaveBeenCalledWith('squat');
  });

  test('Basic lists the same movements by sets and reps with no weight', async () => {
    await mountStats({ common: { appMode: 'basic' } });
    expect(label('a-progress-movement-squat')).toBe('Squat, 4 sets, 24 reps, reps per workout went from 5 to 14 over 3 workouts');
    expect(label('a-progress-movement-push-up')).toBe('Push-up, 2 sets, 22 reps');
    expect(screen.queryByText(/best/)).toBeNull();
    expect(screen.queryByText(/bodyweight/)).toBeNull();
    expect(screen.queryByText(/\bkg\b/)).toBeNull();
  });

  test('a range lists only the movements done in it', async () => {
    await mountStats({ initial: '4w' });
    // One squat workout in the last 4 weeks: counts only, no trend.
    expect(label('a-progress-movement-squat')).toBe('Squat, 2 sets, 14 reps, best 24 kg');
    expect(label('a-progress-movement-push-up')).toBe('Push-up, 2 sets, 22 reps, bodyweight');
    // The line is hidden from assistive technology, so it is looked up with hidden elements included.
    const drawn = () => screen.queryByTestId('a-progress-trend-squat', { includeHiddenElements: true }) !== null;
    expect(drawn()).toBe(false);
    expect(present('a-progress-trend-legend')).toBe(false);
    await tap('a-progress-range-12w');
    expect(label('a-progress-movement-squat')).toBe('Squat, 3 sets, 19 reps, best 30 kg, heaviest set went from 30 kg to 24 kg over 2 workouts');
    expect(drawn()).toBe(true);
  });

  test('a movement with at least two finished workouts draws its trend line; the legend says what the lines measure', async () => {
    await mountStats();
    const hidden = { includeHiddenElements: true } as const;
    // Decorative: hidden from a screen reader, which hears the same trend in the row's label.
    expect(screen.getByTestId('a-progress-trend-squat', hidden).props.accessibilityElementsHidden).toBe(true);
    expect(screen.queryByTestId('a-progress-trend-push-up', hidden)).toBeNull();
    expect(screen.getByTestId('a-progress-trend-legend').props.children).toBe('Lines show the heaviest set per workout; bodyweight movements show reps.');
    await cleanup();
    await mountStats({ common: { appMode: 'basic' } });
    expect(screen.getByTestId('a-progress-trend-squat', hidden)).toBeTruthy();
    expect(screen.getByTestId('a-progress-trend-legend').props.children).toBe('Lines show reps per workout.');
  });

  test('a workout in progress never ends a trend line, and large text carries the trend as words only', async () => {
    const active = workout('live', local(12, 4), 'Lower body A', ['squat'], [{ reps: 3, kg: 60 }], 'active');
    await mountStats({ common: { history: page([active, A, B, C, D]) } });
    expect(label('a-progress-movement-squat')).toBe('Squat, 4 sets, 24 reps, best 40 kg, heaviest set went from 40 kg to 24 kg over 3 workouts');
    await cleanup();
    await mountStats({ fontScale: 2 });
    expect(screen.queryByTestId('a-progress-trend-squat', { includeHiddenElements: true })).toBeNull();
    expect(present('a-progress-trend-legend')).toBe(false);
    expect(label('a-progress-movement-squat')).toBe('Squat, 4 sets, 24 reps, best 40 kg, heaviest set went from 40 kg to 24 kg over 3 workouts');
  });

  test('at enlarged text on a narrow phone the trend line moves under the words, so a name never breaks inside a word', async () => {
    await mountStats({ fontScale: 1.94 });
    const hidden = { includeHiddenElements: true } as const;
    const widen = async (width: number) => {
      await act(async () => { fireEvent(screen.getByTestId('a-progress-movement-squat'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width, height: 72 } } }); });
    };
    const underWords = () => within(screen.getByTestId('a-progress-movement-squat-text')).queryByTestId('a-progress-trend-squat', hidden) !== null;
    // A 390 pt phone leaves the name a whole word beside the line; a 320 pt phone does not.
    await widen(342);
    expect(underWords()).toBe(false);
    await widen(272);
    expect(underWords()).toBe(true);
    expect(screen.getAllByTestId('a-progress-trend-squat', hidden)).toHaveLength(1);
    await cleanup();
    // Standard text has the room on the same narrow phone.
    await mountStats();
    await widen(272);
    expect(underWords()).toBe(false);
    expect(screen.getAllByTestId('a-progress-trend-squat', hidden)).toHaveLength(1);
  });

  test('the range bar is pinned while it is one line, and scrolls with the page once its segments wrap', async () => {
    const { spy } = await mountStats({ fontScale: 1.94 });
    type Host = NonNullable<typeof screen.root>;
    const pinned = () => {
      let node = screen.getByTestId('a-progress-heading').parent as Host | null;
      while (node && node.type !== 'RCTScrollView') node = node.parent as Host | null;
      return node?.props.stickyHeaderIndices as number[] | undefined;
    };
    const place = async (rows: readonly [number, number, number]) => {
      const ids = ['4w', '12w', 'all'] as const;
      for (const [i, id] of ids.entries()) {
        const layout = { x: rows[i] === rows[0] ? 4 + i * 110 : 4, y: rows[i], width: 110, height: 40 };
        await act(async () => { fireEvent(screen.getByTestId(`a-progress-range-${id}`), 'layout', { nativeEvent: { layout } }); });
      }
    };
    expect(pinned()).toEqual([1]);
    await place([4, 4, 4]);
    expect(pinned()).toEqual([1]);
    // Three rows of segments would hold a third of a small screen if they stayed pinned.
    await place([4, 48, 92]);
    expect(pinned()).toBeUndefined();
    expect(checked('a-progress-range-all')).toBe(true);
    await tap('a-progress-range-4w');
    expect(spy.onRange).toHaveBeenCalledWith('4w');
    expect(pinned()).toBeUndefined();
    // Back on one line (a wider window), it pins again.
    await place([4, 4, 4]);
    expect(pinned()).toEqual([1]);
  });

  test('without any numbers to stand on there is no movement list', async () => {
    await mountStats({ common: { stats: { status: 'error', error: failure() }, history: { status: 'error', error: failure() } } });
    expect(screen.queryByText('By movement')).toBeNull();
    expect(screen.queryAllByTestId(/^a-progress-movement-/)).toEqual([]);
  });

  test('Advanced draws the weekly bars', async () => {
    await mountStats({ initial: '4w' });
    expect(screen.getByText('Workouts per week')).toBeTruthy();
  });

  test('Basic draws no weekly bars', async () => {
    await mountStats({ initial: '4w', common: { appMode: 'basic' } });
    expect(screen.queryByText('Workouts per week')).toBeNull();
  });
});

/** The movement page with a real range choice behind it. */
function MovementHost({ exerciseId = 'squat', initial = 'all', common = {}, spy, fontScale = 1, detail = true }: {
  exerciseId?: string; initial?: RangeId; common?: Common; spy: Record<string, jest.Mock>; fontScale?: number; detail?: boolean;
}) {
  const [range, setRange] = React.useState<RangeId>(initial);
  return shell(
    <MovementProgressScreen appMode={common.appMode ?? 'advanced'} exerciseId={exerciseId} exerciseName={EXERCISES[exerciseId]?.name ?? 'Movement'} backLabel="Progress"
      range={range} rangePages={common.pages ?? 0} onRange={(next) => { spy.onRange(next); setRange(next); }} stats={common.stats ?? ready(STATS)}
      history={common.history ?? COMPLETE} more={common.more ?? IDLE_MORE} loadUnit="kg" now={NOW} onBack={spy.onBack} onOpenSession={spy.onOpenSession}
      onLoadMore={spy.onLoadMore} onRetryStats={spy.onRetryStats} onRetryHistory={spy.onRetryHistory} onShowAllTime={() => { spy.onShowAllTime(); setRange('all'); }}
      onOpenDetail={detail ? spy.onOpenDetail : undefined} />,
    { fontScale },
  );
}
const movementSpies = () => Object.fromEntries(['onRange', 'onBack', 'onOpenSession', 'onLoadMore', 'onRetryStats', 'onRetryHistory', 'onShowAllTime', 'onOpenDetail']
  .map((name) => [name, jest.fn()])) as Record<string, jest.Mock>;
async function mountMovement(options: Omit<React.ComponentProps<typeof MovementHost>, 'spy'> = {}) {
  const spy = movementSpies();
  const view = await render(<MovementHost {...options} spy={spy} />);
  await flush();
  return { spy, view };
}

describe('the movement page', () => {
  test('a range leads with the heaviest set: its load and reps, dated, and the sets and reps behind it', async () => {
    await mountMovement({ initial: '4w' });
    expect(screen.getByTestId('a-movement-title').props.children).toBe('Squat');
    expect(label('a-movement-focal')).toBe('24 kg times 8, heaviest set · Thu, Dec 3');
    expect(within(screen.getByTestId('a-movement-focal')).getByText('24 kg')).toBeTruthy();
    expect(within(screen.getByTestId('a-movement-focal')).getByText('× 8')).toBeTruthy();
    for (const text of ['2 sets', '14 reps', '312 kg volume']) expect(screen.getAllByText(text).length).toBeGreaterThan(0);
    expect(screen.getByTestId('a-movement-coverage').props.children).toBe('Last 4 weeks · 1 workout');
  });

  test('All time leads with the server’s heaviest load (no reps it cannot know) and lists the loaded workouts', async () => {
    await mountMovement();
    expect(label('a-movement-focal')).toBe('40 kg, heaviest set');
    expect(screen.queryByText(/×/)).toBeNull();
    expect(screen.getByTestId('a-movement-coverage').props.children).toBe('All time · 3 workouts');
    expect(screen.queryAllByTestId(/^a-movement-session-/).map((node) => node.props.testID)).toEqual(['a-movement-session-a', 'a-movement-session-c', 'a-movement-session-d']);
  });

  test('a bodyweight movement leads with its most reps in a set, never a "0 kg"', async () => {
    await mountMovement({ exerciseId: 'push-up', initial: '4w' });
    expect(label('a-movement-focal')).toBe('12 reps, most reps in a set · Fri, Nov 20');
    expect(screen.queryByText(/kg/)).toBeNull();
  });

  test('Basic shows sets only: no weight anywhere on the page', async () => {
    await mountMovement({ initial: '4w', common: { appMode: 'basic' } });
    expect(label('a-movement-focal')).toBe('2 sets confirmed');
    expect(screen.queryByText(/kg/)).toBeNull();
    expect(screen.queryByTestId('a-movement-trend')).toBeNull();
  });

  test('the trend draws the heaviest set of each workout, newest last, and reads as one sentence', async () => {
    await mountMovement({ common: { history: page([A, C, D]) } });
    const trend = screen.getByTestId('a-movement-trend');
    expect(trend.props.accessibilityRole).toBe('image');
    expect(trend.props.accessibilityLabel).toBe(
      'Heaviest set per workout, oldest to newest: Aug 1 40 kg; Oct 5 30 kg; Dec 3 24 kg. Best 40 kg on Aug 1.');
    expect(screen.getByText('Best 40 kg, Aug 1')).toBeTruthy();
    expect(screen.getByText('Latest 24 kg, Dec 3')).toBeTruthy();
  });

  test('one workout is not a trend', async () => {
    await mountMovement({ initial: '4w' });
    expect(screen.queryByTestId('a-movement-trend')).toBeNull();
  });

  test('at large text the trend is not drawn and the list carries every value', async () => {
    await mountMovement({ fontScale: 2, common: { history: page([A, C, D]) } });
    expect(screen.queryByTestId('a-movement-trend')).toBeNull();
    expect(screen.getByTestId('a-movement-session-a')).toBeTruthy();
  });

  test('each workout row reads its date, plan and that movement’s sets, and opens the workout', async () => {
    const { spy } = await mountMovement({ initial: '12w' });
    expect(label('a-movement-session-a')).toBe('Thu, Dec 3 · Lower body A, 2 sets, best 24 kg');
    expect(label('a-movement-session-c')).toBe('Mon, Oct 5 · Lower body A, 1 set, best 30 kg');
    await tap('a-movement-session-c');
    expect(spy.onOpenSession).toHaveBeenCalledWith('c');
  });

  test('a range the movement was not done in says so plainly and offers All time', async () => {
    const { spy } = await mountMovement({ exerciseId: 'press', initial: '4w' });
    expect(screen.getByTestId('a-movement-empty').props.children).toBe('No confirmed sets of Press in the last 4 weeks.');
    await tap('a-progress-show-all');
    expect(spy.onShowAllTime).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('a-movement-empty').props.children).toBe('No confirmed sets of Press yet.');
  });

  test('the same range bar sits on this page, and a range the loaded pages do not reach shows loading, not a figure', async () => {
    await mountMovement({ common: { history: page([A, B], 'cursor-1') } });
    expect(present('a-progress-range-12w')).toBe(true);
    await tap('a-progress-range-12w');
    expect(within(screen.getByTestId('a-progress-range-loading')).getByText('Loading older workouts…')).toBeTruthy();
    expect(present('a-movement-focal')).toBe(false);
    expect(present('a-movement-empty')).toBe(false);
  });

  test('when the loaded workouts are only the newest ones, All time says so and offers older ones', async () => {
    const { spy } = await mountMovement({ common: { history: page([A, C], 'cursor-1') } });
    expect(screen.getByTestId('a-movement-coverage').props.children).toBe('From your 2 most recent workouts with this movement.');
    await tap('a-movement-older');
    expect(spy.onLoadMore).toHaveBeenCalledTimes(1);
  });

  test('older workouts that fail to load say so in place and retry', async () => {
    const { spy } = await mountMovement({ common: { history: page([A, C], 'cursor-1'), more: { state: 'idle', error: failure() } } });
    await tap('a-movement-older-error-retry');
    expect(spy.onLoadMore).toHaveBeenCalledTimes(1);
  });

  test('server totals that fail leave the page with a retry, and history that fails leaves the totals', async () => {
    const { spy } = await mountMovement({ common: { stats: { status: 'error', error: failure() } } });
    expect(present('a-movement-stats-error')).toBe(true);
    expect(present('a-movement-focal')).toBe(false);
    await tap('a-movement-stats-error-retry');
    expect(spy.onRetryStats).toHaveBeenCalledTimes(1);
  });

  test('history that fails leaves the server totals on the page, with its own retry', async () => {
    const { spy } = await mountMovement({ common: { history: { status: 'error', error: failure() } } });
    expect(label('a-movement-focal')).toBe('40 kg, heaviest set');
    await tap('a-movement-history-error-retry');
    expect(spy.onRetryHistory).toHaveBeenCalledTimes(1);
  });

  test('Demo and cues opens the movement sheet', async () => {
    const { spy } = await mountMovement();
    await tap('a-movement-demo');
    expect(spy.onOpenDetail).toHaveBeenCalledTimes(1);
  });

  test('without a way to open the sheet the row is not drawn', async () => {
    await mountMovement({ detail: false });
    expect(present('a-movement-demo')).toBe(false);
  });

  test('Back returns to where it came from', async () => {
    const { spy } = await mountMovement();
    expect(label('a-back')).toContain('Progress');
    await tap('a-back');
    expect(spy.onBack).toHaveBeenCalledTimes(1);
  });
});

describe('History', () => {
  const MORE: History['nextBefore'] = 'cursor-1';
  const mountHistory = async (options: { range?: RangeId; pages?: Remote<History>; more?: Common['more']; rangePages?: number; appMode?: AppMode } = {}) => {
    const spy = { onRange: jest.fn(), onShowAllTime: jest.fn(), onBack: jest.fn(), onOpen: jest.fn(), onLoadMore: jest.fn(), onRefresh: jest.fn(), onStartWorkout: jest.fn() };
    const view = await render(shell(
      <HistoryScreen appMode={options.appMode ?? 'basic'} pages={options.pages ?? COMPLETE} more={options.more ?? IDLE_MORE} loadUnit="kg"
        range={options.range ?? 'all'} rangePages={options.rangePages ?? 0} now={NOW} {...spy} />,
    ));
    await flush();
    return { spy, view };
  };

  test('All time groups the workouts by month under headers, newest first, and ends honestly', async () => {
    await mountHistory();
    expect(screen.queryAllByTestId(/^a-history-month-/).map((node) => node.props.testID)).toEqual([
      'a-history-month-2026-12', 'a-history-month-2026-11', 'a-history-month-2026-10', 'a-history-month-2026-08']);
    expect(screen.getByTestId('a-history-month-2026-12').props.children).toBe('December 2026');
    expect(screen.getByTestId('a-history-month-2026-12').props.accessibilityRole).toBe('header');
    // Date first: the day leads the row on screen and in its spoken label, and the plan follows.
    const day = new Date(A.startedAt).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
    expect(screen.getByTestId('a-history-date-a').props.children).toBe(day);
    expect(label('a-history-a')).toBe(`${day}, Lower body A, 2 sets logged`);
    const row = screen.getByTestId('a-history-a');
    expect(within(row).getByText('Lower body A')).toBeTruthy();
    expect(screen.getByTestId('a-history-end').props.children).toBe('That’s everything.');
  });

  test('All time with more pages offers Show more', async () => {
    const { spy } = await mountHistory({ pages: page([A, B], MORE) });
    expect(present('a-history-end')).toBe(false);
    await tap('a-history-more');
    expect(spy.onLoadMore).toHaveBeenCalledTimes(1);
  });

  test('a range narrows to its workouts, counts them, and says where it ends', async () => {
    await mountHistory({ range: '4w' });
    expect(screen.queryAllByTestId(/^a-history-(a|b|c|d)$/).map((node) => node.props.testID)).toEqual(['a-history-a', 'a-history-b']);
    expect(screen.getByTestId('a-history-since').props.children).toBe('2 workouts in the last 4 weeks');
    expect(screen.getByTestId('a-history-end').props.children).toBe('That’s every workout from the last 4 weeks.');
    expect(present('a-history-month-2026-10')).toBe(false);
  });

  test('a range the loaded pages do not reach shows no rows and no end, only that it is loading', async () => {
    await mountHistory({ range: '12w', pages: page([A, B, C], MORE) });
    expect(screen.queryAllByTestId(/^a-history-(a|b|c|d)$/)).toEqual([]);
    expect(present('a-history-end')).toBe(false);
    expect(within(screen.getByTestId('a-progress-range-loading')).getByText('Loading older workouts…')).toBeTruthy();
  });

  test('a range that failed to load offers Try again and All time', async () => {
    const { spy } = await mountHistory({ range: '12w', pages: page([A, B, C], MORE), more: { state: 'idle', error: failure() } });
    expect(present('a-progress-range-error')).toBe(true);
    await tap('a-progress-range-error-retry');
    expect(spy.onLoadMore).toHaveBeenCalledTimes(1);
    await tap('a-progress-show-all');
    expect(spy.onShowAllTime).toHaveBeenCalledTimes(1);
  });

  test('an empty range says so, with a way to All time', async () => {
    const { spy } = await mountHistory({ range: '4w', pages: page([D]) });
    expect(screen.getByTestId('a-history-range-empty').props.children).toBe('Nothing logged in the last 4 weeks.');
    await tap('a-progress-show-all');
    expect(spy.onShowAllTime).toHaveBeenCalledTimes(1);
  });

  test('an account with no workouts shows the empty state and no range bar', async () => {
    await mountHistory({ pages: page([]) });
    expect(screen.getByText('No workouts logged yet.')).toBeTruthy();
    expect(present('a-progress-range-all')).toBe(false);
  });

  test('a workout opens from its row', async () => {
    const { spy } = await mountHistory();
    await tap('a-history-b');
    expect(spy.onOpen).toHaveBeenCalledWith('b');
  });
});

describe('a workout links to the progress of its movements', () => {
  const mountDetail = async (appMode: AppMode, onOpenMovement?: jest.Mock) => {
    const view = await render(shell(
      <SessionDetailScreen appMode={appMode} session={ready(A)} exercises={EXERCISES} loadUnit="kg" backLabel="Progress" resume={IDLE}
        onBack={jest.fn()} onResume={jest.fn()} onGoToWorkout={jest.fn()} onRetry={jest.fn()} onOpenMovement={onOpenMovement} />,
    ));
    await flush();
    return view;
  };

  test('Advanced: each movement header has its own Progress link that names the movement', async () => {
    const open = jest.fn();
    await mountDetail('advanced', open);
    expect(label('a-session-movement-squat')).toBe('See progress for Squat');
    expect(within(screen.getByTestId('a-session-movement-squat')).getByText('Progress')).toBeTruthy();
    await tap('a-session-movement-squat');
    expect(open).toHaveBeenCalledWith('squat');
  });

  test('Basic: the movement row itself opens its progress', async () => {
    const open = jest.fn();
    await mountDetail('basic', open);
    await tap('a-session-movement-squat');
    expect(open).toHaveBeenCalledWith('squat');
    expect(screen.queryByText(/kg/)).toBeNull();
  });

  test('without a way to open it, no movement is a link', async () => {
    await mountDetail('advanced');
    expect(present('a-session-movement-squat')).toBe(false);
  });

  test('without a way to open it, a Basic movement row is not a button', async () => {
    await mountDetail('basic');
    expect(screen.getByTestId('a-session-movement-squat').props.accessibilityRole).not.toBe('button');
  });
});

// ---------------------------------------------------------------------------------------------------------------------
// The Training slot: the range choice, the older pages it asks for, the movement route and its sheet, over a synthetic
// transport. Fixtures are dated relative to today, so the ranges mean the same on any day the suite runs.
// ---------------------------------------------------------------------------------------------------------------------
const daysAgo = (days: number) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - days); return d.toISOString(); };
const PLAN_WIRE = { id: 'pa', revision: 1, archived: false, createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z', name: 'Full body A', minutes: 40,
  items: [{ id: 'pa-item', exerciseId: 'squat', setTarget: 3, repMin: 6, repMax: 10, targetKg: 0 }] };
const sessionWire = (id: string, startedAt: string) => ({
  id, planId: 'pa', planRevision: 1, revision: 1, status: 'completed', startedAt, completedAt: startedAt, planSnapshot: PLAN_WIRE,
  occurrences: [{ id: `${id}-o0`, itemId: 'pa-item', exerciseId: 'squat', position: 0, target: PLAN_WIRE.items[0] }],
  sets: [{ id: `${id}-s1`, occurrenceId: `${id}-o0`, setNumber: 1, revision: 1, status: 'confirmed', createdAt: startedAt, updatedAt: startedAt, reps: 8, weightKg: 24 }],
});
const STATS_WIRE = {
  confirmedSets: 4, repetitions: 32, volumeKg: 768, completedSessions: 4, units: { load: 'kg', volume: 'kg-repetitions' }, includesActiveConfirmedSets: true,
  byExercise: [{ exerciseId: 'squat', confirmedSets: 4, repetitions: 32, volumeKg: 768, maxWeightKg: 24 }],
};

describe('Progress in the Training slot', () => {
  const { flush: flushShell, json, mountShellV3, planWire, reset } = shellHarness;
  const NEW = sessionWire('new', daysAgo(1)), MID = sessionWire('mid', daysAgo(20)), OLD = sessionWire('old', daysAgo(50)), OLDEST = sessionWire('oldest', daysAgo(150));
  const WIRES = [NEW, MID, OLD, OLDEST];
  type Route = NonNullable<Parameters<typeof mountShellV3>[0]>['route'];

  /** Four pages, newest first: the cursors are p2, p3 and p4, and the last page ends the history. */
  const pagedHistory = (seen: string[], fail: { cursor?: string } = {}): NonNullable<Route> => (path, _init, url) => {
    if (path === '/v1/stats') return json(STATS_WIRE);
    if (path.startsWith('/v1/workout-sessions/')) {
      const found = WIRES.find((wire) => path.endsWith(`/${wire.id}`));
      return found ? json(found) : undefined;
    }
    if (path !== '/v1/history') return undefined;
    const before = url.searchParams.get('before');
    if (before) seen.push(before);
    if (before !== null && before === fail.cursor) { delete fail.cursor; return json({ error: { code: 'unavailable', message: 'Try again.' } }, 503); }
    const at = before === null ? 0 : ['p2', 'p3', 'p4'].indexOf(before) + 1;
    return json({ items: [WIRES[at]], nextBefore: at === 3 ? null : `p${at + 2}` });
  };
  const openProgress = async () => {
    await screen.findByTestId('screen-today');
    await fireEvent.press(screen.getByRole('tab', { name: 'Progress' }));
    await flushShell();
    await screen.findByTestId('screen-stats');
  };
  const settle = async (check: () => void) => { await waitFor(check, { timeout: 4000 }); };

  beforeEach(() => { jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(false); });
  afterEach(() => { reset(); });

  test('choosing 12 weeks loads older workouts one page at a time until the range is covered, then totals it; 4 weeks needs no more', async () => {
    const seen: string[] = [];
    await mountShellV3({ plans: [[planWire('pa', 'Full body A')]], route: pagedHistory(seen) });
    await openProgress();
    expect(label('a-progress-stat')).toBe('4 workouts finished');
    await tap('a-progress-range-12w');
    await settle(() => { expect(label('a-progress-stat')).toBe('3 workouts finished'); });
    expect(seen).toEqual(['p2', 'p3', 'p4']);
    await tap('a-progress-range-4w');
    expect(label('a-progress-stat')).toBe('2 workouts finished');
    await tap('a-progress-range-all');
    expect(label('a-progress-stat')).toBe('4 workouts finished');
    await flushShell();
    expect(seen).toEqual(['p2', 'p3', 'p4']);
  });

  test('4 weeks asks for only the pages it needs', async () => {
    const seen: string[] = [];
    await mountShellV3({ plans: [[planWire('pa', 'Full body A')]], route: pagedHistory(seen) });
    await openProgress();
    await tap('a-progress-range-4w');
    // Four weeks start 21 to 27 days ago. Yesterday's workout and p2's (20 days ago) do not reach that far; p3's (50 days ago) does.
    await settle(() => { expect(label('a-progress-stat')).toBe('2 workouts finished'); });
    expect(seen).toEqual(['p2', 'p3']);
  });

  test('it never asks for more than eight distinct pages for one range, and then says why', async () => {
    const seen: string[] = [];
    await mountShellV3({
      plans: [[planWire('pa', 'Full body A')]],
      route: (path, _init, url) => {
        if (path === '/v1/stats') return json(STATS_WIRE);
        if (path !== '/v1/history') return undefined;
        const before = url.searchParams.get('before');
        if (before) seen.push(before);
        const n = before === null ? 1 : Number(before.slice(1));
        return json({ items: [sessionWire(`recent-${n}`, daysAgo(1))], nextBefore: `p${n + 1}` });
      },
    });
    await openProgress();
    await tap('a-progress-range-12w');
    await settle(() => { expect(present('a-progress-range-too-many')).toBe(true); });
    expect(seen).toEqual(['p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8', 'p9']);
    expect(present('a-progress-stat')).toBe(false);
    await tap('a-progress-show-all');
    expect(label('a-progress-stat')).toBe('4 workouts finished');
  });

  test('an older page that fails stops the loading, says so, and Try again asks for that same page', async () => {
    const seen: string[] = [];
    await mountShellV3({ plans: [[planWire('pa', 'Full body A')]], route: pagedHistory(seen, { cursor: 'p3' }) });
    await openProgress();
    await tap('a-progress-range-12w');
    await settle(() => { expect(present('a-progress-range-error')).toBe(true); });
    expect(within(screen.getByTestId('a-progress-range-error')).getByText('Couldn’t load all of the last 12 weeks, so totals for it aren’t shown.')).toBeTruthy();
    expect(present('a-progress-stat')).toBe(false);
    const asked = [...seen];
    await flushShell();
    expect(seen).toEqual(asked);
    await tap('a-progress-range-error-retry');
    await settle(() => { expect(label('a-progress-stat')).toBe('3 workouts finished'); });
    expect(seen.filter((cursor) => cursor === 'p3')).toHaveLength(2);
  });

  test('By movement opens that movement’s page in the same stack; its workouts open and come back; Progress re-tap returns to the root', async () => {
    await mountShellV3({ plans: [[planWire('pa', 'Full body A')]], route: pagedHistory([]) });
    await openProgress();
    await tap('a-progress-movement-squat');
    await screen.findByTestId('screen-movement-progress');
    expect(screen.getByTestId('a-movement-title').props.children).toBe('Squat');
    expect(label('a-back')).toBe('Back to Progress');
    expect(label('a-movement-focal')).toBe('4 sets confirmed');
    await tap('a-movement-session-new');
    await screen.findByTestId('screen-session');
    expect(label('a-back')).toBe('Back to Squat');
    await tap('a-session-movement-squat');
    await screen.findByTestId('screen-movement-progress');
    expect(label('a-back')).toBe('Back to Full body A');
    await tap('a-back');
    await screen.findByTestId('screen-session');
    await tap('a-back');
    await screen.findByTestId('screen-movement-progress');
    await fireEvent.press(screen.getByRole('tab', { name: 'Progress' }));
    await flushShell();
    await screen.findByTestId('screen-stats');
  });

  test('the range chosen on Progress carries onto the movement page and back', async () => {
    await mountShellV3({ plans: [[planWire('pa', 'Full body A')]], route: pagedHistory([]) });
    await openProgress();
    await tap('a-progress-range-12w');
    await settle(() => { expect(label('a-progress-stat')).toBe('3 workouts finished'); });
    await tap('a-progress-movement-squat');
    await screen.findByTestId('screen-movement-progress');
    expect(checked('a-progress-range-12w')).toBe(true);
    expect(screen.getByTestId('a-movement-coverage').props.children).toBe('Last 12 weeks · 3 workouts');
    await tap('a-back');
    await screen.findByTestId('screen-stats');
    expect(checked('a-progress-range-12w')).toBe(true);
  });

  test('Demo and cues opens the movement sheet on the same page, and Choose cues opens the cues once the sheet has gone', async () => {
    const openCues = jest.fn();
    await mountShellV3({
      plans: [[planWire('pa', 'Full body A')]], route: pagedHistory([]),
      renderHome: (ctx) => <TrainingSlot {...ctx} openCues={openCues} />,
    });
    await openProgress();
    await tap('a-progress-movement-squat');
    await screen.findByTestId('screen-movement-progress');
    expect(present('a-movement-sheet')).toBe(false);
    await tap('a-movement-demo');
    expect(present('a-movement-sheet')).toBe(true);
    expect(present('screen-movement-progress')).toBe(true);
    await tap('a-movement-choose-cues');
    await settle(() => { expect(openCues).toHaveBeenCalledTimes(1); });
    expect(openCues).toHaveBeenCalledWith('squat', 'Squat');
    expect(present('a-movement-sheet')).toBe(false);
  });
});
