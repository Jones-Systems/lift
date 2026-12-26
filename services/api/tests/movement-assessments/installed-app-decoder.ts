/**
 * Frozen Form Check record decoder from apps/form/src/api/movementAssessments.ts at 25de985e
 * (Dec 23 release branch, blob f308c5e220c369992fadb17044e03b81b156dc7f). The first
 * decoder at 2e088695 is identical. c3cada89 and Dec 12 trunk 06e68410 predate Form Check.
 * Only the record types, decoder and its transport error are included.
 */
export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public effectUnknown = false,
    public originalEffectUnknown = false) {
    super(message);
    this.name = 'ApiError';
  }
}

export const MOVEMENT_ASSESSMENT_SCHEMA_VERSION = 1 as const;
export const MOVEMENT_CAPABILITIES_SCHEMA = 'form.movement-capabilities/v1' as const;
export const MOVEMENT_EXERCISE_KINDS = ['squat', 'hack_squat', 'rdl', 'deadlift', 'bench_press', 'overhead_press'] as const;
export const MOVEMENT_LIMITS = Object.freeze({ reps: 50, barPathPoints: 120, strengths: 8, issues: 12, listMax: 200 });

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
}
export interface MovementSummary {
  repCount: number;
  validFrameRatio: number;
  avgBottomKneeAngleDeg: number | null;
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
export type MovementAssessmentRecord = Readonly<MovementAssessmentInput & { id: string; accountId: string; createdAt: string }>;

const invalid = () => new ApiError(502, 'invalid_response', 'The saved movement assessment could not be read.');
const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
function closed(value: unknown, keys: readonly string[], optional: readonly string[] = []): Record<string, unknown> {
  if (!record(value) || keys.some(key => !Object.hasOwn(value, key))
    || Object.keys(value).some(key => !keys.includes(key) && !optional.includes(key))) throw invalid();
  return value;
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
const identifier = (value: unknown): string => {
  if (typeof value !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,99}$/.test(value)) throw invalid();
  return value;
};
const instant = (value: unknown): string => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T/.test(value) || !Number.isFinite(Date.parse(value))) throw invalid();
  return value;
};
const oneOf = <T extends string>(value: unknown, allowed: readonly T[]): T => {
  if (typeof value !== 'string' || !(allowed as readonly string[]).includes(value)) throw invalid();
  return value as T;
};
const array = (value: unknown, max: number): unknown[] => {
  if (!Array.isArray(value) || value.length > max) throw invalid();
  return value;
};

function decodeProtocol(value: unknown): MovementCaptureProtocol {
  const row = closed(value, ['cameraView', 'fps', 'trackerMode', 'plateCalibrated', 'plateDiameterMm', 'protocolFingerprint']);
  if (typeof row.plateCalibrated !== 'boolean') throw invalid();
  const diameter = maybe(row.plateDiameterMm, 50, 700);
  if (row.plateCalibrated !== (diameter !== null)) throw invalid();
  if (typeof row.protocolFingerprint !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._:-]{7,95}$/.test(row.protocolFingerprint)) throw invalid();
  return Object.freeze({ cameraView: oneOf(row.cameraView, ['side', 'oblique_45'] as const), fps: number(row.fps, 1, 240),
    trackerMode: oneOf(row.trackerMode, ['pose_only', 'pose_and_plate'] as const), plateCalibrated: row.plateCalibrated,
    plateDiameterMm: diameter, protocolFingerprint: row.protocolFingerprint });
}
function decodeSummary(value: unknown): MovementSummary {
  const row = closed(value, ['repCount', 'validFrameRatio', 'avgBottomKneeAngleDeg', 'avgBottomThighAngleDeg', 'avgTorsoLeanDeg',
    'avgEccentricSec', 'avgConcentricSec', 'maxHorizontalDriftPct', 'maxHorizontalDriftCm', 'meanConcentricVelocityMs', 'velocityLossPct']);
  return Object.freeze({ repCount: integer(row.repCount, 1, MOVEMENT_LIMITS.reps), validFrameRatio: number(row.validFrameRatio, 0, 1),
    avgBottomKneeAngleDeg: maybe(row.avgBottomKneeAngleDeg, 0, 180), avgBottomThighAngleDeg: maybe(row.avgBottomThighAngleDeg, -180, 180),
    avgTorsoLeanDeg: maybe(row.avgTorsoLeanDeg, -180, 180), avgEccentricSec: maybe(row.avgEccentricSec, 0, 60),
    avgConcentricSec: maybe(row.avgConcentricSec, 0, 60), maxHorizontalDriftPct: maybe(row.maxHorizontalDriftPct, 0, 100),
    maxHorizontalDriftCm: maybe(row.maxHorizontalDriftCm, 0, 200), meanConcentricVelocityMs: maybe(row.meanConcentricVelocityMs, 0, 5),
    velocityLossPct: maybe(row.velocityLossPct, -100, 100) });
}
function decodeRep(value: unknown): MovementRep {
  const row = closed(value, ['repIndex', 'bottomKneeAngleDeg', 'bottomThighAngleDeg', 'torsoLeanDeg', 'eccentricSec', 'pauseSec',
    'concentricSec', 'horizontalDriftPct', 'horizontalDriftCm', 'meanVelocityMs', 'status']);
  return Object.freeze({ repIndex: integer(row.repIndex, 1, MOVEMENT_LIMITS.reps), bottomKneeAngleDeg: maybe(row.bottomKneeAngleDeg, 0, 180),
    bottomThighAngleDeg: maybe(row.bottomThighAngleDeg, -180, 180), torsoLeanDeg: maybe(row.torsoLeanDeg, -180, 180),
    eccentricSec: maybe(row.eccentricSec, 0, 60), pauseSec: maybe(row.pauseSec, 0, 60), concentricSec: maybe(row.concentricSec, 0, 60),
    horizontalDriftPct: maybe(row.horizontalDriftPct, 0, 100), horizontalDriftCm: maybe(row.horizontalDriftCm, 0, 200),
    meanVelocityMs: maybe(row.meanVelocityMs, 0, 5), status: oneOf(row.status, ['pass', 'warn', 'issue'] as const) });
}
function decodeIssue(value: unknown): MovementIssue {
  const row = closed(value, ['code', 'severity', 'title', 'cue'], ['reps']);
  if (typeof row.code !== 'string' || !/^[a-z][a-z0-9_]{1,63}$/.test(row.code)) throw invalid();
  const reps = row.reps === undefined ? undefined : array(row.reps, MOVEMENT_LIMITS.reps).map(rep => integer(rep, 1, MOVEMENT_LIMITS.reps));
  return Object.freeze({ code: row.code, severity: oneOf(row.severity, ['low', 'medium', 'high'] as const), title: text(row.title, 80),
    cue: text(row.cue, 240), ...(reps ? { reps } : {}) });
}
const score = (value: unknown) => number(value, 0, 100);

export function decodeMovementAssessment(value: unknown): MovementAssessmentRecord {
  const row = closed(value, ['id', 'accountId', 'createdAt', 'schemaVersion', 'exerciseKind', 'captureMode', 'captureProtocol', 'summary',
    'reps', 'critique', 'capability'], ['exerciseLabel', 'workoutSessionId', 'exerciseOccurrenceId', 'setId', 'setRevision', 'bodyScanId', 'barPathSummary']);
  if (row.schemaVersion !== MOVEMENT_ASSESSMENT_SCHEMA_VERSION || typeof row.id !== 'string' || !/^[A-Za-z0-9-]{1,64}$/.test(row.id)
    || typeof row.accountId !== 'string' || !/^[A-Za-z0-9-]{1,64}$/.test(row.accountId)) throw invalid();
  const protocol = decodeProtocol(row.captureProtocol), summary = decodeSummary(row.summary);
  const reps = array(row.reps, MOVEMENT_LIMITS.reps).map(decodeRep);
  // Physical units never appear without a calibrated plate, in any layer of the saved result.
  if (!protocol.plateCalibrated && (summary.maxHorizontalDriftCm !== null || summary.meanConcentricVelocityMs !== null
    || reps.some(rep => rep.horizontalDriftCm !== null || rep.meanVelocityMs !== null))) throw invalid();
  if (reps.length > summary.repCount || new Set(reps.map(rep => rep.repIndex)).size !== reps.length
    || reps.some(rep => rep.repIndex > summary.repCount)) throw invalid();
  const critique = closed(row.critique, ['strengths', 'issues', 'proportionAdjusted']);
  if (typeof critique.proportionAdjusted !== 'boolean') throw invalid();
  const capability = closed(row.capability, ['depthConsistency', 'tempoControl', 'barPathEfficiency', 'romScore', 'overallScore']);
  const barPath = row.barPathSummary === undefined ? undefined : array(row.barPathSummary, MOVEMENT_LIMITS.barPathPoints).map(point => {
    const item = closed(point, ['x', 'y', 'phase', 'repIndex']);
    const repIndex = integer(item.repIndex, 1, summary.repCount);
    return Object.freeze({ x: number(item.x, 0, 1), y: number(item.y, 0, 1), phase: oneOf(item.phase, ['eccentric', 'concentric'] as const), repIndex });
  });
  return Object.freeze({
    id: row.id, accountId: row.accountId, createdAt: instant(row.createdAt), schemaVersion: MOVEMENT_ASSESSMENT_SCHEMA_VERSION,
    exerciseKind: oneOf(row.exerciseKind, MOVEMENT_EXERCISE_KINDS), captureMode: oneOf(row.captureMode, ['post_clip', 'live'] as const),
    ...(row.exerciseLabel === undefined ? {} : { exerciseLabel: text(row.exerciseLabel, 80) }),
    ...(row.workoutSessionId === undefined ? {} : { workoutSessionId: identifier(row.workoutSessionId) }),
    ...(row.exerciseOccurrenceId === undefined ? {} : { exerciseOccurrenceId: identifier(row.exerciseOccurrenceId) }),
    ...(row.setId === undefined ? {} : { setId: identifier(row.setId) }),
    ...(row.setRevision === undefined ? {} : { setRevision: integer(row.setRevision, 0, Number.MAX_SAFE_INTEGER) }),
    ...(row.bodyScanId === undefined ? {} : { bodyScanId: identifier(row.bodyScanId) }),
    captureProtocol: protocol, summary, reps: Object.freeze(reps) as MovementRep[],
    ...(barPath ? { barPathSummary: Object.freeze(barPath) as MovementBarPathPoint[] } : {}),
    critique: Object.freeze({ strengths: Object.freeze(array(critique.strengths, MOVEMENT_LIMITS.strengths).map(item => text(item, 160))) as string[],
      issues: Object.freeze(array(critique.issues, MOVEMENT_LIMITS.issues).map(decodeIssue)) as MovementIssue[],
      proportionAdjusted: critique.proportionAdjusted }),
    capability: Object.freeze({ depthConsistency: capability.depthConsistency === null ? null : score(capability.depthConsistency),
      tempoControl: capability.tempoControl === null ? null : score(capability.tempoControl),
      barPathEfficiency: capability.barPathEfficiency === null ? null : score(capability.barPathEfficiency),
      romScore: capability.romScore === null ? null : score(capability.romScore), overallScore: score(capability.overallScore) }),
  });
}
