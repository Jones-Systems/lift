// Training view model (settings-training v2 contracts.md#shared, #training). Pure helpers; no I/O.
// Targets are plan snapshot data; performance is set data. Totals count confirmed sets only.
import { ApiError } from '../../api/client';
import type { CuePreferences, History, PerformedSet, Preferences, WorkoutSession, SavedSet, SourcePerformedSet,
  SourcePerformance, SourceSetCreate, SourceSetPatch, SourceWorkoutSession, SourceStatsCoverage,
  StoredHistory, StoredWorkoutSession } from '../../api/domain';
import { normalizeCues } from '../cues/CuesScreen';

/** From ApiError. `effectUnknown` is true when a write may have applied. */
export type ServerError = { status: number; code: string; message: string; effectUnknown: boolean };

/** Read state for one server resource. Data the server has not returned is never shown or filled with placeholders. */
export type Remote<T> =
  | { status: 'loading' }
  | { status: 'ready'; value: T; refreshing: boolean; refreshError: ServerError | null }
  | { status: 'error'; error: ServerError };

export type CommandState =
  | { status: 'idle' }
  | { status: 'pending' }
  | { status: 'failed'; error: ServerError }
  | { status: 'conflict'; error: ServerError }
  | { status: 'unknown'; error: ServerError };

/** A keyed command the caller owns. The key and payload are kept until the command reaches a terminal result. */
export type PendingCommand<P> = { key: string; payload: P; state: CommandState };

export type LegacySetDraft = { occurrenceId: string; setNumber: number; reps: number; weightKg: number; status: 'draft' | 'confirmed' };
export type LegacySetChanges = { reps: number; weightKg: number; status: 'draft' | 'confirmed' };

type WithoutExpectedRevision<T> = T extends unknown ? Omit<T, 'expectedRevision'> : never;
export type SourceSetDraft = WithoutExpectedRevision<SourceSetCreate>;
export type SourceSetChanges = WithoutExpectedRevision<SourceSetPatch>;
export type SetDraft = LegacySetDraft | SourceSetDraft;
export type SetChanges = LegacySetChanges | SourceSetChanges;
type TrainingSession = WorkoutSession | SourceWorkoutSession;

function assertData(value: unknown, seen = new Set<object>()): void {
  if (!value || typeof value !== 'object') return;
  if (seen.has(value) || (Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null)) throw new Error('Training intent must be plain data.');
  seen.add(value);
  for (const key of Reflect.ownKeys(value)) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (typeof key !== 'string' || !descriptor || !Object.hasOwn(descriptor, 'value') || !descriptor.enumerable) throw new Error('Training intent must not contain accessors.');
    assertData(descriptor.value, seen);
  }
  seen.delete(value);
}

/** Detach the user-entered performance before the queue owns its retry intent. */
function freezePerformance<T extends SourcePerformance>(performance: T): T;
function freezePerformance(performance: SourcePerformance): SourcePerformance {
  return performance.schema === 'form.source-performance/v1'
    ? Object.freeze({ ...performance, load: Object.freeze({ ...performance.load }) })
    : Object.freeze({ ...performance, load: Object.freeze({ ...performance.load }) });
}

export function freezeSetDraft<T extends SetDraft>(set: T): T;
export function freezeSetDraft(set: SourceSetDraft): SourceSetDraft;
export function freezeSetDraft(set: SetDraft): SetDraft;
export function freezeSetDraft(set: SetDraft): SetDraft {
  assertData(set);
  if (!('schema' in set)) return Object.freeze({ ...set });
  return set.schema === 'form.source-performed-set/v1'
    ? Object.freeze({ ...set, performance: freezePerformance(set.performance) })
    : Object.freeze({ ...set, performance: freezePerformance(set.performance) });
}

export function freezeSetChanges<T extends SetChanges>(changes: T): T;
export function freezeSetChanges(changes: SourceSetChanges): SourceSetChanges;
export function freezeSetChanges(changes: SetChanges): SetChanges;
export function freezeSetChanges(changes: SetChanges): SetChanges {
  assertData(changes);
  if (!('schema' in changes)) return Object.freeze({ ...changes });
  return changes.schema === 'form.source-performed-set/v1'
    ? Object.freeze({ ...changes, performance: freezePerformance(changes.performance) })
    : Object.freeze({ ...changes, performance: freezePerformance(changes.performance) });
}

export function freezeSavedSet<T extends SavedSet>(set: T): T;
export function freezeSavedSet(set: SavedSet): SavedSet {
  assertData(set);
  if (!('schema' in set)) return Object.freeze({ ...set });
  return set.schema === 'form.source-performed-set/v1'
    ? Object.freeze({ ...set, performance: freezePerformance(set.performance) })
    : Object.freeze({ ...set, performance: freezePerformance(set.performance) });
}

/** Value equality is only one part of acknowledgement; the caller must also bind identity and revision. */
export function setValuesMatch(set: SavedSet, intended: SetChanges | SavedSet): boolean {
  if (set.status !== intended.status) return false;
  if ('schema' in intended) {
    if (!('schema' in set) || set.schema !== intended.schema) return false;
    const a = set.performance, b = intended.performance;
    if (a.schema !== b.schema || a.kind !== b.kind
      || !(a.kind === 'controlled-practice' || (b.kind === 'repetitions' && Number.isFinite(a.reps) && a.reps === b.reps))) return false;
    if (a.schema === 'form.source-performance/v1' && b.schema === 'form.source-performance/v1') {
      return set.schema === 'form.source-performed-set/v1'
        && a.load.kind === 'unspecified' && b.load.kind === a.load.kind
        && a.load.basis === 'unknown' && b.load.basis === a.load.basis;
    }
    if (set.schema !== 'form.source-performed-set/v2'
      || a.schema !== 'form.source-performance/v2' || b.schema !== 'form.source-performance/v2') return false;
    const left = a.load, right = b.load;
    switch (left.state) {
      case 'knownValue': return right.state === 'knownValue' && Number.isFinite(left.value)
        && left.value === right.value && left.unit === right.unit && left.basis === right.basis;
      case 'unknown': return right.state === 'unknown' && left.confirmed === true && right.confirmed === true;
      case 'notApplicable': return right.state === 'notApplicable' && left.reason === right.reason;
      default: return false;
    }
  }
  return !('schema' in set) && Number.isFinite(set.reps) && Number.isFinite(set.weightKg)
    && set.reps === intended.reps && set.weightKg === intended.weightKg;
}

export const CONFLICT_CODES = new Set(['stale_revision', 'set_number_exists', 'session_completed', 'plan_archived', 'set_voided']);

export function toServerError(error: unknown): ServerError {
  if (error instanceof ApiError) {
    return { status: error.status, code: error.code, message: error.message, effectUnknown: error.effectUnknown };
  }
  return { status: 0, code: 'client_error', message: error instanceof Error ? error.message : 'Something went wrong.', effectUnknown: false };
}

export function commandStateFrom(error: ServerError): CommandState {
  if (error.effectUnknown) return { status: 'unknown', error };
  if (error.status === 409 && CONFLICT_CODES.has(error.code)) return { status: 'conflict', error };
  return { status: 'failed', error };
}

/** A Resume that could not read its workout. */
export type ResumeFailure = { id: string; error: ServerError };

export const ready = <T,>(value: T): Remote<T> => ({ status: 'ready', value, refreshing: false, refreshError: null });

/** Keeps the last loaded value while refreshing (stale state); never replaces it with placeholders. */
export const refreshing = <T,>(remote: Remote<T>): Remote<T> =>
  (remote.status === 'ready' ? { ...remote, refreshing: true, refreshError: null } : { status: 'loading' });

export const refreshFailed = <T,>(remote: Remote<T>, error: ServerError): Remote<T> =>
  (remote.status === 'ready' ? { ...remote, refreshing: false, refreshError: error } : { status: 'error', error });

/** The newest page over the pages loaded before. If the two do not meet, the list starts again, so that nothing is missing between them. */
export function newestOver(page: StoredHistory, loaded: StoredHistory): StoredHistory {
  const met = page.nextBefore === null ? -1 : loaded.items.findIndex((x) => x.id === page.items.at(-1)?.id);
  if (met < 0) return page;
  const older = loaded.items.slice(met + 1).filter((x) => !page.items.some((y) => y.id === x.id));
  return older.length ? { items: [...page.items, ...older], nextBefore: loaded.nextBefore } : page;
}

/* ---------------- loads (every API value stays in kg) ---------------- */

export const KG_PER_LB = 0.45359237;
type LoadUnit = Preferences['loadUnit'];

/** Display value in the user's unit, rounded to 0.5 for display only. */
export function displayLoad(kg: number, unit: LoadUnit): number {
  const value = unit === 'kg' ? kg : kg / KG_PER_LB;
  return Math.round(value * 2) / 2;
}

export function loadLabel(kg: number, unit: LoadUnit): string {
  return `${formatNumber(displayLoad(kg, unit))} ${unit}`;
}

/** Converts a value the user edited in the shown unit back to kg for the write. */
export function kgFromDisplay(value: number, unit: LoadUnit): number {
  return unit === 'kg' ? value : Math.round(value * KG_PER_LB * 1000) / 1000;
}

/** Stepper increment in the shown unit (matches the plan editor: 0.5 kg or 1 lb). */
export const loadStep = (unit: LoadUnit) => (unit === 'kg' ? 0.5 : 1);

export function formatNumber(n: number): string {
  return n.toLocaleString('en-US', { maximumFractionDigits: 1 });
}

export const repsRange = (min: number, max: number) => (min === max ? `${min} reps` : `${min}–${max} reps`);
export const plural = (n: number, one: string, many: string) => `${formatNumber(n)} ${n === 1 ? one : many}`;

/* ---------------- session derivations ---------------- */

export const isConfirmed = (set: SavedSet) => set.status === 'confirmed';

export function setsOf(session: WorkoutSession, occurrenceId: string): PerformedSet[];
export function setsOf(session: SourceWorkoutSession, occurrenceId: string): SourcePerformedSet[];
export function setsOf(session: TrainingSession, occurrenceId: string): SavedSet[];
export function setsOf(session: TrainingSession, occurrenceId: string): SavedSet[] {
  return session.sets.filter((s) => s.occurrenceId === occurrenceId).sort((a, b) => a.setNumber - b.setNumber);
}

// Keep timing provenance out of set payloads. For a timed write, only an opted-in read can clear the missing time.
const setTiming = new WeakMap<SavedSet, 'unresolved' | 'read'>();

export function markUnresolvedSetTiming(set: SavedSet): void {
  if (!set.performedAt && !setTiming.has(set)) setTiming.set(set, 'unresolved');
}

export function readSetTiming<S extends { sets: readonly SavedSet[]; durationMinutes?: number | null }>(session: S, from: 'history' | 'workout'): S {
  // Older servers honor setTiming only on history. A timing-aware response omits
  // performedAt when the receipt time is already correct.
  const timed = from === 'history' || session.durationMinutes !== undefined || session.sets.some(set => set.performedAt);
  for (const set of session.sets) {
    if (timed) setTiming.set(set, 'read');
    else markUnresolvedSetTiming(set);
  }
  return session;
}

export function hasUnresolvedSetTiming(session: { sets: readonly SavedSet[] }): boolean {
  return session.sets.some(set => isConfirmed(set) && setTiming.get(set) === 'unresolved');
}

type SessionSnapshot = { revision: number; status: string; sets: readonly SavedSet[]; durationMinutes?: number | null };

// A receipt can prove a change beyond the last complete revision. Keep that knowledge with
// the merged list, independent of individual set times and outside API and journal payloads.
const missingThrough = new WeakMap<readonly SavedSet[], number>();
export function requiredSessionRevision(session: SessionSnapshot): number {
  return missingThrough.get(session.sets) ?? session.revision;
}

export function mergeSetReceipt<S extends SessionSnapshot>(held: S, receipt: { set: S['sets'][number]; sessionRevision: number }): S {
  const required = Math.max(requiredSessionRevision(held), receipt.sessionRevision);
  // Only a contiguous change to a complete list can advance the revision used to finish.
  const incomplete = missingThrough.has(held.sets) || required > held.revision + 1;
  const change = { ...held, revision: incomplete ? held.revision : receipt.sessionRevision, sets: [receipt.set] };
  delete change.durationMinutes;
  if (incomplete) missingThrough.set(change.sets, required);
  return mergeSession(held, change);
}

/**
 * Two versions of one workout, whichever arrived last. Its sets are never deleted, each has its own revision and a finished
 * workout never reopens, so an older read can neither take a set back nor restore what a correction replaced. The revision
 * says that everything up to it is in here.
 */
export function mergeSession<S extends SessionSnapshot>(held: S, read: S): S {
  const latest = read.status === held.status ? read.revision >= held.revision : read.status === 'completed';
  const sets = new Map(held.sets.map((s) => [s.id, s]));
  for (const incoming of read.sets) {
    const prior = sets.get(incoming.id);
    const current = prior && prior.revision >= incoming.revision ? prior : incoming;
    // History and a sealed write receipt can arrive in either order. The tap time never changes on edit.
    const performedAt = prior?.performedAt ?? incoming.performedAt;
    const merged = performedAt && !current.performedAt ? { ...current, performedAt } : current;
    const priorTiming = prior && setTiming.get(prior), incomingTiming = setTiming.get(incoming);
    const timing = performedAt || priorTiming === 'read' || incomingTiming === 'read' ? 'read' : priorTiming ?? incomingTiming;
    if (timing) setTiming.set(merged, timing);
    sets.set(incoming.id, merged);
  }
  const snapshot = latest ? read : held;
  const result = { ...snapshot, revision: Math.max(held.revision, read.revision), sets: [...sets.values()] };
  const required = Math.max(requiredSessionRevision(held), requiredSessionRevision(read));
  if (required > result.revision) missingThrough.set(result.sets, required);
  if (snapshot.durationMinutes !== undefined && (required > result.revision || snapshot.revision !== result.revision || snapshot.sets.length !== sets.size
    || snapshot.sets.some(set => sets.get(set.id)?.revision !== set.revision))) delete result.durationMinutes;
  return result;
}

/** Server uniqueness covers every set number, including voided ones, so the next number skips all of them. */
export function nextSetNumber(session: TrainingSession, occurrenceId: string, queued: readonly SetDraft[]): number {
  const used = [...setsOf(session, occurrenceId).map((s) => s.setNumber),
    ...queued.filter((d) => d.occurrenceId === occurrenceId).map((d) => d.setNumber)];
  return used.length ? Math.max(...used) + 1 : 1;
}

export type Totals = { confirmedSets: number; repetitions: number; volumeKg: number };

export type CoveredTotals = {
  confirmedSets: number; repetitions: number | null; volumeKg: number | null; coverage: SourceStatsCoverage;
};

export function sessionTotals(session: WorkoutSession): Totals;
export function sessionTotals(session: SourceWorkoutSession): CoveredTotals;
export function sessionTotals(session: TrainingSession): Totals | CoveredTotals;
export function sessionTotals(session: TrainingSession): Totals | CoveredTotals {
  const confirmed = session.sets.filter(isConfirmed);
  const coverage = { repetitionSets: 0, loadSets: 0, practiceSets: 0 };
  let repetitions = 0, volumeKg = 0;
  for (const set of confirmed) {
    if ('schema' in set) {
      if (set.performance.kind === 'controlled-practice') coverage.practiceSets++;
      else { coverage.repetitionSets++; repetitions += set.performance.reps; }
    } else {
      coverage.repetitionSets++; coverage.loadSets++;
      repetitions += set.reps; volumeKg += set.reps * set.weightKg;
    }
  }
  // A partial sum must not read as complete observed work; zero confirmed sets still has zero totals.
  if ('schema' in session.planSnapshot) return { confirmedSets: confirmed.length,
    repetitions: coverage.practiceSets ? null : repetitions,
    volumeKg: coverage.loadSets < confirmed.length ? null : volumeKg, coverage };
  return { confirmedSets: confirmed.length, repetitions, volumeKg };
}

export const plannedSets = (session: TrainingSession) => session.occurrences.reduce((n, o) =>
  n + ('native' in o.target ? o.target.native.sets : o.target.setTarget), 0);

export function orderedOccurrences(session: WorkoutSession): WorkoutSession['occurrences'];
export function orderedOccurrences(session: SourceWorkoutSession): SourceWorkoutSession['occurrences'];
export function orderedOccurrences(session: TrainingSession): TrainingSession['occurrences'];
export function orderedOccurrences(session: TrainingSession) {
  return [...session.occurrences].sort((a, b) => a.position - b.position);
}

type ExecutionReadonly<T> = T extends object ? { readonly [K in keyof T]: ExecutionReadonly<T[K]> } : T;

export type SourceOccurrenceExecution = Readonly<{
  occurrence: ExecutionReadonly<SourceWorkoutSession['occurrences'][number]>;
  prescribedSets: number;
  observedCounts: Readonly<{ confirmed: number; draft: number; voided: number }>;
  confirmedShortfall: number;
  confirmedExcess: number;
  sets: readonly ExecutionReadonly<SourcePerformedSet>[];
}>;

export type SourceExecution = Readonly<{
  sessionId: string; sessionRevision: number; planId: string; planRevision: number;
  sessionStatus: SourceWorkoutSession['status']; startedAt: string; completedAt: string | null;
  occurrences: readonly SourceOccurrenceExecution[];
}>;

function executionSnapshot<T>(value: T): ExecutionReadonly<T> {
  if (value === null || typeof value !== 'object') return value as ExecutionReadonly<T>;
  const copy = Array.isArray(value) ? value.map(executionSnapshot)
    : Object.fromEntries(Object.entries(value).map(([key, child]) => [key, executionSnapshot(child)]));
  return Object.freeze(copy) as ExecutionReadonly<T>;
}

/** Decoded source readback only: count coverage does not classify an occurrence or acknowledge queued intent. */
export function sourceExecution(session: SourceWorkoutSession): SourceExecution {
  const occurrences = orderedOccurrences(session).map(occurrence => {
    const sets = setsOf(session, occurrence.id);
    const observedCounts = { confirmed: 0, draft: 0, voided: 0 };
    for (const set of sets) observedCounts[set.status]++;
    const prescribedSets = occurrence.target.native.sets;
    return Object.freeze({ occurrence: executionSnapshot(occurrence), prescribedSets,
      observedCounts: Object.freeze(observedCounts),
      confirmedShortfall: Math.max(0, prescribedSets - observedCounts.confirmed),
      confirmedExcess: Math.max(0, observedCounts.confirmed - prescribedSets),
      sets: Object.freeze(sets.map(executionSnapshot)),
    });
  });
  return Object.freeze({ sessionId: session.id, sessionRevision: session.revision,
    planId: session.planId, planRevision: session.planRevision, sessionStatus: session.status,
    startedAt: session.startedAt, completedAt: session.completedAt, occurrences: Object.freeze(occurrences) });
}

/** First history item with status 'active' (G-T3: the most recent unfinished workout). */
export function activeFrom(history: History | null): WorkoutSession | null;
export function activeFrom(history: StoredHistory | null): StoredWorkoutSession | null;
export function activeFrom(history: History | StoredHistory | null): TrainingSession | null;
export function activeFrom(history: History | StoredHistory | null): TrainingSession | null {
  return history?.items.find((s) => s.status === 'active') ?? null;
}

/** The year is left out only while it is this year; after twelve months the same date comes round again. */
export function sessionDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric',
    ...(date.getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }) });
}

const confirmedTimes = (session: TrainingSession) => session.sets.flatMap(set =>
  isConfirmed(set) && setTiming.get(set) !== 'unresolved' ? [Date.parse(set.performedAt ?? set.createdAt)] : []);

/** Latest known activity. Pending timing can only be used to decide whether to check with the server. */
export function lastWorkoutActivity(session: TrainingSession): number {
  return confirmedTimes(session).reduce((latest, at) => at > latest ? at : latest, Date.parse(session.startedAt));
}

export function sessionMinutes(session: TrainingSession): number | null {
  if (session.status !== 'completed' || missingThrough.has(session.sets) || hasUnresolvedSetTiming(session) || !session.sets.some(isConfirmed)) return null;
  if (session.durationMinutes !== undefined) return session.durationMinutes;
  // A finish receipt or an older API has no duration field. Use the same rule as the opted-in read.
  const start = Date.parse(session.startedAt);
  const times = confirmedTimes(session).filter(at => at >= start).sort((a, b) => a - b);
  if (!times.length) return null;
  let previous = start, active = 2 * 60_000;
  for (const at of times) {
    const gap = at - previous;
    if (gap <= 60 * 60_000) active += gap;
    previous = at;
  }
  return Math.round(active / 60_000);
}

export function startedTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}

/** Kept cues in the user's order with hidden ("Not for me") cues excluded, as the Cues screen shows them. */
export function keptCues(prefs: CuePreferences): string[] {
  return cueTexts(prefs, normalizeCues(prefs).order);
}

/** Starred cues, first star first. */
export function starredCues(prefs: CuePreferences): string[] {
  const { order } = normalizeCues(prefs);
  return cueTexts(prefs, (prefs.primary ?? []).filter(id => order.includes(id)));
}

function cueTexts(prefs: CuePreferences, ids: readonly string[]): string[] {
  const byId = new Map(prefs.availableCues.map((c) => [c.id, c.text]));
  return ids.map((id) => byId.get(id)).filter((text): text is string => !!text);
}

export function weekLabel(start: Date): string {
  return start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}
