// Progress charts that move instead of replaying, ranges that never blank the page, the windowed History list, the
// trend's readout and values table, and the reps behind the server's heaviest load. Rendered over synthetic workouts and
// a fixed clock; nothing here reaches a network, a screen reader or a device. The Reanimated mock is instrumented in this
// file (shared values persist across renders, as they do on a device, and every write is logged) so a test can see where
// a bar starts from and where it is sent. It still lands on final values at once: this proves the sequence of targets,
// not how a spring feels.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { Dimensions, StyleSheet } from 'react-native';
import { fireEvent, render, screen, within } from '@testing-library/react-native';
import type { AppMode, Exercise, History, PerformedSet, Stats, WorkoutSession } from '../../src/api/domain';
import { FoundationProvider } from '../../src/features/shared/foundation';
import { motionDuration } from '../../src/features/shared/motion';
import { createFocusReturn, FocusReturnProvider } from '../../src/features/shared/shellChrome';
import { L, t } from '../../src/features/shared/tokens';
import { MovementProgressScreen } from '../../src/features/training/MovementProgress';
import { SessionTrend } from '../../src/features/training/ProgressParts';
import { historyEntries, liftedLedger, monthGroups, trendHeights, type RangeId, type SeriesPoint } from '../../src/features/training/progressModel';
import { HistoryScreen, StatsScreen } from '../../src/features/training/screens';
import type { Remote, ServerError } from '../../src/features/training/model';
import { TextScaleOverride } from '../../src/variants/a/theme';

type MockWrite = { id: number; from: number; to: number };
const mockMotion = { nextId: 0, writes: [] as MockWrite[], springs: [] as number[], delays: [] as number[], cancels: 0 };

jest.mock('react-native-reanimated', () => {
  const actual = jest.requireActual<Record<string, unknown>>('react-native-reanimated/mock');
  const { useRef } = jest.requireActual<typeof import('react')>('react');
  return {
    ...actual,
    useSharedValue: (init: unknown) => {
      const ref = useRef<{ value: unknown } | null>(null);
      if (ref.current === null) {
        const id = ++mockMotion.nextId;
        const box = { value: init };
        const write = (next: unknown) => {
          if (typeof box.value === 'number' && typeof next === 'number') mockMotion.writes.push({ id, from: box.value, to: next });
          box.value = next;
        };
        ref.current = new Proxy(box, {
          get: (target, prop) => (prop === 'value' ? target.value : prop === 'get' ? () => target.value : prop === 'set' ? write : undefined),
          set: (_target, prop, next) => { if (prop !== 'value') return false; write(next); return true; },
        });
      }
      return ref.current;
    },
    withSpring: (to: number, _config?: unknown, done?: (finished: boolean) => void) => { mockMotion.springs.push(to); done?.(true); return to; },
    withDelay: (ms: number, next: unknown) => { mockMotion.delays.push(ms); return next; },
    cancelAnimation: () => { mockMotion.cancels += 1; },
  };
});

// Friday 4 December 2026, noon, local. Four weeks start Monday 9 November; twelve start Monday 14 September.
const NOW = new Date(2026, 11, 4, 12);
const local = (month: number, day: number, hour = 12) => new Date(2026, month - 1, day, hour).toISOString();
const failure = (code = 'network_unavailable'): ServerError => ({ status: 0, code, message: 'down', effectUnknown: false });
const ready = <T,>(value: T): Remote<T> => ({ status: 'ready', value, refreshing: false, refreshError: null });
const IDLE_MORE = { state: 'idle' as const, error: null };
const HIDDEN = { includeHiddenElements: true } as const;

const exercise = (id: string, name: string): Exercise => ({ id, name, loadLabel: 'kg', retired: false, provenance: {}, requiredConstraints: [], cues: [] });
const EXERCISES: Record<string, Exercise> = { squat: exercise('squat', 'Squat'), 'push-up': exercise('push-up', 'Push-up') };

type SetSpec = { at?: number; reps: number; kg?: number; status?: PerformedSet['status'] };
function workout(id: string, startedAt: string, plan: string, exercises: string[], sets: SetSpec[]): WorkoutSession {
  const occurrences = exercises.map((exerciseId, position) => ({
    id: `${id}-o${position}`, itemId: `i${position}`, exerciseId, position,
    target: { id: `i${position}`, exerciseId, setTarget: 3, repMin: 6, repMax: 10, targetKg: 0 },
  }));
  return {
    id, planId: 'plan', planRevision: 1, revision: 1, status: 'completed', startedAt, completedAt: startedAt,
    planSnapshot: { name: plan, minutes: 40, items: [] }, occurrences,
    sets: sets.map((spec, i) => ({
      id: `${id}-set${i}`, occurrenceId: `${id}-o${spec.at ?? 0}`, setNumber: i + 1, revision: 1, reps: spec.reps, weightKg: spec.kg ?? 0,
      status: spec.status ?? 'confirmed', createdAt: startedAt, updatedAt: startedAt,
    })),
  };
}
const A = workout('a', local(12, 3), 'Lower body A', ['squat'], [{ reps: 8, kg: 24 }, { reps: 6, kg: 20 }]);
const B = workout('b', local(11, 20), 'Upper body', ['push-up'], [{ reps: 12 }, { reps: 10 }]);
const C = workout('c', local(10, 5), 'Lower body A', ['squat'], [{ reps: 5, kg: 30 }]);
const D = workout('d', local(8, 1), 'Lower body A', ['squat'], [{ reps: 5, kg: 40 }, { reps: 3, kg: 40 }]);
const STATS: Stats = {
  completedSessions: 4, confirmedSets: 7, repetitions: 49, volumeKg: 782, units: { load: 'kg', volume: 'kg-repetitions' }, includesActiveConfirmedSets: false,
  byExercise: [
    { exerciseId: 'squat', confirmedSets: 5, repetitions: 27, volumeKg: 782, maxWeightKg: 40 },
    { exerciseId: 'push-up', confirmedSets: 2, repetitions: 22, volumeKg: 0, maxWeightKg: 0 },
  ],
};
const page = (items: WorkoutSession[], nextBefore: string | null = null): Remote<History> => ready({ items, nextBefore });
const COMPLETE = page([A, B, C, D]);
// The newest three reach back to 5 October: enough for 4 weeks, not for 12 (which starts 14 September).
const UNREACHED = page([A, B, C], 'cursor-1');

// Any console warning or error is a failure (an act warning included).
const consoleCalls: unknown[][] = [];
beforeEach(() => {
  consoleCalls.length = 0;
  Object.assign(mockMotion, { writes: [], springs: [], delays: [], cancels: 0 });
  jest.spyOn(console, 'error').mockImplementation((...args: unknown[]) => { consoleCalls.push(args); });
  jest.spyOn(console, 'warn').mockImplementation((...args: unknown[]) => { consoleCalls.push(args); });
});
afterEach(() => { jest.restoreAllMocks(); expect(consoleCalls).toEqual([]); });

const shell = (node: React.ReactNode, { reduceMotion = true }: { reduceMotion?: boolean } = {}) => (
  <FoundationProvider reduceMotion={reduceMotion} scopeKey="s">
    <FocusReturnProvider value={createFocusReturn()}><TextScaleOverride fontScale={1}>{node}</TextScaleOverride></FocusReturnProvider>
  </FoundationProvider>
);
const tap = async (testID: string) => { await fireEvent.press(screen.getByTestId(testID)); };
const label = (testID: string, options = {}) => String(screen.getByTestId(testID, options).props.accessibilityLabel);
const present = (testID: string) => screen.queryByTestId(testID) !== null;
const noop = () => undefined;

/* ---------------------------------------------------------------------------------------------------------------------
 * The trend: bars that move from where they stand
 * ------------------------------------------------------------------------------------------------------------------- */

const point = (sessionId: string, startedAt: string, bestKg: number, reps: number): SeriesPoint =>
  ({ sessionId, startedAt, sets: 2, reps, bestKg, bestReps: reps, volumeKg: bestKg * reps });
const AUG = point('d', local(8, 1), 40, 8);
const OCT = point('c', local(10, 5), 30, 5);
const DEC = point('a', local(12, 3), 24, 14);
const JUL = point('z', local(7, 10), 20, 12);
const heightsOf = (points: readonly SeriesPoint[], metric: 'bestKg' | 'reps') =>
  trendHeights(points.map((p) => (metric === 'bestKg' ? p.bestKg : p.reps)), L.chart.maxBarHeight, t.space.s4);
/** The height the bar for a workout is drawn at in the current frame. */
const barHeight = (sessionId: string) => {
  const column = screen.getByTestId(`a-movement-trend-bar-${sessionId}`);
  const bar = column.children[0];
  if (typeof bar === 'string') throw new Error('Expected a bar view');
  return Number(StyleSheet.flatten(bar.props.style).height);
};
const barColor = (sessionId: string) => {
  const bar = screen.getByTestId(`a-movement-trend-bar-${sessionId}`).children[0];
  if (typeof bar === 'string') throw new Error('Expected a bar view');
  return StyleSheet.flatten(bar.props.style).backgroundColor;
};
const trend = (points: readonly SeriesPoint[], metric: 'bestKg' | 'reps', reduceMotion: boolean) =>
  shell(<SessionTrend points={points} metric={metric} unit="kg" title="Heaviest set per workout" />, { reduceMotion });

describe('the trend bars move from where they stand', () => {
  test('on first paint each bar grows from the baseline once, staggered by position', async () => {
    await render(trend([AUG, OCT, DEC], 'bestKg', false));
    const heights = heightsOf([AUG, OCT, DEC], 'bestKg');
    // The provider's toast host settles its keyboard shift in place on mount (a write that moves nothing); the bars are
    // the only values that move on first paint.
    const moved = mockMotion.writes.filter(({ from, to }) => from !== to);
    expect(moved.map(({ from, to }) => [from, to])).toEqual(heights.map((h) => [0, h]));
    expect(mockMotion.delays).toEqual([0, 1, 2].map((i) => i * motionDuration.staggerRow));
  });

  test('a metric change springs every bar from its current height to the new one: no collapse to zero, no replayed stagger', async () => {
    const view = await render(trend([AUG, OCT, DEC], 'bestKg', false));
    const before = heightsOf([AUG, OCT, DEC], 'bestKg');
    const after = heightsOf([AUG, OCT, DEC], 'reps');
    Object.assign(mockMotion, { writes: [], springs: [], delays: [] });
    await view.rerender(trend([AUG, OCT, DEC], 'reps', false));
    // The frame the metric changes on still draws the bars where they stood.
    expect(['d', 'c', 'a'].map(barHeight)).toEqual(before);
    expect(mockMotion.writes.map(({ from, to }) => [from, to])).toEqual(before.map((h, i) => [h, after[i]]));
    expect(mockMotion.writes.some(({ to }) => to === 0)).toBe(false);
    expect(mockMotion.springs).toEqual(after);
    expect(mockMotion.delays).toEqual([]);
  });

  test('a range change keeps the bars of workouts in both ranges and grows only the new ones', async () => {
    const view = await render(trend([AUG, OCT, DEC], 'bestKg', false));
    const before = heightsOf([AUG, OCT, DEC], 'bestKg');
    const created = mockMotion.nextId;
    Object.assign(mockMotion, { writes: [], springs: [], delays: [] });
    await view.rerender(trend([JUL, OCT, DEC], 'bestKg', false));
    const after = heightsOf([JUL, OCT, DEC], 'bestKg');
    // October and December keep their bars (no new shared values for them) and start where they were.
    expect(mockMotion.nextId).toBe(created + 1);
    expect([barHeight('c'), barHeight('a')]).toEqual([before[1], before[2]]);
    expect(barHeight('z')).toBe(0);
    const moved = mockMotion.writes.filter(({ from }) => from !== 0);
    expect(moved.map(({ from, to }) => [from, to])).toEqual([[before[1], after[1]], [before[2], after[2]]]);
    // Only the new July bar grows from the baseline, and only it is staggered.
    expect(mockMotion.writes.filter(({ from }) => from === 0).map(({ to }) => to)).toEqual([after[0]]);
    expect(mockMotion.delays).toEqual([0]);
  });

  test('a second change while the first is still moving retargets from the latest value', async () => {
    const view = await render(trend([AUG, OCT, DEC], 'bestKg', false));
    await view.rerender(trend([AUG, OCT, DEC], 'reps', false));
    Object.assign(mockMotion, { writes: [], springs: [] });
    await view.rerender(trend([AUG, OCT, DEC], 'bestKg', false));
    const reps = heightsOf([AUG, OCT, DEC], 'reps');
    expect(mockMotion.writes.map(({ from }) => from)).toEqual(reps);
    expect(mockMotion.springs).toEqual(heightsOf([AUG, OCT, DEC], 'bestKg'));
  });

  test('under Reduce Motion bars are drawn at their heights at once, and a change cancels any motion and lands immediately', async () => {
    const view = await render(trend([AUG, OCT, DEC], 'bestKg', true));
    expect(['d', 'c', 'a'].map(barHeight)).toEqual(heightsOf([AUG, OCT, DEC], 'bestKg'));
    Object.assign(mockMotion, { writes: [], springs: [], delays: [], cancels: 0 });
    await view.rerender(trend([AUG, OCT, DEC], 'reps', true));
    expect(mockMotion.springs).toEqual([]);
    expect(mockMotion.delays).toEqual([]);
    expect(mockMotion.cancels).toBe(3);
    expect(mockMotion.writes.map(({ to }) => to)).toEqual(heightsOf([AUG, OCT, DEC], 'reps'));
  });
});

describe('the trend reads out, highlights and has a values table', () => {
  test('the readout names the latest workout until a bar is chosen, and the chosen bar is the highlighted one', async () => {
    await render(trend([AUG, OCT, DEC], 'bestKg', true));
    const readout = within(screen.getByTestId('a-movement-trend-readout'));
    expect(readout.getByText('24 kg')).toBeTruthy();
    expect(readout.getByText('Dec 3 · Latest')).toBeTruthy();
    expect(barColor('a')).toBe(t.color.chartSelected);
    expect(barColor('d')).toBe(t.color.chart);
    await tap('a-movement-trend-bar-d');
    expect(within(screen.getByTestId('a-movement-trend-readout')).getByText('40 kg')).toBeTruthy();
    expect(within(screen.getByTestId('a-movement-trend-readout')).getByText('Aug 1 · Best')).toBeTruthy();
    expect(barColor('d')).toBe(t.color.chartSelected);
    expect(barColor('a')).toBe(t.color.chart);
  });

  test('the chart stays one image with one sentence, and Show values lists every point as its own row', async () => {
    await render(trend([AUG, OCT, DEC], 'bestKg', true));
    expect(screen.getByTestId('a-movement-trend').props.accessibilityRole).toBe('image');
    expect(present('a-movement-trend-table')).toBe(false);
    const toggle = screen.getByTestId('a-movement-trend-values');
    expect(toggle.props.accessibilityState.expanded).toBe(false);
    expect(toggle.props.accessibilityLabel).toBe('Show values: Heaviest set per workout');
    await tap('a-movement-trend-values');
    expect(screen.getByTestId('a-movement-trend-values').props.accessibilityState.expanded).toBe(true);
    expect(['d', 'c', 'a'].map((id) => label(`a-movement-trend-table-${id}`))).toEqual(['Aug 1, 40 kg, best', 'Oct 5, 30 kg', 'Dec 3, 24 kg, latest']);
    await tap('a-movement-trend-values');
    expect(present('a-movement-trend-table')).toBe(false);
  });
});

/* ---------------------------------------------------------------------------------------------------------------------
 * Ranges never blank the page
 * ------------------------------------------------------------------------------------------------------------------- */

function StatsHost({ history, more = IDLE_MORE, initial = '4w', appMode = 'advanced' }: {
  history: Remote<History>; more?: { state: 'idle' | 'loading'; error: ServerError | null }; initial?: RangeId; appMode?: AppMode;
}) {
  const [range, setRange] = React.useState<RangeId>(initial);
  return shell(
    <StatsScreen appMode={appMode} stats={ready(STATS)} history={history} active={null} exercises={EXERCISES} loadUnit="kg" range={range}
      rangePages={0} more={more} now={NOW} onRange={setRange} onRetryStats={noop} onRetryHistory={noop} onLoadMore={noop}
      onOpenHistory={noop} onOpenSession={noop} onOpenMovement={noop} onStartWorkout={noop} />,
  );
}

describe('Progress keeps the last range on screen while the next one loads', () => {
  test('choosing a range the pages do not reach yet keeps the previous totals, faded and named, instead of a blank skeleton', async () => {
    await render(<StatsHost history={UNREACHED} />);
    expect(label('a-progress-stat')).toBe('2 workouts finished');
    await tap('a-progress-range-12w');
    expect(within(screen.getByTestId('a-progress-range-loading')).getByText('Loading older workouts…')).toBeTruthy();
    expect(screen.getByTestId('a-progress-held-caption').props.children).toBe('Showing last 4 weeks while this range loads.');
    expect(screen.queryAllByLabelText('Loading')).toEqual([]);
    // Still drawn, but not the new range's: renamed, hidden from a screen reader, and not something to tap.
    expect(present('a-progress-stat')).toBe(false);
    expect(present('a-progress-stat-held')).toBe(false);
    expect(label('a-progress-stat-held', HIDDEN)).toBe('2 workouts finished');
    expect(label('a-progress-sets-held', HIDDEN)).toBe('4 confirmed sets');
    const movements = screen.getByTestId('a-progress-movements-held', HIDDEN);
    expect(movements.props.accessibilityElementsHidden).toBe(true);
    expect(movements.props.importantForAccessibility).toBe('no-hide-descendants');
    expect(StyleSheet.flatten(movements.props.style).pointerEvents).toBe('none');
    expect(screen.getByTestId('a-progress-movement-squat', HIDDEN)).toBeTruthy();
    expect(screen.getByTestId('a-progress-weeks-held', HIDDEN)).toBeTruthy();
  });

  test('once the older pages arrive the new range replaces the held one, live and readable again', async () => {
    const view = await render(<StatsHost history={UNREACHED} />);
    await tap('a-progress-range-12w');
    await view.rerender(<StatsHost history={COMPLETE} />);
    expect(label('a-progress-stat')).toBe('3 workouts finished');
    expect(label('a-progress-sets')).toBe('5 confirmed sets');
    expect(screen.queryByTestId('a-progress-stat-held', HIDDEN)).toBeNull();
    expect(present('a-progress-held-caption')).toBe(false);
    expect(present('a-progress-range-loading')).toBe(false);
    expect(screen.getByTestId('a-progress-movements').props.accessibilityElementsHidden).toBe(false);
    expect(label('a-progress-movement-squat')).toBe('Squat, 3 sets, 19 reps, best 30 kg, heaviest set went from 30 kg to 24 kg over 2 workouts');
  });

  test('a range that cannot be answered ends the hold and says why, with no held figures behind it', async () => {
    const view = await render(<StatsHost history={UNREACHED} />);
    await tap('a-progress-range-12w');
    await view.rerender(<StatsHost history={UNREACHED} more={{ state: 'idle', error: failure() }} />);
    expect(present('a-progress-range-error')).toBe(true);
    expect(screen.queryByTestId('a-progress-stat-held', HIDDEN)).toBeNull();
    expect(screen.queryByTestId('a-progress-movements-held', HIDDEN)).toBeNull();
    expect(present('a-progress-held-caption')).toBe(false);
  });

  test('opening straight onto a range that is still loading has nothing to hold, so it shows the skeleton', async () => {
    await render(<StatsHost history={UNREACHED} initial="12w" />);
    expect(screen.getAllByLabelText('Loading').length).toBeGreaterThan(0);
    expect(screen.queryByTestId('a-progress-stat-held', HIDDEN)).toBeNull();
  });
});

function HistoryHost({ pages, initial = 'all' }: { pages: Remote<History>; initial?: RangeId }) {
  const [range, setRange] = React.useState<RangeId>(initial);
  return shell(
    <HistoryScreen appMode="basic" pages={pages} more={IDLE_MORE} loadUnit="kg" range={range} rangePages={0} now={NOW} onRange={setRange}
      onShowAllTime={() => setRange('all')} onBack={noop} onOpen={noop} onLoadMore={noop} onRefresh={noop} onStartWorkout={noop} />,
  );
}

describe('History keeps the last list on screen while a range loads', () => {
  test('the All time rows stay, faded and named, with no end line, while 12 weeks loads; then the range narrows them', async () => {
    const view = await render(<HistoryHost pages={UNREACHED} />);
    expect(present('a-history-end')).toBe(false); // more pages exist: All time offers Show more instead
    await tap('a-progress-range-12w');
    expect(screen.getByTestId('a-progress-held-caption').props.children).toBe('Showing all time while this range loads.');
    expect(present('a-progress-range-loading')).toBe(true);
    expect(screen.queryAllByLabelText('Loading')).toEqual([]);
    const held = screen.getByTestId('a-history-list-held', HIDDEN);
    expect(held.props.accessibilityElementsHidden).toBe(true);
    expect(screen.queryAllByTestId(/^a-history-(a|b|c|d)$/, HIDDEN).map((node) => node.props.testID)).toEqual(['a-history-a', 'a-history-b', 'a-history-c']);
    expect(present('a-history-more')).toBe(false);
    expect(present('a-history-end')).toBe(false);
    await view.rerender(<HistoryHost pages={COMPLETE} />);
    expect(screen.queryAllByTestId(/^a-history-(a|b|c|d)$/).map((node) => node.props.testID)).toEqual(['a-history-a', 'a-history-b', 'a-history-c']);
    expect(screen.getByTestId('a-history-list').props.accessibilityElementsHidden).toBe(false);
    expect(screen.getByTestId('a-history-end').props.children).toBe('That’s every workout from the last 12 weeks.');
    expect(present('a-progress-held-caption')).toBe(false);
  });
});

function MovementHost({ history, initial = 'all', appMode = 'advanced' }: { history: Remote<History>; initial?: RangeId; appMode?: AppMode }) {
  const [range, setRange] = React.useState<RangeId>(initial);
  return shell(
    <MovementProgressScreen appMode={appMode} exerciseId="squat" exerciseName="Squat" backLabel="Progress" range={range} rangePages={0}
      onRange={setRange} stats={ready(STATS)} history={history} more={IDLE_MORE} loadUnit="kg" now={NOW} onBack={noop} onOpenSession={noop}
      onLoadMore={noop} onRetryStats={noop} onRetryHistory={noop} onShowAllTime={() => setRange('all')} />,
  );
}

describe('the movement page keeps its last range while the next loads', () => {
  test('the held figure, trend and workouts stay mounted, so the bars move to the new range instead of being redrawn', async () => {
    const view = await render(<MovementHost history={page([A, C], 'cursor-1')} />);
    expect(label('a-movement-focal')).toBe('40 kg, heaviest set');
    expect(present('a-movement-older')).toBe(true);
    await tap('a-progress-range-12w');
    expect(screen.getByTestId('a-progress-held-caption').props.children).toBe('Showing all time while this range loads.');
    expect(present('a-movement-focal')).toBe(false);
    expect(label('a-movement-focal-held', HIDDEN)).toBe('40 kg, heaviest set');
    expect(screen.getByTestId('a-movement-details-held', HIDDEN)).toBeTruthy();
    expect(screen.getByTestId('a-movement-trend', HIDDEN)).toBeTruthy();
    expect(present('a-movement-older')).toBe(false);
    const created = mockMotion.nextId;
    Object.assign(mockMotion, { writes: [] });
    await view.rerender(<MovementHost history={COMPLETE} />);
    expect(label('a-movement-focal')).toBe('30 kg times 5, heaviest set · Mon, Oct 5');
    expect(screen.getByTestId('a-movement-coverage').props.children).toBe('Last 12 weeks · 2 workouts');
    expect(screen.getByTestId('a-movement-trend')).toBeTruthy();
    // No bar was created again and none dropped to the baseline on the way.
    const bars = mockMotion.writes.filter(({ id }) => id <= created && id > 0);
    expect(bars.some(({ from, to }) => from > 0 && to === 0)).toBe(false);
    expect(screen.getByTestId('a-movement-details').props.accessibilityElementsHidden).toBe(false);
  });
});

/* ---------------------------------------------------------------------------------------------------------------------
 * The reps behind the server's heaviest load
 * ------------------------------------------------------------------------------------------------------------------- */

describe('All time names the reps behind the heaviest load when a loaded workout holds that set', () => {
  test('the server knows 40 kg; the loaded August workout did it for 5 reps, the better of its two sets at that load', async () => {
    await render(<MovementHost history={COMPLETE} />);
    expect(label('a-movement-focal')).toBe('40 kg, heaviest set');
    const line = screen.getByTestId('a-movement-load-reps');
    expect(line.props.children).toBe('5 reps at 40 kg · Sat, Aug 1');
    expect(line.props.accessibilityLabel).toBe('5 reps at 40 kg, Sat, Aug 1');
  });

  test('without a loaded set at that load nothing is claimed', async () => {
    await render(<MovementHost history={page([A, C], 'cursor-1')} />);
    expect(present('a-movement-load-reps')).toBe(false);
  });

  test('a range already knows its heaviest set’s reps, and Basic never shows a load', async () => {
    const view = await render(<MovementHost history={COMPLETE} initial="12w" />);
    expect(present('a-movement-load-reps')).toBe(false);
    await view.rerender(<MovementHost history={COMPLETE} appMode="basic" />);
    expect(present('a-movement-load-reps')).toBe(false);
    expect(screen.queryByText(/kg/)).toBeNull();
  });
});

/* ---------------------------------------------------------------------------------------------------------------------
 * The windowed History list
 * ------------------------------------------------------------------------------------------------------------------- */

/** `count` workouts, one a day, newest (3 December) first. */
const days = (count: number) => Array.from({ length: count }, (_, i) =>
  workout(`s${i}`, new Date(2026, 11, 3 - i, 12).toISOString(), `Workout ${i}`, ['squat'], [{ reps: 5, kg: 20 }]));
const ENTRY_HEIGHT = { month: 40, row: 80 } as const;
const heightOfKey = (key: string) => (key.startsWith('month-') ? ENTRY_HEIGHT.month : ENTRY_HEIGHT.row);
const drawnKeys = () => screen.queryAllByTestId(/^a-history-entry-/).map((node) => String(node.props.testID).replace('a-history-entry-', ''));
const layout = (height: number, y = 0) => ({ nativeEvent: { layout: { x: 0, y, width: 354, height } } });
type Host = NonNullable<typeof screen.root>;
/** The page's scroll view, found above the title: scroll events are fired on it, since they do not bubble. */
const scroller = (): Host => {
  let node = screen.getByTestId('a-history-title').parent as Host | null;
  while (node && node.type !== 'RCTScrollView') node = node.parent as Host | null;
  if (!node) throw new Error('No scroll view around History');
  return node;
};
const scrollTo = async (y: number) => {
  await fireEvent.scroll(scroller(), { nativeEvent: { contentOffset: { x: 0, y }, contentSize: { width: 354, height: 20000 }, layoutMeasurement: { width: 354, height: 800 } } });
};

function mountWindowed(items: WorkoutSession[], nextBefore: string | null = null, onLoadMore: () => void = noop) {
  const node = (list: WorkoutSession[], cursor: string | null) => shell(
    <HistoryScreen appMode="basic" pages={page(list, cursor)} more={IDLE_MORE} loadUnit="kg" range="all" rangePages={0} now={NOW} onRange={noop}
      onShowAllTime={noop} onBack={noop} onOpen={noop} onLoadMore={onLoadMore} onRefresh={noop} onStartWorkout={noop} />,
  );
  return { node, view: render(node(items, nextBefore)) };
}

describe('History draws a window of a long list', () => {
  const measured = new Set<string>();
  /** Lays out every drawn entry that has not been measured yet, as the device would after each render. */
  const settleLayout = async () => {
    for (let guard = 0; guard < 400; guard++) {
      const key = drawnKeys().find((candidate) => !measured.has(candidate));
      if (key === undefined) return;
      measured.add(key);
      await fireEvent(screen.getByTestId(`a-history-entry-${key}`), 'layout', layout(heightOfKey(key)));
    }
    throw new Error('Layout never settled');
  };
  beforeEach(() => { measured.clear(); });

  test('a long account draws only its first entries, then follows the scroll both ways without moving what is on screen', async () => {
    const items = days(120);
    const entries = historyEntries(monthGroups(items)).map((entry) => entry.key);
    expect(entries.length).toBe(125); // 120 rows under five month headers
    await mountWindowed(items).view;
    expect(drawnKeys()).toEqual(entries.slice(0, 40));
    expect(present('a-history-end')).toBe(false);

    await fireEvent(screen.getByTestId('a-history-frame'), 'layout', layout(9800, 300));
    await settleLayout();
    const viewport = Dimensions.get('window').height;
    const atTop = drawnKeys();
    expect(atTop[0]).toBe(entries[0]);
    expect(atTop.length).toBeLessThan(entries.length);
    const offsetOf = (index: number) => entries.slice(0, index).reduce((sum, key) => sum + heightOfKey(key), 0);
    // What is drawn reaches at least one and a half screens past the bottom of the screen.
    expect(offsetOf(atTop.length)).toBeGreaterThanOrEqual(viewport - 300 + 1.5 * viewport);

    // Deep in the list: the top is dropped and its exact height kept as space, so nothing on screen moves.
    await scrollTo(6000);
    await settleLayout();
    const deep = drawnKeys();
    const first = entries.indexOf(deep[0]);
    expect(first).toBeGreaterThan(0);
    expect(present('a-history-s0')).toBe(false);
    expect(StyleSheet.flatten(screen.getByTestId('a-history-space-above').props.style).height).toBe(offsetOf(first));
    expect(deep).toEqual(entries.slice(first, first + deep.length));

    // At the end the whole list has been measured, so the end of the list is in its true place.
    await scrollTo(offsetOf(entries.length));
    await settleLayout();
    expect(drawnKeys().at(-1)).toBe(entries.at(-1));
    expect(screen.getByTestId('a-history-end').props.children).toBe('That’s everything.');

    // Back at the top: the first rows are drawn again from their remembered heights.
    await scrollTo(0);
    expect(drawnKeys()[0]).toBe(entries[0]);
    expect(present('a-history-s0')).toBe(true);
    expect(present('a-history-space-above')).toBe(false);
    expect(StyleSheet.flatten(screen.getByTestId('a-history-space-below').props.style).height)
      .toBe(offsetOf(entries.length) - offsetOf(entries.indexOf(drawnKeys().at(-1) ?? '') + 1));
  });

  test('Show more appears once the drawn list reaches its end, and the next page draws without waiting for a scroll', async () => {
    const onLoadMore = jest.fn();
    const first = days(30);
    const { node, view } = mountWindowed(first, 'cursor-1', onLoadMore);
    const mounted = await view;
    expect(drawnKeys().length).toBe(historyEntries(monthGroups(first)).length);
    await tap('a-history-more');
    expect(onLoadMore).toHaveBeenCalledTimes(1);
    await mounted.rerender(node(days(60), 'cursor-2'));
    expect(present('a-history-s58')).toBe(true);
    expect(drawnKeys().length).toBeGreaterThan(historyEntries(monthGroups(first)).length);
  });
});

describe('weight lifted ledger (Quiet Editorial progress)', () => {
  // A (Dec 3): 8×24 + 6×20 = 312 kg; B is bodyweight; C (Oct 5): 150 kg; D (Aug 1): 320 kg.
  test('this month and this year total the loaded workouts once the pages reach the period start; overall is the server total', () => {
    const history: History = { items: [A, B, C, D], nextBefore: null };
    expect(liftedLedger(history, STATS.volumeKg, NOW)).toEqual({ month: 312, year: 782, allTime: 782 });
  });

  test('a period the loaded pages do not reach stays unstated instead of understating it', () => {
    const partial: History = { items: [A, B], nextBefore: 'cursor' };
    // The last loaded workout (Nov 20) is before December, so the month is covered; the year is not.
    expect(liftedLedger(partial, null, NOW)).toEqual({ month: 312, year: null, allTime: null });
    expect(liftedLedger(null, 782, NOW)).toEqual({ month: null, year: null, allTime: 782 });
  });
});

describe('weight lifted ledger on Progress', () => {
  test('Advanced states month, year and overall weight lifted, and names a period it cannot total yet', async () => {
    const view = await render(<StatsHost history={UNREACHED} />);
    expect(label('a-progress-lifted-month')).toBe('This month: 312 kg');
    expect(label('a-progress-lifted-year')).toBe('This year: Shown once older workouts load');
    expect(label('a-progress-lifted-all')).toBe('Overall: 782 kg');
    await view.rerender(<StatsHost history={COMPLETE} />);
    expect(label('a-progress-lifted-year')).toBe('This year: 782 kg');
  });

  test('Basic never shows the weight lifted ledger', async () => {
    await render(<StatsHost history={COMPLETE} appMode="basic" />);
    expect(screen.queryByTestId('a-progress-lifted', HIDDEN)).toBeNull();
  });
});
