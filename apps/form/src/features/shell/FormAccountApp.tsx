// Account-backed Form shell: session restore, sign-in, onboarding, account/plans/cues/access and external slots.
// All state comes from the server through FormResources; nothing here grants access or invents success.
//
// Session isolation: every sign-in, restore and sign-out starts a new session epoch. Each async operation captures
// its actor (epoch + account) before it starts and rechecks it before EVERY state commit, error, navigation and retry.
// Obsolete responses are ignored, and an unknown result from an earlier session is never replayed under a new token.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState, Pressable, StyleSheet, View } from 'react-native';
import { ApiError, commandKey } from '../../api/client';
import type {
  Account, Capabilities, Entitlements, Exercise, Plan, Preferences, Profile, SourcePlan, StoredPlan, StoredWorkoutSession,
} from '../../api/domain';
import { decodePlan } from '../../api/trainingCodec';
import type { AccountSettings } from '../../api/settings';
import type { AuthAttemptGuard } from '../../api/transport';
import type { TeardownReason } from '../../voice-coaching/contracts';
import type { LifecycleHostSession } from '../../integration/lifecycleSession';
import { captureAccountSession } from '../../integration/accountSession';
import { captureAccountSecuritySession } from '../../integration/accountSecuritySession';
import { createContextConfirmation } from '../../integration/contextConfirmation';
import { createSavedFirstPlanDestination } from '../../integration/savedFirstPlanDestination';
import { captureSharedVoiceScope, type SharedVoiceScope } from '../../integration/sharedVoice';
import { FormSpeechAdapter } from '../../native/speech';
import { AccountScreen, AccessScreen, type AccountRowId } from '../account/AccountScreens';
import { ShellEditSheets, type ShellEditTarget } from '../account/EditSheets';
import { AuthFlow } from '../auth/AuthFlow';
import type {
  AccountSecuritySlotContext, FeatureSlotContext, FormAccountAppProps, HomeSlotContext, SaveResult, SessionAction, SessionPhase, SettingsEditTarget, SettingsSlotContext, SourcePlanDetailSlotContext, SpeechPort,
} from '../contract';
import { CuesScreen } from '../cues/CuesScreen';
import { MovementLibraryScreen } from '../movements/MovementLibraryScreen';
import { OnboardingFlow } from '../onboarding/OnboardingFlow';
import { isOnboardingV3Enabled as isV3Enabled } from '../onboarding/v3/flags';
import type { OnboardingLaunch } from '../onboarding/v3/launch';
import type { OnboardingDone } from '../onboarding/v3/OnboardingV3';
import { PlanEditScreen, PlansScreen } from '../plans/PlansScreens';
import { createScheduleController, type AcknowledgedChange, type ScheduleController } from '../schedule/controller';
import { deviceCivilToday, deviceZone } from '../schedule/dates';
import { showScheduleReceipt } from '../schedule/toasts';
import { asApiError, guardedSave } from '../shared/commands';
import { COPY, errorCopy, movementWord, setWord } from '../shared/copy';
import { DockReporterProvider, FocusReturnProvider, HomeCoveredProvider, createFocusReturn, toastBottomOffset, useFocusReturn } from '../shared/shellChrome';
import { L, t, variantTheme } from '../shared/tokens';
import {
  Art, FoundationProvider, Gutter, MetaLine, Nav, Notice, PrimaryAction, Screen, Section, Spinner, Subtitle, Title, Txt, Wordmark,
  useToast,
} from '../shared/ui';
import { HomeLayer, RETAINED_ROUTES, RouteLayer, defaultBack, routeIdentity } from './ShellLayers';

/**
 * The v3 onboarding entry points. They are required the first time a build with v3 on needs them, so a build with v3
 * off never evaluates the v3 modules and the shell's module graph is the one it always had.
 */
const v3Onboarding = (): typeof import('../onboarding/v3/OnboardingEntry') => require('../onboarding/v3/OnboardingEntry');
const isOnboardingV3Enabled = () => isV3Enabled(!!variantTheme);

type Route = { back?: string } & (
  | { name: 'home' }
  | { name: 'account' }
  | { name: 'plans'; back: string }
  | { name: 'plan-edit'; planId: string | null; verifiedPlan?: Plan }
  | { name: 'source-plan-detail'; context: SourcePlanDetailSlotContext; render: NonNullable<FormAccountAppProps['renderSourcePlanDetail']> }
  | { name: 'cues-index'; back: string }
  | { name: 'cues'; exerciseId: string; back: string }
  | { name: 'access' }
  | { name: 'settings' }
  | { name: 'account-security'; admission: ReturnType<typeof captureAccountSecuritySession>; context: AccountSecuritySlotContext;
      render: NonNullable<FormAccountAppProps['renderAccountSecurity']> }
  | { name: 'membership' | 'health'; context: FeatureSlotContext; render: NonNullable<FormAccountAppProps['renderMembership']> }
  | { name: 'body' }
  | { name: 'community' }
  | { name: 'activity' }
  | { name: 'context-confirmation' }
  | { name: 'feature-requests' });

type Data = {
  account: Account | null;
  entitlements: Entitlements | null;
  settings: AccountSettings | null;
  plans: StoredPlan[];
  exercises: Exercise[];
  plansError: string | null;
  /** True once a plans read has succeeded for this account (an empty list is then a fact, not "not loaded yet"). */
  plansLoaded: boolean;
};
const EMPTY: Data = { account: null, entitlements: null, settings: null, plans: [], exercises: [], plansError: null, plansLoaded: false };

/** The session an async operation started in. accountId is null before the account is known. */
type Actor = { epoch: number; accountId: string | null };
type AuthTransition = {
  starting: boolean;
  completed: boolean;
  invalidated: { epoch: number; auth: AuthAttemptGuard } | null;
};

const sessionChanged = (originalEffectUnknown = false) => new ApiError(409, 'session_changed',
  'The account session changed. Check the original account before repeating a change.', false, originalEffectUnknown);

export function FormAccountApp(props: FormAccountAppProps) {
  const { resources, appMode, onSnapshot } = props;
  const [phase, setPhase] = useState<SessionPhase>('restoring');
  const [capabilities, setCapabilities] = useState<Capabilities | null>(null);
  const [data, setData] = useState<Data>(EMPTY);
  const [routes, setRoutes] = useState<Route[]>([{ name: 'home' }]);
  const [notice, setNotice] = useState<string | null>(null);
  const [closureStatus, setClosureStatus] = useState<ReturnType<LifecycleHostSession['recovery']>>(null);
  useEffect(() => () => closureStatus?.dispose(), [closureStatus]);
  const recoveryKey = useRef<string | null>(null);
  const [recoveryRoute, setRecoveryRoute] = useState<{ sessionKey: string; isCurrent(): boolean; onBack(): void } | null>(null);
  const [fatal, setFatal] = useState<string | null>(null);
  /** The Settings-row editor currently open over the shell; `session` fences it to the session that opened it. */
  const [editSheet, setEditSheet] = useState<{ target: ShellEditTarget; session: string } | null>(null);
  /** Height of the visible screen's bottom dock (workout controls); a bottom toast clears it. */
  const [dock, setDock] = useState<number | null>(null);
  const reportDock = useCallback((height: number | null) => setDock(previous => (previous === height ? previous : height)), []);
  /** Height of a full-screen flow's anchored footer (onboarding Continue) above the safe area; bottom toasts clear it. */
  const [flowDock, setFlowDock] = useState<number | null>(null);
  const reportFlowDock = useCallback((height: number | null) => setFlowDock(previous => (previous === height ? previous : height)), []);
  const focusReturn = useMemo(createFocusReturn, []);
  const latest = useRef(data);
  latest.current = data;
  /** v3 onboarding only: where `loadAccount` sent this account (resume answers, or resume a first-plan handoff). */
  const onboardingLaunch = useRef<OnboardingLaunch | null>(null);
  /** v3 only: the workout Ready already started, handed to Home once (`generation` is the session that started it). */
  const firstWorkout = useRef<{ session: StoredWorkoutSession; generation: string } | null>(null);
  /** v3 only: the flow was opened from Today, so Building offers Back to Today. */
  const backToToday = useRef(false);
  /** One Build my plan launch at a time. */
  const recoveryFlight = useRef(false);

  /* ---------------- session epoch and actor guard ---------------- */

  const epochRef = useRef(0);
  const authTransition = useRef<AuthTransition | null>(null);
  const loadingAccount = useRef<{ resources: typeof resources; epoch: number; guard: AuthAttemptGuard } | null>(null);
  const [shellGeneration] = useState(commandKey);
  const mounted = useRef(true);
  const heldVoiceScope = useRef<SharedVoiceScope | null>(null);
  const voiceExitObserver = useRef(props.onBeforeVoiceExit);
  voiceExitObserver.current = props.onBeforeVoiceExit;
  const notifyVoiceExit = useCallback((scope: SharedVoiceScope | null, reason: TeardownReason) => {
    if (!scope) return;
    try { voiceExitObserver.current?.({ scope, reason }); } catch { /* A stop observer cannot block the admitted shell transition. */ }
  }, []);
  const expireVoiceScope = useCallback((reason: TeardownReason) => {
    const original = heldVoiceScope.current;
    notifyVoiceExit(original, reason);
    if (heldVoiceScope.current === original) heldVoiceScope.current = null;
  }, [notifyVoiceExit]);
  useEffect(() => {
    mounted.current = true;
    return () => { expireVoiceScope('navigation'); mounted.current = false; epochRef.current += 1; };
  }, [expireVoiceScope]);
  const actor = useCallback((): Actor => ({ epoch: epochRef.current, accountId: latest.current.account?.accountId ?? null }), []);
  const isCurrent = useCallback((who: Actor) => mounted.current && epochRef.current === who.epoch, []);
  /** Functional data update applied only while the same session and the same account are still shown. */
  const commitFor = useCallback((who: Actor, fn: (d: Data) => Data) => {
    if (!isCurrent(who)) return;
    setData((d) => (isCurrent(who) && d.account && d.account.accountId === who.accountId ? fn(d) : d));
  }, [isCurrent]);
  /** Binds a callback (child screen, slot ctx, navigation) to the session it was rendered in. */
  const bind = useCallback(<A extends unknown[]>(who: Actor, fn: (...args: A) => void) =>
    (...args: A) => { if (isCurrent(who)) fn(...args); }, [isCurrent]);

  const renderedEpoch = epochRef.current;
  const currentResources = useRef(resources);
  currentResources.current = resources;
  const editPort = useRef({ callback: props.openEdit, generation: 0 });
  if (editPort.current.callback !== props.openEdit) {
    editPort.current = { callback: props.openEdit, generation: editPort.current.generation + 1 };
  }
  const accountRenderers = useRef({ security: props.renderAccountSecurity, membership: props.renderMembership, health: props.renderHealth,
    generations: { security: 0, membership: 0, health: 0 } });
  if (accountRenderers.current.security !== props.renderAccountSecurity ||
    accountRenderers.current.membership !== props.renderMembership || accountRenderers.current.health !== props.renderHealth) {
    const previous = accountRenderers.current;
    accountRenderers.current = { security: props.renderAccountSecurity, membership: props.renderMembership, health: props.renderHealth,
      generations: {
        security: previous.generations.security + Number(previous.security !== props.renderAccountSecurity),
        membership: previous.generations.membership + Number(previous.membership !== props.renderMembership),
        health: previous.generations.health + Number(previous.health !== props.renderHealth),
      } };
  }
  const activeRoutes = useRef(routes);
  activeRoutes.current = routes;
  const securityAdmission = useRef<ReturnType<typeof captureAccountSecuritySession> | null>(null);
  const transitionRoutes = useCallback((next: Route[], current: () => boolean = () => true) => {
    if (!current()) return;
    const previous = activeRoutes.current[activeRoutes.current.length - 1];
    if (previous !== next[next.length - 1]) notifyVoiceExit(heldVoiceScope.current, 'navigation');
    if (!current()) return;
    // Expire the departing admission before React can defer the route state commit.
    activeRoutes.current = next;
    if (previous !== next[next.length - 1]) {
      if (previous.name === 'membership' || previous.name === 'health') previous.context.isCurrentSession();
      if (previous.name === 'account-security') { previous.admission.dispose(); securityAdmission.current = null; }
    }
    setRoutes(r => current() ? next : r);
  }, [notifyVoiceExit]);
  const retainedSecurity = securityAdmission.current;
  if (retainedSecurity && (!routes.some(route => route.name === 'account-security' && route.admission === retainedSecurity) ||
    !retainedSecurity.isCurrentSession())) {
    retainedSecurity.dispose(); securityAdmission.current = null;
  }
  useEffect(() => () => { securityAdmission.current?.dispose(); securityAdmission.current = null; }, []);
  const sourceRenderer = useRef(props.renderSourcePlanDetail);
  sourceRenderer.current = props.renderSourcePlanDetail;
  const sourcePresentation = useRef({ detail: props.renderSourcePlanDetail, training: props.renderSourceTraining,
    home: props.renderHome, generation: 0 });
  if (sourcePresentation.current.detail !== props.renderSourcePlanDetail ||
    sourcePresentation.current.training !== props.renderSourceTraining || sourcePresentation.current.home !== props.renderHome) {
    sourcePresentation.current = { detail: props.renderSourcePlanDetail, training: props.renderSourceTraining,
      home: props.renderHome, generation: sourcePresentation.current.generation + 1 };
  }
  const presentationGeneration = sourcePresentation.current.generation;
  const accountAuth = useRef<{ resources: FormAccountAppProps['resources']; guard: AuthAttemptGuard } | null>(null);
  const accountSession = useMemo(() => {
    const accountId = data.account?.accountId;
    if (!accountId || accountAuth.current?.resources !== resources) return null;
    const originalAuth = accountAuth.current.guard;
    const captured = captureAccountSession(resources, {
      accountId, sessionGeneration: `${shellGeneration}:${renderedEpoch}`,
      isCurrentSession: () => mounted.current && currentResources.current === resources &&
        epochRef.current === renderedEpoch && latest.current.account?.accountId === accountId,
    }, originalAuth);
    return Object.freeze({ ...captured, commandSession: Object.freeze({
      accountId, sessionGeneration: captured.sessionGeneration, resources, originalAuth,
      isCurrentSession: captured.isCurrentSession,
    }) });
  }, [resources, data.account?.accountId, renderedEpoch, shellGeneration]);
  const sourceTrainingOwner = useRef<{
    session: NonNullable<typeof accountSession>;
    presentationGeneration: number;
    selectPlan: (plan: SourcePlan) => boolean;
  } | null>(null);
  const registerSourceTraining = useMemo<HomeSlotContext['registerSourceTraining']>(() => {
    const session = accountSession;
    if (!session || !props.renderHome || !props.renderSourceTraining) return undefined;
    return selectPlan => {
      if (!session.isCurrentSession() || sourcePresentation.current.generation !== presentationGeneration) return () => {};
      const owner = { session, presentationGeneration, selectPlan };
      sourceTrainingOwner.current = owner;
      return () => { if (sourceTrainingOwner.current === owner) sourceTrainingOwner.current = null; };
    };
  }, [accountSession, presentationGeneration, props.renderHome, props.renderSourceTraining]);
  const contextConfirmation = useRef<{
    session: NonNullable<typeof accountSession>;
    editGeneration: number;
    confirmation: ReturnType<typeof createContextConfirmation>;
  } | null>(null);
  if (contextConfirmation.current && contextConfirmation.current.editGeneration !== editPort.current.generation) {
    const retained = contextConfirmation.current, state = retained.confirmation.snapshot();
    if (state.status === 'ready' || state.status === 'loading') retained.confirmation.cancel();
  }
  useEffect(() => () => {
    const retained = contextConfirmation.current;
    if (retained && retained.session === accountSession) {
      retained.confirmation.dispose();
      contextConfirmation.current = null;
    }
  }, [accountSession]);
  const commandOwner = useMemo(() => {
    if (!accountSession || !props.commandOwnerForSession) return null;
    try { return props.commandOwnerForSession(accountSession.commandSession); } catch { return null; }
  }, [accountSession, props.commandOwnerForSession]);
  const voiceScope = useMemo<SharedVoiceScope | null>(() => {
    const accountId = data.account?.accountId;
    if (!accountId) return null;
    return captureSharedVoiceScope(resources.api,
      { accountId, accountEpoch: renderedEpoch, authSessionId: `${shellGeneration}:${renderedEpoch}` },
      () => !!accountSession?.isCurrentSession());
  }, [resources, data.account?.accountId, renderedEpoch, shellGeneration, accountSession]);
  if (voiceScope && accountSession?.isCurrentSession()) heldVoiceScope.current = voiceScope;
  const speech = useMemo<SpeechPort>(() => props.scopedSpeech ? props.scopedSpeech(voiceScope)
    : props.speech ? props.speech() : new FormSpeechAdapter(), [props.scopedSpeech, props.speech, voiceScope]);
  useEffect(() => () => { void speech.dispose().catch(() => {}); }, [speech]);

  useEffect(() => {
    onSnapshot?.({ phase, account: data.account, entitlements: data.entitlements, capabilities });
  }, [phase, data.account, data.entitlements, capabilities, onSnapshot]);

  /* ---------------- session ---------------- */

  /** Ends the current session in the shell: new epoch, every account cache cleared, sign-in shown. */
  const signedOut = useCallback((message: string | null) => {
    if (!mounted.current) return;
    expireVoiceScope('account_changed');
    epochRef.current += 1;
    latest.current = EMPTY;
    onboardingLaunch.current = null;
    firstWorkout.current = null; backToToday.current = false;
    setData(EMPTY);
    transitionRoutes([{ name: 'home' }]);
    setClosureStatus(null);
    recoveryKey.current = null;
    setRecoveryRoute(null);
    setNotice(message);
    setPhase('signed-out');
  }, [transitionRoutes, expireVoiceScope]);

  /* ---------------- schedule (one controller per account session) ---------------- */

  const scheduleController = useMemo<ScheduleController | null>(() => accountSession ? createScheduleController({
    resources: accountSession.resources, isCurrent: accountSession.isCurrentSession,
    onUnauthenticated: () => { if (accountSession.isCurrentSession()) signedOut(COPY.signedOut); },
    newKey: commandKey, zone: deviceZone, today: () => deviceCivilToday(),
  }) : null, [accountSession, signedOut]);
  useEffect(() => () => scheduleController?.dispose(), [scheduleController]);
  useEffect(() => { if (phase === 'ready') void scheduleController?.refresh(); }, [phase, scheduleController]);
  // Plan names and archival change what the week resolves to.
  useEffect(() => { if (phase === 'ready') void scheduleController?.refresh(); }, [data.plans]);
  useEffect(() => {
    if (phase !== 'ready' || !scheduleController) return;
    const subscription = AppState.addEventListener('change', state => { if (state === 'active') void scheduleController.refresh(); });
    return () => subscription.remove();
  }, [phase, scheduleController]);

  useEffect(() => {
    const subscription = resources.api.subscribeAuthChanges(source => {
      if (!mounted.current || currentResources.current !== resources) return;
      if (recoveryKey.current !== null) {
        recoveryKey.current = null;
        setRecoveryRoute(null);
      }
      // A startup 401 invalidates the session before secure storage settles. The
      // sibling read can fail first, and there is no installed account to evict yet.
      const loading = loadingAccount.current;
      if (loading?.resources === resources && loading.epoch === epochRef.current && !loading.guard.isCurrent()) {
        signedOut(COPY.signedOut);
        return;
      }
      if (!latest.current.account || accountAuth.current?.resources !== resources || accountAuth.current.guard.isCurrent()) return;
      const security = securityAdmission.current;
      if (security && source === security.credentials.replacementGuard && security.isCurrentSession()) return;
      const transition = authTransition.current;
      // Our revocation intent must retain its uncertain-result retry; only its initial synchronous notification is exempt.
      if (transition?.starting) return;
      signedOut(COPY.signedOut);
      if (transition) transition.invalidated = { epoch: epochRef.current, auth: resources.api.captureAuthContext() };
    });
    return () => subscription.remove();
  }, [resources, signedOut]);

  const runAuthTransition = useCallback(async (transition: AuthTransition, work: () => Promise<SaveResult<null>>) => {
    authTransition.current = transition;
    transition.starting = true;
    transition.completed = false;
    transition.invalidated = null;
    try {
      const pending = work();
      transition.starting = false;
      const result = await pending;
      transition.completed = result.status === 'saved';
      return result;
    } finally {
      transition.starting = false;
      if (authTransition.current === transition) authTransition.current = null;
    }
  }, []);
  // A confirmed revocation may finish after its own notification cleared the shell, but never after a later auth intent.
  const authTransitionCurrent = useCallback((who: Actor, transition: AuthTransition) => isCurrent(who) ||
    (mounted.current && currentResources.current === resources && transition.completed && transition.invalidated !== null &&
      epochRef.current === transition.invalidated.epoch && transition.invalidated.auth.isCurrent()), [isCurrent, resources]);

  useEffect(() => {
    if (phase !== 'ready' || !voiceScope || !accountSession) return;
    const originalEpoch = epochRef.current, originalAuth = accountSession.commandSession.originalAuth;
    const originalResources = resources;
    let observation: ReturnType<typeof resources.api.observeSessionLifetime> | undefined;
    const current = () => mounted.current && currentResources.current === originalResources && epochRef.current === originalEpoch &&
      originalAuth.isCurrent() && accountSession.isCurrentSession() && heldVoiceScope.current === voiceScope;
    const observe = () => {
      if (!current() || observation) return;
      observation = resources.api.observeSessionLifetime(() => { if (current()) signedOut(COPY.signedOut); });
    };
    if (AppState.currentState !== 'background' && AppState.currentState !== 'inactive') observe();
    const app = AppState.addEventListener('change', state => {
      if (state === 'active') observe();
      else { observation?.remove(); observation = undefined; }
    });
    return () => { app.remove(); observation?.remove(); };
  }, [phase, resources, voiceScope, accountSession, signedOut]);

  const [lifecycleBinding, setLifecycleBinding] = useState<{ key: string; host: LifecycleHostSession } | null>(null);
  useEffect(() => {
    if (!props.lifecycleSession || !voiceScope) { setLifecycleBinding(null); return; }
    const { accountId, accountEpoch, authSessionId } = voiceScope.account;
    const host: LifecycleHostSession = props.lifecycleSession({ accountId, sessionKey: authSessionId, voiceScope,
      isCurrent: voiceScope.isCurrent,
      claimAccessDisabled() {
        if (!voiceScope.isCurrent() || epochRef.current !== accountEpoch || latest.current.account?.accountId !== accountId) throw sessionChanged();
        signedOut(null);
        const cleanupEpoch = epochRef.current;
        const ownsCleanup = () => mounted.current && currentResources.current === resources
          && epochRef.current === cleanupEpoch && latest.current.account === null;
        if (host.accountClosureEnabled) {
          // Preserve the original account's receipt without rebinding an authenticated controller.
          const status = host.recovery({ accountId, baseURL: resources.api.baseURL,
            sessionKey: authSessionId + ':receipt', isCurrent: ownsCleanup });
          if (ownsCleanup()) setClosureStatus(status);
          else status?.dispose();
        }
        return { isCurrent: ownsCleanup, disposeSpeech: () => speech.dispose() };
      },
    });
    setLifecycleBinding({ key: authSessionId, host });
    return () => host.dispose();
  }, [props.lifecycleSession, voiceScope, speech, signedOut, resources]);

  /** A 401 or a settled result for `who`: acts only while that session is still the current one. */
  const unauthenticatedFor = useCallback((who: Actor) => { if (isCurrent(who)) signedOut(COPY.signedOut); }, [isCurrent, signedOut]);

  /**
   * Applies a write result for `who`, then returns it. Obsolete results are reported as session_changed and never
   * committed. An unknown result's retry re-checks the session first, so it can never run under a later token,
   * and its eventual result is committed through the same path (including revokeAllSessions → sign-in).
   */
  const settle = useCallback(function settleResult<T>(who: Actor, result: SaveResult<T>,
    commit: (result: SaveResult<T>) => void, current: () => boolean = () => isCurrent(who)): SaveResult<T> {
    if (!current()) return { status: 'failed', error: sessionChanged(
      result.status === 'saved' || result.status === 'unknown' || (result.status === 'failed' &&
        (result.error.effectUnknown || result.error.originalEffectUnknown))) };
    if (result.status === 'failed' && result.error.status === 401) { signedOut(COPY.signedOut); return result; }
    commit(result);
    if (result.status !== 'unknown') return result;
    const retry = result.retry;
    return {
      status: 'unknown',
      retry: async () => {
        if (!current()) return { status: 'failed', error: sessionChanged(true) };
        return settleResult(who, await retry(), commit, current);
      },
    };
  }, [isCurrent, signedOut]);

  const loadCapabilities = useCallback(async () => {
    const who = actor();
    try {
      const next = await resources.capabilities();
      if (isCurrent(who)) setCapabilities(next);
    } catch { if (isCurrent(who)) setCapabilities(null); }
  }, [resources, actor, isCurrent]);

  const loadPlans = useCallback(async (who: Actor) => {
    if (!isCurrent(who) || !who.accountId) return;
    const auth = resources.api.captureAuthContext();
    const current = () => currentResources.current === resources && auth.isCurrent() && isCurrent(who) && latest.current.account?.accountId === who.accountId;
    const scoped = resources.boundTo(current);
    try {
      if (!current()) return;
      const training = await scoped.sourceTraining();
      if (!current()) return;
      const plans = await training.plans();
      if (!current()) return;
      const exercises = await scoped.exercises();
      if (!current()) return;
      commitFor(who, (d) => current() ? { ...d, plans: sortPlans(plans.items), exercises: exercises.items, plansError: null, plansLoaded: true } : d);
    } catch (error) {
      if (!current()) return;
      if (error instanceof ApiError && error.status === 401) { signedOut(COPY.signedOut); return; }
      commitFor(who, (d) => current() ? { ...d, plansError: errorCopy(error) } : d);
    }
  }, [resources, commitFor, isCurrent, signedOut]);

  /** Starts a new session epoch: anything still in flight from before belongs to an earlier session. */
  const loadAccount = useCallback(async () => {
    if (!mounted.current) return;
    expireVoiceScope('account_changed');
    epochRef.current += 1;
    const epoch = epochRef.current;
    latest.current = EMPTY;
    onboardingLaunch.current = null;
    firstWorkout.current = null; backToToday.current = false;
    setData(EMPTY);
    transitionRoutes([{ name: 'home' }]);
    setPhase('loading'); setFatal(null);
    const auth = resources.api.captureAuthContext();
    const loading = { resources, epoch, guard: auth };
    loadingAccount.current = loading;
    try {
      const [account, entitlements] = await Promise.all([resources.account(), resources.entitlements()]);
      if (!auth.isCurrent() || !isCurrent({ epoch, accountId: account.accountId })) return;
      const settings = await resources.settings().catch(error => {
        // A 401 invalidates the transport guard before the account has been installed.
        // Let the current load attempt use its signed-out path instead of abandoning the spinner.
        if (error instanceof ApiError && error.status === 401) throw error;
        return null;
      });
      const who: Actor = { epoch, accountId: account.accountId };
      if (!auth.isCurrent() || !isCurrent(who)) return;
      if (entitlements.accountId !== account.accountId || (settings && settings.accountId !== account.accountId)) {
        setFatal(COPY.network);
        setPhase('error');
        return;
      }
      accountAuth.current = { resources, guard: auth };
      setData({ ...EMPTY, account, entitlements, settings });
      latest.current = { ...EMPTY, account, entitlements, settings };
      setNotice(null);
      // v3 onboarding also looks for a first-plan handoff marker on this device (never rejects: a storage error is the
      // legacy answer). With v3 off nothing is awaited here, so the legacy timing is unchanged.
      const launch = isOnboardingV3Enabled() ? await v3Onboarding().resolveOnboardingLaunch(account) : null;
      if (!auth.isCurrent() || !isCurrent(who)) return;
      onboardingLaunch.current = launch;
      // Existing accounts with completed onboarding go straight home; no onboarding or purchase step repeats.
      setPhase(launch ? launch.phase : account.onboarding.status === 'completed' ? 'ready' : 'onboarding');
      void loadPlans(who);
    } catch (error) {
      if (!isCurrent({ epoch, accountId: null })) return;
      if (error instanceof ApiError && error.status === 401) { signedOut(COPY.signedOut); return; }
      if (!auth.isCurrent()) return;
      setFatal(errorCopy(error));
      setPhase('error');
    } finally {
      if (loadingAccount.current === loading) loadingAccount.current = null;
    }
  }, [resources, loadPlans, isCurrent, signedOut, transitionRoutes, expireVoiceScope]);

  const restore = useCallback(async () => {
    if (!mounted.current) return;
    expireVoiceScope('account_changed');
    epochRef.current += 1;
    const who: Actor = { epoch: epochRef.current, accountId: null };
    setPhase('restoring'); setFatal(null);
    try {
      const restored = await resources.api.restore();
      if (!isCurrent(who)) return;
      const accountLoad = restored ? loadAccount() : signedOut(null);
      // Both branches establish the active epoch before capabilities capture it.
      void loadCapabilities();
      await accountLoad;
    } catch (error) {
      if (!isCurrent(who)) return;
      setFatal(errorCopy(error));
      setPhase('error');
    }
  }, [resources, loadAccount, loadCapabilities, isCurrent, signedOut, expireVoiceScope]);

  useEffect(() => { void restore(); }, [restore]);

  const reload = useCallback(async () => {
    const who = actor();
    if (!who.accountId || !accountSession?.isCurrentSession()) return;
    const scoped = accountSession.resources;
    try {
      const [account, entitlements] = await Promise.all([scoped.account(), scoped.entitlements()]);
      if (!accountSession.isCurrentSession()) return;
      const settings = await scoped.settings().catch(() => null);
      if (!accountSession.isCurrentSession() || account.accountId !== who.accountId || entitlements.accountId !== who.accountId) return;
      commitFor(who, (d) => ({
        ...d, account, entitlements, settings: settings && settings.accountId === who.accountId ? settings : d.settings,
      }));
      await loadPlans(who);
    } catch (error) {
      if (!accountSession.isCurrentSession()) return;
      if (error instanceof ApiError && error.status === 401) unauthenticatedFor(who);
    }
  }, [accountSession, actor, commitFor, loadPlans, unauthenticatedFor]);

  /* ---------------- account writes (revision-guarded) ---------------- */

  const savePreferences = useCallback(async (changes: Partial<Omit<Preferences, 'revision'>>): Promise<SaveResult<Preferences>> => {
    const who = actor();
    if (!accountSession?.isCurrentSession()) return { status: 'failed', error: sessionChanged() };
    const current = latest.current.account?.preferences;
    if (!current || !who.accountId) return { status: 'failed', error: new ApiError(401, 'unauthenticated', COPY.signedOut) };
    const result = await guardedSave(() => {
      if (!accountSession.isCurrentSession()) return Promise.reject(sessionChanged());
      return accountSession.resources.preferences(current, changes);
    }, async () => {
      if (!accountSession.isCurrentSession()) throw sessionChanged();
      return (await accountSession.resources.account()).preferences;
    });
    return settle(who, result, (r) => {
      if (r.status === 'saved') commitFor(who, (d) => ({ ...d, account: d.account && { ...d.account, preferences: r.value } }));
      if (r.status === 'stale') commitFor(who, (d) => ({ ...d, account: d.account && { ...d.account, preferences: r.latest } }));
    }, accountSession.isCurrentSession);
  }, [accountSession, actor, settle, commitFor]);

  const saveProfile = useCallback(async (changes: Partial<Omit<Profile, 'revision'>>): Promise<SaveResult<Profile>> => {
    const who = actor();
    if (!accountSession?.isCurrentSession()) return { status: 'failed', error: sessionChanged() };
    const current = latest.current.account?.profile;
    if (!current || !who.accountId) return { status: 'failed', error: new ApiError(401, 'unauthenticated', COPY.signedOut) };
    const result = await guardedSave(() => {
      if (!accountSession.isCurrentSession()) return Promise.reject(sessionChanged());
      return accountSession.resources.profile(current, changes);
    }, async () => {
      if (!accountSession.isCurrentSession()) throw sessionChanged();
      return (await accountSession.resources.account()).profile;
    });
    return settle(who, result, (r) => {
      if (r.status === 'saved') commitFor(who, (d) => ({ ...d, account: d.account && { ...d.account, profile: r.value } }));
      if (r.status === 'stale') commitFor(who, (d) => ({ ...d, account: d.account && { ...d.account, profile: r.latest } }));
    }, accountSession.isCurrentSession);
  }, [accountSession, actor, settle, commitFor]);

  /** The transport keeps the Keychain session when revocation is uncertain; only a confirmed sign-out clears state. */
  const signOut = useCallback(async (): Promise<SaveResult<null>> => {
    const who = actor();
    const originalVoiceScope = heldVoiceScope.current;
    const transition: AuthTransition = { starting: false, completed: false, invalidated: null };
    const attempt = async (): Promise<SaveResult<null>> => {
      if (!isCurrent(who)) return { status: 'failed', error: sessionChanged() };
      notifyVoiceExit(originalVoiceScope, 'logout');
      if (!isCurrent(who)) return { status: 'failed', error: sessionChanged() };
      return runAuthTransition(transition, async () => {
        try {
          await resources.api.signOut();
          return { status: 'saved', value: null };
        } catch (error) {
          const apiError = asApiError(error);
          // 401: the server no longer recognizes this session and the transport has cleared it.
          if (apiError.status === 401) return { status: 'saved', value: null };
          if (apiError.effectUnknown || apiError.status === 0 || apiError.status >= 500) return { status: 'unknown', retry: attempt };
          return { status: 'failed', error: apiError };
        }
      });
    };
    return settle(who, await attempt(), (r) => {
      if (r.status === 'saved') {
        // v3 onboarding keeps a draft, a commitment and a first-plan marker on this device; a confirmed sign-out clears
        // them (attempted, never blocking). A 401 sign-out keeps them: the person returns to sign-in with the draft intact.
        if (isOnboardingV3Enabled()) void v3Onboarding().clearAllOnboardingDeviceState();
        signedOut(null);
      }
    }, () => authTransitionCurrent(who, transition));
  }, [resources, actor, settle, signedOut, isCurrent, notifyVoiceExit, runAuthTransition, authTransitionCurrent]);

  const sessionAction = useMemo(() => {
    const handler = props.onSessionAction;
    if (!handler) return undefined;
    return async (action: SessionAction): Promise<SaveResult<null>> => {
      const who = actor();
      const originalVoiceScope = heldVoiceScope.current;
      const transition: AuthTransition = { starting: false, completed: false, invalidated: null };
      const attempt = async (work: () => Promise<SaveResult<null>>): Promise<SaveResult<null>> => {
        if (!isCurrent(who)) return { status: 'failed', error: sessionChanged() };
        if (action === 'revokeAllSessions') notifyVoiceExit(originalVoiceScope, 'logout');
        if (!isCurrent(who)) return { status: 'failed', error: sessionChanged() };
        const result = await (action === 'revokeAllSessions' ? runAuthTransition(transition, work) : work());
        return result.status === 'unknown' ? { status: 'unknown', retry: () => attempt(result.retry) } : result;
      };
      return settle(who, await attempt(() => handler(action)), (r) => {
        if (r.status === 'saved' && action === 'revokeAllSessions') {
          if (isOnboardingV3Enabled()) void v3Onboarding().clearAllOnboardingDeviceState();
          signedOut(null);
        }
      }, () => authTransitionCurrent(who, transition));
    };
  }, [props.onSessionAction, actor, settle, signedOut, isCurrent, notifyVoiceExit, runAuthTransition, authTransitionCurrent]);

  /* ---------------- render by phase ---------------- */

  const renderPhase = (): { node: ReactNode; covered: boolean } => {
    if (phase === 'restoring' || phase === 'loading') {
      return { node: <Screen testID="screen-loading"><Section><Spinner /></Section></Screen>, covered: false };
    }
    if (phase === 'error') {
      return { covered: false, node: (
        <Screen testID="screen-error" nav={<Nav leading={<Wordmark />} />}>
          <Section><Notice kind="error" text={fatal ?? COPY.network} announce action={{ label: 'Try again', onPress: () => void restore() }} /></Section>
        </Screen>
      ) };
    }
    if (phase === 'signed-out' && closureStatus?.context.isCurrent()) {
      const { AccountLifecycleScreen } = require('../../account-lifecycle/AccountLifecycleScreen') as typeof import('../../account-lifecycle/AccountLifecycleScreen');
      return { covered: false, node: <AccountLifecycleScreen context={closureStatus.context} backLabel="Sign in"
        onBack={() => { if (closureStatus.context.isCurrent()) setClosureStatus(null); }} /> };
    }
    if (phase === 'signed-out' && props.accountClosure === 'source-only' && recoveryRoute?.isCurrent()) {
      const { SignedOutRecovery } = require('../../account-lifecycle/SignedOutRecovery') as typeof import('../../account-lifecycle/SignedOutRecovery');
      return { covered: false, node: <SignedOutRecovery key={recoveryRoute.sessionKey} api={resources.api} {...recoveryRoute} /> };
    }
    if (phase === 'signed-out' || !data.account || !accountSession) {
      const who = actor();
      const onOpenClosureStatus = phase === 'signed-out' && props.accountClosure === 'source-only' ? bind(who, () => {
        if (currentResources.current !== resources || latest.current.account || recoveryKey.current !== null) return;
        const sessionKey = commandKey();
        const original = resources.api.captureAuthContext();
        recoveryKey.current = sessionKey;
        setRecoveryRoute({ sessionKey,
          isCurrent: () => isCurrent(who) && currentResources.current === resources && original.isCurrent()
            && !latest.current.account && recoveryKey.current === sessionKey,
          onBack: () => {
            if (isCurrent(who) && recoveryKey.current === sessionKey) {
              recoveryKey.current = null;
              setRecoveryRoute(null);
            }
          },
        });
      }) : undefined;
      const authProps = { resources, capabilities, identity: props.identity, notice, onOpenClosureStatus,
        onAuthenticated: bind(who, () => void loadAccount()), onRetryCapabilities: () => void loadCapabilities() };
      if (isOnboardingV3Enabled()) {
        const { SignedOutEntry } = v3Onboarding();
        return { covered: false, node: <SignedOutEntry auth={authProps} /> };
      }
      return { covered: false, node: <AuthFlow {...authProps} /> };
    }

    const account = data.account;
    const who: Actor = { epoch: epochRef.current, accountId: account.accountId };
    const currentView = accountSession.isCurrentSession;
    const scopedResources = accountSession.resources;
    const scopedReload = async () => { if (currentView()) await reload(); };
    const scopedSavePreferences: SettingsSlotContext['savePreferences'] = (changes) =>
      currentView() ? savePreferences(changes) : Promise.resolve({ status: 'failed', error: sessionChanged() });
    const scopedSaveProfile: SettingsSlotContext['saveProfile'] = (changes) =>
      currentView() ? saveProfile(changes) : Promise.resolve({ status: 'failed', error: sessionChanged() });
    const scopedSignOut: SettingsSlotContext['signOut'] = () =>
      currentView() ? signOut() : Promise.resolve({ status: 'failed', error: sessionChanged() });
    const scopedSessionAction: SettingsSlotContext['sessionAction'] = sessionAction
      ? (action) => currentView() ? sessionAction(action) : Promise.resolve({ status: 'failed', error: sessionChanged() })
      : undefined;
    const unauthenticated = () => { if (currentView()) unauthenticatedFor(who); };
    /** Late child results for another account (or an earlier session) are dropped. */
    const commitAccount = (next: Account) => { if (currentView() && next.accountId === who.accountId) commitFor(who, (d) => ({ ...d, account: next })); };

    if (phase === 'onboarding' && isOnboardingV3Enabled()) {
      const launch = onboardingLaunch.current;
      const resume = launch?.phase === 'onboarding' ? launch : null;
      /** The plan the first-plan handoff verified, in the cache before Today renders, so Today never flashes "no plan". */
      const adopt = (plan: StoredPlan) => {
        const next = (d: Data): Data => ({ ...d, plans: sortPlans([plan, ...d.plans.filter(item => item.id !== plan.id)]), plansError: null });
        latest.current = next(latest.current);
        commitFor(who, d => currentView() ? next(d) : d);
      };
      const finish = (result: OnboardingDone) => {
        if (!currentView()) return;
        onboardingLaunch.current = null; backToToday.current = false;
        if (result.plan) adopt(result.plan);
        // Ready already started the workout; Home presents it once on its first render and never starts anything.
        if (result.next === 'start-workout') firstWorkout.current = { session: result.session, generation: accountSession.sessionGeneration };
        setPhase('ready');
        transitionRoutes(result.next === 'create-plan' ? [{ name: 'home' }, { name: 'plans', back: 'Today' }] : [{ name: 'home' }], currentView);
        void reload();
      };
      const { SignedInOnboarding } = v3Onboarding();
      return { covered: false, node: (
        <SignedInOnboarding mode={resume?.mode ?? 'signed-in-resume'} marker={resume?.mode === 'resume-handoff' ? resume.marker : null}
          account={account} resources={scopedResources} isCurrentSession={currentView} firstPlan={props.firstPlan}
          firstWorkout={props.renderHome ? { renderHome: true, renderSourceTraining: !!props.renderSourceTraining } : undefined}
          backToToday={backToToday.current}
          onAccount={commitAccount} onUnauthenticated={unauthenticated} onDone={finish} />
      ) };
    }
    if (phase === 'onboarding') {
      return { covered: false, node: (
        <OnboardingFlow resources={scopedResources} account={account} speech={speech} firstPlan={props.firstPlan}
          firstPlanCommand={props.firstPlan ? undefined : scopedResources.createFirstPlan} isCurrentSession={currentView}
          notifications={props.notifications} onOpenSystemSettings={props.onOpenSystemSettings}
          onAccount={commitAccount} onUnauthenticated={unauthenticated}
          onCreatePlan={() => {
            if (!currentView()) return;
            setPhase('ready');
            transitionRoutes([{ name: 'home' }, { name: 'plans', back: 'Today' }, { name: 'plan-edit', planId: null }], currentView);
            void reload();
          }}
          onDone={() => { if (currentView()) { setPhase('ready'); transitionRoutes([{ name: 'home' }], currentView); void reload(); } }} />
      ) };
    }

    // Read the retained command synchronously: an old Home or Back closure cannot dismiss an unresolved save.
    const contextNavigationBlocked = () => {
      const retained = contextConfirmation.current;
      if (retained?.session !== accountSession) return false;
      const state = retained.confirmation.snapshot();
      return state.status === 'pending' || state.effect === 'pending' || state.effect === 'unknown';
    };
    const exerciseName = (exerciseId: string) => latest.current.exercises.find(item => item.id === exerciseId)?.name;
    /** `from` (or the screen below) becomes the pushed screen's Back label. The route object keeps its identity. */
    const push = (route: Route, from?: string) => {
      if (!currentView() || contextNavigationBlocked()) return;
      if (route.back === undefined) {
        route.back = from ?? defaultBack(activeRoutes.current[activeRoutes.current.length - 1], exerciseName);
      }
      transitionRoutes([...activeRoutes.current, route], () => currentView() && !contextNavigationBlocked());
    };
    const pop = () => {
      if (!currentView() || contextNavigationBlocked() || activeRoutes.current.length <= 1) return;
      transitionRoutes(activeRoutes.current.slice(0, -1), () => currentView() && !contextNavigationBlocked());
    };
    const originalOpenEdit = props.openEdit, editGeneration = editPort.current.generation;
    const editCurrent = () => currentView() && currentResources.current === resources &&
      editPort.current.callback === originalOpenEdit && editPort.current.generation === editGeneration;
    const openEdit: SettingsSlotContext['openEdit'] = originalOpenEdit ? target => {
      if (editCurrent() && !contextNavigationBlocked()) originalOpenEdit(target);
    } : undefined;
    const openContextConfirmation = props.renderContextConfirmation && typeof scopedResources.account === 'function' &&
      typeof scopedResources.createFirstPlan === 'function' ? () => {
        if (!currentView() || contextNavigationBlocked()) return;
        const retained = contextConfirmation.current, state = retained?.confirmation.snapshot();
        // A new edit port may serve a fresh review, but never replace issued-command custody.
        const replaceEditPort = retained?.editGeneration !== editGeneration &&
          state?.status !== 'pending' && state?.effect === 'none';
        if (retained?.session !== accountSession || replaceEditPort) {
          contextConfirmation.current?.confirmation.dispose();
          contextConfirmation.current = { session: accountSession, editGeneration, confirmation: createContextConfirmation({
            resources: scopedResources,
            scope: { accountId: account.accountId, sessionGeneration: accountSession.sessionGeneration,
              originalAuth: accountSession.commandSession.originalAuth,
              isCurrentSession: binding => binding.resources === scopedResources && binding.accountId === account.accountId &&
                binding.sessionGeneration === accountSession.sessionGeneration && currentView() },
            newIdempotencyKey: commandKey,
            ...(originalOpenEdit ? { openEdit: target => {
              if (!editCurrent()) throw new Error('context-edit-port-unavailable');
              originalOpenEdit(target);
            } } : {}),
          }) };
        }
        // The mounted consumer owns its initial capture promise and the actual issued review; entry performs no read.
        if (activeRoutes.current[activeRoutes.current.length - 1].name !== 'context-confirmation') push({ name: 'context-confirmation' });
      } : undefined;
    const route = routes[routes.length - 1];
    /** Settings returns to whoever opened the top-most Settings route. */
    const settingsBack = [...routes].reverse().find(item => item.name === 'settings')?.back ?? 'Today';
    // Legacy screens receive a narrowed view; the single cache retains every decoded source plan unchanged.
    const availablePlans = data.plans.filter(plan => !plan.archived);
    const legacyPlans = availablePlans.filter(isLegacyPlan);
    const activePlan = legacyPlans[0] ?? null; // DGR-006: most recently updated non-archived legacy plan
    const sessionKey = accountSession.sessionGeneration;
    const openLegacyPlan = (planId: string, from?: string) => {
      if (!currentView()) return;
      const plan = latest.current.plans.find(item => item.id === planId);
      if (plan && !plan.archived && isLegacyPlan(plan)) push({ name: 'plan-edit', planId }, from ?? 'Plans');
    };
    /** Settings rows open their real editors over the current screen; Cues is the one row that is a screen. */
    const shellOpenEdit = (target: SettingsEditTarget) => {
      if (!currentView() || contextNavigationBlocked()) return;
      if (target === 'cues') { push({ name: 'cues-index', back: defaultBack(activeRoutes.current[activeRoutes.current.length - 1], exerciseName) }); return; }
      setEditSheet({ target, session: sessionKey });
    };

    const featureCtx: FeatureSlotContext = {
      commandOwner: commandOwner ?? undefined,
      account, appMode, resources: scopedResources, close: pop,
      sessionGeneration: sessionKey, voiceScope: voiceScope ?? undefined, isCurrentSession: currentView,
    };
    const renderSourcePlanDetail = props.renderSourcePlanDetail;
    /** Today offers Build my plan only for a completed account that is known to have no plans at all (v3 only). */
    const firstPlanRecoveryShown = isOnboardingV3Enabled() && account.onboarding.status === 'completed' &&
      data.plansLoaded && !data.plansError && data.plans.length === 0 && firstWorkout.current === null;
    const startFirstPlanRecovery = () => {
      if (!currentView() || contextNavigationBlocked() || recoveryFlight.current) return;
      recoveryFlight.current = true;
      // Never rejects. A stored marker is replayed with its own key; otherwise the plan stage runs fresh.
      void v3Onboarding().resolveFirstPlanRecoveryLaunch(account).then(launch => {
        recoveryFlight.current = false;
        if (!currentView()) return;
        onboardingLaunch.current = launch;
        backToToday.current = true;
        setPhase('onboarding');
      });
    };
    const homeCtx: HomeSlotContext = {
      account, appMode, resources: scopedResources, plans: legacyPlans, activePlan, exercises: data.exercises, entitlements: data.entitlements,
      sessionGeneration: sessionKey, isCurrentSession: currentView,
      storedPlans: data.plans, renderSourceTraining: props.renderSourceTraining, registerSourceTraining,
      // DGR-001 (v2 superseded): the Today avatar and the former Account entry open Settings directly.
      openAccount: (from = 'Today') => push({ name: 'settings' }, from),
      // P2-1: Coach's plan rows lead a finished account with no plans at all into the same first-plan flow Today's
      // Build my plan opens (replaying any stored plan command with its own key), never into an empty Plans list.
      openPlans: (from = 'Today') => {
        if (from === 'Coach' && firstPlanRecoveryShown) startFirstPlanRecovery();
        else push({ name: 'plans', back: from });
      },
      openPlan: openLegacyPlan,
      openCuesIndex: (from = 'Today') => push({ name: 'cues-index', back: from }),
      openEdit: shellOpenEdit,
      schedule: scheduleController ?? undefined,
      savedFirstPlanDestination: saved => createSavedFirstPlanDestination({ saved, resources: scopedResources,
        scope: { accountId: account.accountId, sessionGeneration: sessionKey, originalAuth: accountSession.commandSession.originalAuth,
          isCurrentSession: binding => binding.resources === scopedResources && binding.accountId === account.accountId &&
            binding.sessionGeneration === sessionKey && currentView() },
        adoptAndOpen(plan) {
          if (!currentView() || contextNavigationBlocked()) return false;
          const adopt = (d: Data): Data => ({ ...d, plans: sortPlans([plan, ...d.plans.filter(item => item.id !== plan.id)]), plansError: null });
          latest.current = adopt(latest.current);
          commitFor(who, d => currentView() ? adopt(d) : d);
          // Carry the verified plan on this route so React scheduling cannot expose create mode before the cache commit.
          push({ name: 'plan-edit', planId: plan.id, verifiedPlan: plan });
          return currentView();
        },
        ...(renderSourcePlanDetail ? { adoptSourceAndOpen: (plan: SourcePlan) => {
          const render = renderSourcePlanDetail;
          if (sourceRenderer.current !== render || sourcePresentation.current.generation !== presentationGeneration ||
            !currentView() || contextNavigationBlocked()) return false;
          const originalCurrent = () => sourceRenderer.current === render &&
            sourcePresentation.current.generation === presentationGeneration && currentView();
          const owner = sourceTrainingOwner.current;
          const canSelect = () => originalCurrent() && !contextNavigationBlocked() &&
            owner !== null && sourceTrainingOwner.current === owner && owner.session === accountSession &&
            owner.presentationGeneration === presentationGeneration;
          let handedOff = false;
          const context: SourcePlanDetailSlotContext = Object.freeze({
            account, appMode, resources: scopedResources, sessionGeneration: sessionKey, plan,
            isCurrentSession: originalCurrent,
            ...(props.renderSourceTraining && props.renderHome && canSelect() ? { start() {
              if (handedOff || !canSelect() || !owner || !owner.selectPlan(plan) || !canSelect()) return false;
              handedOff = true;
              transitionRoutes([{ name: 'home' }], () => originalCurrent() && !contextNavigationBlocked());
              return originalCurrent();
            } } : {}),
            close() { if (originalCurrent()) pop(); },
          });
          const adopt = (d: Data): Data => ({ ...d, plans: sortPlans([plan, ...d.plans.filter(item => item.id !== plan.id)]), plansError: null });
          latest.current = adopt(latest.current);
          commitFor(who, d => originalCurrent() ? adopt(d) : d);
          // Carry the verified frozen snapshot before React commits the same plan to the full cache.
          push({ name: 'source-plan-detail', context, render });
          return originalCurrent();
        } } : {}),
      }),
      ...(openContextConfirmation ? { openContextConfirmation } : {}),
      openCues: (exerciseId, back) => push({ name: 'cues', exerciseId, back }),
      openSettings: (from = 'Today') => push({ name: 'settings' }, from),
      ...(props.renderBody ? { openBody: () => push({ name: 'body' }) } : {}),
      ...(props.renderCommunity ? { openCommunity: () => push({ name: 'community' }) } : {}),
      ...(props.renderActivity ? { openActivity: () => push({ name: 'activity' }) } : {}),
      ...(firstWorkout.current?.generation === sessionKey ? { firstWorkout: Object.freeze({
        session: firstWorkout.current.session,
        acknowledge() { if (firstWorkout.current?.generation === sessionKey) firstWorkout.current = null; },
      }) } : {}),
      ...(firstPlanRecoveryShown ? { firstPlanRecovery: Object.freeze({ start: startFirstPlanRecovery }) } : {}),
      reload: scopedReload,
    };
    const openSystemSettings = props.onOpenSystemSettings;
    const settingsCtx: SettingsSlotContext = {
      lifecycle: lifecycleBinding?.key === sessionKey ? lifecycleBinding.host : undefined,
      account, appMode, resources: scopedResources, settings: data.settings, capabilities, entitlements: data.entitlements,
      savePreferences: scopedSavePreferences, saveProfile: scopedSaveProfile, signOut: scopedSignOut,
      ...(scopedSessionAction ? { sessionAction: scopedSessionAction } : {}),
      openAccess: () => push({ name: 'access' }),
      openPlans: () => push({ name: 'plans', back: 'Settings' }),
      openAccount: () => push({ name: 'account' }),
      openEdit: openEdit ?? shellOpenEdit,
      backLabel: settingsBack,
      schedule: scheduleController ?? undefined,
      close: pop,
      reload: scopedReload,
      openCuesIndex: () => push({ name: 'cues-index', back: 'Settings' }),
      ...(openSystemSettings ? { openSystemSettings: () => { if (currentView()) openSystemSettings(); } } : {}),
      ...(props.renderBody ? { openBody: () => push({ name: 'body' }) } : {}),
      ...(props.renderCommunity ? { openCommunitySettings: () => push({ name: 'community' }) } : {}),
      ...(props.renderFeatureRequests ? { openFeatureRequests: () => push({ name: 'feature-requests' }) } : {}),
    };

    const rendererGenerations = accountRenderers.current.generations;
    const openAccountFeature = (name: 'membership' | 'health', render: FormAccountAppProps['renderMembership']) => {
      if (!render || !currentView() || contextNavigationBlocked() || accountRenderers.current[name] !== render ||
        accountRenderers.current.generations[name] !== rendererGenerations[name]) return;
      let live = true;
      let destination: Extract<Route, { name: 'membership' | 'health' }>;
      const current = () => {
        if (!currentView() || accountRenderers.current[name] !== render || accountRenderers.current.generations[name] !== rendererGenerations[name] ||
          activeRoutes.current[activeRoutes.current.length - 1] !== destination) live = false;
        return live;
      };
      const context = Object.freeze({ ...featureCtx, resources: resources.boundTo(current), isCurrentSession: current,
        close() { if (current()) { live = false; pop(); } } });
      destination = { name, context, render };
      push(destination);
    };
    if (props.renderMembership) settingsCtx.openMembership = () => openAccountFeature('membership', props.renderMembership);
    if (props.renderHealth) settingsCtx.openHealth = () => openAccountFeature('health', props.renderHealth);
    const securityRenderer = props.renderAccountSecurity;
    if (securityRenderer) settingsCtx.openAccountSecurity = () => {
      if (!currentView() || contextNavigationBlocked() || accountRenderers.current.security !== securityRenderer ||
        accountRenderers.current.generations.security !== rendererGenerations.security || securityAdmission.current) return;
      let destination: Extract<Route, { name: 'account-security' }>;
      const physicalCurrent = (): boolean => mounted.current && currentResources.current === resources && epochRef.current === who.epoch &&
        latest.current.account?.accountId === who.accountId && accountRenderers.current.security === securityRenderer &&
        accountRenderers.current.generations.security === rendererGenerations.security && securityAdmission.current === admission &&
        activeRoutes.current[activeRoutes.current.length - 1] === destination;
      const admission: ReturnType<typeof captureAccountSecuritySession> = captureAccountSecuritySession(resources, {
        accountId: account.accountId, sessionGeneration: sessionKey, isOwnerCurrent: physicalCurrent,
        onForeignAuth() { if (mounted.current && currentResources.current === resources && epochRef.current === who.epoch) signedOut(COPY.signedOut); },
      }, accountSession.commandSession.originalAuth);
      securityAdmission.current = admission;
      const current = admission.isCurrentSession;
      let handedOff = false;
      const returnToSettings = async () => {
        if (handedOff || !current()) return;
        const acquired = await admission.reacquire();
        if (handedOff || !acquired || !acquired.isCurrent() || !physicalCurrent()) return;
        handedOff = true;
        expireVoiceScope('account_changed');
        admission.dispose(); securityAdmission.current = null;
        epochRef.current += 1;
        const epoch = epochRef.current;
        accountAuth.current = { resources, guard: acquired.auth };
        latest.current = { ...EMPTY, account: acquired.account, entitlements: acquired.entitlements, settings: acquired.settings };
        setData(latest.current); transitionRoutes([{ name: 'home' }, { name: 'settings' }]); setPhase('ready');
        void loadPlans({ epoch, accountId: account.accountId });
      };
      const guardedNavigation = (action: () => void) => () => {
        if (!current() || !currentView()) return;
        action();
      };
      const context: AccountSecuritySlotContext = Object.freeze({ ...settingsCtx,
        credentials: admission.credentials, sessionGeneration: sessionKey, isCurrentSession: current,
        savePreferences: (changes: Parameters<SettingsSlotContext['savePreferences']>[0]) => current() ? scopedSavePreferences(changes)
          : Promise.resolve({ status: 'failed' as const, error: sessionChanged() }),
        saveProfile: (changes: Parameters<SettingsSlotContext['saveProfile']>[0]) => current() ? scopedSaveProfile(changes)
          : Promise.resolve({ status: 'failed' as const, error: sessionChanged() }),
        signOut: () => current() ? scopedSignOut() : Promise.resolve({ status: 'failed' as const, error: sessionChanged() }),
        ...(scopedSessionAction ? { sessionAction: (action: SessionAction) => current() ? scopedSessionAction(action)
          : Promise.resolve({ status: 'failed' as const, error: sessionChanged() }) } : {}),
        openAccess: guardedNavigation(settingsCtx.openAccess), openPlans: guardedNavigation(settingsCtx.openPlans),
        openAccount: guardedNavigation(settingsCtx.openAccount),
        ...(settingsCtx.openCuesIndex ? { openCuesIndex: guardedNavigation(settingsCtx.openCuesIndex) } : {}),
        ...(settingsCtx.openSystemSettings ? { openSystemSettings: () => { if (current() && currentView()) settingsCtx.openSystemSettings?.(); } } : {}),
        ...(settingsCtx.openBody ? { openBody: guardedNavigation(settingsCtx.openBody) } : {}),
        ...(settingsCtx.openCommunitySettings ? { openCommunitySettings: guardedNavigation(settingsCtx.openCommunitySettings) } : {}),
        ...(settingsCtx.openFeatureRequests ? { openFeatureRequests: guardedNavigation(settingsCtx.openFeatureRequests) } : {}),
        ...(settingsCtx.openMembership ? { openMembership: guardedNavigation(settingsCtx.openMembership) } : {}),
        ...(settingsCtx.openHealth ? { openHealth: guardedNavigation(settingsCtx.openHealth) } : {}),
        openAccountSecurity: undefined,
        close() { void returnToSettings(); }, reload: returnToSettings,
        onSignedOut() { if (current()) signedOut(COPY.signedOut); },
      });
      destination = { name: 'account-security', admission, context, render: securityRenderer };
      push(destination);
    };

    // The home slot stays mounted under pushed screens so a workout's queued or unresolved commands survive navigation.
    // Its key is the session, so a new sign-in (even of the same account) starts with empty account-scoped state.
    const home = props.renderHome ? props.renderHome(homeCtx) : <TodayEntry ctx={homeCtx} />;

    let screen: ReactNode = null;
    switch (route.name) {
      case 'account-security':
        screen = props.renderAccountSecurity === route.render && route.admission.isCurrentSession()
          ? route.render(route.context) : null;
        break;
      case 'membership':
      case 'health':
        screen = accountRenderers.current[route.name] === route.render && route.context.isCurrentSession()
          ? route.render(route.context) : null;
        break;
      case 'account':
        screen = (
          <AccountScreen account={account} settings={data.settings} capabilities={capabilities} entitlements={data.entitlements}
            planCount={availablePlans.length} hasBodySeam={!!props.renderBody} backLabel={route.back ?? 'Settings'} onBack={pop}
            onRow={(row: AccountRowId) => push(row === 'plans' ? { name: 'plans', back: 'Account' }
              : row === 'cues' ? { name: 'cues-index', back: 'Account' } : row === 'access' ? { name: 'access' }
                : row === 'settings' ? { name: 'settings' } : { name: 'body' })}
            savePreferences={scopedSavePreferences} saveProfile={scopedSaveProfile} signOut={scopedSignOut} />
        );
        break;
      case 'plans':
        screen = (
          <PlansScreen plans={legacyPlans} activePlanId={activePlan?.id ?? null} backLabel={route.back} onBack={pop}
            onOpen={openLegacyPlan} onCreate={() => push({ name: 'plan-edit', planId: null })}
            error={data.plansError} onRetry={() => { if (currentView()) void loadPlans(who); }} />
        );
        break;
      case 'plan-edit': {
        const cached = data.plans.find(p => p.id === route.planId);
        if (cached && (cached.archived || !isLegacyPlan(cached))) break;
        const selected = route.verifiedPlan ?? cached;
        if (route.planId !== null && (!selected || selected.archived || !isLegacyPlan(selected))) break;
        const editable = selected && isLegacyPlan(selected) ? selected : null;
        screen = (
          <PlanEditScreen key={route.planId ?? 'new'} resources={scopedResources} plan={editable}
            exercises={data.exercises} appMode={appMode} loadUnit={account.preferences.loadUnit}
            defaultMinutes={account.preferences.sessionMinutes} backLabel={route.back ?? 'Plans'} onBack={pop} onUnauthenticated={unauthenticated}
            loadCues={scopedResources.cues}
            catalogError={data.plansError} onRetryCatalog={() => { if (currentView()) void loadPlans(who); }}
            onSaved={bind(who, (plan: Plan) => {
              if (!currentView()) return;
              let decoded: StoredPlan;
              try { decoded = decodePlan(plan); } catch { return; }
              if (!isLegacyPlan(decoded) || decoded.archived || (route.planId !== null && decoded.id !== route.planId)) return;
              const existing = latest.current.plans.find(item => item.id === decoded.id);
              if (existing && !isLegacyPlan(existing)) return;
              commitFor(who, (d) => currentView()
                ? { ...d, plans: sortPlans([decoded, ...d.plans.filter(p => p.id !== decoded.id)]) } : d);
              pop();
            })} />
        );
        break;
      }
      case 'source-plan-detail':
        screen = currentView() && route.context.isCurrentSession() && props.renderSourcePlanDetail === route.render
          ? route.render(route.context) : null;
        break;
      case 'cues-index':
        screen = (
          <MovementLibraryScreen plans={legacyPlans} exercises={data.exercises} backLabel={route.back} appMode={appMode}
            loadCues={scopedResources.cues} catalogError={data.plansError} onUnauthenticated={unauthenticated}
            onRetryCatalog={() => { if (currentView()) void loadPlans(who); }} onBack={pop}
            onChooseCues={(exerciseId) => push({ name: 'cues', exerciseId, back: 'Movements' })} />
        );
        break;
      case 'cues':
        screen = (
          <CuesScreen key={route.exerciseId} resources={scopedResources} exerciseId={route.exerciseId} backLabel={route.back} appMode={appMode}
            exerciseName={data.exercises.find((e) => e.id === route.exerciseId)?.name ?? 'Movement'} onBack={pop} onUnauthenticated={unauthenticated} />
        );
        break;
      case 'access':
        screen = (
          <AccessScreen resources={scopedResources} entitlements={data.entitlements} backLabel={route.back ?? 'Settings'} onBack={pop} onUnauthenticated={unauthenticated}
            onMemberships={props.onMemberships ? () => { if (currentView()) props.onMemberships?.(); } : undefined}
            onChanged={(entitlements) => { if (currentView() && entitlements.accountId === who.accountId) commitFor(who, (d) => ({ ...d, entitlements })); }} />
        );
        break;
      case 'settings':
        screen = <View key={`settings:${sessionKey}`} style={s.fill}>{props.renderSettings(settingsCtx)}</View>;
        break;
      case 'context-confirmation': {
        const retained = contextConfirmation.current;
        screen = currentView() && retained?.session === accountSession && props.renderContextConfirmation
          ? props.renderContextConfirmation(Object.freeze({
            sessionGeneration: sessionKey, isCurrentSession: currentView, confirmation: retained.confirmation,
            savedFirstPlanDestination: homeCtx.savedFirstPlanDestination,
            close() {
              if (!currentView() || contextNavigationBlocked()) return;
              retained.confirmation.cancel();
              pop();
            },
          })) : null;
        break;
      }
      case 'body':
        screen = props.renderBody ? props.renderBody(featureCtx) : null;
        break;
      case 'community':
        screen = props.renderCommunity ? props.renderCommunity(featureCtx) : null;
        break;
      case 'activity':
        screen = props.renderActivity ? props.renderActivity(featureCtx) : null;
        break;
      case 'feature-requests':
        screen = props.renderFeatureRequests ? props.renderFeatureRequests(featureCtx) : null;
        break;
      default:
        screen = null;
    }
    const covered = screen !== null;
    const routeKey = `${route.name}:${routes.length}:${routeIdentity(route)}`;
    const content = (
      <FocusReturnProvider value={focusReturn}><View style={s.fill}>
        <HomeLayer key={`home:${sessionKey}`} covered={covered} testID="shell-home-layer">
          <HomeCoveredProvider value={covered}><DockReporterProvider value={reportDock}>{home}</DockReporterProvider></HomeCoveredProvider>
        </HomeLayer>
        <RouteLayer key={`routes:${sessionKey}`} covered={covered} routeKey={routeKey} depth={routes.length}
          retain={RETAINED_ROUTES.has(route.name)}>
          {covered ? <View key={`feature:${sessionKey}:${routeKey}`} style={s.fill}>{screen}</View> : null}
        </RouteLayer>
        <ShellSheetsHost target={editSheet?.session === sessionKey ? editSheet.target : null} account={account} plans={legacyPlans}
          schedule={scheduleController ?? undefined} savePreferences={scopedSavePreferences} saveProfile={scopedSaveProfile}
          onClose={() => setEditSheet(null)} onOpenWeek={() => transitionRoutes([{ name: 'home' }], currentView)} />
      </View></FocusReturnProvider>
    );
    if (!props.wrapMembership || !props.renderMembership) return { covered, node: content };
    return { covered, node: props.wrapMembership(featureCtx, entitlements => {
      if (!currentView() || entitlements.accountId !== who.accountId) return;
      commitFor(who, d => ({ ...d, entitlements }));
    }, content) };
  };

  const { node, covered: routeCovered } = renderPhase();
  const homeVisible = phase === 'ready' && !routeCovered && !!props.renderHome;
  return (
    <FoundationProvider scopeKey={accountSession?.sessionGeneration ?? null} reduceMotion={props.reduceMotionOverride}
      toastPlacement="bottom" toastBottomOffset={toastBottomOffset({ tabHeight: L.frame.tabHeight, homeVisible, dock, flowDock })}>
      <DockReporterProvider value={reportFlowDock}>{node}</DockReporterProvider>
    </FoundationProvider>
  );
}

function isLegacyPlan(plan: StoredPlan): plan is Plan {
  return !('schema' in plan);
}

function sortPlans(plans: StoredPlan[]): StoredPlan[] {
  return [...plans].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

/**
 * The shell's edit sheets, inside the foundation so a saved weekly schedule can show its Undo toast. `Open week` leaves
 * any pushed route and shows whichever tab Home had selected.
 */
const FOCUS_RETURN_MS = 600;

function ShellSheetsHost({ onOpenWeek, ...sheets }: Omit<Parameters<typeof ShellEditSheets>[0], 'onScheduleAcknowledged'> & { onOpenWeek: () => void }) {
  const toast = useToast();
  const focusReturn = useFocusReturn();
  const { schedule } = sheets;
  // After a sheet closes, VoiceOver focus returns to the row that opened it (the native dismissal takes a moment, and a
  // sheet opened again in the meantime keeps its own focus).
  const open = sheets.target !== null;
  const wasOpen = useRef(open);
  useEffect(() => {
    if (open) { wasOpen.current = true; return; }
    if (!wasOpen.current) return;
    wasOpen.current = false;
    const timer = setTimeout(() => { focusReturn.restore(); }, FOCUS_RETURN_MS);
    return () => clearTimeout(timer);
  }, [open, focusReturn]);
  const acknowledged = useCallback((receipt: AcknowledgedChange) => {
    if (schedule) showScheduleReceipt(toast, schedule, receipt, onOpenWeek);
  }, [toast, schedule, onOpenWeek]);
  return <ShellEditSheets {...sheets} onScheduleAcknowledged={acknowledged} />;
}

/* ---------------- fallback home: today.account-entry without a workout start (training leaf owns it) ---------------- */

function TodayEntry({ ctx }: { ctx: HomeSlotContext }) {
  const { account, activePlan } = ctx;
  const name = account.profile.name;
  const today = new Date().toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  const sets = activePlan?.items.reduce((n, i) => n + i.setTarget, 0) ?? 0;
  return (
    <Screen testID="screen-today" nav={(
      <Nav leading={<Wordmark />} trailing={(
        <View style={s.navTrail}>
          <Txt role="meta" tone="secondary">{today}</Txt>
          <Pressable testID="a-account-entry" accessibilityRole="button" accessibilityLabel={`Settings, ${name}`} onPress={() => ctx.openSettings()} style={s.avatar}>
            <Txt role="bodyStrong">{(name.trim()[0] ?? '·').toUpperCase()}</Txt>
          </Pressable>
        </View>
      )} />
    )}>
      <Gutter>
        <Title display text={`Hello, ${name}.`} testID="a-today-title" />
        <Subtitle text="Let’s make room to move." />
      </Gutter>
      <Gutter style={s.gap32}><Art /></Gutter>
      <Gutter style={s.gap32}>
        {activePlan ? (
          <View style={s.session}>
            <Txt role="sectionTitle">{activePlan.name}</Txt>
            <MetaLine items={[`${activePlan.minutes} minutes`, movementWord(activePlan.items.length), setWord(sets)]} />
          </View>
        ) : (
          <PrimaryAction label="Create a plan" icon="plus" captureId="a-today-primary" onPress={() => ctx.openPlans()} />
        )}
      </Gutter>
    </Screen>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1, backgroundColor: t.color.canvas },
  hidden: { display: 'none' },
  layer: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: t.color.canvas },
  gap32: { marginTop: t.space.s32 },
  session: { gap: t.space.s8 },
  navTrail: { flexDirection: 'row', alignItems: 'center', gap: t.space.s12 },
  avatar: {
    width: L.account.avatar, height: L.account.avatar, borderRadius: t.radius.capsule, backgroundColor: t.color.selection,
    alignItems: 'center', justifyContent: 'center',
  },
});
