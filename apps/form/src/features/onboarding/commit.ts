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
import { firstPlanGap, isGenericStarter } from './firstPlanRecovery';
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

/** The keyed server first-plan command that decodes both plan shapes (legacy and source). */
export type StoredFirstPlanCommand = FormResources['createStoredFirstPlan'];
export type PlanRequest = { key: string; confirmation: FirstPlanConfirmation };

/**
 * Device-side marker hooks (v3 handoff). Each is awaited at one exact moment and may fail: the commit swallows a
 * rejection (the marker is a recovery aid and never blocks the person) and carries on.
 */
export type CommitHandoff = {
  /** Awaited before the complete send, only while the account is not yet completed. */
  beforeComplete(): Promise<void>;
  /** Awaited after the plan request is captured and before it is sent; carries the exact key and confirmation. */
  beforePlan(command: PlanRequest): Promise<void>;
  /** Preserve an unresolved receipt across a relaunch, including the original key and confirmation. */
  planUnconfirmed?(command: PlanRequest): Promise<void>;
  /** Awaited once the plan is known (decoded receipt, adopted plan or created plan). */
  planVerified(plan: StoredPlan, starter?: boolean): Promise<void>;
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
  /** The stored first-plan command (source or legacy receipt). Preferred over `firstPlanCommand` and `firstPlan`. */
  storedFirstPlanCommand?: StoredFirstPlanCommand;
  /** The legacy first-plan command. Preferred over `firstPlan` when both are given. */
  firstPlanCommand?: FirstPlanCommand;
  /** Legacy local generator; its result is saved with the keyed plan create. */
  firstPlan?: (account: Account, exercises: Exercise[]) => PlanDraft | null;
  schedule?: ScheduleTemplatePort;
  /** Cleared after a successful commit. */
  drafts?: DraftStore;
  /**
   * `new` (default) runs every stage and refuses an account that finished with a plan. `resume` skips that refusal
   * because launch resolution has already decided recovery is right.
   */
  mode?: 'new' | 'resume';
  /** resume only: the marker's in-flight plan command, resent first with the same key and confirmation. */
  resumePlan?: PlanRequest & { unconfirmed?: boolean };
  handoff?: CommitHandoff;
};
export type PlanOutcome = 'created' | 'unavailable' | 'none';
export type CommitResult = { account: Account; plan: StoredPlan | null; planOutcome: PlanOutcome; schedule: 'done' | 'skipped' };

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
  /** True when the request was captured earlier (a marker replay): the first send skips `prepare`. */
  prepared?: boolean;
  onUnknown?: () => Promise<void> | undefined;
  send: () => Promise<T>;
  /** Treated like a stale revision: reload once and repeat. */
  staleCodes?: readonly string[];
  /** A definite server answer that still finishes the stage. */
  accept?: (error: ApiError) => { value: T } | null;
  status?: (value: T) => 'done' | 'skipped';
};

/** The part of a commit input the stage machine needs. */
type StageInput = Pick<CommitInput, 'resources' | 'isCurrent' | 'newKey' | 'storedFirstPlanCommand' | 'firstPlanCommand' | 'firstPlan' |
  'schedule' | 'resumePlan' | 'handoff'>;

/** Runs a device-side marker hook. A failing hook never stops the commit; only a stop signal passes through. */
async function hook(work: (() => Promise<void> | undefined) | undefined): Promise<void> {
  if (!work) return;
  try { await work(); } catch (error) { if (error instanceof CommitStopped) throw error; }
}

/** The stage machine shared by the full commit and the plan-only retry. */
function stageMachine(input: StageInput, onEvent: (event: CommitEvent) => void) {
  const { resources, isCurrent, newKey } = input;

  const guard = () => { if (!isCurrent()) throw new CommitStopped('session_changed'); };
  /** Every event, and so every request after one, first rechecks the session. */
  const emit = (event: CommitEvent) => { guard(); onEvent(event); };

  async function runStage<T>(def: Stage<T>): Promise<T> {
    emit({ stage: def.stage, status: 'running' });
    let needPrepare = !!def.prepare && !def.prepared;
    let staleLeft = 1;
    let awaitingPlanReceipt = def.stage === 'plan' && !!def.prepared && !!input.resumePlan?.unconfirmed;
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
        const stale: boolean = phase === 'send' && !awaitingPlanReceipt && error instanceof ApiError &&
          !error.effectUnknown && !error.originalEffectUnknown &&
          (error.code === 'stale_revision' || (def.staleCodes ?? []).includes(error.code));
        if (stale && staleLeft > 0 && def.prepare) { staleLeft -= 1; needPrepare = true; continue; }
        const unknown: boolean = phase === 'send' && !stale &&
          (awaitingPlanReceipt || !(error instanceof ApiError) || error.effectUnknown || error.originalEffectUnknown);
        if (unknown && !awaitingPlanReceipt && def.onUnknown) await hook(def.onUnknown);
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

  /**
   * The first plan uses the stored command (preferred), legacy command or local generator. With none and no pending
   * replay the stage is skipped. Resume checks for an existing plan before capturing a new request so a lost
   * response does not lead to a duplicate.
   */
  async function planStage(state: { account: Account | null; base?: Onboarding }, mode: 'new' | 'resume'): Promise<{ plan: StoredPlan | null; outcome: PlanOutcome }> {
    const stored = input.storedFirstPlanCommand, legacy = input.firstPlanCommand, generator = input.firstPlan;
    const handoff = input.handoff;
    const replay = mode === 'resume' ? input.resumePlan : undefined;
    if (stored || legacy || replay) {
      let confirmation!: FirstPlanConfirmation;
      let key = '';
      let adopted: StoredPlan | null = null;
      if (replay) { confirmation = replay.confirmation; key = replay.key; }
      const plan = await runStage<StoredPlan | null>({
        stage: 'plan',
        prepared: !!replay,
        prepare: async () => {
          adopted = null;
          state.account = await resources.account();
          guard();
          if (mode === 'resume') {
            const open = (await resources.plans()).items.filter(item => !item.archived);
            guard();
            if (open.length > 1) throw new CommitStopped('already_set_up', state.account);
            if (open.length === 1) { adopted = open[0]; return; }
          }
          confirmation = captureFirstPlanConfirmation({ profileRevision: state.account.profile.revision, preferencesRevision: state.account.preferences.revision });
          key = newKey();
          await hook(() => handoff?.beforePlan({ key, confirmation }));
          guard();
        },
        send: async () => {
          let verified: StoredPlan;
          let starter = false;
          if (adopted) verified = adopted;
          else {
            // A missing command cannot settle an earlier in-flight write or authorize a substitute.
            const receipt = stored ? await stored(confirmation, key)
              : legacy ? decodeFirstPlanReceipt(await legacy(confirmation, key), confirmation) : null;
            if (!receipt?.plan) throw new ApiError(0, 'first_plan_response_invalid', 'The saved plan could not be confirmed.', true);
            verified = receipt.plan;
            starter = !!receipt.provenance && isGenericStarter(receipt.provenance);
          }
          guard();
          await hook(() => handoff?.planVerified(verified, starter));
          guard();
          return verified;
        },
        onUnknown: () => handoff?.planUnconfirmed?.({ key, confirmation }),
        staleCodes: ['idempotency_mismatch', 'first_plan_confirmation_stale'],
        accept: error => firstPlanGap(error) ? { value: null } : null,
      });
      return { plan, outcome: plan ? 'created' : 'unavailable' };
    }
    if (generator) {
      let fields: Readonly<PlanDraft> | null = null;
      let key = '';
      const plan = await runStage<StoredPlan | null>({
        stage: 'plan',
        prepare: async () => {
          state.account = await resources.account();
          guard();
          const catalog = (await resources.exercises()).items.filter(exercise => !exercise.retired);
          guard();
          const generated = generator(state.account, catalog);
          // An unknown write resends these exact fields and key; the generator does not run again.
          fields = generated ? Object.freeze({ ...generated, items: Object.freeze(generated.items.map(item => Object.freeze({ ...item }))) as PlanDraft['items'] }) : null;
          key = newKey();
        },
        send: async () => {
          const created = fields ? await resources.createPlan(fields, key) : null;
          guard();
          if (created) { await hook(() => handoff?.planVerified(created)); guard(); }
          return created;
        },
      });
      return { plan, outcome: plan ? 'created' : 'unavailable' };
    }
    emit({ stage: 'plan', status: 'skipped' });
    try { state.account = await resources.account(); }
    catch (error) {
      guard();
      if (error instanceof ApiError && error.code === 'session_changed') throw new CommitStopped('session_changed');
      if (error instanceof ApiError && error.status === 401) throw new CommitStopped('unauthenticated');
      if (!state.account || !state.base) throw error;
      state.account = { ...state.account, onboarding: state.base };
    }
    guard();
    return { plan: null, outcome: 'none' };
  }

  /** The weekly template, only with a schedule port, chosen weekdays and a plan to put on them. */
  async function scheduleStage(plan: StoredPlan | null, weekdays: readonly Weekday[]): Promise<'done' | 'skipped'> {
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
      return 'done';
    }
    emit({ stage: 'schedule', status: 'skipped' });
    return 'skipped';
  }

  return { guard, emit, runStage, planStage, scheduleStage };
}

export function commitOnboarding(input: CommitInput, onEvent: (event: CommitEvent) => void): Promise<CommitResult> {
  const { resources, draft, newKey } = input;
  const patch = commitPatch(draft, input.notes);
  const mode = input.mode ?? 'new';
  const { guard, emit, runStage, planStage, scheduleStage } = stageMachine(input, onEvent);

  async function run(): Promise<CommitResult> {
    const state: { account: Account | null; base?: Onboarding } = { account: null };
    let base!: Onboarding;
    let finishedBefore = false;

    // 1. Read the account, then the one patch with every answer and preference.
    await runStage<'sent' | 'finished-before'>({
      stage: 'answers',
      prepare: async () => {
        state.account = await resources.account();
        guard();
        base = state.account.onboarding;
        finishedBefore = base.status === 'completed';
        if (finishedBefore && mode !== 'resume') {
          const plans = await resources.plans();
          guard();
          if (plans.items.some(plan => !plan.archived)) throw new CommitStopped('already_set_up', state.account);
        }
      },
      send: async () => {
        if (finishedBefore) return 'finished-before';
        base = await resources.onboarding(base, patch);
        return 'sent';
      },
      status: value => value === 'sent' ? 'done' : 'skipped',
    });
    state.base = base;

    // 2. The keyed completion. A stale revision reloads and repeats once; an unknown result resends this key.
    let completeKey = newKey();
    let first = true;
    await runStage<Onboarding>({
      stage: 'complete',
      prepare: async () => {
        if (first) { first = false; return; }
        state.account = await resources.account();
        guard();
        base = state.account.onboarding;
        completeKey = newKey();
      },
      send: async () => {
        if (base.status === 'completed') return base;
        await hook(() => input.handoff?.beforeComplete());
        guard();
        return (base = await resources.completeOnboarding(base, completeKey));
      },
      staleCodes: ['onboarding_completed'],
      status: () => finishedBefore ? 'skipped' : 'done',
    });
    state.base = base;

    // 3. The first plan, then 4. the weekly template.
    const { plan, outcome } = await planStage(state, mode);
    const schedule = await scheduleStage(plan, draft.weekdays ?? []);

    guard();
    await input.drafts?.clear().catch(() => undefined);
    return { account: state.account!, plan, planOutcome: outcome, schedule };
  }

  return run();
}

/**
 * "Try again" after the first plan was unavailable: only the plan and schedule stages, with a fresh key and a fresh
 * read. The account is already set up, so nothing else is sent.
 */
export function runFirstPlanOnly(
  input: Omit<CommitInput, 'draft' | 'mode'> & { weekdays: readonly Weekday[] },
  onEvent: (event: CommitEvent) => void,
): Promise<CommitResult> {
  const { guard, planStage, scheduleStage } = stageMachine(input, onEvent);
  return (async () => {
    const state: { account: Account | null } = { account: null };
    const { plan, outcome } = await planStage(state, 'new');
    const schedule = await scheduleStage(plan, input.weekdays);
    guard();
    return { account: state.account!, plan, planOutcome: outcome, schedule };
  })();
}

/**
 * Resumes at the schedule stage: the plan is already known (read back by its marker), so only the weekly template
 * is written. Used when a relaunch finds the marker at `schedule`.
 */
export function runScheduleOnly(
  input: Pick<CommitInput, 'resources' | 'isCurrent' | 'newKey' | 'schedule'> & { plan: StoredPlan; weekdays: readonly Weekday[] },
  onEvent: (event: CommitEvent) => void,
): Promise<'done' | 'skipped'> {
  const { guard, scheduleStage } = stageMachine(input, onEvent);
  return (async () => {
    const result = await scheduleStage(input.plan, input.weekdays);
    guard();
    return result;
  })();
}
