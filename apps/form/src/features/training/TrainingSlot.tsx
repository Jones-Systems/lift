// One account/session owner retains starts, workout queues and feedback across tabs and shell routes.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Exercise, History, Stats, WorkoutSession, SourcePlan, SourceWorkoutSession,
  StoredPlan, StoredWorkoutSession, StoredHistory, StoredStats } from '../../api/domain';
import { commandKey } from '../../api/client';
import type { SourceTrainingResources } from '../../api/sourceTrainingResources';
import { decodePlan } from '../../api/trainingCodec';
import { TabBar } from '../../variants/a/frame';
import type { ScreenId } from '../../types';
import type { HomeSlotContext } from '../contract';
import { movementPortsFor, type MovementPorts } from '../movement/ports';
import { TrendsScreen } from '../progress/TrendsScreen';
import { useTrends } from '../progress/useTrends';
import { Notice } from '../shared/ui';
import { t } from '../shared/tokens';
import {
  activeFrom, commandStateFrom, ready, refreshFailed, refreshing, toServerError, type PendingCommand, type Remote, type ServerError,
} from './model';
import { CoachUnavailable, HistoryScreen, SessionDetailScreen, StatsScreen, TodayScreen, WorkoutStartScreen } from './screens';
import { pendingSetStore } from './pendingSets';
import { pendingStartStore, type UnansweredStart } from './accountItem';
import { shortChoiceStore, useShortSession } from './shortSession';
import { useWorkout, useSourceWorkout } from './useWorkout';
import { monotonicRestTiming, type RestTiming } from './source-rest';
import { WorkoutScreen } from './WorkoutScreen';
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
export type TrainingStartCommand = PendingCommand<{ planId: string; expectedPlanRevision: number; itemIds?: readonly string[] }> & { plan: StoredPlan };
export type SourceTrainingSlotContext = {
  kind: 'navigation'; tab: Tab; route: Exclude<ProgressRoute, { name: 'trends' }>;
  plans: readonly StoredPlan[]; selectedPlan: SourcePlan | null; start: TrainingStartCommand | null;
  availability: 'loading' | 'ready' | 'unavailable';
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
  const { resources, appMode, account } = ctx;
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
  const movement = useMemo<MovementPorts>(() => movementPortsFor(resources, isCurrent), [resources, isCurrent]);
  const [tab, setTab] = useState<Tab>('today');
  const [progress, setProgress] = useState<ProgressRoute[]>([{ name: 'stats' }]);
  const [openSession, setOpenSession] = useState<StoredWorkoutSession | null>(null);
  const activeOwner = useRef<StoredWorkoutSession | null>(null);
  const resumeFlight = useRef(false);
  const [history, setHistory] = useState<Remote<StoredHistory>>({ status: 'loading' });
  const [more, setMore] = useState<{ state: 'idle' | 'loading'; error: ServerError | null }>({ state: 'idle', error: null });
  const moreFlight = useRef(false), historyVersion = useRef(0);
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
  const [shortStore] = useState(() => shortChoiceStore({ baseURL: resources.api.baseURL, accountId: account.accountId }));
  const shortSession = useShortSession({ store: shortStore, plan: ctx.activePlan, isCurrentSession: ctx.isCurrentSession });
  const [shortExpired, setShortExpired] = useState(false);
  // Every start still without an answer, with its own key. They block nothing, and survive a restart when they can be stored.
  const [startStore] = useState(() => pendingStartStore({ baseURL: resources.api.baseURL, accountId: account.accountId }));
  const unanswered = useRef<(UnansweredStart & { seen: readonly string[]; reopened?: boolean })[]>([]);
  const savedStarts = useRef<Promise<void>>(Promise.resolve());
  const [reopenedStart, setReopenedStart] = useState(false);
  /** The plan whose workout turned out to be under way when a start was checked. */
  const [offered, setOffered] = useState<string | null>(null);
  const keepUnanswered = (next: typeof unanswered.current) => {
    unanswered.current = next;
    void startStore.save(next.length ? next.slice(-5).map(({ planId, intent, key }) => ({ planId, intent, key })) : null).catch(() => undefined);
  };
  useEffect(() => {
    savedStarts.current = startStore.load().then(saved => {
      if (!isCurrent() || !saved?.length) return;
      unanswered.current = saved.map(x => ({ ...x, seen: [], reopened: true })); setReopenedStart(true);
    }, () => undefined);
  }, [startStore, isCurrent]);
  /** The server's own list settles a start: its workout is offered as Resume. After a restart, without one there is nothing to recover. */
  const settleStarts = useRef((_: StoredHistory) => {});
  settleStarts.current = page => {
    const found = unanswered.current.filter(u => page.items.some(x => x.status === 'active' && x.planId === u.planId && !u.seen.includes(x.id)));
    const left = unanswered.current.filter(u => !found.includes(u) && !u.reopened);
    setReopenedStart(false);
    if (left.length === unanswered.current.length) return;
    keepUnanswered(left);
    if (!found.length) return;
    setOffered(found[0]!.planId); if (found.some(u => u.intent.includes('"itemIds"'))) shortSession.clear();
    if (!startFlight.current && found.some(u => u.key === startCommand.current?.key)) { startCommand.current = null; setStart(null); }
  };
  const acquisition = useRef<Promise<SourceTrainingResources> | null>(null);
  const port = useRef<SourceTrainingResources | null>(null);
  const [availability, setAvailability] = useState<'loading' | 'ready' | 'unavailable'>('loading');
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
  /** Resolves to the page the server answered with, or null. */
  const loadHistory = useCallback(async (): Promise<StoredHistory | null> => {
    if (!isCurrent()) return null;
    const version = ++historyVersion.current;
    setHistory((h) => refreshing(h)); setMore({ state: 'idle', error: null });
    try {
      const source = await getSource(); if (!source || !isCurrent()) return null;
      const page = await source.history();
      if (!isCurrent()) return null;
      if (version === historyVersion.current) setHistory(ready(page));
      await savedStarts.current;
      if (isCurrent()) settleStarts.current(page);
      return page;
    } catch (error) {
      if (!isCurrent()) return null;
      const e = failed(error);
      if (!port.current) setAvailability('unavailable');
      if (version === historyVersion.current) setHistory((h) => refreshFailed(h, e));
      return null;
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
  // A set can be confirmed, edited or removed on the server after the person has left the workout for a screen of totals.
  const refreshTrends = useRef(() => {});
  const setsChanged = useCallback(() => { refreshAll(); refreshTrends.current(); }, [refreshAll]);
  useEffect(() => { refreshAll(); }, [refreshAll]);

  // Advanced charts use only loaded pages; the opaque cursor remains owned by the server.
  useEffect(() => {
    if (appMode !== 'advanced' || tab !== 'progress' || history.status !== 'ready' || more.state === 'loading' || more.error) return;
    const last = history.value.items.at(-1);
    if (history.value.nextBefore !== null && last && Date.parse(last.startedAt) >= Date.now() - 35 * 24 * 60 * 60 * 1000) void loadMore();
  }, [appMode, tab, history, more, loadMore]);

  const displaySession = (session: StoredWorkoutSession) => {
    if (!isCurrent()) return;
    if (session.status === 'active') {
      if (activeOwner.current && activeOwner.current.id !== session.id) return;
      activeOwner.current = session; setOpenSession(session); setTab('workout');
    } else {
      setDetail(ready(session)); setProgress([{ name: 'stats' }, { name: 'session', id: session.id, back: 'Progress' }]); setTab('progress');
    }
  };
  const resume = async (session: StoredWorkoutSession | WorkoutSession) => {
    if (!isCurrent() || activeOwner.current || resumeFlight.current) return;
    resumeFlight.current = true;
    try {
      const source = await getSource(); if (!source || !isCurrent()) return;
      const fresh = await source.workout(session.id);
      if (!isCurrent()) return;
      displaySession(fresh);
      if (fresh.status !== 'active') refreshAll();
    } catch (error) {
      if (!isCurrent()) return;
      failed(error); void loadHistory();
    } finally { resumeFlight.current = false; }
  };
  const sendStart = async (draft: TrainingStartCommand, seen: readonly string[]) => {
    if (!isCurrent() || startFlight.current) return;
    const { planId, itemIds } = draft.payload, intent = JSON.stringify(draft.payload);
    startFlight.current = true; startCommand.current = draft;
    setStart({ ...draft, state: { status: 'pending' } }); setShortExpired(false); setOffered(null);
    const finish = (state: TrainingStartCommand | null) => { startCommand.current = state; setStart(state); };
    let sent = draft, retry = false;
    try {
      await savedStarts.current;
      retry = unanswered.current.some(x => x.intent === intent);
      const source = await getSource(); if (!source || !isCurrent()) return;
      // This workout may already be under way: an earlier start whose reply was lost, or one made on another device.
      const page = await loadHistory();
      if (!isCurrent()) return;
      if (page?.items.some(x => x.status === 'active' && x.planId === planId && !seen.includes(x.id))) {
        finish(null); setOffered(planId); if (itemIds) shortSession.clear();
        return;
      }
      if (activeOwner.current || resumeFlight.current) { finish(null); return; } // Resume was tapped meanwhile.
      // Out of reach or not, an unanswered start is only ever repeated with its own key.
      const earlier = unanswered.current.find(x => x.intent === intent);
      retry = !!earlier; sent = Object.freeze({ ...draft, key: earlier?.key ?? draft.key });
      startCommand.current = sent; setStart(sent);
      if (!earlier) keepUnanswered([...unanswered.current, { planId, intent, key: sent.key, seen }]);
      let session = await source.startWorkout(sent.plan, sent.key, itemIds);
      // A repeated start is answered with the workout as it began; it may have moved on, or finished, on another device.
      if (retry && isCurrent()) session = await source.workout(session.id);
      if (!isCurrent()) return;
      keepUnanswered(unanswered.current.filter(x => x.intent !== intent)); finish(null);
      if (itemIds) shortSession.clear();
      displaySession(session); void loadHistory();
    } catch (error) {
      if (!isCurrent()) return;
      const e = failed(error);
      // A retry that was not answered, or not allowed in, says nothing about the first attempt. Any other refusal is final.
      const unknown = e.effectUnknown || (retry && (e.status === 0 || e.status >= 500 || [401, 408, 429].includes(e.status)));
      if (!unknown) keepUnanswered(unanswered.current.filter(x => x.intent !== intent));
      else if (!unanswered.current.some(x => x.intent === intent)) { finish(null); return; } // Its workout was found meanwhile.
      const next: TrainingStartCommand = Object.freeze({ ...sent, state: unknown
        ? { status: 'unknown' as const, error: { ...e, effectUnknown: true } } : commandStateFrom(e) });
      startCommand.current = unknown ? next : null; setStart(next);
      if (!unknown && (e.code === 'plan_archived' || e.code === 'stale_revision')) void latest.current.reload();
    } finally { startFlight.current = false; }
  };
  const startPlan = (plan: StoredPlan, itemIds?: readonly string[]) => {
    if (!isCurrent() || startFlight.current || activeOwner.current || resumeFlight.current) return;
    if (itemIds && !shortSession.stillToday()) { setShortExpired(true); return; }
    let captured: StoredPlan;
    try { captured = freezePlan(plan); } catch { return; }
    if (captured.archived) return;
    const payload = Object.freeze({ planId: captured.id, expectedPlanRevision: captured.revision,
      ...(itemIds ? { itemIds: Object.freeze([...itemIds]) } : {}) });
    // Start next to Resume for the same plan asks for a separate workout. Otherwise one that turns up is offered first.
    const separate = history.status === 'ready' && (activeSession?.planId === captured.id || legacyPages.status !== 'ready');
    const seen = unanswered.current.find(x => x.intent === JSON.stringify(payload))?.seen
      ?? (separate ? history.value.items.filter(x => x.status === 'active' && x.planId === captured.id).map(x => x.id) : []);
    void sendStart(Object.freeze({ plan: captured, payload, key: commandKey(), state: { status: 'pending' as const } }), seen);
  };
  const retryStart = () => {
    const sent = startCommand.current;
    if (!isCurrent() || startFlight.current || activeOwner.current || sent?.state.status !== 'unknown') return;
    void sendStart(sent, unanswered.current.find(x => x.key === sent.key)?.seen ?? []);
  };
  const selectSource = (plan: SourcePlan): boolean => {
    if (!canPresent() || startFlight.current || activeOwner.current || resumeFlight.current) return false;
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

  const selectTab = (id: ScreenId) => {
    if (!isCurrent()) return;
    if (id === 'plan') { ctx.openPlans(); return; }
    setTab(id); if (id === 'progress' || id === 'today') refreshAll();
  };
  const openDetail = (id: string, back: SessionBack) => {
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
  const popProgress = () => { if (isCurrent()) { detailVersion.current++; setProgress((r) => r.length > 1 ? r.slice(0, -1) : r); } };
  const legacyPages = legacyHistory(history), numericStats = legacyStats(stats), legacySession = legacyDetail(detail);
  const activeSession = legacyPages.status !== 'ready' ? null
    : legacyPages.value.items.find(x => x.status === 'active' && x.planId === offered) ?? activeFrom(legacyPages.value);
  const activeRemote: Remote<WorkoutSession | null> = legacyPages.status === 'ready' ? ready(activeSession)
    : legacyPages.status === 'error' ? { status: 'error', error: legacyPages.error } : { status: 'loading' };
  const entries = [
    ...(ctx.openContextConfirmation ? [{ label: 'New plan from your details', onPress: ctx.openContextConfirmation, testID: 'a-entry-context-review' }] : []),
    ...(ctx.openActivity ? [{ label: 'Activity', onPress: ctx.openActivity, testID: 'a-entry-activity' }] : []),
    ...(ctx.openCommunity ? [{ label: 'Community', onPress: ctx.openCommunity, testID: 'a-entry-community' }] : []),
    ...(ctx.openBody ? [{ label: 'Body assessment', onPress: ctx.openBody, testID: 'a-entry-body' }] : []),
  ];
  const route = progress[progress.length - 1];
  const lifts = useMemo(() => stats.status !== 'ready' ? []
    : [...stats.value.byExercise].sort((a, b) => b.confirmedSets - a.confirmedSets).map(x => x.exerciseId), [stats]);
  const trends = useTrends({ resources, visible: tab === 'progress' && route.name === 'trends',
    week: tab === 'today' && appMode === 'advanced', lifts: appMode === 'advanced' ? lifts : [], isCurrent, onUnauthenticated: unauthenticated });
  refreshTrends.current = trends.refreshShown;
  const openTrends = () => { if (isCurrent()) { setTab('progress'); setProgress(r => [...r, { name: 'trends' }]); } };
  const needsSource = ctx.storedPlans.some(isSourcePlan) || !!selectedSource
    || (history.status === 'ready' && history.value.items.some(isSourceSession))
    || (stats.status === 'ready' && 'coverage' in stats.value)
    || (detail.status === 'ready' && isSourceSession(detail.value));
  // Keep the session owner after first entry, even when the Coach workflow is temporarily hidden.
  const coachVisible = tab === 'coach' && ctx.adaptiveCoach === true;
  const coachOpened = useRef(false);
  if (coachVisible) coachOpened.current = true;
  let coach, screen;
  if (coachOpened.current) {
    const { AdaptiveCoach } = require('../adaptive/AdaptiveCoach') as typeof import('../adaptive/AdaptiveCoach');
    // Never infer inactivity from a legacy projection of a mixed history.
    const workoutState = openSession || activeOwner.current || (history.status === 'ready' && history.value.items.some(x => x.status === 'active'))
      ? 'active' : start?.state.status === 'unknown' || history.status === 'error' || availability === 'unavailable'
        || (history.status === 'ready' && history.refreshError) ? 'unavailable'
      : history.status === 'loading' || history.refreshing || availability === 'loading' || start?.state.status === 'pending'
        ? 'checking' : 'idle';
    coach = <AdaptiveCoach visible={coachVisible} changesEnabled={ctx.adaptiveChanges === true}
      onPlanChanged={() => { if (isCurrent()) void latest.current.reload(); }}
      account={account} appMode={appMode} workoutState={workoutState}
      plan={selectedSource ?? (selectedPlan === null ? ctx.activePlan : ctx.plans.find(p => p.id === selectedPlan) ?? null)}
      exercises={ctx.exercises} api={resources.api} sessionGeneration={ctx.sessionGeneration}
      isCurrentSession={isCurrent} onUnauthenticated={unauthenticated} />;
  }
  const coachFallback = coachVisible ? null : <CoachUnavailable />;
  const spokenCoaching = tab === 'coach' ? ctx.renderSpokenCoaching?.(coachFallback) : undefined;
  if (tab === 'coach') screen = coachVisible ? null : spokenCoaching ?? coachFallback;
  else if (tab === 'workout' && openSession) screen = null;
  else if (tab === 'progress' && route.name === 'trends') {
    // The statistics endpoints cover source workouts too, so this screen needs no separate source renderer.
    screen = <TrendsScreen trends={trends} appMode={appMode} exercises={exercises} lifts={lifts} loadUnit={loadUnit} onBack={popProgress}
      onOpenSession={id => openDetail(id, 'Trends')} onStartWorkout={() => setTab('workout')} />;
  } else if (needsSource) {
    screen = ctx.renderSourceTraining ? ctx.renderSourceTraining({ kind: 'navigation', tab, route: route.name === 'trends' ? { name: 'stats' } : route,
      plans: ctx.storedPlans, selectedPlan: selectedSource, start, availability, history, stats, detail, more,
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
    }) : <Notice kind="info" text="Source training display is unavailable." />;
  } else if (tab === 'today') {
    screen = <TodayScreen name={account.profile.name} appMode={appMode} activePlan={ctx.activePlan} active={activeSession}
      week={trends.week} history={legacyPages} onRetryWeek={trends.refreshShown} onSettings={ctx.openSettings} entries={entries}
      onStart={() => { if (isCurrent() && ctx.activePlan) { setSelectedPlan(ctx.activePlan.id); setTab('workout'); } }}
      onResume={(x) => void resume(x)} onCreatePlan={ctx.openPlans} exercises={exercises}
      short={shortSession.short} shortOffered={shortSession.offered}
      onShorten={() => { if (isCurrent()) shortSession.choose(); }} onRestore={() => { if (isCurrent()) shortSession.clear(); }} />;
  } else if (tab === 'workout') {
    screen = <WorkoutStartScreen appMode={appMode} plans={ctx.plans} exercises={exercises} active={activeRemote}
      selectedId={selectedPlan} start={start} onSelect={id => { if (isCurrent()) setSelectedPlan(id); }}
      onStart={startPlan} onRetryStart={retryStart} onResume={(x) => void resume(x)} onOpenPlans={ctx.openPlans} onRetryLoad={() => void loadHistory()}
      short={shortSession.short} shortExpired={shortExpired} reopenedStart={reopenedStart} alreadyStarted={offered !== null && activeSession?.planId === offered} onRestore={() => { if (isCurrent()) shortSession.clear(); }} />;
  } else if (route.name === 'history') {
    screen = <HistoryScreen appMode={appMode} pages={legacyPages} more={more} loadUnit={loadUnit} onBack={popProgress}
      onOpen={(id) => openDetail(id, 'History')} onLoadMore={() => void loadMore()} onRefresh={() => void loadHistory()} onStartWorkout={() => setTab('workout')} />;
  } else if (route.name === 'session') {
    screen = <SessionDetailScreen appMode={appMode} session={legacySession} exercises={exercises} loadUnit={loadUnit} backLabel={route.back}
      onBack={popProgress} onResume={(x) => void resume(x)} onRetry={() => { popProgress(); openDetail(route.id, route.back); }} movement={movement} />;
  } else {
    screen = <StatsScreen appMode={appMode} stats={numericStats} history={legacyPages} active={activeSession} exercises={exercises} loadUnit={loadUnit}
      onRefresh={refreshAll} onOpenTrends={openTrends} onOpenHistory={() => setProgress((r) => [...r, { name: 'history' }])}
      onOpenSession={(id) => openDetail(id, 'Progress')} onStartWorkout={() => setTab('workout')} movement={movement} />;
  }
  const workoutShown = tab === 'workout' && !!openSession;
  const leave = () => { if (isCurrent()) { activeOwner.current = null; setOpenSession(null); void loadHistory(); } };
  const completedSource = (done: SourceWorkoutSession) => {
    if (!isCurrent()) return;
    activeOwner.current = null; setOpenSession(null); setDetail(ready(done));
    setProgress([{ name: 'stats' }, { name: 'session', id: done.id, back: 'Progress' }]); setTab('progress'); refreshAll();
  };
  const completedLegacy = (done: WorkoutSession) => {
    if (!isCurrent()) return;
    activeOwner.current = null; setOpenSession(null);
    openDetail(done.id, 'Progress'); refreshAll();
  };
  // Queue identity excludes tab, route and renderer: hidden or absent presentation cannot discard command keys.
  return <View style={s.fill}>
    {openSession ? <View style={[s.fill, !workoutShown && s.hidden]} accessibilityElementsHidden={!workoutShown}
      importantForAccessibility={workoutShown ? 'auto' : 'no-hide-descendants'}>
      {isSourceSession(openSession) && port.current
        ? <ActiveSourceWorkout key={`${ctx.sessionGeneration}:${openSession.id}`} ctx={ctx} resources={port.current}
            feedback={feedback}
            initial={openSession} isCurrent={isCurrent} onUnauthenticated={unauthenticated} onChanged={setsChanged} onLeave={leave} onCompleted={completedSource} />
        : !isSourceSession(openSession) ? <ActiveWorkout key={openSession.id} ctx={ctx} initial={openSession} exercises={exercises} loadUnit={loadUnit}
            stats={numericStats.status === 'ready' ? numericStats.value : null} onUnauthenticated={unauthenticated} onChanged={setsChanged}
            onLeave={leave} onCompleted={completedLegacy} movement={movement} /> : null}
    </View> : null}
    {coach}
    {coachVisible ? spokenCoaching : null}
    {workoutShown || coachVisible ? null : <View style={s.fill}>{screen}</View>}
    <TabBar current={tab} bottomInset={insets.bottom} onSelect={selectTab} register={false} />
  </View>;
}

function ActiveSourceWorkout({ ctx, resources, initial, feedback, isCurrent, onUnauthenticated, onChanged, onLeave, onCompleted }: {
  ctx: HomeSlotContext; resources: SourceTrainingResources; initial: SourceWorkoutSession; isCurrent: () => boolean;
  feedback: TrainingFeedbackControls;
  onUnauthenticated: () => void; onChanged: () => void; onLeave: () => void; onCompleted: (session: SourceWorkoutSession) => void;
}) {
  const [pending] = useState(() => pendingSetStore({ baseURL: ctx.resources.api.baseURL, accountId: ctx.account.accountId, sessionId: initial.id }));
  const workout = useSourceWorkout({ resources, initial, isCurrent, onUnauthenticated, onCompleted, onChanged, pending, restTiming: foregroundRestTiming });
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
  return ctx.renderSourceTraining ? ctx.renderSourceTraining({ kind: 'workout', workout: guarded,
    feedback: guardTrainingFeedback(feedback, canPresent),
    onLeave: () => {
      if (canPresent() && !unresolved.current) onLeave();
    },
  }) : <Notice kind="info" text="Source training display is unavailable." />;
}

function ActiveWorkout({ ctx, initial, exercises, loadUnit, stats, onUnauthenticated, onChanged, onLeave, onCompleted, movement }: {
  ctx: HomeSlotContext; initial: WorkoutSession; exercises: Record<string, Exercise>; loadUnit: 'kg' | 'lb'; stats: Stats | null;
  onUnauthenticated: () => void; onChanged: () => void; onLeave: () => void; onCompleted: (session: WorkoutSession) => void;
  movement: MovementPorts;
}) {
  const [pending] = useState(() => pendingSetStore({ baseURL: ctx.resources.api.baseURL, accountId: ctx.account.accountId, sessionId: initial.id }));
  const workout = useWorkout({ resources: ctx.resources, initial, onUnauthenticated, onCompleted, onChanged, pending });
  // Leaving cannot discard a queued command or an unresolved completion key.
  const unresolved = workout.commands.length > 0 || workout.complete?.state.status === 'unknown' || workout.complete?.state.status === 'pending';
  return <WorkoutScreen resources={ctx.resources} appMode={ctx.appMode} workout={workout} exercises={exercises} loadUnit={loadUnit}
    stats={stats} onLeave={unresolved ? () => undefined : onLeave} onOpenCues={(exerciseId) => ctx.openCues(exerciseId, 'Workout')} cueEdits={ctx.cueEdits}
    movement={movement} />;
}

const s = StyleSheet.create({ fill: { flex: 1, backgroundColor: t.color.canvas }, hidden: { display: 'none' } });
