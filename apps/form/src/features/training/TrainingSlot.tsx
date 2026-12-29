// One account/session owner retains starts, workout queues and feedback across tabs and shell routes.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import { AccessibilityInfo, AppState, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ScreenRecovery } from '../../ScreenRecovery';
import { ApiError } from '../../api/client';
import type { Exercise, History, Stats, WorkoutSession, SourcePlan, SourceWorkoutSession,
  StoredPlan, StoredWorkoutSession, StoredHistory, StoredStats } from '../../api/domain';
import type { SourceTrainingResources } from '../../api/sourceTrainingResources';
import { decodePlan } from '../../api/trainingCodec';
import { TabBar, tabId, isCustomTab, type TabId, type CustomTab } from '../../variants/a/frame';
import type { HomeSlotContext } from '../contract';
import { movementPortsFor, type MovementPorts } from '../movement/ports';
import { TrendsScreen } from '../progress/TrendsScreen';
import { useTrends } from '../progress/useTrends';
import { useCommandKey } from '../shared/commands';
import { useWorkoutWeek, workoutForWeek } from '../schedule/useWorkoutWeek';
import { useScreenHidden } from '../shared/screenFocus';
import { HiddenScreens, Notice, PlainAction, WorkoutLayoutGuard, useUiCustomization } from '../shared/ui';
import { t } from '../shared/tokens';
import {
  activeFrom, commandStateFrom, mergeSession, newestOver, plural, ready, refreshFailed, refreshing, toServerError, type PendingCommand, type Remote, type ResumeFailure, type ServerError,
} from './model';
import { CoachUnavailable, HistoryScreen, SessionDetailScreen, StatsScreen, TodayScreen, WorkoutStartScreen } from './screens';
import { mayRotate, nextWorkout } from './progression';
import { pendingSetStore } from './pendingSets';
import { TC } from './copy';
import { useShortSession } from './shortSession';
import { useWorkout, useSourceWorkout, type WorkoutNotice } from './useWorkout';
import { monotonicRestTiming, type RestTiming } from './source-rest';
import { useFinishedSet } from './useFinishedSet';
import { WorkoutScreen } from './WorkoutScreen';
import { KeptSets, RefusedSets } from './keptSets';
import { useLeaving, useWaiting, type Waiting } from './leaving';
import { guardTrainingFeedback, useTrainingFeedback, type TrainingFeedbackControls } from './useTrainingFeedback';

// Foreground reconciliation shares the controller's generation fence and cleanup.
const foregroundRestTiming: RestTiming = {
  ...monotonicRestTiming,
  subscribe: tick => {
    const stop = monotonicRestTiming.subscribe(tick);
    const subscription = AppState.addEventListener('change', state => { if (state === 'active') tick(); });
    return () => { stop(); subscription.remove(); };
  },
};

type Tab = 'today' | 'workout' | 'coach' | 'progress';
type SessionBack = 'History' | 'Progress' | 'Trends';
type ProgressRoute = { name: 'stats' } | { name: 'history' } | { name: 'trends' } | { name: 'session'; id: string; back: SessionBack };
/** `another` is a start the person asked for with a workout already in front of them. */
export type TrainingStartCommand = PendingCommand<{ planId: string; expectedPlanRevision: number; itemIds?: readonly string[] }> & { plan: StoredPlan; another: boolean };
export type SourceTrainingSlotContext = {
  kind: 'navigation'; tab: Tab; route: Exclude<ProgressRoute, { name: 'trends' }>;
  plans: readonly StoredPlan[]; selectedPlan: SourcePlan | null; start: TrainingStartCommand | null;
  availability: 'loading' | 'ready' | 'unavailable';
  active: Remote<StoredWorkoutSession | null>; resumeFailed: ResumeFailure | null;
  history: Remote<StoredHistory>; stats: Remote<StoredStats>; detail: Remote<StoredWorkoutSession>;
  more: { state: 'idle' | 'loading'; error: ServerError | null };
  feedback: TrainingFeedbackControls;
  selectPlan(plan: SourcePlan): boolean; startSelected(): void; retryStart(): void;
  resume(session: StoredWorkoutSession): void; openHistory(): void; openTrends(): void; openSession(id: string): void;
  back(): void; refresh(): void; loadMore(): void; openPlans(): void;
} | {
  kind: 'workout'; workout: ReturnType<typeof useSourceWorkout>; feedback: TrainingFeedbackControls; onLeave(): void;
};
export type SourceTrainingRenderer = (ctx: SourceTrainingSlotContext) => ReactNode;

function isSourcePlan(plan: StoredPlan): plan is SourcePlan { return 'schema' in plan; }
function isSourceSession(session: StoredWorkoutSession): session is SourceWorkoutSession { return isSourcePlan(session.planSnapshot); }
function sourceUnavailable(): ServerError {
  return { status: 0, code: 'source_training_unavailable', message: 'This version of Form can’t show this workout.', effectUnknown: false };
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
  const { resources, appMode, account } = ctx;
  const { config, screens } = useUiCustomization();
  const loadUnit = account.preferences.loadUnit;
  const insets = useSafeAreaInsets();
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
  // Form Check stays bound to this account session: a late answer from another sign-in is refused.
  const movement = useMemo<MovementPorts>(() => movementPortsFor(resources, account.accountId, isCurrent), [resources, account.accountId, isCurrent]);
  const [selected, setTab] = useState<Tab | CustomTab>('today');
  const custom = screens.find(screen => 'screen:' + screen.id === selected
    && config?.navigation.items.some(item => item.destination === selected));
  const rootTab = isCustomTab(selected) ? 'today' : selected;
  useEffect(() => { if (isCustomTab(selected) && !custom) setTab('today'); }, [selected, custom]);
  const [scanDismissed, setScanDismissed] = useState(false);
  const [progress, setProgress] = useState<ProgressRoute[]>([{ name: 'stats' }]);
  const [openSession, setOpenSession] = useState<StoredWorkoutSession | null>(null);
  const activeOwner = useRef<StoredWorkoutSession | null>(null);
  /** Workouts that the person left, or that a restart found, with something still to save. Each keeps its queue, without a page. */
  const [held, setHeld] = useState<readonly StoredWorkoutSession[]>([]);
  const hold = useCallback((session: StoredWorkoutSession) => { setHeld((all) => (all.some((x) => x.id === session.id) ? all : [...all, session])); }, []);
  const letGo = useCallback((id: string) => { setHeld((all) => (all.some((x) => x.id === id) ? all.filter((x) => x.id !== id) : all)); }, []);
  /** What each workout that is not on the screen still has to save. */
  const [unsent, setUnsent] = useState<Readonly<Record<string, Waiting | null>>>({});
  const waits = useCallback((id: string, value: Waiting | null) => { setUnsent((all) => (value || all[id] ? { ...all, [id]: value } : all)); }, []);
  /** The open workout still has something to save, so no other one can take its place. */
  const unresolved = useRef(false);
  const resumeFlight = useRef(false);
  const [history, setHistory] = useState<Remote<StoredHistory>>({ status: 'loading' });
  const [more, setMore] = useState<{ state: 'idle' | 'loading'; error: ServerError | null }>({ state: 'idle', error: null });
  /** The server's own answer; undefined when it cannot say, and then the first page of history is all there is. */
  const [current, setCurrent] = useState<Remote<StoredWorkoutSession | null | undefined>>({ status: 'loading' });
  const currentVersion = useRef(0);
  const [resumeFailed, setResumeFailed] = useState<ResumeFailure | null>(null);
  const [found, setFound] = useState<string | null>(null);
  /** Said once, on the page the person is on when the phone finds out. */
  const [closed, setClosed] = useState<string | null>(null);
  const moreFlight = useRef(false), historyVersion = useRef(0);
  const [stats, setStats] = useState<Remote<StoredStats>>({ status: 'loading' });
  const [detail, setDetail] = useState<Remote<StoredWorkoutSession>>({ status: 'loading' });
  const statsVersion = useRef(0), detailVersion = useRef(0);
  const newest = useRef(new Map<string, StoredWorkoutSession>()), [learned, setLearned] = useState(0);
  /** Every workout the app reads or changes comes here, so no page falls behind the newest version seen, or goes back from it. */
  const learn = useCallback((...sessions: (StoredWorkoutSession | WorkoutSession)[]) => {
    for (const x of sessions as StoredWorkoutSession[]) { const held = newest.current.get(x.id); newest.current.set(x.id, held ? mergeSession(held, x) : x); }
    const latest = (x: StoredWorkoutSession) => newest.current.get(x.id) ?? x;
    setLearned((n) => n + 1);
    setHistory((h) => (h.status === 'ready' ? { ...h, value: { ...h.value, items: h.value.items.map(latest) } } : h));
    setDetail((d) => (d.status === 'ready' ? { ...d, value: latest(d.value) } : d));
    // Once it is finished, the server has to say what is open now.
    setCurrent((c) => (c.status === 'ready' && c.value ? { ...c, value: latest(c.value).status === 'active' ? latest(c.value) : undefined } : c));
  }, []);
  const [selectedPlan, setSelectedPlan] = useState<string | null>(null);
  const [selectedSource, setSelectedSource] = useState<SourcePlan | null>(null);
  const selectedSourceRef = useRef<SourcePlan | null>(null);
  const [start, setStart] = useState<TrainingStartCommand | null>(null);
  // Both the full detached snapshot and original key survive an unknown result.
  const startCommand = useRef<TrainingStartCommand | null>(null);
  const startFlight = useRef(false);
  const startKey = useCommandKey();
  const legacyPages = legacyHistory(history);
  const suggestion = legacyPages.status === 'ready' ? nextWorkout(ctx.plans, legacyPages.value.items) : ctx.activePlan;
  const weekEnabled = !!ctx.openWeek && ctx.plans.length > 0 && !ctx.storedPlans.some(isSourcePlan);
  const week = useWorkoutWeek(resources, weekEnabled && (rootTab === 'today' || rootTab === 'workout') && !openSession);
  const next = workoutForWeek(week.answer, ctx.plans, suggestion);
  const activePlan = next.plan;
  // The separate active-workout read may finish before we know which workout is due.
  const choosing = week.answer === 'loading' || (legacyPages.status === 'loading' && mayRotate(ctx.plans));
  const shortSession = useShortSession(activePlan);
  const [shortExpired, setShortExpired] = useState(false);
  const lastShort = useRef(shortSession.short);
  const acquisition = useRef<Promise<SourceTrainingResources> | null>(null);
  const port = useRef<SourceTrainingResources | null>(null);
  const [availability, setAvailability] = useState<'loading' | 'ready' | 'unavailable'>('loading');
  const getSource = useCallback(async () => {
    if (!isCurrent()) return null;
    acquisition.current ??= owner.current.resources.sourceTraining().catch(error => {
      // Share a pending read, but let Try again acquire a new reader after failure.
      acquisition.current = null;
      throw error;
    });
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
  const loadActive = useCallback(async () => {
    const version = ++currentVersion.current;
    setCurrent((x) => refreshing(x));
    try {
      const source = await getSource(); if (!source || !isCurrent()) return;
      const value = await source.activeWorkout();
      if (isCurrent() && version === currentVersion.current) { setCurrent(ready(value)); if (value) learn(value); }
    } catch (error) {
      if (!isCurrent()) return;
      const e = failed(error);
      if (version === currentVersion.current) setCurrent((x) => refreshFailed(x, e));
    }
  }, [getSource, isCurrent, failed, learn]);
  const loadHistory = useCallback(async () => {
    if (!isCurrent()) return;
    void loadActive();
    const version = ++historyVersion.current;
    setHistory((h) => refreshing(h)); setMore((m) => ({ ...m, error: null }));
    try {
      const source = await getSource(); if (!source || !isCurrent()) return;
      const page = await source.history();
      if (isCurrent() && version === historyVersion.current) {
        // One source workout blocks every page that cannot show it, so those older pages are not kept.
        const keeps = (loaded: StoredHistory) => !!latest.current.renderSourceTraining || !loaded.items.some(isSourceSession);
        setHistory((h) => ready(h.status === 'ready' && keeps(h.value) ? newestOver(page, h.value) : page)); learn(...page.items);
      }
    } catch (error) {
      if (!isCurrent()) return;
      const e = failed(error);
      if (!port.current) setAvailability('unavailable');
      if (version === historyVersion.current) setHistory((h) => refreshFailed(h, e));
    }
  }, [getSource, isCurrent, failed, learn, loadActive]);
  const loadMore = useCallback(async () => {
    if (!isCurrent() || history.status !== 'ready' || history.value.nextBefore === null || moreFlight.current) return;
    const before = history.value.nextBefore;
    moreFlight.current = true; setMore({ state: 'loading', error: null });
    try {
      const source = await getSource(); if (!source || !isCurrent()) return;
      const page = await source.history(before);
      if (!isCurrent()) return;
      // The newest page may have been read again meanwhile. This page still belongs under the list if the list still ends where it did.
      setHistory((h) => (h.status === 'ready' && h.value.nextBefore === before
        ? { ...h, value: { items: [...h.value.items, ...page.items.filter((x) => !h.value.items.some((y) => y.id === x.id))], nextBefore: page.nextBefore } } : h));
      learn(...page.items);
      setMore({ state: 'idle', error: null });
    } catch (error) {
      if (isCurrent()) setMore({ state: 'idle', error: failed(error) });
    } finally { moreFlight.current = false; }
  }, [getSource, isCurrent, history, failed, learn]);
  const loadStats = useCallback(async () => {
    if (!isCurrent()) return;
    const version = ++statsVersion.current;
    setStats((x) => refreshing(x));
    try {
      const source = await getSource(); if (!source || !isCurrent()) return;
      const value = await source.stats();
      if (isCurrent() && version === statsVersion.current) setStats(ready(value));
    } catch (error) {
      if (!isCurrent()) return;
      const e = failed(error);
      if (!port.current) setAvailability('unavailable');
      if (version === statsVersion.current) setStats((x) => refreshFailed(x, e));
    }
  }, [getSource, isCurrent, failed]);
  const refreshAll = useCallback(() => { void loadHistory(); void loadStats(); }, [loadHistory, loadStats]);
  // A set can be confirmed, edited or removed on the server after the person has left the workout for a screen of totals.
  const refreshTrends = useRef(() => {});
  // In-workout advice uses completed history. Saving a set only changes the current session and totals.
  const inWorkout = useRef(false);
  const setsChanged = useCallback((session: StoredWorkoutSession | WorkoutSession) => {
    learn(session); if (inWorkout.current) void loadStats(); else refreshAll(); refreshTrends.current();
  }, [learn, loadStats, refreshAll]);
  // Membership may unlock these reads while Today stays mounted behind Payment.
  const hasPlus = ctx.entitlements?.active.includes('form_plus') ?? false;
  useEffect(() => { refreshAll(); }, [refreshAll, hasPlus]);

  /** Shown from what is already known, so a read that fails or arrives late cannot hide or replace it. */
  const showFinished = (session: StoredWorkoutSession | WorkoutSession) => {
    detailVersion.current++; learn(session); setDetail(ready(newest.current.get(session.id)!));
    setProgress([{ name: 'stats' }, { name: 'session', id: session.id, back: 'Progress' }]); setTab('progress');
  };
  /** The workout that was open keeps its queue, which lets go by itself if nothing is left. */
  const openPage = (session: StoredWorkoutSession) => {
    if (activeOwner.current && activeOwner.current.id !== session.id) hold(activeOwner.current);
    activeOwner.current = session; setOpenSession(session); setClosed(null); setTab('workout');
  };
  const displaySession = (answer: StoredWorkoutSession) => {
    if (!isCurrent()) return;
    // An answer that comes late cannot open a workout that is finished by now.
    const seen = newest.current.get(answer.id), session = seen?.status === 'completed' ? seen : answer;
    if (session.status === 'active') {
      if (activeOwner.current && activeOwner.current.id !== session.id && unresolved.current) return;
      openPage(session);
    } else {
      showFinished(session);
    }
  };
  const resume = async (session: StoredWorkoutSession | WorkoutSession) => {
    if (!isCurrent() || startFlight.current || resumeFlight.current) return;
    if (activeOwner.current?.id === session.id) { setTab('workout'); return; }
    resumeFlight.current = true; setResumeFailed(null);
    try {
      const source = await getSource(); if (!source || !isCurrent()) return;
      // A workout that kept its queue opens as the person left it, also without a connection. The refresh brings what changed since.
      const kept = heldNow.find((x) => x.id === session.id && x.status === 'active');
      const fresh = kept ?? await source.workout(session.id);
      if (!isCurrent()) return;
      if (fresh.status === 'active' && activeOwner.current && unresolved.current) throw new ApiError(409, 'workout_open', TC.otherUnsaved);
      // An unanswered start needs no more retries: arriving late, it gets the workout in progress.
      startCommand.current = null; startKey.settle(); setStart(null); setFound(null);
      displaySession(fresh);
      if (kept || fresh.status !== 'active') refreshAll();
    } catch (error) { if (isCurrent()) setResumeFailed({ id: session.id, error: failed(error) }); }
    finally { resumeFlight.current = false; }
  };
  const sendStart = async (sent: TrainingStartCommand, retry: boolean) => {
    if (!isCurrent() || startFlight.current) return;
    startFlight.current = true; startCommand.current = sent;
    setStart({ ...sent, state: { status: 'pending' } }); setFound(null); setShortExpired(false);
    try {
      const source = await getSource(); if (!source || !isCurrent()) return;
      const { started, session } = sent.another ? { started: true, session: await source.startWorkout(sent.plan, sent.key, sent.payload.itemIds) }
        : await source.startIfNoneActive(sent.plan, sent.key, sent.payload.itemIds);
      if (!isCurrent()) return;
      startCommand.current = null; startFlight.current = false; startKey.settle(); setStart(null);
      if (!started) setFound(session.id);
      else if (sent.payload.itemIds) shortSession.clear();
      if (!started || retry) setCurrent(ready(session));
      // A repeated start is answered with the workout as it was then, so read it as it is now.
      if (started) { if (retry) void resume(session); else displaySession(session); }
      void loadHistory();
    } catch (error) {
      if (!isCurrent()) return;
      const e = failed(error);
      // A rejection on retry cannot disprove the earlier unknown effect.
      // Except that a plan that was changed or archived, or a server without shorter workouts, refuses the original too, however late it arrives.
      const outdated = e.code === 'plan_archived' || e.code === 'stale_revision', refused = outdated || e.code === 'invalid_request';
      const next: TrainingStartCommand = Object.freeze({ ...sent, state: retry && e.status !== 401 && !refused
        ? { status: 'unknown' as const, error: { ...e, effectUnknown: true } } : commandStateFrom(e) });
      if (next.state.status === 'unknown' && e.status !== 401) startCommand.current = next;
      else { startCommand.current = null; startKey.settle(); }
      setStart(next);
      if (outdated) void latest.current.reload();
    } finally { startFlight.current = false; }
  };
  const activeRead = currentVersion.current;
  const startPlan = (plan: StoredPlan, itemIds?: readonly string[]) => {
    if (!isCurrent() || startFlight.current || startCommand.current || activeOwner.current || resumeFlight.current) return;
    if (activeRead !== currentVersion.current || active.status !== 'ready' || active.refreshing || active.refreshError) return;
    let captured: StoredPlan;
    try { captured = freezePlan(plan); } catch { return; }
    if (captured.archived) return;
    if (itemIds && !shortSession.stillToday()) { setShortExpired(true); return; }
    // Even the default row becomes an explicit choice once Start is pressed.
    if (!isSourcePlan(captured)) setSelectedPlan(captured.id);
    const payload = Object.freeze({ planId: captured.id, expectedPlanRevision: captured.revision, ...(itemIds ? { itemIds: Object.freeze([...itemIds]) } : {}) });
    const another = active.value !== null;
    void sendStart({ plan: captured, payload, another, key: startKey.keyFor({ ...payload, another }), state: { status: 'pending' } }, false);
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

  const selectTab = (id: TabId) => {
    if (!isCurrent()) return;
    if (id === 'plan') { ctx.openPlans(); return; }
    if (id === 'profile') { ctx.openSettings(); return; }
    if (id === 'exercises') { ctx.openCuesIndex?.(); return; }
    if (id === 'calendar') { ctx.openCalendar?.(); return; }
    if (rootTab !== 'coach' || !ctx.adaptiveCoach) setClosed(null); // the check-in shows no notices, so it was not seen there
    setResumeFailed(null);
    if (id === 'history') {
      setTab('progress');
      setProgress([{ name: 'stats' }, { name: 'history' }]);
    } else {
      if (id === 'progress' && config?.navigation.items.some(item => item.destination === 'history')) setProgress([{ name: 'stats' }]);
      setTab(id);
    }
    if (weekEnabled && (id === 'today' || isCustomTab(id))) setSelectedPlan(null);
    if (id === 'progress' || id === 'today' || id === 'history' || isCustomTab(id)) refreshAll();
  };
  const openDetail = (id: string, back: SessionBack) => {
    if (!isCurrent()) return;
    const version = ++detailVersion.current;
    setTab('progress');
    // A recent workout can open from Today over an unrelated Progress stack.
    const session: ProgressRoute = { name: 'session', id, back };
    setProgress(r => back === 'Progress' ? [{ name: 'stats' }, session] : [...r, session]);
    setDetail({ status: 'loading' });
    void (async () => {
      try {
        const source = await getSource(); if (!source || !isCurrent()) return;
        const value = await source.workout(id);
        if (isCurrent() && version === detailVersion.current) { setDetail(ready(value)); learn(value); }
      } catch (error) {
        if (isCurrent() && version === detailVersion.current) setDetail({ status: 'error', error: failed(error) });
      }
    })();
  };
  /** Those workouts as they are known now. */
  const heldNow = held.map((x) => newest.current.get(x.id) ?? x);
  const popProgress = () => { if (isCurrent()) { detailVersion.current++; setProgress((r) => r.length > 1 ? r.slice(0, -1) : r); } };
  const numericStats = legacyStats(stats), legacySession = legacyDetail(detail);
  const known: Remote<StoredWorkoutSession | null> = current.status !== 'ready' ? current
    : current.value !== undefined ? { ...current, value: current.value }
    : history.status === 'ready' ? { ...history, value: activeFrom(history.value),
      refreshing: current.refreshing || history.refreshing, refreshError: current.refreshError ?? history.refreshError } : history;
  // A workout that was left before the server could be asked about it is still in progress.
  const leftOpen = heldNow.find((x) => x.status === 'active');
  const active: Remote<StoredWorkoutSession | null> = leftOpen && !(known.status === 'ready' && known.value)
    ? { status: 'ready', value: leftOpen, refreshing: known.status === 'loading' || (known.status === 'ready' && known.refreshing),
      refreshError: known.status === 'error' ? known.error : known.status === 'ready' ? known.refreshError : null } : known;
  const activeRemote: Remote<WorkoutSession | null> = active.status !== 'ready' ? active
    : active.value && isSourceSession(active.value) ? { status: 'error', error: sourceUnavailable() } : { ...active, value: active.value };
  const activeSession = activeRemote.status === 'ready' ? activeRemote.value
    : config && openSession && !isSourceSession(openSession) ? openSession : null;
  /** Every workout with a queue: the open one, and those that are held. */
  const queues = openSession && !held.some((x) => x.id === openSession.id) ? [...held, openSession] : held;
  /** Opens a workout that has a queue but is not offered, also one that is finished by now. Only its page can settle what just the app holds. */
  const check = (id: string) => { const session = queues.find((x) => x.id === id); if (session && isCurrent()) openPage(newest.current.get(id) ?? session); };
  const waitingProps = { onCheck: check, waiting: (activeSession && unsent[activeSession.id]) ?? null,
    othersWaiting: queues.flatMap(({ id, planSnapshot: { name } }) => { const value = id !== activeSession?.id && unsent[id]; return value ? [{ ...value, id, name }] : []; }) };
  // An older server can leave current.value undefined. Its history fallback is useful for Resume,
  // but only explicit, fresh answers to both reads can establish there is no workout.
  const emptyHistory = ctx.openBodyScan && history.status === 'ready' && !history.refreshing && !history.refreshError
    && !history.value.items.length && history.value.nextBefore === null
    && current.status === 'ready' && !current.refreshing && !current.refreshError && current.value === null
    && !queues.length && !newest.current.size && !ctx.plansUnread && start?.state.status !== 'pending' && start?.state.status !== 'unknown'
    ? history.value : null;
  const sessionId = active.status === 'ready' ? active.value?.id : undefined;
  const hasPending = useMemo(() => sessionId ? async () => {
    const { entries, finish, unreadable } = await pendingSetStore({
      baseURL: resources.api.baseURL, accountId: account.accountId, sessionId,
    }).load();
    return entries.length > 0 || !!finish || unreadable.length > 0;
  } : undefined, [resources, account.accountId, sessionId]);
  // Try again repeats an unanswered start exactly, so until it is answered the screens keep showing what it asked for.
  const waiting = start && (start.state.status === 'pending' || start.state.status === 'unknown') && start.payload.planId === activePlan?.id ? start.payload : null;
  const short = !waiting ? shortSession.short : waiting.itemIds ? lastShort.current : null;
  if (!waiting) lastShort.current = shortSession.short;
  const changeShort = (change: () => void, said: string) => () => {
    if (!isCurrent() || waiting) return;
    change(); setShortExpired(false); AccessibilityInfo.announceForAccessibility(said);
  };
  const offer = !choosing && activePlan && shortSession.offer;
  const shortProps = { short,
    onRestore: waiting ? null : changeShort(shortSession.clear, `Full workout, ${plural(activePlan?.items.length ?? 0, 'movement', 'movements')}`) };
  const entries = [
    ...(ctx.openContextConfirmation ? [{ label: 'New plan from your details', onPress: ctx.openContextConfirmation, testID: 'a-entry-context-review' }] : []),
    ...(ctx.openActivity ? [{ label: 'Activity', onPress: ctx.openActivity, shortcut: 'activity', testID: 'a-entry-activity' }] : []),
    ...(ctx.openCommunity ? [{ label: 'Community', onPress: ctx.openCommunity, shortcut: 'community', testID: 'a-entry-community' }] : []),
    ...(ctx.openBody ? [{ label: 'Body assessment', onPress: ctx.openBody, shortcut: 'body', testID: 'a-entry-body' }] : []),
  ];
  const route = progress[progress.length - 1];
  const tab = rootTab === 'progress' && route.name === 'history' && config?.navigation.items.some(i => i.destination === 'history')
    ? 'history' : custom ? selected : rootTab;
  const blocks = rootTab === 'today' ? custom?.blocks ?? config?.home.blocks : rootTab === 'progress' && route.name === 'stats' ? config?.reports.blocks : undefined;
  const reports = blocks?.filter(block => !block.hidden && block.type === 'report');
  const showWeeks = reports ? reports.some(b => b.type === 'report' && b.settings.range !== 'monthly')
    : appMode === 'advanced' && (rootTab === 'today' || (rootTab === 'progress' && route.name === 'stats'));
  const showMonths = reports?.some(b => b.type === 'report' && b.settings.range === 'monthly');
  const trends = useTrends({ resources, isCurrent, onUnauthenticated: unauthenticated,
    shown: rootTab === 'progress' && route.name === 'trends' ? 'trends' : showWeeks ? 'weeks' : null });
  const months = useTrends({ resources, isCurrent, onUnauthenticated: unauthenticated, shown: showMonths ? 'months' : null });
  refreshTrends.current = () => { trends.refreshShown.current(); months.refreshShown.current(); };
  const reportData = { months: months.trends, loadUnit, exercises, history: legacyPages, onLoadMore: () => void loadMore(),
    onRetry: () => { refreshAll(); refreshTrends.current(); } };
  const recent = {
    onOpenSession: (id: string) => openDetail(id, 'Progress'),
    onOpenHistory: () => { setTab('progress'); setProgress([{ name: 'stats' }, { name: 'history' }]); },
  };
  inWorkout.current = rootTab === 'workout' && !!openSession;
  const openTrends = () => { if (isCurrent()) { setTab('progress'); setProgress(r => [...r, { name: 'trends' }]); } };
  const needsSource = ctx.storedPlans.some(isSourcePlan) || !!selectedSource
    || (history.status === 'ready' && history.value.items.some(isSourceSession))
    || (active.status === 'ready' && !!active.value && isSourceSession(active.value))
    || (stats.status === 'ready' && 'coverage' in stats.value)
    || (detail.status === 'ready' && isSourceSession(detail.value));
  // Keep the session owner after first entry, even when the Coach workflow is temporarily hidden.
  const coachVisible = rootTab === 'coach' && ctx.adaptiveCoach === true;
  const coachOpened = useRef(false);
  if (coachVisible) coachOpened.current = true;
  let coach, screen;
  if (coachOpened.current) {
    const { AdaptiveCoach } = require('../adaptive/AdaptiveCoach') as typeof import('../adaptive/AdaptiveCoach');
    const workoutState = openSession || activeOwner.current || (active.status === 'ready' && active.value)
      ? 'active' : start?.state.status === 'unknown' || active.status === 'error' || availability === 'unavailable'
        || (active.status === 'ready' && active.refreshError) ? 'unavailable'
      : active.status === 'loading' || active.refreshing || availability === 'loading' || start?.state.status === 'pending'
        ? 'checking' : 'idle';
    coach = <AdaptiveCoach visible={coachVisible} changesEnabled={ctx.adaptiveChanges === true}
      onPlanChanged={() => { if (isCurrent()) void latest.current.reload(); }}
      account={account} appMode={appMode} workoutState={workoutState}
      plan={selectedSource ?? (selectedPlan === null ? activePlan : ctx.plans.find(p => p.id === selectedPlan) ?? null)}
      exercises={ctx.exercises} api={resources.api} sessionGeneration={ctx.sessionGeneration}
      isCurrentSession={isCurrent} onUnauthenticated={unauthenticated} />;
  }
  const correction = useFinishedSet(resources, isCurrent, unauthenticated, setsChanged,
    rootTab === 'progress' && route.name === 'session' ? route.id : null, exercises);
  const coachFallback = coachVisible ? null : <CoachUnavailable />;
  const spokenCoaching = rootTab === 'coach' ? ctx.renderSpokenCoaching?.(coachFallback) : undefined;
  if (rootTab === 'coach') screen = coachVisible ? null : spokenCoaching ?? coachFallback;
  else if (rootTab === 'workout' && openSession) screen = null;
  else if (rootTab === 'progress' && route.name === 'trends') {
    // The statistics endpoints cover source workouts too, so this screen needs no separate source renderer.
    screen = <TrendsScreen measurements={ctx} view={trends} appMode={appMode} exercises={exercises} loadUnit={loadUnit} onBack={popProgress}
      onOpenSession={id => openDetail(id, 'Trends')} onStartWorkout={() => setTab('workout')} />;
  } else if (needsSource && !custom) {
    screen = ctx.renderSourceTraining ? ctx.renderSourceTraining({ kind: 'navigation', tab: rootTab, route: route.name === 'trends' ? { name: 'stats' } : route,
      plans: ctx.storedPlans, selectedPlan: selectedSource, start, availability, active, resumeFailed, history, stats, detail, more,
      feedback: guardTrainingFeedback(feedback, canPresent),
      selectPlan: selectSource,
      startSelected: () => { if (canPresent() && selectedSourceRef.current) startPlan(selectedSourceRef.current); },
      retryStart: () => { if (canPresent()) retryStart(); },
      resume: session => { if (canPresent()) void resume(session); },
      openHistory: () => { if (canPresent()) { setTab('progress'); setProgress(r => [...r, { name: 'history' }]); } },
      openTrends: () => { if (canPresent()) openTrends(); },
      openSession: id => { if (canPresent()) openDetail(id, 'History'); },
      back: () => { if (canPresent()) popProgress(); }, refresh: () => { if (canPresent()) refreshAll(); },
      loadMore: () => { if (canPresent()) void loadMore(); }, openPlans: () => { if (canPresent()) ctx.openPlans(); },
    }) : <>
      <Notice kind="info" announce text={sourceUnavailable().message} />
      {rootTab === 'today' ? <>
        <PlainAction label="Settings" onPress={ctx.openSettings} />
        <PlainAction label="Plan" onPress={ctx.openPlans} />
      </> : null}
    </>;
  } else if (rootTab === 'today') {
    screen = <TodayScreen key={custom?.id ?? 'today'} custom={custom} sourceTraining={needsSource} stats={numericStats} onOpenTrends={openTrends}
      activeCheck={activeRemote.status === 'error' || (activeRemote.status === 'ready' && activeRemote.refreshError)
        ? { retry: () => void loadHistory() } : activeRemote.status === 'loading' || activeRemote.refreshing ? 'checking' : undefined}
      name={account.profile.name} appMode={appMode} activePlan={activePlan} plansUnread={ctx.plansUnread} active={activeSession} resumeFailed={resumeFailed} {...waitingProps}
      resources={resources} reportData={reportData} {...recent} onCoach={() => selectTab('coach')}
      scan={!custom && ctx.openBodyScan && !scanDismissed ? { accountId: account.accountId, resources, isCurrentSession: isCurrent,
        start: ctx.openBodyScan, dismiss: () => setScanDismissed(true), emptyHistory } : undefined}
      week={weekEnabled && ctx.openWeek && week.answer !== 'unavailable' ? {
        status: typeof week.answer === 'string' ? week.answer : next.empty ? 'empty' : activePlan ? 'ready' : 'missing',
        upcoming: next.upcoming, retry: week.retry,
        open: target => { if (isCurrent()) { setSelectedPlan(null); ctx.openWeek?.(target); } },
        target: active.status === 'ready' && !active.value && !choosing && !waiting ? next.target : undefined,
      } : undefined}
      onWorkout={() => selectTab('workout')} onExercises={ctx.openCuesIndex} onCalendar={ctx.openCalendar}
      newerPlans={ctx.newerPlans} trends={trends.trends} onRetryTrends={trends.refresh} onSettings={ctx.openSettings} entries={entries}
      onStart={() => { if (isCurrent() && activePlan) { setSelectedPlan(choosing ? null : activePlan.id); setTab('workout'); } }}
      onResume={(x) => void resume(x)} onCreatePlan={ctx.openPlans} exercises={exercises} {...shortProps}
      onShorten={!offer || waiting ? null : changeShort(shortSession.choose, `${TC.shortMinutes(offer.minutes)}, ${TC.shortCount(offer.items.length, activePlan!.items.length)}`)} />;
  } else if (rootTab === 'workout') {
    screen = <WorkoutStartScreen appMode={appMode} plans={ctx.plans} plansUnread={ctx.plansUnread} exercises={exercises} active={activeRemote} resumeFailed={resumeFailed} found={found}
      newerPlans={ctx.newerPlans} choosing={choosing && selectedPlan === null} selectedId={selectedPlan ?? activePlan?.id ?? null} start={start} onSelect={id => { if (isCurrent()) setSelectedPlan(id); }}
      onStart={startPlan} onRetryStart={retryStart} onResume={(x) => void resume(x)} onOpenPlans={ctx.openPlans}
      onRetryLoad={() => { void loadHistory(); ctx.plansUnread?.retry(); }}
      {...shortProps} {...waitingProps} shortExpired={shortExpired} />;
  } else if (route.name === 'history') {
    screen = <HistoryScreen appMode={appMode} pages={legacyPages} more={more} loadUnit={loadUnit} onBack={popProgress}
      onOpen={(id) => openDetail(id, 'History')} onLoadMore={() => void loadMore()} onRefresh={() => void loadHistory()} onStartWorkout={() => setTab('workout')} />;
  } else if (route.name === 'session') {
    screen = <SessionDetailScreen key={route.id} correct={correction.correct} appMode={appMode} session={legacySession} exercises={exercises} loadUnit={loadUnit} backLabel={route.back} resumeFailed={resumeFailed}
      onBack={popProgress} onResume={(x) => void resume(x)} onRetry={() => { popProgress(); openDetail(route.id, route.back); }} movement={movement} />;
  } else {
    screen = <StatsScreen appMode={appMode} stats={numericStats} trends={trends.trends} history={legacyPages} active={activeSession} exercises={exercises} loadUnit={loadUnit}
      reportData={reportData} onRefresh={refreshAll} onOpenTrends={openTrends} {...recent} onStartWorkout={() => setTab('workout')} movement={movement} />;
  }
  // A workout opened from a long page covers it instead of replacing it, so going back finds the page as it was left: the same
  // place in the list, the same choices. Until then it is the element last shown, so nothing in it is drawn or said aloud.
  // The history also stays under the other tabs, until the person leaves it.
  // Progress is not kept: it reads the form checks when it appears, and a workout's page can add one.
  const onWorkout = rootTab === 'progress' && route.name === 'session';
  const kept = rootTab === 'progress' && (route.name === 'trends' || (route.name === 'history' && !needsSource)) ? route.name : null;
  const left = useRef<{ name: string; element: ReactNode } | null>(null);
  const stays = left.current?.name === 'history' ? !needsSource && progress.some((r) => r.name === 'history') : onWorkout;
  if (kept) left.current = { name: kept, element: screen };
  else if (!stays) left.current = null;
  const workoutShown = rootTab === 'workout' && !!openSession;
  const pagesShown = !workoutShown && !coachVisible;
  const pages = [...(!kept && left.current ? [{ ...left.current, hidden: true }] : []), ...(pagesShown ? [{ name: kept ?? 'page', element: screen, hidden: false }] : [])];
  const loaded = useMemo(() => [...newest.current.values(), ...(current.status === 'ready' && current.value ? [current.value] : []),
    ...(history.status === 'ready' ? history.value.items : []), ...(detail.status === 'ready' ? [detail.value] : [])], [learned, current, history, detail]);
  /** A read that failed counts until one succeeds, however often it is repeated. */
  const unread = useRef(false);
  if (history.status === 'error') unread.current = true; else if (history.status === 'ready') unread.current = false;
  const close = () => { activeOwner.current = null; unresolved.current = false; setOpenSession(null); };
  /** `keep`: the workout still has something to send. Its queue goes on, without the page. */
  const leave = (keep: boolean) => {
    const session = activeOwner.current;
    if (!isCurrent() || !session) return;
    if (keep) hold(session); else letGo(session.id);
    close(); void loadHistory();
  };
  const finishedElsewhere = (done: StoredWorkoutSession | WorkoutSession, said: string | null = null) => {
    if (isCurrent()) setClosed([said, TC.finishedElsewhere(done.planSnapshot.name)].filter(Boolean).join(' '));
  };
  /** Closing the page can precede the final delete. Its queue still owns the device copy until then. */
  const completed = (done: StoredWorkoutSession | WorkoutSession, elsewhere: boolean, said: string | null, saving: boolean) => {
    if (!isCurrent()) return;
    const open = activeOwner.current?.id === done.id ? activeOwner.current : null;
    if (open) { if (saving) hold(open); close(); setSelectedPlan(null); }
    if (!saving) letGo(done.id);
    if (open && inWorkout.current) showFinished(done);
    else { learn(done); if (elsewhere) finishedElsewhere(done, said); else if (said) setClosed(said); } // the person stays on their page
    refreshAll();
  };
  const queueProps = ({ id }: StoredWorkoutSession) => ({ open: openSession?.id === id, shown: workoutShown && openSession?.id === id, exercises, loadUnit, unresolved, isCurrent,
    onUnauthenticated: unauthenticated, onChanged: setsChanged, onLeave: leave, onCompleted: completed, onElsewhere: finishedElsewhere,
    onWaiting: (value: Waiting | null) => waits(id, value), onDone: () => letGo(id) });
  // Queue identity excludes tab, route and renderer: hidden or absent presentation cannot discard command keys.
  return <View style={s.fill}>
    <View style={s.fill}>
    {/* First, so an open workout and the check-in lie over the kept history. */}
    {pages.length ? <View style={[s.page, !pagesShown && s.covered]}>{pages.map(page => <View key={page.name} style={s.page} accessibilityElementsHidden={page.hidden}
      importantForAccessibility={page.hidden ? 'no-hide-descendants' : 'auto'}><HiddenScreens hidden={page.hidden}>
        <ScreenRecovery key={page.name === 'page' ? rootTab : page.name}>{page.element}</ScreenRecovery>
      </HiddenScreens></View>)}</View> : null}
    {queues.map((session) => { const hidden = !(workoutShown && session.id === openSession?.id);
    return <View key={session.id} style={[s.fill, hidden && s.hidden]} accessibilityElementsHidden={hidden}
      importantForAccessibility={hidden ? 'no-hide-descendants' : 'auto'}><HiddenScreens hidden={hidden}>
      {isSourceSession(session) && port.current
        ? <ActiveSourceWorkout key={`${ctx.sessionGeneration}:${session.id}`} ctx={ctx} resources={port.current}
            feedback={feedback}
            initial={session} known={newest.current.get(session.id) as SourceWorkoutSession | undefined} {...queueProps(session)} />
        : !isSourceSession(session) ? <ActiveWorkout key={session.id} ctx={ctx} initial={session}
            history={legacyPages.status === 'ready' ? legacyPages.value : null}
            known={newest.current.get(session.id) as WorkoutSession | undefined}
            stats={numericStats.status === 'ready' ? numericStats.value : null} {...queueProps(session)} movement={movement} /> : null}
    </HiddenScreens></View>; })}
    {coach}
    {coachVisible ? spokenCoaching : null}
    </View>
    {correction.notice}
    <KeptSets sessions={loaded} openIds={queues.map((x) => x.id)} onFound={hold} unread={unread.current} onRefresh={refreshAll} visible={!workoutShown && !coachVisible} accountId={account.accountId} resources={resources}
      source={port.current} exercises={exercises} loadUnit={loadUnit} isCurrent={isCurrent} onUnauthenticated={unauthenticated} onChanged={setsChanged}
      onSession={learn} closed={closed} />
    <WorkoutLayoutGuard hasPending={hasPending} open={!!openSession || active.status === 'loading'
      || (active.status === 'ready' && !!active.value?.sets.some(set => set.status === 'draft'))} />
    {rootTab === 'today' && openSession && config && !config.navigation.items.some(item => item.destination === 'workouts')
      ? <PlainAction label="Return to open workout" onPress={() => selectTab('workout')} /> : null}
    {config && !config.navigation.items.some(item => tabId(item.destination) === tab)
      ? <PlainAction lead="chevron-left" chevron={null} label="Back to Today" onPress={() => selectTab('today')} /> : null}
    <TabBar current={tab} items={config?.navigation.items} bottomInset={insets.bottom} onSelect={selectTab} register={false} />
  </View>;
}

/**
 * A finished workout that still has changes stays open for the person to read. Once they are on another page it closes, and
 * `KeptSets` looks after what the phone stored. What is only in memory would be lost, so then it stays and is only mentioned.
 */
function useFinishedAway<S>({ session, left, elsewhere, said }: { session: S; left: 'stored' | 'memory' | null; elsewhere: boolean; said: WorkoutNotice }, shown: boolean,
  onCompleted: (session: S, elsewhere: boolean, said: WorkoutNotice) => void, onElsewhere: (session: S) => void) {
  useEffect(() => {
    if (shown || !left) return;
    if (left === 'stored') onCompleted(session, elsewhere, said); else if (elsewhere) onElsewhere(session);
  }, [shown, left]);
}
/** Whether the person can read what this workout says now. */
function useWatched(shown: boolean) {
  const hidden = useScreenHidden();
  const latest = useRef(shown); latest.current = shown && !hidden;
  return () => latest.current && AppState.currentState === 'active';
}
/** What both kinds of workout get from the training home. */
type QueueProps<S> = {
  /** Whether this is the workout whose page is open. A held one has no page, only its queue. */
  open: boolean; shown: boolean; exercises: Record<string, Exercise>; loadUnit: 'kg' | 'lb'; unresolved: RefObject<boolean>; isCurrent: () => boolean;
  onUnauthenticated: () => void; onChanged: (session: S) => void; onLeave: (keep: boolean) => void;
  onCompleted: (session: S, elsewhere: boolean, said: string | null, saving: boolean) => void; onElsewhere: (session: S) => void;
  onWaiting: (waiting: Waiting | null) => void; onDone: () => void;
};

function ActiveSourceWorkout({ ctx, resources, initial, known, feedback, open, shown, exercises, loadUnit, unresolved, isCurrent, onUnauthenticated, onChanged, onLeave, onCompleted, onElsewhere, onWaiting, onDone }: {
  ctx: HomeSlotContext; resources: SourceTrainingResources; initial: SourceWorkoutSession; known: SourceWorkoutSession | undefined;
  feedback: TrainingFeedbackControls;
} & QueueProps<SourceWorkoutSession>) {
  const isWatched = useWatched(shown && !!ctx.renderSourceTraining);
  const [pending] = useState(() => pendingSetStore({ baseURL: ctx.resources.api.baseURL, accountId: ctx.account.accountId, sessionId: initial.id }));
  const finished = (session: SourceWorkoutSession, elsewhere: boolean, said: WorkoutNotice): void => onCompleted(session, elsewhere, unseen.current(said), workout.storagePending());
  const workout = useSourceWorkout({ resources, initial, known, isCurrent, isWatched, onUnauthenticated, onCompleted: finished, onChanged, pending, restTiming: foregroundRestTiming });
  // Only the transition matters. A hidden timer must not interrupt the current page or replay on return.
  useEffect(() => {
    if (workout.rest?.status === 'finished' && isWatched() && isCurrent()) AccessibilityInfo.announceForAccessibility('Rest finished.');
  }, [workout.rest?.status]);
  const unseen = useRef<(said: WorkoutNotice) => string | null>(() => null);
  unseen.current = useWaiting(workout, { open, shown, isCurrent, onWaiting, onDone });
  useFinishedAway(workout, shown, finished, onElsewhere);
  const leaving = useLeaving(workout, open, onLeave);
  const owner = useRef({ resources, sessionId: initial.id, expired: false });
  if (owner.current.resources !== resources || owner.current.sessionId !== initial.id) owner.current.expired = true;
  const presentation = useRef({ renderer: ctx.renderSourceTraining, epoch: 0 });
  if (presentation.current.renderer !== ctx.renderSourceTraining) presentation.current = { renderer: ctx.renderSourceTraining, epoch: presentation.current.epoch + 1 };
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  if (open) unresolved.current = workout.commands.length > 0 || workout.complete?.state.status === 'unknown' || workout.complete?.state.status === 'pending';
  const epoch = presentation.current.epoch;
  const opened = useRef(open); opened.current = open;
  const canPresent = () => alive.current && opened.current && !owner.current.expired && isCurrent()
    && !!ctx.renderSourceTraining && presentation.current.epoch === epoch;
  const guarded: ReturnType<typeof useSourceWorkout> = { ...workout,
    logSet: set => { if (!canPresent()) return false; unresolved.current = true; return workout.logSet(set); },
    editSet: (set, changes) => { if (!canPresent()) return false; unresolved.current = true; return workout.editSet(set, changes); },
    voidSet: set => { if (!canPresent()) return false; unresolved.current = true; return workout.voidSet(set); },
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
  if (!open) return null;
  const refused = workout.session.status === 'active' ? <RefusedSets workout={workout} visible={shown} exercises={exercises} loadUnit={loadUnit} /> : null;
  return ctx.renderSourceTraining ? <>{ctx.renderSourceTraining({ kind: 'workout', workout: guarded,
    feedback: guardTrainingFeedback(feedback, canPresent),
    onLeave: () => { if (canPresent()) leaving.onBack(); },
  })}{refused}{leaving.sheet}</> : <Notice kind="info" announce text={sourceUnavailable().message} />;
}

function ActiveWorkout({ ctx, initial, known, stats, history, movement, open, shown, exercises, loadUnit, unresolved, isCurrent, onUnauthenticated, onChanged, onLeave, onCompleted, onElsewhere, onWaiting, onDone }: {
  ctx: HomeSlotContext; initial: WorkoutSession; known: WorkoutSession | undefined;
  stats: Stats | null; history: History | null;
  movement: MovementPorts;
} & QueueProps<WorkoutSession>) {
  const isWatched = useWatched(shown);
  const [pending] = useState(() => pendingSetStore({ baseURL: ctx.resources.api.baseURL, accountId: ctx.account.accountId, sessionId: initial.id }));
  const finished = (session: WorkoutSession, elsewhere: boolean, said: WorkoutNotice): void => onCompleted(session, elsewhere, unseen.current(said), workout.storagePending());
  const workout = useWorkout({ resources: ctx.resources, initial, known, isCurrent, isWatched, onUnauthenticated, onCompleted: finished, onChanged, pending });
  const unseen = useRef<(said: WorkoutNotice) => string | null>(() => null);
  unseen.current = useWaiting(workout, { open, shown, isCurrent, onWaiting, onDone });
  useFinishedAway(workout, shown, finished, onElsewhere);
  const leaving = useLeaving(workout, open, onLeave);
  if (open) unresolved.current = workout.commands.length > 0 || workout.complete?.state.status === 'unknown' || workout.complete?.state.status === 'pending';
  if (!open) return null;
  const refused = workout.session.status === 'active' ? <RefusedSets workout={workout} visible={shown} exercises={exercises} loadUnit={loadUnit} /> : null;
  // Keep the queue above screen recovery, even if device storage is temporarily unavailable.
  return <ScreenRecovery><WorkoutScreen resources={ctx.resources} appMode={ctx.appMode} workout={workout} exercises={exercises} loadUnit={loadUnit}
    exerciseCatalogFailed={ctx.exerciseCatalogFailed}
    stats={stats} history={history} onLeave={leaving.onBack} onOpenCues={(exerciseId) => ctx.openCues(exerciseId, 'Workout')} cueEdits={ctx.cueEdits}
    movement={movement} />{refused}{leaving.sheet}</ScreenRecovery>;
}

const s = StyleSheet.create({ fill: { flex: 1, backgroundColor: t.color.canvas }, hidden: { display: 'none' }, covered: { opacity: 0 },
  // Pages lie over each other at full size. `display: none` would give a covered list no height, and iOS may then lose its place.
  page: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: t.color.canvas } });
