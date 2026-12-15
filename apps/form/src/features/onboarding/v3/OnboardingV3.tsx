// The v3 onboarding container: one persistent stage over a stepped transition, an anchored footer, and every
// rule about what Continue, Skip and Back do. The mutable record (`S`) keeps the current draft available to
// async commit callbacks. Edition practice has its own temporary editor state outside that record.
//
// Nothing reaches the server before Building. The device draft is saved 300 ms after a change (and at once on a
// step change or when the app leaves the foreground), and frozen when the commit starts. The handoff marker is
// written by the commit's own hooks (`commit.ts`), and cleared when the person leaves Ready or Unavailable.
import { useEffect, useReducer, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, AppState, findNodeHandle, Keyboard, KeyboardAvoidingView, Platform, StyleSheet, View, type Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { commandKey } from '../../../api/client';
import type { Account, Exercise, StoredPlan, StoredWorkoutSession } from '../../../api/domain';
import { ApiError } from '../../../api/transport';
import type { FormResources } from '../../../api/resources';
import { captureFirstPlanConfirmation } from '../../../api/firstPlan';
import { useLiveDesign } from '../../../coreLab/live/context';
import { Frame } from '../../../coreLab/live/onboarding/Frame';
import { Practice, usePracticeSet } from '../../../coreLab/live/onboarding/Practice';
import { LiveStage } from '../../../coreLab/live/onboarding/Scene';
import { useTextScale } from '../../../variants/a/theme';
import { errorCopy } from '../../shared/copy';
import { haptic, motionDuration } from '../../shared/motion';
import { Gutter, Nav, useContinuity } from '../../shared/ui';
import { L, t } from '../../shared/tokens';
import { TC } from '../../training/copy';
import {
  CommitStopped, commitOnboarding, runFirstPlanOnly, runScheduleOnly,
  type CommitEvent, type CommitHandoff, type CommitInput, type PlanOutcome, type PlanRequest, type ScheduleTemplatePort, type StoredFirstPlanCommand,
} from '../commit';
import {
  createFlowRecorder, makeCommitment, type CommitmentStore, type DraftNotes, type DraftStore, type FlowRecorder, type OnboardingDraft,
} from '../draft';
import { draftFromAccount, notesFromAccount, spreadWeekdays, stepPosition, weekdayOf, type OnboardingScreenV2, type Weekday } from '../flow';
import { AnchoredFooter, type FooterAction } from './AnchoredFooter';
import { answerLanded } from './answerNod';
import { BuildingRows, type BuildRow } from './BuildingRows';
import { RefusalProvider, useRefusal } from './controls';
import { COPY } from './copy';
import { DEFAULT_FEATURES, type OnboardingFeatures } from './flags';
import { readyStartActions, startFailure, startStatus, type FirstWorkoutPort, type ReadyAction, type StartState } from './firstWorkout';
import type { HandoffInput, HandoffMarker, HandoffStore } from './handoff';
import { markedPlan, resolveHandoffResume } from './launch';
import { WELCOME_REP_DELAY_MS } from './motionLocal';
import { readySummary, type ReadySummary } from './readyModel';
import {
  blankDraft, canGoBack, firstScreen, isQuestionComplete, mergeResumeDraft, nextScreen, rebuildHistory,
  type EntryMode, type RouteContext,
} from './route';
import { createScheduleAdapter } from './scheduleAdapter';
import { PageLight, Stage, type StageDrive, type StageMovement, type StageRibbon, type StageSize } from './Stage';
import { StepCounter } from './StepCounter';
import { StepTransition } from './StepTransition';
import type { Reps } from './TryCard';
import { WEEKDAY_LONG, moveWorkoutDay } from './weekPlacement';
import type { ScreenCtx } from './screens/context';
import { BodyScreen } from './screens/BodyScreen';
import { BuildingScreen } from './screens/BuildingScreen';
import { CommitScreen, type CommitState } from './screens/CommitScreen';
import { DaysScreen, EquipmentScreen, ExperienceScreen, GoalsScreen, LengthScreen, NameScreen } from './screens/QuestionScreens';
import { ReadyScreen, type ExitView } from './screens/ReadyScreen';
import { TryScreen } from './screens/TryScreen';
import { WeekScreen } from './screens/WeekScreen';
import { WelcomeScreen } from './screens/WelcomeScreen';
import { CheckScreen, PauseScreen, WorkAroundScreen } from './screens/WorkAroundScreens';

/** The device draft is written this long after the last change. */
export const DRAFT_DEBOUNCE_MS = 300;

/**
 * How the flow ended. `start-workout`: the person tapped Start on Ready and the workout already exists on the
 * server; Home only presents `session`.
 */
export type OnboardingDone =
  | { plan: StoredPlan | null; next: 'today' | 'create-plan' }
  | { plan: StoredPlan; next: 'start-workout'; session: StoredWorkoutSession };

export type OnboardingV3Props = {
  mode: EntryMode;
  /** Null when signed out. */
  account: Account | null;
  /** The handoff marker, in `resume-handoff`. */
  marker?: HandoffMarker | null;
  /** Null when signed out. */
  resources: FormResources | null;
  isCurrentSession: () => boolean;
  drafts: DraftStore;
  commitments: CommitmentStore;
  handoffs: HandoffStore;
  metrics?: FlowRecorder;
  /** The keyed server first-plan command. Preferred over `firstPlan`. */
  storedFirstPlanCommand?: StoredFirstPlanCommand;
  firstPlan?: CommitInput['firstPlan'];
  /** Defaults to the schedule resources of `resources`. */
  schedule?: ScheduleTemplatePort;
  /** Names for Ready; read from `resources.exercises()` when absent. */
  exercises?: readonly Exercise[];
  features?: Partial<OnboardingFeatures>;
  /** Signed out: the Save screen (AuthFlow). */
  renderSave?: (props: { onBack: () => void; prefillName?: string }) => ReactNode;
  onSignInInstead?: () => void;
  /** The commit hit a 401: return to sign-in, with the draft intact. */
  onUnauthenticated?: () => void;
  /** The account as the commit last read it. */
  onAccount?: (account: Account) => void;
  /** Live editions can open the manual editor directly. Other hosts keep the Plans handoff. */
  onCreatePlan?: () => void;
  onDone: (result: OnboardingDone) => void;
  now?: () => Date;
  newKey?: () => string;
  /** Only to decide the default units; tests pass one. */
  locale?: string;
  /** Starts the first workout from Ready. Absent: Ready offers Go to Today only. */
  firstWorkout?: FirstWorkoutPort;
  /**
   * The flow was opened from Today (Build my plan), so Building offers Back to Today whenever no row is running.
   * That Back keeps the handoff marker: Build my plan replays its key.
   */
  backToToday?: boolean;
};

type Exit =
  | { kind: 'ready'; plan: StoredPlan; summary: ReadySummary; starter: boolean }
  | { kind: 'unavailable'; canRetry: boolean }
  | { kind: 'existing'; name: string };

type RunState = {
  draft: OnboardingDraft;
  notes: DraftNotes;
  screen: OnboardingScreenV2;
  history: OnboardingScreenV2[];
  direction: 'forward' | 'back';
  reps: Reps;
  picked: Weekday | null;
  weekHint: boolean;
  commitState: CommitState;
  rows: BuildRow[];
  exit: Exit | null;
  footerHeight: number;
  /** True once the commit has started: the device draft is no longer written. */
  frozen: boolean;
  started: boolean;
  /** Bumped to abandon a running build (Edit answers, a new run). */
  runId: number;
  /** Bumped when an answer lands on a nod screen: the stage figure nods once per change. */
  nod: number;
  lastRetry: (() => void) | null;
  verified: StoredPlan | null;
  leaving: boolean;
  celebrated: Set<string>;
  ribbonSeen: boolean;
  /** Ready's Start: one state for the whole round trip, idle again whenever a new build begins. */
  start: StartState;
};

const STAGES = ['answers', 'complete', 'plan', 'schedule'] as const;
const pendingRows = (): BuildRow[] => STAGES.map(stage => ({ stage, status: 'pending' }));
const resumeModes: readonly EntryMode[] = ['resume-handoff', 'first-plan-recovery'];

/* ---------------- bootstrap ---------------- */

type Boot = { draft: OnboardingDraft; notes: DraftNotes; screen: OnboardingScreenV2; history: OnboardingScreenV2[] };

/** Loads the device draft and decides where the flow opens. Never rejects: a storage error is an empty draft. */
async function bootstrap(props: OnboardingV3Props): Promise<Boot> {
  const now = (props.now ?? (() => new Date()))();
  const route: RouteContext = { mode: props.mode, signedIn: !!props.account };
  let draft: OnboardingDraft;
  let notes: DraftNotes = {};
  if (!props.account || props.mode === 'fresh') {
    draft = (await props.drafts.load().catch(() => null)) ?? blankDraft(now);
  } else if (props.mode === 'signed-in-resume') {
    const device = await props.drafts.load().catch(() => null);
    draft = mergeResumeDraft(draftFromAccount(props.account, now), device);
    notes = notesFromAccount(props.account);
  } else {
    draft = draftFromAccount(props.account, now);
    notes = notesFromAccount(props.account);
    if (props.marker?.weekdays) draft = { ...draft, weekdays: [...props.marker.weekdays] };
  }
  // A signed-in account that never chose weekdays gets the spread; they are shown and can be moved on Week.
  const days = draft.preferences.trainingDaysPerWeek;
  if (!resumeModes.includes(props.mode) && days !== undefined && draft.weekdays?.length !== days) {
    draft = { ...draft, weekdays: spreadWeekdays(days, weekdayOf(now)) };
  }
  const state = { draft, notes };
  const screen = firstScreen(state, route, props.account ?? undefined);
  return { draft, notes, screen, history: rebuildHistory(screen, state, route) };
}

export function OnboardingV3(props: OnboardingV3Props) {
  const design = useLiveDesign();
  const [boot, setBoot] = useState<Boot | null>(null);
  useEffect(() => {
    let live = true;
    void bootstrap(props).then(result => { if (live) setBoot(result); });
    return () => { live = false; };
    // The flow opens once; a later prop change never re-routes it.
  }, []);
  return (
    <RefusalProvider>
      <View style={design ? [s.root, { backgroundColor: design.theme.paper }] : s.root}>
        {!design && <PageLight />}
        {boot ? <Run props={props} boot={boot} /> : null}
      </View>
    </RefusalProvider>
  );
}

/* ---------------- the running flow ---------------- */

function Run({ props, boot }: { props: OnboardingV3Props; boot: Boot }) {
  const design = useLiveDesign();
  const insets = useSafeAreaInsets();
  const { large } = useTextScale();
  const gate = useRefusal();
  const continuity = useContinuity();
  const [, bump] = useReducer((n: number) => n + 1, 0);
  const [today] = useState(() => (props.now ?? (() => new Date()))());
  const [features] = useState<OnboardingFeatures>(() => ({ ...DEFAULT_FEATURES, ...props.features }));
  const [recorder] = useState<FlowRecorder>(() => props.metrics ?? createFlowRecorder(boot.draft.metrics));
  const [S] = useState<RunState>(() => ({
    draft: boot.draft, notes: boot.notes, screen: boot.screen, history: boot.history, direction: 'forward',
    reps: 0, picked: null, weekHint: false, commitState: 'idle', rows: pendingRows(), exit: null, footerHeight: 0,
    frozen: resumeModes.includes(props.mode), started: false, runId: 0, nod: 0, lastRetry: null, verified: null,
    leaving: false, celebrated: new Set(), ribbonSeen: false, start: { status: 'idle' },
  }));
  const practice = usePracticeSet();
  const practiceDone = design ? practice.confirmed : S.reps === 3;
  const alive = useRef(true);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const titleRef = useRef<Text>(null);
  const route: RouteContext = { mode: props.mode, signedIn: !!props.account };
  const routeState = () => ({ draft: S.draft, notes: S.notes });

  /* ---- draft persistence ---- */

  function persistNow(): Promise<void> {
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    if (S.frozen) return Promise.resolve();
    return props.drafts.save({ ...S.draft, screen: S.screen, metrics: recorder.snapshot() }).catch(() => undefined);
  }
  function persistSoon() {
    if (S.frozen) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => { timer.current = null; void persistNow(); }, DRAFT_DEBOUNCE_MS);
  }
  const mutate = (change: (draft: OnboardingDraft) => OnboardingDraft) => { S.draft = change(S.draft); bump(); persistSoon(); };
  /** An answer from a screen control: applies it, and bumps the nod when it really landed (answerNod.ts). */
  const answer = (change: (draft: OnboardingDraft) => OnboardingDraft) => {
    const before = S.draft;
    const after = change(before);
    if (answerLanded(S.screen, before, after)) S.nod += 1;
    mutate(() => after);
  };

  useEffect(() => {
    alive.current = true;
    const subscription = AppState.addEventListener('change', state => { if (state !== 'active') void persistNow(); });
    return () => {
      alive.current = false;
      subscription.remove();
      void persistNow();
    };
  }, []);
  useEffect(() => { recorder.stepViewed(S.screen); }, [S.screen]);
  // VoiceOver focus moves to the new title one frame after the screen mounts, without waiting for the transition.
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const node = Platform.OS !== 'web' && titleRef.current ? findNodeHandle(titleRef.current) : null;
      if (node) AccessibilityInfo.setAccessibilityFocus(node);
    });
    return () => cancelAnimationFrame(frame);
  }, [S.screen]);
  useEffect(() => {
    if (S.screen === 'building' && !S.started) { S.started = true; S.frozen = true; void build(props.mode === 'resume-handoff' || props.mode === 'first-plan-recovery' ? props.mode : 'commit'); }
  }, []);

  /* ---- navigation ---- */

  function arrive(to: OnboardingScreenV2, direction: 'forward' | 'back') {
    S.direction = direction;
    S.screen = to;
    S.picked = null;
    S.weekHint = false;
    S.commitState = 'idle';
    bump();
  }

  function go(how: 'next' | 'skip') {
    const from = S.screen;
    const to = nextScreen(from, routeState(), route);
    if (to === 'exit') return;
    recorder.stepLeft(from, how);
    S.history = [...S.history, from];
    arrive(to, 'forward');
    // The screen is written once (so a kill resumes here); Building then freezes the draft for the commit.
    void persistNow();
    if (to === 'building' && !S.started) { S.started = true; S.frozen = true; void build('commit'); }
  }

  function goBack() {
    if (!canGoBack(S.history, S.screen)) return;
    const previous = S.history[S.history.length - 1];
    recorder.stepLeft(S.screen, 'back');
    if (S.screen === 'try') {
      if (design) practice.reset();
      else S.reps = 0;
    }
    S.history = S.history.slice(0, -1);
    arrive(previous, 'back');
    void persistNow();
  }

  function advance() {
    const from = S.screen;
    if (!isQuestionComplete(from, routeState())) return;
    if (from === 'try' && !practiceDone) return;
    Keyboard.dismiss();
    if (from === 'name') mutate(draft => ({ ...draft, answers: { ...draft.answers, name: (draft.answers.name ?? '').trim() } }));
    if (from === 'work-around') {
      // Continue saves the areas; a check answer survives only while something is still being worked around.
      const injury = S.draft.answers.injury;
      const detail = (injury?.areas.length ?? 0) > 0 || !!S.notes.injury?.trim();
      mutate(draft => ({ ...draft, answers: { ...draft.answers, injury: { areas: injury?.areas ?? [], worsening: detail ? injury?.worsening ?? null : null, skipped: false } } }));
    }
    go('next');
  }

  function skip() {
    const from = S.screen;
    if (from === 'body') mutate(draft => ({ ...draft, answers: { ...draft.answers, age: null, heightCm: null, weightKg: null } }));
    if (from === 'work-around') {
      const { injury: _dropped, ...rest } = S.notes;
      S.notes = rest;
      mutate(draft => ({ ...draft, answers: { ...draft.answers, injury: { areas: [], worsening: null, skipped: true } } }));
    }
    go('skip');
  }

  /* ---- per-screen actions ---- */

  function onRep() {
    if (S.reps >= 3) return;
    S.reps = (S.reps + 1) as Reps;
    if (S.reps === 3) { haptic('success'); AccessibilityInfo.announceForAccessibility(COPY.try.announcement); } else haptic('light');
    bump();
  }

  function onCell(day: Weekday) {
    const move = moveWorkoutDay(S.draft.weekdays ?? [], S.picked, day);
    if (move.refused) { S.weekHint = true; gate.refuse(); bump(); return; }
    if (!move.changed) return;
    haptic('selection');
    S.picked = move.picked;
    S.weekHint = false;
    if (move.picked !== null) AccessibilityInfo.announceForAccessibility(COPY.week.moving(WEEKDAY_LONG[move.picked - 1]));
    mutate(draft => ({ ...draft, weekdays: move.weekdays }));
  }

  async function stamp() {
    if (S.commitState === 'saving') return;
    S.commitState = 'saving';
    bump();
    try {
      await props.commitments.save(makeCommitment(S.draft.preferences.trainingDaysPerWeek ?? 3, today));
      if (!alive.current) return;
      S.commitState = 'saved';
      haptic('success');
    } catch {
      if (!alive.current) return;
      S.commitState = 'failed';
    }
    bump();
  }

  /* ---- building ---- */

  const ownName = () => (S.draft.answers.name ?? '').trim() || props.account?.profile.name?.trim() || '';

  async function catalog(): Promise<readonly Exercise[]> {
    if (props.exercises) return props.exercises;
    try { return props.resources ? (await props.resources.exercises()).items : []; } catch { return []; }
  }

  async function showReady(plan: StoredPlan, scheduled: boolean, starter: boolean) {
    const run = S.runId;
    const exercises = await catalog();
    if (!alive.current || S.runId !== run || !props.isCurrentSession()) return;
    const summary = readySummary({
      name: ownName(), plan, exercises, weekdays: S.draft.weekdays ?? null, scheduled, injury: S.draft.answers.injury,
    });
    S.exit = { kind: 'ready', plan, summary, starter };
    // One success haptic per plan per mount; the title carries the announcement.
    if (!S.celebrated.has(plan.id)) { S.celebrated.add(plan.id); haptic('success'); }
    arrive('ready', 'forward');
  }

  function showUnavailable(canRetry: boolean) {
    S.exit = { kind: 'unavailable', canRetry };
    arrive('ready', 'forward');
  }

  function onEvent(event: CommitEvent) {
    if (!alive.current) return;
    S.rows = S.rows.map(row => row.stage === event.stage
      ? { stage: row.stage, status: event.status, ...(event.error ? { error: event.error } : {}), ...(event.retry ? { retry: event.retry } : {}) }
      : row);
    S.lastRetry = event.retry ?? null;
    const label = COPY.building.rows[event.stage];
    if (event.status === 'failed') {
      haptic('error');
      AccessibilityInfo.announceForAccessibility(COPY.building.status(label, 'failed', errorCopy(event.error)));
    } else if (event.status === 'unknown') {
      haptic('warning');
      AccessibilityInfo.announceForAccessibility(COPY.building.status(label, 'unknown', COPY.building.unknown));
    } else if (event.stage === 'plan' && event.status === 'done' && S.verified) {
      AccessibilityInfo.announceForAccessibility(COPY.building.planBuilt);
    }
    bump();
  }

  /**
   * Runs the commit for how the flow was entered. `commit`: the full commit (a signed-in account that just
   * finished its questions). `resume-handoff`: whatever the marker says is left. `first-plan-recovery` and
   * `retry`: the plan and schedule stages only.
   */
  async function build(kind: 'commit' | 'resume-handoff' | 'first-plan-recovery' | 'retry') {
    const resources = props.resources, account = props.account;
    if (!resources || !account) return;
    const id = ++S.runId;
    const isCurrent = () => alive.current && S.runId === id && props.isCurrentSession();
    const newKey = props.newKey ?? commandKey;
    const weekdays: Weekday[] = [...(S.draft.weekdays ?? [])];
    const schedule = props.schedule ?? createScheduleAdapter(resources);
    const mark = (input: HandoffInput) => props.handoffs.save(account.accountId, input);
    const markCommand = ({ key, confirmation }: PlanRequest, unconfirmed?: true) =>
      mark({ stage: 'plan', weekdays, planCommand: { key, ...confirmation, unconfirmed } });
    let verifiedStarter = false;
    const handoff: CommitHandoff = {
      beforeComplete: () => mark({ stage: 'complete', weekdays }),
      beforePlan: command => markCommand(command),
      planUnconfirmed: command => markCommand(command, true),
      planVerified: async (plan, starter = false) => {
        S.verified = plan;
        verifiedStarter = starter;
        await mark({ stage: 'schedule', planId: plan.id, planRevision: plan.revision, weekdays, starter: starter || undefined });
      },
    };
    const shared = { resources, isCurrent, newKey, storedFirstPlanCommand: props.storedFirstPlanCommand, firstPlan: props.firstPlan, schedule, handoff };
    const canRetry = !!(props.storedFirstPlanCommand || props.firstPlan);

    S.verified = null;
    S.exit = null;
    S.start = { status: 'idle' };
    // A retry and the recovery from Today both start from a completed account: the first two rows are already true.
    S.rows = kind === 'retry' || kind === 'first-plan-recovery'
      ? [{ stage: 'answers', status: 'skipped' }, { stage: 'complete', status: 'skipped' }, { stage: 'plan', status: 'pending' }, { stage: 'schedule', status: 'pending' }]
      : pendingRows();
    if (S.screen !== 'building') arrive('building', 'forward'); else bump();

    /** Settles a finished plan outcome: the marker, then Ready or Unavailable. */
    const settle = async (outcome: PlanOutcome, plan: StoredPlan | null, scheduled: boolean, starter = verifiedStarter) => {
      if (!isCurrent()) return;
      if (outcome === 'created' && plan) {
        await mark({ stage: 'ready', outcome: 'created', planId: plan.id, planRevision: plan.revision,
          weekdays: scheduled ? weekdays : [], starter: starter || undefined }).catch(() => undefined);
        if (isCurrent()) await showReady(plan, scheduled, starter);
      } else {
        await mark({ stage: 'ready', outcome: 'unavailable', weekdays }).catch(() => undefined);
        if (isCurrent()) showUnavailable(outcome === 'unavailable' && canRetry);
      }
    };

    try {
      if (kind === 'commit') {
        const result = await commitOnboarding({
          ...shared, draft: S.draft, notes: S.notes, drafts: props.drafts, mode: 'new',
        }, onEvent);
        if (isCurrent()) props.onAccount?.(result.account);
        await settle(result.planOutcome, result.plan, result.schedule === 'done');
      } else if (kind === 'resume-handoff' && props.marker) {
        await resume(props.marker, shared, isCurrent, settle, newKey, schedule, weekdays, canRetry);
      } else {
        const result = await runFirstPlanOnly({ ...shared, weekdays }, onEvent);
        if (isCurrent()) props.onAccount?.(result.account);
        await settle(result.planOutcome, result.plan, result.schedule === 'done');
      }
    } catch (error) {
      if (!isCurrent()) return;
      if (error instanceof CommitStopped) {
        if (error.reason === 'unauthenticated') props.onUnauthenticated?.();
        else if (error.reason === 'already_set_up') {
          await Promise.all([props.drafts.clear().catch(() => undefined), props.handoffs.clear().catch(() => undefined)]);
          if (!isCurrent()) return;
          S.exit = { kind: 'existing', name: error.account?.profile.name?.trim() || ownName() };
          arrive('ready', 'forward');
        }
        return;
      }
      if (error instanceof ApiError && error.status === 401) { props.onUnauthenticated?.(); return; }
      // A read outside the commit's own stages (the plans list) failed: say so on the plan row, with a retry.
      S.rows = S.rows.map(row => row.stage === 'plan'
        ? { stage: 'plan', status: 'failed', ...(error instanceof ApiError ? { error } : {}), retry: () => { void build(kind); } }
        : row);
      haptic('error');
      bump();
    }
  }

  /** The marker's recovery (§11.4): replay the plan, adopt it, finish the schedule, or show Unavailable again. */
  async function resume(
    marker: HandoffMarker,
    shared: Omit<CommitInput, 'draft' | 'mode'>,
    isCurrent: () => boolean,
    settle: (outcome: PlanOutcome, plan: StoredPlan | null, scheduled: boolean, starter?: boolean) => Promise<void>,
    newKey: () => string,
    schedule: ScheduleTemplatePort,
    weekdays: Weekday[],
    canRetry: boolean,
  ) {
    const resources = shared.resources;
    const plans = (await resources.plans()).items;
    if (!isCurrent()) return;
    const action = resolveHandoffResume(marker, plans);
    const plan = markedPlan(marker, plans);
    const starter = !!marker.starter && marker.planRevision === plan?.revision;
    switch (action) {
      case 'exit-today':
        await props.handoffs.clear().catch(() => undefined);
        if (isCurrent()) props.onDone({ plan: null, next: 'today' });
        return;
      case 'unavailable':
        if (alive.current) showUnavailable(canRetry);
        return;
      case 'adopt':
        if (plan) await showReady(plan, (marker.weekdays?.length ?? 0) > 0, starter);
        return;
      case 'schedule-then-ready': {
        if (!plan) return;
        S.rows = S.rows.map(row => row.stage === 'schedule' || row.stage === 'plan' ? row : { ...row, status: 'skipped' });
        const done = await runScheduleOnly({ resources, isCurrent, newKey, schedule, plan, weekdays: marker.weekdays ?? weekdays }, onEvent);
        await settle('created', plan, done === 'done', starter);
        return;
      }
      case 'replay-plan': {
        const resumePlan = marker.planCommand
          ? { key: marker.planCommand.key, unconfirmed: marker.planCommand.unconfirmed,
            confirmation: captureFirstPlanConfirmation({ profileRevision: marker.planCommand.profileRevision, preferencesRevision: marker.planCommand.preferencesRevision }) }
          : undefined;
        const result = await commitOnboarding({ ...shared, draft: S.draft, notes: S.notes, drafts: props.drafts, mode: 'resume', resumePlan }, onEvent);
        if (isCurrent()) props.onAccount?.(result.account);
        await settle(result.planOutcome, result.plan, result.schedule === 'done');
        return;
      }
    }
  }

  /** Edit answers: abandon the run, unfreeze the draft and return to Week with Back rebuilt. */
  function editAnswers() {
    S.runId += 1;
    const pending = S.lastRetry;
    S.lastRetry = null;
    pending?.();
    S.frozen = false;
    S.started = false;
    S.rows = pendingRows();
    S.history = rebuildHistory('week', routeState(), route);
    arrive('week', 'back');
    void persistNow();
  }

  function retryPlan() {
    if (S.leaving || S.exit?.kind !== 'unavailable' || !S.exit.canRetry || !alive.current || !props.isCurrentSession()) return;
    void build('retry');
  }

  function leave(next: 'today' | 'create-plan') {
    if (!S.exit || S.leaving || S.start.status === 'pending' || !alive.current || !props.isCurrentSession()) return;
    if (next === 'create-plan' && S.exit.kind !== 'unavailable') return;
    S.leaving = true;
    const plan = S.exit.kind === 'ready' ? S.exit.plan : null;
    recorder.flowFinished();
    void props.handoffs.clear().catch(() => undefined).then(() => {
      if (!alive.current || !props.isCurrentSession()) return;
      if (next === 'create-plan' && design && props.onCreatePlan) props.onCreatePlan();
      else props.onDone({ plan, next });
    });
  }

  /**
   * Ready's "Start my first workout" (D5 §3.3). The marker is cleared before the command, so a relaunch after the
   * tap lands on Today. The same key repeats after an unknown result and a new key follows a definite failure.
   */
  async function startFirstWorkout() {
    const exit = S.exit, port = props.firstWorkout;
    if (S.leaving || !alive.current || !props.isCurrentSession() || exit?.kind !== 'ready' || !port || !port.canStart(exit.plan)) return;
    if (S.start.status === 'pending' || S.start.status === 'conflict') return;
    const key = S.start.status === 'unknown' ? S.start.key : (props.newKey ?? commandKey)();
    const run = S.runId;
    S.start = { status: 'pending', key };
    bump();
    await props.handoffs.clear().catch(() => undefined);
    if (!alive.current || S.runId !== run || !props.isCurrentSession()) return;
    let session: StoredWorkoutSession;
    try {
      session = await port.start(exit.plan, key);
    } catch (error) {
      if (!alive.current || S.runId !== run || !props.isCurrentSession()) return;
      const next = startFailure(error, key);
      if (next === 'unauthenticated') { props.onUnauthenticated?.(); return; }
      S.start = next;
      bump();
      haptic(next.status === 'unknown' ? 'warning' : 'error');
      const status = startStatus(next);
      if (status) AccessibilityInfo.announceForAccessibility(status.message);
      return;
    }
    if (!alive.current || S.runId !== run || !props.isCurrentSession()) return;
    // The workout's plan-name line grows from Ready's head row. The capture never throws and gives up after 250 ms.
    await continuity.capture(`today-workout:${exit.plan.id}`);
    if (!alive.current || S.runId !== run || !props.isCurrentSession()) return;
    recorder.flowFinished();
    props.onDone({ plan: exit.plan, next: 'start-workout', session });
  }

  /** Building's Back to Today (recovery from Today). The marker stays: Build my plan replays its key. */
  function abandonToToday() {
    S.runId += 1; // drop any late result
    recorder.stepLeft('building', 'back');
    props.onDone({ plan: null, next: 'today' });
  }

  /* ---- what each screen shows ---- */

  const screen = S.screen;
  const complete = isQuestionComplete(screen, routeState());
  const name = (S.draft.answers.name ?? '').trim();
  const ctx: ScreenCtx = {
    draft: S.draft, notes: S.notes, name, today, locale: props.locale,
    setAnswers: patch => answer(draft => ({ ...draft, answers: { ...draft.answers, ...patch } })),
    setPrefs: patch => answer(draft => ({ ...draft, preferences: { ...draft.preferences, ...patch } })),
    setNotes: patch => { S.notes = { ...S.notes, ...patch }; bump(); },
    setWeekdays: days => mutate(draft => ({ ...draft, weekdays: days })),
    advance,
  };

  function stageFor(step: OnboardingScreenV2): { size: StageSize; movement: StageMovement; drive: StageDrive; sun: boolean; ribbon: StageRibbon | null } {
    const still: StageDrive = { kind: 'still' };
    const quiet = large ? 'hidden' : 'compact';
    const ribbon = (days?: number, minutes?: number): StageRibbon => ({
      weekdays: S.draft.weekdays ?? [], today: weekdayOf(today), days, minutes, play: !S.ribbonSeen,
    });
    switch (step) {
      case 'welcome': return { size: 'hero', movement: 'squat', drive: { kind: 'once', startDelayMs: WELCOME_REP_DELAY_MS, token: 0 }, sun: false, ribbon: null };
      case 'try': return {
        size: 'hero', movement: 'squat', sun: false, ribbon: null,
        drive: design && practice.confirmed ? { kind: 'celebrate' } : { kind: 'reps', reps: S.reps },
      };
      case 'name': case 'goals': case 'experience': return { size: 'compact', movement: 'stand', drive: still, sun: false, ribbon: null };
      case 'equipment': return { size: 'compact', movement: 'hinge', drive: { kind: 'once', startDelayMs: motionDuration.base, token: 1 }, sun: false, ribbon: ribbon() };
      case 'days': return { size: 'compact', movement: 'stand', drive: still, sun: false, ribbon: ribbon(S.draft.preferences.trainingDaysPerWeek) };
      case 'length': return { size: 'compact', movement: 'stand', drive: still, sun: false, ribbon: ribbon(S.draft.preferences.trainingDaysPerWeek, S.draft.preferences.sessionMinutes) };
      case 'body': case 'work-around': case 'week': case 'commit': return { size: quiet, movement: 'stand', drive: still, sun: false, ribbon: null };
      case 'building': return { size: 'building', movement: 'squat', drive: { kind: 'loop' }, sun: false, ribbon: null };
      case 'ready': {
        const verified = S.exit?.kind === 'ready';
        return { size: 'hero', movement: verified ? 'squat' : 'stand', drive: verified ? { kind: 'celebrate' } : still, sun: verified, ribbon: null };
      }
      default: return { size: 'hidden', movement: 'stand', drive: still, sun: false, ribbon: null };
    }
  }

  function footerFor(): { primary?: FooterAction; secondary?: FooterAction } {
    const cont = (label: string = COPY.nav.continue, testID = 'a-continue'): FooterAction => ({ label, testID, onPress: advance, disabled: !complete });
    const skipAction: FooterAction = { label: COPY.nav.skip, testID: 'a-skip', onPress: skip };
    switch (screen) {
      case 'welcome':
        return {
          primary: { label: COPY.welcome.start, testID: 'a-start', onPress: advance },
          ...(props.onSignInInstead ? { secondary: { label: COPY.welcome.signIn, testID: 'a-sign-in', onPress: () => { void persistNow(); props.onSignInInstead?.(); } } } : {}),
        };
      case 'try': {
        if (practiceDone) return { primary: cont() };
        if (design && practice.typing) return {};
        const secondary = { label: COPY.try.skip, testID: 'a-skip', onPress: skip };
        return design ? { primary: { label: TC.confirm, testID: 'a-practice-confirm', onPress: practice.confirm }, secondary }
          : { secondary };
      }
      case 'body': case 'work-around': return { primary: cont(), secondary: skipAction };
      case 'name': case 'goals': case 'experience': case 'equipment': case 'days': case 'length':
      case 'work-around-check': case 'work-around-pause':
        return { primary: cont() };
      case 'week': return { primary: cont(COPY.week.confirm, 'a-week-confirm') };
      case 'commit':
        if (S.commitState === 'saved') return { primary: cont(props.account ? COPY.commit.buildPlan : COPY.commit.savePlan) };
        if (S.commitState === 'failed') return { primary: cont(COPY.commit.continue) };
        return {
          primary: { label: COPY.commit.in, testID: 'a-commit', onPress: () => { void stamp(); }, busy: S.commitState === 'saving' },
          secondary: { label: COPY.commit.notNow, testID: 'a-skip', onPress: skip },
        };
      case 'ready': {
        const exit = S.exit;
        if (exit?.kind === 'unavailable' && exit.canRetry) {
          return {
            primary: { label: COPY.unavailable.retry, testID: 'a-plan-retry', onPress: retryPlan },
            secondary: { label: COPY.unavailable.make, testID: 'a-make-plan', onPress: () => leave('create-plan') },
          };
        }
        if (exit?.kind === 'unavailable') {
          return {
            primary: { label: COPY.unavailable.make, testID: 'a-make-plan', onPress: () => leave('create-plan') },
            secondary: { label: COPY.unavailable.today, testID: 'a-go-today', onPress: () => leave('today') },
          };
        }
        if (exit?.kind === 'ready') {
          const act = (action: ReadyAction): FooterAction => ({
            label: action.label, testID: action.testID,
            onPress: action.id === 'start' ? () => { void startFirstWorkout(); } : () => leave('today'),
            ...(action.disabled ? { disabled: true } : {}), ...(action.busy ? { busy: true } : {}),
          });
          const actions = readyStartActions(!!props.firstWorkout?.canStart(exit.plan), S.start);
          return { primary: act(actions.primary), ...(actions.secondary ? { secondary: act(actions.secondary) } : {}) };
        }
        return { primary: { label: COPY.ready.today, testID: 'a-go-today', onPress: () => leave('today') } };
      }
      default: return {};
    }
  }

  function renderScreen(key: string): ReactNode {
    const entering = key === screen;
    const own: ScreenCtx = { ...ctx, titleRef: entering ? titleRef : undefined };
    switch (key as OnboardingScreenV2) {
      case 'welcome': return <WelcomeScreen titleRef={own.titleRef} />;
      case 'try': return design
        ? <Practice theme={design.theme} practice={practice} titleRef={own.titleRef} />
        : <TryScreen reps={S.reps} onRep={onRep} titleRef={own.titleRef} />;
      case 'name': return <NameScreen ctx={own} />;
      case 'goals': return <GoalsScreen ctx={own} />;
      case 'experience': return <ExperienceScreen ctx={own} />;
      case 'equipment': return <EquipmentScreen ctx={own} />;
      case 'days': return <DaysScreen ctx={own} />;
      case 'length': return <LengthScreen ctx={own} />;
      case 'body': return <BodyScreen ctx={own} />;
      case 'work-around': return <WorkAroundScreen ctx={own} />;
      case 'work-around-check': return <CheckScreen ctx={own} />;
      case 'work-around-pause': return <PauseScreen ctx={own} />;
      case 'week': return <WeekScreen ctx={own} minutes={S.draft.preferences.sessionMinutes ?? 35} picked={S.picked} hint={S.weekHint} onCell={onCell} />;
      case 'commit': return <CommitScreen ctx={own} state={S.commitState} days={S.draft.preferences.trainingDaysPerWeek ?? 3} />;
      case 'building': return <BuildingScreen ctx={own} rows={S.rows} onEditAnswers={resumeModes.includes(props.mode) ? undefined : editAnswers} />;
      case 'ready': {
        const exit = S.exit;
        if (!exit) return null;
        const displayName = exit.kind === 'existing' ? exit.name : ownName();
        const view: ExitView = exit.kind === 'ready'
          ? { kind: 'ready', summary: exit.summary, starter: exit.starter, unfold: features.readyHingeUnfold, start: S.start }
          : exit.kind === 'unavailable' ? { kind: 'unavailable', canRetry: exit.canRetry } : { kind: 'existing' };
        return (
          <ReadyScreen view={view} name={displayName} titleRef={own.titleRef}
            onToday={exit.kind === 'unavailable' && exit.canRetry ? () => leave('today') : undefined} />
        );
      }
      default: return null;
    }
  }

  const stage = stageFor(screen);
  const footer = footerFor();
  useEffect(() => { if (stage.ribbon) S.ribbonSeen = true; });

  if (screen === 'save') {
    return (
      <View testID="a-onboarding" style={s.fill}>
        {props.renderSave?.({ onBack: goBack, prefillName: name || undefined })}
      </View>
    );
  }
  const showBack = canGoBack(S.history, screen);
  // Opened from Today: Building can be left while nothing is running (a failed or unconfirmed row would be a dead end).
  const recoveryBack = !!props.backToToday && screen === 'building' && !S.rows.some(row => row.status === 'running');
  const back = recoveryBack ? COPY.nav.today : showBack ? COPY.nav.back : undefined;
  const onBack = recoveryBack ? abandonToToday : goBack;
  return (
    <KeyboardAvoidingView testID="a-onboarding" style={s.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      onAccessibilityEscape={() => { if (recoveryBack) abandonToToday(); else if (canGoBack(S.history, S.screen)) goBack(); }}>
      {design ? (
        <Frame theme={design.theme} screen={screen} direction={S.direction} back={back} onBack={onBack}
          actions={footer} render={renderScreen} practice={practice}
          art={step => <LiveStage design={design} screen={step} {...(step === screen ? stage : stageFor(step))}
            paused={step !== screen} rows={S.rows} features={features} />} />
      ) : (
        <>
          <View style={{ paddingTop: insets.top + L.frame.navGap }}>
            <Nav back={back} onBack={onBack} />
            {stepPosition(screen) ? <Gutter><StepCounter screen={screen} /></Gutter> : null}
          </View>
          <Gutter>
            <Stage size={stage.size} movement={stage.movement} drive={stage.drive} sun={stage.sun} ribbon={stage.ribbon} features={features} nod={S.nod} />
          </Gutter>
          <View style={s.fill}>
            <StepTransition stepKey={screen} direction={S.direction} render={renderScreen} bottomInset={S.footerHeight} />
          </View>
          <AnchoredFooter primary={footer.primary} secondary={footer.secondary}
            onLayoutHeight={height => { if (Math.abs(height - S.footerHeight) > 0.5) { S.footerHeight = height; bump(); } }} />
        </>
      )}
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: t.color.canvas },
  fill: { flex: 1 },
});
