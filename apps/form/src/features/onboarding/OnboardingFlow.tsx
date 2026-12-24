// Onboarding: 8 questions + 2 evidence screens + injury check/pause + ready (form-onboarding v1).
// Every Continue PATCHes the server draft with expectedRevision; completion is an explicit keyed command.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import Reanimated, { Easing, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { ApiError } from '../../api/client';
import { captureFirstPlanConfirmation, decodeFirstPlanReceipt, type FirstPlanReceipt } from '../../api/firstPlan';
import type { Account, Exercise, Onboarding, Plan, Preferences, Profile } from '../../api/domain';
import type { FormResources } from '../../api/resources';
import { easeOut, useAccessibilityPrefs } from '../../variants/a/theme';
import type { FirstPlanCommand, FormAccountAppProps, PlanDraft, SpeechPort } from '../contract';
import { guardedSave, useBusy, useCommandKey } from '../shared/commands';
import { COPY, errorCopy, movementWord } from '../shared/copy';
import { L, t } from '../shared/tokens';
import * as classic from '../shared/ui';
import {
  Art, ChipSet, Choices, Eyebrow, Gutter, MetaLine, Nav, Notice, Panel, PlainAction, Sheet, SourceNote, Subtitle, Title, ToggleRow, Txt,
} from '../shared/ui';
import {
  AREAS, CM_PER_IN, COACH_STYLES, DAYS, EMPTY_INJURY, EQUIPMENT, EXPERIENCE, GOALS, KG_PER_LB, MAX_GOALS, MINUTES, TEXT_LIMITS,
  areasPhrase, coachStyleOf, hasInjuryDetail, parseInjury, resumeScreen, serializeInjury,
  type InjuryAnswer, type InjuryArea, type OnboardingScreen,
} from './model';
import { firstPlanGap } from './firstPlanRecovery';
import { VoiceSheet } from './VoiceSheet';

type Answers = Partial<Omit<Profile, 'revision'>>;
type Prefs = Partial<Omit<Preferences, 'revision'>>;
type DraftFields = Pick<Onboarding, 'answers' | 'preferences'>;
type Patch = Pick<Onboarding, 'step'> & Partial<Pick<Onboarding, 'answers' | 'preferences'>>;
type Banner = { kind: 'error' | 'info'; text: string; retry?: () => void } | null;
const NO_PLAN = {
  unavailable: 'Starter plans are unavailable right now. No plan was created.',
  blocked: 'Form couldn’t confirm a match for your answers. No plan was created.',
  infeasible: 'None of the available workouts fit your preferences. No plan was created.',
} as const;

/** DGR-013: the first stepper tap on an empty answer starts here. An untouched answer shows a dash and is never saved. */
const START = { age: 40, heightCm: 170, weightKg: 70 } as const;

const BACK_LABEL: Partial<Record<OnboardingScreen, string>> = {
  age: 'Name', body: 'Age', 'outcome-pain': 'Height', goals: 'Back', 'outcome-plans': 'Goals', experience: 'Back',
  injury: 'Training', 'injury-check': 'Injuries', 'injury-pause': 'Injuries', coach: 'Injuries', plan: 'Coach',
};

export function OnboardingFlow({ journey, resources, account, speech, firstPlan, firstPlanCommand, onReviewPlan, isCurrentSession, notifications, onOpenSystemSettings, onAccount, onUnauthenticated, onDone, onCreatePlan }: {
  journey?: FormAccountAppProps['journey'];
  onReviewPlan?: () => void;
  resources: FormResources;
  account: Account;
  speech: SpeechPort;
  firstPlan?: (account: Account, exercises: Exercise[]) => PlanDraft | null;
  firstPlanCommand?: FirstPlanCommand;
  isCurrentSession?: () => boolean;
  notifications?: { request(): Promise<'granted' | 'denied'> };
  onOpenSystemSettings?: () => void;
  onAccount: (account: Account) => void;
  onUnauthenticated: () => void;
  onDone: (plan: Plan | null) => void;
  onCreatePlan?: () => void;
}) {
  const mounted = useRef(true);
  const original = useRef({ resources, accountId: account.accountId, firstPlanCommand, isCurrentSession });
  const latestScope = useRef(original.current);
  latestScope.current = { resources, accountId: account.accountId, firstPlanCommand, isCurrentSession };
  const expired = useRef(false);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const isCurrent = () => {
    const captured = original.current, latest = latestScope.current;
    if (!mounted.current || captured.resources !== latest.resources || captured.accountId !== latest.accountId ||
      captured.firstPlanCommand !== latest.firstPlanCommand || !(captured.isCurrentSession?.() ?? true)) expired.current = true;
    return !expired.current;
  };
  const planSettled = useRef(false);
  const [current, setCurrent] = useState<Onboarding>(account.onboarding);
  // Reloads advance the write revision, but only an exact save or explicit review approves changed fields.
  const [reviewed, setReviewed] = useState<DraftFields>(account.onboarding);
  const [answers, setAnswers] = useState<Answers>(() => ({ name: account.profile.name || undefined, ...account.onboarding.answers }));
  const [prefs, setPrefs] = useState<Prefs>(() => ({ ...account.preferences, ...account.onboarding.preferences }));
  const [injury, setInjury] = useState<InjuryAnswer>(() => parseInjury(account.onboarding.answers.injuryHistory));
  const [experienceNote, setExperienceNote] = useState(() => account.onboarding.answers.trainingContext ?? account.profile.trainingContext ?? '');
  const [stack, setStack] = useState<OnboardingScreen[]>(() => [account.onboarding.status === 'completed' ? 'ready' : resumeScreen(account.onboarding.step)]);
  const { busy, run: single } = useBusy();
  const [banner, setBanner] = useState<Banner>(null);
  const [voiceTarget, setVoiceTarget] = useState<{ apply: (text: string) => void; maxLength: number } | null>(null);
  const [sources, setSources] = useState<'pain' | 'plans' | null>(null);
  const [urgent, setUrgent] = useState(false);
  // Only an explicit null permits manual creation. An unconfirmed write remains undefined.
  const [plan, setPlan] = useState<Plan | null>();
  const settlePlan = (result: Plan | null) => {
    planSettled.current = true;
    setPlan(result);
  };
  const complete = useCommandKey();
  const createPlan = useCommandKey();
  const unresolved = useRef<(() => void) | null>(null);
  const commandInFlight = useRef(false);
  const localDraft = useRef({ answers, prefs, injury, experienceNote });
  localDraft.current = { answers, prefs, injury, experienceNote };
  const screen = stack[stack.length - 1];
  const controls = journey
    ? (require('../../journeys/account/intake/controls') as typeof import('../../journeys/account/intake/controls')).intake[journey]
    : classic;
  const { ChipChoice, ChoiceRow, Fields, Gutter, Nav, PlainAction, Screen, Section, Segmented, StepFooter, StepMeta,
    StepperField, Subtitle, TextAnswer, Title, Txt } = controls;
  const light = journey
    ? (require('../../journeys/account/intake/TrainingNotes') as typeof import('../../journeys/account/intake/TrainingNotes'))
    : null;
  const afterBody = journey ? 'goals' : 'outcome-pain';
  const afterGoals = journey ? 'experience' : 'outcome-plans';

  const blocked = () => !isCurrent() || !!unresolved.current || commandInFlight.current;
  const leave = (action: () => void) => {
    if (blocked()) return;
    expired.current = true;
    action();
  };
  const advance = (next: OnboardingScreen) => { setBanner(null); setStack((s) => [...s, next]); };
  const go = (next: OnboardingScreen) => { if (!blocked() && !planSettled.current) advance(next); };
  const back = () => { if (blocked() || planSettled.current) return; setBanner(null); setStack((s) => (s.length > 1 ? s.slice(0, -1) : s)); };

  const execute = (work: () => Promise<unknown>) => single(async () => {
    if (!isCurrent()) return;
    commandInFlight.current = true;
    try { await work(); } finally { commandInFlight.current = false; }
  });
  const run = (work: () => Promise<unknown>) => {
    if (unresolved.current || planSettled.current) return;
    return execute(async () => { setBanner(null); await work(); });
  };
  const retainUnknown = (text: string, work: () => Promise<unknown>) => {
    if (!isCurrent()) return;
    const retry = () => {
      if (unresolved.current !== retry) return;
      void execute(work);
    };
    unresolved.current = retry;
    setBanner({ kind: 'error', text, retry });
  };

  const reloadOnboarding = async () => {
    const fresh = await resources.account();
    if (journey && fresh.accountId !== account.accountId) throw new ApiError(409, 'session_changed', 'The account changed.');
    return fresh.onboarding;
  };

  const draftConflict = (latest: Onboarding) => {
    unresolved.current = null;
    if (latest.status === 'draft') {
      setCurrent(latest);
      setBanner({ kind: 'info', text: 'Your saved draft changed. We kept your edits here. Check them and save again.' });
    } else {
      setBanner({ kind: 'info', text: 'Setup is already complete. Reopen Form to review your saved answers in Settings.' });
    }
  };

  /** Revision-guarded draft save; stale reloads and keeps local edits for the user to confirm again. */
  const saveDraft = async (patch: Patch, next: OnboardingScreen | 'complete') => {
    const edits = localDraft.current;
    const result = await guardedSave(() => resources.onboarding(current, patch), reloadOnboarding);
    if (!isCurrent()) return;
    const confirmed = async (value: Onboarding, retried = false) => {
      if (journey) {
        if (!matchesDraftPatch(value, current, patch)) return draftConflict(value);
        setReviewed(previous => patchedFields(previous, patch));
      }
      unresolved.current = null;
      setBanner(null);
      setCurrent(value);
      // New local edits remain on this step for an explicit save after the earlier command resolves.
      const latest = localDraft.current;
      if ((journey || next !== 'complete') && (latest.answers !== edits.answers || latest.prefs !== edits.prefs
        || latest.injury !== edits.injury || latest.experienceNote !== edits.experienceNote)) {
        if (journey && retried) setBanner({ kind: 'info', text: 'Your earlier answers were saved. Check your latest edits and save again.' });
        return;
      }
      if (next !== 'complete') advance(next);
      else if (journey || !retried) await completeAndPlan(value);
    };
    switch (result.status) {
      case 'saved': return confirmed(result.value);
      case 'stale':
        if (journey) return draftConflict(result.latest);
        unresolved.current = null;
        if (isOnboarding(result.latest)) setCurrent(result.latest);
        setBanner({ kind: 'info', text: COPY.stale });
        return;
      case 'unknown': {
        const message = 'The result could not be confirmed. Retry this same action without changing it.';
        const retryOriginal = async () => {
          const retry = await result.retry();
          if (!isCurrent()) return;
          if (retry.status === 'saved') return confirmed(retry.value, true);
          if (journey && retry.status === 'stale') return confirmed(retry.latest, true);
          retainUnknown(message, retryOriginal);
        };
        retainUnknown(message, retryOriginal);
        return;
      }
      default:
        unresolved.current = null;
        if (result.error.status === 401) onUnauthenticated();
        else setBanner({ kind: 'error', text: errorCopy(result.error) });
    }
  };

  const save = (patch: Patch, next: OnboardingScreen) => run(async () => {
    if ((patch.answers?.name !== undefined && (patch.answers.name.length > TEXT_LIMITS.name
        || (localDraft.current.answers.name?.length ?? 0) > TEXT_LIMITS.name))
      || (patch.answers?.trainingContext !== undefined && patch.answers.trainingContext.length > TEXT_LIMITS.trainingContext)
      || (patch.answers?.injuryHistory && (localDraft.current.injury.note.length > TEXT_LIMITS.injuryNote
        || patch.answers.injuryHistory.length > TEXT_LIMITS.injuryHistory))) {
      setBanner({ kind: 'error', text: 'Shorten your answer before continuing. Your full answer is still here to edit.' });
      return;
    }
    await saveDraft(patch, next);
  });

  /* ---------------- completion: review PATCH → keyed complete → optional first plan ---------------- */

  // The last step displays and resubmits the schedule. Every other field survives that PATCH.
  const schedule = pick(prefs, ['trainingDaysPerWeek', 'sessionMinutes', 'equipment']);
  const reviewing = journey && screen === 'plan';
  const changedAnswers = reviewing ? changedKeys(reviewed.answers, current.answers) : [];
  const changedPrefs = reviewing ? changedKeys(reviewed.preferences, current.preferences)
    .filter(key => !Object.hasOwn(schedule, key)) : [];
  const needsReview = changedAnswers.length > 0 || changedPrefs.length > 0;
  const acceptSavedChanges = () => {
    if (blocked() || !needsReview) return;
    const saved = { ...account.profile, ...current.answers };
    setAnswers(local => ({ ...local, ...pick(saved, changedAnswers) }));
    if (changedAnswers.includes('trainingContext')) setExperienceNote(saved.trainingContext ?? '');
    if (changedAnswers.includes('injuryHistory')) setInjury(parseInjury(saved.injuryHistory));
    setPrefs(local => ({ ...local, ...pick({ ...account.preferences, ...current.preferences }, changedPrefs) }));
    setReviewed(current);
    setBanner(null);
  };

  const finish = () => run(async () => {
    if (needsReview) return;
    if (current.step !== 'review' || !sameAnswers(current, prefs)) {
      const patch: Patch = { step: 'review', preferences: schedule };
      return saveDraft(patch, 'complete');
    }
    await completeAndPlan(current);
  });

  const completeAndPlan = async (draft: Onboarding, wasUnknown = false) => {
    if (!isCurrent()) return;
    if (draft.status !== 'completed') {
      const key = complete.keyFor({ op: 'complete', revision: draft.revision });
      try {
        draft = await resources.completeOnboarding(draft, key);
        if (!isCurrent()) return;
        unresolved.current = null;
        setBanner(null);
        complete.settle();
        setCurrent(draft);
      } catch (error) {
        if (!isCurrent()) return;
        if (wasUnknown || error instanceof ApiError && (error.effectUnknown || error.originalEffectUnknown)) {
          retainUnknown('The result could not be confirmed. Retry this same action without changing it.', () => completeAndPlan(draft, true));
          return;
        }
        unresolved.current = null;
        complete.settle();
        if (error instanceof ApiError && error.status === 401) { onUnauthenticated(); return; }
        if (error instanceof ApiError && error.code === 'onboarding_incomplete') {
          setStack(['name']);
          setBanner({ kind: 'info', text: COPY.onboardingIncomplete });
          return;
        }
        if (error instanceof ApiError && error.code === 'stale_revision') {
          const latest = await reloadOnboarding().catch(() => draft);
          if (!isCurrent()) return;
          if (journey) return draftConflict(latest);
          setCurrent(latest);
          setBanner({ kind: 'info', text: COPY.stale });
          return;
        }
        setBanner({ kind: 'error', text: errorCopy(error) });
        return;
      }
    }
    if (firstPlanCommand) {
      await makePersistedFirstPlan(draft);
      return;
    }
    const fresh = await resources.account().catch(() => null);
    if (!isCurrent()) return;
    if (fresh) onAccount(fresh);
    await makeFirstPlan(fresh ?? { ...account, onboarding: draft });
    if (isCurrent()) setStack(['ready']);
  };

  const makePersistedFirstPlan = async (draft: Onboarding) => {
    if (!firstPlanCommand || planSettled.current || !isCurrent()) return;
    let fresh: Account;
    let confirmation: ReturnType<typeof captureFirstPlanConfirmation>;
    try {
      fresh = await resources.account();
      if (!isCurrent()) return;
      if (!matchesConfirmedAccount(fresh, account.accountId, draft)) {
        if (journey && fresh.accountId === account.accountId && fresh.onboarding.status === 'completed') {
          // A second device may have changed the profile since completion. Never dispatch for that other revision.
          onAccount(fresh);
          setStack(['ready']);
          setBanner({ kind: 'info', text: 'Your saved answers changed. Check them in Settings before requesting a plan.' });
          return;
        }
        setStack(['plan']);
        setBanner({ kind: 'info', text: COPY.stale });
        return;
      }
      confirmation = captureFirstPlanConfirmation({ profileRevision: fresh.profile.revision,
        preferencesRevision: fresh.preferences.revision });
    } catch (error) {
      if (!isCurrent()) return;
      if (error instanceof ApiError && error.status === 401) { onUnauthenticated(); return; }
      setBanner({ kind: 'error', text: errorCopy(error),
        retry: () => void run(() => makePersistedFirstPlan(draft)) });
      return;
    }
    if (journey && onReviewPlan) {
      onAccount(fresh);
      if (isCurrent()) onReviewPlan();
      return;
    }
    const key = createPlan.keyFor({ op: 'persisted-first-plan', ...confirmation });
    const command = firstPlanCommand;
    const settle = (receipt: FirstPlanReceipt | null, notice: Banner) => {
      if (!isCurrent() || planSettled.current) return;
      unresolved.current = null;
      createPlan.settle();
      settlePlan(receipt?.plan ?? null);
      setBanner(notice);
      onAccount(fresh);
      if (isCurrent()) setStack(['ready']);
    };
    let unknown = false;
    const send = async () => {
      if (!isCurrent() || planSettled.current) return;
      let receipt: FirstPlanReceipt;
      try {
        receipt = decodeFirstPlanReceipt(await command(confirmation, key), confirmation);
      } catch (error) {
        if (!isCurrent()) return;
        const gap = !unknown && error instanceof ApiError && firstPlanGap(error);
        if (gap) {
          settle(null, { kind: 'info', text: NO_PLAN[gap] });
          return;
        }
        unknown = unknown || !(error instanceof ApiError) || error.effectUnknown || error.originalEffectUnknown;
        if (unknown) {
          retainUnknown('The result could not be confirmed. Retry this same action without changing it.', send);
          return;
        }
        createPlan.settle();
        if (error instanceof ApiError && error.status === 401) { onUnauthenticated(); return; }
        setBanner({ kind: 'error', text: errorCopy(error) });
        return;
      }
      const starter = receipt.provenance.sources.some(source => source.id === 'form-generic-starter');
      settle(receipt, starter ? { kind: 'info', text: 'This starter uses editable defaults for sets, reps and weight. Review them before you start.' } : null);
    };
    await send();
  };

  const makeFirstPlan = async (acct: Account) => {
    if (planSettled.current || !isCurrent()) return;
    if (!firstPlan) return settlePlan(null);
    try {
      const catalog = (await resources.exercises()).items.filter((e) => !e.retired);
      if (!isCurrent()) return;
      const generated = firstPlan(acct, catalog);
      if (!generated) return settlePlan(null);
      const fields = Object.freeze({ ...generated, items: generated.items.map(item => Object.freeze({ ...item })) });
      Object.freeze(fields.items);
      const key = createPlan.keyFor({ op: 'first-plan', fields });
      let unknown = false;
      // An unknown write must retry these exact fields and key, without running the generator again.
      const send = async () => {
        if (!isCurrent()) return;
        try {
          const saved = await resources.createPlan(fields, key);
          if (!isCurrent()) return;
          settlePlan(saved);
          unresolved.current = null;
          createPlan.settle();
          setBanner(null);
        } catch (error) {
          if (!isCurrent()) return;
          unknown = unknown || !(error instanceof ApiError) || error.effectUnknown || error.originalEffectUnknown;
          if (unknown) {
            retainUnknown('The result could not be confirmed. Retry this same action without changing it.', send);
            return;
          }
          unresolved.current = null;
          createPlan.settle();
          setBanner({ kind: 'error', text: errorCopy(error), retry: () => void run(() => makeFirstPlan(acct)) });
        }
      };
      await send();
    } catch (error) {
      if (isCurrent()) setBanner({ kind: 'error', text: errorCopy(error), retry: () => void run(() => makeFirstPlan(acct)) });
    }
  };

  /* ---------------- shared pieces ---------------- */

  const name = answers.name?.trim() ?? '';
  const injuryTooLong = injury.note.length > TEXT_LIMITS.injuryNote
    || serializeInjury({ ...injury, skipped: false }).length > TEXT_LIMITS.injuryHistory;
  const heightUnit = prefs.heightUnit ?? 'cm';
  const loadUnit = prefs.loadUnit ?? 'kg';
  const backLabel = journey && screen === 'goals' ? 'Height and weight' : journey && screen === 'experience' ? 'Goals' : BACK_LABEL[screen];
  const locked = !!journey && (busy || !!unresolved.current);
  const guidance = (reason?: string) => journey ? { reason, locked: !!unresolved.current } : {};
  const nav = (trailing?: ReactNode) => (backLabel && stack.length > 1
    ? <Nav back={backLabel} onBack={locked ? undefined : back} trailing={trailing} />
    : <Nav trailing={trailing} />);
  const notice = banner ? (
    <Notice kind={banner.kind} text={banner.text} captureId="a-onboarding-notice" announce
      action={banner.retry ? { label: 'Try again', onPress: banner.retry } : null} />
  ) : null;
  const mic = (apply: (text: string) => void, maxLength: number) => () => setVoiceTarget({ apply, maxLength });

  const overlays = (
    <>
      <VoiceSheet visible={!!voiceTarget} speech={speech} onOpenSettings={onOpenSystemSettings}
        maxLength={voiceTarget?.maxLength}
        onClose={() => setVoiceTarget(null)} onUse={(text) => {
          if (!voiceTarget || text.length > voiceTarget.maxLength) return;
          voiceTarget.apply(text); setVoiceTarget(null);
        }} />
      <SourcesSheet which={sources} onClose={() => setSources(null)} />
      <UrgentCareSheet visible={urgent} onClose={() => setUrgent(false)} />
    </>
  );

  /* ---------------- screens ---------------- */

  let body: ReactNode;
  let footer: ReactNode;

  switch (screen) {
    case 'name':
      body = (
        <>
          {nav()}
          <Gutter><StepMeta n={1} /><Title text={journey ? 'What should we call you?' : 'What should your coach call you?'} />
            <Subtitle text={journey ? 'A first name or nickname works. Each time you continue, Form saves your answers to your account.' : 'First name or a nickname. You can change it later.'} /></Gutter>
          <Section>
            {notice}
            <TextAnswer label={journey ? 'Name' : undefined} value={answers.name ?? ''} onChangeText={(v) => setAnswers({ ...answers, name: v })} testID="a-name-field" micTestID="a-name-mic"
              onMic={mic((text) => setAnswers((a) => ({ ...a, name: text })), TEXT_LIMITS.name)} autoComplete="given-name" maxLength={TEXT_LIMITS.name} />
            <View style={s.helper}>
              <Txt role="meta" tone="secondary">Tap the mic to say it instead.</Txt>
            </View>
          </Section>
        </>
      );
      footer = <StepFooter label="Continue" disabled={!name || (answers.name?.length ?? 0) > TEXT_LIMITS.name} loading={busy}
        {...guidance(name ? 'Shorten your name to continue.' : 'Enter a name to continue.')}
        onPress={() => void save({ step: 'name', answers: { name } }, 'age')} />;
      break;

    case 'age': {
      const age = answers.age ?? null;
      body = (
        <>
          {nav()}
          <Gutter><StepMeta n={2} /><Title text="How old are you?" /><Subtitle text={journey ? 'Optional. You can leave this blank or change it later.' : 'Age helps set a sensible starting point. Only you and your coach see it.'} /></Gutter>
          <Section>
            {notice}
            <StepperField label="Age, years" value={age === null ? '—' : String(age)} testID="a-age-field" focused full
              onStep={(d) => setAnswers({ ...answers, age: age === null ? START.age : clamp(age + d, 13, 120) })} />
          </Section>
        </>
      );
      footer = (
        <StepFooter label="Continue" loading={busy} disabled={age === null} secondary="I’d rather not say"
          {...guidance('Choose an age or skip this question below.')}
          onPress={() => void save({ step: 'measurements', answers: { age } }, 'body')}
          onSecondary={() => {
            if (journey && blocked()) return;
            const next = { ...answers, age: null };
            if (journey) localDraft.current = { ...localDraft.current, answers: next };
            setAnswers(next);
            void save({ step: 'measurements', answers: { age: null } }, 'body');
          }} />
      );
      break;
    }

    case 'body': {
      const cm = answers.heightCm ?? null;
      const kg = answers.weightKg ?? null;
      const metric = heightUnit === 'cm';
      const inches = cm === null ? null : Math.round(cm / CM_PER_IN);
      body = (
        <>
          {nav(<PlainAction label="Skip" captureId="a-skip" chevron={null} placement="trailing" disabled={locked} onPress={() => go(afterBody)} />)}
          <Gutter><StepMeta n={3} /><Title text="Height and weight" /><Subtitle text={journey ? 'Both are optional. Skip to keep your previous settings, or continue to save the units you prefer.' : 'Optional. You can update these measurements anytime.'} /></Gutter>
          <Section>
            {notice}
            <Segmented testID="a-units" selected={metric ? 'metric' : 'imperial'}
              items={[{ value: 'metric', label: 'cm, kg' }, { value: 'imperial', label: 'ft, lb' }]}
              onSelect={(v) => setPrefs({ ...prefs, heightUnit: v === 'metric' ? 'cm' : 'ft-in', loadUnit: v === 'metric' ? 'kg' : 'lb' })} />
            <Fields>
              <StepperField label={metric ? 'Height, cm' : 'Height, ft in'} testID="a-height-field"
                value={cm === null || inches === null ? '—' : metric ? String(Math.round(cm)) : `${Math.floor(inches / 12)}′ ${inches % 12}″`}
                onStep={(d) => setAnswers({ ...answers, heightCm: cm === null || inches === null ? START.heightCm
                  : clamp(metric ? Math.round(cm) + d : (inches + d) * CM_PER_IN, 50, 260) })} />
              <StepperField label={metric ? 'Weight, kg' : 'Weight, lb'} testID="a-weight-field"
                value={kg === null ? '—' : metric ? String(Math.round(kg * 2) / 2) : String(Math.round(kg / KG_PER_LB))}
                onStep={(d) => setAnswers({ ...answers, weightKg: kg === null ? START.weightKg
                  : clamp(metric ? Math.round(kg * 2) / 2 + d * 0.5 : (Math.round(kg / KG_PER_LB) + d) * KG_PER_LB, 15, 500) })} />
            </Fields>
          </Section>
        </>
      );
      footer = (
        <StepFooter label="Continue" loading={busy} {...guidance()} onPress={() => void save({
          step: 'measurements',
          answers: { ...(cm === null ? {} : { heightCm: round1(cm) }), ...(kg === null ? {} : { weightKg: round1(kg) }) },
          preferences: { heightUnit, loadUnit },
        }, afterBody)} />
      );
      break;
    }

    case 'outcome-pain':
      body = (
        <>
          {nav()}
          <Gutter>
            <Eyebrow text="Why this matters" />
            <View style={s.statBlock}>
              <Txt role="stat" testID="a-stat" accessibilityLabel="One in four">1 in 4</Txt>
              <Txt role="sectionTitle" accessibilityRole="header" testID="a-question">U.S. adults have pain on most days.</Txt>
            </View>
            <Txt role="body" style={s.gap16}>For many long-lasting back, hip and knee problems, guidelines recommend exercise. Strength around a sore spot can help you do more of what you want.</Txt>
            <Txt role="bodyStrong" style={s.gap16}>Our aim is less pain getting in your way, built up at your pace.</Txt>
            <SourceNote text="CDC, National Health Interview Survey 2023: 24.3% of adults had pain most days or every day. General information, not medical advice."
              onSources={() => setSources('pain')} />
          </Gutter>
        </>
      );
      footer = <StepFooter label="Continue" onPress={() => go('goals')} />;
      break;

    case 'goals': {
      const goals = answers.goals ?? [];
      body = (
        <>
          {nav()}
          <Gutter><StepMeta n={4} /><Title text="What do you want strength for?" /><Subtitle text={journey && goals.length >= MAX_GOALS ? 'Three selected. Remove a goal to pick another.' : 'Pick up to three.'} /></Gutter>
          <Section>
            {notice}
            <Choices multi>
              {GOALS.map((g, i) => {
                const on = goals.includes(g.key);
                return (
                  <ChoiceRow key={g.key} title={g.title} detail={g.detail} selected={on} multi testID={`a-goal-${i}`}
                    disabled={journey ? !on && goals.length >= MAX_GOALS : undefined}
                    onPress={() => setAnswers({ ...answers, goals: on ? goals.filter((k) => k !== g.key) : goals.length < MAX_GOALS ? [...goals, g.key] : goals })} />
                );
              })}
            </Choices>
            {journey && light ? <light.TrainingNote variant={journey} topic="strength" /> : null}
          </Section>
        </>
      );
      footer = <StepFooter label="Continue" disabled={goals.length === 0} loading={busy} {...guidance('Choose at least one goal.')}
        onPress={() => void save({ step: 'goals', answers: { goals } }, afterGoals)} />;
      break;
    }

    case 'outcome-plans':
      body = (
        <>
          {nav()}
          <Gutter>
            <Eyebrow text="How Form works" />
            <Title text="Plans built around you tend to work better." />
            <Txt role="body" style={s.gap16}>In studies of long-lasting back pain, exercise programs designed for each person eased pain a little more than home exercises done alone.</Txt>
            <Panel testID="a-echo" style={s.gap32}>
              <Txt role="meta" tone="secondary">Your plan so far</Txt>
              <Txt role="sectionTitle">{answers.age ? `${name}, ${answers.age}` : name}</Txt>
              {(answers.goals ?? []).length ? <Txt role="body">{goalsSentence(answers.goals ?? [])}</Txt> : null}
            </Panel>
            <SourceNote text="Hayden and colleagues, Annals of Internal Medicine, 2005. Those programs were run by clinicians. Form isn’t a clinical service."
              onSources={() => setSources('plans')} />
          </Gutter>
        </>
      );
      footer = <StepFooter label="Continue" onPress={() => go('experience')} />;
      break;

    case 'experience':
      body = (
        <>
          {nav()}
          <Gutter><StepMeta n={5} /><Title text="How much strength training have you done?" /></Gutter>
          <Section>
            {notice}
            <Choices>
              {EXPERIENCE.map((e) => (
                <ChoiceRow key={e.value} title={e.title} detail={e.detail} selected={answers.trainingBackground === e.value}
                  testID={`a-exp-${e.value === 'returning' ? 'some' : e.value}`} onPress={() => setAnswers({ ...answers, trainingBackground: e.value })} />
              ))}
            </Choices>
            <View style={s.tight}>
              <Txt role="meta" tone="secondary">Anything else? Sports, jobs, past programs.</Txt>
              <TextAnswer value={experienceNote} onChangeText={setExperienceNote} placeholder="Say or type it" testID="a-exp-notes"
                onMic={mic((text) => setExperienceNote(text), TEXT_LIMITS.trainingContext)} multiline maxLength={TEXT_LIMITS.trainingContext} />
            </View>
          </Section>
        </>
      );
      footer = (
        <StepFooter label="Continue" disabled={!answers.trainingBackground || experienceNote.length > TEXT_LIMITS.trainingContext} loading={busy}
          {...guidance(!answers.trainingBackground ? 'Choose your experience level.' : 'Shorten your note to continue.')}
          onPress={() => void save({ step: 'background', answers: {
            trainingBackground: answers.trainingBackground ?? null, trainingContext: journey ? experienceNote.trim() : experienceNote,
          } }, 'injury')} />
      );
      break;

    case 'injury':
      body = (
        <>
          {nav(<PlainAction label="Skip" captureId="a-skip" chevron={null} placement="trailing" disabled={locked}
            onPress={() => {
              if (journey && blocked()) return;
              const skipped = { ...(journey ? EMPTY_INJURY : injury), skipped: true };
              if (journey) localDraft.current = { ...localDraft.current, injury: skipped };
              setInjury(skipped);
              void save({ step: 'injuries', answers: { injuryHistory: '' } }, 'coach');
            }} />)}
          <Gutter><StepMeta n={6} /><Title text="Anything we should work around?" /><Subtitle text={journey ? 'Optional. Share any limits you want considered. Skip clears this answer from your draft.' : 'Old injuries, sore spots or surgeries. This isn’t a diagnosis.'} /></Gutter>
          <Section>
            {notice}
            <ChipSet>
              {AREAS.map((a) => {
                const on = injury.areas.includes(a.key);
                return (
                  <ChipChoice key={a.key} label={a.label} selected={on} testID={`a-area-${a.key}`}
                    onPress={() => setInjury({ ...injury, skipped: false, worsening: null, areas: on ? injury.areas.filter((k) => k !== a.key) : [...injury.areas, a.key as InjuryArea] })} />
                );
              })}
            </ChipSet>
            <View style={s.tight}>
              <Txt role="meta" tone="secondary">Anything to add? What happened, what still bothers you.</Txt>
              <TextAnswer value={injury.note} onChangeText={(note) => setInjury({ ...injury, skipped: false, note,
                worsening: journey && note !== injury.note ? null : injury.worsening })} placeholder="Say or type it"
                testID="a-injury-note" micTestID="a-injury-mic" onMic={mic((text) => setInjury((i) => ({ ...i, skipped: false,
                  note: text, worsening: journey && text !== i.note ? null : i.worsening })), TEXT_LIMITS.injuryNote)}
                multiline maxLength={TEXT_LIMITS.injuryNote} />
            </View>
          </Section>
        </>
      );
      footer = (
        <StepFooter label="Continue" disabled={injuryTooLong} loading={busy} {...guidance('Shorten your note to continue.')} onPress={() => {
          const answer = { ...injury, skipped: false };
          // The save guard must capture the submitted draft before React commits its queued state.
          localDraft.current = { ...localDraft.current, injury: answer };
          setInjury(answer);
          void save({ step: 'injuries', answers: { injuryHistory: serializeInjury(answer) } }, hasInjuryDetail(answer) ? 'injury-check' : 'coach');
        }} />
      );
      break;

    case 'injury-check': {
      const phrase = areasPhrase(injury.areas);
      body = (
        <>
          {nav()}
          <Gutter>
            <StepMeta n={6} /><Title text="Is any of it new, severe or getting worse?" />
            <Subtitle text={`${phrase ? `About your ${phrase}.` : 'About what you told us.'} If it is, we’ll suggest getting it checked first.`} />
          </Gutter>
          <Section>
            {notice}
            <Choices>
              <ChoiceRow title="No, it’s been like this a while" selected={injury.worsening === 'no'} testID="a-check-no" onPress={() => setInjury({ ...injury, worsening: 'no' })} />
              <ChoiceRow title="Yes" selected={injury.worsening === 'yes'} testID="a-check-yes" onPress={() => setInjury({ ...injury, worsening: 'yes' })} />
              <ChoiceRow title="Not sure" selected={injury.worsening === 'unsure'} testID="a-check-unsure" onPress={() => setInjury({ ...injury, worsening: 'unsure' })} />
            </Choices>
          </Section>
        </>
      );
      footer = (
        <StepFooter label="Continue" disabled={injury.worsening === null || injuryTooLong} loading={busy}
          {...guidance(injuryTooLong ? 'Go back and shorten your note.' : 'Choose an answer to continue.')}
          onPress={() => void save({ step: 'injuries', answers: { injuryHistory: serializeInjury(injury) } }, injury.worsening === 'no' ? 'coach' : 'injury-pause')} />
      );
      break;
    }

    case 'injury-pause': {
      const phrase = areasPhrase(injury.areas);
      body = (
        <>
          {nav()}
          <Gutter><StepMeta n={6} /><Title text="Let’s get that checked first." /></Gutter>
          <Section>
            <Notice kind="warning" captureId="a-pause-notice"
              text={`New, severe or worsening pain should be checked by a clinician before you train it. Until then, skip movements that load your ${phrase || 'sore area'}.`} />
            <Txt role="body">We’ve saved this to your account. Update it in Account once you’ve been seen.</Txt>
            <PlainAction label="When to get urgent care" captureId="a-urgent-care" onPress={() => setUrgent(true)} />
          </Section>
        </>
      );
      footer = <StepFooter label="Continue" onPress={() => go('coach')} />;
      break;
    }

    case 'coach': {
      const style = coachStyleOf(prefs);
      body = (
        <>
          {nav()}
          <Gutter><StepMeta n={7} /><Title text="How should your coach talk to you?" /></Gutter>
          <Section>
            {notice}
            <Choices>
              {COACH_STYLES.map((c) => (
                <ChoiceRow key={c.id} title={c.title} detail={c.detail} selected={style?.id === c.id} testID={`a-style-${c.id}`}
                  onPress={() => setPrefs({ ...prefs, ...c.prefs })} />
              ))}
            </Choices>
            {notifications ? (
              <View style={s.tight}>
                <ToggleRow label="Workout reminders" detail="On your training days. iPhone will ask first." testID="a-reminders"
                  value={!!prefs.remindersEnabled}
                  onValueChange={(on) => {
                    if (!on) { setPrefs({ ...prefs, remindersEnabled: false }); return; }
                    void notifications.request().then((r) => setPrefs((p) => ({ ...p, remindersEnabled: r === 'granted' })), () => undefined);
                  }} />
              </View>
            ) : null}
          </Section>
        </>
      );
      footer = (
        <StepFooter label="Continue" disabled={!style} loading={busy} {...guidance('Choose a coaching style.')} onPress={() => void save({
          step: 'preferences',
          preferences: { ...pick(prefs, ['coachVoice', 'communication']), ...(notifications ? { remindersEnabled: !!prefs.remindersEnabled } : {}) },
        }, 'plan')} />
      );
      break;
    }

    case 'plan': {
      const days = prefs.trainingDaysPerWeek;
      const minutes = prefs.sessionMinutes;
      const equipment = prefs.equipment ?? [];
      const savedFields = { ...current.answers, ...current.preferences };
      const singleChoice = journey ? { single: true, disabled: locked } : {};
      body = (
        <>
          {nav()}
          <Gutter><StepMeta n={8} /><Title text="How should your plan fit your week?" /></Gutter>
          <Section style={s.gap24Inner}>
            {notice}
            {needsReview && (
              <View style={s.group}>
                <Txt role="bodyStrong">Changes to your saved answers</Txt>
                {[...changedAnswers, ...changedPrefs].map(key => (
                  <Txt key={key} role="body">{draftChangeLabel(key, savedFields)}</Txt>
                ))}
                <Txt role="body">Use these changes or review your answers from the start to edit them. We’ll keep your schedule and equipment choices.</Txt>
                <PlainAction label="Use these saved changes" captureId="intake-accept-changes" disabled={locked} onPress={acceptSavedChanges} />
              </View>
            )}
            <View style={s.group}>
              <Txt role="bodyStrong">Days a week</Txt>
              <ChipSet>{DAYS.map((d) => <ChipChoice key={d} label={String(d)} selected={days === d} testID={`a-days-${d}`}
                {...singleChoice} onPress={() => setPrefs({ ...prefs, trainingDaysPerWeek: d })} />)}</ChipSet>
            </View>
            <View style={s.group}>
              <Txt role="bodyStrong">Minutes a session</Txt>
              <ChipSet>{MINUTES.map((m) => <ChipChoice key={m} label={String(m)} selected={minutes === m} testID={`a-minutes-${m}`}
                {...singleChoice} onPress={() => setPrefs({ ...prefs, sessionMinutes: m })} />)}</ChipSet>
            </View>
            <View style={s.group}>
              <Txt role="bodyStrong">Equipment you have</Txt>
              <ChipSet>
                {EQUIPMENT.map((e) => {
                  const on = equipment.includes(e.key);
                  return <ChipChoice key={e.key} label={journey && e.key === 'bodyweight' ? 'Bodyweight' : e.label}
                    selected={on} testID={`a-equipment-${e.key}`} {...(journey ? { disabled: locked } : {})}
                    onPress={() => setPrefs({ ...prefs, equipment: on ? equipment.filter((k) => k !== e.key) : [...equipment, e.key] })} />;
                })}
              </ChipSet>
            </View>
          </Section>
          {journey && light ? (
            <Section>
              <light.TrainingNote variant={journey} topic="week" />
              <PlainAction label="Review my answers from the start" captureId="intake-edit" disabled={locked || current.status === 'completed'} onPress={() => {
                if (blocked() || current.status === 'completed') return;
                setBanner(null);
                setStack(['name']);
              }} />
            </Section>
          ) : <Gutter><Txt role="meta" tone="secondary" style={s.gap16}>You can edit every plan later, down to reps and weight.</Txt></Gutter>}
        </>
      );
      footer = (
        <StepFooter label={journey && onReviewPlan ? 'Save and review' : journey && !firstPlan && !firstPlanCommand ? 'Save my answers' : 'Build my plan'}
          testID="a-build" loading={busy} {...guidance(needsReview ? 'Review the changes to your saved draft first.' : 'Choose training days and a session length.')}
          disabled={needsReview || !!unresolved.current || !DAYS.includes(days as never) || !MINUTES.includes(minutes as never)} onPress={() => void finish()} />
      );
      break;
    }

    default: {
      const manual = plan === null ? onCreatePlan : undefined;
      body = journey && light
        ? <light.SetupSaved variant={journey} name={name} plan={plan ?? null} notice={notice} />
        : <Ready name={name} plan={plan} areas={injury.areas} notice={notice} showPlanPath={plan === null && !manual} />;
      footer = <StepFooter label="Go to Today" testID="a-go-today" {...guidance()} onPress={() => leave(() => onDone(plan ?? null))}
        disabled={busy || !!unresolved.current}
        secondary={manual ? 'Create my own plan' : undefined}
        onSecondary={manual ? () => leave(manual) : undefined} />;
    }
  }

  return (
    <>
      <Screen testID={`screen-onboarding-${screen}`} nav={null} footer={footer}>{body}</Screen>
      {overlays}
    </>
  );
}

/* ---------------- ready (signature moment) ---------------- */

const AnimatedCircle = Reanimated.createAnimatedComponent(Circle);
const AnimatedPath = Reanimated.createAnimatedComponent(Path);
const RING = 64; // design dash length for the circle-check ring (onboarding.css confirm-check)
const TICK = 9;

function Ready({ name, plan, areas, notice, showPlanPath }: {
  name: string; plan: Plan | null | undefined; areas: readonly InjuryArea[]; notice: ReactNode; showPlanPath: boolean;
}) {
  const { reduceMotion } = useAccessibilityPrefs();
  const rise = useSharedValue(0);
  const ring = useSharedValue(0);
  const tick = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion) {
      rise.value = withTiming(1, { duration: t.motion.reduced, easing: Easing.linear });
      ring.value = withTiming(1, { duration: t.motion.reduced, easing: Easing.linear });
      tick.value = withTiming(1, { duration: t.motion.reduced, easing: Easing.linear });
      return;
    }
    rise.value = withTiming(1, { duration: t.motion.sheet, easing: easeOut });
    ring.value = withDelay(t.motion.sheet, withTiming(1, { duration: t.motion.confirm, easing: easeOut }));
    tick.value = withDelay(t.motion.sheet + t.motion.confirm, withTiming(1, { duration: t.motion.confirm, easing: easeOut }));
  }, [reduceMotion, rise, ring, tick]);

  const summary = useAnimatedStyle(() => ({
    opacity: rise.value,
    transform: [{ translateY: reduceMotion ? 0 : (1 - rise.value) * t.space.s8 }],
  }));
  const savedText = useAnimatedStyle(() => ({ opacity: reduceMotion ? rise.value : ring.value }));
  const ringProps = useAnimatedProps(() => ({ strokeDashoffset: reduceMotion ? 0 : RING * (1 - ring.value) }));
  const tickProps = useAnimatedProps(() => ({ strokeDashoffset: reduceMotion ? 0 : TICK * (1 - tick.value) }));
  const phrase = areasPhrase(areas);

  return (
    <>
      <Nav />
      <Gutter>
        <Title display testID="a-ready-title" text={plan ? `Your first plan is ready, ${name}.` : `You’re set up, ${name}.`} />
        <View style={s.gap32}><Art /></View>
        {notice ? <View style={s.gap16}>{notice}</View> : null}
        {plan === null && !notice ? <Subtitle text={NO_PLAN.unavailable} /> : null}
        {showPlanPath ? <Txt role="body" style={s.gap16}>To create your own plan, open Plans in Account.</Txt> : null}
        {plan ? (
          <Reanimated.View testID="a-ready-plan" style={[s.gap32, s.session, summary]}>
            <Txt role="sectionTitle">{plan.name}</Txt>
            <MetaLine items={[`${plan.minutes} minutes`, movementWord(plan.items.length)]} />
          </Reanimated.View>
        ) : null}
        <Reanimated.View testID="a-ready-saved" style={[s.helper, s.gap16, reduceMotion ? summary : null]}>
          <Svg width={L.icon.inline} height={L.icon.inline} viewBox="0 0 24 24" fill="none" stroke={t.color.success}
            strokeWidth={t.stroke.icon} strokeLinecap="round" strokeLinejoin="round" style={s.helperIcon}
            accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <AnimatedCircle cx={12} cy={12} r={10} strokeDasharray={RING} animatedProps={ringProps} />
            <AnimatedPath d="m9 12 2 2 4-4" strokeDasharray={TICK} animatedProps={tickProps} />
          </Svg>
          <Reanimated.View style={[s.flex, savedText]}>
            <Txt role="meta" tone="success">{!plan ? 'Your answers are saved.' : phrase ? `Saved to your account, with your ${phrase} noted.` : 'Saved to your account.'}</Txt>
          </Reanimated.View>
        </Reanimated.View>
      </Gutter>
    </>
  );
}

/* ---------------- sheets ---------------- */

const SOURCES = {
  pain: [
    { text: 'CDC NCHS Data Brief 518: Chronic Pain and High-impact Chronic Pain in U.S. Adults, 2023', url: 'https://www.cdc.gov/nchs/products/databriefs/db518.htm' },
    { text: 'WHO guideline for non-surgical management of chronic primary low back pain in adults (2023)', url: 'https://iris.who.int/items/a7238f6b-e9f8-4d15-9ead-0f8769610e6d' },
    { text: 'NICE NG226: Osteoarthritis in over 16s (2022)', url: 'https://www.nice.org.uk/guidance/ng226/chapter/recommendations' },
    { text: 'Hayden et al., Cochrane 2021: Exercise therapy for chronic low back pain', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8477273' },
  ],
  plans: [
    { text: 'Hayden, van Tulder, Tomlinson. Strategies for using exercise therapy to improve outcomes in chronic low back pain. Ann Intern Med 2005;142:776–85', url: 'https://pubmed.ncbi.nlm.nih.gov/15867410/' },
  ],
} as const;

/** DGR-011: v1 draws "See sources" but no sources view; this lists the copy.md citations and opens them. */
function SourcesSheet({ which, onClose }: { which: 'pain' | 'plans' | null; onClose: () => void }) {
  return (
    <Sheet visible={!!which} title="Sources" onClose={onClose} closeTestID="a-sources-close" testID="a-sources-sheet">
      {(which ? SOURCES[which] : []).map((source) => (
        <View key={source.url} style={s.tight}>
          <Txt role="body">{source.text}</Txt>
          <PlainAction label="Open source" onPress={() => void Linking.openURL(source.url)} accessibilityLabel={`Open source: ${source.text}`} />
        </View>
      ))}
      <Txt role="meta" tone="secondary">General information, not medical advice.</Txt>
    </Sheet>
  );
}

const RED_FLAGS = [
  'Chest pain or pressure, severe or unusual shortness of breath, or fainting',
  'Sudden weakness or numbness in your face, arm or leg, or trouble speaking',
  'New numbness around your groin or buttocks, or new bladder or bowel problems',
  'Severe or unexpected muscle pain, marked weakness, or dark tea- or cola-colored urine',
  'A limb that looks deformed, or is cold, pale or numb',
] as const;

function UrgentCareSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  return (
    <Sheet visible={visible} large title="Get help now" onClose={onClose} closeTestID="a-urgent-close" testID="a-urgent-sheet">
      <Txt role="body">Stop exercising and call 911 or go to an emergency department if you have any one of these:</Txt>
      <View style={s.list}>
        {RED_FLAGS.map((flag) => (
          <View key={flag} style={s.bullet}>
            <Txt role="body" accessibilityElementsHidden importantForAccessibility="no">•</Txt>
            <Txt role="body" style={s.flex}>{flag}</Txt>
          </View>
        ))}
      </View>
      <Txt role="meta" tone="secondary">Form can’t assess symptoms. If you’re unsure, contact a clinician.</Txt>
    </Sheet>
  );
}

/* ---------------- helpers ---------------- */

function equal(left: unknown, right: unknown): boolean {
  if (Object.is(left, right)) return true;
  if (!left || !right || typeof left !== 'object' || typeof right !== 'object' || Array.isArray(left) !== Array.isArray(right)) return false;
  const a = left as Record<string, unknown>, b = right as Record<string, unknown>;
  return Object.keys(a).length === Object.keys(b).length && Object.keys(a).every(key => Object.hasOwn(b, key) && equal(a[key], b[key]));
}

function suppliedMatches(supplied: object, saved: object): boolean {
  return Object.entries(supplied).every(([key, value]) =>
    value === undefined || Object.hasOwn(saved, key) && equal(value, (saved as Record<string, unknown>)[key]));
}

function patchedFields(base: DraftFields, patch: Patch): DraftFields {
  return {
    answers: { ...base.answers, ...patch.answers },
    preferences: { ...base.preferences, ...patch.preferences },
  };
}

function matchesDraftPatch(latest: Onboarding, base: Onboarding, patch: Patch): boolean {
  return latest.status === 'draft' && Number.isSafeInteger(latest.revision) &&
    equal(latest, { ...base, ...patchedFields(base, patch), step: patch.step, revision: base.revision + 1 });
}

function changedKeys<T extends object>(before: T, after: T): (keyof T)[] {
  const keys = Object.keys({ ...before, ...after }) as (keyof T)[];
  return keys.filter(key => !equal(before[key], after[key]));
}

function draftChangeLabel(key: keyof Answers | keyof Prefs, fields: Answers & Prefs): string {
  const labels = {
    name: 'Name', age: 'Age', heightCm: 'Height (cm)', weightKg: 'Weight (kg)', goals: 'Goals',
    trainingBackground: 'Experience', trainingContext: 'Training notes', injuryHistory: 'Things to work around',
    appMode: 'App mode', mascot: 'Mascot', animationStyle: 'Animations', loadUnit: 'Weight unit', heightUnit: 'Height unit',
    coachVoice: 'Coach voice', communication: 'Coaching detail', remindersEnabled: 'Workout reminders',
    trainingDaysPerWeek: 'Days a week', sessionMinutes: 'Minutes per session', equipment: 'Equipment',
  };
  const value = fields[key];
  let text = String(value ?? '');
  if (value === undefined) text = 'Removed from draft';
  else if (typeof value === 'boolean') text = value ? 'On' : 'Off';
  else if (Array.isArray(value)) text = value.map(item => GOALS.find(goal => goal.key === item)?.title ?? item).join(', ');
  else if (key === 'injuryHistory' && fields.injuryHistory) {
    const saved = parseInjury(fields.injuryHistory);
    text = [areasPhrase(saved.areas), saved.note, saved.worsening && `New, severe or worsening? ${saved.worsening}`].filter(Boolean).join(' · ');
  }
  return `${labels[key]} · ${text || 'None'}`;
}

function matchesConfirmedAccount(fresh: Account, accountId: string, draft: Onboarding): boolean {
  return fresh.accountId === accountId && fresh.onboarding.status === 'completed' &&
    fresh.onboarding.revision === draft.revision && equal(fresh.onboarding.answers, draft.answers) &&
    equal(fresh.onboarding.preferences, draft.preferences) && suppliedMatches(draft.answers, fresh.profile) &&
    suppliedMatches(draft.preferences, fresh.preferences);
}

function isOnboarding(value: unknown): value is Onboarding {
  return !!value && typeof value === 'object' && 'step' in value && 'status' in value;
}

function pick<T extends object, K extends keyof T>(source: T, keys: readonly K[]): Partial<Pick<T, K>> {
  const out: Partial<Pick<T, K>> = {};
  for (const key of keys) if (source[key] !== undefined) out[key] = source[key];
  return out;
}

function sameAnswers(draft: Onboarding, prefs: Prefs): boolean {
  const p = draft.preferences;
  return p.trainingDaysPerWeek === prefs.trainingDaysPerWeek && p.sessionMinutes === prefs.sessionMinutes
    && JSON.stringify(p.equipment ?? []) === JSON.stringify(prefs.equipment ?? []);
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const round1 = (value: number) => Math.round(value * 10) / 10;

function goalsSentence(keys: readonly string[]): string {
  const echoes = GOALS.filter((g) => keys.includes(g.key)).map((g) => g.echo);
  if (!echoes.length) return '';
  const text = echoes.length === 1 ? echoes[0] : `${echoes.slice(0, -1).join(', ')}, and ${echoes[echoes.length - 1]}`;
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}.`;
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  helper: { flexDirection: 'row', gap: t.space.s8, alignItems: 'flex-start' },
  helperIcon: { marginTop: t.space.s2 },
  statBlock: { gap: t.space.s8, marginTop: t.space.s32 },
  gap16: { marginTop: t.space.s16 },
  gap32: { marginTop: t.space.s32 },
  tight: { marginTop: t.space.s24, gap: t.space.s8 },
  gap24Inner: { gap: t.space.s24 },
  group: { gap: t.space.s12 },
  session: { gap: t.space.s8 },
  list: { gap: t.space.s8 },
  bullet: { flexDirection: 'row', gap: t.space.s8 },
});

