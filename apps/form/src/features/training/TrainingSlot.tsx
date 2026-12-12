// One account/session owner retains starts, workout queues and feedback across tabs and shell routes.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Exercise, History, ScheduleDay, Stats, WorkoutSession, SourcePlan, SourceWorkoutSession,
  StoredPlan, StoredWorkoutSession, StoredHistory, StoredStats } from '../../api/domain';
import type { SourceTrainingResources } from '../../api/sourceTrainingResources';
import { decodePlan } from '../../api/trainingCodec';
import { TabBar } from '../../variants/a/frame';
import type { ScreenId } from '../../types';
import type { HomeSlotContext } from '../contract';
import type { CivilDate } from '../schedule/dates';
import { resolveToday, restoreReceipt } from '../schedule/today';
import { MovementDetailSheet } from '../movements/MovementDetail';
import { RescheduleSheet } from '../schedule/RescheduleSheet';
import type { AcknowledgedChange } from '../schedule/controller';
import { showScheduleOutcome, showScheduleReceipt, showScheduleUnknown } from '../schedule/toasts';
import { useReceiptAfterDismiss, useSchedule } from '../schedule/useSchedule';
import { useCommandKey } from '../shared/commands';
import { haptic } from '../shared/motion';
import { focusAccessibility, useDockReporter, useHomeCovered } from '../shared/shellChrome';
import { ShellStack, TabTransition, useContinuity, useToast, Notice, PlainAction } from '../shared/ui';
import { t } from '../shared/tokens';
import {
  activeFrom, commandStateFrom, ready, refreshFailed, refreshing, toServerError, type PendingCommand, type Remote, type ServerError,
} from './model';
import { trainingErrorCopy } from './copy';
import { CoachHub } from './CoachHub';
import { coachSummaries } from './hubSummaries';
import { FinishRecap } from './FinishRecap';
import { useLiveDesign } from '../../coreLab/live/context';
import { IDLE, type ResumeState } from './ResumeFeedback';
import { MovementProgressScreen } from './MovementProgress';
import { rangeCoverage, wantsMorePages, type RangeId } from './progressModel';
import { HistoryScreen, SessionDetailScreen, StatsScreen, TodayScreen, WorkoutStartScreen } from './screens';
import { WeekScreen } from './WeekScreen';
import { useSourceWorkout } from './useWorkout';
import { ActiveWorkout } from './ActiveWorkout';
import { foregroundRestTiming } from './foregroundRest';
import { guardTrainingFeedback, useTrainingFeedback, type TrainingFeedbackControls } from './useTrainingFeedback';

type Tab = 'today' | 'plan' | 'workout' | 'coach' | 'progress';
/** The tabs the source renderer has always known: Plan is schedule-only and never reaches it. */
type SourceTab = Exclude<Tab, 'plan'>;
/** A session's `back` is the label of the page it was opened from; a movement page's is the page that opened it. */
type ProgressRoute = { name: 'stats' } | { name: 'history' } | { name: 'session'; id: string; back: string }
  | { name: 'recap'; id: string } | { name: 'movement'; exerciseId: string; back: string };
/**
 * The exported source route union stays as it was: `recap` is shown to the source renderer as its session detail, and a
 * movement page (a legacy-only route) as the Progress root.
 */
type SourceProgressRoute = { name: 'stats' } | { name: 'history' } | { name: 'session'; id: string; back: 'History' | 'Progress' };
export type TrainingStartCommand = PendingCommand<{ planId: string; expectedPlanRevision: number }> & { plan: StoredPlan };
export type SourceTrainingSlotContext = {
  kind: 'navigation'; tab: SourceTab; route: SourceProgressRoute;
  plans: readonly StoredPlan[]; selectedPlan: SourcePlan | null; start: TrainingStartCommand | null;
  availability: 'loading' | 'ready' | 'unavailable';
  history: Remote<StoredHistory>; stats: Remote<StoredStats>; detail: Remote<StoredWorkoutSession>;
  more: { state: 'idle' | 'loading'; error: ServerError | null };
  feedback: TrainingFeedbackControls;
  selectPlan(plan: SourcePlan): boolean; startSelected(): void; retryStart(): void;
  resume(session: StoredWorkoutSession): void; openHistory(): void; openSession(id: string): void;
  back(): void; refresh(): void; loadMore(): void; openPlans(): void;
} | {
  kind: 'workout'; workout: ReturnType<typeof useSourceWorkout>; feedback: TrainingFeedbackControls; onLeave(): void;
};
export type SourceTrainingRenderer = (ctx: SourceTrainingSlotContext) => ReactNode;

function isSourcePlan(plan: StoredPlan): plan is SourcePlan { return 'schema' in plan; }
function isSourceSession(session: StoredWorkoutSession): session is SourceWorkoutSession { return isSourcePlan(session.planSnapshot); }
function sourceUnavailable(): ServerError {
  return { status: 0, code: 'source_training_unavailable', message: 'Source training display is unavailable.', effectUnknown: false };
}
// A mixed page is never filtered into an apparently complete legacy page or numeric total.
function legacyHistory(value: Remote<StoredHistory>): Remote<History> {
  if (value.status !== 'ready') return value;
  const items: WorkoutSession[] = [];
  for (const session of value.value.items) {
    if (isSourceSession(session)) return { status: 'error', error: sourceUnavailable() };
    items.push(session);
  }
  return { ...value, value: { ...value.value, items } };
}
function legacyStats(value: Remote<StoredStats>): Remote<Stats> {
  if (value.status !== 'ready') return value;
  if ('coverage' in value.value) return { status: 'error', error: sourceUnavailable() };
  return { ...value, value: value.value };
}
function legacyDetail(value: Remote<StoredWorkoutSession>): Remote<WorkoutSession> {
  if (value.status !== 'ready') return value;
  if (isSourceSession(value.value)) return { status: 'error', error: sourceUnavailable() };
  return { ...value, value: value.value };
}
function freezePlan(plan: StoredPlan): StoredPlan {
  const captured = decodePlan(plan);
  const freeze = (value: object) => {
    for (const child of Object.values(value)) if (child && typeof child === 'object') freeze(child);
    Object.freeze(value);
  };
  freeze(captured);
  return captured;
}

type TrainingProps = HomeSlotContext & { adaptiveCoach?: boolean; adaptiveChanges?: boolean };

export function TrainingSlot(ctx: TrainingProps) {
  return <TrainingHome key={`${ctx.account.accountId}:${ctx.sessionGeneration}`} {...ctx} />;
}

function TrainingHome(ctx: TrainingProps) {
  const design = useLiveDesign();
  const { resources, appMode, account } = ctx;
  const loadUnit = account.preferences.loadUnit;
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const continuity = useContinuity();
  const homeCovered = useHomeCovered();
  const reportDock = useDockReporter();
  const scheduleSnapshot = useSchedule(ctx.schedule);
  const alive = useRef(true);
  const latest = useRef(ctx); latest.current = ctx;
  const owner = useRef({ resources, accountId: account.accountId, generation: ctx.sessionGeneration,
    isCurrentSession: ctx.isCurrentSession, expired: false });
  if (owner.current.resources !== resources || owner.current.accountId !== account.accountId
    || owner.current.generation !== ctx.sessionGeneration) owner.current.expired = true;
  const isCurrent = useCallback(() => alive.current && !owner.current.expired && owner.current.isCurrentSession(), []);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const presentation = useRef({ renderer: ctx.renderSourceTraining, epoch: 0 });
  if (presentation.current.renderer !== ctx.renderSourceTraining) {
    presentation.current = { renderer: ctx.renderSourceTraining, epoch: presentation.current.epoch + 1 };
  }
  const presentationEpoch = presentation.current.epoch;
  const canPresent = () => isCurrent() && !!ctx.renderSourceTraining && presentation.current.epoch === presentationEpoch;

  const exercises = useMemo(() => Object.fromEntries(ctx.exercises.map((e) => [e.id, e])) as Record<string, Exercise>, [ctx.exercises]);
  // A workout Ready already started (D5): peek only, never consume during render. Home presents it on its first frame
  // exactly as `displaySession` would, so no Today frame shows before the workout. Nothing here starts anything.
  const [seeded] = useState<StoredWorkoutSession | null>(() => {
    const session = ctx.firstWorkout?.session;
    return session && session.status === 'active' && ctx.isCurrentSession() ? session : null;
  });
  const [tab, setTab] = useState<Tab>(seeded ? 'workout' : 'today');
  const [checkInOpen, setCheckInOpen] = useState(false);
  useEffect(() => {
    if (checkInOpen && ctx.adaptiveCoach !== true) setCheckInOpen(false);
  }, [checkInOpen, ctx.adaptiveCoach]);
  const [progress, setProgress] = useState<ProgressRoute[]>([{ name: 'stats' }]);
  const [openSession, setOpenSession] = useState<StoredWorkoutSession | null>(seeded);
  const [resumeState, setResume] = useState<ResumeState>(IDLE);
  // null is today; any other date is a day previewed from the Today strip.
  const [selectedDate, setSelectedDate] = useState<CivilDate | null>(null);
  const [rescheduleSource, setRescheduleSource] = useState<ScheduleDay | null>(null);
  const [dockHeights, setDockHeights] = useState<{ workout: number | null; recap: number | null }>({ workout: null, recap: null });
  // Callbacks that outlive a render (toast actions, sheet receipts) read the current tab and route through refs.
  const tabRef = useRef(tab); tabRef.current = tab;
  const progressRef = useRef(progress); progressRef.current = progress;
  const opener = useRef<RefObject<View | null> | null>(null);
  const activeOwner = useRef<StoredWorkoutSession | null>(seeded);
  const resumeFlight = useRef(false);
  const [history, setHistory] = useState<Remote<StoredHistory>>({ status: 'loading' });
  const [more, setMore] = useState<{ state: 'idle' | 'loading'; error: ServerError | null }>({ state: 'idle', error: null });
  const moreFlight = useRef(false), historyVersion = useRef(0);
  // The Progress range, and the distinct older pages requested since it was chosen or the history last refreshed.
  const [range, setRangeState] = useState<RangeId>('all');
  const [rangeCursors, setRangeCursors] = useState<ReadonlySet<string>>(() => new Set());
  const [movementSheet, setMovementSheet] = useState<{ exercise: Exercise | null; visible: boolean }>({ exercise: null, visible: false });
  const [stats, setStats] = useState<Remote<StoredStats>>({ status: 'loading' });
  const [detail, setDetail] = useState<Remote<StoredWorkoutSession>>({ status: 'loading' });
  const detailVersion = useRef(0);
  const [selectedPlan, setSelectedPlan] = useState<string | null>(null);
  const [selectedSource, setSelectedSource] = useState<SourcePlan | null>(null);
  const selectedSourceRef = useRef<SourcePlan | null>(null);
  const [start, setStart] = useState<TrainingStartCommand | null>(null);
  // Both the full detached snapshot and original key survive an unknown result.
  const startCommand = useRef<TrainingStartCommand | null>(null);
  const startFlight = useRef(false);
  const startKey = useCommandKey();
  const acquisition = useRef<Promise<SourceTrainingResources> | null>(null);
  const port = useRef<SourceTrainingResources | null>(null);
  const [availability, setAvailability] = useState<'loading' | 'ready' | 'unavailable'>('loading');
  const workoutShown = tab === 'workout' && !!openSession;
  // The workout speaks (haptics, announcements) only while it is the visible screen and no shell route covers Home.
  const presented = workoutShown && !homeCovered;
  const getSource = useCallback(async () => {
    if (!isCurrent()) return null;
    acquisition.current ??= owner.current.resources.sourceTraining();
    const result = await acquisition.current;
    if (!isCurrent()) return null;
    port.current = result;
    setAvailability('ready');
    return result;
  }, [isCurrent]);

  /** Only the original current session can ask the shell to handle authentication failure. */
  const unauthenticated = useCallback(() => { if (isCurrent()) void latest.current.reload(); }, [isCurrent]);
  const feedback = useTrainingFeedback({ api: owner.current.resources.api, accountId: owner.current.accountId,
    sessionGeneration: owner.current.generation,
    isCurrentSession: (accountId, generation) => accountId === owner.current.accountId && generation === owner.current.generation && isCurrent(),
    onUnauthenticated: unauthenticated });
  const failed = useCallback((error: unknown) => {
    const e = toServerError(error);
    if (e.status === 401) unauthenticated();
    return e;
  }, [unauthenticated]);
  const loadHistory = useCallback(async () => {
    if (!isCurrent()) return;
    const version = ++historyVersion.current;
    setRangeCursors((cursors) => (cursors.size ? new Set() : cursors));
    setHistory((h) => refreshing(h)); setMore({ state: 'idle', error: null });
    try {
      const source = await getSource(); if (!source || !isCurrent()) return;
      const page = await source.history();
      if (isCurrent() && version === historyVersion.current) setHistory(ready(page));
    } catch (error) {
      if (!isCurrent()) return;
      const e = failed(error);
      if (!port.current) setAvailability('unavailable');
      if (version === historyVersion.current) setHistory((h) => refreshFailed(h, e));
    }
  }, [getSource, isCurrent, failed]);
  const loadMore = useCallback(async () => {
    if (!isCurrent() || history.status !== 'ready' || history.value.nextBefore === null || moreFlight.current) return;
    const before = history.value.nextBefore, version = historyVersion.current;
    moreFlight.current = true; setMore({ state: 'loading', error: null });
    try {
      const source = await getSource(); if (!source || !isCurrent()) return;
      const page = await source.history(before);
      if (!isCurrent() || version !== historyVersion.current) return;
      setHistory((h) => (h.status === 'ready' && h.value.nextBefore === before
        ? ready({ items: [...h.value.items, ...page.items.filter((x) => !h.value.items.some((y) => y.id === x.id))], nextBefore: page.nextBefore }) : h));
      setMore({ state: 'idle', error: null });
    } catch (error) {
      if (isCurrent() && version === historyVersion.current) setMore({ state: 'idle', error: failed(error) });
    } finally { moreFlight.current = false; }
  }, [getSource, isCurrent, history, failed]);
  const loadStats = useCallback(async () => {
    if (!isCurrent()) return;
    setStats((x) => refreshing(x));
    try {
      const source = await getSource(); if (!source || !isCurrent()) return;
      const value = await source.stats();
      if (isCurrent()) setStats(ready(value));
    } catch (error) {
      if (!isCurrent()) return;
      if (!port.current) setAvailability('unavailable');
      setStats((x) => refreshFailed(x, failed(error)));
    }
  }, [getSource, isCurrent, failed]);
  const refreshAll = useCallback(() => { void loadHistory(); void loadStats(); }, [loadHistory, loadStats]);
  useEffect(() => { refreshAll(); }, [refreshAll]);
  // The handoff is acknowledged once the seeded workout is on screen. The mount's own refresh already reads history.
  useEffect(() => { if (seeded) ctx.firstWorkout?.acknowledge(); }, []);

  // Advanced charts use only loaded pages; the opaque cursor remains owned by the server.
  useEffect(() => {
    if (appMode !== 'advanced' || tab !== 'progress' || history.status !== 'ready' || more.state === 'loading' || more.error) return;
    const last = history.value.items.at(-1);
    if (history.value.nextBefore !== null && last && Date.parse(last.startedAt) >= Date.now() - 35 * 24 * 60 * 60 * 1000) void loadMore();
  }, [appMode, tab, history, more, loadMore]);

  const setRange = (next: RangeId) => {
    if (!isCurrent()) return;
    setRangeState(next); setRangeCursors((cursors) => (cursors.size ? new Set() : cursors));
  };

  const displaySession = (session: StoredWorkoutSession) => {
    if (!isCurrent()) return;
    if (session.status === 'active') {
      if (activeOwner.current && activeOwner.current.id !== session.id) return;
      activeOwner.current = session; setOpenSession(session); setTab('workout');
    } else {
      setDetail(ready(session)); setProgress([{ name: 'stats' }, { name: 'session', id: session.id, back: 'Progress' }]); setTab('progress');
    }
  };
  // Resume: an inline state under the Resume control, never a toast (a failure that blocks the next step stays on the object).
  const resume = async (session: StoredWorkoutSession | WorkoutSession) => {
    if (!isCurrent()) return;
    const open = activeOwner.current;
    if (open) {
      if (open.id === session.id) { setResume(IDLE); setTab('workout'); return; }
      setResume({ status: 'blocked', id: session.id, openId: open.id }); return;
    }
    if (startCommand.current || resumeFlight.current) return;
    resumeFlight.current = true; setResume({ status: 'pending', id: session.id });
    // The Today card flies into the workout only on a cold resume, never when switching to an already open one.
    void continuity.capture(`today-workout:${session.planId}`);
    try {
      const source = await getSource(); if (!source || !isCurrent()) return;
      const fresh = await source.workout(session.id);
      if (!isCurrent()) return;
      setResume(IDLE); displaySession(fresh);
    } catch (error) {
      if (!isCurrent()) return;
      const e = failed(error);
      setResume(e.status === 401 ? IDLE : { status: 'error', id: session.id, error: e });
    } finally {
      resumeFlight.current = false;
      if (isCurrent()) setResume(r => (r.status === 'pending' && r.id === session.id ? IDLE : r));
    }
  };
  const sendStart = async (sent: TrainingStartCommand, retry: boolean) => {
    if (!isCurrent() || startFlight.current) return;
    startFlight.current = true; startCommand.current = sent;
    setStart({ ...sent, state: { status: 'pending' } });
    try {
      const source = await getSource(); if (!source || !isCurrent()) return;
      const session = await source.startWorkout(sent.plan, sent.key);
      if (!isCurrent()) return;
      startCommand.current = null; startKey.settle(); setStart(null); displaySession(session); void loadHistory();
    } catch (error) {
      if (!isCurrent()) return;
      const e = failed(error);
      // A rejection on retry cannot disprove the earlier unknown effect.
      const next: TrainingStartCommand = Object.freeze({ ...sent, state: retry && e.status !== 401
        ? { status: 'unknown' as const, error: { ...e, effectUnknown: true } } : commandStateFrom(e) });
      if (next.state.status === 'unknown' && e.status !== 401) startCommand.current = next;
      else { startCommand.current = null; startKey.settle(); }
      setStart(next);
      if (!retry && (e.code === 'plan_archived' || e.code === 'stale_revision')) void latest.current.reload();
    } finally { startFlight.current = false; }
  };
  const startPlan = (plan: StoredPlan, from?: 'today') => {
    if (!isCurrent() || startFlight.current || startCommand.current || activeOwner.current || resumeFlight.current) return;
    let captured: StoredPlan;
    try { captured = freezePlan(plan); } catch { return; }
    if (captured.archived) return;
    const payload = Object.freeze({ planId: captured.id, expectedPlanRevision: captured.revision });
    if (from === 'today') void continuity.capture(`today-workout:${captured.id}`);
    void sendStart({ plan: captured, payload, key: startKey.keyFor(payload), state: { status: 'pending' } }, false);
  };
  const retryStart = () => {
    const sent = startCommand.current;
    if (isCurrent() && !startFlight.current && sent?.state.status === 'unknown') void sendStart(sent, true);
  };
  const selectSource = (plan: SourcePlan): boolean => {
    if (!canPresent() || startCommand.current || startFlight.current || activeOwner.current || resumeFlight.current) return false;
    let captured: StoredPlan;
    try { captured = freezePlan(plan); } catch { return false; }
    if (!isSourcePlan(captured) || captured.archived) return false;
    const saved = latest.current.storedPlans.find(value => value.id === captured.id);
    try { if (!saved || JSON.stringify(decodePlan(saved)) !== JSON.stringify(captured)) return false; }
    catch { return false; }
    selectedSourceRef.current = captured; setSelectedSource(captured); setTab('workout'); return true;
  };
  useEffect(() => {
    if (!isCurrent() || !ctx.renderSourceTraining || !ctx.registerSourceTraining) return;
    return ctx.registerSourceTraining(selectSource);
  }, [ctx.registerSourceTraining, ctx.renderSourceTraining, presentationEpoch, isCurrent]);

  const popProgressToRoot = () => { detailVersion.current++; setProgress([{ name: 'stats' }]); };
  const selectTab = (id: ScreenId) => {
    if (!isCurrent()) return;
    const host = latest.current;
    // Without a schedule controller there is no Plan tab: the plans list opens instead and the tab does not change.
    if (id === 'plan' && !host.schedule) { host.openPlans('Plan'); return; }
    const from = tabRef.current;
    // Leaving a finished workout's recap turns it into the plain session so the recap never replays.
    if (from === 'progress' && id !== 'progress') {
      setProgress(r => {
        const top = r[r.length - 1];
        return top.name === 'recap' ? [...r.slice(0, -1), { name: 'session', id: top.id, back: 'Progress' }] : r;
      });
    }
    setResume(IDLE);
    if (id === 'coach') setCheckInOpen(false);
    if (id === from) { if (id === 'progress' && progressRef.current.length > 1) popProgressToRoot(); return; }
    haptic('selection');
    setTab(id);
    if (id === 'progress' || id === 'today') refreshAll();
    if (id === 'today' || id === 'plan') void host.schedule?.refresh();
  };
  const openWeek = () => selectTab('plan');
  const openDetail = (id: string, back: string) => {
    if (!isCurrent()) return;
    const version = ++detailVersion.current;
    setTab('progress'); setProgress((r) => [...r, { name: 'session', id, back }]); setDetail({ status: 'loading' });
    void (async () => {
      try {
        const source = await getSource(); if (!source || !isCurrent()) return;
        const value = await source.workout(id);
        if (isCurrent() && version === detailVersion.current) setDetail(ready(value));
      } catch (error) {
        if (isCurrent() && version === detailVersion.current) setDetail({ status: 'error', error: failed(error) });
      }
    })();
  };
  const openMovement = (exerciseId: string, back: string) => {
    if (!isCurrent()) return;
    setTab('progress'); setProgress((r) => [...r, { name: 'movement', exerciseId, back }]);
  };
  const popProgress = () => { if (isCurrent()) { detailVersion.current++; setProgress((r) => r.length > 1 ? r.slice(0, -1) : r); } };

  // Schedule actions that have no sheet of their own: their outcome goes straight to a toast.
  const receipts = useReceiptAfterDismiss<AcknowledgedChange>(receipt => {
    const schedule = latest.current.schedule;
    if (isCurrent() && schedule) showScheduleReceipt(toast, schedule, receipt, openWeek);
  });
  const moveToToday = async (next: ScheduleDay) => {
    const schedule = latest.current.schedule, view = scheduleSnapshot.view;
    if (!isCurrent() || !schedule || view.status !== 'ready') return;
    const result = await schedule.submit({ scope: 'once', change: { kind: 'move', fromDate: next.date, toDate: view.value.today } }, next);
    if (isCurrent()) showScheduleOutcome(toast, schedule, result, openWeek);
  };
  const restoreSkip = async (day: ScheduleDay) => {
    const schedule = latest.current.schedule, view = scheduleSnapshot.view;
    if (!isCurrent() || !schedule || view.status !== 'ready') return;
    const receipt = restoreReceipt(view.value, day);
    if (!receipt) return;
    const result = await schedule.undo(receipt);
    if (isCurrent()) showScheduleOutcome(toast, schedule, result, openWeek);
  };
  const openReschedule = (day: ScheduleDay, from?: RefObject<View | null>) => {
    if (!isCurrent() || !latest.current.schedule) return;
    opener.current = from ?? null;
    setRescheduleSource(day);
  };

  const legacyPages = legacyHistory(history), numericStats = legacyStats(stats), legacySession = legacyDetail(detail);
  const activeSession = legacyPages.status === 'ready' ? activeFrom(legacyPages.value) : null;
  const activeRemote: Remote<WorkoutSession | null> = legacyPages.status === 'ready' ? ready(activeSession)
    : legacyPages.status === 'error' ? { status: 'error', error: legacyPages.error } : { status: 'loading' };
  const entries = [
    ...(ctx.openActivity ? [{ label: 'Activity', onPress: ctx.openActivity, testID: 'a-entry-activity' }] : []),
    ...(ctx.openCommunity ? [{ label: 'Community', onPress: ctx.openCommunity, testID: 'a-entry-community' }] : []),
    ...(ctx.openBody ? [{ label: 'Body assessment', onPress: ctx.openBody, testID: 'a-entry-body' }] : []),
  ];
  // A ranged Progress view needs history back to the start of its range: ask for older pages (one in flight, a bounded
  // number of distinct cursors) until the loaded workouts reach it. A failed page stops the loop; retrying is the person's.
  useEffect(() => {
    if (tab !== 'progress' || range === 'all' || legacyPages.status !== 'ready' || legacyPages.refreshing || more.state === 'loading' || more.error) return;
    const cursor = legacyPages.value.nextBefore;
    if (cursor === null || rangeCursors.has(cursor)) return;
    if (!wantsMorePages(rangeCoverage(legacyPages.value, range, new Date()), range, rangeCursors.size, more)) return;
    setRangeCursors((cursors) => new Set(cursors).add(cursor));
    void loadMore();
  }, [tab, range, legacyPages, more, rangeCursors, loadMore]);
  const route = progress[progress.length - 1];
  const progressKey = route.name === 'recap' ? `recap:${route.id}` : route.name === 'session' ? `session:${route.id}`
    : route.name === 'movement' ? `movement:${route.exerciseId}` : route.name;
  const needsSource = ctx.storedPlans.some(isSourcePlan) || !!selectedSource
    || (history.status === 'ready' && history.value.items.some(isSourceSession))
    || (stats.status === 'ready' && 'coverage' in stats.value)
    || (detail.status === 'ready' && isSourceSession(detail.value));
  const goToWorkout = () => { if (isCurrent()) { setResume(IDLE); setTab('workout'); } };
  const todayCard = resolveToday({ view: scheduleSnapshot.view, legacyPlans: ctx.plans, activePlan: ctx.activePlan, active: activeSession });
  const recapShown = tab === 'progress' && !needsSource && route.name === 'recap' && legacySession.status === 'ready';
  // A mixed or paged history can contain an active workout absent from the legacy view or a first-page refresh.
  const hasActiveWorkout = () => openSession !== null || activeOwner.current !== null
    || (history.status === 'ready' && history.value.items.some(x => x.status === 'active'));
  // Keep the session owner after first entry, even when the Coach workflow is temporarily hidden.
  const coachVisible = tab === 'coach' && ctx.adaptiveCoach === true && checkInOpen;
  const coachOpened = useRef(false);
  if (coachVisible) coachOpened.current = true;
  let coach, screen;
  if (coachOpened.current) {
    const { AdaptiveCoach } = require('../adaptive/AdaptiveCoach') as typeof import('../adaptive/AdaptiveCoach');
    const workoutState = hasActiveWorkout() ? 'active'
      : start?.state.status === 'unknown' || history.status === 'error' || availability === 'unavailable'
        || (history.status === 'ready' && history.refreshError) ? 'unavailable'
      : history.status === 'loading' || history.refreshing || availability === 'loading' || start?.state.status === 'pending' || resumeFlight.current
        ? 'checking' : 'idle';
    coach = <AdaptiveCoach visible={coachVisible} changesEnabled={ctx.adaptiveChanges === true}
      onPlanChanged={() => { if (isCurrent()) void latest.current.reload(); }}
      account={account} appMode={appMode} workoutState={workoutState}
      plan={selectedSource ?? (selectedPlan === null ? ctx.activePlan : ctx.plans.find(p => p.id === selectedPlan) ?? null)}
      exercises={ctx.exercises} api={resources.api} sessionGeneration={ctx.sessionGeneration}
      isCurrentSession={isCurrent} onUnauthenticated={unauthenticated} />;
  }
  if (coachVisible) screen = null;
  else if (tab === 'coach') {
    const summaries = coachSummaries(account.preferences, scheduleSnapshot.view);
    screen = <CoachHub today={todayCard} exercises={exercises} planForCues={todayCard.kind === 'scheduled' ? todayCard.plan : ctx.activePlan}
      activePlan={ctx.activePlan} planCount={ctx.plans.length} {...summaries}
      onOpenCheckIn={ctx.adaptiveCoach === true ? () => {
        if (!isCurrent() || tabRef.current !== 'coach' || latest.current.adaptiveCoach !== true) return;
        setCheckInOpen(true);
        if (!hasActiveWorkout() && (history.status === 'error' || (history.status === 'ready' && !history.refreshing))) void loadHistory();
      } : undefined}
      onOpenToday={() => { if (isCurrent()) setTab('today'); }}
      onReschedule={ctx.schedule ? openReschedule : undefined}
      onResume={() => { if (todayCard.kind === 'active') void resume(todayCard.session); }}
      onOpenCues={id => ctx.openCues(id, 'Coach')}
      onOpenCuesIndex={ctx.openCuesIndex ? () => ctx.openCuesIndex?.('Coach') : undefined}
      onOpenWeekly={ctx.openEdit ? () => ctx.openEdit?.('schedule') : undefined}
      onOpenPlans={() => ctx.openPlans('Coach')} onEditPlan={id => ctx.openPlan(id, 'Coach')}
      onOpenEquipment={ctx.openEdit ? () => ctx.openEdit?.('equipment') : undefined}
      onOpenCoachStyle={ctx.openEdit ? () => ctx.openEdit?.('coach') : undefined}
      onCreatePlan={() => ctx.openPlans('Coach')} />;
  } else if (tab === 'plan') {
    screen = <WeekScreen schedule={scheduleSnapshot.view} weeklySummary={coachSummaries(account.preferences, scheduleSnapshot.view).weekSummary}
      planCount={ctx.plans.length} onReschedule={openReschedule} onOpenWeekly={ctx.openEdit ? () => ctx.openEdit?.('schedule') : undefined}
      onOpenPlans={() => ctx.openPlans('Plan')} onRetry={() => void ctx.schedule?.refresh()} />;
  } else if (tab === 'workout' && openSession) screen = null;
  else if (needsSource) {
    // The source renderer keeps its published route union: a recap reads as its session detail.
    const sourceRoute: SourceProgressRoute = route.name === 'recap' ? { name: 'session', id: route.id, back: 'Progress' }
      : route.name === 'movement' ? { name: 'stats' }
        : route.name === 'session' ? { name: 'session', id: route.id, back: route.back === 'History' ? 'History' : 'Progress' } : route;
    screen = ctx.renderSourceTraining ? ctx.renderSourceTraining({ kind: 'navigation', tab, route: sourceRoute,
      plans: ctx.storedPlans, selectedPlan: selectedSource, start, availability, history, stats, detail, more,
      feedback: guardTrainingFeedback(feedback, canPresent),
      selectPlan: selectSource,
      startSelected: () => { if (canPresent() && selectedSourceRef.current) startPlan(selectedSourceRef.current); },
      retryStart: () => { if (canPresent()) retryStart(); },
      resume: session => { if (canPresent()) void resume(session); },
      openHistory: () => { if (canPresent()) { setTab('progress'); setProgress(r => [...r, { name: 'history' }]); } },
      openSession: id => { if (canPresent()) openDetail(id, 'History'); },
      back: () => { if (canPresent()) popProgress(); }, refresh: () => { if (canPresent()) refreshAll(); },
      loadMore: () => { if (canPresent()) void loadMore(); }, openPlans: () => { if (canPresent()) ctx.openPlans('Workout'); },
    }) : <Notice kind="info" text="Source training display is unavailable." />;
  } else if (tab === 'today') {
    screen = <TodayScreen name={account.profile.name} appMode={appMode} exercises={exercises} loadUnit={loadUnit} schedule={scheduleSnapshot.view} legacyPlans={ctx.plans}
      activePlan={ctx.activePlan} active={activeSession} history={legacyPages} stats={numericStats} start={start} resume={resumeState}
      entries={entries} selectedDate={selectedDate} canReschedule={Boolean(ctx.schedule)} onSelectDate={setSelectedDate}
      onSettings={() => ctx.openSettings('Today')}
      onStart={plan => startPlan(plan, 'today')} onRetryStart={retryStart}
      onResume={x => void resume(x)} onGoToWorkout={goToWorkout}
      onReschedule={openReschedule} onDoToday={next => void moveToToday(next)} onRestore={day => void restoreSkip(day)}
      onOpenWeek={openWeek} onOpenWeekly={ctx.openEdit ? () => ctx.openEdit?.('schedule') : undefined}
      onChoosePlan={() => selectTab('workout')} onCreatePlan={() => ctx.openPlans('Today')}
      firstPlan={ctx.firstPlanRecovery ? { onBuild: () => { if (isCurrent()) latest.current.firstPlanRecovery?.start(); } } : undefined}
      onRetrySchedule={() => void ctx.schedule?.refresh()} onRetryHistory={() => void loadHistory()} />;
  } else if (tab === 'workout') {
    screen = <WorkoutStartScreen appMode={appMode} plans={ctx.plans} exercises={exercises} active={activeRemote}
      selectedId={selectedPlan} start={start} resume={resumeState} onSelect={id => { if (isCurrent()) setSelectedPlan(id); }}
      onStart={plan => startPlan(plan)} onRetryStart={retryStart} onResume={(x) => void resume(x)} onGoToWorkout={goToWorkout}
      onOpenPlans={() => ctx.openPlans('Workout')} onRetryLoad={() => void loadHistory()} />;
  } else {
    let progressScreen;
    if (route.name === 'history') {
      progressScreen = <HistoryScreen appMode={appMode} pages={legacyPages} more={more} loadUnit={loadUnit} range={range} rangePages={rangeCursors.size}
        onRange={setRange} onShowAllTime={() => setRange('all')} onBack={popProgress}
        onOpen={(id) => openDetail(id, 'History')} onLoadMore={() => void loadMore()} onRefresh={() => void loadHistory()} onStartWorkout={() => setTab('workout')} />;
    } else if (route.name === 'recap' && legacySession.status === 'ready') {
      const recapProps: React.ComponentProps<typeof FinishRecap> = {
        session: legacySession.value, appMode, exercises, loadUnit,
        onViewWorkout: () => setProgress([{ name: 'stats' }, { name: 'session', id: route.id, back: 'Progress' }]),
        onThisWeek: () => {
          setProgress([{ name: 'stats' }]);
          if (ctx.schedule) selectTab('plan'); else { setResume(IDLE); setTab('today'); refreshAll(); }
        },
        onBack: popProgress,
        onDockHeight: height => setDockHeights(d => (d.recap === height ? d : { ...d, recap: height })),
      };
      const LiveRecap = design ? (require('../../coreLab/live/recap') as typeof import('../../coreLab/live/recap')).LiveRecap : null;
      progressScreen = design && LiveRecap
        ? <LiveRecap {...recapProps} design={design} />
        : <FinishRecap {...recapProps} />;
    } else if (route.name === 'session' || route.name === 'recap') {
      const id = route.id, back = route.name === 'session' ? route.back : 'Progress';
      progressScreen = <SessionDetailScreen appMode={appMode} session={legacySession} exercises={exercises} loadUnit={loadUnit} backLabel={back}
        resume={resumeState} onBack={popProgress} onResume={(x) => void resume(x)} onGoToWorkout={goToWorkout}
        onRetry={() => { popProgress(); openDetail(id, back); }}
        onOpenMovement={legacySession.status === 'ready' ? (exerciseId) => openMovement(exerciseId, legacySession.value.planSnapshot.name) : undefined} />;
    } else if (route.name === 'movement') {
      const exercise = exercises[route.exerciseId] ?? null, name = exercise?.name ?? 'Movement';
      progressScreen = <MovementProgressScreen appMode={appMode} exerciseId={route.exerciseId} exerciseName={name} backLabel={route.back}
        range={range} rangePages={rangeCursors.size} onRange={setRange} stats={numericStats} history={legacyPages} more={more} loadUnit={loadUnit}
        onBack={popProgress} onOpenSession={(id) => openDetail(id, name)} onLoadMore={() => void loadMore()}
        onRetryStats={() => void loadStats()} onRetryHistory={() => void loadHistory()} onShowAllTime={() => setRange('all')}
        onOpenDetail={exercise ? () => { if (isCurrent()) setMovementSheet({ exercise, visible: true }); } : undefined} />;
    } else {
      progressScreen = <StatsScreen appMode={appMode} stats={numericStats} history={legacyPages} active={activeSession} exercises={exercises} loadUnit={loadUnit}
        range={range} rangePages={rangeCursors.size} more={more} onRange={setRange} onLoadMore={() => void loadMore()}
        onRetryStats={() => void loadStats()} onRetryHistory={() => void loadHistory()}
        onOpenHistory={() => setProgress((r) => [...r, { name: 'history' }])}
        onOpenSession={(id) => openDetail(id, 'Progress')} onOpenMovement={(exerciseId) => openMovement(exerciseId, 'Progress')}
        onStartWorkout={() => setTab('workout')} />;
    }
    screen = <ShellStack routeKey={progressKey} depth={progress.length} resetKey={ctx.sessionGeneration}>{progressScreen}</ShellStack>;
  }
  const leave = () => {
    if (isCurrent()) { activeOwner.current = null; setOpenSession(null); setResume(IDLE); setDockHeights(d => ({ ...d, workout: null })); void loadHistory(); }
  };
  const completedSource = (done: SourceWorkoutSession) => {
    if (!isCurrent()) return;
    activeOwner.current = null; setOpenSession(null); setDetail(ready(done)); setResume(IDLE); setDockHeights(d => ({ ...d, workout: null }));
    setProgress([{ name: 'stats' }, { name: 'session', id: done.id, back: 'Progress' }]); setTab('progress'); refreshAll();
    void latest.current.schedule?.refresh();
  };
  const completedLegacy = (done: WorkoutSession) => {
    if (!isCurrent()) return;
    activeOwner.current = null; setOpenSession(null); setDockHeights(d => ({ ...d, workout: null }));
    const version = ++detailVersion.current;
    // Seeded from the receipt, never `loading`: the recap and the session detail show it at once.
    setDetail({ status: 'ready', value: done as StoredWorkoutSession, refreshing: true, refreshError: null });
    setProgress([{ name: 'stats' }, { name: 'recap', id: done.id }]);
    setTab('progress'); setResume(IDLE); refreshAll();
    void latest.current.schedule?.refresh();
    void (async () => {
      try {
        const source = await getSource(); if (!source || !isCurrent()) return;
        const fresh = await source.workout(done.id);
        if (isCurrent() && version === detailVersion.current && !isSourceSession(fresh)) setDetail(ready(fresh));
      } catch (error) {
        if (isCurrent() && version === detailVersion.current) setDetail(d => refreshFailed(d, failed(error)));
      }
    })();
  };

  // Toasts sit above the tab bar and above the visible screen's dock; null whenever that dock is not on screen.
  const visibleDock = homeCovered ? null : workoutShown ? dockHeights.workout : recapShown ? dockHeights.recap : null;
  useEffect(() => { reportDock(visibleDock); }, [visibleDock, reportDock]);
  useEffect(() => () => reportDock(null), [reportDock]);

  // Queue identity excludes tab, route and renderer: hidden or absent presentation cannot discard command keys.
  return <View style={s.fill}>
    {openSession ? <TabTransition activeKey={workoutShown ? 'shown' : 'hidden'} style={!workoutShown ? s.hidden : undefined}
      testID="training-workout-layer">
      <View style={s.fill} accessibilityElementsHidden={!workoutShown}
        importantForAccessibility={workoutShown ? 'auto' : 'no-hide-descendants'}>
        {isSourceSession(openSession) && port.current
          ? <ActiveSourceWorkout key={`${ctx.sessionGeneration}:${openSession.id}`} ctx={ctx} resources={port.current}
              feedback={feedback}
              initial={openSession} isCurrent={isCurrent} onUnauthenticated={unauthenticated} onChanged={refreshAll} onLeave={leave} onCompleted={completedSource} />
          : !isSourceSession(openSession) ? <ActiveWorkout key={openSession.id} ctx={ctx} initial={openSession} exercises={exercises} loadUnit={loadUnit}
              stats={numericStats.status === 'ready' ? numericStats.value : null} onUnauthenticated={unauthenticated} onChanged={refreshAll}
              onLeave={leave} onCompleted={completedLegacy} presented={presented} continuityId={`today-workout:${openSession.planId}`}
              onDockHeight={height => setDockHeights(d => (d.workout === height ? d : { ...d, workout: height }))} /> : null}
      </View>
    </TabTransition> : null}
    {coach}
    {coachVisible ? <PlainAction label="Back to Coach" lead="chevron-left" chevron={null} placement="centered"
        onPress={() => { if (isCurrent()) setCheckInOpen(false); }} /> : null}
    <TabTransition activeKey={tab} style={workoutShown || coachVisible ? s.hidden : undefined} testID="training-tab-content">
      {workoutShown || coachVisible ? null : screen}
    </TabTransition>
    <TabBar current={tab} bottomInset={insets.bottom} onSelect={selectTab} register={false} />
    {movementSheet.exercise ? (
      <MovementDetailSheet exercise={movementSheet.exercise} visible={movementSheet.visible} appMode={appMode} loadCues={resources.cues}
        onClose={() => setMovementSheet((sheet) => ({ ...sheet, visible: false }))} onUnauthenticated={unauthenticated}
        onChooseCues={() => {
          const exercise = movementSheet.exercise;
          if (isCurrent() && exercise) ctx.openCues(exercise.id, exercise.name);
        }} />
    ) : null}
    {ctx.schedule ? <RescheduleSheet controller={ctx.schedule} source={rescheduleSource}
      onClose={() => setRescheduleSource(null)}
      onAcknowledged={receipt => receipts.hold(receipt)}
      onUnconfirmed={() => { const schedule = latest.current.schedule; if (schedule) showScheduleUnknown(toast, schedule, receipt => showScheduleReceipt(toast, schedule, receipt, openWeek)); }}
      onOpenWeekly={() => ctx.openEdit?.('schedule')}
      onDismissed={() => { receipts.release(); focusAccessibility(opener.current); opener.current = null; }}
      onOpenWeek={openWeek} errorCopy={error => trainingErrorCopy(error, true)} /> : null}
  </View>;
}

function ActiveSourceWorkout({ ctx, resources, initial, feedback, isCurrent, onUnauthenticated, onChanged, onLeave, onCompleted }: {
  ctx: HomeSlotContext; resources: SourceTrainingResources; initial: SourceWorkoutSession; isCurrent: () => boolean;
  feedback: TrainingFeedbackControls;
  onUnauthenticated: () => void; onChanged: () => void; onLeave: () => void; onCompleted: (session: SourceWorkoutSession) => void;
}) {
  const workout = useSourceWorkout({ resources, initial, isCurrent, onUnauthenticated, onCompleted, onChanged, restTiming: foregroundRestTiming });
  const owner = useRef({ resources, sessionId: initial.id, expired: false });
  if (owner.current.resources !== resources || owner.current.sessionId !== initial.id) owner.current.expired = true;
  const presentation = useRef({ renderer: ctx.renderSourceTraining, epoch: 0 });
  if (presentation.current.renderer !== ctx.renderSourceTraining) presentation.current = { renderer: ctx.renderSourceTraining, epoch: presentation.current.epoch + 1 };
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const unresolved = useRef(false);
  unresolved.current = workout.commands.length > 0 || workout.complete?.state.status === 'unknown' || workout.complete?.state.status === 'pending';
  const epoch = presentation.current.epoch;
  const canPresent = () => alive.current && !owner.current.expired && isCurrent()
    && !!ctx.renderSourceTraining && presentation.current.epoch === epoch;
  const guarded: ReturnType<typeof useSourceWorkout> = { ...workout,
    logSet: set => { if (canPresent()) { unresolved.current = true; workout.logSet(set); } },
    editSet: (set, changes) => { if (canPresent()) { unresolved.current = true; workout.editSet(set, changes); } },
    voidSet: set => { if (canPresent()) { unresolved.current = true; workout.voidSet(set); } },
    retryCommand: key => { if (canPresent()) { unresolved.current = true; workout.retryCommand(key); } },
    reconcile: async () => { if (canPresent()) await workout.reconcile(); },
    finish: async () => { if (canPresent()) { unresolved.current = true; await workout.finish(); } },
    resetFinish: () => { if (canPresent()) workout.resetFinish(); },
    dismissNotice: () => { if (canPresent()) workout.dismissNotice(); },
    startRest: id => canPresent() ? workout.startRest(id) : false,
    pauseRest: () => canPresent() ? workout.pauseRest() : false,
    resumeRest: () => canPresent() ? workout.resumeRest() : false,
    dismissRest: () => canPresent() ? workout.dismissRest() : false,
  };
  return ctx.renderSourceTraining ? ctx.renderSourceTraining({ kind: 'workout', workout: guarded,
    feedback: guardTrainingFeedback(feedback, canPresent),
    onLeave: () => {
      if (canPresent() && !unresolved.current) onLeave();
    },
  }) : <Notice kind="info" text="Source training display is unavailable." />;
}

const s = StyleSheet.create({ fill: { flex: 1, backgroundColor: t.color.canvas }, hidden: { display: 'none' } });
