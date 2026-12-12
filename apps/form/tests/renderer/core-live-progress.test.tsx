import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { expect, jest, test } from '@jest/globals';
import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { AccessibilityInfo, Platform, StyleSheet } from 'react-native';
import type { History, PerformedSet, Stats, WorkoutSession } from '../../src/api/domain';
import { dawn } from '../../src/coreLab/dawn';
import { grove } from '../../src/coreLab/grove';
import { useLiveDesign } from '../../src/coreLab/live/context';
import { LiveRecap } from '../../src/coreLab/live/recap';
import { pace } from '../../src/coreLab/pace';
import { FoundationProvider } from '../../src/features/shared/foundation';
import { MovementProgressScreen } from '../../src/features/training/MovementProgress';
import { ready, refreshFailed } from '../../src/features/training/model';
import { StatsScreen } from '../../src/features/training/screens';
import { TabBar } from '../../src/variants/a/frame';
import { TextScaleOverride } from '../../src/variants/a/theme';

jest.mock('../../src/coreLab/live/context', () => ({ useLiveDesign: jest.fn() }));

const error = { status: 0, code: 'network_unavailable', message: 'Offline', effectUnknown: false };
const now = new Date(2026, 11, 10, 12);
const exercise = { id: 'squat', name: 'Squat', loadLabel: 'kg', retired: false, provenance: {}, requiredConstraints: [], cues: [] };
const target = { id: 'item', exerciseId: exercise.id, setTarget: 3, repMin: 6, repMax: 10, targetKg: 20 };
type Entry = [reps: number, kg?: number, status?: PerformedSet['status']];
function workout(day: number, ...entries: Entry[]): WorkoutSession {
  const startedAt = new Date(2026, 11, day, 12).toISOString();
  const id = `day-${day}`;
  return {
    id, startedAt, completedAt: startedAt, status: 'completed', revision: 1, planId: 'plan', planRevision: 1,
    planSnapshot: { name: 'Leg day', minutes: 20, items: [target] },
    occurrences: [{ id, itemId: target.id, exerciseId: exercise.id, position: 0, target }],
    sets: entries.map(([reps, weightKg = 20, status = 'confirmed'], i) => ({
      id: `${id}-${i}`, occurrenceId: id, setNumber: i + 1, revision: 1, reps, weightKg, status,
      createdAt: startedAt, updatedAt: startedAt,
    })),
  };
}
const latest = workout(9, [10], [6], [99, 20, 'voided'], [90, 20, 'draft']);
const earlier = workout(2, [8]);
const page = (items: WorkoutSession[], nextBefore: string | null = null) => ready<History>({ items, nextBefore });
const stats = ready<Stats>({
  completedSessions: 9, confirmedSets: 12, repetitions: 90, volumeKg: 1800, includesActiveConfirmedSets: false,
  units: { load: 'kg', volume: 'kg-repetitions' },
  byExercise: [{ exerciseId: exercise.id, confirmedSets: 12, repetitions: 90, volumeKg: 1800, maxWeightKg: 20 }],
});
const noop = () => {};
const common = {
  appMode: 'advanced', loadUnit: 'lb', now, stats, history: page([latest, earlier], 'older'), range: 'all',
  rangePages: 0, more: { state: 'idle', error: null }, onRange: noop, onRetryHistory: noop, onRetryStats: noop,
  onLoadMore: noop, onOpenSession: noop,
} as const;

function overview(props: Partial<React.ComponentProps<typeof StatsScreen>> = {}, fontScale = 1) {
  return (
    <FoundationProvider reduceMotion>
      <TextScaleOverride fontScale={fontScale}>
        <StatsScreen {...common} active={null} exercises={{ squat: exercise }} onOpenHistory={noop}
          onOpenMovement={noop} onStartWorkout={noop} {...props} />
      </TextScaleOverride>
    </FoundationProvider>
  );
}

test.each([dawn, pace, grove])('$theme.id compares confirmed sets and opens the workout behind each value', async design => {
  jest.mocked(useLiveDesign).mockReturnValue(design);
  const onOpenSession = jest.fn();
  await render(overview({ onOpenSession }));
  expect(StyleSheet.flatten(screen.getByTestId('a-progress-heading').props.style))
    .toMatchObject({ fontFamily: design.theme.display, color: design.theme.ink });
  expect(StyleSheet.flatten(screen.getByText('total volume').props.style)).toMatchObject({ color: design.theme.muted });
  expect(screen.getByTestId(`live-progress-trend-${design.theme.id}`)).toBeTruthy();
  expect(screen.getByText('Most reps in one set · Loaded workouts only')).toBeTruthy();
  expect(screen.getByText('2 more reps on Dec 9 than on Dec 2.')).toBeTruthy();
  expect(screen.getByTestId('a-progress-stat').props.accessibilityLabel).toBe('9 workouts finished');
  await fireEvent.press(screen.getByRole('button', { name: 'View workout, Dec 2, Squat · 44 lb, 8 reps' }));
  expect(onOpenSession).toHaveBeenCalledWith(earlier.id);
  expect(screen.getByTestId('a-history-all')).toBeTruthy();
});

test('the live time range keeps one checked radio when larger type moves it into the page', async () => {
  jest.replaceProperty(Platform, 'OS', 'web');
  jest.mocked(useLiveDesign).mockReturnValue(pace);
  const onRange = jest.fn();
  const view = await render(overview({ onRange }));
  const selected = screen.getByRole('radio', { name: 'All time', checked: true });
  expect(selected.props.onKeyDown).toEqual(expect.any(Function));
  expect(StyleSheet.flatten(selected.props.style)).toMatchObject({ backgroundColor: pace.theme.ink });
  expect(screen.getByTestId('a-progress-range').props['aria-orientation']).toBe('horizontal');
  await fireEvent.press(selected);
  await fireEvent.press(screen.getByRole('radio', { name: '4 weeks', checked: false }));
  expect(onRange.mock.calls).toEqual([['4w']]);
  await view.rerender(overview({ range: '4w', onRange }, 1.5));
  expect(screen.getByTestId('a-progress-range').props['aria-orientation']).toBe('vertical');
  expect(screen.getByRole('radio', { checked: true })).toHaveAccessibleName('4 weeks');
  expect(screen.getAllByRole('radio', { checked: false })).toHaveLength(2);
  await fireEvent.press(screen.getByRole('radio', { name: '12 weeks' }));
  expect(onRange).toHaveBeenLastCalledWith('12w');
});

test('the recap keeps Progress selected while its logged sets expand and collapse at large text', async () => {
  jest.replaceProperty(Platform, 'OS', 'web');
  jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined);
  jest.mocked(useLiveDesign).mockReturnValue(pace);
  const onSelect = jest.fn();
  await render(
    <FoundationProvider reduceMotion>
      <TextScaleOverride fontScale={2}>
        <LiveRecap design={pace} session={latest} exercises={{ squat: exercise }} appMode="basic" loadUnit="kg"
          onViewWorkout={noop} onThisWeek={noop} onBack={noop} />
        <TabBar current="progress" bottomInset={0} onSelect={onSelect} register={false} />
      </TextScaleOverride>
    </FoundationProvider>,
  );
  expect(StyleSheet.flatten(screen.getByTestId('a-recap-panel').props.style)).toMatchObject({ flexDirection: 'column' });
  const disclosure = (expanded: boolean) => screen.getByRole('button', { name: 'Sets by exercise', expanded });
  const panel = disclosure(false).props['aria-controls'];
  expect(panel).toEqual(expect.any(String));
  await fireEvent.press(disclosure(false));
  expect(disclosure(true).props['aria-controls']).toBe(panel);
  expect(screen.getByText(/^Set 1\s+10 reps/)).toBeTruthy();
  await fireEvent.press(disclosure(true));
  expect(disclosure(false)).toBeTruthy();
  expect(screen.queryByText(/^Set 1\s+10 reps/)).toBeNull();
  const selectedTab = screen.getByRole('tab', { selected: true });
  expect(selectedTab).toHaveAccessibleName('Progress');
  expect(selectedTab.props.onKeyDown).toEqual(expect.any(Function));
  expect(StyleSheet.flatten(within(selectedTab).getByText('Progress').props.style)).toMatchObject({ color: pace.theme.action });
  await fireEvent.press(screen.getByRole('tab', { name: 'Today', selected: false }));
  expect(onSelect).toHaveBeenCalledWith('today');
});

test('a missing page, failed refresh or absent edition cannot produce an insight', async () => {
  jest.mocked(useLiveDesign).mockReturnValue(dawn);
  const view = await render(overview({ range: '4w' }));
  expect(screen.getByTestId('a-progress-range-loading')).toBeTruthy();
  expect(screen.queryByTestId('live-progress-highlight')).toBeNull();
  const onLoadMore = jest.fn();
  await view.rerender(overview({ range: '4w', more: { state: 'idle', error }, onLoadMore }));
  expect(screen.queryByTestId('live-progress-highlight')).toBeNull();
  await fireEvent.press(screen.getByTestId('a-progress-range-error-retry'));
  expect(onLoadMore).toHaveBeenCalledTimes(1);
  await view.rerender(overview({ history: refreshFailed(common.history, error) }));
  expect(screen.getByTestId('a-progress-history-stale')).toBeTruthy();
  expect(screen.queryByTestId('live-progress-highlight')).toBeNull();
  jest.mocked(useLiveDesign).mockReturnValue(null);
  await view.rerender(overview());
  expect(screen.queryByTestId('live-progress-highlight')).toBeNull();
  expect(screen.getByTestId('a-progress-stat')).toBeTruthy();
});

test('Basic respects the covered range, even with earlier history, and treats a singleton as one observation', async () => {
  jest.mocked(useLiveDesign).mockReturnValue(grove);
  const history = page([latest, workout(-35, [8])], 'older');
  const view = await render(overview({ range: '4w', history, appMode: 'basic' }, 2));
  expect(screen.getByText('You logged 10 reps in one set on Dec 9.')).toBeTruthy();
  expect(screen.queryByTestId('live-progress-trend-grove')).toBeNull();
  expect(screen.queryByText(/\bfirst\b|\bkg\b|\blb\b/i)).toBeNull();
  await view.rerender(overview({ appMode: 'basic' }, 2));
  const chart = within(screen.getByTestId('live-progress-trend-grove'));
  expect(chart.getByText('10 reps')).toBeTruthy();
  expect(chart.getByRole('button', { name: 'View workout, Dec 2, Squat, 8 reps' })).toBeTruthy();
});

test('different recorded loads that round alike never earn a rep comparison', async () => {
  jest.mocked(useLiveDesign).mockReturnValue(pace);
  const history = page([latest, workout(2, [8, 20.01])]);
  const view = await render(overview({ history, stats: { status: 'error', error } }));
  expect(screen.getByTestId('a-progress-stats-error')).toBeTruthy();
  expect(screen.getByText('1 more set on Dec 9 than on Dec 2.')).toBeTruthy();
  await view.rerender(overview({ history: page([workout(9, [8, 20, 'draft'], [4, 20, 'voided'])]) }));
  expect(screen.queryByTestId('live-progress-highlight')).toBeNull();
});

test('a bodyweight workout in progress is identified without claiming a finished comparison', async () => {
  jest.mocked(useLiveDesign).mockReturnValue(grove);
  const active: WorkoutSession = { ...workout(9, [6, 0]), status: 'active', completedAt: null };
  const history = page([active, workout(2, [8, 0])]);
  await render(overview({ history, active, range: '4w' }));
  expect(screen.getByText('Squat · Body weight')).toBeTruthy();
  expect(screen.getByText('Most reps in one set · Includes a workout in progress')).toBeTruthy();
  expect(screen.getByText('You logged 6 reps in one set on Dec 9.')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'View workout, Dec 9, Squat · Body weight, 6 reps, in progress' })).toBeTruthy();
});

test('the movement trend still reads every value, in order, and links to loaded workouts', async () => {
  jest.mocked(useLiveDesign).mockReturnValue(dawn);
  const onOpenSession = jest.fn();
  await render(
    <FoundationProvider reduceMotion>
      <TextScaleOverride fontScale={1}>
        <MovementProgressScreen {...common} exerciseId="squat" exerciseName="Squat" backLabel="Progress"
          onOpenSession={onOpenSession} onBack={noop} onShowAllTime={noop} />
      </TextScaleOverride>
    </FoundationProvider>,
  );
  expect(screen.getByTestId('a-movement-trend').props.accessibilityLabel).toBe(
    'Heaviest set per workout, oldest to newest: Dec 2 44 lb; Dec 9 44 lb. Best 44 lb on Dec 9.');
  expect(screen.getByTestId('a-movement-older')).toBeTruthy();
  await fireEvent.press(screen.getByTestId('a-movement-session-day-9'));
  expect(onOpenSession).toHaveBeenCalledWith(latest.id);
});
