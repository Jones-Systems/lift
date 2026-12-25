// The one onboarding commit after sign-in (iface.onboarding-draft.001). No server contract changes.
// Order: one onboarding patch at step 'review' with every answer and preference; the keyed completion; the first
// plan (the keyed server command, or the injected local generator and the keyed plan create); then the weekly
// schedule template when a schedule port and weekdays exist. Saving on every step is not used here.
import { ApiError } from '../../api/transport';
import { captureFirstPlanConfirmation, decodeFirstPlanReceipt, type FirstPlanConfirmation } from '../../api/firstPlan';
import type { Account, Exercise, Onboarding, StoredPlan } from '../../api/domain';
import type { FormResources } from '../../api/resources';
import type { FirstPlanCommand, PlanDraft } from '../contract';
import { serializeInjury } from './model';
import { firstPlanGap } from './firstPlanRecovery';
import type { DraftNotes, DraftStore, OnboardingDraft } from './draft';
import type { Weekday } from './flow';

export type CommitStage = 'answers' | 'complete' | 'plan' | 'schedule';
export type CommitStatus = 'running' | 'done' | 'skipped' | 'failed' | 'unknown';
/**
 * `retry` is present on `failed` and `unknown`. After `unknown` it resends the same key and payload; after
 * `failed` it starts that stage again with fresh reads and a new key. `error` is the server's answer, if any.
 */
export type CommitEvent = { stage: CommitStage; status: CommitStatus; retry?: () => void; error?: ApiError };

/** The bound resources the commit uses (pass `FormResources.boundTo(...)` for the signed-in session). */
export type CommitResources = Pick<FormResources, 'account' | 'plans' | 'onboarding' | 'completeOnboarding' | 'exercises' | 'createPlan'>;

export type ScheduleTemplateEntry = { weekday: Weekday; planId: string };
export type ScheduleRevision = { revision: number; zone: string };
/**
 * Optional weekly-schedule port (the schedule API's `GET /v1/schedule` revision and `PUT /v1/schedule/template`).
 * Absent, the schedule stage is skipped.
 */
export type ScheduleTemplatePort = {
  current(): Promise<ScheduleRevision>;
  saveTemplate(current: ScheduleRevision, template: ScheduleTemplateEntry[]): Promise<unknown>;
};

export type CommitInput = {
  resources: CommitResources;
  draft: OnboardingDraft;
  /** Memory-only notes; sent once in the patch and never stored. */
  notes?: DraftNotes;
  /** False once the session, account or screen that started the commit has changed. Checked before every write and event. */
  isCurrent: () => boolean;
  /** Command key source (the app passes `commandKey`). */
  newKey: () => string;
  /** The server first-plan command. Preferred over `firstPlan` when both are given. */
  firstPlanCommand?: FirstPlanCommand;
  /** Legacy local generator; its result is saved with the keyed plan create. */
  firstPlan?: (account: Account, exercises: Exercise[]) => PlanDraft | null;
  schedule?: ScheduleTemplatePort;
  /** Cleared after a successful commit. */
  drafts?: DraftStore;
};
export type CommitResult = { account: Account; plan: StoredPlan | null };

export type CommitStopReason = 'unauthenticated' | 'session_changed' | 'already_set_up';
/**
 * The commit ended without finishing and sends nothing more. `unauthenticated`: return to sign-in with the draft
 * intact. `session_changed`: a different session or screen owns the device now. `already_set_up`: the account
 * finished onboarding earlier and has a plan, so nothing was written.
 */
export class CommitStopped extends Error {
  constructor(public readonly reason: CommitStopReason, public readonly account?: Account) {
    super(`onboarding_commit_${reason}`);
    this.name = 'CommitStopped';
  }
}

type OnboardingPatch = Pick<Onboarding, 'step'> & Partial<Pick<Onboarding, 'answers' | 'preferences'>>;

/** The single patch: every answered field from the draft, the notes, and only the preferences the flow asks. */
export function commitPatch(draft: OnboardingDraft, notes: DraftNotes = {}): OnboardingPatch {
  const answers: Partial<Omit<Account['profile'], 'revision'>> = {};
  const preferences: Partial<Omit<Account['preferences'], 'revision'>> = {};
  const a = draft.answers, p = draft.preferences;
  const name = a.name?.trim();
  if (name) answers.name = name;
  if (a.goals?.length) answers.goals = [...a.goals];
  if (a.trainingBackground !== undefined) answers.trainingBackground = a.trainingBackground;
  const context = notes.trainingContext?.trim();
  if (context) answers.trainingContext = context;
  for (const key of ['age', 'heightCm', 'weightKg'] as const) if (a[key] !== undefined) answers[key] = a[key];
  if (a.injury) answers.injuryHistory = serializeInjury({ ...a.injury, areas: [...a.injury.areas], note: notes.injury ?? '' });
  if (p.equipment?.length) preferences.equipment = [...p.equipment];
  if (p.trainingDaysPerWeek !== undefined) preferences.trainingDaysPerWeek = p.trainingDaysPerWeek;
  if (p.sessionMinutes !== undefined) preferences.sessionMinutes = p.sessionMinutes;
  if (p.heightUnit !== undefined) preferences.heightUnit = p.heightUnit;
  if (p.loadUnit !== undefined) preferences.loadUnit = p.loadUnit;
  return { step: 'review', answers, preferences };
}

/** A stage definition: `prepare` reads and captures the request; `send` performs exactly the captured request. */
type Stage<T> = {
  stage: CommitStage;
  /** Run before the first send, after a stale result and before a retry of a failed stage. */
  prepare?: () => Promise<void>;
  send: () => Promise<T>;
  /** Treated like a stale revision: reload once and repeat. */
  staleCodes?: readonly string[];
  /** A definite server answer that still finishes the stage. */
  accept?: (error: ApiError) => { value: T } | null;
  status?: (value: T) => 'done' | 'skipped';
};

export function commitOnboarding(input: CommitInput, onEvent: (event: CommitEvent) => void): Promise<CommitResult> {
  const { resources, draft, isCurrent, newKey } = input;
  const patch = commitPatch(draft, input.notes);

  const guard = () => { if (!isCurrent()) throw new CommitStopped('session_changed'); };
  /** Every event, and so every request after one, first rechecks the session. */
  const emit = (event: CommitEvent) => { guard(); onEvent(event); };

  async function runStage<T>(def: Stage<T>): Promise<T> {
    emit({ stage: def.stage, status: 'running' });
    let needPrepare = !!def.prepare;
    let staleLeft = 1;
    let awaitingPlanReceipt = false;
    for (;;) {
      guard();
      let phase: 'prepare' | 'send' = 'prepare';
      let failure: { status: 'failed' | 'unknown'; error?: ApiError };
      try {
        if (needPrepare && def.prepare) { await def.prepare(); guard(); needPrepare = false; }
        phase = 'send';
        const value = await def.send();
        emit({ stage: def.stage, status: def.status?.(value) ?? 'done' });
        return value;
      } catch (error) {
        if (error instanceof CommitStopped) throw error;
        guard();
        if (error instanceof ApiError && error.code === 'session_changed') throw new CommitStopped('session_changed');
        if (error instanceof ApiError && error.status === 401) throw new CommitStopped('unauthenticated');
        const accepted = phase === 'send' && !awaitingPlanReceipt && error instanceof ApiError ? def.accept?.(error) : null;
        if (accepted) { emit({ stage: def.stage, status: 'done' }); return accepted.value; }
        const stale: boolean = !awaitingPlanReceipt && error instanceof ApiError && phase === 'send' &&
          (error.code === 'stale_revision' || (def.staleCodes ?? []).includes(error.code));
        if (stale && staleLeft > 0 && def.prepare) { staleLeft -= 1; needPrepare = true; continue; }
        const unknown: boolean = phase === 'send' && !stale &&
          (awaitingPlanReceipt || !(error instanceof ApiError) || error.effectUnknown || error.originalEffectUnknown);
        awaitingPlanReceipt = def.stage === 'plan' && unknown;
        failure = { status: unknown ? 'unknown' : 'failed', ...(error instanceof ApiError ? { error } : {}) };
      }
      await waitForRetry(def.stage, failure);
      if (failure.status === 'failed') { needPrepare = !!def.prepare; staleLeft = 1; }
      emit({ stage: def.stage, status: 'running' });
    }
  }

  /** Resolves on the first `retry()`; later calls do nothing. The next `emit` stops the commit if the session changed. */
  function waitForRetry(stage: CommitStage, failure: { status: 'failed' | 'unknown'; error?: ApiError }): Promise<void> {
    return new Promise<void>(resolve => {
      emit({ stage, status: failure.status, retry: () => resolve(), ...(failure.error ? { error: failure.error } : {}) });
    });
  }

  async function run(): Promise<CommitResult> {
    let account!: Account;
    let base!: Onboarding;
    let finishedBefore = false;

    // 1. Read the account, then the one patch with every answer and preference.
    await runStage<'sent' | 'finished-before'>({
      stage: 'answers',
      prepare: async () => {
        account = await resources.account();
        guard();
        base = account.onboarding;
        finishedBefore = base.status === 'completed';
        if (finishedBefore) {
          const plans = await resources.plans();
          guard();
          if (plans.items.some(plan => !plan.archived)) throw new CommitStopped('already_set_up', account);
        }
      },
      send: async () => {
        if (finishedBefore) return 'finished-before';
        base = await resources.onboarding(base, patch);
        return 'sent';
      },
      status: value => value === 'sent' ? 'done' : 'skipped',
    });

    // 2. The keyed completion. A stale revision reloads and repeats once; an unknown result resends this key.
    let completeKey = newKey();
    let first = true;
    await runStage<Onboarding>({
      stage: 'complete',
      prepare: async () => {
        if (first) { first = false; return; }
        account = await resources.account();
        guard();
        base = account.onboarding;
        completeKey = newKey();
      },
      send: async () => base.status === 'completed' ? base : (base = await resources.completeOnboarding(base, completeKey)),
      staleCodes: ['onboarding_completed'],
      status: () => finishedBefore ? 'skipped' : 'done',
    });

    // 3. The first plan.
    let plan: StoredPlan | null = null;
    const command = input.firstPlanCommand, generator = input.firstPlan;
    if (command) {
      let confirmation!: FirstPlanConfirmation;
      let key = '';
      plan = await runStage<StoredPlan | null>({
        stage: 'plan',
        prepare: async () => {
          account = await resources.account();
          guard();
          confirmation = captureFirstPlanConfirmation({ profileRevision: account.profile.revision, preferencesRevision: account.preferences.revision });
          key = newKey();
        },
        send: async () => decodeFirstPlanReceipt(await command(confirmation, key), confirmation).plan,
        accept: error => firstPlanGap(error) ? { value: null } : null,
      });
    } else if (generator) {
      let fields: Readonly<PlanDraft> | null = null;
      let key = '';
      plan = await runStage<StoredPlan | null>({
        stage: 'plan',
        prepare: async () => {
          account = await resources.account();
          guard();
          const catalog = (await resources.exercises()).items.filter(exercise => !exercise.retired);
          guard();
          const generated = generator(account, catalog);
          // An unknown write resends these exact fields and key; the generator does not run again.
          fields = generated ? Object.freeze({ ...generated, items: Object.freeze(generated.items.map(item => Object.freeze({ ...item }))) as PlanDraft['items'] }) : null;
          key = newKey();
        },
        send: async () => fields ? resources.createPlan(fields, key) : null,
      });
    } else {
      emit({ stage: 'plan', status: 'skipped' });
      try { account = await resources.account(); } catch { account = { ...account, onboarding: base }; }
      guard();
    }

    // 4. The weekly template, only with a schedule port, chosen weekdays and a plan to put on them.
    const weekdays = draft.weekdays ?? [];
    const schedule = input.schedule;
    if (schedule && weekdays.length && plan) {
      const planId = plan.id;
      const template: ScheduleTemplateEntry[] = weekdays.map(weekday => ({ weekday, planId }));
      let current!: ScheduleRevision;
      await runStage<unknown>({
        stage: 'schedule',
        prepare: async () => { current = await schedule.current(); },
        send: () => schedule.saveTemplate(current, template),
      });
    } else {
      emit({ stage: 'schedule', status: 'skipped' });
    }

    guard();
    await input.drafts?.clear().catch(() => undefined);
    return { account, plan };
  }

  return run();
}
