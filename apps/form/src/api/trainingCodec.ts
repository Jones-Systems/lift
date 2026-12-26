import { isNewerThanApp, isReplyWord, newerThanApp, replyFields, replyItems, sentField } from './replyFields';
import { ApiError } from './transport';
import type {
  PlanItem, NativePrescription, SourcePrescriptionItem, SourceUnknownLoad, SourcePerformance, SourceReportedLoad,
  StoredPlan, SavedSet, StoredSetReceipt, StoredWorkoutSession, StoredHistory, StoredStats,
  SourceStatsMetrics, StoredExerciseStats, SourceStatsCoverage, StatsBucketMetrics, StatsSeries, StatsRecords, StatsRecord,
  ExerciseSeries, ExerciseSeriesPoint, E1rmBasis, MovementGroup, MovementGroupWeek, Trends,
} from './domain';

const invalid = (): never => { throw new Error('invalid_training_value'); };
const has = (row: Record<string, unknown>, key: string): boolean => Object.hasOwn(row, key);
type PlanReadScope = Readonly<{ accountId: string | undefined }>;
function data(value: unknown, scope?: PlanReadScope, ancestors = new Set<object>()): unknown {
  if (value === null || typeof value !== 'object') {
    if (typeof value === 'function' || typeof value === 'symbol' || typeof value === 'bigint') return invalid();
    return value;
  }
  if (ancestors.has(value)) return invalid();
  const array = Array.isArray(value), prototype = Object.getPrototypeOf(value);
  if (array ? prototype !== Array.prototype : prototype !== Object.prototype && prototype !== null) return invalid();
  ancestors.add(value);
  try {
    const descriptors = Object.getOwnPropertyDescriptors(value);
    if (Reflect.ownKeys(descriptors).some(key => typeof key !== 'string')) return invalid();
    for (const descriptor of Object.values(descriptors)) if (!Object.hasOwn(descriptor, 'value')) return invalid();
    if (array) {
      const length = descriptors.length?.value;
      if (!Number.isSafeInteger(length) || length < 0 || Object.keys(descriptors).length !== length + 1) return invalid();
      const result: unknown[] = [];
      for (let i = 0; i < length; i++) {
        const descriptor = descriptors[String(i)];
        if (!descriptor || !descriptor.enumerable) return invalid();
        result.push(data(descriptor.value, scope, ancestors));
      }
      return result;
    }
    const result: Record<string, unknown> = Object.create(null);
    for (const [key, descriptor] of Object.entries(descriptors)) {
      if (!descriptor.enumerable) return invalid();
      // Check even fields a newer plan kind will discard. Only a scoped read can accept an echoed account.
      if (scope && key === 'accountId') {
        if (scope.accountId === undefined || descriptor.value !== scope.accountId) return invalid();
        continue;
      }
      result[key] = data(descriptor.value, scope, ancestors);
    }
    return result;
  } finally { ancestors.delete(value); }
}
/** Reads one object. `others` are fields of its other variants, which are never left out quietly. */
type Read = (value: unknown, required: readonly string[], optional?: readonly string[], others?: readonly string[]) => Record<string, unknown>;
/** Exactly these fields: what the app sends, and the reply that confirms a write. */
const exact: Read = (value, required, optional = []) => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return invalid();
  const row = value as Record<string, unknown>, keys = Object.keys(row);
  if (required.some(key => !has(row, key)) || keys.some(key => !required.includes(key) && !optional.includes(key))) return invalid();
  return row;
};
/** What the app only reads can come from a newer server, so the shared rule leaves out names nobody here has heard of. */
const object: Read = (value, required, optional, others) => replyFields(value, required, { optional, others }) ?? invalid();
function num(value: unknown, min = 0, max = Number.MAX_SAFE_INTEGER, integer = true): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || (integer && !Number.isSafeInteger(value)) || value < min || value > max) return invalid();
  return value;
}
function text(value: unknown, min: number, max: number): string {
  if (typeof value !== 'string' || value.length < min || value.length > max) return invalid();
  return value;
}
function id(value: unknown): string {
  const result = text(value, 1, 80);
  return /^[A-Za-z0-9_-]+$/.test(result) ? result : invalid();
}
function reference(value: unknown): string {
  const result = text(value, 1, 512);
  return result === result.trim() && !/[\u0000-\u001f\u007f]/u.test(result) ? result : invalid();
}
function digest(value: unknown): string {
  const result = text(value, 64, 64);
  return /^[a-f0-9]{64}$/.test(result) ? result : invalid();
}
function nonblank(value: unknown, max: number): string {
  const result = text(value, 1, max);
  return result.trim().length ? result : invalid();
}
function instant(value: unknown): string {
  const result = text(value, 1, Number.MAX_SAFE_INTEGER);
  if (!/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?Z$/.test(result)) return invalid();
  const date = new Date(result);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === result.slice(0, 10) ? result : invalid();
}
function bool(value: unknown): boolean { return typeof value === 'boolean' ? value : invalid(); }
function literal<T extends string>(value: unknown, values: readonly T[]): T {
  if (!values.includes(value as T)) {
    if (!isReplyWord(value)) return invalid();
    throw newerThanApp(new Error('newer_training_value'));
  }
  return value as T;
}
/** A newer kind can omit old fields. Validate the ones it still supplies before marking it newer. */
function variant(value: unknown, kind: string, check: (row: Record<string, unknown>) => void): void {
  const sent = sentField(value, 'kind');
  if (sent === kind) return;
  if (!isReplyWord(sent)) return invalid();
  check(value as Record<string, unknown>);
  throw newerThanApp(new Error('newer_training_value'));
}
function array<T>(value: unknown, parse: (item: unknown) => T, min = 0, max = Number.MAX_SAFE_INTEGER): T[] {
  if (!Array.isArray(value) || value.length < min || value.length > max) return invalid();
  return value.map(parse);
}
function unique<T>(items: T[], key: (item: T) => string): T[] {
  if (new Set(items.map(key)).size !== items.length) return invalid();
  return items;
}
// The fields of a plan item in each of its two formats, and the names an amount of weight goes by.
const SOURCE_ITEM = ['native', 'registeredDomain', 'load'], LEGACY_ITEM = ['exerciseId', 'setTarget', 'repMin', 'repMax', 'targetKg'];
const AMOUNTS = ['value', 'unit', 'kg', 'weightKg', 'targetKg'];
function load(value: unknown, object: Read): SourceUnknownLoad {
  variant(value, 'unspecified', row => {
    for (const key of ['basis', 'unit', 'state', 'reason']) if (has(row, key) && !isReplyWord(row[key])) return invalid();
    if (has(row, 'confirmed')) bool(row.confirmed);
    for (const key of ['kg', 'weightKg', 'targetKg']) if (has(row, key)) num(row[key], 0, 500, false);
    if (has(row, 'value')) {
      const amount = num(row.value, 0, Number.MAX_VALUE, false);
      if (amount * (row.unit === 'lb' ? 0.45359237 : 1) > 500) return invalid();
    }
  });
  const row = object(value, ['kind', 'basis'], [], [...AMOUNTS, 'state', 'confirmed', 'reason']);
  return { kind: literal(row.kind, ['unspecified']), basis: literal(row.basis, ['unknown']) };
}
function native(value: unknown, object: Read): NativePrescription {
  const row = object(value, ['exercise_id', 'movement_pattern', 'role', 'sets', 'rest_seconds'],
    ['rep_range', 'target_rir', 'substituted_for', 'notes'], LEGACY_ITEM);
  const result: NativePrescription = {
    exercise_id: id(row.exercise_id), movement_pattern: nonblank(row.movement_pattern, 200),
    role: nonblank(row.role, 200), sets: num(row.sets, 1, 20), rest_seconds: num(row.rest_seconds, 0, 10800),
  };
  if (has(row, 'rep_range')) {
    const range = array(row.rep_range, value => num(value, 1, 100), 2, 2);
    if (range[0] > range[1]) return invalid();
    result.rep_range = [range[0], range[1]];
  }
  if (has(row, 'target_rir')) result.target_rir = num(row.target_rir, 0, 100);
  if (has(row, 'substituted_for')) result.substituted_for = id(row.substituted_for);
  if (has(row, 'notes')) result.notes = array(row.notes, value => text(value, 0, 4000), 1, 30);
  return result;
}
function registeredDomain(value: unknown, object: Read): SourcePrescriptionItem['registeredDomain'] {
  const domain = object(value, ['exerciseId', 'variantId', 'identity', 'registration', 'recordDigest']);
  const identity = object(domain.identity, ['repository', 'revision', 'path', 'sha256', 'nativeId']);
  const pin = object(domain.registration, ['id', 'revision', 'digest', 'bytes']);
  return {
    exerciseId: id(domain.exerciseId), variantId: reference(domain.variantId), recordDigest: digest(domain.recordDigest),
    identity: { repository: reference(identity.repository), revision: reference(identity.revision), path: reference(identity.path),
      sha256: digest(identity.sha256), nativeId: id(identity.nativeId) },
    registration: { id: reference(pin.id), revision: reference(pin.revision), digest: digest(pin.digest), bytes: num(pin.bytes, 1) },
  };
}
function sourceItem(value: unknown, object: Read): SourcePrescriptionItem {
  const row = object(value, ['id', ...SOURCE_ITEM], [], LEGACY_ITEM);
  const result = { id: id(row.id), native: native(row.native, object), registeredDomain: registeredDomain(row.registeredDomain, object) };
  if (result.native.exercise_id !== result.registeredDomain.identity.nativeId) return invalid();
  return { id: result.id, native: result.native, load: load(row.load, object), registeredDomain: result.registeredDomain };
}
function legacyItem(value: unknown, object: Read): PlanItem {
  const row = object(value, ['id', ...LEGACY_ITEM], [], SOURCE_ITEM);
  const result = { id: id(row.id), exerciseId: id(row.exerciseId), setTarget: num(row.setTarget, 1, 20),
    repMin: num(row.repMin, 1, 100), repMax: num(row.repMax, 1, 100), targetKg: num(row.targetKg, 0, 500, false) };
  return result.repMin <= result.repMax ? result : invalid();
}
// A new variant can change its own fields. Still check its siblings before classifying the whole plan.
function knownVariant<T>(read: () => T): T | undefined {
  try { return read(); }
  catch (error) {
    if (!isNewerThanApp(error)) throw error;
    return undefined;
  }
}
function planOrigin(value: unknown, object: Read) {
  variant(value, 'form-adaptation', row => {
    if (has(row, 'id')) reference(row.id);
    if (has(row, 'revision')) reference(row.revision);
  });
  const row = object(value, ['kind', 'id', 'revision']);
  return { kind: literal(row.kind, ['form-adaptation']), id: reference(row.id), revision: reference(row.revision) };
}
function planDuration(value: unknown, object: Read) {
  variant(value, 'estimated-range', row => {
    const min = has(row, 'minMinutes') ? num(row.minMinutes, 5, 180) : 5;
    if (has(row, 'maxMinutes')) num(row.maxMinutes, min, 180);
    if (has(row, 'minutes')) num(row.minutes, 5, 180);
  });
  const row = object(value, ['kind', 'minMinutes', 'maxMinutes']);
  const minMinutes = num(row.minMinutes, 5, 180), maxMinutes = num(row.maxMinutes, 5, 180);
  if (minMinutes > maxMinutes) return invalid();
  return { kind: literal(row.kind, ['estimated-range']), minMinutes, maxMinutes };
}
function newerPlanItem(value: unknown, object: Read) {
  const row = object(value, ['id'], [...SOURCE_ITEM, ...LEGACY_ITEM]);
  const prescription = has(row, 'native') ? native(row.native, object) : undefined;
  const domain = has(row, 'registeredDomain') ? registeredDomain(row.registeredDomain, object) : undefined;
  if (prescription && domain && prescription.exercise_id !== domain.identity.nativeId) return invalid();
  if (has(row, 'load')) knownVariant(() => load(row.load, object));
  if (has(row, 'exerciseId')) id(row.exerciseId);
  if (has(row, 'setTarget')) num(row.setTarget, 1, 20);
  const min = has(row, 'repMin') ? num(row.repMin, 1, 100) : 1;
  if (has(row, 'repMax')) num(row.repMax, min, 100);
  if (has(row, 'targetKg')) num(row.targetKg, 0, 500, false);
  return id(row.id);
}
function plan(value: unknown, object: Read): StoredPlan {
  const schema = sentField(value, 'schema');
  const planName = (value: unknown) => nonblank(text(value, 1, Number.MAX_SAFE_INTEGER).trim(), 100);
  if (schema !== undefined && schema !== 'form.source-prescription-plan/v1') {
    const version = typeof schema === 'string' && /^form\.source-prescription-plan\/v([1-9]\d*)$/.exec(schema);
    if (!version || !Number.isSafeInteger(Number(version[1]))) return invalid();
    // Only the ID is required across versions. Validate known fields that are still present.
    const row = object(value, ['id', 'schema'], ['archived', 'revision', 'createdAt', 'updatedAt', 'name', 'minutes', 'origin', 'duration', 'items']);
    id(row.id);
    if (has(row, 'archived')) bool(row.archived);
    if (has(row, 'revision')) num(row.revision);
    if (has(row, 'createdAt')) instant(row.createdAt);
    if (has(row, 'updatedAt')) instant(row.updatedAt);
    if (has(row, 'name')) planName(row.name);
    if (has(row, 'minutes')) num(row.minutes, 5, 180);
    if (has(row, 'origin')) knownVariant(() => planOrigin(row.origin, object));
    if (has(row, 'duration')) knownVariant(() => planDuration(row.duration, object));
    if (has(row, 'items')) unique(array(row.items, item => newerPlanItem(item, object), 1, 50), item => item);
    throw newerThanApp(new Error('newer_training_value'));
  }
  const base = ['id', 'revision', 'archived', 'createdAt', 'updatedAt', 'name', 'items'];
  const probe = object(value, base, ['schema', 'origin', 'duration', 'minutes']);
  const source = has(probe, 'schema');
  const row = exact(probe, [...base, ...(source ? ['schema', 'origin', 'duration'] : ['minutes'])]);
  const metadata = { id: id(row.id), revision: num(row.revision), archived: bool(row.archived),
    createdAt: instant(row.createdAt), updatedAt: instant(row.updatedAt), name: planName(row.name) };
  if (!source) return { ...metadata, minutes: num(row.minutes, 5, 180), items: unique(array(row.items, item => legacyItem(item, object), 1, 50), item => item.id) };
  const origin = knownVariant(() => planOrigin(row.origin, object));
  const duration = knownVariant(() => planDuration(row.duration, object));
  const sent = unique(array(row.items, item => item, 1, 50), item => id(sentField(item, 'id')));
  const items = sent.map(item => knownVariant(() => sourceItem(item, object)));
  if (!origin || !duration || !items.every(item => item !== undefined)) throw newerThanApp(new Error('newer_training_value'));
  return { ...metadata, schema: literal(row.schema, ['form.source-prescription-plan/v1']), origin, duration, items };
}
function reportedLoad(value: unknown, object: Read): SourceReportedLoad {
  const probe = object(value, ['state'], ['value', 'unit', 'basis', 'confirmed', 'reason'], [...AMOUNTS, 'kind']);
  if (probe.state === 'knownValue') {
    const row = exact(probe, ['state', 'value', 'unit', 'basis']);
    const unit = literal(row.unit, ['kg', 'lb']), value = num(row.value, 0, Number.MAX_VALUE, false);
    if (value * (unit === 'lb' ? 0.45359237 : 1) > 500) return invalid();
    return Object.freeze({ state: 'knownValue', value, unit,
      basis: literal(row.basis, ['total', 'perImplement', 'perSide', 'assistance']) });
  }
  if (probe.state === 'unknown') {
    const row = exact(probe, ['state', 'confirmed']);
    if (row.confirmed !== true) return invalid();
    return Object.freeze({ state: 'unknown', confirmed: true });
  }
  const row = exact(probe, ['state', 'reason']);
  return Object.freeze({ state: literal(row.state, ['notApplicable']), reason: literal(row.reason, ['bodyweight', 'unloaded', 'timedActivity']) });
}
function performance(value: unknown, object: Read): SourcePerformance {
  const probe = object(value, ['schema', 'kind', 'load'], ['reps'], AMOUNTS);
  const schema = literal(probe.schema, ['form.source-performance/v1', 'form.source-performance/v2']);
  const repetitions = probe.kind === 'repetitions';
  exact(probe, repetitions ? ['schema', 'kind', 'load', 'reps'] : ['schema', 'kind', 'load']);
  if (schema === 'form.source-performance/v1') {
    const unknownLoad = Object.freeze(load(probe.load, object));
    return repetitions ? Object.freeze({ schema, kind: 'repetitions', load: unknownLoad, reps: num(probe.reps, 0, 100) })
      : Object.freeze({ schema, kind: literal(probe.kind, ['controlled-practice']), load: unknownLoad });
  }
  const captured = reportedLoad(probe.load, object);
  return repetitions ? Object.freeze({ schema, kind: 'repetitions', load: captured, reps: num(probe.reps, 0, 100) })
    : Object.freeze({ schema, kind: literal(probe.kind, ['controlled-practice']), load: captured });
}
function set(value: unknown, object: Read, includeTiming = false): SavedSet {
  const base = ['id', 'occurrenceId', 'setNumber', 'revision', 'status', 'createdAt', 'updatedAt'];
  const timing = includeTiming ? ['performedAt'] : [];
  const probe = object(value, base, ['schema', 'performance', 'reps', 'weightKg', ...timing]), source = has(probe, 'schema');
  const row = exact(probe, [...base, ...(source ? ['schema', 'performance'] : ['reps', 'weightKg'])], timing);
  const metadata = { id: id(row.id), occurrenceId: id(row.occurrenceId), setNumber: num(row.setNumber, 1, 100), revision: num(row.revision),
    ...(has(row, 'performedAt') ? { performedAt: instant(row.performedAt) } : {}),
    status: literal(row.status, ['draft', 'confirmed', 'voided']), createdAt: instant(row.createdAt), updatedAt: instant(row.updatedAt) };
  if (source) {
    const schema = literal(row.schema, ['form.source-performed-set/v1', 'form.source-performed-set/v2']), parsed = performance(row.performance, object);
    if (schema !== (parsed.schema === 'form.source-performance/v1' ? 'form.source-performed-set/v1' : 'form.source-performed-set/v2')) return invalid();
    if (metadata.status === 'confirmed' && parsed.kind === 'repetitions' && parsed.reps === 0) return invalid();
    return parsed.schema === 'form.source-performance/v1'
      ? Object.freeze({ ...metadata, schema: 'form.source-performed-set/v1', performance: parsed })
      : Object.freeze({ ...metadata, schema: 'form.source-performed-set/v2', performance: parsed });
  }
  const reps = num(row.reps, 0, 100);
  if (metadata.status === 'confirmed' && reps === 0) return invalid();
  return { ...metadata, reps, weightKg: num(row.weightKg, 0, 500, false) };
}
function session(value: unknown, object: Read, read: { timing?: boolean; duration?: boolean } = {}): StoredWorkoutSession {
  const row = object(value, ['id', 'planId', 'planRevision', 'revision', 'status', 'planSnapshot', 'occurrences', 'sets', 'startedAt', 'completedAt'],
    read.duration ? ['durationMinutes'] : []);
  const snapshot = plan(row.planSnapshot, object);
  const metadata = { id: id(row.id), planId: id(row.planId), planRevision: num(row.planRevision), revision: num(row.revision),
    status: literal(row.status, ['active', 'completed']), startedAt: instant(row.startedAt), completedAt: row.completedAt === null ? null : instant(row.completedAt),
    ...(has(row, 'durationMinutes') ? { durationMinutes: row.durationMinutes === null ? null : num(row.durationMinutes, 2) } : {}) };
  if (metadata.planId !== snapshot.id || metadata.planRevision !== snapshot.revision ||
    (metadata.status === 'active') !== (metadata.completedAt === null) || metadata.status === 'active' && has(row, 'durationMinutes')) return invalid();
  const rows = array(row.occurrences, value => object(value, ['id', 'itemId', 'exerciseId', 'position', 'target']), snapshot.items.length, snapshot.items.length);
  const occurrence = (entry: Record<string, unknown>, index: number) => {
    const result = { id: id(entry.id), itemId: id(entry.itemId), exerciseId: id(entry.exerciseId), position: num(entry.position) };
    if (result.position !== index || result.itemId !== snapshot.items[index].id) return invalid();
    return result;
  };
  const sets = unique(array(row.sets, item => set(item, object, read.timing)), item => item.id);
  unique(sets, item => item.occurrenceId + ':' + item.setNumber);
  if ('schema' in snapshot) {
    const occurrences = unique(rows.map((entry, index) => {
      const target = sourceItem(entry.target, object), result = { ...occurrence(entry, index), target };
      if (result.itemId !== target.id || result.exerciseId !== target.registeredDomain.exerciseId ||
        JSON.stringify(target) !== JSON.stringify(snapshot.items[index])) return invalid();
      return result;
    }), item => item.id);
    const sourceSets = sets.map(item => {
      if (!('schema' in item)) return invalid();
      const target = occurrences.find(occurrence => occurrence.id === item.occurrenceId)?.target;
      if (!target || item.performance.kind !== (target.native.rep_range === undefined ? 'controlled-practice' : 'repetitions')) return invalid();
      return item;
    });
    return { ...metadata, planSnapshot: snapshot, occurrences, sets: sourceSets };
  }
  const occurrences = unique(rows.map((entry, index) => {
    const target = legacyItem(entry.target, object), result = { ...occurrence(entry, index), target };
    if (result.itemId !== target.id || result.exerciseId !== target.exerciseId || JSON.stringify(target) !== JSON.stringify(snapshot.items[index])) return invalid();
    return result;
  }), item => item.id);
  const legacySets = sets.map(item => {
    if ('schema' in item || !occurrences.some(occurrence => occurrence.id === item.occurrenceId)) return invalid();
    return item;
  });
  return { ...metadata, planSnapshot: snapshot, occurrences, sets: legacySets };
}
function sourceMetrics(row: Record<string, unknown>): SourceStatsMetrics {
  const confirmedSets = num(row.confirmedSets, 1), coverage = object(row.coverage, ['repetitionSets', 'loadSets', 'practiceSets']);
  const counts = { repetitionSets: num(coverage.repetitionSets, 0, confirmedSets), loadSets: num(coverage.loadSets, 0, confirmedSets), practiceSets: num(coverage.practiceSets, 0, confirmedSets) };
  if (counts.repetitionSets + counts.practiceSets !== confirmedSets || counts.loadSets > counts.repetitionSets || counts.loadSets >= confirmedSets ||
    row.volumeKg !== null || row.maxWeightKg !== null) return invalid();
  const repetitions = counts.practiceSets === 0 ? num(row.repetitions, confirmedSets, confirmedSets * 100) : row.repetitions === null ? null : invalid();
  return { confirmedSets, repetitions, volumeKg: null, maxWeightKg: null, coverage: counts };
}
function exerciseStats(value: unknown): StoredExerciseStats {
  const row = object(value, ['exerciseId', 'confirmedSets', 'repetitions', 'volumeKg', 'maxWeightKg'], ['coverage']);
  const exerciseId = id(row.exerciseId);
  if (has(row, 'coverage')) return { exerciseId, ...sourceMetrics(row) };
  const confirmedSets = num(row.confirmedSets, 1);
  return { exerciseId, confirmedSets, repetitions: num(row.repetitions, confirmedSets, confirmedSets * 100),
    volumeKg: num(row.volumeKg, 0, confirmedSets * 50000, false), maxWeightKg: num(row.maxWeightKg, 0, 500, false) };
}
function stats(value: unknown): StoredStats {
  const base = ['confirmedSets', 'repetitions', 'volumeKg', 'completedSessions', 'byExercise', 'units', 'includesActiveConfirmedSets'];
  const probe = object(value, base, ['maxWeightKg', 'coverage']), source = has(probe, 'coverage');
  const row = exact(probe, [...base, ...(source ? ['maxWeightKg', 'coverage'] : [])]);
  const units = object(row.units, ['load', 'volume']);
  if (row.includesActiveConfirmedSets !== true) return invalid();
  const byExercise = unique(array(row.byExercise, exerciseStats), item => item.exerciseId);
  const common = { completedSessions: num(row.completedSessions), units: { load: literal(units.load, ['kg']), volume: literal(units.volume, ['kg-repetitions']) }, includesActiveConfirmedSets: true };
  const confirmedSets = num(row.confirmedSets);
  if (byExercise.reduce((sum, item) => sum + item.confirmedSets, 0) !== confirmedSets) return invalid();
  if (source) {
    const metrics = sourceMetrics(row);
    const sums = byExercise.reduce((sum, item) => {
      const coverage = 'coverage' in item ? item.coverage : { repetitionSets: item.confirmedSets, loadSets: item.confirmedSets, practiceSets: 0 };
      return { repetitionSets: sum.repetitionSets + coverage.repetitionSets, loadSets: sum.loadSets + coverage.loadSets, practiceSets: sum.practiceSets + coverage.practiceSets };
    }, { repetitionSets: 0, loadSets: 0, practiceSets: 0 });
    if (!byExercise.some(item => 'coverage' in item) || JSON.stringify(sums) !== JSON.stringify(metrics.coverage) ||
      (metrics.repetitions !== null && byExercise.reduce((sum, item) => sum + (item.repetitions ?? 0), 0) !== metrics.repetitions)) return invalid();
    return { ...common, ...metrics, byExercise };
  }
  const legacy = byExercise.map(item => 'coverage' in item ? invalid() : item);
  const repetitions = num(row.repetitions, confirmedSets, confirmedSets * 100), volumeKg = num(row.volumeKg, 0, confirmedSets * 50000, false);
  if (legacy.reduce((sum, item) => sum + item.repetitions, 0) !== repetitions) return invalid();
  return { ...common, confirmedSets, repetitions, volumeKg, byExercise: legacy };
}
function civilDate(value: unknown): string {
  const result = text(value, 10, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(result) || new Date(`${result}T00:00:00Z`).toISOString().slice(0, 10) !== result) return invalid();
  return result;
}
const nullable = <T>(value: unknown, parse: (value: unknown) => T): T | null => value === null ? null : parse(value);
const kg = (value: unknown, max = 500) => num(value, 0, max, false);
function statsCoverage(value: unknown, confirmedSets: number): SourceStatsCoverage {
  const row = object(value, ['repetitionSets', 'loadSets', 'practiceSets']);
  const result = { repetitionSets: num(row.repetitionSets, 0, confirmedSets), loadSets: num(row.loadSets, 0, confirmedSets), practiceSets: num(row.practiceSets, 0, confirmedSets) };
  return result.loadSets > result.repetitionSets ? invalid() : result;
}
/** Bucket metrics: without `coverage` every set has reps and load; with it, missing figures are null. */
function bucketMetrics(row: Record<string, unknown>): StatsBucketMetrics {
  const confirmedSets = num(row.confirmedSets);
  if (!has(row, 'coverage')) return { confirmedSets, repetitions: num(row.repetitions, confirmedSets, confirmedSets * 100),
    volumeKg: kg(row.volumeKg, confirmedSets * 50000) };
  const coverage = statsCoverage(row.coverage, confirmedSets);
  const repetitions = coverage.repetitionSets === confirmedSets ? num(row.repetitions, confirmedSets, confirmedSets * 100) : row.repetitions === null ? null : invalid();
  const volumeKg = coverage.loadSets === confirmedSets ? kg(row.volumeKg, confirmedSets * 50000) : row.volumeKg === null ? null : invalid();
  return { confirmedSets, repetitions, volumeKg, coverage };
}
function e1rmBasis(value: unknown): E1rmBasis {
  const row = object(value, ['formula', 'maxReps', 'label']);
  return { formula: literal(row.formula, ['epley']), maxReps: num(row.maxReps, 1, 100), label: literal(row.label, ['estimated']) };
}
function statsSeries(value: unknown): StatsSeries {
  const row = object(value, ['bucket', 'items', 'streak', 'allTime', 'units', 'includesActiveConfirmedSets']);
  const units = object(row.units, ['load', 'volume']), streak = object(row.streak, ['weeks', 'activeThisWeek']);
  if (row.includesActiveConfirmedSets !== true || typeof streak.activeThisWeek !== 'boolean') return invalid();
  const items = unique(array(row.items, item => {
    const entry = object(item, ['start', 'completedSessions', 'confirmedSets', 'repetitions', 'volumeKg'], ['coverage']);
    return { start: civilDate(entry.start), completedSessions: num(entry.completedSessions), ...bucketMetrics(entry) };
  }, 1, 104), item => item.start);
  if (items.some((item, index) => index > 0 && item.start <= items[index - 1]!.start)) return invalid();
  const allTime = object(row.allTime, ['completedSessions', 'confirmedSets', 'repetitions', 'volumeKg'], ['coverage']);
  return { bucket: literal(row.bucket, ['week', 'month', 'year']), items,
    streak: { weeks: num(streak.weeks), activeThisWeek: streak.activeThisWeek },
    allTime: { completedSessions: num(allTime.completedSessions), ...bucketMetrics(allTime) },
    units: { load: literal(units.load, ['kg']), volume: literal(units.volume, ['kg-repetitions']) }, includesActiveConfirmedSets: true };
}
function statsRecord(value: unknown): StatsRecord {
  const setId = id(sentField(value, 'setId'));
  const kind = sentField(value, 'kind');
  if (kind !== 'weight' && kind !== 'e1rm') {
    const row = object(value, ['kind', 'setId'], ['exerciseId', 'date', 'sessionId', 'weightKg', 'reps', 'e1rmKg', 'previousKg']);
    if (has(row, 'exerciseId')) id(row.exerciseId);
    if (has(row, 'sessionId')) id(row.sessionId);
    if (has(row, 'date')) civilDate(row.date);
    if (has(row, 'weightKg')) kg(row.weightKg);
    if (has(row, 'reps')) num(row.reps, 1, 100);
    for (const key of ['e1rmKg', 'previousKg']) if (has(row, key)) nullable(row[key], item => kg(item, 5000));
    literal(kind, ['weight', 'e1rm']);
  }
  const row = object(value, ['exerciseId', 'date', 'sessionId', 'setId', 'kind', 'weightKg', 'reps', 'e1rmKg', 'previousKg']);
  return { exerciseId: id(row.exerciseId), date: civilDate(row.date), sessionId: id(row.sessionId), setId,
    kind: literal(row.kind, ['weight', 'e1rm']), weightKg: kg(row.weightKg), reps: num(row.reps, 1, 100),
    e1rmKg: nullable(row.e1rmKg, value => kg(value, 5000)), previousKg: nullable(row.previousKg, value => kg(value, 5000)) };
}
function statsRecords(value: unknown): StatsRecords {
  const row = object(value, ['items', 'hasMore', 'e1rm'], ['coverage']);
  const { items, newer } = replyItems('record', array(row.items, item => item, 0, 500), statsRecord, { id: 'setId', keep: ['kind'] });
  unique([...items.map(item => `${item.setId}:${item.kind}`), ...newer.map(item => `${item.id}:${String(item.kind)}`)], item => item);
  return { items, ...(newer.length ? { newer: newer.length } : {}), hasMore: bool(row.hasMore), e1rm: e1rmBasis(row.e1rm),
    ...(has(row, 'coverage') ? { coverage: statsCoverage(row.coverage, Number.MAX_SAFE_INTEGER) } : {}) };
}
const bestSet = (row: Record<string, unknown>) => ({ setId: id(row.setId), date: civilDate(row.date), reps: num(row.reps, 1, 100) });
const BEST_LOAD = ['setId', 'date', 'reps', 'weightKg', 'isRecord'];
function bestLoad(row: Record<string, unknown>) {
  const weightKg = kg(row.weightKg);
  return weightKg > 0 ? { ...bestSet(row), weightKg, isRecord: bool(row.isRecord) } : invalid();
}
function exerciseSeriesPoint(value: unknown): ExerciseSeriesPoint {
  const row = object(value, ['date', 'sessionId', 'status', 'confirmedSets', 'heaviest', 'e1rm', 'volumeKg', 'mostReps'], ['coverage']);
  const confirmedSets = num(row.confirmedSets, 1);
  return { date: civilDate(row.date), sessionId: id(row.sessionId), status: literal(row.status, ['active', 'completed']), confirmedSets,
    heaviest: nullable(row.heaviest, value => bestLoad(object(value, BEST_LOAD))),
    e1rm: nullable(row.e1rm, value => { const best = object(value, [...BEST_LOAD, 'e1rmKg']); return { ...bestLoad(best), e1rmKg: kg(best.e1rmKg, 5000) }; }),
    mostReps: nullable(row.mostReps, value => { const best = object(value, ['setId', 'date', 'reps', 'measuredLoad']); return { ...bestSet(best), measuredLoad: bool(best.measuredLoad) }; }),
    volumeKg: nullable(row.volumeKg, value => kg(value, confirmedSets * 50000)),
    ...(has(row, 'coverage') ? { coverage: statsCoverage(row.coverage, confirmedSets) } : {}) };
}
const setCounts = (value: unknown) => unique(array(value, item => {
  const entry = object(item, ['exerciseId', 'confirmedSets']);
  return { exerciseId: id(entry.exerciseId), confirmedSets: num(entry.confirmedSets, 1) };
}), item => item.exerciseId);
const movementGroupNames: readonly MovementGroup[] = ['quads', 'glutes', 'hamstrings', 'chest', 'shoulders', 'triceps', 'back', 'biceps', 'calves'];
function movementGroupWeek(value: unknown): MovementGroupWeek {
  const row = object(value, ['week', 'basis', 'typicalRange', 'items', 'unmapped']);
  const range = object(row.typicalRange, ['min', 'max']), min = num(range.min, 0, 100), max = num(range.max, 1, 100);
  if (min > max) return invalid();
  const sent = unique(array(row.items, item => {
    const entry = object(item, ['group', 'confirmedSets', 'status', 'intensity']);
    return { group: nonblank(entry.group, 200), confirmedSets: num(entry.confirmedSets), status: literal(entry.status, ['below', 'within', 'above']),
      intensity: num(entry.intensity, 0, 1, false) };
  }, 0, 50), item => item.group);
  const known = (item: typeof sent[number]): item is typeof item & { group: MovementGroup } => (movementGroupNames as readonly string[]).includes(item.group);
  return { week: civilDate(row.week), basis: literal(row.basis, ['movement_pattern_default']),
    typicalRange: { min, max }, items: sent.filter(known), unmapped: setCounts(row.unmapped),
    ...(sent.some(item => !known(item) && item.confirmedSets > 0) ? { moreGroups: true as const } : {}) };
}
function decode<T>(value: unknown, parse: (value: unknown) => T, scope?: PlanReadScope): T {
  try { return parse(data(value, scope)); }
  catch (cause) {
    const error = new ApiError(0, 'training_response_invalid', 'The training response could not be verified. Keep the original command before retrying.', true);
    throw isNewerThanApp(cause) ? newerThanApp(error) : error;
  }
}
export const decodeSourcePerformance = (value: unknown): SourcePerformance => decode(value, value => performance(value, exact));
export const decodePlan = (value: unknown): StoredPlan => decode(value, value => plan(value, exact));
export const decodeWorkoutSession = (value: unknown): StoredWorkoutSession => decode(value, value => session(value, exact));
export const decodePerformedSet = (value: unknown, from?: 'history'): SavedSet => decode(value, value => set(value, exact, from === 'history'));
export const decodeSetReceipt = (value: unknown): StoredSetReceipt => decode(value, value => {
  const row = exact(value, ['set', 'sessionRevision']);
  return { set: set(row.set, exact), sessionRevision: num(row.sessionRevision) };
});
/** A saved plan or workout that is only read, never the reply that confirms a change to it. */
export const readPlan = (value: unknown, accountId?: string): StoredPlan => decode(value, value => plan(value, object), { accountId });
export const readWorkoutSession = (value: unknown, read?: { timing?: boolean; duration?: boolean }): StoredWorkoutSession =>
  decode(value, value => session(value, object, read));
export const decodeHistory = (value: unknown, duration = false): StoredHistory => decode(value, value => {
  const row = object(value, ['items', 'nextBefore']);
  const nextBefore = row.nextBefore === null ? null : text(row.nextBefore, 1, 512);
  if (nextBefore !== null && !/^[A-Za-z0-9_-]+$/.test(nextBefore)) return invalid();
  return { items: unique(array(row.items, item => session(item, object, { timing: true, duration })), item => item.id), nextBefore };
});
export const decodeStats = (value: unknown): StoredStats => decode(value, stats);
export const decodeTrends = (value: unknown): Trends => decode(value, value => {
  const row = object(value, ['zone', 'today', 'series', 'records', 'groups', 'exercises', 'exercise']);
  return { zone: text(row.zone, 1, 100), today: civilDate(row.today), series: statsSeries(row.series), records: statsRecords(row.records),
    groups: movementGroupWeek(row.groups), exercises: setCounts(row.exercises), exercise: nullable(row.exercise, value => {
      const lift = object(value, ['exerciseId', 'items', 'e1rm']);
      return { exerciseId: id(lift.exerciseId), items: unique(array(lift.items, exerciseSeriesPoint, 0, 60), item => item.sessionId), e1rm: e1rmBasis(lift.e1rm) };
    }) };
});
