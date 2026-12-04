import 'react-native-gesture-handler/jestSetup';
import React, { useState } from 'react';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { Dimensions } from 'react-native';
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import type { History, Plan, Schedule, ScheduleDay, Stats, WorkoutSession } from '../../src/api/domain';
import { GalleryPageView } from '../../src/gallery/registry';
import type { CivilDate } from '../../src/features/schedule/dates';
import { FoundationProvider } from '../../src/features/shared/foundation';
import { WeekScreen } from '../../src/features/training/WeekScreen';
import { TodayScreen } from '../../src/features/training/screens';
import { IDLE, type ResumeState } from '../../src/features/training/ResumeFeedback';
import { SCHEDULE_UNSUPPORTED } from '../../src/features/schedule/today';
import type { Remote, ServerError } from '../../src/features/training/model';

// Wednesday 9 December 2026 is the schedule's today.
const TODAY = '2026-12-09';
const stamp = '2026-12-01T00:00:00.000Z';
const plan = (id: string, name: string, minutes: number, items: number): Plan => ({
  id, name, minutes, revision: 1, archived: false, createdAt: stamp, updatedAt: stamp,
  items: Array.from({ length: items }, (_, index) => ({ id: `${id}-${index}`, exerciseId: `e${index}`, setTarget: 3, repMin: 6, repMax: 10, targetKg: 0 })),
});
const PA = plan('pa', 'Full body A', 40, 5), PB = plan('pb', 'Full body B', 35, 4), PC = plan('pc', 'Upper', 30, 4);
const PLANS = [PA, PB, PC];
const day = (date: string, planId: string, extra: Partial<ScheduleDay> = {}): ScheduleDay => ({
  date, planId, planName: PLANS.find(item => item.id === planId)!.name, status: 'planned', ...extra,
});
const baseWeek = (): Schedule => ({
  revision: 3, derived: false, zone: 'America/New_York', today: TODAY,
  template: [{ weekday: 1, planId: 'pa' }, { weekday: 3, planId: 'pb', time: { kind: 'evening' } }, { weekday: 5, planId: 'pc' }],
  changes: [],
  days: [day('2026-12-07', 'pa', { status: 'done' }), day(TODAY, 'pb', { time: { kind: 'evening' } }), day('2026-12-11', 'pc'),
    day('2026-12-14', 'pa'), day('2026-12-16', 'pb', { time: { kind: 'evening' } }), day('2026-12-18', 'pc'), day('2026-12-21', 'pa')],
});
const ready = <T,>(value: T): Remote<T> => ({ status: 'ready', value, refreshing: false, refreshError: null });
const failure = (code = 'network_unavailable', status = 0): ServerError => ({ status, code, message: 'down', effectUnknown: false });
const withDays = (days: ScheduleDay[], extra: Partial<Schedule> = {}): Schedule => ({ ...baseWeek(), days, ...extra });
const without = (date: string): ScheduleDay[] => baseWeek().days.filter(entry => entry.date !== date);
const SESSION: WorkoutSession = {
  id: 'session-1', planId: 'pb', planRevision: 1, revision: 1, status: 'active', startedAt: '2026-12-09T22:05:00.000Z', completedAt: null,
  planSnapshot: { name: 'Full body B', minutes: 35, items: PB.items }, occurrences: [],
  sets: [{ id: 's1', occurrenceId: 'o1', setNumber: 1, reps: 8, weightKg: 20, status: 'confirmed', createdAt: stamp, updatedAt: stamp, revision: 1 }],
};
const HISTORY = ready<History>({ items: [], nextBefore: null });
const STATS = ready<Stats>({ completedSessions: 3, confirmedSets: 20, repetitions: 100, volumeKg: 1000, byExercise: [],
  units: { load: 'kg', volume: 'kg-repetitions' } } as unknown as Stats);

// RN's jest setup reports fontScale 2 (large text); the standard layout is the baseline here.
const windowAt = (fontScale: number) => ({ width: 390, height: 844, scale: 3, fontScale });
const setFontScale = (fontScale: number) => { jest.spyOn(Dimensions, 'get').mockReturnValue(windowAt(fontScale) as never); };
beforeEach(() => { setFontScale(1); });
afterEach(() => { jest.restoreAllMocks(); });

const flush = async () => { await act(async () => { await new Promise(resolve => setImmediate(resolve)); }); };
const tap = async (testID: string) => { await fireEvent.press(screen.getByTestId(testID)); await flush(); };

type Handlers = {
  onSelectDate: jest.Mock; onSettings: jest.Mock; onStart: jest.Mock; onRetryStart: jest.Mock; onResume: jest.Mock; onGoToWorkout: jest.Mock;
  onReschedule: jest.Mock; onDoToday: jest.Mock; onRestore: jest.Mock; onOpenWeek: jest.Mock; onOpenWeekly: jest.Mock; onChoosePlan: jest.Mock;
  onCreatePlan: jest.Mock; onRetrySchedule: jest.Mock; onRetryHistory: jest.Mock;
};
const handlers = (): Handlers => ({
  onSelectDate: jest.fn(), onSettings: jest.fn(), onStart: jest.fn(), onRetryStart: jest.fn(), onResume: jest.fn(), onGoToWorkout: jest.fn(),
  onReschedule: jest.fn(), onDoToday: jest.fn(), onRestore: jest.fn(), onOpenWeek: jest.fn(), onOpenWeekly: jest.fn(), onChoosePlan: jest.fn(),
  onCreatePlan: jest.fn(), onRetrySchedule: jest.fn(), onRetryHistory: jest.fn(),
});
type Overrides = Partial<{
  schedule: Remote<Schedule>; legacyPlans: Plan[]; activePlan: Plan | null; active: WorkoutSession | null; history: Remote<History>;
  start: React.ComponentProps<typeof TodayScreen>['start']; resume: ResumeState; selectedDate: CivilDate | null; canReschedule: boolean;
  withWeekly: boolean; entries: { label: string; onPress: () => void; testID: string }[];
}>;
function today(h: Handlers, o: Overrides = {}) {
  const { withWeekly = true, ...rest } = o;
  return (
    <FoundationProvider reduceMotion scopeKey="s">
      <TodayScreen name="Sam" appMode="basic" schedule={ready(baseWeek())} legacyPlans={PLANS} activePlan={PA} active={null} history={HISTORY}
        stats={STATS} start={null} resume={IDLE} entries={[]} selectedDate={null} canReschedule {...rest} {...h}
        onOpenWeekly={withWeekly ? h.onOpenWeekly : undefined} />
    </FoundationProvider>
  );
}
async function mount(h: Handlers, o: Overrides = {}) {
  const view = await render(today(h, o));
  await flush();
  return view;
}
const textOf = (testID: string) => within(screen.getByTestId(testID)).queryAllByText(/./).map(node => node.props.children).flat().join(' ');

describe('Today: the scheduled card', () => {
  test('shows today’s session from the schedule with its time, length and movements, and the week line', async () => {
    await mount(handlers());
    expect(screen.getByText('Hello, Sam.')).toBeTruthy();
    expect(screen.getByTestId('a-today-card')).toBeTruthy();
    expect(screen.getByText('Today · Evening')).toBeTruthy();
    expect(screen.getByText('Full body B')).toBeTruthy();
    expect(screen.getByText('35 min')).toBeTruthy();
    expect(screen.getByText('Start workout')).toBeTruthy();
    expect(screen.getByText('Reschedule')).toBeTruthy();
    expect(screen.getByTestId('a-today-week-progress').props.children).toBe('This week · 1 of 3 done');
    expect(screen.getByTestId('a-today-date')).toBeTruthy();
  });

  test('Start workout starts the scheduled plan, never the active plan when they differ', async () => {
    const h = handlers();
    await mount(h, { activePlan: PA });
    await tap('a-today-primary');
    expect(h.onStart).toHaveBeenCalledTimes(1);
    expect(h.onStart.mock.calls[0][0]).toBe(PB);
  });

  test('Reschedule hands the scheduled day and the pressed control to the shell; it is absent without a schedule controller', async () => {
    const h = handlers();
    const view = await mount(h);
    await tap('a-today-reschedule');
    expect(h.onReschedule).toHaveBeenCalledTimes(1);
    expect(h.onReschedule.mock.calls[0][0]).toMatchObject({ date: TODAY, planId: 'pb' });
    expect(h.onReschedule.mock.calls[0][1]).toHaveProperty('current');
    await view.rerender(today(h, { canReschedule: false }));
    expect(screen.queryByTestId('a-today-reschedule')).toBeNull();
    expect(screen.getByTestId('a-today-primary')).toBeTruthy();
  });

  test('a plan that is no longer in the list cannot be started here and offers Choose a plan', async () => {
    const h = handlers();
    await mount(h, { legacyPlans: [PA, PC] });
    expect(screen.getByText('This plan can’t be started here.')).toBeTruthy();
    expect(screen.queryByText('Start workout')).toBeNull();
    await tap('a-today-choose-plan');
    expect(h.onChoosePlan).toHaveBeenCalledTimes(1);
  });

  test('a moved session says where it came from', async () => {
    await mount(handlers(), { schedule: ready(withDays([day(TODAY, 'pb', { movedFrom: '2026-12-08' })])) });
    expect(screen.getByText('Moved from Tue, Dec 8')).toBeTruthy();
  });

  test('the start command shows its state on the card: pending, unknown with Try again, failed', async () => {
    const h = handlers();
    const command = (state: unknown) => ({ plan: PB, payload: { planId: 'pb', expectedPlanRevision: 1 }, key: 'k', state }) as never;
    const view = await mount(h, { start: command({ status: 'pending' }) });
    expect(screen.getByTestId('a-today-primary').props.accessibilityState).toMatchObject({ busy: true });
    await view.rerender(today(h, { start: command({ status: 'unknown', error: { ...failure(), effectUnknown: true } }) }));
    expect(screen.getByTestId('a-today-start-unknown')).toBeTruthy();
    await fireEvent.press(screen.getByText('Try again'));
    await flush();
    expect(h.onRetryStart).toHaveBeenCalledTimes(1);
    await view.rerender(today(h, { start: command({ status: 'failed', error: failure('plan_archived', 422) }) }));
    expect(screen.getByTestId('a-today-start-error')).toBeTruthy();
    expect(screen.getByText('This plan was archived. Choose another plan.')).toBeTruthy();
  });
});

describe('Today: every other card state', () => {
  test('in progress: Resume workout, the sets logged, and a failed or blocked resume under the control', async () => {
    const h = handlers();
    const view = await mount(h, { active: SESSION });
    expect(screen.getByText('Full body B')).toBeTruthy();
    expect(screen.getByText('1 set logged')).toBeTruthy();
    expect(screen.getByText('Resume workout')).toBeTruthy();
    await tap('a-today-primary');
    expect(h.onResume).toHaveBeenCalledWith(SESSION);
    await view.rerender(today(h, { active: SESSION, resume: { status: 'error', id: 'session-1', error: failure('unavailable', 503) } }));
    expect(screen.getByText('Can’t reach Form. Check your connection and try again.')).toBeTruthy();
    await fireEvent.press(screen.getByText('Try again'));
    await flush();
    expect(h.onResume).toHaveBeenCalledTimes(2);
    await view.rerender(today(h, { active: SESSION, resume: { status: 'blocked', id: 'session-1', openId: 'other' } }));
    expect(screen.getByText('Another workout is open. Go to it, or finish it first.')).toBeTruthy();
    await fireEvent.press(screen.getByText('Go to workout'));
    await flush();
    expect(h.onGoToWorkout).toHaveBeenCalledTimes(1);
    // Another session's state never shows here.
    await view.rerender(today(h, { active: SESSION, resume: { status: 'error', id: 'someone-else', error: failure() } }));
    expect(screen.queryByText('Can’t reach Form. Check your connection and try again.')).toBeNull();
    await view.rerender(today(h, { active: SESSION, resume: { status: 'pending', id: 'session-1' } }));
    expect(screen.getByTestId('a-today-primary').props.accessibilityState).toMatchObject({ busy: true });
  });

  test('done: names the finished plan, the next session, and links to the week', async () => {
    const h = handlers();
    await mount(h, { schedule: ready(withDays(baseWeek().days.map(entry => (entry.date === TODAY ? { ...entry, status: 'done' as const } : entry)))) });
    expect(screen.getByText('Done today')).toBeTruthy();
    expect(screen.getByText('Next: Fri, Dec 11 · Upper')).toBeTruthy();
    expect(screen.queryByText('Start workout')).toBeNull();
    await tap('a-today-week');
    expect(h.onOpenWeek).toHaveBeenCalledTimes(1);
  });

  test('skipped: Restore only while the skip is still the latest change', async () => {
    const h = handlers();
    const skippedDays = baseWeek().days.map(entry => (entry.date === TODAY ? { ...entry, status: 'skipped' as const, changeId: 'c1' } : entry));
    const skip = { kind: 'skip' as const, fromDate: TODAY, id: 'c1', createdAt: stamp };
    const view = await mount(h, { schedule: ready(withDays(skippedDays, { changes: [skip] })) });
    expect(screen.getByText('Skipped today')).toBeTruthy();
    await tap('a-today-restore');
    expect(h.onRestore).toHaveBeenCalledWith(expect.objectContaining({ date: TODAY, changeId: 'c1' }));
    const later = { kind: 'time' as const, fromDate: '2026-12-11', time: { kind: 'morning' as const }, id: 'c2', createdAt: stamp };
    await view.rerender(today(h, { schedule: ready(withDays(skippedDays, { changes: [skip, later] })) }));
    expect(screen.queryByTestId('a-today-restore')).toBeNull();
    expect(screen.getByTestId('a-today-week')).toBeTruthy();
  });

  test('rest day: names the next session and moves it to today with one tap', async () => {
    const h = handlers();
    await mount(h, { schedule: ready(withDays(without(TODAY))) });
    expect(screen.getByText('Rest day')).toBeTruthy();
    expect(screen.getByText('Nothing scheduled today')).toBeTruthy();
    expect(screen.getByText('Next: Fri, Dec 11 · Upper')).toBeTruthy();
    expect(screen.getByText('Let’s make room to move.')).toBeTruthy();
    await tap('a-today-primary');
    expect(h.onDoToday).toHaveBeenCalledWith(expect.objectContaining({ date: '2026-12-11', planId: 'pc' }));
    await tap('a-today-week');
    expect(h.onOpenWeek).toHaveBeenCalledTimes(1);
  });

  test('no training days: Set your week opens the weekly sheet, and is absent without that port', async () => {
    const h = handlers();
    const empty = ready(withDays([], { template: [] }));
    const view = await mount(h, { schedule: empty });
    expect(screen.getByText('No training days set')).toBeTruthy();
    expect(screen.getByText('Pick the days you want to train.')).toBeTruthy();
    expect(screen.queryByTestId('a-today-week')).toBeNull();
    await tap('a-today-primary');
    expect(h.onOpenWeekly).toHaveBeenCalledTimes(1);
    await view.rerender(today(h, { schedule: empty, withWeekly: false }));
    expect(screen.queryByTestId('a-today-primary')).toBeNull();
  });

  test('no plan at all: Create a plan', async () => {
    const h = handlers();
    await mount(h, { schedule: ready(withDays([], { template: [] })), legacyPlans: [], activePlan: null });
    expect(screen.getByText('Create a plan')).toBeTruthy();
    await tap('a-today-primary');
    expect(h.onCreatePlan).toHaveBeenCalledTimes(1);
  });

  test('loading shows a skeleton, never the settled card', async () => {
    await mount(handlers(), { schedule: { status: 'loading' } });
    expect(screen.getByTestId('a-today-loading')).toBeTruthy();
    expect(screen.queryByTestId('a-today-card')).toBeNull();
    expect(screen.queryByTestId('a-week-strip')).toBeNull();
  });

  test('when the week cannot load, the active plan still starts, with an honest line and Retry', async () => {
    const h = handlers();
    await mount(h, { schedule: { status: 'error', error: failure('unavailable', 503) }, activePlan: PA });
    expect(screen.getByText('Couldn’t load your week.')).toBeTruthy();
    expect(screen.getByText('Your plan')).toBeTruthy();
    expect(screen.getByText('Full body A')).toBeTruthy();
    expect(screen.queryByTestId('a-today-reschedule')).toBeNull();
    await tap('a-today-schedule-error-retry');
    expect(h.onRetrySchedule).toHaveBeenCalledTimes(1);
    await tap('a-today-primary');
    expect(h.onStart.mock.calls[0][0]).toBe(PA);
  });

  test('a host without a schedule controller shows the same fallback with no error line and no Retry', async () => {
    const h = handlers();
    await mount(h, { schedule: { status: 'error', error: SCHEDULE_UNSUPPORTED }, activePlan: PA });
    expect(screen.queryByText('Couldn’t load your week.')).toBeNull();
    expect(screen.queryByTestId('a-today-schedule-error')).toBeNull();
    expect(screen.queryByTestId('a-today-reschedule')).toBeNull();
    await tap('a-today-primary');
    expect(h.onStart.mock.calls[0][0]).toBe(PA);
  });

  test('the active workout wins over the schedule, and an unreadable history says so with Retry', async () => {
    const h = handlers();
    await mount(h, { history: { status: 'error', error: failure() } });
    expect(screen.getByText('Couldn’t check for an unfinished workout.')).toBeTruthy();
    await tap('a-today-history-unknown-retry');
    expect(h.onRetryHistory).toHaveBeenCalledTimes(1);
  });

  test('the settings avatar opens Settings; entries render in order', async () => {
    const h = handlers();
    const entry = jest.fn();
    await mount(h, { entries: [{ label: 'Activity', onPress: entry, testID: 'a-entry-activity' }] });
    await tap('a-account-entry');
    expect(h.onSettings).toHaveBeenCalledTimes(1);
    await tap('a-entry-activity');
    expect(entry).toHaveBeenCalledTimes(1);
  });
});

describe('Today: the week strip', () => {
  function Controlled({ h, schedule = ready(baseWeek()) }: { h: Handlers; schedule?: Remote<Schedule> }) {
    const [selected, setSelected] = useState<CivilDate | null>(null);
    return (
      <FoundationProvider reduceMotion scopeKey="s">
        <TodayScreen name="Sam" appMode="basic" schedule={schedule} legacyPlans={PLANS} activePlan={PA} active={null} history={HISTORY} stats={STATS}
          start={null} resume={IDLE} entries={[]} selectedDate={selected} canReschedule {...h} onSelectDate={date => { h.onSelectDate(date); setSelected(date); }} />
      </FoundationProvider>
    );
  }

  test('seven cells, Monday first, with spoken labels and markers', async () => {
    await render(<Controlled h={handlers()} />);
    await flush();
    expect(screen.getByTestId('a-week-strip')).toBeTruthy();
    const cells = ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13'];
    for (const date of cells) expect(screen.getByTestId(`a-week-day-${date}`)).toBeTruthy();
    expect(screen.getByTestId('a-week-day-2026-12-07').props.accessibilityLabel).toBe('Monday, December 7, Full body A, done');
    expect(screen.getByTestId('a-week-day-2026-12-09').props.accessibilityLabel).toBe('Wednesday, December 9, today, Full body B, planned, evening');
    expect(screen.getByTestId('a-week-day-2026-12-10').props.accessibilityLabel).toBe('Thursday, December 10, rest day');
    expect(screen.getByTestId('a-week-day-2026-12-09').props.accessibilityState).toMatchObject({ selected: true });
    expect(screen.queryByTestId('a-week-today')).toBeNull();
  });

  test('selecting Friday previews it with Reschedule, and Today returns to the real card', async () => {
    const h = handlers();
    await render(<Controlled h={h} />);
    await flush();
    await tap('a-week-day-2026-12-11');
    expect(h.onSelectDate).toHaveBeenLastCalledWith('2026-12-11');
    expect(screen.getByText('Fri, Dec 11')).toBeTruthy();
    expect(screen.getByText('Upper')).toBeTruthy();
    expect(screen.getByTestId('a-today-reschedule')).toBeTruthy();
    expect(screen.queryByText('Start workout')).toBeNull();
    expect(screen.getByTestId('a-week-day-2026-12-11').props.accessibilityState).toMatchObject({ selected: true });
    await tap('a-week-today');
    expect(h.onSelectDate).toHaveBeenLastCalledWith(null);
    expect(screen.getByText('Start workout')).toBeTruthy();
    expect(screen.queryByTestId('a-week-today')).toBeNull();
  });

  test('tapping today’s own cell is the same as Today (no preview)', async () => {
    const h = handlers();
    await render(<Controlled h={h} />);
    await flush();
    await tap('a-week-day-2026-12-11');
    await tap('a-week-day-2026-12-09');
    expect(h.onSelectDate).toHaveBeenLastCalledWith(null);
    expect(screen.getByText('Start workout')).toBeTruthy();
  });

  test('a past day is read only: its outcome and no actions', async () => {
    const h = handlers();
    await render(<Controlled h={h} />);
    await flush();
    await tap('a-week-day-2026-12-07');
    expect(screen.getByText('Mon, Dec 7')).toBeTruthy();
    expect(screen.getByText('Done')).toBeTruthy();
    expect(screen.queryByTestId('a-today-reschedule')).toBeNull();
    expect(screen.queryByText('Start workout')).toBeNull();
  });

  test('a rest day preview names it a rest day and offers nothing', async () => {
    const h = handlers();
    await render(<Controlled h={h} />);
    await flush();
    await tap('a-week-day-2026-12-10');
    expect(screen.getByText('Thu, Dec 10')).toBeTruthy();
    expect(screen.getByText('Rest')).toBeTruthy();
    expect(screen.queryByTestId('a-today-reschedule')).toBeNull();
  });

  test('Large text drops the strip for one compact line with a spoken label', async () => {
    setFontScale(2);
    await mount(handlers());
    expect(screen.queryByTestId('a-week-strip')).toBeNull();
    const compact = screen.getByTestId('a-today-week-compact');
    expect(compact.props.children).toBe('Mon ✓ · Wed • · Fri •');
    expect(compact.props.accessibilityLabel).toMatch(/^Monday, December 7, Full body A, done\. Wednesday, December 9, today/);
    expect(screen.getByTestId('a-today-week-progress')).toBeTruthy();
    expect(screen.getByText('Start workout')).toBeTruthy();
  });
});

describe('Plan tab: your week', () => {
  type WeekProps = React.ComponentProps<typeof WeekScreen> & { onReschedule: jest.Mock; onRetry: jest.Mock; onOpenPlans: jest.Mock };
  const props = (o: Partial<React.ComponentProps<typeof WeekScreen>> = {}): WeekProps => ({
    schedule: ready(baseWeek()), weeklySummary: 'Mon, Wed, Fri', planCount: 3, onReschedule: jest.fn(), onOpenWeekly: jest.fn(), onOpenPlans: jest.fn(),
    onRetry: jest.fn(), ...o,
  }) as WeekProps;
  const shell = (p: React.ComponentProps<typeof WeekScreen>) => <FoundationProvider reduceMotion scopeKey="s"><WeekScreen {...p} /></FoundationProvider>;

  test('this week and next week, a row per day, with the weekly schedule and plans below', async () => {
    const p = props();
    await render(shell(p));
    await flush();
    expect(screen.getByText('Your week')).toBeTruthy();
    expect(screen.getByText('This week · Dec 7–13')).toBeTruthy();
    expect(screen.getByText('Next week · Dec 14–20')).toBeTruthy();
    for (const date of ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-13', '2026-12-14', '2026-12-20']) expect(screen.getByTestId(`a-week-row-${date}`)).toBeTruthy();
    expect(screen.getByTestId('a-week-row-2026-12-07').props.accessibilityLabel).toBe('Monday, December 7, Full body A, ✓ Done');
    expect(screen.getByTestId('a-week-row-2026-12-09').props.accessibilityLabel).toBe('Wednesday, December 9, Full body B, Evening, Today, reschedule');
    expect(screen.getByTestId('a-week-row-2026-12-10').props.accessibilityLabel).toBe('Thursday, December 10, Rest');
    expect(screen.getByTestId('a-week-weekly')).toBeTruthy();
    expect(within(screen.getByTestId('a-week-plans')).getByText('3 plans')).toBeTruthy();
  });

  test('planned rows from today on open the Reschedule sheet; done, past and rest rows do not', async () => {
    const p = props();
    await render(shell(p));
    await flush();
    await tap('a-week-row-2026-12-11');
    expect(p.onReschedule).toHaveBeenCalledTimes(1);
    expect(p.onReschedule.mock.calls[0][0]).toMatchObject({ date: '2026-12-11', planId: 'pc' });
    expect(p.onReschedule.mock.calls[0][1]).toHaveProperty('current');
    await tap('a-week-row-2026-12-16');
    expect(p.onReschedule).toHaveBeenCalledTimes(2);
    for (const date of ['2026-12-07', '2026-12-10']) {
      await fireEvent.press(screen.getByTestId(`a-week-row-${date}`));
    }
    expect(p.onReschedule).toHaveBeenCalledTimes(2);
  });

  test('two sessions on one day each get a row, and a moved or skipped session says so', async () => {
    const schedule = ready(withDays([day('2026-12-09', 'pb', { movedFrom: '2026-12-08' }), day('2026-12-09', 'pc'), day('2026-12-11', 'pa', { status: 'skipped' })]));
    await render(shell(props({ schedule })));
    await flush();
    expect(screen.getByTestId('a-week-row-2026-12-09')).toBeTruthy();
    expect(screen.getByTestId('a-week-row-2026-12-09-pc')).toBeTruthy();
    expect(screen.getByText('Moved from Tue, Dec 8')).toBeTruthy();
    expect(screen.getByText('Skipped')).toBeTruthy();
  });

  test('loading, an error with Retry, and a stale note over the last good week', async () => {
    const p = props({ schedule: { status: 'loading' } });
    const view = await render(shell(p));
    await flush();
    expect(screen.queryByTestId('a-week-row-2026-12-09')).toBeNull();
    const failed = props({ schedule: { status: 'error', error: failure('unavailable', 503) } });
    await view.rerender(shell(failed));
    expect(screen.getByTestId('a-week-error')).toBeTruthy();
    await tap('a-week-error-retry');
    expect(failed.onRetry).toHaveBeenCalledTimes(1);
    const stale = props({ schedule: { status: 'ready', value: baseWeek(), refreshing: false, refreshError: failure() } });
    await view.rerender(shell(stale));
    expect(screen.getByTestId('a-week-stale')).toBeTruthy();
    expect(screen.getByTestId('a-week-row-2026-12-09')).toBeTruthy();
    await tap('a-week-stale-retry');
    expect(stale.onRetry).toHaveBeenCalledTimes(1);
  });

  test('the weekly row is absent without its port; the plans row is always there', async () => {
    const p = props({ onOpenWeekly: undefined });
    await render(shell(p));
    await flush();
    expect(screen.queryByTestId('a-week-weekly')).toBeNull();
    await tap('a-week-plans');
    expect(p.onOpenPlans).toHaveBeenCalledTimes(1);
  });

  test('Large text wraps each row’s status under its title', async () => {
    setFontScale(2);
    await render(shell(props()));
    await flush();
    expect(screen.getByTestId('a-week-row-2026-12-09')).toBeTruthy();
    expect(screen.getByText('Today')).toBeTruthy();
  });
});

describe('Gallery', () => {
  test('the shell and schedule page renders every Today card state', async () => {
    await render(<GalleryPageView id="shell-schedule" onOpen={() => undefined} />);
    await flush();
    expect(screen.getByTestId('shell-schedule-gallery')).toBeTruthy();
    for (const state of ['scheduled', 'in-progress', 'done', 'skipped', 'rest-day', 'no-week-yet', 'no-plan', 'schedule-unavailable', 'another-day']) {
      expect(screen.getByTestId(`gallery-today-${state}`)).toBeTruthy();
    }
    expect(textOf('gallery-today-skipped')).toContain('Skipped today');
    expect(screen.getByTestId('a-week-strip')).toBeTruthy();
  });
});
