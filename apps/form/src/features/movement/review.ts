// One review model for every source a Form Check can come from: a full on-device analysis (post-clip, a live
// replay or the built-in sample), a saved assessment from Progress, or the live count alone. Everything here is
// pure and deterministic; the save payload holds derived numbers and short coaching text only, never media,
// frames or landmarks. Physical units (cm, m/s) appear only with a confirmed plate. A live set with no replay is
// reviewed from the native tracker's own per-rep measurements and saves the same way (no video file is involved).
import {
  analyzeLiftSet, closeChecks, computeMovementCapability, critiqueLiftSet, POSE_COPY, steadyFrames, unseenChecks, withheldSentence,
  type BodyProportionsInput, type CheckId, type CheckStatus,
  type ExerciseKind, type LiftSetAnalysis, type LiftSetInput, type PlateCalibration, type PoseFrame,
} from '../../pose';
import { cueFor, expectedLeanText, issueSentence, passSentence, repsText, summaryText, withConfidence, type FindingFacts } from '../../pose/copy';
import { coefficientOfVariation, standardDeviation } from '../../pose/geometry';
import type { CritiqueSeverity } from '../../pose/types';
import { exerciseFamily, gradeAbove, gradeBelow, type SizedStatus } from '../../pose/liftReview';
import {
  CLOSE_CALL, CLOSE_CALL_UNKNOWN_ROLL_DEG, DEPTH_PASS_MAX_THIGH_ABOVE_LEVEL_DEG, ENGINE_VERSION, HIGH_CONFIDENCE_JOINT, JOINT_CONFIDENCE_GATE, LOCKOUT_ELBOW_MIN_DEG, LOCKOUT_HIP_MIN_DEG, LOCKOUT_ISSUE_SHORTFALL_DEG,
  MIN_TRACKED_FRAME_SHARE, SCORE_DEPTH_SPREAD_PER_DEG, SCORE_STATUS_POINTS, SCORE_TEMPO_CV_PENALTY, SCORE_WEIGHTS, TEMPO_ISSUE_SHARE_OF_MIN,
  TEMPO_TARGETS, TORSO_LEAN_ISSUE_EXTRA_DEG, TORSO_LEAN_TOLERANCE_DEG,
} from '../../pose/thresholds';
import { FIXTURE_CLIPS, MOVEMENTS, generateClip, plateCalibrationFor, type GeneratedClip } from '../../pose/fixtures';
import {
  MOVEMENT_LIMITS, type MovementAssessmentInput, type MovementAssessmentRecord, type MovementBarPathPoint, type MovementCaptureMode,
  type MovementIssue, type MovementSeverity,
} from '../../api/movementAssessments';
import type { SavedBodyProportions } from '../../body/scan/proportions';
import type { BodyProportionsHint, MovementSetSummary } from '../../native/movementVision';
import { PROPORTION_RANGES, isCalibrated } from '../../native/movementVision';
import { MC } from './copy';
import { exerciseKindLabel } from './exerciseMapping';

export type ReviewStatus = CheckStatus;
export type Family = 'squat' | 'hinge' | 'press';

export type ReviewRep = {
  /** One-based, as shown. */
  rep: number;
  status: ReviewStatus;
  kneeAngleDeg: number | null;
  thighAngleDeg: number | null;
  elbowAngleDeg: number | null;
  torsoLeanDeg: number | null;
  eccentricS: number | null;
  pauseS: number | null;
  concentricS: number | null;
  /** Largest sideways drift from the starting plumb line, as a share of the rep's vertical travel. */
  driftPct: number | null;
  /** Only with a confirmed plate. */
  driftCm: number | null;
  /** Only with a confirmed plate. */
  velocityMps: number | null;
};

export type ReviewIssue = {
  code: string; title: string; severity: CritiqueSeverity; reps: number[]; seen: string | null; cue: string; note: string | null;
};
export type ReviewScores = { overall: number | null; depth: number | null; tempo: number | null; barPath: number | null; rom: number | null };
export type ReplayPath = { rep: number; phase: 'eccentric' | 'concentric'; points: readonly { x: number; y: number; t?: number }[] };
export type ReplayRep = { rep: number; startT: number; turnT: number; holdEndT: number; endT: number; depthPass: boolean; bottomFrame: number | null };

/** Everything the bar path view draws. Frames are present only for a fresh on-device analysis. */
export type Replay = {
  aspectRatio: number;
  family: Family;
  side: 'left' | 'right';
  paths: readonly ReplayPath[];
  frames: readonly PoseFrame[];
  reps: readonly ReplayRep[];
};

export type ReviewLink = {
  workoutSessionId?: string; exerciseOccurrenceId?: string; setId?: string; setRevision?: number;
};

export type MovementReview = {
  source: 'analysis' | 'saved' | 'live_summary';
  exercise: ExerciseKind;
  exerciseLabel: string;
  captureMode: MovementCaptureMode;
  /** Built-in sample data: shown, never saved. */
  sample: boolean;
  status: 'reviewed' | 'abstained';
  summary: string;
  scope: string;
  calibration: { calibrated: boolean; plateDiameterMm: number | null };
  trackerMode: 'pose_only' | 'pose_and_plate';
  proportionAdjusted: boolean;
  reps: readonly ReviewRep[];
  strengths: readonly string[];
  issues: readonly ReviewIssue[];
  /** Checks the camera couldn't follow or that landed too close to the line to call, named with the reason. */
  notSeen: readonly string[];
  notes: readonly string[];
  scores: ReviewScores;
  replay: Replay | null;
  /** The derived-only save payload, or null with the reason it can't be saved. */
  saveInput: MovementAssessmentInput | null;
  saveBlocked: string | null;
  savedId: string | null;
  savedRecord?: MovementAssessmentRecord;
  createdAt: string | null;
};

const DEPTH_CHECK: Record<Family, CheckId> = { squat: 'depth', hinge: 'hingeKnees', press: 'pressDepth' };
const NO_SCORES: ReviewScores = Object.freeze({ overall: null, depth: null, tempo: null, barPath: null, rom: null });
const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,99}$/;

const round = (value: number, digits: number) => { const f = 10 ** digits; return Math.round(value * f) / f; };
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const finite = (value: number | null | undefined): value is number => typeof value === 'number' && Number.isFinite(value);
const mean = (values: readonly (number | null | undefined)[]): number | null => {
  const list = values.filter(finite);
  return list.length ? list.reduce((a, b) => a + b, 0) / list.length : null;
};
const maxOf = (values: readonly (number | null | undefined)[]): number | null => {
  const list = values.filter(finite);
  return list.length ? Math.max(...list) : null;
};
const maybe = (value: number | null, digits: number, min: number, max: number): number | null =>
  value === null ? null : round(clamp(value, min, max), digits);
const trim = (text: string, max: number) => (text.length <= max ? text : `${text.slice(0, max - 1).trimEnd()}…`);
const snake = (id: string) => id.replace(/([A-Z])/g, '_$1').toLowerCase();

/** Body Scan ratios in the pose core's shape. Medium or high confidence only (saved scans never hold low). */
export function coreProportions(saved: SavedBodyProportions | null): BodyProportionsInput | null {
  if (!saved) return null;
  return { torsoToLeg: saved.torsoToLegMidpoint, femurToTibia: saved.femurToTibiaRatio,
    upperArmToForearm: saved.upperArmToForearm, confidence: saved.confidence };
}

/** Body Scan ratios for the native module, keeping only values inside the range it accepts. */
export function nativeProportions(saved: SavedBodyProportions | null): BodyProportionsHint | null {
  if (!saved) return null;
  const hint: BodyProportionsHint = {};
  const within = (value: number, [low, high]: readonly [number, number]) => finite(value) && value >= low && value <= high;
  if (within(saved.torsoToLegMidpoint, PROPORTION_RANGES.torsoToLeg)) hint.torsoToLeg = saved.torsoToLegMidpoint;
  if (within(saved.femurToTibiaRatio, PROPORTION_RANGES.femurToTibia)) hint.femurToTibia = saved.femurToTibiaRatio;
  return Object.keys(hint).length ? hint : null;
}

/**
 * The server's protocol key: every field the pose core says changes what the scores mean, plus the plate, so a
 * cohort never mixes calibrated and uncalibrated sets. Restricted to the characters the API accepts.
 */
export function assessmentFingerprint(coreFingerprint: string, plateDiameterMm: number | null): string {
  const fields = coreFingerprint.split('|').map(part => part.slice(part.indexOf(':') + 1));
  return ['v1', ...fields, plateDiameterMm === null ? 'p0' : `p${Math.round(plateDiameterMm)}`].join('.')
    .replace(/[^A-Za-z0-9._:-]/g, '-').slice(0, 96);
}

/** Nearest frame index to a time. Frames are in time order. */
function frameAt(frames: readonly PoseFrame[], t: number): number | null {
  if (!frames.length) return null;
  let best = 0;
  for (let i = 1; i < frames.length; i += 1) if (Math.abs(frames[i]!.t - t) < Math.abs(frames[best]!.t - t)) best = i;
  return best;
}

function replayOf(analysis: LiftSetAnalysis, frames: readonly PoseFrame[]): Replay {
  const family = exerciseFamily(analysis.exercise);
  const paths: ReplayPath[] = [];
  for (const segment of analysis.bar.segments) {
    // The held bottom and lockout belong to the phase they end; drawing them keeps each rep one continuous line.
    const phase = segment.phase === 'eccentric' || segment.phase === 'bottom' ? 'eccentric' : 'concentric';
    const points = segment.points.map(p => ({ x: p.x, y: p.y, t: p.t }));
    const last = paths[paths.length - 1];
    if (last && last.rep === segment.rep + 1 && last.phase === phase) paths[paths.length - 1] = { ...last, points: [...last.points, ...points] };
    else paths.push({ rep: segment.rep + 1, phase, points });
  }
  return {
    aspectRatio: frames[0]?.aspectRatio ?? 9 / 16, family, side: analysis.side, paths, frames,
    reps: analysis.reps.map(rep => ({
      rep: rep.index + 1, startT: rep.startT, turnT: rep.turnT, holdEndT: rep.turnT + rep.pauseS, endT: rep.endT,
      depthPass: rep.checks.some(c => c.id === DEPTH_CHECK[family] && c.status === 'pass'),
      bottomFrame: frameAt(frames, rep.measures.bottomT),
    })),
  };
}

export type AnalysisOptions = {
  captureMode: MovementCaptureMode;
  sample?: boolean;
  exerciseLabel?: string;
  link?: ReviewLink;
  bodyScanId?: string | null;
};

/** Runs the pose core end to end (analysis, critique, capability) and builds the review and its save payload. */
export function reviewFromInput(input: LiftSetInput, options: AnalysisOptions): MovementReview {
  const analysis = analyzeLiftSet(input);
  const critique = critiqueLiftSet(analysis);
  const capability = computeMovementCapability(analysis);
  const calibrated = analysis.calibration.calibrated && !!input.calibration?.calibrated;
  const plateDiameterMm = calibrated && input.calibration?.calibrated ? input.calibration.plateDiameterMm : null;
  const statusOf = (i: number): ReviewStatus => critique.rows[i]?.status ?? 'withheld';
  const reps: ReviewRep[] = analysis.reps.map((rep, i) => statusOf(i) === 'withheld' ? unmeasuredRep(rep.index + 1) : ({
    rep: rep.index + 1,
    status: statusOf(i),
    kneeAngleDeg: rep.measures.minKneeAngleDeg,
    thighAngleDeg: rep.measures.bottomThighAngleDeg,
    elbowAngleDeg: rep.measures.minElbowAngleDeg,
    torsoLeanDeg: rep.measures.bottomTorsoLeanDeg,
    eccentricS: rep.eccentricS, pauseS: rep.pauseS, concentricS: rep.concentricS,
    driftPct: rep.bar ? rep.bar.plumbDriftShareOfTravel * 100 : null,
    driftCm: calibrated && rep.bar ? rep.bar.plumbDriftCm : null,
    velocityMps: calibrated && rep.velocity.status === 'measured' ? rep.velocity.meanConcentricMps : null,
  }));
  const issues: ReviewIssue[] = critique.issues.map(issue => ({
    code: snake(issue.id), title: POSE_COPY.labels[issue.id], severity: issue.severity, reps: issue.reps, seen: issue.seen,
    cue: issue.cue, note: issue.note,
  }));
  const scores: ReviewScores = {
    overall: capability.overallScore, depth: capability.scores.depthConsistency, tempo: capability.scores.tempoControl,
    barPath: capability.scores.barPathEfficiency, rom: capability.scores.romScore,
  };
  const review: MovementReview = {
    source: 'analysis', exercise: analysis.exercise, exerciseLabel: options.exerciseLabel ?? exerciseKindLabel(analysis.exercise),
    captureMode: options.captureMode, sample: options.sample === true,
    status: critique.status, summary: critique.summary, scope: critique.scope,
    calibration: { calibrated, plateDiameterMm },
    trackerMode: analysis.bar.source === 'tracker' ? 'pose_and_plate' : 'pose_only',
    proportionAdjusted: analysis.proportions.source === 'body_scan',
    reps, strengths: critique.wentWell, issues, notSeen: [...unseenChecks(analysis), ...closeChecks(analysis)], notes: critique.notes, scores,
    replay: critique.status === 'reviewed' ? replayOf(analysis, steadyFrames(input.frames, input.rollDeg ?? null)) : null,
    saveInput: null, saveBlocked: null, savedId: null, createdAt: null,
  };
  if (review.sample) return { ...review, saveBlocked: MC.saveSampleBlocked };
  if (critique.status !== 'reviewed' || reps.length === 0 || !anyScore(scores)) return { ...review, saveBlocked: MC.saveAbstained };
  const fingerprint = assessmentFingerprint(capability.protocolFingerprint, plateDiameterMm);
  return { ...review, saveInput: assessmentInput(review, {
    fps: analysis.protocol.nominalFps || 30, coverage: analysis.coverage,
    velocityLossPct: analysis.velocity.status === 'measured' ? analysis.velocity.lossPct : null,
  }, fingerprint, options) };
}

function barPathSummary(paths: readonly ReplayPath[], repCount: number): MovementBarPathPoint[] {
  const all = paths.filter(p => p.rep <= repCount).flatMap(p => p.points.map(point => ({ ...point, phase: p.phase, repIndex: p.rep })));
  if (!all.length) return [];
  const step = Math.max(1, Math.ceil(all.length / MOVEMENT_LIMITS.barPathPoints));
  const kept = all.filter((_, i) => i % step === 0).slice(0, MOVEMENT_LIMITS.barPathPoints);
  return kept.map(p => ({ x: round(clamp(p.x, 0, 1), 4), y: round(clamp(p.y, 0, 1), 4), phase: p.phase, repIndex: p.repIndex }));
}

/** With no part scored there is nothing to compare later, so there is nothing to save. */
const anyScore = ({ depth, tempo, barPath, rom }: ReviewScores) => [depth, tempo, barPath, rom].some(score => score !== null);

const severityOf = (severity: ReviewIssue['severity']): MovementSeverity => (severity === 'issue' ? 'high' : 'medium');

/** The few set-level facts the payload needs beyond the review: capture rate, pose coverage and speed loss (calibrated only). */
type AssessmentFacts = { fps: number; coverage: number; velocityLossPct: number | null };

function assessmentInput(review: MovementReview, facts: AssessmentFacts, fingerprint: string, options: AnalysisOptions): MovementAssessmentInput {
  const repCount = Math.min(review.reps.length, MOVEMENT_LIMITS.reps);
  const calibrated = review.calibration.calibrated;
  const shown = review.reps.slice(0, repCount);
  const press = exerciseFamily(review.exercise) === 'press';
  const avgElbow = press ? maybe(mean(shown.map(r => r.elbowAngleDeg)), 1, 0, 180) : null;
  const link = options.link ?? {};
  const id = (value: string | null | undefined) => (typeof value === 'string' && IDENTIFIER.test(value) ? value : undefined);
  const issues: MovementIssue[] = review.issues.slice(0, MOVEMENT_LIMITS.issues).map(issue => ({
    code: issue.code.slice(0, 64), severity: severityOf(issue.severity), title: trim(issue.severity === 'unsized' ? MC.unsizedTitle(issue.title) : issue.title, 80), cue: trim(issue.cue, 240),
    ...(issue.reps.length ? { reps: issue.reps.filter(r => r >= 1 && r <= repCount) } : {}),
  }));
  const velocities = shown.map(r => r.velocityMps);
  const shape = review.replay?.aspectRatio ?? null, [narrowest, widest] = MOVEMENT_LIMITS.aspectRatio;
  const input: MovementAssessmentInput = {
    schemaVersion: 1,
    exerciseKind: review.exercise,
    exerciseLabel: trim(review.exerciseLabel, 80),
    ...(id(link.workoutSessionId) ? { workoutSessionId: link.workoutSessionId } : {}),
    ...(id(link.exerciseOccurrenceId) ? { exerciseOccurrenceId: link.exerciseOccurrenceId } : {}),
    ...(id(link.setId) ? { setId: link.setId } : {}),
    ...(Number.isSafeInteger(link.setRevision) && link.setRevision! >= 0 ? { setRevision: link.setRevision } : {}),
    ...(id(options.bodyScanId) && review.proportionAdjusted ? { bodyScanId: options.bodyScanId! } : {}),
    captureMode: review.captureMode,
    captureProtocol: {
      cameraView: 'side', fps: clamp(facts.fps, 1, 240), trackerMode: review.trackerMode,
      plateCalibrated: calibrated, plateDiameterMm: calibrated ? review.calibration.plateDiameterMm : null, protocolFingerprint: fingerprint,
      ...(shape !== null && shape >= narrowest && shape <= widest ? { aspectRatio: round(shape, 4) } : {}),
    },
    summary: {
      repCount,
      ...(review.reps.length > repCount ? { totalRepCount: review.reps.length } : {}),
      ...(avgElbow === null ? {} : { avgBottomElbowAngleDeg: avgElbow }),
      validFrameRatio: round(clamp(facts.coverage, 0, 1), 3),
      avgBottomKneeAngleDeg: maybe(mean(shown.map(r => r.kneeAngleDeg)), 1, 0, 180),
      avgBottomThighAngleDeg: maybe(mean(shown.map(r => r.thighAngleDeg)), 1, -180, 180),
      avgTorsoLeanDeg: maybe(mean(shown.map(r => r.torsoLeanDeg)), 1, -180, 180),
      avgEccentricSec: maybe(mean(shown.map(r => r.eccentricS)), 2, 0, 60),
      avgConcentricSec: maybe(mean(shown.map(r => r.concentricS)), 2, 0, 60),
      maxHorizontalDriftPct: maybe(maxOf(shown.map(r => r.driftPct)), 1, 0, 100),
      maxHorizontalDriftCm: calibrated ? maybe(maxOf(shown.map(r => r.driftCm)), 1, 0, 200) : null,
      meanConcentricVelocityMs: calibrated ? maybe(mean(velocities), 2, 0, 5) : null,
      velocityLossPct: calibrated ? maybe(facts.velocityLossPct, 1, -100, 100) : null,
    },
    // A rep the engine couldn't measure, call or size has no honest pass/watch/issue status, so it isn't saved as one.
    reps: shown.filter(r => r.status !== 'withheld' && r.status !== 'close' && r.status !== 'unsized').map(r => ({
      repIndex: r.rep,
      ...(press && finite(r.elbowAngleDeg) ? { bottomElbowAngleDeg: maybe(r.elbowAngleDeg, 1, 0, 180) } : {}),
      bottomKneeAngleDeg: maybe(r.kneeAngleDeg, 1, 0, 180),
      bottomThighAngleDeg: maybe(r.thighAngleDeg, 1, -180, 180),
      torsoLeanDeg: maybe(r.torsoLeanDeg, 1, -180, 180),
      eccentricSec: maybe(r.eccentricS, 2, 0, 60), pauseSec: maybe(r.pauseS, 2, 0, 60), concentricSec: maybe(r.concentricS, 2, 0, 60),
      horizontalDriftPct: maybe(r.driftPct, 1, 0, 100),
      horizontalDriftCm: calibrated ? maybe(r.driftCm, 1, 0, 200) : null,
      meanVelocityMs: calibrated ? maybe(r.velocityMps, 2, 0, 5) : null,
      status: r.status as 'pass' | 'warn' | 'issue',
    })),
    barPathSummary: review.replay ? barPathSummary(review.replay.paths, repCount) : [],
    critique: {
      strengths: review.strengths.slice(0, MOVEMENT_LIMITS.strengths).map(text => trim(text, 160)),
      issues, proportionAdjusted: review.proportionAdjusted,
    },
    capability: {
      depthConsistency: review.scores.depth, tempoControl: review.scores.tempo, barPathEfficiency: review.scores.barPath,
      romScore: review.scores.rom, overallScore: review.scores.overall,
    },
  };
  return input;
}

/** A saved assessment, shown read-only from Progress or a Workout badge. Skeleton replay isn't stored. */
export function reviewFromRecord(record: MovementAssessmentRecord): MovementReview {
  const calibrated = record.captureProtocol.plateCalibrated;
  const paths: ReplayPath[] = [];
  for (const point of record.barPathSummary ?? []) {
    const last = paths[paths.length - 1];
    const xy = { x: point.x, y: point.y };
    if (last && last.rep === point.repIndex && last.phase === point.phase) paths[paths.length - 1] = { ...last, points: [...last.points, xy] };
    else paths.push({ rep: point.repIndex, phase: point.phase, points: [xy] });
  }
  const family = exerciseFamily(record.exerciseKind);
  const reps: ReviewRep[] = Array.from({ length: record.summary.repCount }, (_, i) => {
    const saved = record.reps.find(r => r.repIndex === i + 1);
    return {
      rep: i + 1, status: saved?.status ?? 'withheld',
      kneeAngleDeg: saved?.bottomKneeAngleDeg ?? null, thighAngleDeg: saved?.bottomThighAngleDeg ?? null,
      elbowAngleDeg: family === 'press' ? saved?.bottomElbowAngleDeg ?? null : null,
      torsoLeanDeg: saved?.torsoLeanDeg ?? null, eccentricS: saved?.eccentricSec ?? null, pauseS: saved?.pauseSec ?? null,
      concentricS: saved?.concentricSec ?? null, driftPct: saved?.horizontalDriftPct ?? null,
      driftCm: calibrated ? saved?.horizontalDriftCm ?? null : null, velocityMps: calibrated ? saved?.meanVelocityMs ?? null : null,
    };
  });
  const scope = POSE_COPY.review.scope[family];
  return {
    source: 'saved', exercise: record.exerciseKind, exerciseLabel: record.exerciseLabel ?? exerciseKindLabel(record.exerciseKind),
    captureMode: record.captureMode, sample: false, status: 'reviewed',
    summary: MC.repsSummary(record.summary.totalRepCount ?? record.summary.repCount), scope,
    calibration: { calibrated, plateDiameterMm: record.captureProtocol.plateDiameterMm },
    trackerMode: record.captureProtocol.trackerMode, proportionAdjusted: record.critique.proportionAdjusted,
    reps, strengths: record.critique.strengths,
    issues: record.critique.issues.map(issue => ({ code: issue.code, title: issue.title, severity: issue.severity === 'high' ? 'issue' : 'warn',
      reps: issue.reps ?? [], seen: null, cue: issue.cue, note: null })),
    // A saved check keeps no reasons, but it has no range score exactly when the depth or finish wasn't seen.
    notSeen: record.capability.romScore === null ? [`${MC.scores.rom}: ${withheldSentence('joints_not_seen')}`] : [],
    notes: calibrated ? [] : [POSE_COPY.review.speedWithheld],
    scores: { overall: record.capability.overallScore, depth: record.capability.depthConsistency, tempo: record.capability.tempoControl,
      barPath: record.capability.barPathEfficiency, rom: record.capability.romScore },
    replay: paths.length ? { aspectRatio: record.captureProtocol.aspectRatio ?? 9 / 16, family, side: 'left', paths, frames: [], reps: [] } : null,
    saveInput: null, saveBlocked: null, savedId: record.id, savedRecord: record, createdAt: record.createdAt,
  };
}

// A live set with no replay ---------------------------------------------------------------------------------------------

type LiveRep = MovementSetSummary['reps'][number];
type Grade = SizedStatus;
type LiveCheck = 'zone' | 'eccentricTempo' | 'torsoLean' | 'lockout';
type LiveGrades = Record<LiveCheck, Grade | null>;

/** Shown order: the native depth zone first, then the checks the tracker's per-rep angles can grade. */
const LIVE_CHECKS: readonly LiveCheck[] = ['zone', 'eccentricTempo', 'torsoLean', 'lockout'];
const GRADE_RANK: Record<Grade, number> = { pass: 0, close: 1, warn: 2, issue: 3 };
const worstOf = (grades: readonly (Grade | null)[]): Grade | null =>
  grades.reduce<Grade | null>((w, g) => (g && (!w || GRADE_RANK[g] > GRADE_RANK[w]) ? g : w), null);
const rangeOfFinite = (values: readonly (number | null)[]): [number, number] | null => {
  const list = values.filter(finite);
  return list.length ? [Math.min(...list), Math.max(...list)] : null;
};

/** Per-rep grades from the tracker's own measurements. A rep the tracker barely saw is not graded at all. */
function gradeLiveRep(rep: LiveRep, exercise: ExerciseKind): LiveGrades {
  const none: LiveGrades = { zone: null, eccentricTempo: null, torsoLean: null, lockout: null };
  if (!finite(rep.meanPoseConfidence) || rep.meanPoseConfidence < JOINT_CONFIDENCE_GATE) return none;
  const family = exerciseFamily(exercise);
  const tempo = TEMPO_TARGETS[exercise];
  const lockoutAngle = family === 'press' ? rep.maxElbowDeg : rep.maxHipDeg;
  const lockoutMin = family === 'press' ? LOCKOUT_ELBOW_MIN_DEG : LOCKOUT_HIP_MIN_DEG;
  const leanLimit = exercise === 'squat' && finite(rep.expectedMaxTorsoLeanDeg) ? rep.expectedMaxTorsoLeanDeg + TORSO_LEAN_TOLERANCE_DEG : null;
  // The live zone turns on one frame at level or lower, so a thigh near level is no surer here than in a full review.
  const closeDepth = family === 'squat' && finite(rep.minThighDeg)
    && Math.abs(rep.minThighDeg - DEPTH_PASS_MAX_THIGH_ABOVE_LEVEL_DEG) <= CLOSE_CALL.depthDeg + CLOSE_CALL_UNKNOWN_ROLL_DEG;
  return {
    zone: closeDepth ? 'close' : rep.reachedTargetZone ? 'pass' : 'warn',
    eccentricTempo: tempo && finite(rep.eccentricSec) ? gradeBelow(rep.eccentricSec, tempo.eccentricMinS, tempo.eccentricMinS * TEMPO_ISSUE_SHARE_OF_MIN, CLOSE_CALL.eccentricS) : null,
    torsoLean: leanLimit !== null && finite(rep.maxTorsoLeanDeg) ? gradeAbove(rep.maxTorsoLeanDeg - leanLimit, 0, TORSO_LEAN_ISSUE_EXTRA_DEG, CLOSE_CALL.torsoLeanDeg + CLOSE_CALL_UNKNOWN_ROLL_DEG) : null,
    lockout: finite(lockoutAngle) ? gradeAbove(lockoutMin - lockoutAngle, 0, LOCKOUT_ISSUE_SHORTFALL_DEG, CLOSE_CALL.lockoutDeg) : null,
  };
}

/** A rep with nothing measured: counted, with no numbers beside "Not measured". */
const unmeasuredRep = (rep: number): ReviewRep => ({ rep, status: 'withheld', kneeAngleDeg: null, thighAngleDeg: null, elbowAngleDeg: null,
  torsoLeanDeg: null, eccentricS: null, pauseS: null, concentricS: null, driftPct: null, driftCm: null, velocityMps: null });

/** Average points of one check across reps; null when any rep wasn't graded (the same rule the full engine uses). */
function livePoints(grades: readonly LiveGrades[], check: LiveCheck): number | null {
  const each = grades.map(g => g[check]);
  if (!each.length || each.some(g => g === null)) return null;
  return each.reduce((sum, g) => sum + SCORE_STATUS_POINTS[g!], 0) / each.length;
}

/** The same four 0 to 100 components as the full engine, from what the live tracker measured. Bar path needs a replay. */
function liveScores(reps: readonly LiveRep[], grades: readonly LiveGrades[], exercise: ExerciseKind): ReviewScores {
  const family = exerciseFamily(exercise);
  // Any rep the tracker barely saw leaves the set-wide measures unscored rather than scored on the reps that remain.
  const allGraded = grades.every(g => g.zone !== null);
  const depthOf = (r: LiveRep) => (family === 'squat' ? r.minThighDeg : family === 'press' ? r.minElbowDeg : r.minHipDeg);
  const depths = reps.map(depthOf);
  const depth = allGraded && depths.every(finite) ? Math.round(clamp(100 - SCORE_DEPTH_SPREAD_PER_DEG * standardDeviation(depths as number[]), 0, 100)) : null;
  const tempoPoints = TEMPO_TARGETS[exercise] ? livePoints(grades, 'eccentricTempo') : allGraded ? SCORE_STATUS_POINTS.pass : null;
  const cv = reps.length > 1 ? coefficientOfVariation(reps.map(r => r.eccentricSec)) : 0;
  const tempo = tempoPoints === null ? null : Math.round(clamp(tempoPoints - SCORE_TEMPO_CV_PENALTY * (Number.isFinite(cv) ? cv : 0), 0, 100));
  const romParts = [livePoints(grades, 'zone'), livePoints(grades, 'lockout')];
  const rom = romParts.every(finite) ? Math.round(mean(romParts)!) : null;
  // The same rule as the full engine: a missing part leaves no overall score.
  const parts: [number | null, number][] = [[depth, SCORE_WEIGHTS.depthConsistency], [tempo, SCORE_WEIGHTS.tempoControl], [rom, SCORE_WEIGHTS.romScore]];
  const overall = parts.every(([v]) => v !== null)
    ? Math.round(parts.reduce((sum, [v, w]) => sum + v! * w, 0) / parts.reduce((sum, [, w]) => sum + w, 0)) : null;
  return { overall, depth, tempo, barPath: null, rom };
}

/** Strengths and issues, in words from the pose copy. A check is a strength only when every rep was graded and passed. */
function liveCritique(reps: readonly LiveRep[], grades: readonly LiveGrades[], exercise: ExerciseKind, adapted: boolean, calibrated: boolean) {
  const total = reps.length;
  const tempo = TEMPO_TARGETS[exercise];
  const strengths: string[] = [];
  const issues: ReviewIssue[] = [];
  const notSeen: string[] = [];
  for (const check of LIVE_CHECKS) {
    const graded = grades.map(g => g[check]);
    if (graded.every(g => g === null)) continue;
    const name = check === 'zone' ? MC.targetDepth : POSE_COPY.labels[check];
    const flagged = graded.flatMap((g, i) => (g === 'warn' || g === 'issue' ? [i] : []));
    if (!flagged.length && graded.some(g => g === null)) {
      notSeen.push(`${name}: ${withheldSentence('joints_not_seen')}`);
      continue;
    }
    if (!flagged.length && graded.includes('close')) {
      notSeen.push(`${name}: ${POSE_COPY.review.tooClose}`);
      continue;
    }
    const chosen = flagged.length ? flagged : graded.map((_, i) => i);
    const picked = chosen.map(i => reps[i]!);
    const confidence = mean(picked.map(r => r.meanPoseConfidence))! >= HIGH_CONFIDENCE_JOINT ? 'high' : 'medium';
    const facts: FindingFacts = {
      exercise, total, reps: chosen.map(i => i + 1), range: null, tempo: tempo ? { min: tempo.eccentricMinS, max: tempo.eccentricMaxS } : null,
      calibrated, adapted,
    };
    if (check === 'eccentricTempo') facts.range = rangeOfFinite(picked.map(r => r.eccentricSec));
    if (check === 'torsoLean') {
      facts.range = rangeOfFinite(picked.map(r => r.maxTorsoLeanDeg));
      const limit = rangeOfFinite(picked.map(r => (finite(r.expectedMaxTorsoLeanDeg) ? r.expectedMaxTorsoLeanDeg + TORSO_LEAN_TOLERANCE_DEG : null)));
      facts.extra = expectedLeanText(facts.range, limit?.[1]);
    }
    if (!flagged.length) {
      strengths.push(check === 'zone' ? MC.liveZonePass(total) : passSentence(check, facts));
      continue;
    }
    const severity = worstOf(flagged.map(i => graded[i]!)) === 'issue' ? 'issue' : 'warn';
    issues.push(check === 'zone'
      ? { code: 'target_zone', title: MC.targetDepth, severity, reps: facts.reps, seen: withConfidence(MC.liveZoneIssue(repsText(facts.reps, total)), confidence),
        cue: MC.liveZoneCue, note: null }
      : { code: snake(check), title: POSE_COPY.labels[check], severity, reps: facts.reps,
        seen: withConfidence(issueSentence(check, severity, facts), confidence), cue: cueFor(check, facts),
        note: check === 'torsoLean' && adapted ? POSE_COPY.review.proportionsNote : null });
  }
  issues.sort((a, b) => (a.severity === b.severity ? 0 : a.severity === 'issue' ? -1 : 1));
  return { strengths, issues, notSeen };
}

/**
 * A live set reviewed without a replay, from the native tracker's per-rep measurements alone: deterministic grades,
 * strengths and cues, and 0 to 100 capability scores, saved as a `live` assessment with no media. It abstains (and
 * cannot be saved) with no completed rep or when the tracker saw the person in too few frames. Centimetres and
 * metres per second exist only with a confirmed plate; the bar path needs a replay, so none is saved here.
 */
export function reviewFromLiveSummary(summary: MovementSetSummary, options: {
  exerciseLabel?: string; proportionAdjusted: boolean; link?: ReviewLink; bodyScanId?: string | null;
}): MovementReview {
  const calibrated = isCalibrated(summary.calibration);
  const exercise = summary.exerciseKind;
  const family = exerciseFamily(exercise);
  const coverage = summary.framesEvaluated > 0 && finite(summary.framesWithPose) ? clamp(summary.framesWithPose / summary.framesEvaluated, 0, 1) : 0;
  const liveReps = summary.reps;
  const base = {
    source: 'live_summary' as const, exercise, exerciseLabel: options.exerciseLabel ?? exerciseKindLabel(exercise),
    captureMode: 'live' as const, sample: false, scope: POSE_COPY.review.scope[family],
    calibration: { calibrated, plateDiameterMm: calibrated ? summary.calibration.confirmedDiameterMm : null },
    trackerMode: (summary.calibration.detection === 'none' ? 'pose_only' : 'pose_and_plate') as MovementReview['trackerMode'],
    proportionAdjusted: options.proportionAdjusted, notes: [], replay: null, saveInput: null, savedId: null, createdAt: null,
  };
  const abstain = (text: string): MovementReview => ({ ...base, status: 'abstained', summary: text, reps: [], strengths: [], issues: [],
    notSeen: [], notes: [], scores: NO_SCORES, saveBlocked: MC.saveAbstained });
  if (!liveReps.length) return abstain(POSE_COPY.withheld.no_reps);
  if (coverage < MIN_TRACKED_FRAME_SHARE) return abstain(withheldSentence('joints_not_seen'));

  const grades = liveReps.map(rep => gradeLiveRep(rep, exercise));
  if (grades.every(g => g.zone === null)) return abstain(withheldSentence('joints_not_seen'));
  const reps: ReviewRep[] = liveReps.map((rep, i) => grades[i]!.zone === null ? unmeasuredRep(i + 1) : ({
    rep: i + 1, status: worstOf(Object.values(grades[i]!)) ?? 'withheld',
    kneeAngleDeg: rep.minKneeDeg, thighAngleDeg: rep.minThighDeg, elbowAngleDeg: rep.minElbowDeg, torsoLeanDeg: rep.maxTorsoLeanDeg,
    eccentricS: rep.eccentricSec, pauseS: null, concentricS: rep.concentricSec, driftPct: null,
    driftCm: calibrated && finite(rep.barDriftMaxM) ? rep.barDriftMaxM * 100 : null,
    velocityMps: calibrated ? rep.meanConcentricVelocityMps : null,
  }));
  const scores = liveScores(liveReps, grades, exercise);
  const { strengths, issues, notSeen } = liveCritique(liveReps, grades, exercise, options.proportionAdjusted, calibrated);
  const review: MovementReview = {
    ...base, status: 'reviewed', summary: summaryText(exercise, reps.length, issues.length, strengths.length, notSeen.length),
    reps, strengths, issues, notSeen, notes: [MC.liveSummaryOnly, ...(calibrated ? [] : [POSE_COPY.review.speedWithheld])], scores, saveBlocked: null,
  };
  if (!anyScore(scores)) return { ...review, saveBlocked: MC.saveAbstained };
  const fingerprint = assessmentFingerprint(['engine:' + ENGINE_VERSION + '-live', `lift:${exercise}`, 'view:side', 'bar:none',
    `proportions:${options.proportionAdjusted ? 'body_scan' : 'reference'}`,
    `tempo:${TEMPO_TARGETS[exercise] ? `${TEMPO_TARGETS[exercise]!.eccentricMinS}-${TEMPO_TARGETS[exercise]!.eccentricMaxS}` : 'none'}`].join('|'),
  review.calibration.plateDiameterMm);
  const fps = summary.durationSec > 0 && summary.framesEvaluated > 0 ? summary.framesEvaluated / summary.durationSec : 30;
  return { ...review, saveInput: assessmentInput(review, {
    fps, coverage, velocityLossPct: finite(summary.velocityLossFraction) ? summary.velocityLossFraction * 100 : null,
  }, fingerprint, { captureMode: 'live', link: options.link, bodyScanId: options.bodyScanId }) };
}

/** The built-in sample clip for a lift, generated deterministically. Never personal data. */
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

/** Sample-set input: optional plate calibration from the chosen diameter, and the person's saved proportions if any. */
export function sampleInput(exercise: ExerciseKind, plateDiameterMm: number | null, proportions: BodyProportionsInput | null): LiftSetInput {
  const clip = sampleClipFor(exercise);
  const calibration: PlateCalibration = plateDiameterMm === null ? { calibrated: false } : plateCalibrationFor(clip, plateDiameterMm);
  return { exercise, frames: clip.frames, bar: clip.bar ?? null, protocol: { mode: 'offline', view: 'side', nominalFps: 30 }, calibration, proportions };
}

/** Status shown for a set-level badge: the saved score and rep count. */
export function badgeText(record: Pick<MovementAssessmentRecord, 'capability' | 'summary'>): string {
  const { overallScore } = record.capability;
  return MC.formCheckBadge(overallScore === null ? null : Math.round(overallScore), record.summary.totalRepCount ?? record.summary.repCount);
}
