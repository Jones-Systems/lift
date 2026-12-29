// Onboarding: 8 questions + 2 evidence screens + injury check/pause + ready (form-onboarding v1).
// Every Continue PATCHes the server draft with expectedRevision; completion is an explicit keyed command.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import Reanimated, { Easing, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { ApiError } from '../../api/client';
import { captureFirstPlanConfirmation, decodeFirstPlanReceipt, type FirstPlanReceipt } from '../../api/firstPlan';
import type { Account, Exercise, Onboarding, Preferences, Profile, StoredPlan } from '../../api/domain';
import type { FormResources } from '../../api/resources';
import { easeOut, useAccessibilityPrefs } from '../../variants/a/theme';
import { canDeliver, type ReminderPermission } from '../../reminders/port';
import type { FirstPlanCommand, FormAccountAppProps, PlanDraft, SaveResult, SpeechPort } from '../contract';
import { equal, guardedSave, suppliedMatches, useBusy, useCommandKey } from '../shared/commands';
import { COPY, errorCopy, movementWord, startGuide } from '../shared/copy';
import { Settled } from '../shared/Settled';
import { L, t } from '../shared/tokens';
import { BaselineFlow, type BaselineChoice } from '../baseline/BaselineFlow';
import { isAdult, planInput, trainingAnswer } from '../baseline/model';
import { createBaselineStore, recordInjuryProgress, updateSavedBaseline, type CheckStatus } from '../baseline/store';
import {
  AccountRow, Art, ChipChoice, ChipSet, ChoiceRow, Choices, Eyebrow, Fields, Gutter, MetaLine, Nav, Notice, Panel, PlainAction,
  Screen, Section, Segmented, Sheet, SheetHost, SourceNote, StepFooter, StepMeta, StepperField, Subtitle, TextAnswer, Title,
  ToggleRow, Txt, useScreenTitle,
} from '../shared/ui';
import {
  AREAS, CM_PER_IN, COACH_STYLES, DAYS, GOALS, KG_PER_LB, MINUTES, TEXT_LIMITS,
  areasPhrase, coachStyleOf, hasInjuryDetail, needsPause, parseInjury, pauseText, resumeStack, serializeInjury,
  type InjuryAnswer, type InjuryArea, type OnboardingScreen,
} from './model';
import {
  QUESTION, ageAnswer, daysAnswer, equipmentAnswer, experienceAnswer, experienceNoteAnswer, goalsAnswer, minutesAnswer, nameAnswer,
  worseningAnswer,
} from './questions';
import { firstPlanGap, noPlanText, NO_PLAN, provesNothingSaved, refusedRequest } from './firstPlanRecovery';
import { VoiceSheet } from './VoiceSheet';
import { contextReviewRows } from '../training/context-review/rows';

type Answers = Partial<Omit<Profile, 'revision'>>;
type Prefs = Partial<Omit<Preferences, 'revision'>>;
type Patch = Pick<Onboarding, 'step'> & Partial<Pick<Onboarding, 'answers' | 'preferences'>>;
type Banner = { kind: 'error' | 'info'; text: string; retry?: () => void } | null;
/** DGR-013: the first stepper tap on an empty answer starts here. An untouched answer shows a dash and is never saved. */
const START = { heightCm: 170, weightKg: 70 } as const;
const SCHEDULE = ['trainingDaysPerWeek', 'sessionMinutes', 'equipment'] as const;
const intakeInjury = (history: string | undefined): InjuryAnswer => ({ ...parseInjury(history), skipped: history === '' });

const BACK_LABEL: Partial<Record<OnboardingScreen, string>> = {
  age: 'Name', body: 'Age', 'outcome-pain': 'Height', goals: 'Back', 'outcome-plans': 'Goals', experience: 'Back',
  injury: 'Training', 'injury-check': 'Injuries', 'injury-pause': 'Injuries', coach: 'Injuries', baseline: 'Coach', plan: 'Back',
};

export function OnboardingFlow({ resources, account, speech, firstPlan, firstPlanCommand, isCurrentSession, notifications, onOpenSystemSettings, onAccount, onUnauthenticated, onDone, onCreatePlan }: {
  resources: FormResources;
  account: Account;
  speech: SpeechPort;
  firstPlan?: (account: Account, exercises: Exercise[]) => PlanDraft | null;
  firstPlanCommand?: FirstPlanCommand;
  isCurrentSession?: () => boolean;
  notifications?: FormAccountAppProps['notifications'];
  onOpenSystemSettings?: () => void;
  onAccount: (account: Account) => void;
  onUnauthenticated: () => void;
  onDone: (plan: StoredPlan | null) => void;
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
  // Setup was finished earlier, and only its first plan is missing. The saved details count now, not the answers given then.
  const [resumed] = useState(() => !!account.firstPlanPending && !!firstPlanCommand);
  const draft = resumed ? null : account.onboarding;
  const [current, setCurrent] = useState<Onboarding>(account.onboarding);
  const [answers, setAnswers] = useState<Answers>(() => ({ name: account.profile.name || undefined, ...draft?.answers }));
  const [prefs, setPrefs] = useState<Prefs>(() => ({ ...account.preferences, ...draft?.preferences }));
  const [reminderIssue, setReminderIssue] = useState<'denied' | 'unavailable' | null>(null);
  const [injury, setInjury] = useState<InjuryAnswer>(() => intakeInjury((draft?.answers ?? account.profile).injuryHistory));
  const sessionHold = useRef<CheckStatus | undefined>(undefined);
  const reviewingInjury = useRef<'recheck' | 'followUp' | null>(null);
  const [confirmedNone, setConfirmedNone] = useState(false);
  const [experienceNote, setExperienceNote] = useState(() => account.onboarding.answers.trainingContext ?? account.profile.trainingContext ?? '');
  const [stack, setStack] = useState<OnboardingScreen[]>(() => (resumed ? ['plan'] : account.onboarding.status === 'completed' ? ['ready'] : resumeStack(account.onboarding)));
  const { busy, run: single } = useBusy();
  const [banner, setBanner] = useState<Banner>(null);
  const [voiceTarget, setVoiceTarget] = useState<{ apply: (text: string) => void; maxLength: number } | null>(null);
  const [sources, setSources] = useState<'pain' | 'plans' | null>(null);
  const [urgent, setUrgent] = useState(false);
  // Only an explicit null permits manual creation. An unconfirmed write remains undefined.
  const [plan, setPlan] = useState<StoredPlan | null>();
  const settlePlan = (result: StoredPlan | null | undefined) => {
    planSettled.current = true;
    setPlan(result);
  };
  // The saved details, once they are no longer the answers given here. The person checks them before a plan is built.
  const [latest, setLatest] = useState<Account | null>(resumed ? account : null);
  const complete = useCommandKey();
  const createPlan = useCommandKey();
  const unresolved = useRef<(() => void) | null>(null);
  // The first plan is unresolved, but the server keeps refusing it or setup was finished earlier, so setup may end without an answer.
  const mayLeave = useRef(resumed);
  const commandInFlight = useRef(false);
  const localDraft = useRef({ answers, prefs, injury, experienceNote });
  localDraft.current = { answers, prefs, injury, experienceNote };
  const screen = stack[stack.length - 1];

  const blocked = () => !isCurrent() || !!unresolved.current || commandInFlight.current;
  const leave = (action: () => void) => {
    if (!isCurrent() || commandInFlight.current || !!unresolved.current && !mayLeave.current) return;
    expired.current = true;
    action();
  };
  const advance = (next: OnboardingScreen) => { setBanner(null); setStack((s) => [...s, next]); };
  const go = (next: OnboardingScreen) => { if (!blocked() && !planSettled.current) advance(next); };
  const back = () => {
    if (blocked() || planSettled.current) return;
    setConfirmedNone(false);
    setBanner(null);
    setStack((s) => (s.length > 1 ? s.slice(0, -1) : s));
  };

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

  const reloaded = useRef<Account | null>(null);
  const reloadOnboarding = async () => {
    const fresh = await resources.account();
    if (fresh.accountId !== account.accountId) throw new Error('account_changed');
    reloaded.current = fresh;
    return fresh.onboarding;
  };
  /** When a reply is lost, the retry is refused as stale. If the very next version holds this patch, it was saved after all. */
  const savePatch = (base: Onboarding, patch: Patch) => {
    let attempts = 0;
    return guardedSave(() => { attempts++; return resources.onboarding(base, patch); }, reloadOnboarding,
      latest => (patch.step !== 'injuries' || attempts > 1) && latest.revision === base.revision + 1 && latest.step === patch.step &&
        suppliedMatches(patch.answers ?? {}, latest.answers) && suppliedMatches(patch.preferences ?? {}, latest.preferences));
  };
  /** Setup finished on another device takes no more answers, so the person checks what is saved instead. */
  const showStale = (next: Onboarding) => {
    setCurrent(next);
    if (firstPlanCommand && next.status === 'completed') checkLatest(reloaded.current);
    else setBanner({ kind: 'info', text: COPY.stale });
  };

  /** Revision-guarded draft save; stale reloads and keeps local edits for the user to confirm again. */
  const handle = async <T,>(result: SaveResult<T>, onSaved: (value: T) => void | Promise<void>, onStale?: (latest: T) => void) => {
    if (!isCurrent()) return false;
    switch (result.status) {
      case 'saved': unresolved.current = null; setBanner(null); await onSaved(result.value); return true;
      case 'stale':
        unresolved.current = null;
        if (onStale) onStale(result.latest);
        else if (isOnboarding(result.latest)) showStale(result.latest);
        else setBanner({ kind: 'info', text: COPY.stale });
        return false;
      case 'unknown':
        retainUnknown('The result could not be confirmed. Retry this same action without changing it.',
          async function retryOriginal() {
            const next = await result.retry();
            if (!isCurrent()) return;
            // Any definite answer ends the uncertainty. The retry carries the original revision, so it can't replace a newer answer.
            if (next.status !== 'unknown') await handle(next, onSaved, onStale);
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

  const acknowledgeInjury = async (fromRevision?: number): Promise<Banner> => {
    reviewingInjury.current = null;
    setConfirmedNone(false);
    try {
      await createBaselineStore().confirmInjury(account.accountId, fromRevision);
      if (sessionHold.current) sessionHold.current = { pending: false, ended: sessionHold.current.ended };
      return null;
    } catch {
      return { kind: 'info', text: 'Your answer was saved. This phone may ask you to check it again.' };
    }
  };
  const injurySaved = async (base: Onboarding, saved: Onboarding, history: string, next: OnboardingScreen): Promise<Banner> => {
    if (saved.status !== 'draft' || saved.step !== 'injuries' || saved.revision !== base.revision + 1 ||
        saved.answers.injuryHistory !== history) return null;
    // After a restart, the store must match the exact intermediate draft before replacing or confirming it.
    const fromRevision = reviewingInjury.current ? undefined : base.revision;
    if (fromRevision !== undefined && (base.step !== 'injuries' || !base.answers.injuryHistory || sessionHold.current?.pending)) return null;
    if (next !== 'injury-check') {
      if (fromRevision !== undefined && screen !== 'injury-check' && history !== '') return null;
      return acknowledgeInjury(fromRevision);
    }
    // The app can close as soon as the question appears. Finish writing the marker before advancing.
    try { await recordInjuryProgress(account.accountId, saved.revision, fromRevision); }
    catch {
      return { kind: 'info', text: 'If you leave setup, this phone may ask you to check your answer again.' };
    }
    return null;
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
    const result = await savePatch(base, patch);
    await handle(result, async (value) => {
      setCurrent(value);
      if (patch.step === 'preferences' && patch.answers?.trainingBackground) {
        setAnswers(a => ({ ...a, trainingBackground: value.answers.trainingBackground }));
      }
      if (patch.step === 'background' && base.answers.trainingBackground &&
          base.answers.trainingBackground !== value.answers.trainingBackground) {
        // An explicit correction in Training supersedes the earlier switch, including its undo.
        void updateSavedBaseline(account.accountId, saved => saved.easierFrom
          ? { ...saved, easier: false, easierFrom: null } : saved).catch(() => {
          if (isCurrent()) setBanner({ kind: 'info', text: 'Check your earlier choice about an easier start before continuing.' });
        });
      }
      let warning: Banner = null;
      if (patch.step === 'injuries' && patch.answers?.injuryHistory !== undefined && localDraft.current.injury === edits.injury) {
        warning = await injurySaved(base, value, patch.answers.injuryHistory, next);
        if (!isCurrent()) return;
      }
      const latest = localDraft.current;
      // New local edits remain on this step for an explicit save after the earlier command resolves.
      if (latest.answers !== edits.answers || latest.prefs !== edits.prefs || latest.injury !== edits.injury
        || latest.experienceNote !== edits.experienceNote) return;
      advance(next);
      if (warning) setBanner(warning);
    });
  });

  /** Saves an answer the button itself sets, such as "I'd rather not say", then moves on. */
  const saveEdited = (edit: { answers?: Answers; injury?: InjuryAnswer }, patch: Patch, next: OnboardingScreen) => {
    // A second tap while the first is saving must not count as a new local edit.
    if (blocked()) return;
    // The save guard must capture the submitted draft before React commits its queued state.
    localDraft.current = { ...localDraft.current, ...edit };
    if (edit.answers) setAnswers(edit.answers);
    if (edit.injury) setInjury(edit.injury);
    void save(patch, next);
  };

  /* ---------------- completion: review PATCH → keyed complete → optional first plan ---------------- */

  const finish = () => run(async () => {
    let draft = current;
    if (!await readyForPlan(draft.answers)) return;
    if (draft.status !== 'completed' && (draft.step !== 'review' || !sameSchedule(draft.preferences, prefs))) {
      const patch: Patch = { step: 'review', preferences: pick(prefs, SCHEDULE) };
      const saved = await savePatch(draft, patch);
      if (!await handle(saved, (value) => { draft = value; setCurrent(value); })) return;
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
        if (!(error instanceof ApiError && provesNothingSaved(error)) &&
          (wasUnknown || error instanceof ApiError && (error.effectUnknown || error.originalEffectUnknown))) {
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
          if (isCurrent()) showStale(latest);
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

  const checkLatest = (fresh: Account | null) => {
    if (fresh?.accountId === account.accountId && fresh.onboarding.status === 'completed') {
      setLatest(fresh);
      setAnswers((a) => ({ ...a, name: fresh.profile.name || a.name }));
      setInjury(intakeInjury(fresh.profile.injuryHistory));
    }
    setStack(['plan']);
    setBanner({ kind: 'info', text: COPY.stale });
  };

  // Schedules sent from here after setup was finished. When a reply is lost, the account may hold any of them.
  const sentSchedules = useRef<Prefs[]>([]);
  const makePersistedFirstPlan = async (draft: Onboarding) => {
    if (!firstPlanCommand || planSettled.current || !isCurrent()) return;
    if (latest && !await readyForPlan(latest.profile)) return;
    let fresh: Account;
    let confirmation: ReturnType<typeof captureFirstPlanConfirmation>;
    let made: boolean;
    try {
      fresh = await resources.account();
      if (!isCurrent()) return;
      if (latest ? !sameDetails(fresh, latest) : ![draft.preferences, ...sentSchedules.current].some(schedule =>
        matchesConfirmedAccount(fresh, account.accountId, draft, schedule))) { checkLatest(fresh); return; }
      const schedule = pick(localDraft.current.prefs, SCHEDULE);
      // Answers changed since setup was finished go to the account, which the plan is built from.
      if (!latest && !sameSchedule(fresh.preferences, schedule)) {
        sentSchedules.current.push(schedule);
        fresh = { ...fresh, preferences: await resources.preferences(fresh.preferences, schedule) };
        if (!isCurrent()) return;
      }
      confirmation = captureFirstPlanConfirmation({ profileRevision: fresh.profile.revision,
        preferencesRevision: fresh.preferences.revision });
      // Another phone may have made a plan from other details. If those are older than these, the plan is in this list.
      // If they are newer, the server refuses this request.
      made = (await resources.plans()).items.length > 0;
    } catch (error) {
      if (!isCurrent()) return;
      if (error instanceof ApiError && error.status === 401) { onUnauthenticated(); return; }
      setBanner({ kind: 'error', text: errorCopy(error),
        retry: () => void run(() => makePersistedFirstPlan(draft)) });
      return;
    }
    // The same details have the same key, also on another phone or after a restart, so the server makes one plan from them.
    const key = `setup-first-plan-${confirmation.profileRevision}-${confirmation.preferencesRevision}`;
    const command = firstPlanCommand, attempt = {};
    const settle = (saved: StoredPlan | null | undefined, notice: Banner) => {
      if (!isCurrent() || planSettled.current) return;
      unresolved.current = null;
      settlePlan(saved);
      setBanner(notice);
      onAccount(fresh);
      if (isCurrent()) setStack(['ready']);
    };
    if (made) { settle(undefined, null); return; } // Today loads it.
    let unknown = false, refusals = 0;
    const send = async () => {
      if (!isCurrent() || planSettled.current) return;
      let receipt: FirstPlanReceipt;
      try {
        receipt = decodeFirstPlanReceipt(await command(confirmation, key, attempt), confirmation);
      } catch (error) {
        if (!isCurrent()) return;
        const gap = error instanceof ApiError && (!unknown || provesNothingSaved(error)) && firstPlanGap(error);
        if (gap) {
          settle(null, { kind: 'info', text: noPlanText(gap, error) });
          return;
        }
        unknown = !(error instanceof ApiError) ||
          !provesNothingSaved(error) && (unknown || error.effectUnknown || error.originalEffectUnknown);
        if (unknown) {
          refusals = error instanceof ApiError && refusedRequest(error) ? refusals + 1 : 0;
          if (refusals > 1 && !mayLeave.current) {
            mayLeave.current = true;
            onAccount(fresh);
            setStack(['ready']);
          }
          retainUnknown(mayLeave.current ? 'We couldn’t confirm your plan was saved. Check your plans before you make another.'
            : 'The result could not be confirmed. Retry this same action without changing it.', send);
          return;
        }
        unresolved.current = null;
        if (error instanceof ApiError && error.status === 401) { onUnauthenticated(); return; }
        if (error instanceof ApiError && error.code === 'first_plan_confirmation_stale') {
          const changed = await resources.account().catch(() => null);
          if (isCurrent()) checkLatest(changed);
          return;
        }
        setBanner({ kind: 'error', text: errorCopy(error) });
        return;
      }
      const starter = receipt.provenance.sources.some(source => source.id === 'form-generic-starter');
      const candidate = receipt.provenance.selectedCandidateId;
      const first = 'schema' in receipt.plan ? undefined : receipt.plan.items[0];
      const guide = () => startGuide(candidate.startsWith('starter-bodyweight-') ? 'body' : candidate.startsWith('starter-bands-') ? 'band' : 'weight',
        first?.repMin, first?.repMax);
      settle(receipt.plan, starter ? { kind: 'info', text: guide() } : null);
    };
    await send();
  };
  // The person already asked for this plan, so opening the app again asks without another tap.
  useEffect(() => { if (resumed) void run(() => makePersistedFirstPlan(current)); }, []);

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
  const backLabel = BACK_LABEL[screen];
  // Until a save has its answer only "Try again" works, so nothing else on the page looks as if it would.
  const waiting = !!unresolved.current;
  // Finished setup takes no more answers, so there is no going back to the earlier steps.
  const nav = (trailing?: ReactNode) => (backLabel && stack.length > 1 && (busy || current.status !== 'completed')
    ? <Nav back={waiting ? undefined : backLabel} onBack={back} trailing={waiting ? undefined : trailing} />
    : <Nav trailing={waiting ? undefined : trailing} />);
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

  /* ---------------- starting check (optional) ---------------- */

  const reopenCheck = () => setStack(path => {
    if (path.at(-1) !== 'plan') return path;
    return path.at(-2) === 'baseline' ? path.slice(0, -1) : [...path.slice(0, -1), 'baseline'];
  });

  // A plan screen can be tapped before its first device read finishes. Gate the command itself too,
  // including automatic retries after setup finished on this or another device.
  const readyForPlan = async (savedAnswers: Answers, opening = false) => {
    let check;
    try { check = await createBaselineStore().load(account.accountId); }
    catch {
      if (isCurrent()) {
        if (opening) setBanner({ kind: 'error', text: 'We couldn’t check your starting notes. Try building your plan again.' });
        else reopenCheck();
      }
      return false;
    }
    if (!isCurrent() || planSettled.current) return false;
    if (check?.pending || sessionHold.current?.pending) { reopenCheck(); return false; }
    const saved = check?.notes;
    const previous = intakeInjury(savedAnswers.injuryHistory);
    const input = saved && planInput(saved, savedAnswers.trainingBackground, previous);
    const pendingChoice = saved && input && !latest && isAdult(savedAnswers.age) && !needsPause(previous) &&
      trainingAnswer(saved, savedAnswers.trainingBackground, input);
    const unanswered = !latest && savedAnswers.injuryHistory === undefined;
    if (!input?.askInjury && (unanswered || (hasInjuryDetail(previous) && previous.worsening === null))) {
      // A later draft step proves neither an explicit skip nor an answer to the separate follow-up.
      setInjury(previous);
      setStack(latest ? ['injury', 'injury-check'] : resumeStack({ ...current, answers: savedAnswers, step: 'injuries' }));
      return false;
    }
    if (!input?.askInjury && !pendingChoice) return true;
    reopenCheck();
    return false;
  };
  useEffect(() => {
    if (!resumed && screen === 'plan') void readyForPlan(current.answers, true);
  }, []);
  const leaveCheck = ({ injury: reported, background }: BaselineChoice) => {
    if (blocked()) return;
    if (reported) {
      // Pain and warning signs go through the same question, pause and hold as any other injury. Nothing is saved until it is answered.
      setBanner(null);
      reviewingInjury.current = hasInjuryDetail(reported) ? 'followUp' : 'recheck';
      setConfirmedNone(false);
      setInjury(reported);
      setStack((path) => latest ? ['baseline', 'injury'] : path.slice(0, path.indexOf('injury') + 1));
    } else if (!latest && background && background !== current.answers.trainingBackground) {
      void save({ step: 'preferences', answers: { trainingBackground: background } }, 'plan');
    } else go('plan');
  };
  // A completed draft is immutable. Only the person's confirmed answer can update the current profile.
  const saveProfileInjury = (owner: Account) => run(async () => {
    const injuryHistory = serializeInjury(injury);
    const matches = (fresh: Account) => fresh.accountId === owner.accountId &&
      fresh.profile.revision === owner.profile.revision + 1 && fresh.profile.injuryHistory === injuryHistory;
    let attempts = 0;
    const result = await guardedSave(async () => {
      attempts++;
      return { ...owner, profile: await resources.profile(owner.profile, { injuryHistory }) };
    }, () => resources.account(), fresh => attempts > 1 && matches(fresh));
    await handle(result, async fresh => {
      if (!matches(fresh)) { checkLatest(fresh); return; }
      const warning = await acknowledgeInjury();
      if (!isCurrent()) return;
      if (warning) setBanner(warning);
      setLatest(fresh);
      setStack([needsPause(injury) ? 'injury-pause' : 'plan']);
    }, checkLatest);
  });
  if (screen === 'baseline') {
    return (
      <BaselineFlow accountId={account.accountId} isCurrent={isCurrent} age={latest ? latest.profile.age : answers.age} injury={injury}
        sessionHold={sessionHold.current} onPending={status => { sessionHold.current = status; }}
        background={latest ? null : current.answers.trainingBackground} place="setup"
        backLabel={latest ? 'Back' : BACK_LABEL.baseline!} onBack={latest ? () => setStack(['plan']) : back} onDone={leaveCheck} notice={notice} busy={busy || waiting} />
    );
  }

  /* ---------------- screens ---------------- */

  let body: ReactNode;
  let footer: ReactNode;

  switch (screen) {
    case 'name':
      body = (
        <>
          {nav()}
          <Gutter><StepMeta n={1} /><Title text={QUESTION.name} /><Subtitle text="First name or a nickname. You can change it later." /></Gutter>
          <Section>
            {notice}
            {nameAnswer(answers.name ?? '', (v) => setAnswers({ ...answers, name: v }),
              mic((text) => setAnswers((a) => ({ ...a, name: text })), TEXT_LIMITS.name))}
            <View style={s.helper}>
              <Txt role="meta" tone="secondary">Tap the mic to say it instead.</Txt>
            </View>
          </Section>
        </>
      );
      footer = <StepFooter label="Continue" disabled={waiting || !name || (answers.name?.length ?? 0) > TEXT_LIMITS.name} loading={busy} onPress={() => void save({ step: 'name', answers: { name } }, 'age')} />;
      break;

    case 'age': {
      const age = answers.age ?? null;
      body = (
        <>
          {nav()}
          <Gutter><StepMeta n={2} /><Title text={QUESTION.age} /><Subtitle text="Age helps set a sensible starting point. Only you and your coach see it." /></Gutter>
          <Section>
            {notice}
            {ageAnswer(age, (next) => setAnswers({ ...answers, age: next }))}
          </Section>
        </>
      );
      footer = (
        <StepFooter label="Continue" loading={busy} disabled={waiting || age === null} secondary={waiting ? undefined : 'I’d rather not say'}
          onPress={() => void save({ step: 'measurements', answers: { age } }, 'body')}
          onSecondary={() => saveEdited({ answers: { ...answers, age: null } }, { step: 'measurements', answers: { age: null } }, 'body')} />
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
          {nav(<PlainAction label="Skip" captureId="a-skip" chevron={null} placement="trailing"
            onPress={() => void save({ step: 'measurements', preferences: { heightUnit, loadUnit } }, 'outcome-pain')} />)}
          <Gutter><StepMeta n={3} /><Title text="Height and weight" /><Subtitle text="Optional. You can update these measurements anytime." /></Gutter>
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
        <StepFooter label="Continue" loading={busy} disabled={waiting} onPress={() => void save({
          step: 'measurements',
          answers: { ...(cm === null ? {} : { heightCm: round1(cm) }), ...(kg === null ? {} : { weightKg: round1(kg) }) },
          preferences: { heightUnit, loadUnit },
        }, 'outcome-pain')} />
      );
      break;
    }

    case 'outcome-pain':
      body = (
        <>
          {nav()}
          <Gutter>
            <Eyebrow text="Why this matters" />
            <OutcomeHeading />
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
          <Gutter><StepMeta n={4} /><Title text={QUESTION.goals} /><Subtitle text={QUESTION.goalsHint} /></Gutter>
          <Section>
            {notice}
            {goalsAnswer(goals, (next) => setAnswers({ ...answers, goals: next }))}
          </Section>
        </>
      );
      footer = <StepFooter label="Continue" disabled={waiting || goals.length === 0} loading={busy} onPress={() => void save({ step: 'goals', answers: { goals } }, 'outcome-plans')} />;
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
          <Gutter><StepMeta n={5} /><Title text={QUESTION.experience} /></Gutter>
          <Section>
            {notice}
            {experienceAnswer(answers.trainingBackground, (value) => setAnswers({ ...answers, trainingBackground: value }))}
            <View style={s.tight}>
              <Txt role="meta" tone="secondary">{QUESTION.experienceNote}</Txt>
              {experienceNoteAnswer(experienceNote, setExperienceNote, mic((text) => setExperienceNote(text), TEXT_LIMITS.trainingContext))}
            </View>
          </Section>
        </>
      );
      footer = (
        <StepFooter label="Continue" disabled={waiting || !answers.trainingBackground || experienceNote.length > TEXT_LIMITS.trainingContext} loading={busy}
          onPress={() => void save({ step: 'background', answers: {
            trainingBackground: answers.trainingBackground ?? null, trainingContext: experienceNote,
          } }, 'injury')} />
      );
      break;

    case 'injury': {
      const reconfirm = reviewingInjury.current === 'recheck' && !hasInjuryDetail(injury);
      const editInjury = (change: Partial<InjuryAnswer>) => {
        setConfirmedNone(false);
        setInjury(previous => ({ ...previous, skipped: false, ...change }));
      };
      body = (
        <>
          {nav(<PlainAction label="Skip" captureId="a-skip" chevron={null} placement="trailing"
            onPress={() => latest ? leave(() => onDone(null)) : saveEdited({ injury: { ...injury, skipped: true } }, { step: 'injuries', answers: { injuryHistory: '' } }, 'coach')} />)}
          <Gutter><StepMeta n={6} /><Title text="Anything we should work around?" /><Subtitle text="Old injuries, sore spots or surgeries. This isn’t a diagnosis." /></Gutter>
          <Section>
            {notice}
            {reconfirm ? <Txt role="body">Your starting check was interrupted. Choose what to work around or confirm there’s nothing to add.</Txt> : null}
            <ChipSet>
              {reconfirm ? <ChipChoice label="Nothing to work around" testID="a-injury-none" selected={confirmedNone}
                onPress={() => setConfirmedNone(!confirmedNone)} /> : null}
              {AREAS.map((a) => {
                const on = injury.areas.includes(a.key);
                return (
                  <ChipChoice key={a.key} label={a.label} selected={on} testID={`a-area-${a.key}`}
                    onPress={() => editInjury({ worsening: null, areas: on ? injury.areas.filter((k) => k !== a.key) : [...injury.areas, a.key as InjuryArea] })} />
                );
              })}
            </ChipSet>
            <View style={s.tight}>
              <Txt role="meta" tone="secondary">Anything to add? What happened, what still bothers you.</Txt>
              <TextAnswer value={injury.note} onChangeText={(note) => editInjury({ note })} placeholder="Say or type it"
                testID="a-injury-note" micTestID="a-injury-mic" onMic={mic((note) => editInjury({ note }), TEXT_LIMITS.injuryNote)}
                multiline maxLength={TEXT_LIMITS.injuryNote} />
            </View>
          </Section>
        </>
      );
      footer = (
        <StepFooter label="Continue" disabled={waiting || injuryTooLong || (!!reviewingInjury.current && !hasInjuryDetail(injury) && !confirmedNone)} loading={busy} onPress={() => {
          if (latest) {
            if (reconfirm) void saveProfileInjury(latest);
            else go('injury-check');
            return;
          }
          const answer = { ...injury, skipped: false, worsening: reviewingInjury.current ? null : injury.worsening };
          saveEdited({ injury: answer }, { step: 'injuries', answers: { injuryHistory: serializeInjury(answer) } },
            hasInjuryDetail(answer) ? 'injury-check' : 'coach');
        }} />
      );
      break;
    }

    case 'injury-check': {
      const phrase = areasPhrase(injury.areas);
      body = (
        <>
          {nav()}
          <Gutter>
            <StepMeta n={6} /><Title text={QUESTION.worsening} />
            <Subtitle text={`${phrase ? `About your ${phrase}.` : 'About what you told us.'} If it is, we’ll suggest getting it checked first.`} />
          </Gutter>
          <Section>
            {notice}
            {worseningAnswer(injury.worsening, (worsening) => setInjury({ ...injury, worsening }))}
          </Section>
        </>
      );
      footer = (
        <StepFooter label="Continue" disabled={waiting || injury.worsening === null || injuryTooLong} loading={busy}
          onPress={() => latest ? void saveProfileInjury(latest) :
            void save({ step: 'injuries', answers: { injuryHistory: serializeInjury(injury) } }, needsPause(injury) ? 'injury-pause' : 'coach')} />
      );
      break;
    }

    case 'injury-pause':
      body = (
        <>
          {nav()}
          <Gutter><StepMeta n={6} /><Title text="Let’s get that checked first." /></Gutter>
          <Section>
            <Notice kind="warning" captureId="a-pause-notice" text={pauseText(injury.areas)} />
            <Txt role="body">We’ve saved this to your account. Update it in Settings once you’ve been seen.</Txt>
            <PlainAction label="When to get urgent care" captureId="a-urgent-care" onPress={() => setUrgent(true)} />
          </Section>
        </>
      );
      footer = <StepFooter label="Continue" onPress={() => go(latest ? 'plan' : 'coach')} />;
      break;

    case 'coach': {
      const style = coachStyleOf(prefs);
      const toggleReminders = (on: boolean) => {
        if (!notifications || blocked()) return;
        setReminderIssue(null);
        if (!on) { setPrefs(p => ({ ...p, remindersEnabled: false })); return; }
        // Share the save lock so Continue cannot commit an old preference during the system prompt.
        void run(async () => {
          let result: ReminderPermission;
          try { result = await notifications.request(); } catch { result = 'unsupported'; }
          if (!isCurrent()) return;
          const enabled = canDeliver(result);
          setPrefs(p => ({ ...p, remindersEnabled: enabled }));
          if (!enabled) setReminderIssue(result === 'denied' ? 'denied' : 'unavailable');
        });
      };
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
                  value={!!prefs.remindersEnabled} waiting={busy || waiting} onValueChange={toggleReminders} />
                {reminderIssue === 'denied' ? <Notice kind="info" announce text="Notifications are off for Form. You can continue without reminders."
                  action={onOpenSystemSettings ? { label: 'Open Settings', onPress: onOpenSystemSettings } : null} />
                  : reminderIssue ? <Notice kind="info" announce text="Reminders are unavailable. You can continue and try again later." /> : null}
              </View>
            ) : null}
          </Section>
        </>
      );
      footer = (
        <StepFooter label="Continue" disabled={waiting || !style} loading={busy} onPress={() => void save({
          step: 'preferences',
          preferences: { ...pick(prefs, ['coachVoice', 'communication']), ...(notifications ? { remindersEnabled: !!prefs.remindersEnabled } : {}) },
          // Someone told to get checked first is not asked to exercise here.
        }, needsPause(injury) ? 'plan' : 'baseline')} />
      );
      break;
    }

    case 'plan': {
      if (latest) {
        const rows = contextReviewRows(latest);
        body = (
          <>
            {nav()}
            <Gutter><Title text="Check your training details" /><Subtitle text="Form builds your plan from these." /></Gutter>
            {notice ? <Section tight>{notice}</Section> : null}
            <Section tight>
              {rows.map((row, i) => <AccountRow key={row.id} label={row.label} detail={row.text} testID={`a-latest-${row.id}`} last={i === rows.length - 1} />)}
            </Section>
          </>
        );
        footer = <StepFooter label="Build my plan" testID="a-build" loading={busy} disabled={waiting}
          onPress={() => void run(() => makePersistedFirstPlan(current))}
          secondary={resumed && !busy ? 'Go to Today' : undefined} onSecondary={() => leave(() => onDone(null))} />;
        break;
      }
      const days = prefs.trainingDaysPerWeek;
      const minutes = prefs.sessionMinutes;
      const equipment = prefs.equipment ?? [];
      body = (
        <>
          {nav()}
          <Gutter><StepMeta n={8} /><Title text={QUESTION.schedule} /></Gutter>
          <Section style={s.gap24Inner}>
            {notice}
            <View style={s.group}>
              <Txt role="bodyStrong">{QUESTION.days}</Txt>
              {daysAnswer(days, (d) => setPrefs({ ...prefs, trainingDaysPerWeek: d }))}
            </View>
            <View style={s.group}>
              <Txt role="bodyStrong">{QUESTION.minutes}</Txt>
              {minutesAnswer(minutes, (m) => setPrefs({ ...prefs, sessionMinutes: m }))}
            </View>
            <View style={s.group}>
              <Txt role="bodyStrong">{QUESTION.equipment}</Txt>
              {equipmentAnswer(equipment, (next) => setPrefs({ ...prefs, equipment: next }))}
            </View>
          </Section>
          <Gutter><Txt role="meta" tone="secondary" style={s.gap16}>You can edit every plan later, down to reps and weight.</Txt></Gutter>
        </>
      );
      footer = (
        <StepFooter label="Build my plan" testID="a-build" loading={busy}
          disabled={waiting || !DAYS.includes(days as never) || !MINUTES.includes(minutes as never)} onPress={() => void finish()} />
      );
      break;
    }

    default: {
      const manual = plan === null ? onCreatePlan : undefined;
      body = <Ready name={name} plan={plan} areas={injury.areas} notice={notice} showPlanPath={plan === null && !manual} minutesAsked={prefs.sessionMinutes} />;
      footer = <StepFooter label="Go to Today" testID="a-go-today" onPress={() => leave(() => onDone(plan ?? null))}
        disabled={busy || !!unresolved.current && !mayLeave.current}
        secondary={manual ? 'Create my own plan' : undefined}
        onSecondary={manual ? () => leave(manual) : undefined} />;
    }
  }

  return (
    <SheetHost>
      {/* Buttons sit in the same place on every page, so a double-tap could answer or skip the next one unseen. */}
      <Settled page={stack} style={s.flex}>
        <Screen testID={`screen-onboarding-${screen}`} nav={null} footer={footer}>{body}</Screen>
      </Settled>
      {overlays}
    </SheetHost>
  );
}

function OutcomeHeading() {
  return <View ref={useScreenTitle()} style={s.statBlock} accessible accessibilityRole="header" accessibilityLabel="One in four U.S. adults have pain on most days.">
    <Txt role="stat" testID="a-stat">1 in 4</Txt>
    <Txt role="sectionTitle" testID="a-question">U.S. adults have pain on most days.</Txt>
  </View>;
}

/* ---------------- ready (signature moment) ---------------- */

const AnimatedCircle = Reanimated.createAnimatedComponent(Circle);
const AnimatedPath = Reanimated.createAnimatedComponent(Path);
const RING = 64; // design dash length for the circle-check ring (onboarding.css confirm-check)
const TICK = 9;

const planMinutes = (plan: StoredPlan) => 'minutes' in plan ? plan.minutes
  : [...new Set([plan.duration.minMinutes, plan.duration.maxMinutes])].join('–');

function Ready({ name, plan, areas, notice, showPlanPath, minutesAsked }: {
  name: string; plan: StoredPlan | null | undefined; areas: readonly InjuryArea[]; notice: ReactNode; showPlanPath: boolean; minutesAsked?: number;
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
        {showPlanPath ? <Txt role="body" style={s.gap16}>To create your own plan, open Plans in Settings.</Txt> : null}
        {plan ? (
          <Reanimated.View testID="a-ready-plan" style={[s.gap32, s.session, summary]}>
            <Txt role="sectionTitle">{plan.name}</Txt>
            <MetaLine items={[`${planMinutes(plan)} minutes`, movementWord(plan.items.length)]} />
            {minutesAsked && ('minutes' in plan ? plan.minutes : plan.duration.maxMinutes) < minutesAsked ? (
              <Txt role="body">{`You asked for ${minutesAsked} minutes. This plan is shorter${'minutes' in plan ? ', and you can add sets or movements in Plans' : ''}.`}</Txt>
            ) : null}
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
  const [failed, setFailed] = useState<string | null>(null);
  const open = async (url: string) => {
    setFailed(null);
    try { await Linking.openURL(url); } catch { setFailed(url); }
  };
  return (
    <Sheet visible={!!which} title="Sources" onClose={() => { setFailed(null); onClose(); }} closeTestID="a-sources-close" testID="a-sources-sheet">
      {(which ? SOURCES[which] : []).map((source) => (
        <View key={source.url} style={s.tight}>
          <Txt role="body">{source.text}</Txt>
          {failed === source.url ? <Notice kind="error" text="Couldn’t open this link. Please try again." announce /> : null}
          <PlainAction label="Open source" onPress={() => void open(source.url)} accessibilityLabel={`Open source: ${source.text}`} />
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

function matchesConfirmedAccount(fresh: Account, accountId: string, draft: Onboarding, schedule: Prefs): boolean {
  return fresh.accountId === accountId && fresh.onboarding.status === 'completed' &&
    fresh.onboarding.revision === draft.revision && equal(fresh.onboarding.answers, draft.answers) &&
    equal(fresh.onboarding.preferences, draft.preferences) && suppliedMatches(draft.answers, fresh.profile) &&
    suppliedMatches({ ...draft.preferences, ...schedule }, fresh.preferences);
}

const sameDetails = (a: Account, b: Account) => a.accountId === b.accountId &&
  a.profile.revision === b.profile.revision && a.preferences.revision === b.preferences.revision;

function isOnboarding(value: unknown): value is Onboarding {
  return !!value && typeof value === 'object' && 'step' in value && 'status' in value;
}

function pick<T extends object, K extends keyof T>(source: T, keys: readonly K[]): Partial<Pick<T, K>> {
  const out: Partial<Pick<T, K>> = {};
  for (const key of keys) if (source[key] !== undefined) out[key] = source[key];
  return out;
}

function sameSchedule(a: Prefs, b: Prefs): boolean {
  return a.trainingDaysPerWeek === b.trainingDaysPerWeek && a.sessionMinutes === b.sessionMinutes
    && JSON.stringify(a.equipment ?? []) === JSON.stringify(b.equipment ?? []);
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

