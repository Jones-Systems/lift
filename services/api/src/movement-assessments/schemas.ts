import { z } from 'zod';

// Derived Movement Assessments only. A saved assessment holds numbers, short coaching text and a downsampled
// normalized bar path. Video, photos, frames, landmarks and device identifiers are never accepted or stored.

export const MOVEMENT_ASSESSMENT_SCHEMA_VERSION = 1 as const;
export const MOVEMENT_CAPABILITIES_SCHEMA = 'form.movement-capabilities/v1' as const;

export const movementExerciseKinds = ['squat', 'hack_squat', 'rdl', 'deadlift', 'bench_press', 'overhead_press'] as const;
export type MovementExerciseKind = typeof movementExerciseKinds[number];

export const movementAssessmentLimits = Object.freeze({
  bodyBytes: 48 * 1024, recordBytes: 48 * 1024, reps: 50, barPathPoints: 120, strengths: 8, issues: 12,
  label: 80, title: 80, cue: 240, strength: 160, identifier: 100, fingerprint: 96,
});

// Marker for the one invariant the service reports with its own code. Messages never leave the service.
export const UNCALIBRATED_METRIC_MESSAGE = 'uncalibrated_metric';

const identifier = z.string().min(1).max(movementAssessmentLimits.identifier).regex(/^[A-Za-z0-9][A-Za-z0-9._:-]*$/);
const fingerprint = z.string().min(8).max(movementAssessmentLimits.fingerprint).regex(/^[A-Za-z0-9][A-Za-z0-9._:-]*$/);
const text = (max: number) => z.string().trim().min(1).max(max);
const num = (min: number, max: number) => z.number().finite().min(min).max(max);
const nullable = (min: number, max: number) => num(min, max).nullable();
const score = num(0, 100);
const fraction = num(0, 1);

export const movementCaptureProtocolSchema = z.object({
  cameraView: z.enum(['side', 'oblique_45']),
  fps: num(1, 240),
  trackerMode: z.enum(['pose_only', 'pose_and_plate']),
  plateCalibrated: z.boolean(),
  plateDiameterMm: nullable(50, 700),
  protocolFingerprint: fingerprint,
  // Width over height of the filmed picture, so a saved bar path can be drawn in proportion. Older clips have none.
  aspectRatio: num(0.2, 5).optional(),
}).strict().superRefine((protocol, context) => {
  if (protocol.plateCalibrated !== (protocol.plateDiameterMm !== null)) {
    context.addIssue({ code: 'custom', message: 'A plate diameter is recorded exactly when the plate is calibrated.' });
  }
});

export const movementSummarySchema = z.object({
  repCount: z.number().int().min(1).max(movementAssessmentLimits.reps),
  totalRepCount: z.number().int().min(movementAssessmentLimits.reps + 1).max(Number.MAX_SAFE_INTEGER).optional(),
  validFrameRatio: fraction,
  avgBottomKneeAngleDeg: nullable(0, 180),
  avgBottomElbowAngleDeg: nullable(0, 180).optional(),
  avgBottomThighAngleDeg: nullable(-180, 180),
  avgTorsoLeanDeg: nullable(-180, 180),
  avgEccentricSec: nullable(0, 60),
  avgConcentricSec: nullable(0, 60),
  maxHorizontalDriftPct: nullable(0, 100),
  maxHorizontalDriftCm: nullable(0, 200),
  meanConcentricVelocityMs: nullable(0, 5),
  velocityLossPct: nullable(-100, 100),
}).strict();

export const movementRepSchema = z.object({
  repIndex: z.number().int().min(1).max(movementAssessmentLimits.reps),
  bottomKneeAngleDeg: nullable(0, 180),
  bottomElbowAngleDeg: nullable(0, 180).optional(),
  bottomThighAngleDeg: nullable(-180, 180),
  torsoLeanDeg: nullable(-180, 180),
  eccentricSec: nullable(0, 60),
  pauseSec: nullable(0, 60),
  concentricSec: nullable(0, 60),
  horizontalDriftPct: nullable(0, 100),
  horizontalDriftCm: nullable(0, 200),
  meanVelocityMs: nullable(0, 5),
  status: z.enum(['pass', 'warn', 'issue']),
}).strict();

export const movementBarPathPointSchema = z.object({
  x: fraction, y: fraction, phase: z.enum(['eccentric', 'concentric']),
  repIndex: z.number().int().min(1).max(movementAssessmentLimits.reps),
}).strict();

export const movementCritiqueSchema = z.object({
  strengths: z.array(text(movementAssessmentLimits.strength)).max(movementAssessmentLimits.strengths),
  issues: z.array(z.object({
    code: z.string().regex(/^[a-z][a-z0-9_]{1,63}$/),
    severity: z.enum(['low', 'medium', 'high']),
    title: text(movementAssessmentLimits.title),
    cue: text(movementAssessmentLimits.cue),
    reps: z.array(z.number().int().min(1).max(movementAssessmentLimits.reps)).max(movementAssessmentLimits.reps).optional(),
  }).strict()).max(movementAssessmentLimits.issues),
  proportionAdjusted: z.boolean(),
}).strict();

export const movementCapabilityScoresSchema = z.object({
  depthConsistency: score.nullable(), tempoControl: score.nullable(), barPathEfficiency: score.nullable(),
  romScore: score.nullable(), overallScore: score,
}).strict();

export const movementAssessmentInputSchema = z.object({
  schemaVersion: z.literal(MOVEMENT_ASSESSMENT_SCHEMA_VERSION),
  exerciseKind: z.enum(movementExerciseKinds),
  exerciseLabel: text(movementAssessmentLimits.label).optional(),
  workoutSessionId: identifier.optional(),
  exerciseOccurrenceId: identifier.optional(),
  setId: identifier.optional(),
  setRevision: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER).optional(),
  bodyScanId: identifier.optional(),
  captureMode: z.enum(['post_clip', 'live']),
  captureProtocol: movementCaptureProtocolSchema,
  summary: movementSummarySchema,
  reps: z.array(movementRepSchema).max(movementAssessmentLimits.reps),
  barPathSummary: z.array(movementBarPathPointSchema).max(movementAssessmentLimits.barPathPoints).optional(),
  critique: movementCritiqueSchema,
  capability: movementCapabilityScoresSchema,
}).strict().superRefine((input, context) => {
  const issue = (message: string) => context.addIssue({ code: 'custom', message });
  const calibrated = input.captureProtocol.plateCalibrated;
  // Physical units need a calibrated plate: without one only unitless percentages are meaningful.
  if (!calibrated && (input.summary.maxHorizontalDriftCm !== null || input.summary.meanConcentricVelocityMs !== null ||
    input.reps.some(rep => rep.horizontalDriftCm !== null || rep.meanVelocityMs !== null))) {
    issue(UNCALIBRATED_METRIC_MESSAGE);
  }
  if (input.setRevision !== undefined && input.setId === undefined) issue('A set revision requires its set.');
  if (input.summary.totalRepCount !== undefined && input.summary.repCount !== movementAssessmentLimits.reps) {
    issue('Only a set with the full window of counted reps can report a larger total.');
  }
  if (input.exerciseKind !== 'bench_press' && input.exerciseKind !== 'overhead_press' &&
    (input.summary.avgBottomElbowAngleDeg != null || input.reps.some(rep => rep.bottomElbowAngleDeg != null))) {
    issue('Only a press has a bottom elbow angle.');
  }
  const indexes = input.reps.map(rep => rep.repIndex);
  if (new Set(indexes).size !== indexes.length || input.reps.length > input.summary.repCount ||
    indexes.some(index => index > input.summary.repCount)) issue('Rep records must be unique and within the rep count.');
  if (input.barPathSummary?.some(point => point.repIndex > input.summary.repCount)) issue('Bar path points must belong to a counted rep.');
  const codes = input.critique.issues.map(item => item.code);
  if (new Set(codes).size !== codes.length) issue('Each fault code appears once.');
  if (input.critique.issues.some(item => item.reps?.some(rep => rep > input.summary.repCount))) issue('Fault reps must be counted reps.');
});

export type MovementAssessmentInput = z.infer<typeof movementAssessmentInputSchema>;
export type MovementAssessmentRecord = MovementAssessmentInput & { id: string; accountId: string; createdAt: string };

export const unscoredReviewSchema = z.object({
  schemaVersion: z.literal(2), kind: z.literal('unscored'),
  exerciseKind: z.enum(movementExerciseKinds), captureMode: z.enum(['post_clip', 'live']),
  workoutSessionId: identifier.optional(), exerciseOccurrenceId: identifier.optional(),
  setId: identifier.optional(), setRevision: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER).optional(),
  confirmedRepCount: z.number().int().positive().max(Number.MAX_SAFE_INTEGER).nullable(),
}).strict().refine(input => input.setRevision === undefined || input.setId !== undefined);

export const unscoredReviewRecordSchema = unscoredReviewSchema.safeExtend({
  id: z.uuid(), accountId: z.uuid(), createdAt: z.iso.datetime(),
}).strict();
export type UnscoredReviewV2 = z.infer<typeof unscoredReviewSchema>;
export type UnscoredReviewRecord = z.infer<typeof unscoredReviewRecordSchema>;
export const MOVEMENT_HISTORY_SCHEMA = 'form.movement-history/v2' as const;

export const movementListQuerySchema = z.object({
  exerciseKind: z.enum(movementExerciseKinds).optional(),
  workoutSessionId: identifier.optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
}).strict();
export const movementCapabilitiesQuerySchema = z.object({ exerciseKind: z.enum(movementExerciseKinds).optional() }).strict();
