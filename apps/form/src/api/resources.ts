import { ApiError, formApi, type FormApi } from './client';
import type { AccountSettings } from './settings';
import { captureFirstPlanConfirmation, decodeFirstPlanReceipt, decodeStoredFirstPlanReceipt, type FirstPlanConfirmation, type FirstPlanReceipt, type StoredFirstPlanReceipt } from './firstPlan';
import type {
  Account, Capabilities, CuePreferences, Entitlements, Exercise, History, List,
  Onboarding, PerformedSet, Plan, PlanItemMoveInput, PlanItemMoveReceipt, Preferences, Profile, Schedule,
  ScheduleChangeInput, ScheduleTemplateEntry, Stats, WorkoutSession,
  StatsBucket, StatsSeries, StatsRecords, ExerciseSeries, MovementGroupWeek,
} from './domain';
import { decodeCuePreferences, decodeExerciseSeries, decodeMovementGroupWeek, decodeStatsRecords, decodeStatsSeries } from './trainingCodec';

type Fields<T> = Omit<T, 'revision'>;
type PlanFields = Pick<Plan, 'name' | 'minutes' | 'items'>;
type CueFields = Pick<CuePreferences, 'kept' | 'rejected' | 'order' | 'replacementRequested'> & { primary?: string[] };
const resource = (id: string) => encodeURIComponent(id);
const query = (values: Record<string, string | number | undefined>) =>
  new URLSearchParams(Object.entries(values).flatMap(([key, value]) => value === undefined ? [] : [[key, String(value)]])).toString();

/** Commands take caller-owned keys: keep the same key and payload after an unknown result. */
export class FormResources {
  constructor(public readonly api: FormApi = formApi, private readonly sessionCurrent?: () => boolean) {}

  /** Bind chained requests and retained retries to this auth intent and mounted screen lifetime. */
  boundTo(isCurrent: () => boolean): FormResources {
    const auth = this.api.captureAuthContext();
    return new FormResources(this.api, () => auth.isCurrent() && isCurrent() && (this.sessionCurrent?.() ?? true));
  }

  /** Source training stays attached to the existing bound account lifetime, including lazy module loading. */
  async sourceTraining() {
    const current = this.sessionCurrent;
    const assertCurrent = (write = false) => {
      if (!current || !current()) throw new ApiError(409, 'session_changed',
        'Source training requires the original bound account session.', write, write);
    };
    assertCurrent();
    const { createSourceTrainingResources } = await import('./sourceTrainingResources');
    assertCurrent();
    return createSourceTrainingResources((path, method, body, key) => this.request(path, method, body, key), assertCurrent);
  }

  private async request<T>(path: string, method = 'GET', body?: unknown, key?: string,
    receipt?: { isCurrent(): boolean; decode(value: unknown): T }): Promise<T> {
    const current = () => (receipt?.isCurrent() ?? true) && (this.sessionCurrent?.() ?? true);
    const changed = (originalEffectUnknown = false) => new ApiError(409, 'session_changed',
      'The account session changed. Check the original account before repeating a change.', false, originalEffectUnknown);
    if (!current()) throw changed();
    try {
      const result = await this.api.request<T>(path, method, body, key);
      if (!current()) throw changed(method !== 'GET');
      return receipt ? receipt.decode(result) : result;
    } catch (error) {
      if (!current()) throw changed(method !== 'GET' ||
        (error instanceof ApiError && (error.effectUnknown || error.originalEffectUnknown)));
      throw error;
    }
  }
  capabilities = () => this.request<Capabilities>('/v1/capabilities');
  account = () => this.request<Account>('/v1/me');
  settings = () => this.request<AccountSettings>('/v1/me/settings');
  profile = (current: Profile, changes: Partial<Fields<Profile>>) =>
    this.request<Profile>('/v1/me/profile', 'PATCH', { ...changes, expectedRevision: current.revision });
  preferences = (current: Preferences, changes: Partial<Fields<Preferences>>) =>
    this.request<Preferences>('/v1/me/preferences', 'PATCH', { ...changes, expectedRevision: current.revision });
  onboarding = (current: Onboarding, changes: Pick<Onboarding, 'step'> & Partial<Pick<Onboarding, 'answers' | 'preferences'>>) =>
    this.request<Onboarding>('/v1/me/onboarding', 'PATCH', { ...changes, expectedRevision: current.revision });
  completeOnboarding = (current: Onboarding, key: string) =>
    this.request<Onboarding>('/v1/me/onboarding/complete', 'POST', { expectedRevision: current.revision }, key);
  exercises = () => this.request<List<Exercise>>('/v1/exercises');
  plans = () => this.request<List<Plan>>('/v1/plans');
  createFirstPlan = async (confirmation: FirstPlanConfirmation, key: string): Promise<FirstPlanReceipt> => {
    const auth = this.api.captureAuthContext();
    const captured = captureFirstPlanConfirmation(confirmation);
    const result = await this.request<unknown>('/v1/plans/first', 'POST', captured, key);
    if (!auth.isCurrent() || !(this.sessionCurrent?.() ?? true)) throw new ApiError(409, 'session_changed',
      'The account session changed. Check the original account before repeating a change.', false, true);
    return decodeFirstPlanReceipt(result, captured);
  };
  createStoredFirstPlan = async (confirmation: FirstPlanConfirmation, key: string): Promise<StoredFirstPlanReceipt> => {
    const auth = this.api.captureAuthContext();
    const captured = captureFirstPlanConfirmation(confirmation);
    const result = await this.request<unknown>('/v1/plans/first', 'POST', captured, key);
    if (!auth.isCurrent() || !(this.sessionCurrent?.() ?? true)) throw new ApiError(409, 'session_changed',
      'The account session changed. Check the original account before repeating a change.', false, true);
    return decodeStoredFirstPlanReceipt(result, captured);
  };
  createPlan = (fields: PlanFields, key: string) => this.request<Plan>('/v1/plans', 'POST', fields, key);
  editPlan = (current: Plan, changes: Partial<PlanFields>) =>
    this.request<Plan>(`/v1/plans/${resource(current.id)}`, 'PATCH', { ...changes, expectedRevision: current.revision });
  archivePlan = (current: Plan, key: string) =>
    this.request<Plan>(`/v1/plans/${resource(current.id)}/archive`, 'POST', { expectedRevision: current.revision }, key);
  /** `itemIds` starts an ordered subset of the plan; omit it for the whole plan. Keep the same key and ids on retry. */
  startWorkout = (plan: Plan, key: string, itemIds?: readonly string[]) => this.request<WorkoutSession>('/v1/workout-sessions', 'POST',
    { planId: plan.id, expectedPlanRevision: plan.revision, ...(itemIds ? { itemIds: [...itemIds] } : {}) }, key);
  workout = (id: string) => this.request<WorkoutSession>(`/v1/workout-sessions/${resource(id)}`);
  addSet = (session: WorkoutSession, set: Pick<PerformedSet, 'occurrenceId' | 'setNumber' | 'reps' | 'weightKg'> & { status: 'draft' | 'confirmed' }, key: string) =>
    this.request<{ set: PerformedSet; sessionRevision: number }>(`/v1/workout-sessions/${resource(session.id)}/sets`, 'POST',
      { ...set, expectedRevision: session.revision }, key);
  editSet = (sessionId: string, current: PerformedSet, changes: { reps: number; weightKg: number; status: 'draft' | 'confirmed' }, key: string) =>
    this.request<{ set: PerformedSet; sessionRevision: number }>(`/v1/workout-sessions/${resource(sessionId)}/sets/${resource(current.id)}`, 'PATCH',
      { ...changes, expectedRevision: current.revision }, key);
  voidSet = (sessionId: string, current: PerformedSet, key: string) =>
    this.request<{ set: PerformedSet; sessionRevision: number }>(`/v1/workout-sessions/${resource(sessionId)}/sets/${resource(current.id)}/void`, 'POST',
      { expectedRevision: current.revision }, key);
  completeWorkout = (session: WorkoutSession, key: string) =>
    this.request<WorkoutSession>(`/v1/workout-sessions/${resource(session.id)}/complete`, 'POST', { expectedRevision: session.revision }, key);
  history = (before?: string) => this.request<History>(`/v1/history${before ? `?before=${encodeURIComponent(before)}` : ''}`);
  stats = () => this.request<Stats>('/v1/stats');
  /** `zone` is the person's IANA time zone; weeks run Monday to Sunday there. */
  statsSeries = async (bucket: StatsBucket, zone: string, count?: number): Promise<StatsSeries> =>
    decodeStatsSeries(await this.request<unknown>(`/v1/stats/series?${query({ bucket, zone, count })}`));
  statsRecords = async (zone: string, before?: string, limit?: number): Promise<StatsRecords> =>
    decodeStatsRecords(await this.request<unknown>(`/v1/stats/records?${query({ zone, limit, before })}`));
  exerciseSeries = async (exerciseId: string, zone: string, limit?: number): Promise<ExerciseSeries> =>
    decodeExerciseSeries(await this.request<unknown>(`/v1/stats/exercises/${resource(exerciseId)}/series?${query({ zone, limit })}`));
  /** `week` is the Monday that starts the week; omitted, the current week. */
  movementGroupWeek = async (zone: string, week?: string): Promise<MovementGroupWeek> =>
    decodeMovementGroupWeek(await this.request<unknown>(`/v1/stats/groups?${query({ zone, week })}`));
  /** The schedule codec loads on first use, like source training, so existing resource consumers are unchanged. */
  private scheduleCodec = () => import('./schedule');
  /** Inclusive civil-date window (at most 62 days). `zone` only seeds a schedule that does not exist yet. */
  schedule = async (from: string, to: string, zone?: string) => {
    const codec = await this.scheduleCodec();
    return codec.decodeSchedule(await this.request<unknown>(`/v1/schedule?${codec.scheduleQuery(from, to, zone)}`));
  };
  private async scheduleMutation<T>(path: string, method: 'PUT' | 'POST' | 'DELETE',
    decode: (codec: typeof import('./schedule'), value: unknown) => T, body?: unknown, key?: string): Promise<T> {
    const auth = this.api.captureAuthContext();
    const codec = await this.scheduleCodec();
    return this.request(path, method, body, key, {
      isCurrent: () => auth.isCurrent(),
      decode: value => decode(codec, value),
    });
  }
  saveScheduleTemplate = async (current: Pick<Schedule, 'revision' | 'zone'>, template: ScheduleTemplateEntry[], zone = current.zone) =>
    this.scheduleMutation('/v1/schedule/template', 'PUT', (codec, value) => codec.decodeScheduleTemplateReceipt(value),
      { expectedRevision: current.revision, zone, template });
  /** Move, skip, shift or change the time. A move onto an occupied day fails with `schedule_date_occupied` until `onConflict` is chosen. */
  changeSchedule = async (current: Pick<Schedule, 'revision' | 'zone'>, change: ScheduleChangeInput, key: string) =>
    this.scheduleMutation('/v1/schedule/changes', 'POST', (codec, value) => codec.decodeScheduleChangeReceipt(value),
      { ...change, expectedRevision: current.revision, zone: current.zone }, key);
  /** Undo: removing the latest change restores the previous week exactly. */
  undoScheduleChange = async (current: Pick<Schedule, 'revision'>, changeId: string, key: string) =>
    this.scheduleMutation(`/v1/schedule/changes/${resource(changeId)}?expectedRevision=${current.revision}`, 'DELETE',
      (codec, value) => codec.decodeScheduleUndoReceipt(value), undefined, key);
  /** Every-week exercise reorder, move or swap; pass each touched plan's current revision. The key is the move id. */
  movePlanItem = (move: PlanItemMoveInput, plans: Pick<Plan, 'id' | 'revision'>[], key: string) =>
    this.request<PlanItemMoveReceipt>('/v1/plans/item-moves', 'POST',
      { ...move, expectedRevisions: Object.fromEntries(plans.map(plan => [plan.id, plan.revision])) }, key);
  undoPlanItemMove = (receipt: Pick<PlanItemMoveReceipt, 'moveId' | 'plans'>) =>
    this.request<PlanItemMoveReceipt>(`/v1/plans/item-moves/${resource(receipt.moveId)}/undo`, 'POST',
      { expectedRevisions: Object.fromEntries(receipt.plans.map(plan => [plan.id, plan.revision])) });
  /** A raw request bound to this auth intent and session, for stores built outside this module (Form Check). */
  sessionRequest(): { request: (path: string, method?: string, body?: unknown, key?: string) => Promise<unknown>; isCurrent: () => boolean } {
    const auth = this.api.captureAuthContext();
    return {
      request: (path, method, body, key) => this.request<unknown>(path, method, body, key),
      isCurrent: () => auth.isCurrent() && (this.sessionCurrent?.() ?? true),
    };
  }
  cues = async (exerciseId: string): Promise<CuePreferences> => {
    const value = await this.request<unknown>(`/v1/exercises/${resource(exerciseId)}/cue-preferences`);
    // A read changes nothing, so an unverifiable response is unavailable data rather than an unknown effect.
    try { return decodeCuePreferences(value); }
    catch { throw new ApiError(502, 'cue_response_invalid', 'Your cue settings could not be verified. Try again.'); }
  };
  /** Omitting `primary` keeps the stored stars that stay kept; send it only against an API that reported it. */
  saveCues = async (current: CuePreferences, changes: CueFields): Promise<CuePreferences> => decodeCuePreferences(await this.request<unknown>(
    `/v1/exercises/${resource(current.exerciseId)}/cue-preferences`, 'PATCH', { ...changes, expectedRevision: current.revision }));
  entitlements = () => this.request<Entitlements>('/v1/entitlements');
  redeem = (code: string, key: string) => this.request<{ grant: Omit<Entitlements['grants'][number], 'active'>; charged: false }>(
    '/v1/promo-redemptions', 'POST', { code }, key);
}

export const formResources = new FormResources();
