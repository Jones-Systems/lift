import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, AppState } from 'react-native';
import * as Crypto from 'expo-crypto';
import { createPhoneSignInAttempt } from './api/phoneSignIn';
import { FeatureBoardResources } from './api/featureBoard';
import { CommunityResources } from './api/community';
import { ApiError, commandKey, freeRelease } from './api/client';
import type { AppMode } from './api/domain';
import { formResources } from './api/resources';
import { signInWithGoogle } from './api/googleSignIn';
import { googleSignInAvailable } from './native/googleSignIn';
import { signInWithFacebook } from './api/facebookSignIn';
import { facebookSignInAvailable } from './native/facebookSignIn';
import { signInWithApple } from './api/appleSignIn';
import { BodyFlow, bodyPrivacySummary } from './body';
import type { PhotoSession } from './body/qualifiedCapture';
import { bindFormNativeModule } from './native/runtime';
import type { FormSpeechNative } from './native/speech.types';
import { openAppSettings } from './native/openSettings';
import { createSharedVoice, type SharedVoiceScope, type SharedVoiceStandardConfiguration, type SharedVoiceStandardInvalidation } from './integration/sharedVoice';
import { nativeExportDelivery, nativeReceiptCustody } from './account-lifecycle/native';
import { createLifecycleSession, type LifecycleShellBinding } from './integration/lifecycleSession';
import { createCommandOwnerRegistry, type CommandConfirmationValidator, type CommandOwnerSession } from './integration/commandOwnerSession';
import { createActivitySession } from './integration/activitySession';
import { createStandardCoachingProducer } from './integration/standardCoachingSession';
import { createStandardCoachingTransport, type StandardCoachingTransportConfiguration } from './integration/standardCoachingTransport';
import { createManualProgressSession } from './integration/manualProgressSession';
import { validateManualCommandConfirmation } from './body/manualCommandConfirmation';
import { validateManualRetentionCommandConfirmation } from './body/manualRetentionConfirmation';
import type { StandardClientTurnPort, StandardVoiceHost } from './voice-coaching/standard';
import type { LocalTeardownResult, TeardownReason } from './voice-coaching/contracts';
import { resolvePresentationPolicy } from './integration/presentationPolicy';
import { observeSystemMotion } from './integration/systemMotion';
import { appModeFrom } from './settings/appMode';
import { createReminderChoices } from './reminders/choices';
import { createNativeReminders } from './reminders/native';
import { createReminderSync } from './reminders/sync';
import type { RemindersPort } from './reminders/port';
import {
  FormAccountApp, type FormAccountAppProps, type FormAccountSnapshot,
  type HomeSlotContext, type SaveResult, type SessionAction, type FeatureSlotContext, type SettingsReminders, type SpeechPort,
} from './features';

type RuntimeProps = Omit<FormAccountAppProps,
  'commandOwnerForSession' | 'lifecycleSession' | 'speech' | 'scopedSpeech' | 'appMode' | 'resources' | 'renderBody' | 'offerBodyScan' | 'renderActivity' | 'renderCommunity' | 'renderFeatureRequests' | 'onSessionAction'> & {
  resources?: FormAccountAppProps['resources'];
  /** Every build passes a home: the shell draws nothing there without one. */
  renderHome: NonNullable<FormAccountAppProps['renderHome']>;
  guidedPhotos?: boolean;
  standardNative?: SharedVoiceStandardConfiguration;
  standardTurn?: StandardClientTurnPort;
  standardTransport?: StandardCoachingTransportConfiguration;
  /** Local workout reminders. Omitted: the native expo-notifications adapter. null: reminders stay read-only. */
  reminders?: RemindersPort | null;
  validateConfirmation?: CommandConfirmationValidator;
  renderBody?: (ctx: FeatureSlotContext) => ReactNode;
  renderActivity?: (ctx: ActivityRuntimeContext) => ReactNode;
  renderCommunity?: (ctx: CommunityRuntimeContext) => ReactNode;
  renderFeatureRequests?: (ctx: FeatureBoardRuntimeContext) => ReactNode;
};

export type ActivityRuntimeContext = FeatureSlotContext & {
  activity: ReturnType<typeof createActivitySession>;
};
export type FeatureBoardRuntimeContext = FeatureSlotContext & { board: FeatureBoardResources };
export type CommunityRuntimeContext = FeatureSlotContext & { community: CommunityResources };

export function FormRuntime(props: RuntimeProps) {
  // Remove the hosts as well as their entry points. A hidden host can still observe purchases or probe a provider.
  const { resources = formResources, guidedPhotos, standardNative, standardTurn, standardTransport, onSnapshot, identity,
    renderSettings, renderBody, renderActivity, renderCommunity, renderFeatureRequests, validateConfirmation, reminders, ...slots } =
    freeRelease ? { ...props, guidedPhotos: false, standardNative: undefined, standardTurn: undefined, standardTransport: undefined,
      renderActivity: undefined, renderCommunity: undefined, renderFeatureRequests: undefined, renderHealth: undefined,
      renderMembership: undefined, renderPlusPreview: undefined, wrapMembership: undefined, onMemberships: undefined } : props;
  const bodyRenderer = useRef(renderBody);
  const bodyPresentationEnd = useRef<(() => void) | null>(null);
  if (bodyRenderer.current !== renderBody) {
    bodyRenderer.current = renderBody;
    // The departing boundary does not render when its renderer is removed.
    try { bodyPresentationEnd.current?.(); } catch { /* Captured account disposal retains the failure. */ }
  }
  const retainBodyPresentation = useCallback((end: () => void) => {
    bodyPresentationEnd.current = end;
    return () => { if (bodyPresentationEnd.current === end) bodyPresentationEnd.current = null; };
  }, []);
  const configuredStandardTurn = useMemo(() => standardTurn ?? createStandardCoachingTransport(resources.api, standardTransport),
    [resources, standardTurn, standardTransport]);
  const [photoCleanup] = useState(() => new Set<Promise<boolean>>());
  const [accountDisposals] = useState(() => new Map<string, Set<AccountDisposal>>());
  const selectedVoiceOwners = useCallback((scope: SharedVoiceScope) =>
    [...(accountDisposals.get(scope.account.authSessionId) ?? [])].filter(entry => entry.scope &&
      entry.scope.account.accountId === scope.account.accountId && entry.scope.account.accountEpoch === scope.account.accountEpoch &&
      entry.scope.account.authSessionId === scope.account.authSessionId), [accountDisposals]);
  const stopScopeConsumers = useCallback((scope: SharedVoiceScope, reason: TeardownReason) => {
    const attempts = selectedVoiceOwners(scope).map(entry => {
      try { return Promise.resolve(entry.stopImmediately?.(reason)); } catch (error) { return Promise.reject(error); }
    });
    return settleAudioStops(attempts);
  }, [selectedVoiceOwners]);
  const [voice] = useState(() => createSharedVoice({ speech: bindFormNativeModule<FormSpeechNative>('FormSpeech'), standard: standardNative,
    onStandardInvalidated(input) {
      for (const entry of selectedVoiceOwners(input.scope)) {
        try { const result = entry.stopInvalidated?.(input); if (result) void result.catch(() => {}); }
        catch { /* Continue matching original owners; the shared host still tears down its exact record. */ }
      }
    },
  }));
  const stopScopedVoice = useCallback((scope: SharedVoiceScope, reason: TeardownReason) => {
    const attempts: Promise<LocalTeardownResult>[] = [];
    try { attempts.push(stopScopeConsumers(scope, reason)); } catch (error) { attempts.push(Promise.reject(error)); }
    try { attempts.push(Promise.resolve(voice.stopScope(scope, reason))); } catch (error) { attempts.push(Promise.reject(error)); }
    return settleAudioStops(attempts);
  }, [stopScopeConsumers, voice]);
  useEffect(() => {
    const stopImmediately = (reason: TeardownReason) => {
      const captured = [...accountDisposals.values()].flatMap(entries => [...entries]);
      for (const entry of captured) {
        try { const result = entry.stopImmediately?.(reason); if (result) void result.catch(() => {}); }
        catch { /* Continue stopping each captured consumer and the shared host. */ }
      }
    };
    const auth = resources.api.subscribeAuthChanges(() => { stopImmediately('account_changed'); void voice.stop('account_changed'); });
    const app = AppState.addEventListener('change', state => {
      if (state !== 'active') { stopImmediately('background'); void voice.stop('background'); }
    });
    return () => { auth.remove(); app.remove(); stopImmediately('account_changed'); void voice.stop('account_changed'); };
  }, [voice, resources, accountDisposals]);
  useEffect(() => () => { void voice.dispose().catch(() => {}); }, [voice]);
  const scopedSpeech = useCallback((scope: SharedVoiceScope | null) => voice.speech(scope), [voice]);
  const [commandOwners] = useState(() => createCommandOwnerRegistry(validateConfirmation ?? ((intent, response) =>
    intent.operation === 'grant_manual_retention' || intent.operation === 'revoke_manual_retention'
      ? validateManualRetentionCommandConfirmation(intent, response)
      : validateManualCommandConfirmation(intent, response))));
  const commandOwnerForSession = useCallback((session: CommandOwnerSession) => commandOwners.forSession(session), [commandOwners]);
  const retainDisposal = useCallback<RetainAccountDisposal>((key, dispose, stopImmediately, metadata) => {
    let entries = accountDisposals.get(key);
    if (!entries) { entries = new Set(); accountDisposals.set(key, entries); }
    const retained = entries;
    const entry = { dispose, stopImmediately, ...metadata };
    retained.add(entry);
    return () => { retained.delete(entry); if (!retained.size && accountDisposals.get(key) === retained) accountDisposals.delete(key); };
  }, [accountDisposals]);
  // One reminders owner per runtime: it schedules from saved preferences and cancels on sign-out or account change.
  const [reminderPort] = useState(() => reminders === undefined ? createNativeReminders() : reminders);
  const [reminderChoices] = useState(() => createReminderChoices());
  const [reminderSync] = useState(() => reminderPort ? createReminderSync(reminderPort, reminderChoices) : null);
  const lifecycleSession = useCallback((shell: LifecycleShellBinding) => createLifecycleSession({
    api: resources.api, shell, receiptCustody: nativeReceiptCustody, accountClosure: true,
    deliverExport: nativeExportDelivery,
    captureResources() {
      return commandOwners.captureCleanup({ accountId: shell.accountId,
        sessionGeneration: shell.sessionKey, resources }, [...(accountDisposals.get(shell.sessionKey) ?? [])].map(entry => entry.dispose));
    },
    stopAudio: () => stopScopedVoice(shell.voiceScope, 'account_changed'),
    async cancelReminders() {
      await reminderSync?.cancelAll();
      const error = reminderSync?.state().error;
      if (error) throw new Error(error);
    },
  }), [resources, accountDisposals, commandOwners, stopScopedVoice, reminderSync]);
  const [appMode, setAppMode] = useState<AppMode>('basic');
  const [reduceMotion, setReduceMotion] = useState<boolean | null>(null);
  useEffect(() => observeSystemMotion(AccessibilityInfo, setReduceMotion), []);
  const settingsReminders = useMemo<SettingsReminders | undefined>(() => reminderPort && reminderSync ? {
    permission: () => reminderPort.permission(),
    async requestPermission() {
      const permission = await reminderPort.requestPermission();
      void reminderSync.refresh();
      return permission;
    },
    openSettings: () => reminderPort.openSettings(),
    loadChoice: accountId => reminderChoices.load(accountId),
    async saveChoice(accountId, choice) {
      await reminderChoices.save(accountId, choice);
      await reminderSync.refresh();
      const { error } = reminderSync.state();
      if (error !== null) throw new Error(error);
    },
  } : undefined, [reminderPort, reminderSync, reminderChoices]);
  useEffect(() => {
    if (!reminderSync) return;
    // Permission, the time zone or the clock can change while Form is in the background.
    const subscription = AppState.addEventListener('change', state => { if (state === 'active') void reminderSync.refresh(); });
    return () => { subscription.remove(); };
  }, [reminderSync]);
  const receiveSnapshot = useCallback((snapshot: FormAccountSnapshot) => {
    setAppMode(appModeFrom(snapshot.account));
    void reminderSync?.observe(snapshot);
    onSnapshot?.(snapshot);
  }, [onSnapshot, reminderSync]);

  const runtimeIdentity = useMemo(() => freeRelease ? {} : identity ?? (resources === formResources ? {
    apple: signInWithApple,
    ...(googleSignInAvailable() ? { google: signInWithGoogle } : {}),
    ...(facebookSignInAvailable() ? { facebook: signInWithFacebook } : {}),
    phoneFactory: (guard: import('./api/transport').AuthAttemptGuard) => createPhoneSignInAttempt(resources.api, {
      randomBytes32: () => Crypto.getRandomBytesAsync(32), isCurrentSession: guard.isCurrent,
    }),
  } : {}), [identity, resources]);

  const sessionAction = useCallback(async (action: SessionAction): Promise<SaveResult<null>> => {
    try {
      if (action === 'revokeAllSessions') await resources.api.revokeAllSessions();
      else await resources.api.revokeOtherSessions();
      return { status: 'saved', value: null };
    } catch (error) {
      if (error instanceof ApiError && !error.effectUnknown) return { status: 'failed', error };
      return { status: 'unknown', retry: () => sessionAction(action) };
    }
  }, [resources]);
  const activitySpeech = useCallback((ctx: FeatureSlotContext) => scopedSpeech(ctx.voiceScope ?? null), [scopedSpeech]);

  return <FormAccountApp
    {...slots}
    onOpenSystemSettings={slots.onOpenSystemSettings ?? openAppSettings}
    resources={resources}
    onBeforeVoiceExit={input => {
      void stopScopedVoice(input.scope, input.reason).catch(() => {});
      slots.onBeforeVoiceExit?.(input);
    }}
    scopedSpeech={scopedSpeech}
    lifecycleSession={lifecycleSession}
    commandOwnerForSession={commandOwnerForSession}
    appMode={appMode}
    identity={runtimeIdentity}
    onSnapshot={receiveSnapshot}
    renderHome={slots.renderHome ? (ctx) => slots.renderHome!({
      ...ctx, presentation: resolvePresentationPolicy(ctx.account.preferences, reduceMotion),
      ...(configuredStandardTurn ? { renderSpokenCoaching: fallback => <SpokenCoachingBoundary key={ctx.sessionGeneration}
        ctx={ctx} fallback={fallback} retainDisposal={retainDisposal} standardHost={voice} standardTurn={configuredStandardTurn} /> } : {}),
    }) : undefined}
    renderCommunity={renderCommunity ? (ctx) => <CommunityBoundary
      key={ctx.sessionGeneration}
      ctx={{ ...ctx, presentation: resolvePresentationPolicy(ctx.account.preferences, reduceMotion) }}
      render={renderCommunity}
      retainDisposal={retainDisposal}
    /> : undefined}
    onSessionAction={sessionAction}
    renderFeatureRequests={renderFeatureRequests ? (ctx) => <FeatureBoardBoundary
      key={ctx.sessionGeneration}
      ctx={{ ...ctx, presentation: resolvePresentationPolicy(ctx.account.preferences, reduceMotion) }}
      render={renderFeatureRequests}
      retainDisposal={retainDisposal}
    /> : undefined}
    renderActivity={renderActivity ? (ctx) => <ActivityBoundary
      key={ctx.sessionGeneration}
      ctx={{ ...ctx, presentation: resolvePresentationPolicy(ctx.account.preferences, reduceMotion) }}
      render={renderActivity}
      speech={activitySpeech}
      standardHost={voice}
      standardTurn={configuredStandardTurn}
      retainDisposal={retainDisposal}
    /> : undefined}
    renderSettings={(ctx) => renderSettings({ ...ctx, bodyPrivacy: bodyPrivacySummary(undefined, { bodyScan: guidedPhotos === true }),
      presentation: resolvePresentationPolicy(ctx.account.preferences, reduceMotion),
      ...(settingsReminders ? { reminders: settingsReminders } : {}) })}
    offerBodyScan={guidedPhotos === true && !renderBody}
    renderBody={(ctx, entry) => renderBody ? <ManualProgressBoundary
      key={ctx.sessionGeneration} ctx={ctx} render={renderBody} retainDisposal={retainDisposal}
      rendererCurrent={() => bodyRenderer.current === renderBody} retainPresentation={retainBodyPresentation}
    /> : guidedPhotos === true ? <PhotoBoundary key={ctx.sessionGeneration} ctx={ctx} entry={entry}
      retainDisposal={retainDisposal} outstanding={photoCleanup} />
      : <BodyFlow key={ctx.sessionGeneration} accountId={ctx.account.accountId} appMode={ctx.appMode} onClose={ctx.close} />}
  />;
}

type VoiceStopMetadata = Readonly<{
  scope: SharedVoiceScope;
  stopInvalidated?: (input: SharedVoiceStandardInvalidation) => Promise<LocalTeardownResult> | null;
}>;
type ImmediateVoiceStop = (reason: TeardownReason) => void | Promise<LocalTeardownResult>;
type AccountDisposal = Readonly<{ dispose: () => Promise<void>; stopImmediately?: ImmediateVoiceStop }> & Partial<VoiceStopMetadata>;
type RetainAccountDisposal = (sessionKey: string, dispose: () => Promise<void>, stopImmediately?: ImmediateVoiceStop,
  metadata?: VoiceStopMetadata) => () => void;

// A photo visit belongs to the original sign-in. The camera stays unavailable until the
// native and analysis qualifications pass. Manual entry works even during uncertain cleanup.
function PhotoBoundary({ ctx, entry, retainDisposal, outstanding }: {
  ctx: FeatureSlotContext;
  entry?: 'scan';
  retainDisposal: RetainAccountDisposal;
  outstanding: Set<Promise<boolean>>;
}) {
  const [session, setSession] = useState<PhotoSession | null>();
  useEffect(() => {
    if (outstanding.size || !ctx.isCurrentSession()) { setSession(null); return; }
    const controller = new AbortController();
    const pending = new Set<Promise<boolean>>();
    const current = () => !controller.signal.aborted && ctx.isCurrentSession();
    const stop = () => controller.abort();
    const dispose = async () => {
      stop();
      // The visit's abort listener hands off cleanup synchronously.
      const results = await Promise.all(pending);
      if (results.includes(false)) throw new Error('Photo cleanup not confirmed');
    };
    const release = retainDisposal(ctx.sessionGeneration, dispose, reason => {
      if (reason === 'account_changed') stop();
    });
    setSession({
      accountId: ctx.account.accountId, sessionGeneration: ctx.sessionGeneration,
      signal: controller.signal, isCurrentSession: current, createRequestId: commandKey,
      retainCleanup(result) {
        const confirmed = result.then(receipt => receipt.status === 'released', () => false);
        pending.add(confirmed);
        outstanding.add(confirmed);
        void confirmed.then(ok => {
          if (ok) { pending.delete(confirmed); outstanding.delete(confirmed); }
        });
      },
    });
    // Keep a failing release registered for account teardown, even after leaving Body.
    return () => { void dispose().then(release, () => {}); };
  }, [ctx.sessionGeneration, ctx.account.accountId, ctx.resources, retainDisposal, outstanding]);
  const valid = session?.accountId === ctx.account.accountId && session.sessionGeneration === ctx.sessionGeneration
    && session.isCurrentSession() && ctx.isCurrentSession();
  // Wait for the original sign-in's photo session before mounting direct consent.
  if (entry && session === undefined) return null;
  return <BodyFlow accountId={ctx.account.accountId} appMode={ctx.appMode} onClose={ctx.close} entry={valid ? entry : undefined} resources={ctx.resources}
    photoSession={valid ? session : undefined} />;
}

async function settleAudioStops(attempts: readonly Promise<LocalTeardownResult | void>[]): Promise<LocalTeardownResult> {
  const results = await Promise.allSettled(attempts);
  const failedSteps: string[] = [];
  let incomplete = false;
  for (const result of results) {
    if (result.status === 'rejected') { incomplete = true; failedSteps.push('voice_stop'); }
    else if (result.value) {
      failedSteps.push(...result.value.failedSteps);
      if (result.value.status !== 'released' || result.value.failedSteps.length > 0) incomplete = true;
    }
  }
  return Object.freeze({ status: incomplete ? 'incomplete' : 'released', failedSteps: Object.freeze(failedSteps) });
}

function ManualProgressBoundary({ ctx, render, retainDisposal, rendererCurrent, retainPresentation }: {
  ctx: FeatureSlotContext;
  render: (ctx: FeatureSlotContext) => ReactNode;
  retainDisposal: RetainAccountDisposal;
  rendererCurrent(): boolean;
  retainPresentation(end: () => void): () => void;
}) {
  const physical = useRef({ resources: ctx.resources, generation: ctx.sessionGeneration, accountId: ctx.account.accountId,
    owner: ctx.commandOwner, render, scope: ctx.voiceScope });
  physical.current = { resources: ctx.resources, generation: ctx.sessionGeneration, accountId: ctx.account.accountId,
    owner: ctx.commandOwner, render, scope: ctx.voiceScope };
  const [binding, setBinding] = useState<{
    session: ReturnType<typeof createManualProgressSession>;
    isCurrentPresentation(): boolean;
    endPresentation(): void;
    close(): void;
  } | null>(null);
  if (binding && !binding.isCurrentPresentation()) {
    try { binding.endPresentation(); } catch { /* The captured registry disposer retains this failure. */ }
  }
  useEffect(() => {
    const original = physical.current, scope = original.scope;
    const coordinates = scope && Object.freeze({ ...scope.account });
    const scopeMatches = !coordinates || (coordinates.accountId === original.accountId && coordinates.authSessionId === original.generation &&
      Number.isSafeInteger(coordinates.accountEpoch) && coordinates.accountEpoch >= 0);
    const isCurrentPresentation = () => rendererCurrent() && scopeMatches && physical.current.resources === original.resources &&
      physical.current.generation === original.generation && physical.current.accountId === original.accountId &&
      physical.current.owner === original.owner && physical.current.render === original.render && physical.current.scope === scope &&
      (!coordinates || (scope?.account.accountId === coordinates.accountId && scope.account.authSessionId === coordinates.authSessionId &&
        scope.account.accountEpoch === coordinates.accountEpoch));
    const session = createManualProgressSession(ctx);
    const originalClose = ctx.close.bind(ctx), hostCurrent = ctx.isCurrentSession.bind(ctx);
    let ended = false, failed = false, failure: unknown;
    const endPresentation = () => {
      if (!ended) {
        ended = true;
        try { session.dispose(); } catch (error) { failed = true; failure = error; }
      }
      if (failed) throw failure;
    };
    const close = () => {
      if (ended || !isCurrentPresentation() || !hostCurrent()) return;
      try { endPresentation(); }
      finally { if (isCurrentPresentation() && hostCurrent()) originalClose(); }
    };
    if (!scopeMatches) endPresentation();
    const releasePresentation = retainPresentation(endPresentation);
    setBinding({ session, isCurrentPresentation, endPresentation, close });
    const dispose = async () => { endPresentation(); };
    const release = retainDisposal(ctx.sessionGeneration, dispose, endPresentation, scope && scopeMatches ? { scope } : undefined);
    return () => {
      releasePresentation(); release();
      try { endPresentation(); } catch { /* Already retained for any captured account cleanup. */ }
    };
  }, [ctx.resources, ctx.sessionGeneration, ctx.account.accountId, ctx.commandOwner, ctx.voiceScope,
    ctx.voiceScope?.account.accountId, ctx.voiceScope?.account.authSessionId, ctx.voiceScope?.account.accountEpoch, render, retainDisposal, retainPresentation]);
  return binding && binding.isCurrentPresentation() && ctx.isCurrentSession()
    ? <>{render({ ...ctx, close: binding.close, createManualProgress: binding.session.create })}</> : null;
}

function CommunityBoundary({ ctx, render, retainDisposal }: {
  retainDisposal: RetainAccountDisposal;
  ctx: FeatureSlotContext; render: (ctx: CommunityRuntimeContext) => ReactNode;
}) {
  const [binding, setBinding] = useState<{
    resources: FeatureSlotContext['resources']; generation: FeatureSlotContext['sessionGeneration']; community: CommunityResources;
  } | null>(null);
  useEffect(() => {
    let mounted = true;
    const community = new CommunityResources(ctx.resources.api, () => mounted && ctx.isCurrentSession());
    setBinding({ resources: ctx.resources, generation: ctx.sessionGeneration, community });
    const dispose = async () => { mounted = false; community.dispose(); };
    const release = retainDisposal(ctx.sessionGeneration, dispose);
    return () => { release(); void dispose().catch(() => {}); };
  }, [ctx.sessionGeneration, ctx.resources, retainDisposal]);
  return binding && binding.resources === ctx.resources && binding.generation === ctx.sessionGeneration && ctx.isCurrentSession()
    ? <>{render({ ...ctx, community: binding.community })}</> : null;
}

function FeatureBoardBoundary({ ctx, render, retainDisposal }: {
  retainDisposal: RetainAccountDisposal;
  ctx: FeatureSlotContext; render: (ctx: FeatureBoardRuntimeContext) => ReactNode;
}) {
  const [binding, setBinding] = useState<{
    resources: FeatureSlotContext['resources']; generation: FeatureSlotContext['sessionGeneration']; board: FeatureBoardResources;
  } | null>(null);
  useEffect(() => {
    let mounted = true;
    const board = new FeatureBoardResources(ctx.resources.api, () => mounted && ctx.isCurrentSession());
    setBinding({ resources: ctx.resources, generation: ctx.sessionGeneration, board });
    const dispose = async () => { mounted = false; board.dispose(); };
    const release = retainDisposal(ctx.sessionGeneration, dispose);
    return () => { release(); void dispose().catch(() => {}); };
  }, [ctx.sessionGeneration, ctx.resources, retainDisposal]);
  return binding && binding.resources === ctx.resources && binding.generation === ctx.sessionGeneration && ctx.isCurrentSession()
    ? <>{render({ ...ctx, board: binding.board })}</> : null;
}

/** Owns one visit to the Coach tab: leaving it, signing out or switching account stops the audio and cancels the request. */
function SpokenCoachingBoundary({ ctx, fallback, retainDisposal, standardHost, standardTurn }: {
  ctx: Pick<HomeSlotContext, 'account' | 'resources' | 'sessionGeneration' | 'voiceScope' | 'isCurrentSession'>;
  fallback: ReactNode;
  retainDisposal: RetainAccountDisposal;
  standardHost: StandardVoiceHost;
  standardTurn: StandardClientTurnPort;
}) {
  const { resources, sessionGeneration, voiceScope, isCurrentSession } = ctx, { accountId } = ctx.account;
  const [coaching, setCoaching] = useState<ReturnType<typeof createStandardCoachingProducer> | null>(null);
  useEffect(() => {
    let mounted = true;
    const next = createStandardCoachingProducer({ resources, accountId, sessionGeneration, scope: voiceScope,
      isCurrentSession: () => mounted && isCurrentSession(), host: standardHost, turn: standardTurn, newSessionId: commandKey });
    setCoaching(next);
    const dispose = async () => {
      mounted = false;
      const receipt = await next.dispose();
      if (receipt.status !== 'released' || receipt.failedSteps.length > 0) throw receipt;
    };
    const release = retainDisposal(sessionGeneration, dispose, next.stop,
      next.scope ? { scope: next.scope, stopInvalidated: next.stopInvalidated } : undefined);
    return () => { release(); setCoaching(null); void dispose().catch(() => {}); };
  }, [resources, accountId, sessionGeneration, voiceScope, isCurrentSession, retainDisposal, standardHost, standardTurn]);
  if (!coaching) return <>{fallback}</>;
  const { StandardCoach } = require('./features/adaptive/StandardCoach') as typeof import('./features/adaptive/StandardCoach');
  return <StandardCoach canRecord={async () => await standardHost.standardReady?.() === true}
    readUsage={() => resources.api.request('/v1/usage')} create={coaching.create} fallback={fallback} />;
}

function ActivityBoundary({ ctx, render, speech, retainDisposal, standardHost, standardTurn }: {
  retainDisposal: RetainAccountDisposal;
  ctx: FeatureSlotContext;
  render: (ctx: ActivityRuntimeContext) => ReactNode;
  speech: (ctx: FeatureSlotContext) => SpeechPort;
  standardHost: StandardVoiceHost;
  standardTurn?: StandardClientTurnPort;
}) {
  const physical = useRef({ resources: ctx.resources, generation: ctx.sessionGeneration, scope: ctx.voiceScope, standardHost, standardTurn });
  physical.current = { resources: ctx.resources, generation: ctx.sessionGeneration, scope: ctx.voiceScope, standardHost, standardTurn };
  const [binding, setBinding] = useState<{
    resources: FeatureSlotContext['resources']; generation: FeatureSlotContext['sessionGeneration']; activity: ReturnType<typeof createActivitySession>;
    coaching: ReturnType<typeof createStandardCoachingProducer>;
  } | null>(null);
  useEffect(() => {
    let mounted = true;
    const original = physical.current;
    const current = () => mounted && physical.current.resources === original.resources && physical.current.generation === original.generation &&
      physical.current.scope === original.scope && physical.current.standardHost === original.standardHost &&
      physical.current.standardTurn === original.standardTurn && ctx.isCurrentSession();
    const next = createActivitySession({
      sessionGeneration: ctx.sessionGeneration,
      isCurrentSession: current,
      api: ctx.resources.api,
      auth: ctx.resources.api.captureAuthContext(),
    }, commandKey, speech(ctx));
    const coaching = createStandardCoachingProducer({ resources: ctx.resources, accountId: ctx.account.accountId,
      sessionGeneration: ctx.sessionGeneration, scope: ctx.voiceScope, isCurrentSession: current,
      host: standardHost, turn: standardTurn, newSessionId: commandKey });
    setBinding({ resources: ctx.resources, generation: ctx.sessionGeneration, activity: next, coaching });
    const subscription = AppState.addEventListener('change', state => {
      if (state !== 'active') void next.background().catch(() => {});
    });
    let disposal: Promise<void> | undefined;
    const dispose = () => {
      mounted = false;
      subscription.remove();
      disposal ??= Promise.allSettled([
        Promise.resolve().then(() => next.dispose()),
        Promise.resolve().then(() => coaching.dispose()).then(receipt => {
          if (receipt.status !== 'released' || receipt.failedSteps.length > 0) throw receipt;
        }),
      ]).then(results => {
        if (results[1].status === 'rejected') throw results[1].reason;
        for (const result of results) if (result.status === 'rejected') throw result.reason;
      });
      return disposal;
    };
    const release = retainDisposal(ctx.sessionGeneration, dispose, coaching.stop,
      coaching.scope ? { scope: coaching.scope, stopInvalidated: coaching.stopInvalidated } : undefined);
    return () => { release(); void dispose().catch(() => {}); };
  }, [ctx.sessionGeneration, ctx.resources, ctx.voiceScope, speech, retainDisposal, standardHost, standardTurn]);
  return binding && binding.resources === ctx.resources && binding.generation === ctx.sessionGeneration && ctx.isCurrentSession()
    ? <>{render({ ...ctx, activity: binding.activity, createStandardCoaching: binding.coaching.create })}</> : null;
}
