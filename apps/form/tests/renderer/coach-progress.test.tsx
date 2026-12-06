import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { Dimensions } from 'react-native';
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import type { Exercise, History, Plan, ScheduleDay, Stats, WorkoutSession } from '../../src/api/domain';
import { FoundationProvider } from '../../src/features/shared/foundation';
import { createFocusReturn, FocusReturnProvider } from '../../src/features/shared/shellChrome';
import type { TodayCard } from '../../src/features/schedule/today';
import { CoachHub, type CoachHubProps } from '../../src/features/training/CoachHub';
import { StatsScreen } from '../../src/features/training/screens';
import { IDLE, ResumeFeedback, isResuming, type ResumeState } from '../../src/features/training/ResumeFeedback';
import type { Remote, ServerError } from '../../src/features/training/model';

const stamp = '2026-12-01T00:00:00.000Z';
const plan = (id: string, name: string, exerciseIds: string[]): Plan => ({
  id, name, minutes: 40, revision: 1, archived: false, createdAt: stamp, updatedAt: stamp,
  items: exerciseIds.map((exerciseId, index) => ({ id: `${id}-${index}`, exerciseId, setTarget: 3, repMin: 6, repMax: 10, targetKg: 0 })),
});
const EXERCISES: Record<string, Exercise> = Object.fromEntries(['squat', 'press', 'row', 'hinge', 'lunge', 'curl', 'plank'].map(id => [id, {
  id, name: id[0].toUpperCase() + id.slice(1), loadLabel: 'kg', retired: false, provenance: {}, requiredConstraints: [], cues: [],
}]));
const PA = plan('pa', 'Full body A', ['squat', 'press', 'squat', 'row', 'hinge', 'lunge', 'curl', 'plank']);
const day = (date: string, extra: Partial<ScheduleDay> = {}): ScheduleDay => ({ date, planId: 'pa', planName: 'Full body A', status: 'planned', ...extra });
const SESSION: WorkoutSession = {
  id: 'session-1', planId: 'pa', planRevision: 1, revision: 1, status: 'active', startedAt: '2026-12-09T22:05:00.000Z', completedAt: null,
  planSnapshot: { name: 'Full body A', minutes: 40, items: PA.items }, occurrences: [], sets: [],
};
const FINISHED: WorkoutSession = { ...SESSION, id: 'session-2', status: 'completed', completedAt: '2026-12-08T22:55:00.000Z', startedAt: '2026-12-08T22:05:00.000Z' };
const NEXT = day('2026-12-11');
const ready = <T,>(value: T): Remote<T> => ({ status: 'ready', value, refreshing: false, refreshError: null });
const failure = (code = 'network_unavailable', status = 0): ServerError => ({ status, code, message: 'down', effectUnknown: false });

const setFontScale = (fontScale: number) => { jest.spyOn(Dimensions, 'get').mockReturnValue({ width: 390, height: 844, scale: 3, fontScale } as never); };
beforeEach(() => { setFontScale(1); });
afterEach(() => { jest.restoreAllMocks(); });
const flush = async () => { await act(async () => { await new Promise(resolve => setImmediate(resolve)); }); };
const tap = async (testID: string) => { await fireEvent.press(screen.getByTestId(testID)); await flush(); };
const shell = (node: React.ReactNode, focusReturn = createFocusReturn()) => (
  <FoundationProvider reduceMotion scopeKey="s"><FocusReturnProvider value={focusReturn}>{node}</FocusReturnProvider></FoundationProvider>
);

type Ports = { [K in 'onOpenToday' | 'onReschedule' | 'onResume' | 'onOpenCues' | 'onOpenCuesIndex' | 'onOpenWeekly' | 'onOpenPlans' | 'onEditPlan'
  | 'onOpenEquipment' | 'onOpenCoachStyle' | 'onCreatePlan']: jest.Mock };
const ports = (): Ports => ({
  onOpenToday: jest.fn(), onReschedule: jest.fn(), onResume: jest.fn(), onOpenCues: jest.fn(), onOpenCuesIndex: jest.fn(), onOpenWeekly: jest.fn(),
  onOpenPlans: jest.fn(), onEditPlan: jest.fn(), onOpenEquipment: jest.fn(), onOpenCoachStyle: jest.fn(), onCreatePlan: jest.fn(),
});
const scheduled: TodayCard = { kind: 'scheduled', day: day('2026-12-09', { time: { kind: 'evening' } }), plan: PA, next: NEXT };
function hub(p: Partial<Ports>, o: Partial<CoachHubProps> = {}, focusReturn = createFocusReturn()) {
  const all = { ...ports(), ...p } as Ports;
  const props: CoachHubProps = {
    today: scheduled, exercises: EXERCISES, planForCues: PA, weekSummary: 'Mon, Wed, Fri', planCount: 3, equipmentSummary: 'Dumbbells',
    coachStyle: 'Direct', activePlan: PA, ...all, ...o,
  };
  return { ports: all, node: shell(<CoachHub {...props} />, focusReturn) };
}
async function mountHub(p: Partial<Ports> = {}, o: Partial<CoachHubProps> = {}) {
  const built = hub(p, o);
  const view = await render(built.node);
  await flush();
  return { ...built, view };
}
const absent = (testIDs: string[]) => { for (const id of testIDs) expect(screen.queryByTestId(id)).toBeNull(); };

describe('Coach hub', () => {
  test('says plainly there is no chat, offers no input, and everything below it works', async () => {
    await mountHub();
    expect(screen.getByTestId('a-coach-status')).toBeTruthy();
    expect(screen.getByText('Chat with your coach isn’t available yet.')).toBeTruthy();
    expect(screen.getByText('Everything below works now.')).toBeTruthy();
    expect(screen.queryByPlaceholderText(/./)).toBeNull();
  });

  test('shows today’s session with its time, opens it, and reschedules it from the row (with the pressed control)', async () => {
    const { ports: p } = await mountHub();
    expect(within(screen.getByTestId('a-coach-today')).getByText('Full body A · Evening')).toBeTruthy();
    await tap('a-coach-today');
    expect(p.onOpenToday).toHaveBeenCalledTimes(1);
    await tap('a-coach-reschedule');
    expect(p.onReschedule).toHaveBeenCalledTimes(1);
    expect(p.onReschedule.mock.calls[0][0]).toMatchObject({ date: '2026-12-09', planId: 'pa' });
    expect(p.onReschedule.mock.calls[0][1]).toHaveProperty('current');
  });

  test('without a schedule controller the Reschedule row is not drawn', async () => {
    await mountHub({ onReschedule: undefined });
    expect(screen.getByTestId('a-coach-today')).toBeTruthy();
    absent(['a-coach-reschedule']);
  });

  test('each Today state reads honestly: in progress resumes, done and skipped open, rest names the next session', async () => {
    const { ports: p, view } = await mountHub({}, { today: { kind: 'active', session: SESSION } });
    expect(screen.getByText('In progress · Full body A')).toBeTruthy();
    await tap('a-coach-today');
    expect(p.onResume).toHaveBeenCalledTimes(1);
    expect(p.onOpenToday).not.toHaveBeenCalled();
    const again = (today: TodayCard) => view.rerender(hub(p, { today }).node);
    await again({ kind: 'done', day: day('2026-12-09', { status: 'done' }), next: NEXT });
    expect(screen.getByText('Done today · Full body A')).toBeTruthy();
    await again({ kind: 'skipped', day: day('2026-12-09', { status: 'skipped' }), restorable: false, next: NEXT });
    expect(screen.getByText('Skipped today · Full body A')).toBeTruthy();
    await again({ kind: 'rest', next: NEXT, templateEmpty: false });
    expect(screen.getByText('Rest day · Next: Fri, Dec 11 · Full body A')).toBeTruthy();
    await again({ kind: 'rest', next: null, templateEmpty: false });
    expect(screen.getByText('Rest day')).toBeTruthy();
    await again({ kind: 'fallback', plan: PA, error: failure() });
    expect(within(screen.getByTestId('a-coach-today')).getByText('Full body A')).toBeTruthy();
    await again({ kind: 'loading' });
    absent(['a-coach-today']);
  });

  test('no plan: the only Today row is Create a plan, absent without that port', async () => {
    const { ports: p, view } = await mountHub({}, { today: { kind: 'noPlan' }, planForCues: null, activePlan: null });
    expect(screen.getByText('Create a plan')).toBeTruthy();
    await tap('a-coach-create-plan');
    expect(p.onCreatePlan).toHaveBeenCalledTimes(1);
    absent(['a-coach-edit-plan']);
    await view.rerender(hub({ onCreatePlan: undefined }, { today: { kind: 'noPlan' }, planForCues: null, activePlan: null }).node);
    absent(['a-coach-create-plan', 'a-coach-today-group']);
  });

  test('movement cues: at most five distinct movements of the plan, each opening its cues, plus All movements', async () => {
    const { ports: p } = await mountHub();
    // eight plan items, one repeated → seven movements → the first five.
    for (const id of ['squat', 'press', 'row', 'hinge', 'lunge']) expect(screen.getByTestId(`a-coach-cue-${id}`)).toBeTruthy();
    absent(['a-coach-cue-curl', 'a-coach-cue-plank']);
    expect(within(screen.getByTestId('a-coach-cue-squat')).getByText('Squat')).toBeTruthy();
    await tap('a-coach-cue-row');
    expect(p.onOpenCues).toHaveBeenCalledWith('row');
    await tap('a-coach-cues-all');
    expect(p.onOpenCuesIndex).toHaveBeenCalledTimes(1);
  });

  test('cue rows hide when their ports are absent, and the group disappears when nothing is left', async () => {
    const view = (await mountHub({ onOpenCues: undefined })).view;
    absent(['a-coach-cue-squat']);
    expect(screen.getByTestId('a-coach-cues-all')).toBeTruthy();
    await view.rerender(hub({ onOpenCuesIndex: undefined }).node);
    expect(screen.getByTestId('a-coach-cue-squat')).toBeTruthy();
    absent(['a-coach-cues-all']);
    await view.rerender(hub({ onOpenCues: undefined, onOpenCuesIndex: undefined }).node);
    expect(screen.queryByText('Movement cues')).toBeNull();
    await view.rerender(hub({ onOpenCuesIndex: undefined }, { planForCues: null }).node);
    expect(screen.queryByText('Movement cues')).toBeNull();
  });

  test('the week rows: Weekly schedule opens the weekly sheet with its summary, Plans shows the count', async () => {
    const { ports: p } = await mountHub();
    expect(within(screen.getByTestId('a-coach-weekly')).getByText('Mon, Wed, Fri')).toBeTruthy();
    expect(within(screen.getByTestId('a-coach-plans')).getByText('3 plans')).toBeTruthy();
    await tap('a-coach-weekly');
    expect(p.onOpenWeekly).toHaveBeenCalledTimes(1);
    await tap('a-coach-plans');
    expect(p.onOpenPlans).toHaveBeenCalledTimes(1);
  });

  test('a weekly row marks itself so focus returns to it after the sheet closes; rows that push a screen do not', async () => {
    const focusReturn = createFocusReturn();
    const mark = jest.spyOn(focusReturn, 'mark');
    const built = hub({}, {}, focusReturn);
    await render(built.node);
    await flush();
    await tap('a-coach-weekly');
    await tap('a-coach-equipment');
    await tap('a-coach-style');
    expect(mark).toHaveBeenCalledTimes(3);
    await tap('a-coach-plans');
    await tap('a-coach-edit-plan');
    expect(mark).toHaveBeenCalledTimes(3);
  });

  test('plan tweaks: edit the active plan, equipment and coach style sheets; singular plan count', async () => {
    const { ports: p, view } = await mountHub();
    expect(within(screen.getByTestId('a-coach-edit-plan')).getByText('Edit Full body A')).toBeTruthy();
    expect(within(screen.getByTestId('a-coach-equipment')).getByText('Dumbbells')).toBeTruthy();
    expect(within(screen.getByTestId('a-coach-style')).getByText('Direct')).toBeTruthy();
    await tap('a-coach-edit-plan');
    expect(p.onEditPlan).toHaveBeenCalledWith('pa');
    await tap('a-coach-equipment');
    expect(p.onOpenEquipment).toHaveBeenCalledTimes(1);
    await tap('a-coach-style');
    expect(p.onOpenCoachStyle).toHaveBeenCalledTimes(1);
    await view.rerender(hub({}, { planCount: 1 }).node);
    expect(within(screen.getByTestId('a-coach-plans')).getByText('1 plan')).toBeTruthy();
  });

  test('absent ports draw no dead rows, and nothing remains but the status', async () => {
    await mountHub(
      { onOpenWeekly: undefined, onOpenPlans: undefined, onEditPlan: undefined, onOpenEquipment: undefined, onOpenCoachStyle: undefined, onOpenCues: undefined,
        onOpenCuesIndex: undefined, onReschedule: undefined },
    );
    absent(['a-coach-weekly', 'a-coach-plans', 'a-coach-edit-plan', 'a-coach-equipment', 'a-coach-style', 'a-coach-reschedule', 'a-coach-cues-all']);
    expect(screen.queryByText('Your week')).toBeNull();
    expect(screen.queryByText('Plan tweaks')).toBeNull();
    expect(screen.getByTestId('a-coach-status')).toBeTruthy();
  });

  test('Edit plan needs an active plan', async () => {
    await mountHub({}, { activePlan: null });
    absent(['a-coach-edit-plan']);
    expect(screen.getByTestId('a-coach-equipment')).toBeTruthy();
  });
});

describe('Progress: totals and recent workouts load and fail independently', () => {
  const STATS = (over: Partial<Stats> = {}): Stats => ({
    completedSessions: 3, confirmedSets: 20, repetitions: 120, volumeKg: 1000, byExercise: [], units: { load: 'kg', volume: 'kg-repetitions' },
    includesActiveConfirmedSets: false, ...over,
  });
  const HISTORY = (items: WorkoutSession[], refreshError: ServerError | null = null): Remote<History> =>
    ({ status: 'ready', value: { items, nextBefore: null }, refreshing: false, refreshError });
  const spies = () => ({
    onRetryStats: jest.fn(), onRetryHistory: jest.fn(), onOpenHistory: jest.fn(), onOpenSession: jest.fn(), onStartWorkout: jest.fn(),
    onRange: jest.fn(), onLoadMore: jest.fn(), onOpenMovement: jest.fn(),
  });
  const stats = (props: { stats: Remote<Stats>; history: Remote<History> } & Partial<React.ComponentProps<typeof StatsScreen>>, h = spies()) => ({
    h,
    node: shell(<StatsScreen appMode="basic" active={null} exercises={EXERCISES} loadUnit="kg" range="all" rangePages={0}
      more={{ state: 'idle', error: null }} {...h} {...props} />),
  });
  const mountStats = async (props: Parameters<typeof stats>[0]) => {
    const built = stats(props);
    const view = await render(built.node);
    await flush();
    return { ...built, view };
  };

  test('totals failed, history fine: only the totals region errors, and its Retry reloads only the totals', async () => {
    const { h } = await mountStats({ stats: { status: 'error', error: failure() }, history: HISTORY([FINISHED]) });
    expect(within(screen.getByTestId('a-progress-stats-error')).getByText('Couldn’t load your totals.')).toBeTruthy();
    expect(screen.getByTestId('a-history-session-2')).toBeTruthy();
    absent(['a-progress-history-error', 'a-progress-history-stale', 'a-progress-empty']);
    await tap('a-progress-stats-error-retry');
    expect(h.onRetryStats).toHaveBeenCalledTimes(1);
    expect(h.onRetryHistory).not.toHaveBeenCalled();
  });

  test('history failed, totals fine: the totals stay on screen and Retry reloads only the history', async () => {
    const { h } = await mountStats({ stats: ready(STATS()), history: { status: 'error', error: failure() } });
    expect(screen.getByTestId('a-progress-stat')).toBeTruthy();
    expect(screen.getByText('3')).toBeTruthy();
    expect(within(screen.getByTestId('a-progress-history-error')).getByText('Couldn’t load recent workouts.')).toBeTruthy();
    absent(['a-progress-stats-error', 'a-progress-stats-stale', 'a-progress-empty']);
    await tap('a-progress-history-error-retry');
    expect(h.onRetryHistory).toHaveBeenCalledTimes(1);
    expect(h.onRetryStats).not.toHaveBeenCalled();
  });

  test('both failed: two separate lines, each with its own Retry', async () => {
    const { h } = await mountStats({ stats: { status: 'error', error: failure() }, history: { status: 'error', error: failure() } });
    expect(screen.getByTestId('a-progress-stats-error')).toBeTruthy();
    expect(screen.getByTestId('a-progress-history-error')).toBeTruthy();
    await tap('a-progress-history-error-retry');
    expect(h.onRetryHistory).toHaveBeenCalledTimes(1);
    expect(h.onRetryStats).not.toHaveBeenCalled();
    await tap('a-progress-stats-error-retry');
    expect(h.onRetryStats).toHaveBeenCalledTimes(1);
  });

  test('stale totals keep the last numbers and say so; stale history keeps its rows and says so', async () => {
    const stale: Remote<Stats> = { status: 'ready', value: STATS(), refreshing: false, refreshError: failure() };
    const { h } = await mountStats({ stats: stale, history: HISTORY([FINISHED], failure()) });
    expect(screen.getByTestId('a-progress-stat')).toBeTruthy();
    expect(screen.getByText('Couldn’t refresh. Showing your last loaded stats.')).toBeTruthy();
    expect(screen.getByTestId('a-history-session-2')).toBeTruthy();
    expect(screen.getByTestId('a-progress-history-stale')).toBeTruthy();
    absent(['a-progress-stats-error', 'a-progress-history-error']);
    await tap('a-progress-stats-stale-retry');
    expect(h.onRetryStats).toHaveBeenCalledTimes(1);
    await tap('a-progress-history-stale-retry');
    expect(h.onRetryHistory).toHaveBeenCalledTimes(1);
  });

  test('one region loading never hides the other', async () => {
    const view = (await mountStats({ stats: { status: 'loading' }, history: HISTORY([FINISHED]) })).view;
    expect(screen.getByTestId('a-history-session-2')).toBeTruthy();
    expect(screen.queryByTestId('a-progress-stat')).toBeNull();
    await view.rerender(stats({ stats: ready(STATS()), history: { status: 'loading' } }).node);
    expect(screen.getByTestId('a-progress-stat')).toBeTruthy();
    expect(screen.queryByTestId('a-history-session-2')).toBeNull();
  });

  test('the empty state shows only when both regions are ready and empty, and it starts a workout', async () => {
    const empty = STATS({ completedSessions: 0, confirmedSets: 0, repetitions: 0, volumeKg: 0 });
    const view = (await mountStats({ stats: ready(empty), history: HISTORY([]) })).view;
    const block = screen.getByTestId('a-progress-empty');
    expect(within(block).getByText('No workouts logged yet.')).toBeTruthy();
    expect(screen.queryByText('Recent workouts')).toBeNull();
    // Empty totals with unreadable history is not "no workouts": the history failure must stay visible.
    await view.rerender(stats({ stats: ready(empty), history: { status: 'error', error: failure() } }).node);
    absent(['a-progress-empty']);
    expect(screen.getByTestId('a-progress-history-error')).toBeTruthy();
    // And unreadable totals with an empty history is not empty either.
    await view.rerender(stats({ stats: { status: 'error', error: failure() }, history: HISTORY([]) }).node);
    absent(['a-progress-empty']);
    expect(screen.getByTestId('a-progress-stats-error')).toBeTruthy();
    // Still loading is not empty.
    await view.rerender(stats({ stats: { status: 'loading' }, history: HISTORY([]) }).node);
    absent(['a-progress-empty']);
  });

  test('the empty state’s action goes to the workout', async () => {
    const empty = STATS({ completedSessions: 0, confirmedSets: 0, repetitions: 0, volumeKg: 0 });
    const { h } = await mountStats({ stats: ready(empty), history: HISTORY([]) });
    await tap('a-progress-primary');
    expect(h.onStartWorkout).toHaveBeenCalledTimes(1);
  });

  test('recent workouts open a session or the whole history', async () => {
    const { h } = await mountStats({ stats: ready(STATS()), history: HISTORY([FINISHED]) });
    await tap('a-history-session-2');
    expect(h.onOpenSession).toHaveBeenCalledWith('session-2');
    await tap('a-history-all');
    expect(h.onOpenHistory).toHaveBeenCalledTimes(1);
  });

  test('Large text still renders both regions and their errors', async () => {
    setFontScale(2);
    await mountStats({ stats: { status: 'error', error: failure() }, history: { status: 'error', error: failure() } });
    expect(screen.getByTestId('a-progress-stats-error')).toBeTruthy();
    expect(screen.getByTestId('a-progress-history-error')).toBeTruthy();
  });
});

describe('Resume feedback', () => {
  const view = (resume: ResumeState, extra: Partial<React.ComponentProps<typeof ResumeFeedback>> = {}) => {
    const onRetry = jest.fn();
    const onGoToWorkout = jest.fn();
    return { onRetry, onGoToWorkout, node: shell(<ResumeFeedback resume={resume} sessionId="session-1" onRetry={onRetry} onGoToWorkout={onGoToWorkout} {...extra} />) };
  };

  test('idle and pending render nothing; pending shows loading through isResuming', async () => {
    const idle = view(IDLE);
    const mounted = await render(idle.node);
    expect(screen.queryByTestId('a-resume-feedback-error')).toBeNull();
    expect(screen.queryByTestId('a-resume-feedback-blocked')).toBeNull();
    await mounted.rerender(view({ status: 'pending', id: 'session-1' }).node);
    expect(screen.queryByTestId('a-resume-feedback-error')).toBeNull();
    expect(isResuming({ status: 'pending', id: 'session-1' }, 'session-1')).toBe(true);
    expect(isResuming({ status: 'pending', id: 'other' }, 'session-1')).toBe(false);
    expect(isResuming(IDLE, 'session-1')).toBe(false);
  });

  test('a failed resume stays inline with the plain copy and Try again for the same session', async () => {
    const f = view({ status: 'error', id: 'session-1', error: failure('unavailable', 503) });
    await render(f.node);
    expect(within(screen.getByTestId('a-resume-feedback-error')).getByText('Can’t reach Form. Check your connection and try again.')).toBeTruthy();
    await fireEvent.press(screen.getByText('Try again'));
    expect(f.onRetry).toHaveBeenCalledTimes(1);
  });

  test('a blocked resume says another workout is open and offers Go to workout', async () => {
    const f = view({ status: 'blocked', id: 'session-1', openId: 'session-9' });
    const mounted = await render(f.node);
    expect(within(screen.getByTestId('a-resume-feedback-blocked')).getByText('Another workout is open. Go to it, or finish it first.')).toBeTruthy();
    await fireEvent.press(screen.getByText('Go to workout'));
    expect(f.onGoToWorkout).toHaveBeenCalledTimes(1);
    await mounted.rerender(view({ status: 'blocked', id: 'session-1', openId: 'session-9' }, { onGoToWorkout: undefined }).node);
    expect(screen.queryByText('Go to workout')).toBeNull();
    expect(screen.getByText('Another workout is open. Go to it, or finish it first.')).toBeTruthy();
  });

  test('state that belongs to another session never shows here, and a custom test id is honoured', async () => {
    const mounted = await render(view({ status: 'error', id: 'other', error: failure() }).node);
    expect(screen.queryByTestId('a-resume-feedback-error')).toBeNull();
    await mounted.rerender(view({ status: 'blocked', id: 'other', openId: 'x' }).node);
    expect(screen.queryByTestId('a-resume-feedback-blocked')).toBeNull();
    await mounted.rerender(view({ status: 'blocked', id: 'session-1', openId: 'x' }, { testID: 'history-resume' }).node);
    expect(screen.getByTestId('history-resume-blocked')).toBeTruthy();
  });
});
