// Account-scoped movement reviews and history. New saves keep unscored review fields. The legacy formats still
// carry earlier measurements, coaching and bar paths. Video, photos, frames and pose landmarks never cross this boundary.
import { isNewerThanApp, isReplyWord, newerThanApp, replyFields, replyItems, sentField } from './replyFields';
import { ApiError } from './transport';
import { movementClaimApproved } from '../pose/approvedClaims';

export const MOVEMENT_ASSESSMENT_SCHEMA_VERSION = 1 as const;
export const MOVEMENT_CAPABILITIES_SCHEMA = 'form.movement-capabilities/v1' as const;
export const MOVEMENT_HISTORY_SCHEMA = 'form.movement-history/v2' as const;
export const MOVEMENT_EXERCISE_KINDS = ['squat', 'hack_squat', 'rdl', 'deadlift', 'bench_press', 'overhead_press'] as const;
export const MOVEMENT_LIMITS = Object.freeze({ reps: 50, barPathPoints: 120, strengths: 8, issues: 12, listMax: 200,
  aspectRatio: Object.freeze([0.2, 5] as const) });

export type MovementExerciseKind = typeof MOVEMENT_EXERCISE_KINDS[number];
export type MovementCaptureMode = 'post_clip' | 'live';
export type MovementRepStatus = 'pass' | 'warn' | 'issue';
export type MovementSeverity = 'low' | 'medium' | 'high';

export interface MovementCaptureProtocol {
  cameraView: 'side' | 'oblique_45';
  fps: number;
  trackerMode: 'pose_only' | 'pose_and_plate';
  plateCalibrated: boolean;
  /** Present exactly when the plate is calibrated. */
  plateDiameterMm: number | null;
  protocolFingerprint: string;
  /** Width over height of the filmed picture. Absent on checks saved before it was kept. */
  aspectRatio?: number;
}
export interface MovementSummary {
  repCount: number;
  /** Present when the set continues beyond the first 50 detailed reps. */
  totalRepCount?: number;
  validFrameRatio: number;
  avgBottomKneeAngleDeg: number | null;
  avgBottomElbowAngleDeg?: number | null;
  avgBottomThighAngleDeg: number | null;
  avgTorsoLeanDeg: number | null;
  avgEccentricSec: number | null;
  avgConcentricSec: number | null;
  maxHorizontalDriftPct: number | null;
  /** Centimetres and metres per second exist only when `captureProtocol.plateCalibrated` is true. */
  maxHorizontalDriftCm: number | null;
  meanConcentricVelocityMs: number | null;
  velocityLossPct: number | null;
}
export interface MovementRep {
  repIndex: number;
  bottomKneeAngleDeg: number | null;
  bottomElbowAngleDeg?: number | null;
  bottomThighAngleDeg: number | null;
  torsoLeanDeg: number | null;
  eccentricSec: number | null;
  pauseSec: number | null;
  concentricSec: number | null;
  horizontalDriftPct: number | null;
  horizontalDriftCm: number | null;
  meanVelocityMs: number | null;
  status: MovementRepStatus;
}
/** One downsampled point of the bar path, normalized to the capture frame (0 to 1, clamp before saving). */
export interface MovementBarPathPoint { x: number; y: number; phase: 'eccentric' | 'concentric'; repIndex: number }
export interface MovementIssue { code: string; severity: MovementSeverity; title: string; cue: string; reps?: number[] }
export interface MovementCritique { strengths: string[]; issues: MovementIssue[]; proportionAdjusted: boolean }
export interface MovementCapabilityScores {
  depthConsistency: number | null; tempoControl: number | null; barPathEfficiency: number | null;
  romScore: number | null; overallScore: number;
}
export interface MovementAssessmentInput {
  schemaVersion: typeof MOVEMENT_ASSESSMENT_SCHEMA_VERSION;
  exerciseKind: MovementExerciseKind;
  exerciseLabel?: string;
  workoutSessionId?: string;
  exerciseOccurrenceId?: string;
  setId?: string;
  setRevision?: number;
  bodyScanId?: string;
  captureMode: MovementCaptureMode;
  captureProtocol: MovementCaptureProtocol;
  summary: MovementSummary;
  reps: MovementRep[];
  barPathSummary?: MovementBarPathPoint[];
  critique: MovementCritique;
  capability: MovementCapabilityScores;
}
type RecordIdentity = { id: string; accountId: string; createdAt: string };
export type ScoredMovementAssessmentRecord = Readonly<MovementAssessmentInput & RecordIdentity>;
export type UnscoredReviewV2 = {
  schemaVersion: 2;
  kind: 'unscored';
  exerciseKind: MovementExerciseKind;
  captureMode: MovementCaptureMode;
  workoutSessionId?: string;
  exerciseOccurrenceId?: string;
  setId?: string;
  setRevision?: number;
  confirmedRepCount: number | null;
};
export type UnscoredReviewRecord = Readonly<UnscoredReviewV2 & RecordIdentity>;
export type MovementAssessmentRecord = ScoredMovementAssessmentRecord | UnscoredReviewRecord;

export type MovementTrendStatus = 'no_data' | 'insufficient_history' | 'trend';
export interface MovementMetricTrend {
  status: MovementTrendStatus; sampleCount: number; latest: number | null; baseline: number | null;
  deltaFromBaseline: number | null; recentDelta: number | null;
  direction: 'up' | 'down' | 'flat' | null;
  /** 'unrated' for measures with no better or worse direction, such as tempo and velocity. */
  assessment: 'improving' | 'declining' | 'steady' | 'unrated' | null;
}
export type MovementVelocityTrend = MovementMetricTrend | { status: 'uncalibrated'; sampleCount: 0 };
export interface MovementFault { code: string; title: string; severity: MovementSeverity; occurrences: number; lastSeenAt: string }
export const MOVEMENT_TREND_METRICS = ['overallScore', 'depthConsistency', 'tempoControl', 'barPathEfficiency',
  'avgEccentricSec', 'maxHorizontalDriftPct'] as const;
export type MovementTrendMetric = typeof MOVEMENT_TREND_METRICS[number];
export interface MovementCohort {
  protocolFingerprint: string;
  /** The cohort holding the newest assessment. Others are history under a different protocol. */
  isCurrent: boolean;
  cameraView: MovementCaptureProtocol['cameraView']; trackerMode: MovementCaptureProtocol['trackerMode'];
  plateCalibrated: boolean; plateDiameterMm: number | null; fps: number;
  assessmentCount: number; captureModes: { post_clip: number; live: number };
  firstAt: string; lastAt: string; latestAssessmentId: string;
  metrics: Record<MovementTrendMetric, MovementMetricTrend>;
  velocity: MovementVelocityTrend;
  faults: {
    counts: { recurring: number; resolved: number; new: number };
    recurring: MovementFault[]; resolved: MovementFault[]; new: MovementFault[];
  };
}
export interface MovementExerciseCapability {
  exerciseKind: MovementExerciseKind; assessmentCount: number; latestAt: string;
  /** `protocol_changed` means older assessments used another protocol and are reported, never compared. */
  comparability: {
    status: 'single_protocol' | 'protocol_changed'; currentProtocolFingerprint: string;
    comparableAssessmentCount: number; excludedAssessmentCount: number;
  };
  cohorts: MovementCohort[];
}
export interface MovementCapabilities {
  schema: typeof MOVEMENT_CAPABILITIES_SCHEMA; generatedAt: string;
  window: { assessmentCount: number; limit: number; truncated: boolean };
  exercises: MovementExerciseCapability[];
  /** Lifts only a newer app can show. */
  newer?: readonly string[];
}
export type MovementHistory = Pick<MovementCapabilities, 'window' | 'newer'> & {
  unscoredSave: boolean;
  exercises: readonly (Pick<MovementExerciseCapability, 'exerciseKind' | 'assessmentCount' | 'latestAt'> & { protocolChanged: boolean })[];
};

export interface MovementListFilters { exerciseKind?: MovementExerciseKind; workoutSessionId?: string; limit?: number }
export type MovementAssessmentRequest = (path: string, method?: string, body?: unknown, key?: string) => Promise<unknown>;
/** `newer` names the saved checks only a newer app can show, with the set and movement they say they are about. */
export type MovementAssessmentList = Readonly<{ items: readonly MovementAssessmentRecord[];
  newer?: readonly Readonly<{ id: string; setId?: unknown; exerciseOccurrenceId?: unknown }>[] }>;
export interface MovementAssessmentStore {
  readonly identities: AssessmentIdentities;
  saveMovementAssessment(input: MovementAssessmentInput | UnscoredReviewV2, key: string): Promise<MovementAssessmentRecord>;
  listMovementAssessments(filters?: MovementListFilters, resolution?: 'afterMerge'): Promise<MovementAssessmentList>;
  getMovementAssessment(id: string): Promise<MovementAssessmentRecord>;
  deleteMovementAssessment(id: string, key: string, expected?: MovementAssessmentRecord): Promise<void>;
  getMovementCapabilities(filters?: { exerciseKind?: MovementExerciseKind }): Promise<MovementCapabilities>;
  getMovementHistory(): Promise<MovementHistory>;
}

export class AssessmentConflict extends ApiError {
  constructor(readonly ids: readonly string[]) {
    super(502, 'invalid_response', 'Conflicting form check IDs.');
  }
}

type AssessmentIdentity = { state: 'newer' | 'conflict' }
  | { state: 'readable'; fingerprint: string };
type IdentitySnapshot = ReadonlyMap<string, AssessmentIdentity>;
type UnscoredSaveAttempt = {
  submitted: string;
  beforePost?: IdentitySnapshot;
  inFlight?: Promise<MovementAssessmentRecord>;
};

// The decoder constructs frozen records in a fixed field order, independent of wire order.
const fingerprint = (record: MovementAssessmentRecord) => JSON.stringify(record);
export function matchesAssessment(identities: IdentitySnapshot, record: MovementAssessmentRecord) {
  const known = identities.get(record.id);
  return known?.state === 'readable' && known.fingerprint === fingerprint(record);
}

/** Shared by the lists and any reviews still open in this sign-in. A save receipt cannot clear a disputed ID. */
export class AssessmentIdentities {
  private known = new Map<string, AssessmentIdentity>();
  private readonly listeners = new Set<() => void>();
  snapshot = (): IdentitySnapshot => this.known;
  subscribe = (notify: () => void) => {
    this.listeners.add(notify);
    return () => { this.listeners.delete(notify); };
  };
  private publish(next: typeof this.known) {
    this.known = next;
    this.listeners.forEach(notify => notify());
  }
  quarantine(ids: readonly string[]) {
    const next = new Map(this.known);
    for (const id of ids) next.set(id, { state: 'conflict' });
    this.publish(next);
  }
  /** Every validated page can restrict an ID, even if another page or the capabilities request fails. */
  observe({ items, newer = [] }: MovementAssessmentList, before?: IdentitySnapshot) {
    const next = new Map(this.known);
    for (const item of items) {
      const prior = next.get(item.id);
      if (!prior || (prior.state !== 'readable' && before?.get(item.id) === prior)) {
        next.set(item.id, { state: 'readable', fingerprint: fingerprint(item) });
      } else if (prior.state === 'readable' && !matchesAssessment(next, item)) next.set(item.id, { state: 'conflict' });
    }
    for (const { id } of newer) next.set(id, { state: next.get(id)?.state === 'conflict' ? 'conflict' : 'newer' });
    if (newer.length || items.some(({ id }) => next.get(id) !== this.known.get(id))) this.publish(next);
  }
  /** Only a complete, current read started after the last restriction can verify the exact record it saw. */
  accept(before: IdentitySnapshot, list: MovementAssessmentList) {
    this.observe(list, before);
  }
  receipt(record: MovementAssessmentRecord, beforePost?: IdentitySnapshot) {
    const preexisting = beforePost?.has(record.id);
    if (beforePost && !preexisting && matchesAssessment(this.known, record)) return;
    // A clean read can verify an existing record for deletion, but a new save cannot claim its ID.
    if (preexisting || this.known.has(record.id)) {
      this.quarantine([record.id]);
      throw new AssessmentConflict([record.id]);
    }
    this.observe({ items: [record] });
  }
}

function sentAssessmentId(item: unknown) {
  const id = sentField(item, 'id');
  return typeof id === 'string' && /^[A-Za-z0-9-]{1,64}$/.test(id) ? id : undefined;
}

export function checkAssessmentIds(items: readonly unknown[]) {
  const seen = new Set<string>(), conflicts = new Set<string>();
  for (const item of items) {
    const id = sentAssessmentId(item);
    if (!id) continue;
    if (seen.has(id)) conflicts.add(id);
    seen.add(id);
  }
  if (conflicts.size) throw new AssessmentConflict([...conflicts]);
}

const invalid = () => new ApiError(502, 'invalid_response', 'The saved movement assessment could not be read.');
const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
function fields(value: unknown, required: readonly string[], rule?: Parameters<typeof replyFields>[2]): Record<string, unknown> {
  const row = replyFields(value, required, rule);
  if (!row) throw invalid();
  return row;
}
const number = (value: unknown, min: number, max: number): number => {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) throw invalid();
  return value;
};
const maybe = (value: unknown, min: number, max: number): number | null => value === null ? null : number(value, min, max);
const integer = (value: unknown, min: number, max: number): number => {
  if (!Number.isSafeInteger(value)) throw invalid();
  return number(value, min, max);
};
const text = (value: unknown, max: number): string => {
  if (typeof value !== 'string' || value.length < 1 || value.length > max) throw invalid();
  return value;
};
// Only the label and coaching text are trimmed by the assessment service.
const assessmentText = (value: unknown, max: number) => text(typeof value === 'string' ? value.trim() : value, max);
const identifier = (value: unknown): string => {
  if (typeof value !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,99}$/.test(value)) throw invalid();
  return value;
};
const optionalIdentifier = (value: unknown) => value === undefined ? undefined : identifier(value);
const instant = (value: unknown): string => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T/.test(value) || !Number.isFinite(Date.parse(value))) throw invalid();
  return value;
};
type ReadWord = <T extends string>(value: unknown, allowed: readonly T[]) => T;

/** An unknown word invalidates the result only after all independent fields have been checked. */
function checkWords<T>(read: (word: ReadWord) => T): T {
  let newer = false;
  const result = read(<W extends string>(value: unknown, allowed: readonly W[]): W => {
    if (!isReplyWord(value)) throw invalid();
    if (!(allowed as readonly string[]).includes(value)) newer = true;
    return value as W;
  });
  if (newer) throw newerThanApp(invalid());
  return result;
}
const array = (value: unknown, max: number): unknown[] => {
  if (!Array.isArray(value) || value.length > max) throw invalid();
  return value;
};

function decodeProtocol(value: unknown, oneOf: ReadWord): MovementCaptureProtocol {
  const row = fields(value, ['cameraView', 'fps', 'trackerMode', 'plateCalibrated', 'plateDiameterMm', 'protocolFingerprint'],
    { optional: ['aspectRatio'] });
  if (typeof row.plateCalibrated !== 'boolean') throw invalid();
  const diameter = maybe(row.plateDiameterMm, 50, 700);
  if (row.plateCalibrated !== (diameter !== null)) throw invalid();
  if (typeof row.protocolFingerprint !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._:-]{7,95}$/.test(row.protocolFingerprint)) throw invalid();
  return Object.freeze({ cameraView: oneOf(row.cameraView, ['side', 'oblique_45'] as const), fps: number(row.fps, 1, 240),
    trackerMode: oneOf(row.trackerMode, ['pose_only', 'pose_and_plate'] as const), plateCalibrated: row.plateCalibrated,
    plateDiameterMm: diameter, protocolFingerprint: row.protocolFingerprint,
    ...(row.aspectRatio === undefined ? {} : { aspectRatio: number(row.aspectRatio, ...MOVEMENT_LIMITS.aspectRatio) }) });
}
function decodeSummary(value: unknown): MovementSummary {
  const row = fields(value, ['repCount', 'validFrameRatio', 'avgBottomKneeAngleDeg', 'avgBottomThighAngleDeg', 'avgTorsoLeanDeg',
    'avgEccentricSec', 'avgConcentricSec', 'maxHorizontalDriftPct', 'maxHorizontalDriftCm', 'meanConcentricVelocityMs', 'velocityLossPct'],
    { optional: ['totalRepCount', 'avgBottomElbowAngleDeg'] });
  const repCount = integer(row.repCount, 1, MOVEMENT_LIMITS.reps);
  if (row.totalRepCount !== undefined && repCount !== MOVEMENT_LIMITS.reps) throw invalid();
  return Object.freeze({ repCount, validFrameRatio: number(row.validFrameRatio, 0, 1),
    ...(row.totalRepCount === undefined ? {} : { totalRepCount: integer(row.totalRepCount, repCount + 1, Number.MAX_SAFE_INTEGER) }),
    ...(row.avgBottomElbowAngleDeg == null ? {} : { avgBottomElbowAngleDeg: number(row.avgBottomElbowAngleDeg, 0, 180) }),
    avgBottomKneeAngleDeg: maybe(row.avgBottomKneeAngleDeg, 0, 180), avgBottomThighAngleDeg: maybe(row.avgBottomThighAngleDeg, -180, 180),
    avgTorsoLeanDeg: maybe(row.avgTorsoLeanDeg, -180, 180), avgEccentricSec: maybe(row.avgEccentricSec, 0, 60),
    avgConcentricSec: maybe(row.avgConcentricSec, 0, 60), maxHorizontalDriftPct: maybe(row.maxHorizontalDriftPct, 0, 100),
    maxHorizontalDriftCm: maybe(row.maxHorizontalDriftCm, 0, 200), meanConcentricVelocityMs: maybe(row.meanConcentricVelocityMs, 0, 5),
    velocityLossPct: maybe(row.velocityLossPct, -100, 100) });
}
function decodeRep(value: unknown, oneOf: ReadWord): MovementRep {
  const row = fields(value, ['repIndex', 'bottomKneeAngleDeg', 'bottomThighAngleDeg', 'torsoLeanDeg', 'eccentricSec', 'pauseSec',
    'concentricSec', 'horizontalDriftPct', 'horizontalDriftCm', 'meanVelocityMs', 'status'], { optional: ['bottomElbowAngleDeg'] });
  return Object.freeze({ repIndex: integer(row.repIndex, 1, MOVEMENT_LIMITS.reps), bottomKneeAngleDeg: maybe(row.bottomKneeAngleDeg, 0, 180),
    ...(row.bottomElbowAngleDeg == null ? {} : { bottomElbowAngleDeg: number(row.bottomElbowAngleDeg, 0, 180) }),
    bottomThighAngleDeg: maybe(row.bottomThighAngleDeg, -180, 180), torsoLeanDeg: maybe(row.torsoLeanDeg, -180, 180),
    eccentricSec: maybe(row.eccentricSec, 0, 60), pauseSec: maybe(row.pauseSec, 0, 60), concentricSec: maybe(row.concentricSec, 0, 60),
    horizontalDriftPct: maybe(row.horizontalDriftPct, 0, 100), horizontalDriftCm: maybe(row.horizontalDriftCm, 0, 200),
    meanVelocityMs: maybe(row.meanVelocityMs, 0, 5), status: oneOf(row.status, ['pass', 'warn', 'issue'] as const) });
}
function decodeIssue(value: unknown, oneOf: ReadWord, repCount: number): MovementIssue {
  const row = fields(value, ['code', 'severity', 'title', 'cue'], { optional: ['reps'] });
  if (typeof row.code !== 'string' || !/^[a-z][a-z0-9_]{1,63}$/.test(row.code)) throw invalid();
  const reps = row.reps === undefined ? undefined : array(row.reps, MOVEMENT_LIMITS.reps).map(rep => integer(rep, 1, repCount));
  return Object.freeze({ code: row.code, severity: oneOf(row.severity, ['low', 'medium', 'high'] as const), title: assessmentText(row.title, 80),
    cue: assessmentText(row.cue, 240), ...(reps ? { reps: Object.freeze(reps) as number[] } : {}) });
}
const score = (value: unknown) => number(value, 0, 100);

/** What an assessment is about. */
const subject = ['exerciseKind', 'captureMode', 'workoutSessionId', 'exerciseOccurrenceId', 'setId', 'setRevision', 'bodyScanId'] as const;

export function decodeMovementAssessment(value: unknown, asked?: Readonly<{ accountId: string }>): MovementAssessmentRecord {
  return checkWords(oneOf => sentField(value, 'schemaVersion') === 2 ? unscoredAssessment(value, asked, oneOf) : assessment(value, asked, oneOf));
}

const unscoredFields = ['schemaVersion', 'kind', 'exerciseKind', 'captureMode', 'confirmedRepCount'] as const;
const unscoredLinks = ['workoutSessionId', 'exerciseOccurrenceId', 'setId', 'setRevision'] as const;
function readUnscoredFields(value: unknown, required: readonly string[], asked?: Readonly<{ accountId: string }>) {
  const row = fields(value, required, { asked, optional: unscoredLinks });
  if (Object.keys(value as object).length !== Object.keys(row).length) throw invalid();
  return row;
}

function unscoredAssessment(value: unknown, asked: Readonly<{ accountId: string }> | undefined, oneOf: ReadWord): UnscoredReviewRecord {
  const row = readUnscoredFields(value, ['id', 'accountId', 'createdAt', ...unscoredFields], asked);
  const id = sentAssessmentId(value);
  if (!id || typeof row.accountId !== 'string' || !/^[A-Za-z0-9-]{1,64}$/.test(row.accountId) || row.schemaVersion !== 2) throw invalid();
  if (row.setRevision !== undefined && row.setId === undefined) throw invalid();
  if ((row.exerciseOccurrenceId !== undefined || row.setId !== undefined) && row.workoutSessionId === undefined) throw invalid();
  return Object.freeze({ id, accountId: row.accountId, createdAt: instant(row.createdAt), schemaVersion: 2,
    kind: oneOf(row.kind, ['unscored']), exerciseKind: oneOf(row.exerciseKind, MOVEMENT_EXERCISE_KINDS),
    captureMode: oneOf(row.captureMode, ['post_clip', 'live']),
    confirmedRepCount: row.confirmedRepCount === null ? null : integer(row.confirmedRepCount, 1, Number.MAX_SAFE_INTEGER),
    ...(row.workoutSessionId === undefined ? {} : { workoutSessionId: identifier(row.workoutSessionId) }),
    ...(row.exerciseOccurrenceId === undefined ? {} : { exerciseOccurrenceId: identifier(row.exerciseOccurrenceId) }),
    ...(row.setId === undefined ? {} : { setId: identifier(row.setId) }),
    ...(row.setRevision === undefined ? {} : { setRevision: integer(row.setRevision, 0, Number.MAX_SAFE_INTEGER) }),
  });
}

function assessment(value: unknown, asked: Readonly<{ accountId: string }> | undefined, oneOf: ReadWord): ScoredMovementAssessmentRecord {
  // A future schema can omit entire sections. Check the sections it still sends.
  const version = integer(sentField(value, 'schemaVersion'), MOVEMENT_ASSESSMENT_SCHEMA_VERSION, Number.MAX_SAFE_INTEGER);
  const id = sentAssessmentId(value);
  if (!id) throw invalid();
  const exerciseOccurrenceId = optionalIdentifier(sentField(value, 'exerciseOccurrenceId'));
  const setId = optionalIdentifier(sentField(value, 'setId'));
  const future = version > MOVEMENT_ASSESSMENT_SCHEMA_VERSION;
  const sections = ['createdAt', 'exerciseKind', 'captureMode', 'captureProtocol', 'summary', 'reps', 'critique', 'capability'];
  const row = fields(value, ['id', 'accountId', 'schemaVersion', ...(future ? [] : sections)],
    { asked, optional: ['exerciseLabel', 'barPathSummary', ...subject, ...(future ? sections : [])] });
  if (typeof row.accountId !== 'string' || !/^[A-Za-z0-9-]{1,64}$/.test(row.accountId)) throw invalid();
  if (row.setRevision !== undefined && setId === undefined) throw invalid();
  const present = <T>(name: string, parse: (value: unknown) => T) => future && !Object.hasOwn(row, name) ? undefined : parse(row[name]);
  const createdAt = present('createdAt', instant);
  const exerciseKind = present('exerciseKind', item => oneOf(item, MOVEMENT_EXERCISE_KINDS));
  const captureMode = present('captureMode', item => oneOf(item, ['post_clip', 'live'] as const));
  const protocol = present('captureProtocol', item => decodeProtocol(item, oneOf)), summary = present('summary', decodeSummary);
  const reps = present('reps', items => array(items, MOVEMENT_LIMITS.reps).map(item => decodeRep(item, oneOf))) ?? [];
  if (exerciseKind && MOVEMENT_EXERCISE_KINDS.includes(exerciseKind) && exerciseKind !== 'bench_press' && exerciseKind !== 'overhead_press'
    && (summary?.avgBottomElbowAngleDeg != null || reps.some(rep => rep.bottomElbowAngleDeg != null))) throw invalid();
  // Physical units never appear without a calibrated plate, in any layer of the saved result.
  if (protocol && !protocol.plateCalibrated && ((summary && (summary.maxHorizontalDriftCm !== null || summary.meanConcentricVelocityMs !== null))
    || reps.some(rep => rep.horizontalDriftCm !== null || rep.meanVelocityMs !== null))) throw invalid();
  const repCount = summary?.repCount ?? MOVEMENT_LIMITS.reps;
  if (reps.length > repCount || new Set(reps.map(rep => rep.repIndex)).size !== reps.length
    || reps.some(rep => rep.repIndex > repCount)) throw invalid();
  const critique = present('critique', item => {
    const critique = fields(item, ['strengths', 'issues', 'proportionAdjusted']);
    if (typeof critique.proportionAdjusted !== 'boolean') throw invalid();
    const issues = array(critique.issues, MOVEMENT_LIMITS.issues).map(issue => decodeIssue(issue, oneOf, repCount));
    if (new Set(issues.map(issue => issue.code)).size !== issues.length) throw invalid();
    return Object.freeze({ strengths: Object.freeze(array(critique.strengths, MOVEMENT_LIMITS.strengths).map(item => assessmentText(item, 160))) as string[],
      issues: Object.freeze(issues) as MovementIssue[],
      proportionAdjusted: critique.proportionAdjusted });
  });
  const capability = present('capability', item => {
    const capability = fields(item, ['depthConsistency', 'tempoControl', 'barPathEfficiency', 'romScore', 'overallScore']);
    return Object.freeze({ depthConsistency: capability.depthConsistency === null ? null : score(capability.depthConsistency),
      tempoControl: capability.tempoControl === null ? null : score(capability.tempoControl),
      barPathEfficiency: capability.barPathEfficiency === null ? null : score(capability.barPathEfficiency),
      romScore: capability.romScore === null ? null : score(capability.romScore), overallScore: score(capability.overallScore) });
  });
  const barPath = row.barPathSummary === undefined ? undefined : array(row.barPathSummary, MOVEMENT_LIMITS.barPathPoints).map(point => {
    const item = fields(point, ['x', 'y', 'phase', 'repIndex']);
    const repIndex = integer(item.repIndex, 1, repCount);
    return Object.freeze({ x: number(item.x, 0, 1), y: number(item.y, 0, 1), phase: oneOf(item.phase, ['eccentric', 'concentric'] as const), repIndex });
  });
  const links = {
    ...(row.exerciseLabel === undefined ? {} : { exerciseLabel: assessmentText(row.exerciseLabel, 80) }),
    ...(row.workoutSessionId === undefined ? {} : { workoutSessionId: identifier(row.workoutSessionId) }),
    ...(exerciseOccurrenceId === undefined ? {} : { exerciseOccurrenceId }),
    ...(setId === undefined ? {} : { setId }),
    ...(row.setRevision === undefined ? {} : { setRevision: integer(row.setRevision, 0, Number.MAX_SAFE_INTEGER) }),
    ...(row.bodyScanId === undefined ? {} : { bodyScanId: identifier(row.bodyScanId) }),
  };
  if (future) throw newerThanApp(invalid());
  if (!createdAt || !exerciseKind || !captureMode || !protocol || !summary || !critique || !capability) throw invalid();
  return Object.freeze({
    id, accountId: row.accountId, createdAt, schemaVersion: MOVEMENT_ASSESSMENT_SCHEMA_VERSION,
    exerciseKind, captureMode, ...links, captureProtocol: protocol, summary, reps: Object.freeze(reps) as MovementRep[],
    ...(barPath ? { barPathSummary: Object.freeze(barPath) as MovementBarPathPoint[] } : {}),
    critique, capability,
  });
}

const trendFields = ['status', 'sampleCount', 'latest', 'baseline', 'deltaFromBaseline', 'recentDelta', 'direction', 'assessment'];
function decodeTrend(value: unknown, oneOf: ReadWord): MovementMetricTrend {
  const row = fields(value, trendFields);
  const status = oneOf(row.status, ['no_data', 'insufficient_history', 'trend'] as const);
  const delta = (item: unknown) => maybe(item, -1e6, 1e6);
  return Object.freeze({ status, sampleCount: integer(row.sampleCount, 0, 1000), latest: delta(row.latest), baseline: delta(row.baseline),
    deltaFromBaseline: delta(row.deltaFromBaseline), recentDelta: delta(row.recentDelta),
    direction: row.direction === null ? null : oneOf(row.direction, ['up', 'down', 'flat'] as const),
    assessment: row.assessment === null ? null : oneOf(row.assessment, ['improving', 'declining', 'steady', 'unrated'] as const) });
}
function decodeUncalibrated(value: unknown): MovementVelocityTrend {
  const row = fields(value, ['status', 'sampleCount'], { others: trendFields });
  if (row.sampleCount !== 0) throw invalid();
  return Object.freeze({ status: 'uncalibrated' as const, sampleCount: 0 as const });
}
function decodeFault(value: unknown, oneOf: ReadWord): MovementFault {
  const row = fields(value, ['code', 'title', 'severity', 'occurrences', 'lastSeenAt']);
  return Object.freeze({ code: text(row.code, 64), title: text(row.title, 80), severity: oneOf(row.severity, ['low', 'medium', 'high'] as const),
    occurrences: integer(row.occurrences, 1, 1000), lastSeenAt: instant(row.lastSeenAt) });
}
function decodeCohort(value: unknown, oneOf: ReadWord): MovementCohort {
  const row = fields(value, ['protocolFingerprint', 'isCurrent', 'cameraView', 'trackerMode', 'plateCalibrated', 'plateDiameterMm', 'fps',
    'assessmentCount', 'captureModes', 'firstAt', 'lastAt', 'latestAssessmentId', 'metrics', 'velocity', 'faults']);
  if (typeof row.isCurrent !== 'boolean' || typeof row.plateCalibrated !== 'boolean' || typeof row.protocolFingerprint !== 'string') throw invalid();
  const modes = fields(row.captureModes, ['post_clip', 'live']);
  const metrics = fields(row.metrics, MOVEMENT_TREND_METRICS);
  const faults = fields(row.faults, ['counts', 'recurring', 'resolved', 'new']);
  const counts = fields(faults.counts, ['recurring', 'resolved', 'new']);
  const assessmentCount = integer(row.assessmentCount, 1, 1000);
  const list = (items: unknown) => Object.freeze(array(items, assessmentCount * MOVEMENT_LIMITS.issues).map(item => decodeFault(item, oneOf))) as MovementFault[];
  const result = { recurring: list(faults.recurring), resolved: list(faults.resolved), new: list(faults.new) };
  for (const kind of ['recurring', 'resolved', 'new'] as const) if (counts[kind] !== result[kind].length) throw invalid();
  const velocity: MovementVelocityTrend = record(row.velocity) && row.velocity.status === 'uncalibrated'
    ? decodeUncalibrated(row.velocity) : decodeTrend(row.velocity, oneOf);
  // An uncalibrated protocol can never report a physical velocity trend.
  if (!row.plateCalibrated && velocity.status !== 'uncalibrated') throw invalid();
  return Object.freeze({
    protocolFingerprint: row.protocolFingerprint, isCurrent: row.isCurrent,
    cameraView: oneOf(row.cameraView, ['side', 'oblique_45'] as const), trackerMode: oneOf(row.trackerMode, ['pose_only', 'pose_and_plate'] as const),
    plateCalibrated: row.plateCalibrated, plateDiameterMm: maybe(row.plateDiameterMm, 50, 700), fps: number(row.fps, 1, 240),
    assessmentCount,
    captureModes: Object.freeze({ post_clip: integer(modes.post_clip, 0, 1000), live: integer(modes.live, 0, 1000) }),
    firstAt: instant(row.firstAt), lastAt: instant(row.lastAt), latestAssessmentId: text(row.latestAssessmentId, 64),
    metrics: Object.freeze(Object.fromEntries(MOVEMENT_TREND_METRICS.map(id => [id, decodeTrend(metrics[id], oneOf)]))) as MovementCohort['metrics'],
    velocity,
    faults: Object.freeze({ counts: Object.freeze({ recurring: result.recurring.length, resolved: result.resolved.length, new: result.new.length }), ...result }),
  });
}

function decodeComparability(value: unknown, oneOf: ReadWord) {
  const row = fields(value, ['status', 'currentProtocolFingerprint', 'comparableAssessmentCount', 'excludedAssessmentCount']);
  return Object.freeze({ status: oneOf(row.status, ['single_protocol', 'protocol_changed'] as const),
    currentProtocolFingerprint: text(row.currentProtocolFingerprint, 96),
    comparableAssessmentCount: integer(row.comparableAssessmentCount, 1, 1000),
    excludedAssessmentCount: integer(row.excludedAssessmentCount, 0, 1000) });
}

export function decodeMovementCapabilities(value: unknown, asked?: Readonly<{ accountId: string }>): MovementCapabilities {
  const row = fields(value, ['schema', 'generatedAt', 'window', 'exercises'], { asked });
  if (row.schema !== MOVEMENT_CAPABILITIES_SCHEMA) throw invalid();
  const window = fields(row.window, ['assessmentCount', 'limit', 'truncated']);
  if (typeof window.truncated !== 'boolean') throw invalid();
  const { items: exercises, newer } = replyItems('lift', array(row.exercises, 100), item => checkWords(oneOf => {
    const exerciseKind = oneOf(sentField(item, 'exerciseKind'), MOVEMENT_EXERCISE_KINDS);
    const exercise = fields(item, ['exerciseKind'], { asked, optional: ['assessmentCount', 'latestAt', 'comparability', 'cohorts'] });
    if (!MOVEMENT_EXERCISE_KINDS.includes(exerciseKind) && !Object.hasOwn(exercise, 'cohorts')) {
      if (Object.hasOwn(exercise, 'assessmentCount')) integer(exercise.assessmentCount, 1, 1000);
      if (Object.hasOwn(exercise, 'latestAt')) instant(exercise.latestAt);
      if (Object.hasOwn(exercise, 'comparability')) decodeComparability(exercise.comparability, oneOf);
      throw newerThanApp(invalid());
    }
    const comparability = decodeComparability(exercise.comparability, oneOf);
    const assessmentCount = integer(exercise.assessmentCount, 1, 1000);
    const cohorts = array(exercise.cohorts, assessmentCount).map(item => decodeCohort(item, oneOf));
    const { status } = comparability;
    // The server never mixes protocols in a comparison; a response that does is refused rather than displayed.
    if (cohorts.length < 1 || (status === 'single_protocol' && cohorts.length !== 1)
      || (status === 'protocol_changed' && cohorts.length === 1) || cohorts.filter(cohort => cohort.isCurrent).length !== 1
      || cohorts.some(cohort => cohort.isCurrent && cohort.protocolFingerprint !== comparability.currentProtocolFingerprint)) throw invalid();
    return Object.freeze({ exerciseKind, assessmentCount, latestAt: instant(exercise.latestAt), comparability,
      cohorts: Object.freeze(cohorts) as MovementCohort[] });
  }), { id: 'exerciseKind', asked });
  const kinds = [...exercises.map(lift => lift.exerciseKind), ...newer.map(lift => lift.id)];
  if (new Set(kinds).size !== kinds.length) throw invalid();
  return Object.freeze({ schema: MOVEMENT_CAPABILITIES_SCHEMA, generatedAt: instant(row.generatedAt),
    window: Object.freeze({ assessmentCount: integer(window.assessmentCount, 0, 1000), limit: integer(window.limit, 1, 1000), truncated: window.truncated }),
    exercises: Object.freeze(exercises) as MovementExerciseCapability[], ...(newer.length ? { newer: newer.map(lift => lift.id) } : {}) });
}

function decodeHistory(value: unknown, accountId: string): MovementHistory {
  if (sentField(value, 'schema') === MOVEMENT_CAPABILITIES_SCHEMA) {
    const { exercises, window, newer } = decodeMovementCapabilities(value, { accountId });
    return { exercises: exercises.map(({ exerciseKind, assessmentCount, latestAt, comparability }) => ({ exerciseKind, assessmentCount,
      latestAt, protocolChanged: comparability.status === 'protocol_changed' })),
      window, newer, unscoredSave: false };
  }
  const asked = { accountId };
  const row = fields(value, ['schema', 'unscoredSave', 'window', 'exercises'], { asked });
  if (row.schema !== MOVEMENT_HISTORY_SCHEMA || typeof row.unscoredSave !== 'boolean') throw invalid();
  const window = fields(row.window, ['assessmentCount', 'limit', 'truncated']);
  if (typeof window.truncated !== 'boolean') throw invalid();
  const limit = integer(window.limit, 1, 1000);
  const { items: exercises, newer } = replyItems('lift', array(row.exercises, 100), item => checkWords(oneOf => {
    const exercise = fields(item, ['exerciseKind', 'assessmentCount', 'latestAt', 'protocolChanged'], { asked });
    if (typeof exercise.protocolChanged !== 'boolean') throw invalid();
    return { exerciseKind: oneOf(exercise.exerciseKind, MOVEMENT_EXERCISE_KINDS),
      assessmentCount: integer(exercise.assessmentCount, 1, limit), latestAt: instant(exercise.latestAt), protocolChanged: exercise.protocolChanged };
  }), { id: 'exerciseKind', asked });
  const kinds = [...exercises.map(lift => lift.exerciseKind), ...newer.map(lift => lift.id)];
  if (new Set(kinds).size !== kinds.length) throw invalid();
  return { exercises, unscoredSave: row.unscoredSave, newer: newer.map(lift => lift.id),
    window: { limit, assessmentCount: integer(window.assessmentCount, 0, limit), truncated: window.truncated } };
}

const mediaKey = /video|frame|image|photo|picture|pixel|jpe?g|png|heic|base64|bytes|blob|data.?url|uri|url|landmark|joint|keypoint|skeleton|exif|location|gps|media|thumbnail|snapshot|audio|recording/i;
/** Raw media never leaves the device, not even to be refused: a payload with a media-like field is stopped here. */
function assertDerivedOnly(value: unknown, depth = 0): void {
  const refuse = () => new ApiError(422, 'movement_assessment_media_forbidden', 'Movement assessments keep numbers only, never video or photos.');
  if (depth > 6) throw refuse();
  if (typeof value === 'string') { if (value.length > 256 || /^data:/.test(value)) throw refuse(); return; }
  if (Array.isArray(value)) { if (value.length > 256) throw refuse(); value.forEach(item => assertDerivedOnly(item, depth + 1)); return; }
  if (record(value)) for (const [key, child] of Object.entries(value)) {
    if (key !== 'validFrameRatio' && mediaKey.test(key)) throw refuse();
    assertDerivedOnly(child, depth + 1);
  }
}

const assessmentId = (id: string) => {
  // "capabilities" is a sibling route, never an assessment.
  if (typeof id !== 'string' || id === 'capabilities' || !/^[A-Za-z0-9-]{1,64}$/.test(id)) throw new ApiError(422, 'movement_assessment_invalid_input', 'Choose a saved assessment.');
  return encodeURIComponent(id);
};
function query(params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams();
  for (const [name, value] of Object.entries(params)) if (value !== undefined) search.set(name, String(value));
  return search.size ? `?${search}` : '';
}
function listQuery(filters: MovementListFilters = {}): string {
  if (filters.exerciseKind !== undefined && !(MOVEMENT_EXERCISE_KINDS as readonly string[]).includes(filters.exerciseKind)
    || filters.workoutSessionId !== undefined && !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,99}$/.test(filters.workoutSessionId)
    || filters.limit !== undefined && !(Number.isSafeInteger(filters.limit) && filters.limit >= 1 && filters.limit <= MOVEMENT_LIMITS.listMax)) {
    throw new ApiError(422, 'movement_assessment_invalid_input', 'Choose a valid assessment filter.');
  }
  return query({ exerciseKind: filters.exerciseKind, workoutSessionId: filters.workoutSessionId, limit: filters.limit });
}

const movementPath = '/v1/movement-assessments';
const withReview = (path: string, include: 'review' | 'unscored' = 'review') => `${path}${path.includes('?') ? '&' : '?'}include=${include}`;
const unsupportedQuery = (error: unknown) => error instanceof ApiError && error.status === 422 && error.code === 'movement_assessment_invalid_input';
const noUnscoredSave = () => new ApiError(501, 'unscored_review_unavailable', 'This check couldn’t be saved without a score.');

function omitNullAngles(input: MovementAssessmentInput): MovementAssessmentInput {
  const { avgBottomElbowAngleDeg, ...summary } = input.summary;
  return {
    ...input, summary: avgBottomElbowAngleDeg === null ? summary : input.summary,
    reps: input.reps.map(rep => {
      if (rep.bottomElbowAngleDeg !== null) return rep;
      const { bottomElbowAngleDeg, ...rest } = rep;
      return rest;
    }),
  };
}

/**
 * Every response is checked against the original account session before it is returned, so a late result from
 * a previous sign-in can never surface in the current one. It also has to be about this account and what was asked for.
 */
export function createMovementAssessmentStore(request: MovementAssessmentRequest, isCurrent: () => boolean, accountId: string): MovementAssessmentStore {
  const identities = new AssessmentIdentities();
  const attempted = new Map<string, UnscoredSaveAttempt>();
  // No reply about a saved assessment says it was deleted.
  const asked = Object.freeze({ accountId, deleted: false });
  const changed = (write: boolean) => new ApiError(409, 'session_changed',
    'The account session changed. Check the original account before repeating a change.', false, write);
  const call = async (path: string, method = 'GET', body?: unknown, key?: string): Promise<unknown> => {
    if (!isCurrent()) throw changed(false);
    const result = await request(path, method, body, key);
    if (!isCurrent()) throw changed(method !== 'GET');
    return result;
  };
  const readReview = async (path: string) => {
    try { return await call(withReview(path, 'unscored')); } catch (error) {
      if (!unsupportedQuery(error)) throw error;
    }
    try { return await call(withReview(path)); } catch (error) {
      // Older servers reject unknown query parameters. Keep the same filters and session on the legacy read.
      if (!unsupportedQuery(error)) throw error;
      return call(path);
    }
  };
  const history = async () => {
    const path = `${movementPath}/capabilities`;
    try { return decodeHistory(await call(withReview(path, 'unscored')), accountId); } catch (error) {
      if (!unsupportedQuery(error)) throw error;
      return decodeHistory(await call(path), accountId);
    }
  };
  const readOne = (value: unknown) => {
    try { return decodeMovementAssessment(value, asked); }
    catch (error) {
      const id = sentAssessmentId(value);
      if (id && isNewerThanApp(error)) identities.observe({ items: [], newer: [{ id }] });
      else if (id) identities.quarantine([id]);
      throw error;
    }
  };
  // Even a rejected envelope or oversized page can revoke permission. No failed page can grant it.
  const restrictFailedPage = (raw: unknown) => {
    const items = record(raw) && sentField(raw, 'items');
    if (!Array.isArray(items)) return;
    const known = identities.snapshot(), seen = new Set<string>(), restricted = new Set<string>();
    for (let i = 0; i < items.length; i++) {
      const item = sentField(items, String(i));
      const id = sentAssessmentId(item);
      if (!id) continue;
      if (seen.has(id)) { restricted.add(id); continue; }
      seen.add(id);
      try {
        if (known.get(id)?.state === 'readable' && matchesAssessment(known, decodeMovementAssessment(item, asked))) continue;
      } catch { /* An unreadable replacement also invalidates an open confirmation. */ }
      restricted.add(id);
    }
    if (restricted.size) identities.quarantine([...restricted]);
  };
  return Object.freeze({
    identities,
    async saveMovementAssessment(input, key) {
      assertDerivedOnly(input);
      if (input.schemaVersion === 2) {
        const body = readUnscoredFields(input, unscoredFields);
        const submitted = JSON.stringify(body);
        if (!movementClaimApproved('unscoredSave')) throw noUnscoredSave();
        const attempt: UnscoredSaveAttempt = attempted.get(key) ?? { submitted };
        if (attempt.submitted !== submitted) throw new ApiError(409, 'idempotency_conflict', 'The form check changed.');
        if (attempt.inFlight) return attempt.inFlight;

        const post = async () => {
          try {
            if (!(await history()).unscoredSave) throw noUnscoredSave();
          } catch (error) {
            if (error instanceof ApiError && error.status === 501) throw noUnscoredSave();
            throw error;
          }
          // A retry can reconcile a matching check first observed after the original POST.
          const beforePost = attempt.beforePost;
          attempt.beforePost ??= identities.snapshot();
          let saved: MovementAssessmentRecord;
          try {
            const reply = await call(withReview(movementPath, 'unscored'), 'POST', JSON.parse(submitted), key);
            // Identical checks can predate this save and be outside the history the client has seen.
            const receipt = fields(reply, ['saveKey', 'record'], { asked: { saveKey: key } });
            saved = readOne(receipt.record);
          } catch (error) {
            if (error instanceof ApiError && error.code === 'invalid_response') {
              throw new ApiError(502, 'invalid_response', error.message, true);
            }
            throw error;
          }
          const sent = decodeMovementAssessment({ ...JSON.parse(submitted), id: saved.id, accountId, createdAt: saved.createdAt });
          if (fingerprint(saved) !== fingerprint(sent)) {
            identities.quarantine([saved.id]);
            throw new AssessmentConflict([saved.id]);
          }
          identities.receipt(saved, beforePost);
          return saved;
        };

        attempted.set(key, attempt);
        attempt.inFlight = post();
        try {
          const saved = await attempt.inFlight;
          attempted.delete(key);
          return saved;
        } finally {
          attempt.inFlight = undefined;
          if (!attempt.beforePost) attempted.delete(key);
        }
      }
      const save = async (body: MovementAssessmentInput) => {
        // Snapshot the submitted payload before dispatch. The decoder orders every field and trims coaching text.
        const submitted = JSON.stringify(body);
        const saved = readOne(await call(withReview(movementPath), 'POST', body, key));
        const sent = decodeMovementAssessment({ ...JSON.parse(submitted), id: saved.id, accountId, createdAt: saved.createdAt });
        if (fingerprint(saved) !== fingerprint(sent)) {
          identities.quarantine([saved.id]);
          throw new AssessmentConflict([saved.id]);
        }
        identities.receipt(saved);
        return saved;
      };
      const payload = omitNullAngles(input);
      try { return await save(payload); } catch (error) {
        const { aspectRatio, ...captureProtocol } = payload.captureProtocol;
        // A server that does not know the clip's shape yet refuses it before keeping anything, so the same command can go without it.
        if (aspectRatio === undefined || !(error instanceof ApiError) || error.status !== 422
          || error.code !== 'movement_assessment_invalid_input') throw error;
        return save({ ...payload, captureProtocol });
      }
    },
    async listMovementAssessments(filters, resolution) {
      const before = identities.snapshot();
      const path = `${movementPath}${listQuery(filters)}`;
      const raw = await readReview(path);
      let page: MovementAssessmentList;
      try {
        const row = fields(raw, ['items'], { asked });
        const about = (['workoutSessionId', 'exerciseKind'] as const).filter(name => filters?.[name] !== undefined);
        const sent = array(row.items, MOVEMENT_LIMITS.listMax);
        checkAssessmentIds(sent);
        page = replyItems('form check', sent, item => decodeMovementAssessment(item, asked), {
          asked: { ...asked, ...Object.fromEntries(about.map(name => [name, filters?.[name]])) }, needed: ['accountId', ...about], keep: ['setId', 'exerciseOccurrenceId'] });
        if (about.some(name => page.items.some(item => item[name] !== filters?.[name]))) throw invalid();
      } catch (error) {
        restrictFailedPage(raw);
        throw error;
      }
      // Progress combines overlapping pages. No single page can resolve a dispute in that combined list.
      if (resolution === 'afterMerge') identities.observe(page);
      else identities.accept(before, page);
      const { items, newer = [] } = page;
      return Object.freeze({ items: Object.freeze(items), ...(newer.length ? { newer: Object.freeze(newer) } : {}) });
    },
    async getMovementAssessment(id) {
      const value = await readReview(`${movementPath}/${assessmentId(id)}`);
      if (sentField(value, 'id') !== id) throw invalid();
      const result = readOne(value);
      identities.observe({ items: [result] });
      return result;
    },
    async deleteMovementAssessment(id, key, expected) {
      const snapshot = identities.snapshot();
      const prior = snapshot.get(id);
      if ((prior && prior.state !== 'readable') || (expected && (expected.id !== id || !matchesAssessment(snapshot, expected)))) {
        throw new AssessmentConflict([id]);
      }
      const path = `${movementPath}/${assessmentId(id)}`;
      fields(await call(expected?.schemaVersion === 2 ? withReview(path, 'unscored') : path, 'DELETE', undefined, key), ['deleted', 'id'],
        { asked: { accountId, id, assessmentId: id, deleted: true } });
    },
    async getMovementCapabilities(filters) {
      if (filters?.exerciseKind !== undefined && !(MOVEMENT_EXERCISE_KINDS as readonly string[]).includes(filters.exerciseKind)) {
        throw new ApiError(422, 'movement_assessment_invalid_input', 'Choose a valid exercise.');
      }
      const result = decodeMovementCapabilities(await call(`/v1/movement-assessments/capabilities${query({ exerciseKind: filters?.exerciseKind })}`), asked);
      if (filters?.exerciseKind !== undefined && [...result.exercises.map(exercise => exercise.exerciseKind), ...result.newer ?? []]
        .some(kind => kind !== filters.exerciseKind)) throw invalid();
      return result;
    },
    getMovementHistory: history,
  } satisfies MovementAssessmentStore);
}
