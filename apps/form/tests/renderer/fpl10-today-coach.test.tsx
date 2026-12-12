import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { Dimensions, StyleSheet, type StyleProp, type TextStyle } from 'react-native';
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import type { History, Plan, Schedule, ScheduleDay, Stats } from '../../src/api/domain';
import type { CivilDate } from '../../src/features/schedule/dates';
import type { ScheduleCommand } from '../../src/features/schedule/controller';
import { landingFor, ScheduleLandingProvider, type ScheduleLanding } from '../../src/features/schedule/landing';
import type { TodayCard as TodayCardState } from '../../src/features/schedule/today';
import { FoundationProvider } from '../../src/features/shared/foundation';
import { createFocusReturn, FocusReturnProvider } from '../../src/features/shared/shellChrome';
import { t } from '../../src/features/shared/tokens';
import { CoachHub, type CoachHubProps } from '../../src/features/training/CoachHub';
import { TodayCard, type TodayCardProps } from '../../src/features/training/TodayCard';
import { TodayScreen } from '../../src/features/training/screens';
import { IDLE } from '../../src/features/training/ResumeFeedback';
import type { Remote } from '../../src/features/training/model';

const TODAY = '2026-12-09';
const stamp = '2026-12-01T00:00:00.000Z';
const plan = (id: string, name: string, minutes: number, items: number): Plan => ({
  id, name, minutes, revision: 1, archived: false, createdAt: stamp, updatedAt: stamp,
  items: Array.from({ length: items }, (_, index) => ({ id: `${id}-${index}`, exerciseId: `e${index}`, setTarget: 3, repMin: 6, repMax: 10, targetKg: 0 })),
});
const PA = plan('pa', 'Full body A', 40, 5), PB = plan('pb', 'Full body B', 35, 4), PC = plan('pc', 'Upper', 30, 4);
const PLANS = [PA, PB, PC];
const day = (date: string, planId: string, extra: Partial<ScheduleDay> = {}): ScheduleDay =>
  ({ date, planId, planName: PLANS.find(item => item.id === planId)!.name, status: 'planned', ...extra });
const restWeek = (): Schedule => ({ revision: 3, derived: false, zone: 'America/New_York', today: TODAY,
  template: [{ weekday: 1, planId: 'pa' }, { weekday: 5, planId: 'pc' }], changes: [],
  days: [day('2026-12-07', 'pa', { status: 'done' }), day('2026-12-11', 'pc')] });
const ready = <T,>(value: T): Remote<T> => ({ status: 'ready', value, refreshing: false, refreshError: null });
const HISTORY: Remote<History> = ready({ items: [], nextBefore: null } as unknown as History);
const STATS: Remote<Stats> = ready({ confirmedSets: 0, repetitions: 0, volumeKg: 0, completedSessions: 0, byExercise: [],
  units: { load: 'kg', volume: 'kg-repetitions' }, includesActiveConfirmedSets: true } as unknown as Stats);

const setFontScale = (fontScale: number) => { jest.spyOn(Dimensions, 'get').mockReturnValue({ width: 390, height: 844, scale: 3, fontScale } as never); };
beforeEach(() => { setFontScale(1); });
afterEach(() => { jest.restoreAllMocks(); });
const flush = async () => { await act(async () => { await new Promise(resolve => setImmediate(resolve)); }); };
const flat = (node: { props: { style?: StyleProp<TextStyle> } } | null | undefined): TextStyle => StyleSheet.flatten(node?.props.style) ?? {};

describe('landingFor', () => {
  const move = (state: ScheduleCommand['state'], change: Record<string, unknown> = { kind: 'move', fromDate: '2026-12-11', toDate: TODAY }) =>
    ({ intent: { scope: 'once', change }, state }) as ScheduleCommand;
  test('only a one-off move that is being sent lands somewhere, named from the loaded week', () => {
    expect(landingFor({ view: ready(restWeek()), command: move({ status: 'pending' }) }))
      .toEqual({ fromDate: '2026-12-11', toDate: TODAY, planName: 'Upper', today: TODAY });
    expect(landingFor({ view: { status: 'loading' }, command: move({ status: 'pending' }) }))
      .toEqual({ fromDate: '2026-12-11', toDate: TODAY, planName: null, today: null });
    const unknown = { status: 'unknown', error: { status: 0, code: 'network', message: '', effectUnknown: true } } as const;
    expect(landingFor({ view: ready(restWeek()), command: move(unknown) })).toBeNull();
    expect(landingFor({ view: ready(restWeek()), command: move({ status: 'pending' }, { kind: 'skip', fromDate: '2026-12-11' }) })).toBeNull();
    expect(landingFor({ view: ready(restWeek()), command: null })).toBeNull();
  });
});

describe('Today: a move being sent', () => {
  const landing: ScheduleLanding = { fromDate: '2026-12-11', toDate: TODAY, planName: 'Upper', today: TODAY };
  function Today({ selectedDate = null, value = landing }: { selectedDate?: CivilDate | null; value?: ScheduleLanding | null }) {
    const noop = () => undefined;
    return (
      <FoundationProvider reduceMotion scopeKey="s">
        <ScheduleLandingProvider value={value}>
          <TodayScreen name="Sam" appMode="basic" schedule={ready(restWeek())} legacyPlans={PLANS} activePlan={PA} active={null} history={HISTORY}
            stats={STATS} start={null} resume={IDLE} entries={[]} selectedDate={selectedDate} canReschedule onSelectDate={noop} onSettings={noop}
            onStart={noop} onRetryStart={noop} onResume={noop} onGoToWorkout={noop} onReschedule={noop} onDoToday={noop} onRestore={noop}
            onOpenWeek={noop} onChoosePlan={noop} onCreatePlan={noop} onRetrySchedule={noop} onRetryHistory={noop} />
        </ScheduleLandingProvider>
      </FoundationProvider>
    );
  }

  test('Do it today holds its place as busy and the rest card says what is landing; the strip marks today', async () => {
    await render(<Today />);
    await flush();
    expect(screen.getByText('Moving Upper here…')).toBeTruthy();
    expect(screen.getByTestId('a-today-landing').props.accessibilityLiveRegion).toBe('polite');
    expect(screen.getByTestId('a-today-primary').props.accessibilityState).toMatchObject({ busy: true });
    expect(screen.getByTestId(`a-week-landing-${TODAY}`)).toBeTruthy();
  });

  test('the day it leaves says where it is going; another day says nothing; no move, no line', async () => {
    const view = await render(<Today selectedDate="2026-12-11" />);
    await flush();
    expect(screen.getByText('Moving to Wed, Dec 9…')).toBeTruthy();
    await view.rerender(<Today selectedDate="2026-12-10" />);
    expect(screen.queryByTestId('a-today-landing')).toBeNull();
    await view.rerender(<Today value={null} />);
    expect(screen.queryByTestId('a-today-landing')).toBeNull();
    expect(screen.getByTestId('a-today-primary').props.accessibilityState).not.toMatchObject({ busy: true });
  });
});

describe('Today card: hierarchy and state changes', () => {
  const noop = () => undefined;
  const props = (card: TodayCardState): TodayCardProps => ({ card, start: null, resume: IDLE, canReschedule: true, onStart: noop, onRetryStart: noop,
    onResume: noop, onGoToWorkout: noop, onReschedule: noop, onDoToday: noop, onRestore: noop, onOpenWeek: noop, onChoosePlan: noop,
    onCreatePlan: noop, onRetrySchedule: noop });
  const shell = (card: TodayCardState, reduceMotion = false) =>
    <FoundationProvider reduceMotion={reduceMotion} scopeKey="s"><TodayCard {...props(card)} /></FoundationProvider>;
  const scheduled: TodayCardState = { kind: 'scheduled', day: day(TODAY, 'pb', { time: { kind: 'evening' } }), plan: PB, next: day('2026-12-11', 'pc') };
  const done: TodayCardState = { kind: 'done', day: day(TODAY, 'pb', { status: 'done' }), next: day('2026-12-11', 'pc') };

  test('a session to start carries the larger title; a settled day the quieter one, each with its status line', async () => {
    const view = await render(shell(scheduled));
    await flush();
    const focal = Number(flat(screen.getByText('Full body B')).fontSize);
    expect(screen.getByText('Today · Evening')).toBeTruthy();
    await view.rerender(shell(done));
    const settled = Number(flat(screen.getByText('Full body B')).fontSize);
    expect(screen.getByText('Done today')).toBeTruthy();
    expect(focal).toBeGreaterThan(settled);
    expect(focal / settled).toBeCloseTo(t.type.exerciseTitle.fontSize / t.type.sectionTitle.fontSize, 1);
  });

  test.each([false, true])('a change of state on the same day keeps one settling container (Reduce Motion %s)', async reduce => {
    const view = await render(shell({ kind: 'rest', next: day('2026-12-11', 'pc'), templateEmpty: false }, reduce));
    await flush();
    const container = screen.getByTestId('a-today-swap');
    expect(screen.getByText('Nothing scheduled today')).toBeTruthy();
    await view.rerender(shell(scheduled, reduce));
    expect(screen.getByTestId('a-today-swap')).toBe(container);
    expect(screen.getByText('Start workout')).toBeTruthy();
    await view.rerender(shell(done, reduce));
    expect(screen.getByText('Done today')).toBeTruthy();
    expect(flat(screen.getByTestId('a-today-swap'))).toMatchObject({ opacity: t.opacity.visible });
  });

  test('no plan at all: a title and one line of why, above Create a plan', async () => {
    await render(shell({ kind: 'noPlan' }));
    await flush();
    expect(screen.getByText('No plan yet')).toBeTruthy();
    expect(screen.getByText('Make a plan and Today shows your next session here.')).toBeTruthy();
    expect(screen.getByText('Create a plan')).toBeTruthy();
  });
});

describe('Coach hub: quick actions', () => {
  const hub = (o: Partial<CoachHubProps> = {}) => {
    const props: CoachHubProps = { today: { kind: 'scheduled', day: day(TODAY, 'pa', { time: { kind: 'evening' } }), plan: PA, next: null },
      exercises: {}, planForCues: null, weekSummary: 'Mon, Fri', planCount: 3, equipmentSummary: 'Dumbbells', coachStyle: 'Direct', activePlan: PA,
      onOpenToday: jest.fn(), onResume: jest.fn(), onReschedule: jest.fn(), onOpenWeekly: jest.fn(), onOpenPlans: jest.fn(), onCreatePlan: jest.fn(), ...o };
    return { props, node: <FoundationProvider reduceMotion scopeKey="s"><FocusReturnProvider value={createFocusReturn()}><CoachHub {...props} /></FocusReturnProvider></FoundationProvider> };
  };

  test('today is one card that says what it is and its length, with Reschedule as a quick action beside it', async () => {
    const { props, node } = hub();
    await render(node);
    await flush();
    const card = screen.getByTestId('a-coach-today');
    expect(within(card).getByText('Full body A · Evening')).toBeTruthy();
    expect(within(card).getByText('40 min · 5 movements')).toBeTruthy();
    expect(card.props.accessibilityLabel).toBe('Full body A · Evening, 40 min · 5 movements, Open');
    await fireEvent.press(screen.getByTestId('a-coach-reschedule'));
    expect(props.onReschedule).toHaveBeenCalledTimes(1);
  });

  test('zero plans: one clear call that says what a plan unlocks, with Create a plan as the action', async () => {
    const { props, node } = hub({ today: { kind: 'noPlan' }, activePlan: null });
    await render(node);
    await flush();
    const zero = screen.getByTestId('a-coach-zero-plan');
    expect(within(zero).getByText('Start with a plan')).toBeTruthy();
    expect(within(zero).getByText('Your coach builds Today, your cues and your week around it.')).toBeTruthy();
    await fireEvent.press(within(zero).getByTestId('a-coach-create-plan'));
    expect(props.onCreatePlan).toHaveBeenCalledTimes(1);
  });

  test('the week is two tiles side by side, stacked at Large text', async () => {
    const { node } = hub();
    const view = await render(node);
    await flush();
    const row = () => screen.getByTestId('a-coach-weekly').parent?.parent;
    expect(flat(row()).flexDirection).toBe('row');
    expect(within(screen.getByTestId('a-coach-plans')).getByText('3 plans')).toBeTruthy();
    setFontScale(2);
    await view.unmount();
    await render(hub().node);
    await flush();
    expect(flat(screen.getByTestId('a-coach-weekly').parent?.parent).flexDirection).toBe('column');
  });
});
