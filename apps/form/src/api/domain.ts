export type Revision = { revision: number };
export type AppMode = 'basic' | 'advanced';
export type MascotVariant = 'scholarly' | 'baby' | 'buff' | 'none';
export type AnimationStyle = 'short' | 'long';
export type Profile = Revision & {
  name: string; age: number | null; heightCm: number | null; weightKg: number | null;
  trainingBackground: 'new' | 'returning' | 'regular' | null; injuryHistory: string; goals: string[];
  trainingContext?: string;
};
export type Preferences = Revision & {
  appMode: AppMode;
  mascot: MascotVariant;
  animationStyle: AnimationStyle;
  loadUnit: 'kg' | 'lb'; heightUnit: 'cm' | 'ft-in'; coachVoice: 'calm' | 'direct' | 'encouraging';
  communication: 'concise' | 'detailed'; trainingDaysPerWeek: number; sessionMinutes: number;
  equipment: string[]; remindersEnabled: boolean;
};
export type Onboarding = Revision & {
  step: 'welcome' | 'name' | 'measurements' | 'background' | 'goals' | 'injuries' | 'preferences' | 'review';
  answers: Partial<Omit<Profile, 'revision'>>; preferences: Partial<Omit<Preferences, 'revision'>>;
  status: 'draft' | 'completed'; completedAt: string | null;
};
export type Account = { accountId: string; appAccountToken: string; profile: Profile; preferences: Preferences; onboarding: Onboarding;
  /** Setup is finished, but there is no plan yet and no final refusal of one for the details as they are now. */
  firstPlanPending?: boolean };
export type Cue = { id: string; text: string; required: boolean };
export type Exercise = {
  id: string; name: string; loadLabel: string; retired: boolean; provenance: Record<string, unknown>;
  requiredConstraints: Cue[]; cues: Cue[];
};
export type PlanItem = {
  id: string; exerciseId: string; setTarget: number; repMin: number; repMax: number; targetKg: number;
};
export type Plan = Revision & {
  id: string; name: string; minutes: number; items: PlanItem[]; archived: boolean;
  createdAt: string; updatedAt: string;
};
export type PerformedSet = Revision & {
  id: string; occurrenceId: string; setNumber: number; reps: number; weightKg: number;
  status: 'draft' | 'confirmed' | 'voided'; createdAt: string; updatedAt: string;
  /** Only opted-in reads supply a corrected time. Write replies always omit it. */
  performedAt?: string;
};
export type WorkoutSession = Revision & {
  id: string; planId: string; planRevision: number; status: 'active' | 'completed';
  planSnapshot: Pick<Plan, 'name' | 'minutes' | 'items'>;
  occurrences: { id: string; itemId: string; exerciseId: string; position: number; target: PlanItem }[];
  sets: PerformedSet[]; startedAt: string; completedAt: string | null;
  /** Present on opted-in completed reads. Null means there is no confirmed set time. */
  durationMinutes?: number | null;
};
export type CuePreferences = Revision & {
  kept: string[]; rejected: string[]; order: string[]; replacementRequested: string[];
  /** Up to two starred kept cues, in order. Absent when the API predates starred cues, so starring is unavailable. */
  primary?: string[];
  exerciseId: string; requiredConstraints: Cue[]; availableCues: Cue[];
};
export type List<T> = { items: T[] };
export type History = List<WorkoutSession> & { nextBefore: string | null };
export type Stats = {
  confirmedSets: number; repetitions: number; volumeKg: number; completedSessions: number;
  byExercise: { exerciseId: string; confirmedSets: number; repetitions: number; volumeKg: number; maxWeightKg: number }[];
  units: { load: 'kg'; volume: 'kg-repetitions' }; includesActiveConfirmedSets: boolean;
};
/** Training statistics from `/v1/stats/trends`. Load figures are null and `coverage` is present when an unknown-load source set contributed. */
export type StatsBucket = 'week' | 'month' | 'year';
export type StatsBucketMetrics = { confirmedSets: number; repetitions: number | null; volumeKg: number | null; coverage?: SourceStatsCoverage };
export type StatsSeries = {
  bucket: StatsBucket;
  items: (StatsBucketMetrics & { start: string; completedSessions: number })[];
  /** Consecutive Monday-to-Sunday weeks with a finished workout; the current week never breaks it. */
  streak: { weeks: number; activeThisWeek: boolean };
  allTime: StatsBucketMetrics & { completedSessions: number };
  units: Stats['units']; includesActiveConfirmedSets: true;
};
/** Every e1RM is an estimate (Epley, 1 to `maxReps` repetitions) and is labelled "estimated". */
export type E1rmBasis = { formula: 'epley'; maxReps: number; label: 'estimated' };
export type StatsRecord = {
  exerciseId: string; date: string; sessionId: string; setId: string; kind: 'weight' | 'e1rm';
  weightKg: number; reps: number; e1rmKg: number | null; previousKg: number | null;
};
/** `newer`: how many more records in this answer only a newer app can show. */
export type StatsRecords = { items: StatsRecord[]; newer?: number; hasMore: boolean; e1rm: E1rmBasis; coverage?: SourceStatsCoverage };
/** The set a figure comes from, with that set's own date and record status. */
export type StatsBestSet = { setId: string; date: string; reps: number };
export type StatsBestLoad = StatsBestSet & { weightKg: number; isRecord: boolean };
export type ExerciseSeriesPoint = {
  date: string; sessionId: string; status: 'active' | 'completed'; confirmedSets: number;
  heaviest: StatsBestLoad | null; e1rm: (StatsBestLoad & { e1rmKg: number }) | null; volumeKg: number | null;
  mostReps: (StatsBestSet & { measuredLoad: boolean }) | null; coverage?: SourceStatsCoverage;
};
export type ExerciseSeries = { exerciseId: string; items: ExerciseSeriesPoint[]; e1rm: E1rmBasis };
export type MovementGroup = 'quads' | 'glutes' | 'hamstrings' | 'chest' | 'shoulders' | 'triceps' | 'back' | 'biceps' | 'calves';
/** General-fitness defaults (`basis`), shown as "typical range", not a prescription. */
export type MovementGroupWeek = {
  week: string; basis: 'movement_pattern_default'; typicalRange: { min: number; max: number };
  items: { group: MovementGroup; confirmedSets: number; status: 'below' | 'within' | 'above'; intensity: number }[];
  unmapped: { exerciseId: string; confirmedSets: number }[];
  /** A newer server also counted sets for a group this app has no name for. */
  moreGroups?: true;
};
/** One answer for the whole Trends screen, read by the server at one moment. `today` is the server's date in `zone`. */
export type Trends = {
  zone: string; today: string; series: StatsSeries; records: StatsRecords; groups: MovementGroupWeek;
  /** Every movement with a confirmed set, most sets first. */
  exercises: { exerciseId: string; confirmedSets: number }[];
  /** The movement asked for, or the most logged one when that has no confirmed set. */
  exercise: ExerciseSeries | null;
};
/** A server-approved payment step. Access still comes from /v1/entitlements. */
export type PlusPreview = Readonly<{ accountId: string; skipped: boolean; requiresPlus?: true }>;
export type EntitlementGrant = {
  id: string; entitlement: string; source: string; grantedAt: string; expiresAt: string | null;
  environment: string; active: boolean;
};
export type Entitlements = {
  accountId: string; appAccountToken: string; grants: EntitlementGrant[]; active: string[];
  purchases: {
    status: 'unconfigured' | 'configured_unverified'; environment: 'Sandbox'; chargesEnabled: false;
    verification: 'apple_jws_offline'; onlineCertificateRevocation: false;
  };
};
export type Capabilities = {
  authentication: {
    emailPassword: { status: string; registration: 'closed' | 'allowlist'; passwordRecovery: string };
    google: { status: string; nativeChallenge?: string }; apple: { status: string };
    facebook?: { status: string; nativeChallenge?: string }; phone: { status: string };
    session: { transport: string; expiresInSeconds: number };
  };
  transcription: { grok: { status: string }; appleOnDevice: { status: string } };
  purchases: { apple: { status: string }; chargesEnabled: false };
  promos: { status: string; chargesEnabled: false };
  /** `complete` means this server can finish deletions, even while it is not accepting new ones. */
  runtimeModules?: { accountDeletion?: { supported: boolean; complete: boolean } };
};

export type LegacyPlan = Plan;
export type SourceNativeRecordIdentity = {
  repository: string; revision: string; path: string; sha256: string; nativeId: string;
};
export type SourceRegistrationPin = { id: string; revision: string; digest: string; bytes: number };
export type NativePrescription = {
  exercise_id: string; movement_pattern: string; role: string; sets: number; rest_seconds: number;
  rep_range?: [number, number]; target_rir?: number; substituted_for?: string; notes?: string[];
};
export type SourceUnknownLoad = { kind: 'unspecified'; basis: 'unknown' };
export type SourcePrescriptionItem = {
  id: string; native: NativePrescription;
  registeredDomain: {
    exerciseId: string; variantId: string; identity: SourceNativeRecordIdentity;
    registration: SourceRegistrationPin; recordDigest: string;
  };
  load: SourceUnknownLoad;
};
export type SourcePrescriptionPlanFields = {
  schema: 'form.source-prescription-plan/v1'; name: string;
  origin: { kind: 'form-adaptation'; id: string; revision: string };
  duration: { kind: 'estimated-range'; minMinutes: number; maxMinutes: number };
  items: SourcePrescriptionItem[];
};
export type SourcePlan = SourcePrescriptionPlanFields & Revision & {
  id: string; archived: boolean; createdAt: string; updatedAt: string;
};
export type StoredPlan = LegacyPlan | SourcePlan;
export type SourceReportedLoad =
  | { state: 'knownValue'; value: number; unit: 'kg' | 'lb'; basis: 'total' | 'perImplement' | 'perSide' | 'assistance' }
  | { state: 'unknown'; confirmed: true }
  | { state: 'notApplicable'; reason: 'bodyweight' | 'unloaded' | 'timedActivity' };
export type SourcePerformanceV1 =
  | { schema: 'form.source-performance/v1'; kind: 'repetitions'; reps: number; load: SourceUnknownLoad }
  | { schema: 'form.source-performance/v1'; kind: 'controlled-practice'; load: SourceUnknownLoad };
export type SourcePerformanceV2 =
  | { schema: 'form.source-performance/v2'; kind: 'repetitions'; reps: number; load: SourceReportedLoad }
  | { schema: 'form.source-performance/v2'; kind: 'controlled-practice'; load: SourceReportedLoad };
export type SourcePerformance = SourcePerformanceV1 | SourcePerformanceV2;
type SourceSetVersion =
  | { schema: 'form.source-performed-set/v1'; performance: SourcePerformanceV1 }
  | { schema: 'form.source-performed-set/v2'; performance: SourcePerformanceV2 };
export type SourceSetPatch = SourceSetVersion & { expectedRevision: number; status: 'draft' | 'confirmed' };
/** Request-only. An older set kept on the phone may have no tap time. */
export type SetCreateOptions = { version: 2; allowCompleted?: true } & (
  { performedAt: string; clientNow: string } | { allowCompleted: true; performedAt?: never; clientNow?: never }
);
export type SourceSetCreate = SourceSetPatch & { occurrenceId: string; setNumber: number };
export type SourcePerformedSet = Omit<PerformedSet, 'reps' | 'weightKg'> & SourceSetVersion;
export type SavedSet = PerformedSet | SourcePerformedSet;
export type StoredSetReceipt = { set: SavedSet; sessionRevision: number };
export type LegacyWorkoutSessionWire = Omit<WorkoutSession, 'planSnapshot'> & { planSnapshot: LegacyPlan };
export type SourceWorkoutSession = Omit<WorkoutSession, 'planSnapshot' | 'occurrences' | 'sets'> & {
  planSnapshot: SourcePlan;
  occurrences: { id: string; itemId: string; exerciseId: string; position: number; target: SourcePrescriptionItem }[];
  sets: SourcePerformedSet[];
};
export type StoredWorkoutSession = LegacyWorkoutSessionWire | SourceWorkoutSession;
export type StoredHistory = List<StoredWorkoutSession> & { nextBefore: string | null };
export type SourceStatsCoverage = { repetitionSets: number; loadSets: number; practiceSets: number };
export type SourceStatsMetrics = {
  confirmedSets: number; repetitions: number | null; volumeKg: null; maxWeightKg: null; coverage: SourceStatsCoverage;
};
export type StoredExerciseStats = Stats['byExercise'][number] | (SourceStatsMetrics & { exerciseId: string });
export type SourceStats = SourceStatsMetrics & {
  completedSessions: number; byExercise: StoredExerciseStats[];
  units: Stats['units']; includesActiveConfirmedSets: boolean;
};
export type StoredStats = Stats | SourceStats;

/** Weekly schedule (`/v1/schedule`): civil dates in the schedule zone. Streaks never read it. */
export type ScheduleWeekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type ScheduleTime = { kind: 'any' | 'morning' | 'afternoon' | 'evening' } | { kind: 'exact'; at: string };
export type ScheduleTemplateEntry = { weekday: ScheduleWeekday; planId: string; time?: ScheduleTime };
export type ScheduleConflictChoice = 'swap' | 'shift';
export type ScheduleChangeInput =
  /** `sessionId` picks one session on `fromDate`. Without it the server refuses an ambiguous date. */
  | { kind: 'move'; fromDate: string; toDate: string; onConflict?: ScheduleConflictChoice; time?: ScheduleTime; sessionId?: string }
  | { kind: 'skip'; fromDate: string; sessionId?: string }
  /** `until` (inclusive) bounds the shift; without it every later session moves. */
  | { kind: 'shift'; fromDate: string; days: number; until?: string }
  | { kind: 'time'; fromDate: string; time: ScheduleTime; sessionId?: string }
  /** One session on one date; the weekly schedule is unchanged and a day may hold several. */
  | { kind: 'add'; toDate: string; planId: string }
  /** Reverses an earlier skip (restores it) or one-off add (removes it). */
  | { kind: 'putBack'; changeId: string };
/** A stored Put back also names its session's date. */
export type ScheduleChange = { id: string; createdAt: string } & (
  | Exclude<ScheduleChangeInput, { kind: 'putBack' }>
  | (Extract<ScheduleChangeInput, { kind: 'putBack' }> & { fromDate: string }));
export type ScheduleDay = {
  date: string; planId: string; planName: string; status: 'planned' | 'done' | 'skipped';
  movedFrom?: string; time?: ScheduleTime; changeId?: string;
  /** Present when the read asks for sessions; it stays the same when the session moves. */
  sessionId?: string;
  /** A one-off session that is not part of the weekly schedule. */
  added?: true;
};
export type Schedule = Revision & {
  derived: boolean; zone: string; today: string;
  /** The current weekly schedule, and the first day it applies to when it has a start date. */
  template: ScheduleTemplateEntry[]; effectiveFrom?: string;
  changes: ScheduleChange[]; days: ScheduleDay[];
};
export type ScheduleTemplateReceipt = Revision & { zone: string; template: ScheduleTemplateEntry[]; effectiveFrom?: string };
export type ScheduleChangeReceipt = Revision & { change: ScheduleChange };
export type ScheduleUndoReceipt = Revision & { removed: ScheduleChange };
/** Every-week exercise moves; "just today" changes travel on session create instead. */
export type PlanItemMoveInput =
  | { kind?: 'move'; fromPlanId: string; itemId: string; toPlanId: string; position: number }
  | { kind: 'swap'; first: { planId: string; itemId: string }; second: { planId: string; itemId: string } };
export type PlanItemMoveReceipt = {
  moveId: string; kind: 'move' | 'swap'; undoOf: string | null;
  revisions: { planId: string; fromRevision: number; toRevision: number }[]; plans: Plan[];
};
