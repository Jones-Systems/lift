// Only reviewable facts cross from the pose or live engines into the product review.
import {
  analyzeLiftSet, LIFT_CHECKS, type BodyProportionsInput, type ExerciseKind, type Joint,
  type LiftSetAnalysis, type LiftSetInput, type PlateCalibration, type PoseFrame,
} from '../../pose';
import { movementClaimApproved } from '../../pose/approvedClaims';
import { coverage } from '../../pose/geometry';
import { exerciseFamily } from '../../pose/liftReview';
import { FIXTURE_CLIPS, MOVEMENTS, generateClip, plateCalibrationFor, type GeneratedClip } from '../../pose/fixtures';
import { MIN_TRACKED_FRAME_SHARE } from '../../pose/thresholds';
import type {
  MovementAssessmentRecord, MovementCaptureMode, UnscoredReviewV2,
} from '../../api/movementAssessments';
import type { MovementSetSummary } from '../../native/movementVision';
import { MC } from './copy';
import { exerciseKindLabel } from './exerciseMapping';

export type ReviewLink = Pick<UnscoredReviewV2, 'workoutSessionId' | 'exerciseOccurrenceId' | 'setId' | 'setRevision'>;
export type MovementReview = {
  source: 'analysis' | 'live_summary' | 'saved';
  exercise: ExerciseKind;
  exerciseLabel: string;
  captureMode: MovementCaptureMode;
  sample: boolean;
  estimatedRepCount: number | null;
  canListReps?: boolean;
  visibility: string | null;
  saveInput: UnscoredReviewV2 | null;
  savedRecord?: MovementAssessmentRecord;
  createdAt: string;
};

type AnalysisOptions = {
  captureMode: MovementCaptureMode;
  sample?: boolean;
  exerciseLabel?: string;
  link?: ReviewLink;
};
const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,99}$/;
const id = (value: string | undefined) => value && IDENTIFIER.test(value) ? value : undefined;

function unscoredInput(options: AnalysisOptions, exerciseKind: ExerciseKind): UnscoredReviewV2 | null {
  if (options.sample || !movementClaimApproved('unscoredSave')) return null;
  const { workoutSessionId, exerciseOccurrenceId, setId, setRevision } = options.link ?? {};
  const workout = id(workoutSessionId);
  const occurrence = workout && id(exerciseOccurrenceId);
  const set = workout && id(setId);
  return { schemaVersion: 2, kind: 'unscored', exerciseKind, captureMode: options.captureMode, confirmedRepCount: null,
    ...(workout ? { workoutSessionId: workout } : {}), ...(occurrence ? { exerciseOccurrenceId: occurrence } : {}),
    ...(set ? { setId: set, ...(Number.isSafeInteger(setRevision) && setRevision! >= 0 ? { setRevision } : {}) } : {}),
  };
}

function freshReview(exercise: ExerciseKind, options: AnalysisOptions, source: 'analysis' | 'live_summary',
  estimate: number | null, visibility: string | null): MovementReview {
  return {
    source, exercise, exerciseLabel: options.exerciseLabel ?? exerciseKindLabel(exercise), captureMode: options.captureMode,
    sample: options.sample === true,
    estimatedRepCount: movementClaimApproved('editableRepCount') ? estimate : null,
    visibility: movementClaimApproved('visibilityLimits') ? visibility : null,
    createdAt: new Date().toISOString(), saveInput: unscoredInput(options, exercise),
  };
}

function visibilityLimit(analysis: LiftSetAnalysis, frames: readonly PoseFrame[]): string | null {
  if (analysis.abstained === 'camera_angle') return MC.filmSide;
  if (analysis.setup.includes('hard_to_see')) {
    const required = exerciseFamily(analysis.exercise) === 'press' ? ['Shoulder', 'Elbow', 'Wrist'] : ['Shoulder', 'Hip', 'Knee', 'Ankle'];
    const seen = required.map(joint => (['left', 'right'] as const).some(side =>
      coverage(frames, [`${side}${joint}` as Joint]) >= MIN_TRACKED_FRAME_SHARE));
    const missing = seen.indexOf(false);
    if (seen.includes(true) && missing >= 0) return MC.jointMissing(required[missing]!.toLowerCase());
  }
  if (analysis.abstained && analysis.abstained !== 'no_reps') return MC.reviewViewUnknown;
  return null;
}

function wholeSetCount(decision: MovementSetSummary['countAssessment']): number | null {
  return decision?.wholeSetSeen === 'yes' && Number.isSafeInteger(decision.count) && decision.count > 0
    ? decision.count : null;
}

export function reviewFromInput(input: LiftSetInput, options: AnalysisOptions): MovementReview {
  if (options.sample) return freshReview(input.exercise, options, 'analysis', null, null);
  if (input.frames.some((frame, index, frames) => !Number.isFinite(frame.t) || (index > 0 && frame.t <= frames[index - 1]!.t))) {
    return freshReview(input.exercise, options, 'analysis', null, MC.reviewViewUnknown);
  }
  const checks = LIFT_CHECKS[input.exercise].filter(movementClaimApproved);
  const analysis = analyzeLiftSet(input, checks);
  // Provisional rows can describe only the visible part of a set. When both
  // engines assessed the clip, either can withhold the estimate.
  const count = wholeSetCount(analysis.countAssessment);
  const estimate = input.nativeCountAssessment && wholeSetCount(input.nativeCountAssessment) !== count ? null : count;
  return {
    ...freshReview(input.exercise, options, 'analysis', estimate, visibilityLimit(analysis, input.frames)),
    canListReps: estimate === analysis.reps.length && analysis.reps.every(rep => rep.coverage >= MIN_TRACKED_FRAME_SHARE),
  };
}

export function reviewFromLiveSummary(summary: MovementSetSummary, options: Omit<AnalysisOptions, 'captureMode'> & {
  exercise: ExerciseKind;
}): MovementReview {
  const aligned = summary.exerciseKind === options.exercise;
  const poseSeen = aligned && summary.framesEvaluated > 0
    && summary.framesWithPose / summary.framesEvaluated >= MIN_TRACKED_FRAME_SHARE;
  const estimate = poseSeen && !options.sample ? wholeSetCount(summary.countAssessment) : null;
  return freshReview(options.exercise, { ...options, captureMode: 'live' }, 'live_summary', estimate, poseSeen ? null : MC.reviewViewUnknown);
}

export function reviewFromRecord(record: MovementAssessmentRecord): MovementReview {
  // All v1 measures, counts and prose lack the provenance required by the current review.
  return {
    source: 'saved', exercise: record.exerciseKind, exerciseLabel: exerciseKindLabel(record.exerciseKind),
    captureMode: record.captureMode, sample: false, estimatedRepCount: null, visibility: null,
    createdAt: record.createdAt, saveInput: null, savedRecord: record,
  };
}

export function confirmedRepCount(text: string): number | null {
  if (!/^[0-9]+$/.test(text)) return null;
  const count = Number(text);
  return Number.isSafeInteger(count) && count > 0 ? count : null;
}

export function badgeText(): string {
  return MC.savedCheck;
}

/** The built-in sample clip for a lift, generated deterministically. */
export function sampleClipFor(exercise: ExerciseKind, fps = 30): GeneratedClip {
  switch (exercise) {
    case 'squat': return FIXTURE_CLIPS.squat(fps);
    case 'rdl': return FIXTURE_CLIPS.hinge(fps);
    case 'hack_squat': return generateClip(MOVEMENTS.hackSquat, { fps });
    case 'deadlift': return generateClip(MOVEMENTS.deadlift, { fps });
    case 'bench_press': return generateClip(MOVEMENTS.bench, { fps });
    case 'overhead_press': return generateClip(MOVEMENTS.overheadPress, { fps });
  }
}

export function sampleInput(exercise: ExerciseKind, plateDiameterMm: number | null = null, proportions: BodyProportionsInput | null = null): LiftSetInput {
  const clip = sampleClipFor(exercise);
  const calibration: PlateCalibration = plateDiameterMm === null ? { calibrated: false } : plateCalibrationFor(clip, plateDiameterMm);
  return { exercise, frames: clip.frames, bar: clip.bar ?? null, protocol: { mode: 'offline', view: 'side', nominalFps: 30 }, calibration, proportions };
}
