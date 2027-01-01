// Onboarding: 8 questions + 2 evidence screens + injury check/pause + ready (form-onboarding v1).
// Every Continue PATCHes the server draft with expectedRevision; completion is an explicit keyed command.
// Layout: the nav row and progress bar stay put while each step enters from the side it was reached from (shared
// FlowStep: a fade only under Reduce Motion). The footer holds one primary action at the same height on every step,
// and any notice, including an unconfirmed write and its retry, sits directly above it so it never scrolls away.
import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Linking, StyleSheet, TextInput, View } from 'react-native';
import Reanimated, {
  Easing, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { ApiError } from '../../api/client';
import { captureFirstPlanConfirmation, decodeFirstPlanReceipt, type FirstPlanReceipt } from '../../api/firstPlan';
import type { Account, Exercise, Onboarding, Plan, Preferences, Profile } from '../../api/domain';
import type { FormResources } from '../../api/resources';
import { easeOut, typeStyles, useAccessibilityPrefs, useEssentialOutline } from '../../variants/a/theme';
import type { FirstPlanCommand, PlanDraft, SaveResult, SpeechPort } from '../contract';
import { guardedSave, useBusy, useCommandKey } from '../shared/commands';
import { COPY, errorCopy, movementWord } from '../shared/copy';
import { FlowStep, StepTitle, useFocusTitleOnChange, type FlowDirection } from '../shared/flowStep';
import { Icon } from '../shared/icons';
import { haptic, motionDuration, motionScale, springConfig, timingConfig } from '../shared/motion';
import { Entrance, ProgressBar, Stagger } from '../shared/motionPrimitives';
import { useReduceMotion } from '../shared/motionProvider';
import { actionText, L, t } from '../shared/tokens';
import {
  Art, ChipChoice, ChipSet, ChoiceRow, Choices, Eyebrow, FieldError, Gutter, MetaLine, Nav, Notice, Panel, PlainAction,
  PressFeedback, Screen, Section, Segmented, Shake, Sheet, SourceNote, StepFooter, StepMeta, Subtitle, TextAnswer,
  ToggleRow, Txt,
} from '../shared/ui';
import {
  AREAS, CM_PER_IN, COACH_STYLES, DAYS, EQUIPMENT, EXPERIENCE, GOALS, KG_PER_LB, MAX_GOALS, MINUTES, NUMBER_LIMITS,
  QUESTION_NUMBER, TEXT_LIMITS, areasPhrase, coachStyleOf, hasInjuryDetail, parseInjury, readTypedNumber, resumeScreen,
  serializeInjury, typedAge, typedHeightCm, typedHeightFtIn, typedNumberHint, typedWeight,
  type InjuryAnswer, type InjuryArea, type OnboardingScreen, type TypedNumber,
} from './model';
import { firstPlanGap } from './firstPlanRecovery';
import { VoiceSheet } from './VoiceSheet';

type Answers = Partial<Omit<Profile, 'revision'>>;
type Prefs = Partial<Omit<Preferences, 'revision'>>;
type Patch = Pick<Onboarding, 'step'> & Partial<Pick<Onboarding, 'answers' | 'preferences'>>;
type Banner = { kind: 'error' | 'info'; text: string; retry?: () => void } | null;
/** Text typed into a number field that has not yet settled into the saved answer (it may still be invalid). */
type Typed = Partial<Record<'age' | 'cm' | 'ft' | 'in' | 'kg' | 'lb', string>>;
const NO_PLAN = {
  unavailable: 'Starter plans are unavailable right now. No plan was created.',
  blocked: 'Form couldn’t confirm a match for your answers. No plan was created.',
  infeasible: 'None of the available workouts fit your preferences. No plan was created.',
} as const;

/** DGR-013: the first stepper tap on an empty answer starts here. An untouched answer shows a dash and is never saved. */
const START = { age: 40, heightCm: 170, weightKg: 70 } as const;

const QUESTIONS = 8;
/** The progress bar's question; an evidence screen holds the bar at the question before it. Ready shows none. */
const PROGRESS: Partial<Record<OnboardingScreen, number>> = { ...QUESTION_NUMBER, 'outcome-pain': 3, 'outcome-plans': 4 };
/** Reading order of the screens: a later screen enters from the trailing side, an earlier one from the leading side. */
const ORDER: readonly OnboardingScreen[] = [
  'name', 'age', 'body', 'outcome-pain', 'goals', 'outcome-plans', 'experience', 'injury', 'injury-check', 'injury-pause',
  'coach', 'plan', 'ready',
];
const GOAL_LIMIT = 'That’s three. Unselect one to choose another.';

const BACK_LABEL: Partial<Record<OnboardingScreen, string>> = {
  age: 'Name', body: 'Age', 'outcome-pain': 'Height', goals: 'Back', 'outcome-plans': 'Goals', experience: 'Back',
  injury: 'Training', 'injury-check': 'Injuries', 'injury-pause': 'Injuries', coach: 'Injuries', plan: 'Coach',
};

export function OnboardingFlow({ resources, account, speech, firstPlan, firstPlanCommand, isCurrentSession, notifications, onOpenSystemSettings, onAccount, onUnauthenticated, onDone, onCreatePlan }: {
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
  const [typed, setTyped] = useState<Typed>({});
  const [refusals, setRefusals] = useState(0);
  const [noticeHeight, setNoticeHeight] = useState(0);
  const visited = useRef(new Set<OnboardingScreen>());
  const screen = stack[stack.length - 1];
  // Evidence screens stagger their blocks in on the first visit only; a return visit shows them at once.
  const firstVisit = !visited.current.has(screen);
  useEffect(() => { visited.current.add(screen); }, [screen]);

  const blocked = () => !isCurrent() || !!unresolved.current || commandInFlight.current;
  const resetStep = () => { setBanner(null); setTyped({}); setRefusals(0); };
  /** Leaves onboarding for good: nothing here may run again once the person has gone. */
  const leave = (action: () => void) => {
    if (blocked()) return;
    expired.current = true;
    action();
  };
  const advance = (next: OnboardingScreen) => { resetStep(); setStack((s) => [...s, next]); };
  const go = (next: OnboardingScreen) => { if (!blocked() && !planSettled.current) advance(next); };
  const back = () => { if (blocked() || planSettled.current) return; resetStep(); setStack((s) => (s.length > 1 ? s.slice(0, -1) : s)); };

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

  const reloadOnboarding = async () => (await resources.account()).onboarding;

  /** Revision-guarded draft save; stale reloads and keeps local edits for the user to confirm again. */
  const handle = <T,>(result: SaveResult<T>, onSaved: (value: T) => void, retryLabel = 'Try again') => {
    if (!isCurrent()) return false;
    switch (result.status) {
      case 'saved': unresolved.current = null; setBanner(null); onSaved(result.value); return true;
      case 'stale':
        unresolved.current = null;
        if (isOnboarding(result.latest)) setCurrent(result.latest);
        setBanner({ kind: 'info', text: COPY.stale });
        return false;
      case 'unknown':
        retainUnknown('The result could not be confirmed. Retry this same action without changing it.',
          async function retryOriginal() {
            const next = await result.retry();
            if (!isCurrent()) return;
            if (next.status === 'saved') handle(next, onSaved, retryLabel);
            else retainUnknown('The result could not be confirmed. Retry this same action without changing it.', retryOriginal);
          });
        return false;
      default:
        unresolved.current = null;
        if (result.error.status === 401) onUnauthenticated();
        else setBanner({ kind: 'error', text: errorCopy(result.error) });
        return false;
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
    const base = current;
    const edits = localDraft.current;
    const result = await guardedSave(() => resources.onboarding(base, patch), reloadOnboarding);
    handle(result, (value) => {
      setCurrent(value);
      const latest = localDraft.current;
      // New local edits remain on this step for an explicit save after the earlier command resolves.
      if (latest.answers === edits.answers && latest.prefs === edits.prefs && latest.injury === edits.injury
        && latest.experienceNote === edits.experienceNote) advance(next);
    });
  });

  /* ---------------- completion: review PATCH → keyed complete → optional first plan ---------------- */

  const finish = () => run(async () => {
    let draft = current;
    if (draft.step !== 'review' || !sameAnswers(draft, prefs)) {
      const patch: Patch = { step: 'review', preferences: pick(prefs, ['trainingDaysPerWeek', 'sessionMinutes', 'equipment']) };
      const saved = await guardedSave(() => resources.onboarding(draft, patch), reloadOnboarding);
      if (!handle(saved, (value) => { draft = value; setCurrent(value); })) return;
    }
    await completeAndPlan(draft);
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
  // An unconfirmed write owns the screen until its retry resolves: the primary action rests and the retry is the way on.
  const pending = !!unresolved.current;
  const backLabel = BACK_LABEL[screen];
  const nav = (trailing?: ReactNode) => (backLabel && stack.length > 1
    ? <Nav back={backLabel} onBack={back} trailing={trailing} />
    : <Nav trailing={trailing} />);
  const notice = banner ? (
    <Notice kind={banner.kind} text={banner.text} captureId="a-onboarding-notice" announce
      action={banner.retry ? { label: 'Try again', onPress: banner.retry } : null} />
  ) : null;
  const mic = (apply: (text: string) => void, maxLength: number) => () => setVoiceTarget({ apply, maxLength });
  const skip = (onPress: () => void) => (
    <PlainAction label="Skip" captureId="a-skip" chevron={null} placement="trailing" disabled={pending} onPress={onPress} />
  );
  /** Keeps typed text only while it is still unsettled; a valid entry shows as its saved value again. */
  const settle = (keys: readonly (keyof Typed)[], check: (draft: Typed) => TypedNumber) =>
    setTyped((draft) => (keys.some((key) => draft[key] !== undefined) && !check(draft).problem ? omit(draft, keys) : draft));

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
  let trailing: ReactNode = null;

  switch (screen) {
    case 'name':
      body = (
        <>
          <Gutter><StepMeta n={1} /><StepTitle text="What should your coach call you?" testID="a-question" /><Subtitle text="First name or a nickname. You can change it later." /></Gutter>
          <Section>
            <TextAnswer value={answers.name ?? ''} onChangeText={(v) => setAnswers({ ...answers, name: v })} testID="a-name-field" micTestID="a-name-mic"
              onMic={mic((text) => setAnswers((a) => ({ ...a, name: text })), TEXT_LIMITS.name)} autoComplete="given-name" maxLength={TEXT_LIMITS.name} />
            <View style={s.helper}>
              <Txt role="meta" tone="secondary">Tap the mic to say it instead.</Txt>
            </View>
          </Section>
        </>
      );
      footer = <StepFooter label="Continue" disabled={!name || (answers.name?.length ?? 0) > TEXT_LIMITS.name || pending} loading={busy} onPress={() => void save({ step: 'name', answers: { name } }, 'age')} />;
      break;

    case 'age': {
      const age = answers.age ?? null;
      const entry = typed.age === undefined ? null : typedAge(typed.age);
      body = (
        <>
          <Gutter><StepMeta n={2} /><StepTitle text="How old are you?" testID="a-question" /><Subtitle text="Age helps set a sensible starting point. Only you and your coach see it." /></Gutter>
          <Section>
            <NumberEntry title="Age" label="Age, years" testID="a-age-field" emphasis problem={entry?.problem ?? null} hint={typedNumberHint('age')}
              parts={[{
                key: 'age', unit: 'years', label: 'Age, years', testID: 'a-age-field-input', maxLength: 3,
                value: typed.age ?? (age === null ? '' : String(age)),
                onChangeText: (text) => {
                  setTyped((draft) => ({ ...draft, age: text }));
                  const next = typedAge(text);
                  if (!next.problem) setAnswers((a) => ({ ...a, age: next.value }));
                },
              }]}
              onEndEditing={() => settle(['age'], (draft) => typedAge(draft.age ?? ''))}
              onStep={(d) => {
                const base = typedBase(typed.age) ?? age;
                setTyped((draft) => omit(draft, ['age']));
                setAnswers({ ...answers, age: base === null ? START.age : clamp(Math.round(base) + d, NUMBER_LIMITS.age.min, NUMBER_LIMITS.age.max) });
              }} />
            <PlainAction label="I’d rather not say" captureId="a-age-skip" chevron={null} placement="centered" disabled={pending}
              onPress={() => {
                const declined = { ...answers, age: null };
                // As on Injuries: the save guard must see this answer before React commits it, or the save reads it as
                // an edit made meanwhile and holds the step for a second tap.
                localDraft.current = { ...localDraft.current, answers: declined };
                setTyped((draft) => omit(draft, ['age']));
                setAnswers(declined);
                void save({ step: 'measurements', answers: { age: null } }, 'body');
              }} />
          </Section>
        </>
      );
      footer = (
        <StepFooter label="Continue" loading={busy} disabled={age === null || !!entry?.problem || pending}
          onPress={() => { if (!entry?.problem) void save({ step: 'measurements', answers: { age } }, 'body'); }} />
      );
      break;
    }

    case 'body': {
      const cm = answers.heightCm ?? null;
      const kg = answers.weightKg ?? null;
      const metric = heightUnit === 'cm';
      const inches = cm === null ? null : Math.round(cm / CM_PER_IN);
      const shown = {
        cm: typed.cm ?? (cm === null ? '' : String(Math.round(cm))),
        ft: typed.ft ?? (inches === null ? '' : String(Math.floor(inches / 12))),
        in: typed.in ?? (inches === null ? '' : String(inches % 12)),
        kg: typed.kg ?? (kg === null ? '' : String(round1(kg))),
        lb: typed.lb ?? (kg === null ? '' : String(Math.round(kg / KG_PER_LB))),
      };
      const heightOf = (draft: Typed) => (metric ? typedHeightCm(draft.cm ?? shown.cm) : typedHeightFtIn(draft.ft ?? shown.ft, draft.in ?? shown.in));
      const weightOf = (draft: Typed) => (metric ? typedWeight(draft.kg ?? shown.kg, 'kg') : typedWeight(draft.lb ?? shown.lb, 'lb'));
      const heightKeys = metric ? (['cm'] as const) : (['ft', 'in'] as const);
      const weightKey = metric ? 'kg' : 'lb';
      const heightProblem = heightKeys.some((key) => typed[key] !== undefined) ? heightOf(typed).problem : null;
      const weightProblem = typed[weightKey] !== undefined ? weightOf(typed).problem : null;
      const typeHeight = (key: 'cm' | 'ft' | 'in', text: string) => {
        const draft = metric ? { ...typed, cm: text } : { ...typed, ft: typed.ft ?? shown.ft, in: typed.in ?? shown.in, [key]: text };
        setTyped(draft);
        const next = heightOf(draft);
        if (!next.problem) setAnswers((a) => ({ ...a, heightCm: next.value }));
      };
      const typeWeight = (text: string) => {
        const draft = { ...typed, [weightKey]: text };
        setTyped(draft);
        const next = weightOf(draft);
        if (!next.problem) setAnswers((a) => ({ ...a, weightKg: next.value }));
      };
      trailing = skip(() => go('outcome-pain'));
      body = (
        <>
          <Gutter><StepMeta n={3} /><StepTitle text="Height and weight" testID="a-question" /><Subtitle text="Optional. You can update these measurements anytime." /></Gutter>
          <Section>
            <Segmented testID="a-units" selected={metric ? 'metric' : 'imperial'}
              items={[{ value: 'metric', label: 'cm, kg' }, { value: 'imperial', label: 'ft, lb' }]}
              onSelect={(v) => {
                setTyped({});
                setPrefs({ ...prefs, heightUnit: v === 'metric' ? 'cm' : 'ft-in', loadUnit: v === 'metric' ? 'kg' : 'lb' });
              }} />
            <View style={s.entries}>
              <NumberEntry title="Height" label={metric ? 'Height, cm' : 'Height, ft in'} testID="a-height-field"
                problem={heightProblem} hint={typedNumberHint('height', heightUnit)}
                parts={metric
                  ? [{ key: 'cm', unit: 'cm', label: 'Height, centimetres', testID: 'a-height-field-input', maxLength: 3, value: shown.cm, onChangeText: (text) => typeHeight('cm', text) }]
                  : [
                    { key: 'ft', unit: 'ft', label: 'Height, feet', testID: 'a-height-field-ft', maxLength: 1, value: shown.ft, onChangeText: (text) => typeHeight('ft', text) },
                    { key: 'in', unit: 'in', label: 'Height, inches', testID: 'a-height-field-in', maxLength: 2, value: shown.in, onChangeText: (text) => typeHeight('in', text) },
                  ]}
                onEndEditing={() => settle(heightKeys, heightOf)}
                onStep={(d) => {
                  const typedFeet = typedBase(typed.ft), typedInches = typedBase(typed.in);
                  const typedTotal = typedFeet === null && typedInches === null ? null
                    : (typedFeet ?? typedBase(shown.ft) ?? 0) * 12 + (typedInches ?? typedBase(shown.in) ?? 0);
                  const base = metric ? typedBase(typed.cm) ?? (cm === null ? null : Math.round(cm)) : typedTotal ?? inches;
                  setTyped((draft) => omit(draft, heightKeys));
                  setAnswers({ ...answers, heightCm: base === null ? START.heightCm
                    : clamp(metric ? Math.round(base) + d : (Math.round(base) + d) * CM_PER_IN, NUMBER_LIMITS.heightCm.min, NUMBER_LIMITS.heightCm.max) });
                }} />
              <NumberEntry title="Weight" label={metric ? 'Weight, kg' : 'Weight, lb'} testID="a-weight-field"
                problem={weightProblem} hint={typedNumberHint('weight', loadUnit)}
                parts={[{
                  key: weightKey, unit: metric ? 'kg' : 'lb', label: metric ? 'Weight, kilograms' : 'Weight, pounds', testID: 'a-weight-field-input',
                  maxLength: metric ? 5 : 4, decimals: metric, value: shown[weightKey], onChangeText: typeWeight,
                }]}
                onEndEditing={() => settle([weightKey], weightOf)}
                onStep={(d) => {
                  const base = metric ? typedBase(typed.kg, true) ?? kg : typedBase(typed.lb) ?? (kg === null ? null : Math.round(kg / KG_PER_LB));
                  setTyped((draft) => omit(draft, [weightKey]));
                  setAnswers({ ...answers, weightKg: base === null ? START.weightKg
                    : clamp(metric ? halfStep(base, d) : (Math.round(base) + d) * KG_PER_LB, NUMBER_LIMITS.weightKg.min, NUMBER_LIMITS.weightKg.max) });
                }} />
            </View>
          </Section>
        </>
      );
      footer = (
        <StepFooter label="Continue" loading={busy} disabled={!!heightProblem || !!weightProblem || pending} onPress={() => {
          // A typed value that is not yet valid never reaches the saved answer, so it must not be skipped over either.
          if (heightProblem || weightProblem) return;
          void save({
            step: 'measurements',
            answers: { ...(cm === null ? {} : { heightCm: round1(cm) }), ...(kg === null ? {} : { weightKg: round1(kg) }) },
            preferences: { heightUnit, loadUnit },
          }, 'outcome-pain');
        }} />
      );
      break;
    }

    case 'outcome-pain':
      body = (
        <Gutter>
          <Stagger play={firstVisit}>
            <Eyebrow text="Why this matters" />
            <View style={s.statBlock}>
              <Txt role="stat" testID="a-stat" accessibilityLabel="One in four">1 in 4</Txt>
              <Txt role="sectionTitle" accessibilityRole="header" captureId="a-question">U.S. adults have pain on most days.</Txt>
            </View>
            <Txt role="body" style={s.gap16}>For many long-lasting back, hip and knee problems, guidelines recommend exercise. Strength around a sore spot can help you do more of what you want.</Txt>
            <Txt role="bodyStrong" style={s.gap16}>Our aim is less pain getting in your way, built up at your pace.</Txt>
            <SourceNote text="CDC, National Health Interview Survey 2023: 24.3% of adults had pain most days or every day. General information, not medical advice."
              onSources={() => setSources('pain')} />
          </Stagger>
        </Gutter>
      );
      footer = <StepFooter label="Continue" disabled={pending} onPress={() => go('goals')} />;
      break;

    case 'goals': {
      const goals = answers.goals ?? [];
      const full = goals.length >= MAX_GOALS;
      body = (
        <>
          <Gutter><StepMeta n={4} /><StepTitle text="What do you want strength for?" testID="a-question" /><Subtitle text="Pick up to three." /></Gutter>
          <Section>
            <Choices multi>
              {GOALS.map((g, i) => {
                const on = goals.includes(g.key);
                const refused = !on && full;
                return (
                  <SelectPop key={g.key} selected={on} scale={motionScale.row}>
                    <ChoiceRow title={g.title} detail={g.detail} selected={on} multi testID={`a-goal-${i}`} silent={refused}
                      onPress={() => {
                        if (refused) {
                          setRefusals((n) => n + 1);
                          haptic('warning');
                          AccessibilityInfo.announceForAccessibility(GOAL_LIMIT);
                          return;
                        }
                        setRefusals(0);
                        setAnswers({ ...answers, goals: on ? goals.filter((k) => k !== g.key) : [...goals, g.key] });
                      }} />
                  </SelectPop>
                );
              })}
            </Choices>
            {full ? (
              <Shake trigger={refusals || null} testID="a-goal-limit">
                <Txt role="meta" tone={refusals ? 'warning' : 'secondary'}>{GOAL_LIMIT}</Txt>
              </Shake>
            ) : null}
          </Section>
        </>
      );
      footer = <StepFooter label="Continue" disabled={goals.length === 0 || pending} loading={busy} onPress={() => void save({ step: 'goals', answers: { goals } }, 'outcome-plans')} />;
      break;
    }

    case 'outcome-plans':
      body = (
        <Gutter>
          <Stagger play={firstVisit}>
            <Eyebrow text="How Form works" />
            <StepTitle text="Plans built around you tend to work better." testID="a-question" />
            <Txt role="body" style={s.gap16}>In studies of long-lasting back pain, exercise programs designed for each person eased pain a little more than home exercises done alone.</Txt>
            <Panel testID="a-echo" style={s.gap32}>
              <Txt role="meta" tone="secondary">Your plan so far</Txt>
              <Txt role="sectionTitle">{answers.age ? `${name}, ${answers.age}` : name}</Txt>
              {(answers.goals ?? []).length ? <Txt role="body">{goalsSentence(answers.goals ?? [])}</Txt> : null}
            </Panel>
            <SourceNote text="Hayden and colleagues, Annals of Internal Medicine, 2005. Those programs were run by clinicians. Form isn’t a clinical service."
              onSources={() => setSources('plans')} />
          </Stagger>
        </Gutter>
      );
      footer = <StepFooter label="Continue" disabled={pending} onPress={() => go('experience')} />;
      break;

    case 'experience':
      body = (
        <>
          <Gutter><StepMeta n={5} /><StepTitle text="How much strength training have you done?" testID="a-question" /></Gutter>
          <Section>
            <Choices>
              {EXPERIENCE.map((e) => (
                <SelectPop key={e.value} selected={answers.trainingBackground === e.value} scale={motionScale.row}>
                  <ChoiceRow title={e.title} detail={e.detail} selected={answers.trainingBackground === e.value}
                    testID={`a-exp-${e.value === 'returning' ? 'some' : e.value}`} onPress={() => setAnswers({ ...answers, trainingBackground: e.value })} />
                </SelectPop>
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
        <StepFooter label="Continue" disabled={!answers.trainingBackground || experienceNote.length > TEXT_LIMITS.trainingContext || pending} loading={busy}
          onPress={() => void save({ step: 'background', answers: {
            trainingBackground: answers.trainingBackground ?? null, trainingContext: experienceNote,
          } }, 'injury')} />
      );
      break;

    case 'injury':
      trailing = skip(() => {
        const skipped = { ...injury, skipped: true };
        localDraft.current = { ...localDraft.current, injury: skipped };
        setInjury(skipped);
        void save({ step: 'injuries', answers: { injuryHistory: '' } }, 'coach');
      });
      body = (
        <>
          <Gutter><StepMeta n={6} /><StepTitle text="Anything we should work around?" testID="a-question" /><Subtitle text="Old injuries, sore spots or surgeries. This isn’t a diagnosis." /></Gutter>
          <Section>
            <ChipSet>
              {AREAS.map((a) => {
                const on = injury.areas.includes(a.key);
                return (
                  <SelectPop key={a.key} selected={on}>
                    <ChipChoice label={a.label} selected={on} testID={`a-area-${a.key}`}
                      onPress={() => setInjury({ ...injury, skipped: false, worsening: null, areas: on ? injury.areas.filter((k) => k !== a.key) : [...injury.areas, a.key as InjuryArea] })} />
                  </SelectPop>
                );
              })}
            </ChipSet>
            <View style={s.tight}>
              <Txt role="meta" tone="secondary">Anything to add? What happened, what still bothers you.</Txt>
              <TextAnswer value={injury.note} onChangeText={(note) => setInjury({ ...injury, skipped: false, note })} placeholder="Say or type it"
                testID="a-injury-note" micTestID="a-injury-mic" onMic={mic((text) => setInjury((i) => ({ ...i, skipped: false, note: text })), TEXT_LIMITS.injuryNote)}
                multiline maxLength={TEXT_LIMITS.injuryNote} />
            </View>
          </Section>
        </>
      );
      footer = (
        <StepFooter label="Continue" disabled={injuryTooLong || pending} loading={busy} onPress={() => {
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
          <Gutter>
            <StepMeta n={6} /><StepTitle text="Is any of it new, severe or getting worse?" testID="a-question" />
            <Subtitle text={`${phrase ? `About your ${phrase}.` : 'About what you told us.'} If it is, we’ll suggest getting it checked first.`} />
          </Gutter>
          <Section>
            <Choices>
              <SelectPop selected={injury.worsening === 'no'} scale={motionScale.row}>
                <ChoiceRow title="No, it’s been like this a while" selected={injury.worsening === 'no'} testID="a-check-no" onPress={() => setInjury({ ...injury, worsening: 'no' })} />
              </SelectPop>
              <SelectPop selected={injury.worsening === 'yes'} scale={motionScale.row}>
                <ChoiceRow title="Yes" selected={injury.worsening === 'yes'} testID="a-check-yes" onPress={() => setInjury({ ...injury, worsening: 'yes' })} />
              </SelectPop>
              <SelectPop selected={injury.worsening === 'unsure'} scale={motionScale.row}>
                <ChoiceRow title="Not sure" selected={injury.worsening === 'unsure'} testID="a-check-unsure" onPress={() => setInjury({ ...injury, worsening: 'unsure' })} />
              </SelectPop>
            </Choices>
          </Section>
        </>
      );
      footer = (
        <StepFooter label="Continue" disabled={injury.worsening === null || injuryTooLong || pending} loading={busy}
          onPress={() => void save({ step: 'injuries', answers: { injuryHistory: serializeInjury(injury) } }, injury.worsening === 'no' ? 'coach' : 'injury-pause')} />
      );
      break;
    }

    case 'injury-pause': {
      const phrase = areasPhrase(injury.areas);
      body = (
        <>
          <Gutter><StepMeta n={6} /><StepTitle text="Let’s get that checked first." testID="a-question" /></Gutter>
          <Section>
            <Notice kind="warning" captureId="a-pause-notice"
              text={`New, severe or worsening pain should be checked by a clinician before you train it. Until then, skip movements that load your ${phrase || 'sore area'}.`} />
            <Txt role="body">We’ve saved this to your account. Update it in Account once you’ve been seen.</Txt>
            <PlainAction label="When to get urgent care" captureId="a-urgent-care" onPress={() => setUrgent(true)} />
          </Section>
        </>
      );
      footer = <StepFooter label="Continue" disabled={pending} onPress={() => go('coach')} />;
      break;
    }

    case 'coach': {
      const style = coachStyleOf(prefs);
      body = (
        <>
          <Gutter><StepMeta n={7} /><StepTitle text="How should your coach talk to you?" testID="a-question" /></Gutter>
          <Section>
            <Choices>
              {COACH_STYLES.map((c) => (
                <SelectPop key={c.id} selected={style?.id === c.id} scale={motionScale.row}>
                  <ChoiceRow title={c.title} detail={c.detail} selected={style?.id === c.id} testID={`a-style-${c.id}`}
                    onPress={() => setPrefs({ ...prefs, ...c.prefs })} />
                </SelectPop>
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
        <StepFooter label="Continue" disabled={!style || pending} loading={busy} onPress={() => void save({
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
      body = (
        <>
          <Gutter><StepMeta n={8} /><StepTitle text="How should your plan fit your week?" testID="a-question" /></Gutter>
          <Section style={s.groups}>
            <View style={s.group}>
              <Txt role="bodyStrong">Days a week</Txt>
              <ChipSet>{DAYS.map((d) => (
                <SelectPop key={d} selected={days === d}>
                  <ChipChoice label={String(d)} selected={days === d} testID={`a-days-${d}`} onPress={() => setPrefs({ ...prefs, trainingDaysPerWeek: d })} />
                </SelectPop>
              ))}</ChipSet>
            </View>
            <View style={s.group}>
              <Txt role="bodyStrong">Minutes a session</Txt>
              <ChipSet>{MINUTES.map((m) => (
                <SelectPop key={m} selected={minutes === m}>
                  <ChipChoice label={String(m)} selected={minutes === m} testID={`a-minutes-${m}`} onPress={() => setPrefs({ ...prefs, sessionMinutes: m })} />
                </SelectPop>
              ))}</ChipSet>
            </View>
            <View style={s.group}>
              <Txt role="bodyStrong">Equipment you have</Txt>
              <ChipSet>
                {EQUIPMENT.map((e) => {
                  const on = equipment.includes(e.key);
                  return (
                    <SelectPop key={e.key} selected={on}>
                      <ChipChoice label={e.label} selected={on} testID={`a-equipment-${e.key}`}
                        onPress={() => setPrefs({ ...prefs, equipment: on ? equipment.filter((k) => k !== e.key) : [...equipment, e.key] })} />
                    </SelectPop>
                  );
                })}
              </ChipSet>
            </View>
          </Section>
          <Gutter><Txt role="meta" tone="secondary" style={s.gap24}>You can edit every plan later, down to reps and weight.</Txt></Gutter>
        </>
      );
      footer = (
        <StepFooter label="Build my plan" testID="a-build" loading={busy}
          disabled={!DAYS.includes(days as never) || !MINUTES.includes(minutes as never) || pending} onPress={() => void finish()} />
      );
      break;
    }

    default: {
      const manual = plan === null ? onCreatePlan : undefined;
      body = <Ready name={name} plan={plan} areas={injury.areas} hasNotice={!!notice} showPlanPath={plan === null && !manual} />;
      footer = <StepFooter label="Go to Today" testID="a-go-today" onPress={() => leave(() => onDone(plan ?? null))}
        disabled={busy || pending}
        secondary={manual ? 'Create my own plan' : undefined}
        onSecondary={manual ? () => leave(manual) : undefined} />;
    }
  }

  const progress = PROGRESS[screen];
  const header = (
    <>
      {nav(trailing)}
      {progress ? (
        <View style={s.progress} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <ProgressBar progress={progress / QUESTIONS} height={t.space.s4} testID="a-onboarding-progress" />
        </View>
      ) : null}
    </>
  );

  return (
    <>
      <Screen testID={`screen-onboarding-${screen}`} nav={header} scrollToTopKey={screen}
        footer={<FlowFooter notice={notice} onNoticeHeight={setNoticeHeight}>{footer}</FlowFooter>}>
        <StepStage screen={screen}>{body}</StepStage>
        {/* The footer grows by the notice's height; this keeps the end of the page scrollable above it. */}
        {notice ? <View style={{ height: noticeHeight }} /> : null}
      </Screen>
      {overlays}
    </>
  );
}

/* ---------------- step stage, footer and entry controls ---------------- */

/** The side a screen enters from: later in reading order is forward, earlier is back, the same screen is none. */
function useScreenDirection(screen: OnboardingScreen): FlowDirection {
  const previous = useRef(screen);
  const from = ORDER.indexOf(previous.current), to = ORDER.indexOf(screen);
  useEffect(() => { previous.current = screen; }, [screen]);
  return to === from ? 'none' : to > from ? 'forward' : 'back';
}

/**
 * The scrolling part of a step. Each screen is its own subtree (keyed), so no field state carries into the next one;
 * it enters ±24 pt on the smooth spring with a quick fade, or fades alone under Reduce Motion. VoiceOver moves to
 * the new title, since the action that changed the step stays where it was.
 */
function StepStage({ screen, children }: { screen: OnboardingScreen; children: ReactNode }) {
  const direction = useScreenDirection(screen);
  useFocusTitleOnChange(screen, screen === 'ready' ? 'a-ready-title' : 'a-question');
  return <FlowStep stepKey={screen} direction={direction}><Fragment key={screen}>{children}</Fragment></FlowStep>;
}

/** The anchored footer: an optional notice that fades in above the step's one primary action, which never moves. */
function FlowFooter({ notice, onNoticeHeight, children }: { notice: ReactNode; onNoticeHeight: (height: number) => void; children: ReactNode }) {
  return (
    <View style={s.footer}>
      {notice ? (
        <View onLayout={(event) => onNoticeHeight(event.nativeEvent.layout.height + t.space.s12)}>
          <Entrance from="fade">{notice}</Entrance>
        </View>
      ) : null}
      {children}
    </View>
  );
}

/**
 * Settles a choice that has just been selected: a dip to the press scale, then the low-overshoot `lively` spring back.
 * Nothing on deselect, and nothing under Reduce Motion (the fill and check already say it).
 */
function SelectPop({ selected, scale = motionScale.button, children }: { selected: boolean; scale?: number; children: ReactNode }) {
  const reduce = useReduceMotion();
  const size = useSharedValue(1);
  const shown = useRef(selected);
  useEffect(() => {
    if (shown.current === selected) return;
    shown.current = selected;
    if (!selected || reduce) return;
    size.value = withSequence(withTiming(scale, timingConfig(motionDuration.press, reduce)), withSpring(1, springConfig('lively', reduce)));
  }, [selected, reduce, scale, size]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: size.value }] }));
  return <Reanimated.View style={style}>{children}</Reanimated.View>;
}

type EntryPart = {
  key: keyof Typed; unit: string; label: string; testID: string; maxLength: number; value: string;
  decimals?: boolean; onChangeText: (text: string) => void;
};

/**
 * A number answer that can be typed or stepped. Each part is a number-pad field followed by its unit; the steppers
 * either side keep the existing one-tap path. A value that more digits can still fix (too low) waits for the field to
 * lose focus before it is called out; anything else is called out at once. Until it is fixed the answer is not saved.
 */
function NumberEntry({ title, label, testID, parts, problem, hint, emphasis, onStep, onEndEditing }: {
  title: string; label: string; testID: string; parts: readonly EntryPart[]; problem: TypedNumber['problem']; hint: string;
  emphasis?: boolean; onStep: (delta: -1 | 1) => void; onEndEditing: () => void;
}) {
  const outline = useEssentialOutline();
  const [focused, setFocused] = useState<keyof Typed | null>(null);
  const showProblem = problem !== null && (problem !== 'low' || focused === null);
  return (
    <View>
      <View testID={testID} style={[s.entry, outline, (emphasis || focused) && s.entryFocused, showProblem && s.entryError]}>
        <Txt role="meta" tone="secondary">{title}</Txt>
        <View style={s.entryRow}>
          <StepButton icon="minus" label={`Decrease ${label}`} onPress={() => onStep(-1)} />
          <View style={s.entryValues}>
            {parts.map((part) => (
              <View key={part.key} style={s.entryPart}>
                <TextInput testID={part.testID} value={part.value} onChangeText={part.onChangeText}
                  keyboardType={part.decimals ? 'decimal-pad' : 'number-pad'}
                  maxLength={part.maxLength} placeholder="—" placeholderTextColor={t.color.secondary} selectTextOnFocus
                  accessibilityLabel={part.label} accessibilityHint={showProblem ? hint : undefined}
                  onFocus={() => setFocused(part.key)} onBlur={() => { setFocused(null); onEndEditing(); }}
                  selectionColor={actionText} style={[typeStyles.value, s.entryInput]} />
                <Txt role="meta" tone="secondary" accessibilityElementsHidden importantForAccessibility="no">{part.unit}</Txt>
              </View>
            ))}
          </View>
          <StepButton icon="plus" label={`Increase ${label}`} onPress={() => onStep(1)} />
        </View>
      </View>
      <FieldError message={showProblem ? hint : null} testID={`${testID}-error`} />
    </View>
  );
}

function StepButton({ icon, label, onPress }: { icon: 'minus' | 'plus'; label: string; onPress: () => void }) {
  return (
    <PressFeedback kind="button" accessibilityLabel={label} onPress={onPress} style={s.step}>
      <Icon name={icon} size={L.icon.standard} color={t.color.ink} />
    </PressFeedback>
  );
}

/* ---------------- ready (signature moment) ---------------- */

const AnimatedCircle = Reanimated.createAnimatedComponent(Circle);
const AnimatedPath = Reanimated.createAnimatedComponent(Path);
const RING = 64; // design dash length for the circle-check ring (onboarding.css confirm-check)
const TICK = 9;

function Ready({ name, plan, areas, hasNotice, showPlanPath }: {
  name: string; plan: Plan | null | undefined; areas: readonly InjuryArea[]; hasNotice: boolean; showPlanPath: boolean;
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
    <Gutter>
      <StepTitle display testID="a-ready-title" text={plan ? `Your first plan is ready, ${name}.` : `Your answers are saved, ${name}.`} />
      <View style={s.gap32}><Art /></View>
      {plan === null && !hasNotice ? <View style={s.gap16}><Subtitle text={NO_PLAN.unavailable} /></View> : null}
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
          <Txt role="meta" tone="success">{phrase ? `Saved to your account, with your ${phrase} noted.` : 'Saved to your account.'}</Txt>
        </Reanimated.View>
      </Reanimated.View>
    </Gutter>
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

function matchesConfirmedAccount(fresh: Account, accountId: string, draft: Onboarding): boolean {
  const equal = (left: unknown, right: unknown): boolean => {
    if (Object.is(left, right)) return true;
    if (!left || !right || typeof left !== 'object' || typeof right !== 'object' || Array.isArray(left) !== Array.isArray(right)) return false;
    const a = left as Record<string, unknown>, b = right as Record<string, unknown>;
    return Object.keys(a).length === Object.keys(b).length && Object.keys(a).every(key => Object.hasOwn(b, key) && equal(a[key], b[key]));
  };
  const suppliedMatches = (supplied: object, saved: object) => Object.entries(supplied).every(([key, value]) =>
    value === undefined || Object.hasOwn(saved, key) && equal(value, (saved as Record<string, unknown>)[key]));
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

/** A stepper's starting point from typed text: the number typed, even out of range, or null when there is none. */
function typedBase(text: string | undefined, decimals = false): number | null {
  const value = text === undefined ? null : readTypedNumber(text, decimals);
  return value === null || Number.isNaN(value) ? null : value;
}

/** The next half kilogram in the step's direction, so a typed 70.3 steps to 70.5 or 70. */
function halfStep(kg: number, delta: -1 | 1): number {
  const halves = kg * 2;
  return delta > 0 ? (Math.floor(halves + 1e-9) + 1) / 2 : (Math.ceil(halves - 1e-9) - 1) / 2;
}

function omit(draft: Typed, keys: readonly (keyof Typed)[]): Typed {
  const next = { ...draft };
  for (const key of keys) delete next[key];
  return next;
}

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
  gap24: { marginTop: t.space.s24 },
  tight: { marginTop: t.space.s24, gap: t.space.s8 },
  groups: { gap: t.space.s32 },
  group: { gap: t.space.s12 },
  progress: { paddingHorizontal: L.frame.gutter, paddingTop: t.space.s4 },
  footer: { gap: t.space.s12 },
  entries: { gap: L.field.pairGap },
  entry: {
    minHeight: L.field.minHeight, borderWidth: t.stroke.control, borderColor: t.color.controlBorder,
    borderRadius: t.radius.field, borderCurve: 'continuous', padding: L.field.padding,
    backgroundColor: t.color.surface, gap: L.field.labelGap,
  },
  // A heavier border keeps the contents still: the padding gives back exactly what the border takes.
  entryFocused: { borderWidth: t.stroke.focus, borderColor: t.color.ink, padding: L.field.padding + t.stroke.control - t.stroke.focus },
  entryError: { borderWidth: t.stroke.focus, borderColor: t.color.error, padding: L.field.padding + t.stroke.control - t.stroke.focus },
  entryRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: L.field.innerGap },
  entryValues: { flex: 1, minWidth: L.field.valueMinWidth, flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', gap: t.space.s12 },
  entryPart: { flexDirection: 'row', alignItems: 'baseline', gap: t.space.s4 },
  entryInput: { minWidth: L.field.valueMinWidth, textAlign: 'center', color: t.color.ink, paddingVertical: t.space.s0 },
  step: {
    width: L.field.controlTarget, height: L.field.controlTarget, borderRadius: t.radius.capsule,
    backgroundColor: t.color.selection, alignItems: 'center', justifyContent: 'center',
  },
  session: { gap: t.space.s8 },
  list: { gap: t.space.s8 },
  bullet: { flexDirection: 'row', gap: t.space.s8 },
});

