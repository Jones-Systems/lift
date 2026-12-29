import { ApiError, formApi, type FormApi } from './client';
import type { AccountSettings } from './settings';
import { captureFirstPlanConfirmation, decodeFirstPlanReceipt, type FirstPlanConfirmation, type FirstPlanReceipt } from './firstPlan';
import type {
  Account, AppMode, Capabilities, CuePreferences, Entitlements, Exercise, History, List,
  Onboarding, PerformedSet, Plan, PlanItemMoveInput, PlanItemMoveReceipt, PlusPreview, Preferences, Profile, Schedule,
  ScheduleChangeInput, ScheduleTemplateEntry, Stats, WorkoutSession,
  StatsBucket, Trends,
} from './domain';
import { decodeFavorites, decodeTrends } from './trainingCodec';

type Fields<T> = Omit<T, 'revision'>;
type PlanFields = Pick<Plan, 'name' | 'minutes' | 'items'>;
type CueFields = Pick<CuePreferences, 'kept' | 'rejected' | 'order' | 'replacementRequested' | 'primary'>;
const resource = (id: string) => encodeURIComponent(id);

function approvedPreview(value: unknown, accountId: string): PlusPreview | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const reply = value as Record<string, unknown>;
  return accountId && reply.accountId === accountId && reply.eligible === true && typeof reply.skipped === 'boolean'
    ? { accountId, skipped: reply.skipped, ...(reply.requiresPlus === true ? { requiresPlus: true as const } : {}) } : null;
}

/** Tells the server this app can take turns between several starter workouts. */
const starterRequest = (confirmed: FirstPlanConfirmation) => Object.freeze({ ...confirmed, workouts: 'rotation-v1' });

// One per command. Once a reply may have been lost, only this format can be retried with its key.
export type FirstPlanAttempt = { format?: 'rotation-v1' | 'single' };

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
  uiCustomization = async (mode: AppMode = 'basic') => {
    const auth = this.api.captureAuthContext();
    const { decodeUiCustomization } = await import('./uiCustomization');
    const path = '/v1/me/ui-customization';
    const read = (url: string) => this.request(url, 'GET', undefined, undefined, {
      isCurrent: () => auth.isCurrent(), decode: value => decodeUiCustomization(value, mode, true),
    });
    try { return await read(path + '?version=2'); }
    catch (error) {
      if (!(error instanceof ApiError) || (error.status !== 404 && !(error.status === 422 && error.code === 'unsupported_version'))) throw error;
      return read(path);
    }
  };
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
  /** A server from before weekly starters refuses the extra field without saving anything, so the same key asks it for one plan. */
  private async requestStarter(captured: FirstPlanConfirmation, key: string, isCurrent: () => boolean, attempt: FirstPlanAttempt): Promise<unknown> {
    const single = () => this.request<unknown>('/v1/plans/first', 'POST', captured, key);
    if (attempt.format === 'single') return single();
    const first = !attempt.format;
    attempt.format = 'rotation-v1';
    try { return await this.request<unknown>('/v1/plans/first', 'POST', starterRequest(captured), key); }
    catch (error) {
      if (!first || !(error instanceof ApiError) || error.status !== 422 || error.code !== 'invalid_request' ||
        error.effectUnknown || error.originalEffectUnknown || error.final ||
        !isCurrent() || !(this.sessionCurrent?.() ?? true)) throw error;
      attempt.format = 'single';
      return single();
    }
  }
  createFirstPlan = async (confirmation: FirstPlanConfirmation, key: string, attempt: FirstPlanAttempt = {}): Promise<FirstPlanReceipt> => {
    const auth = this.api.captureAuthContext();
    const captured = captureFirstPlanConfirmation(confirmation);
    const result = await this.requestStarter(captured, key, auth.isCurrent, attempt);
    if (!auth.isCurrent() || !(this.sessionCurrent?.() ?? true)) throw new ApiError(409, 'session_changed',
      'The account session changed. Check the original account before repeating a change.', false, true);
    return decodeFirstPlanReceipt(result, captured);
  };
  createPlan = (fields: PlanFields, key: string) => this.request<Plan>('/v1/plans', 'POST', fields, key);
  editPlan = (current: Plan, changes: Partial<PlanFields>) =>
    this.request<Plan>(`/v1/plans/${resource(current.id)}`, 'PATCH', { ...changes, expectedRevision: current.revision });
  archivePlan = (current: Plan, key: string) =>
    this.request<Plan>(`/v1/plans/${resource(current.id)}/archive`, 'POST', { expectedRevision: current.revision }, key);
  startWorkout = (plan: Plan, key: string) => this.request<WorkoutSession>('/v1/workout-sessions', 'POST',
    { planId: plan.id, expectedPlanRevision: plan.revision }, key);
  workout = (id: string) => this.request<WorkoutSession>(`/v1/workout-sessions/${resource(id)}`);
  /** With `next` the server numbers the set and the key is also its ID. An older server answers that with 422 and saves nothing. */
  addSet = (session: WorkoutSession, { setNumber, ...set }: Pick<PerformedSet, 'occurrenceId' | 'setNumber' | 'reps' | 'weightKg'> & { status: 'draft' | 'confirmed' }, key: string, next = false) =>
    this.request<{ set: PerformedSet; sessionRevision: number }>(`/v1/workout-sessions/${resource(session.id)}/sets`, 'POST',
      next ? { ...set, next, id: key } : { ...set, setNumber, expectedRevision: session.revision }, key);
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
  saveFavorites = async (expectedRevision: number, order: string[]) => {
    const saved = decodeFavorites(await this.request('/v1/me/progress-favorites', 'PUT', { expectedRevision, order }));
    if (saved.revision !== expectedRevision + 1 || saved.order.length !== order.length || saved.order.some((id, i) => id !== order[i]))
      throw new ApiError(502, 'favorites_unconfirmed', 'The saved order could not be confirmed.', true);
    return saved;
  };
  /** `zone` is the person's IANA time zone; weeks run Monday to Sunday there. An older server answers 404. */
  trends = async (values: { zone: string; bucket: StatsBucket; count: number; records: number; exercise?: string | undefined }): Promise<Trends> =>
    decodeTrends(await this.request<unknown>(`/v1/stats/trends?${new URLSearchParams(
      Object.entries(values).flatMap(([key, value]) => value === undefined ? [] : [[key, String(value)]]))}`));
  cues = (exerciseId: string) => this.request<CuePreferences>(`/v1/exercises/${resource(exerciseId)}/cue-preferences`);
  saveCues = (current: CuePreferences, changes: CueFields) => this.request<CuePreferences>(
    `/v1/exercises/${resource(current.exerciseId)}/cue-preferences`, 'PATCH', { ...changes, expectedRevision: current.revision });
  /** The schedule codec loads on first use, like source training, so existing resource consumers are unchanged. */
  private scheduleCodec = () => import('./schedule');
  /** Inclusive civil-date window (at most 62 days). `zone` only seeds a schedule that does not exist yet. */
  schedule = async (from: string, to: string, zone?: string) => {
    const codec = await this.scheduleCodec();
    return codec.decodeSchedule(await this.request<unknown>(`/v1/schedule?${codec.scheduleQuery(from, to, zone)}`));
  };
  /** An undated save keeps a pending start date under the installed-app contract. */
  saveScheduleTemplate = async (current: Pick<Schedule, 'revision' | 'zone'>, template: ScheduleTemplateEntry[], zone = current.zone) => {
    const auth = this.api.captureAuthContext();
    const codec = await this.scheduleCodec();
    return this.request('/v1/schedule/template', 'PUT', { expectedRevision: current.revision, zone, template }, undefined, {
      isCurrent: () => auth.isCurrent(),
      decode: codec.decodeScheduleTemplateReceipt,
    });
  };
  /** Capture the session before loading the codec. Timed moves, time changes and their undos need full receipts. */
  private async scheduleStore() {
    const session = this.sessionRequest();
    const codec = await this.scheduleCodec();
    return codec.createScheduleStore(session.request, session.isCurrent);
  }
  /** A move onto an occupied day fails with `schedule_date_occupied` until `onConflict` is chosen. */
  changeSchedule = async (current: Pick<Schedule, 'revision' | 'zone'>, change: ScheduleChangeInput, key: string) =>
    (await this.scheduleStore()).change(current, change, key);
  /** Undo: removing the latest change restores the previous week exactly. */
  undoScheduleChange = async (current: Pick<Schedule, 'revision'>, changeId: string, key: string) =>
    (await this.scheduleStore()).undo(current, changeId, key);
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
  entitlements = () => this.request<Entitlements>('/v1/entitlements');
  plusPreview = async (accountId: string): Promise<PlusPreview | null> =>
    approvedPreview(await this.request<unknown>('/v1/me/plus-preview'), accountId);
  skipPlusPayment = async (accountId: string, key: string): Promise<void> => {
    if (!key) throw new Error('missing_command_key');
    const result = await this.request<unknown>('/v1/me/plus-preview', 'POST', { accountId }, key);
    if (!approvedPreview(result, accountId)?.skipped) throw new Error('preview_unconfirmed');
  };
  redeem = (code: string, key: string) => this.request<{ grant: Omit<Entitlements['grants'][number], 'active'>; charged: false }>(
    '/v1/promo-redemptions', 'POST', { code }, key);
}

export const formResources = new FormResources();
