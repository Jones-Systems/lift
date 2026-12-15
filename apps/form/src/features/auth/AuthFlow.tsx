// sign-in, email and phone (form-onboarding v1). Providers appear only when the server reports them configured
// AND a client port exists; nothing is simulated. Every success comes from a stored server session.
import {
  useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentProps, type ReactNode, type RefObject,
} from 'react';
import { AppState, View } from 'react-native';
import { createAuthSession, type AuthSession } from '../../integration/authSession';
import { ApiError } from '../../api/client';
import { phoneChallengeEnd } from '../../api/phoneSignIn';
import { googleSignInConfigured } from '../../api/transport';
import type { Capabilities } from '../../api/domain';
import type { FormResources } from '../../api/resources';
import type { IdentityPorts, PhoneAuthPort, PhoneChallenge } from '../contract';
import { useCommandKey } from '../shared/commands';
import { t } from '../shared/tokens';
import { COPY, errorCopy, isUserCancel } from '../shared/copy';
import { BuildInfo, isDisabledApiBase } from '../shared/BuildInfo';
import {
  Art, Gutter, InlineStatus, Nav, Notice, OutlineAction, PlainAction, PrimaryAction, Screen, Stack, Subtitle, TextAnswer, Title, Txt, Wordmark,
} from '../shared/ui';
import {
  PASSWORD_METER_SEGMENTS, authRouteDirection, displayNumber, emailErrorText, emailFieldErrors, emailFormValid, passwordHint,
  passwordMeter, phoneEcho, phoneStepDirection, resendClock, resendCountdownLabel, signInStatus, toE164,
  type AuthRouteName, type CapabilitiesState, type EmailField, type PhoneStep, type StepDirection,
} from './authForm';
import { CodeCells, FlowStep, StepTitle, haptic, useFocusTitleOnChange } from './authMotion';
import type { SignInButtons } from './NativeSignInButtons';

type Provider = 'apple' | 'google' | 'phone';
type Route = { name: 'sign-in' } | { name: 'email'; mode: 'sign-in' | 'create' } | { name: 'phone' };

/**
 * Optional entry framing for the account-last onboarding (v3). Absent, the entry is the plain sign-in screen,
 * byte for byte. `save-plan` frames the entry as saving the plan the person just shaped; `returning` retitles it
 * for someone who already has an account. `onBack` adds a Back on the entry route only; `prefillName` seeds the
 * create-account name field once.
 */
export type AuthVariant = 'save-plan' | 'returning';

export function AuthFlow({ resources, capabilities, capabilitiesFailed, identity, notice, onAuthenticated, onRetryCapabilities, onOpenClosureStatus, variant, onBack, prefillName }: {
  resources: FormResources;
  capabilities: Capabilities | null;
  /**
   * Why `capabilities` is null. True: the load failed (say so, offer Try again). False: it is still loading (say
   * nothing about providers and keep email available). Absent: null means failed, as it always did.
   */
  capabilitiesFailed?: boolean;
  identity?: IdentityPorts;
  /** Shown once on entry, e.g. the signed-out copy after a 401. */
  notice: string | null;
  onAuthenticated: () => void;
  onRetryCapabilities: () => void;
  onOpenClosureStatus?: () => void;
  variant?: AuthVariant;
  onBack?: () => void;
  prefillName?: string;
}) {
  const [route, setRoute] = useState<Route>({ name: 'sign-in' });
  const auth = useMemo(() => createAuthSession(resources.api, identity), [resources.api, identity]);
  const backgroundEpoch = useRef(0);
  const [, setBackgroundEpoch] = useState(0);
  useLayoutEffect(() => {
    auth.activate();
    const listener = AppState.addEventListener('change', state => {
      if (state === 'background') {
        auth.deactivate();
        setBackgroundEpoch(++backgroundEpoch.current);
      } else if (state === 'active' && !auth.isActive()) auth.activate();
    });
    return () => { listener.remove(); auth.deactivate(); };
  }, [auth]);
  const ports = { apple: identity?.apple, google: identity?.google, phone: auth.phone };
  const available = useMemo(() => {
    const auth = capabilities?.authentication;
    const on = (status: string | undefined) => !!status && status !== 'unconfigured';
    return {
      apple: on(auth?.apple?.status) && !!ports.apple,
      google: !!ports.google && !!ports.apple && resources.api.usesHttps && googleSignInConfigured(auth),
      phone: on(auth?.phone?.status) && !!ports.phone,
    } satisfies Record<Provider, boolean>;
  }, [capabilities, identity?.apple, identity?.google, auth, resources.api]);
  // The signed-out notice belongs to the entry screen, which remounts on every route change, so whether it was seen
  // lives here. Any provider press or navigation counts as seen.
  const [noticeDismissed, setNoticeDismissed] = useState(false);
  const navigate = (next: Route) => { auth.invalidate(); setRoute(next); setNoticeDismissed(true); };
  const capabilitiesState: CapabilitiesState = capabilities ? 'loaded' : (capabilitiesFailed ?? true) ? 'failed' : 'loading';

  const showPhone = route.name === 'phone' && available.phone;
  // The route on screen, and the side it entered from: forward away from the entry, back to it, still on first show.
  const shown: AuthRouteName = route.name === 'email' ? 'email' : showPhone ? 'phone' : 'sign-in';
  const lastShown = useRef<AuthRouteName>(shown);
  const enter = authRouteDirection(lastShown.current, shown);
  useEffect(() => { lastShown.current = shown; }, [shown]);
  const entry = route.name === 'email' ? (
    <EmailScreen auth={auth} capabilities={capabilities} mode={route.mode} prefillName={prefillName} enter={enter}
      onMode={(mode) => navigate({ name: 'email', mode })} onBack={() => navigate({ name: 'sign-in' })} onAuthenticated={onAuthenticated} />
  ) : !showPhone ? (
    <SignInScreen available={available} capabilities={capabilitiesState} notice={notice} noticeDismissed={noticeDismissed}
      invalidate={auth.invalidate} backgroundEpoch={backgroundEpoch}
      apiBaseUrl={resources.api.baseURL} variant={variant} onBack={onBack} enter={enter}
      onOpenClosureStatus={onOpenClosureStatus ? () => { auth.invalidate(); onOpenClosureStatus(); } : undefined}
      onEmail={() => navigate({ name: 'email', mode: variant === 'save-plan' ? 'create' : 'sign-in' })} onPhone={() => navigate({ name: 'phone' })}
      onIdentity={async (p) => { setNoticeDismissed(true); await auth.identity(p); onAuthenticated(); }} onRetryCapabilities={onRetryCapabilities} />
  ) : null;
  if (!ports.phone) return entry;

  // Keep the in-flight request owned until it settles, including after leaving the phone route.
  return (
    <>
      {entry}
      <PhoneScreen port={ports.phone} visible={showPhone} lifecycle={backgroundEpoch} invalidate={auth.invalidate} enter={enter}
        onBack={() => setRoute({ name: 'sign-in' })} onAuthenticated={onAuthenticated} />
    </>
  );
}

/**
 * Entrance for a screen reached from another auth route: its content slides in from that side with a quick fade
 * (FlowStep: Reduce Motion fades only, and a route change mid-flight retargets instead of restarting). The direction
 * is fixed when the screen mounts. The first screen shown does not move and renders exactly as it did without this.
 */
function RouteEntrance({ enter, children }: { enter: StepDirection; children: ReactNode }) {
  const [direction] = useState(enter);
  const [stepKey, setStepKey] = useState('arriving');
  useLayoutEffect(() => { if (direction !== 'none') setStepKey('arrived'); }, [direction]);
  if (direction === 'none') return <>{children}</>;
  return <FlowStep stepKey={stepKey} direction={direction}>{children}</FlowStep>;
}

/* ---------------- sign-in (entry root) ---------------- */

const SIGN_IN_SUBTITLE = 'Sign in to keep your plans, sets and coach notes with you.';
const ENTRY_COPY = {
  'save-plan': { title: 'Save your plan', subtitle: 'Create an account to build your plan and keep your workouts.' },
  returning: { title: 'Sign in to Form', subtitle: SIGN_IN_SUBTITLE },
} as const;

/** Each single status keeps the testID its predecessors had. */
const STATUS_ID = { capabilities: 'a-signin-error', identity: 'a-signin-error', notice: 'a-signin-notice', pending: 'a-signin-pending' } as const;

function SignInScreen({
  available, capabilities, notice, noticeDismissed, invalidate, backgroundEpoch, apiBaseUrl, variant, onBack, enter,
  onEmail, onPhone, onIdentity, onRetryCapabilities, onOpenClosureStatus,
}: {
  available: Record<Provider, boolean>; capabilities: CapabilitiesState; notice: string | null; noticeDismissed: boolean;
  invalidate: () => void; backgroundEpoch: RefObject<number>; onOpenClosureStatus?: () => void;
  apiBaseUrl: string; variant?: AuthVariant; onBack?: () => void; enter: StepDirection;
  onEmail: () => void; onPhone: () => void; onIdentity: (p: 'apple' | 'google') => Promise<void>; onRetryCapabilities: () => void;
}) {
  const [active, setActive] = useState<'apple' | 'google' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const capabilitiesLoaded = capabilities === 'loaded';
  const pending = capabilitiesLoaded && !available.apple && !available.google && !available.phone;
  // Until providers are known, email is the way in, so it stays usable while they load or if they failed to.
  const emailFirst = !capabilitiesLoaded || pending;
  const statusCapabilities = capabilities === 'failed' && isDisabledApiBase(apiBaseUrl) ? 'loading' : capabilities;
  const status = signInStatus({
    capabilities: statusCapabilities, providersPending: pending, identityError: error, shellNotice: notice, noticeDismissed,
    networkCopy: COPY.network, pendingCopy: COPY.providersPending,
  });
  const inFlight = useRef<{ provider: 'apple' | 'google'; epoch: number } | null>(null);
  const [NativeButtons, setNativeButtons] = useState<SignInButtons | null>(null);
  useEffect(() => {
    if (!available.google) { setNativeButtons(null); return; }
    let current = true;
    void import('./NativeSignInButtons').then(module => module.loadNativeSignInButtons())
      .then(buttons => { if (current) setNativeButtons(() => buttons); })
      .catch(() => { if (current) setNativeButtons(null); });
    return () => { current = false; };
  }, [available.google]);
  useLayoutEffect(() => {
    setActive(null);
    return () => { inFlight.current = null; };
  }, [invalidate]);
  useLayoutEffect(() => {
    if (inFlight.current && !available[inFlight.current.provider]) invalidate();
  }, [available, invalidate]);

  const run = async (p: 'apple' | 'google') => {
    if (inFlight.current || !available[p]) return;
    const attempt = { provider: p, epoch: backgroundEpoch.current };
    inFlight.current = attempt;
    setActive(p); setError(null);
    try { await onIdentity(p); }
    catch (e) {
      if (inFlight.current !== attempt || isUserCancel(e)) return;
      if (p === 'apple') setError(errorCopy(e));
      else if (e instanceof ApiError && (e.originalEffectUnknown || e.effectUnknown))
        setError('We couldn’t confirm your sign-in. Check your account before trying again.');
      else if (e instanceof ApiError && (e.code === 'google_interrupted' ||
        (e.code === 'session_changed' && attempt.epoch !== backgroundEpoch.current)))
        setError('Google sign-in was interrupted. Use email, or fully close and reopen Form if Google won’t start again.');
      else if (e instanceof ApiError && e.code === 'registration_unavailable') setError(COPY.registrationUnavailable);
      else if (!(e instanceof ApiError && e.code === 'session_changed'))
        setError('We couldn’t confirm your Google sign-in. Try again, or use your email.');
    } finally {
      if (inFlight.current === attempt) { inFlight.current = null; setActive(null); }
    }
  };

  return (
    <Screen testID="screen-sign-in" nav={onBack ? <Nav back="Back" onBack={onBack} /> : <Nav leading={<Wordmark />} />}>
      <RouteEntrance enter={enter}>
      <Gutter>
        <Title text={variant ? ENTRY_COPY[variant].title : 'Step onto the mat.'} display testID="a-signin-title" />
        <Subtitle text={variant ? ENTRY_COPY[variant].subtitle : SIGN_IN_SUBTITLE} />
        {variant === 'save-plan' ? (
          <View style={{ gap: t.space.s8, marginTop: t.space.s12 }}>
            <Txt role="meta" tone="secondary" testID="a-save-existing">Already have an account? These buttons sign you in too.</Txt>
            <Txt role="meta" tone="secondary" testID="a-save-invite">Form is invite-only for now. Use the email you were invited with.</Txt>
          </View>
        ) : null}
      </Gutter>
      <Gutter style={{ marginTop: t.space.s32 }}><Art /></Gutter>
      <Gutter style={{ marginTop: t.space.s32 }}>
        <Stack gap="s16">
          {status ? (
            <Notice kind={status.tone} text={status.text} captureId={STATUS_ID[status.kind]}
              announce={status.kind === 'identity' || status.kind === 'notice'}
              action={status.retry ? { label: 'Try again', onPress: onRetryCapabilities } : undefined} />
          ) : null}
          {emailFirst ? (
            <PrimaryAction label="Continue with email" captureId="a-signin-email" onPress={onEmail} />
          ) : (
            <Stack gap="s12">
              {available.google && NativeButtons ? (
                <NativeButtons active={active} onPress={run} />
              ) : available.apple ? (
                <OutlineAction label={active === 'apple' ? 'Waiting for Apple…' : 'Continue with Apple'} testID="a-signin-apple"
                  loading={active === 'apple'} disabled={!!active && active !== 'apple'} onPress={() => void run('apple')} />
              ) : null}
              {available.phone ? (
                <OutlineAction label="Continue with phone number" testID="a-signin-phone" disabled={!!active} onPress={onPhone} />
              ) : null}
            </Stack>
          )}
        </Stack>
        {emailFirst ? null : <View style={{ marginTop: t.space.s8 }}><PlainAction label="Use email instead" captureId="a-signin-email-link" onPress={onEmail} chevron={null} /></View>}
        <Txt role="meta" tone="secondary" style={{ marginTop: t.space.s16 }}>By continuing you agree to the Terms and Privacy Policy.</Txt>
        {onOpenClosureStatus ? <PlainAction label="Check an account closure request" captureId="a-closure-status"
          onPress={() => { if (!inFlight.current) onOpenClosureStatus(); }} chevron={null} /> : null}
        {!capabilitiesLoaded ? <BuildInfo key={apiBaseUrl} apiBaseUrl={apiBaseUrl} /> : null}
      </Gutter>
      </RouteEntrance>
    </Screen>
  );
}

/* ---------------- email ---------------- */

function EmailScreen({ auth, capabilities, mode, prefillName, enter, onMode, onBack, onAuthenticated }: {
  auth: AuthSession; capabilities: Capabilities | null; mode: 'sign-in' | 'create'; prefillName?: string; enter: StepDirection;
  onMode: (mode: 'sign-in' | 'create') => void; onBack: () => void; onAuthenticated: () => void;
}) {
  const [name, setName] = useState(prefillName ?? '');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ text: string; field: boolean } | null>(null);
  // Fields the person has moved past. Typing in a later field counts as leaving the earlier ones, so a message never
  // appears under the field being typed in.
  const [touched, setTouched] = useState<ReadonlySet<EmailField>>(() => new Set());
  const create = mode === 'create';
  const registrationOpen = capabilities?.authentication.emailPassword.registration === 'allowlist';
  const valid = emailFormValid({ mode, name, email, password });
  const fieldErrors = emailFieldErrors({ mode, name, email, password, touched });
  const hint = passwordHint(mode, password);
  const meter = passwordMeter(mode, password);
  useFocusTitleOnChange(mode, 'a-email-title');

  const touch = (...fields: EmailField[]) => setTouched((seen) => (fields.every((field) => seen.has(field)) ? seen : new Set([...seen, ...fields])));
  const clearRejection = () => { if (error?.field) setError(null); };

  const submit = async () => {
    if (busy) return;
    if (!valid) { touch('name', 'email', 'password'); return; }
    setBusy(true); setError(null);
    try {
      if (create) await auth.signUp(name.trim(), email.trim(), password);
      else await auth.signIn(email.trim(), password);
      onAuthenticated();
    } catch (e) {
      const invalid = e instanceof ApiError && e.status === 401;
      setError({ text: invalid ? COPY.invalidCredentials : errorCopy(e), field: invalid });
      if (invalid) haptic('error');
    } finally { setBusy(false); }
  };

  return (
    <Screen testID="screen-email" nav={<Nav back="Sign in" onBack={onBack} />}>
      <RouteEntrance enter={enter}>
      <FlowStep stepKey={mode} direction={create ? 'forward' : 'back'}>
        <Gutter>
          <StepTitle text={create ? 'Create your account' : 'Sign in with email'} testID="a-email-title" />
          <Subtitle text={create ? 'Form is invite-only for now. Use the email address you were invited with.' : 'Use the email and password for your Form account.'} />
        </Gutter>
        <Gutter style={{ marginTop: t.space.s32, gap: t.space.s20 }}>
          {create ? (
            <TextAnswer label="First name" value={name} onChangeText={setName} testID="a-name-field"
              autoComplete="given-name" textContentType="givenName" maxLength={100}
              errorMessage={fieldErrors.name ? emailErrorText(fieldErrors.name) : null} />
          ) : null}
          <TextAnswer label="Email" value={email} onChangeText={(next) => { setEmail(next); touch('name'); clearRejection(); }} testID="a-email-field"
            keyboardType="email-address" autoComplete="email" textContentType="username" autoCapitalize="none" maxLength={254}
            error={!!error?.field} errorMessage={fieldErrors.email ? emailErrorText(fieldErrors.email) : null} />
          <TextAnswer label="Password" value={password} onChangeText={(next) => { setPassword(next); touch('name', 'email'); clearRejection(); }}
            testID="a-password-field" secure={!show}
            autoComplete={create ? 'new-password' : 'current-password'} textContentType={create ? 'newPassword' : 'password'}
            autoCapitalize="none" maxLength={128} error={!!error?.field} onSubmitEditing={() => void submit()}
            errorMessage={error?.field ? error.text : fieldErrors.password ? emailErrorText(fieldErrors.password) : null}
            trailing={<PlainAction label={show ? 'Hide' : 'Show'} chevron={null} onPress={() => setShow(!show)}
              accessibilityLabel={show ? 'Hide password' : 'Show password'} />} />
          {meter ? (
            <View style={{ gap: t.space.s8 }}>
              <PasswordMeter lit={meter.lit} met={meter.met} invalid={!!fieldErrors.password} />
              {hint && !fieldErrors.password ? <Txt role="meta" tone="secondary" testID="a-password-hint">{hint}</Txt> : null}
            </View>
          ) : null}
        </Gutter>
        <Gutter style={{ marginTop: t.space.s32, gap: t.space.s8 }}>
          {error && !error.field ? <InlineStatus tone="error" message={error.text} testID="a-email-error" /> : null}
          <PrimaryAction label={create ? 'Create account' : 'Sign in'} captureId="a-email-submit" onPress={() => void submit()}
            disabled={!valid} loading={busy} />
          {registrationOpen || create ? (
            <PlainAction label={create ? 'I already have an account' : 'Create an account'} captureId="a-email-mode" chevron={null}
              placement="centered" onPress={() => { setError(null); onMode(create ? 'sign-in' : 'create'); }} />
          ) : null}
        </Gutter>
      </FlowStep>
      </RouteEntrance>
    </Screen>
  );
}

/**
 * Length toward the 12-character minimum as lit segments: action while short, success once met, error when the
 * field is flagged. Decorative; the hint or the field error beside it says the same in words.
 */
function PasswordMeter({ lit, met, invalid }: { lit: number; met: boolean; invalid: boolean }) {
  const on = invalid ? t.color.error : met ? t.color.success : t.color.action;
  return (
    <View testID="a-password-meter" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      style={{ flexDirection: 'row', gap: t.space.s4 }}>
      {Array.from({ length: PASSWORD_METER_SEGMENTS }, (_, index) => (
        <View key={index} testID={index < lit ? 'a-password-meter-lit' : 'a-password-meter-unlit'}
          style={{ flex: 1, height: t.space.s4, borderRadius: t.radius.capsule, backgroundColor: index < lit ? on : t.color.line }} />
      ))}
    </View>
  );
}

/* ---------------- phone ---------------- */

/**
 * The one phone request this screen owns. `input` is exactly what the person entered for it (the number as typed, or
 * the code), kept so an unconfirmed request can be retried as it was sent even after the field has been edited.
 */
type PhoneOperation = { phase: 'pending' | 'retry'; intent: string; input: string };
type SavedChallenge = { value: PhoneChallenge; port: PhoneAuthPort; lifecycle: number };
type StatusAction = NonNullable<ComponentProps<typeof Notice>['action']>;

function canRunPhoneOperation(operation: PhoneOperation | null, intent: string) {
  return !operation || (operation.phase === 'retry' && operation.intent === intent);
}

const PHONE_BUSY = 'A phone request is in progress.';
const PHONE_RETRY = 'Form couldn’t confirm the result. Retry the same action without changing it.';
/** Shown once the field no longer matches the unconfirmed request, so a disabled button is never unexplained. */
const PHONE_RETRY_EDITED = {
  challenge: 'Texting a code is paused until the previous request is confirmed. Retry previous request puts back the number you entered.',
  verify: 'Verify is paused until the previous check is confirmed. Retry previous check puts back the code you sent.',
} as const;

function PhoneScreen({ port, visible, lifecycle, invalidate, enter, onBack, onAuthenticated }: {
  port: PhoneAuthPort; visible: boolean; lifecycle: RefObject<number>; enter: StepDirection;
  invalidate: () => void; onBack: () => void; onAuthenticated: () => void;
}) {
  const [number, setNumber] = useState('');
  const [code, setCode] = useState('');
  const [saved, setSaved] = useState<SavedChallenge | null>(null);
  const [codeStep, setCodeStep] = useState(false);
  const [reportedEnd, setReportedEnd] = useState<ReturnType<typeof phoneChallengeEnd>>(null);
  const [operation, setOperation] = useState<PhoneOperation | null>(null);
  const currentOperation = useRef<PhoneOperation | null>(null);
  const generation = useRef(0);
  const mounted = useRef(false);
  const visiblePort = useRef<typeof port | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now);
  const { keyFor, settle } = useCommandKey();
  const ownerLifecycle = lifecycle.current;
  const challenge = saved?.value;
  const expiresAt = challenge ? Date.parse(challenge.expiresAt) : Infinity;
  const invalidated = saved && (saved.port !== port || saved.lifecycle !== ownerLifecycle);
  const ended = reportedEnd ?? (now >= expiresAt ? 'expired' : invalidated ? 'unavailable' : null);
  const showChallengeEnd = codeStep || reportedEnd !== null;
  const busy = operation?.phase === 'pending';
  const updateOperation = useCallback((next: PhoneOperation | null) => {
    currentOperation.current = next;
    setOperation(next);
  }, []);

  useLayoutEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useLayoutEffect(() => {
    setCode('');
    setError(null);
    if (currentOperation.current?.phase === 'retry') {
      settle();
      updateOperation(null);
    }
    if (!visible) {
      setNumber('');
      setSaved(null);
      setCodeStep(false);
      setReportedEnd(null);
      return;
    }

    visiblePort.current = port;
    return () => {
      visiblePort.current = null;
      generation.current++;
      invalidate();
    };
  }, [visible, port, ownerLifecycle, invalidate, settle, updateOperation]);

  useEffect(() => {
    if (!visible || !challenge || ended) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [visible, challenge, ended]);

  const isVisible = () => visible && visiblePort.current === port && ownerLifecycle === lifecycle.current;
  const discard = useCallback((end: ReturnType<typeof phoneChallengeEnd> = null) => {
    generation.current++;
    invalidate();
    settle();
    if (currentOperation.current?.phase === 'retry') updateOperation(null);
    setSaved(null);
    setCode('');
    setReportedEnd(end);
  }, [invalidate, settle, updateOperation]);

  useLayoutEffect(() => {
    if (visible && ended) discard(showChallengeEnd ? ended : null);
  }, [visible, ended, showChallengeEnd, discard]);

  // Presentation only: which step is showing, which way it entered from, and a shake for a rejected code.
  const step: PhoneStep = (!codeStep || !challenge) && !reportedEnd ? 'number' : ended ? 'ended' : 'code';
  const previousStep = useRef<PhoneStep>(step);
  const direction = phoneStepDirection(previousStep.current, step);
  useEffect(() => { previousStep.current = step; });
  useFocusTitleOnChange(step, 'a-phone-title');
  const [shakeKey, setShakeKey] = useState(0);

  const backToNumber = () => {
    if (!isVisible()) return;
    if (currentOperation.current || ended || Date.now() >= expiresAt) discard();
    setCodeStep(false);
    setCode('');
    setError(null);
  };

  const attempt = async (intent: string, input: string, run: (key: string) => Promise<PhoneChallenge | void>) => {
    if (!isVisible() || !canRunPhoneOperation(currentOperation.current, intent)) return;
    if (codeStep && (ended || Date.now() >= expiresAt)) {
      setNow(Date.now());
      return;
    }
    let key: string;
    try { key = keyFor(intent); }
    catch (e) { setError(errorCopy(e)); return; }
    const owner = generation.current;
    const isCurrent = () => owner === generation.current && isVisible();
    updateOperation({ phase: 'pending', intent, input });
    setError(null);
    let next: PhoneChallenge | void;
    try { next = await run(key); }
    catch (e) {
      if (!mounted.current) return;
      if (isCurrent()) {
        const end = e instanceof ApiError ? phoneChallengeEnd(e) : null;
        if (end) {
          setReportedEnd(end);
          setCode('');
        } else if (e instanceof ApiError && e.effectUnknown) {
          updateOperation({ phase: 'retry', intent, input });
          return;
        } else {
          setError(errorCopy(e));
          if (intent.startsWith('verify:')) { setShakeKey((count) => count + 1); haptic('error'); }
        }
      }
      settle();
      updateOperation(null);
      return;
    }

    if (!mounted.current) return;
    settle();
    updateOperation(null);
    if (!isCurrent()) return;
    if (next) {
      setSaved({ value: next, port, lifecycle: ownerLifecycle });
      setCodeStep(true);
      setNow(Date.now());
    } else { haptic('success'); onAuthenticated(); }
  };

  if (!visible) return null;

  // Only a request this step did not start is reported as "in progress": the step's own request is already shown on its
  // button, and a pending resend (which has no loading state of its own) counts as elsewhere for Verify. The ended
  // screen starts nothing, so every pending request is reported there.
  const own = step === 'number' ? 'challenge:' : step === 'code' ? 'verify:' : null;
  const owns = busy && own !== null && operation.intent.startsWith(own);
  const busyElsewhere = busy && !owns;
  const retrying = operation?.phase === 'retry' && !ended;
  // On the code step a rejected code is shown at the cells, so the status slot never repeats it.
  const message = busyElsewhere ? PHONE_BUSY : retrying ? PHONE_RETRY : step === 'code' ? null : error;
  // An unconfirmed request carries its own explicit retry, so editing the field never leaves the person without one.
  const status = (retry: StatusAction | null = null) => (message ? (
    <Notice kind={busyElsewhere ? 'info' : 'error'} text={message} captureId="a-phone-error" announce action={retrying ? retry : null} />
  ) : null);
  const flow = (screen: ReactNode) => (
    <RouteEntrance enter={enter}>
      <FlowStep stepKey={step} direction={direction} resetKey={ownerLifecycle}>{screen}</FlowStep>
    </RouteEntrance>
  );
  /** This step's unconfirmed request, still owed a retry exactly as it was sent. */
  const pendingRetry = (kind: 'challenge' | 'verify') =>
    (operation?.phase === 'retry' && !ended && operation.intent.startsWith(`${kind}:`) ? operation : null);
  const retryAction = (label: string, onPress: () => void): StatusAction => ({ label, captureId: 'a-phone-retry', icon: 'send', onPress });
  if (step === 'number') {
    const e164 = toE164(number);
    const echo = phoneEcho(number);
    const intent = `challenge:${e164}`;
    const retry = pendingRetry('challenge');
    const retryNumber = retry ? toE164(retry.input) : null;
    const retryRequest = retry && retryNumber && retry.intent === `challenge:${retryNumber}` ? retry : null;
    const retryControl = retryRequest && retryNumber ? retryAction('Retry previous request', () => {
      setNumber(retryRequest.input);
      setError(null);
      void attempt(retryRequest.intent, retryRequest.input, key => port.challenge(retryNumber, key));
    }) : null;
    const retryEdited = retryRequest !== null && retryRequest.intent !== intent;
    const resume = !!challenge && challenge.phoneNumber === e164 && !ended && !operation;
    const start = () => {
      if (!e164 || !isVisible() || !canRunPhoneOperation(currentOperation.current, intent)) return;
      if (resume) {
        setError(null);
        setNow(Date.now());
        setCodeStep(true);
        return;
      }
      if (!currentOperation.current) discard();
      void attempt(intent, number, key => port.challenge(e164, key));
    };
    return (
      <Screen testID="screen-phone-number" nav={<Nav back="Sign in" onBack={() => {
        if (!isVisible()) return;
        discard();
        setNumber('');
        onBack();
      }} />}>
        {flow(
          <>
            <Gutter>
              <StepTitle text="What’s your number?" testID="a-phone-title" />
              <Subtitle text={resume ? 'Go back to the code we texted you.' : 'We’ll text you a 6-digit code. Message rates may apply.'} />
            </Gutter>
            <Gutter style={{ marginTop: t.space.s32, gap: t.space.s12 }}>
              {status(retryControl)}
              <TextAnswer label="Mobile number" value={number} onChangeText={setNumber} testID="a-phone-field" keyboardType="phone-pad"
                autoComplete="tel" textContentType="telephoneNumber" maxLength={20} />
              {echo ? <Txt role="meta" tone="secondary" testID="a-phone-echo">{echo}</Txt> : null}
              <Txt role="meta" tone="secondary">United States (+1)</Txt>
              {retryEdited ? <Txt role="meta" tone="secondary" testID="a-phone-retry-hint">{PHONE_RETRY_EDITED.challenge}</Txt> : null}
            </Gutter>
            <Gutter style={{ marginTop: t.space.s32, gap: t.space.s8 }}>
              <PrimaryAction label={resume ? 'Enter code' : 'Text me a code'} captureId="a-phone-submit"
                disabled={!e164 || !canRunPhoneOperation(operation, intent)} loading={busy && owns} onPress={start} />
            </Gutter>
          </>,
        )}
      </Screen>
    );
  }

  const nav = <Nav back="Phone" onBack={backToNumber} />;
  if (step === 'ended') {
    return (
      <Screen testID="screen-phone-code" nav={nav}>
        {flow(
          <>
            <Gutter>
              <StepTitle text={ended === 'expired' ? 'That code has expired' : 'That code is no longer available'} testID="a-phone-title" />
              <Subtitle text="Go back to your number to request a new code." />
            </Gutter>
            <Gutter style={{ marginTop: t.space.s32, gap: t.space.s8 }}>
              {status()}
              <PrimaryAction label="Start over" captureId="a-phone-restart" disabled={busy}
                onPress={() => { if (currentOperation.current?.phase !== 'pending') backToNumber(); }} />
            </Gutter>
          </>,
        )}
      </Screen>
    );
  }
  if (!challenge) return null;

  const resendIn = Math.max(0, Math.ceil((Date.parse(challenge.resendAfter) - now) / 1000));
  const codeValid = /^\d{4,10}$/.test(code);
  const verifyIntent = `verify:${challenge.challengeId}:${code}`;
  const resendIntent = `resend:${challenge.challengeId}:${challenge.resendAfter}`;
  const retry = pendingRetry('verify');
  const retryCheck = retry && retry.intent === `verify:${challenge.challengeId}:${retry.input}` && /^\d{4,10}$/.test(retry.input) ? retry : null;
  const retryControl = retryCheck ? retryAction('Retry previous check', () => {
    setCode(retryCheck.input);
    setError(null);
    void attempt(retryCheck.intent, retryCheck.input, async (key) => { await port.verify(challenge, retryCheck.input, key); });
  }) : null;
  const retryEdited = retryCheck !== null && retryCheck.intent !== verifyIntent;
  return (
    <Screen testID="screen-phone-code" nav={nav}>
      {flow(
        <>
          <Gutter>
            <StepTitle text="Enter the code we texted" testID="a-phone-title" />
            <Subtitle text={`We sent a 6-digit code to ${displayNumber(challenge.phoneNumber)}.`} />
          </Gutter>
          <Gutter style={{ marginTop: t.space.s32, gap: t.space.s12 }}>
            {status(retryControl)}
            <CodeCells testID="a-otp-field" value={code} error={error} shakeKey={shakeKey}
              onChangeText={(v) => {
                setCode(v.replace(/\D/g, '').slice(0, 10));
                // A rejected code's message belongs to that code; editing starts a new one.
                if (error) setError(null);
              }} />
            {retryEdited ? <Txt role="meta" tone="secondary" testID="a-otp-retry-hint">{PHONE_RETRY_EDITED.verify}</Txt> : null}
            <Txt role="meta" tone="secondary">Codes from Messages fill in on their own. You can paste one too.</Txt>
          </Gutter>
          <Gutter style={{ marginTop: t.space.s32, gap: t.space.s8 }}>
            <PrimaryAction label="Verify" captureId="a-phone-submit" loading={busy && owns}
              disabled={!codeValid || !canRunPhoneOperation(operation, verifyIntent)}
              onPress={() => { if (codeValid) void attempt(verifyIntent, code, async (key) => { await port.verify(challenge, code, key); }); }} />
            <PlainAction label="Send a new code" captureId="a-resend" chevron={null} placement="centered"
              disabled={resendIn > 0 || !canRunPhoneOperation(operation, resendIntent)}
              onPress={() => {
                if (Date.now() >= Date.parse(challenge.resendAfter)) void attempt(resendIntent, '', key => port.resend(challenge, key));
              }} />
            {resendIn > 0 ? (
              <Txt role="meta" tone="secondary" testID="a-resend-countdown" accessibilityLabel={resendCountdownLabel(resendIn)}
                style={{ textAlign: 'center' }}>{`Send a new code in ${resendClock(resendIn)}`}</Txt>
            ) : null}
          </Gutter>
        </>,
      )}
    </Screen>
  );
}
