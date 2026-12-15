// One review model for every source a Form Check can come from: a full on-device analysis (post-clip, a live
// replay or the built-in sample), a saved assessment from Progress, or the live count alone. Everything here is
// pure and deterministic; the save payload holds derived numbers and short coaching text only, never media,
// frames or landmarks. Physical units (cm, m/s) appear only with a confirmed plate.
import {
  analyzeLiftSet, computeMovementCapability, critiqueLiftSet, POSE_COPY, type BodyProportionsInput, type CheckId, type ExerciseKind,
  type LiftSetAnalysis, type LiftSetInput, type PlateCalibration, type PoseFrame,
} from '../../pose';
import { exerciseFamily } from '../../pose/liftReview';
import { FIXTURE_CLIPS, MOVEMENTS, generateClip, plateCalibrationFor, type GeneratedClip } from '../../pose/fixtures';
import {
  MOVEMENT_LIMITS, type MovementAssessmentInput, type MovementAssessmentRecord, type MovementBarPathPoint, type MovementCaptureMode,
  type MovementIssue, type MovementSeverity,
} from '../../api/movementAssessments';
import type { SavedBodyProportions } from '../../body/scan/proportions';
import type { BodyProportionsHint, MovementSetSummary } from '../../native/movementVision';
import { PROPORTION_RANGES } from '../../native/movementVision';
import { MC } from './copy';
import { exerciseKindLabel } from './exerciseMapping';

export type ReviewStatus = 'pass' | 'warn' | 'issue' | 'withheld';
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
  code: string; title: string; severity: 'issue' | 'warn'; reps: number[]; seen: string | null; cue: string; note: string | null;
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
  notes: readonly string[];
  scores: ReviewScores;
  replay: Replay | null;
  /** The derived-only save payload, or null with the reason it can't be saved. */
  saveInput: MovementAssessmentInput | null;
  saveBlocked: string | null;
  savedId: string | null;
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
      bottomFrame: frameAt(frames, rep.turnT),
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
  const reps: ReviewRep[] = analysis.reps.map((rep, i) => ({
    rep: rep.index + 1,
    status: critique.rows[i]?.status ?? 'withheld',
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
    reps, strengths: critique.wentWell, issues, notes: critique.notes, scores,
    replay: critique.status === 'reviewed' ? replayOf(analysis, input.frames) : null,
    saveInput: null, saveBlocked: null, savedId: null, createdAt: null,
  };
  if (review.sample) return { ...review, saveBlocked: MC.saveSampleBlocked };
  if (critique.status !== 'reviewed' || reps.length === 0 || scores.overall === null) return { ...review, saveBlocked: MC.saveAbstained };
  const fingerprint = assessmentFingerprint(capability.protocolFingerprint, plateDiameterMm);
  return { ...review, saveInput: assessmentInput(review, analysis, fingerprint, options) };
}

function barPathSummary(paths: readonly ReplayPath[], repCount: number): MovementBarPathPoint[] {
  const all = paths.filter(p => p.rep <= repCount).flatMap(p => p.points.map(point => ({ ...point, phase: p.phase, repIndex: p.rep })));
  if (!all.length) return [];
  const step = Math.max(1, Math.ceil(all.length / MOVEMENT_LIMITS.barPathPoints));
  const kept = all.filter((_, i) => i % step === 0).slice(0, MOVEMENT_LIMITS.barPathPoints);
  return kept.map(p => ({ x: round(clamp(p.x, 0, 1), 4), y: round(clamp(p.y, 0, 1), 4), phase: p.phase, repIndex: p.repIndex }));
}

const severityOf = (severity: ReviewIssue['severity']): MovementSeverity => (severity === 'issue' ? 'high' : 'medium');

function assessmentInput(review: MovementReview, analysis: LiftSetAnalysis, fingerprint: string, options: AnalysisOptions): MovementAssessmentInput {
  const repCount = Math.min(review.reps.length, MOVEMENT_LIMITS.reps);
  const calibrated = review.calibration.calibrated;
  const shown = review.reps.slice(0, repCount);
  const link = options.link ?? {};
  const id = (value: string | null | undefined) => (typeof value === 'string' && IDENTIFIER.test(value) ? value : undefined);
  const issues: MovementIssue[] = review.issues.slice(0, MOVEMENT_LIMITS.issues).map(issue => ({
    code: issue.code.slice(0, 64), severity: severityOf(issue.severity), title: trim(issue.title, 80), cue: trim(issue.cue, 240),
    ...(issue.reps.length ? { reps: issue.reps.filter(r => r >= 1 && r <= repCount) } : {}),
  }));
  const velocities = shown.map(r => r.velocityMps);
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
      cameraView: 'side', fps: clamp(analysis.protocol.nominalFps || 30, 1, 240), trackerMode: review.trackerMode,
      plateCalibrated: calibrated, plateDiameterMm: calibrated ? review.calibration.plateDiameterMm : null, protocolFingerprint: fingerprint,
    },
    summary: {
      repCount,
      validFrameRatio: round(clamp(analysis.coverage, 0, 1), 3),
      avgBottomKneeAngleDeg: maybe(mean(shown.map(r => r.kneeAngleDeg)), 1, 0, 180),
      avgBottomThighAngleDeg: maybe(mean(shown.map(r => r.thighAngleDeg)), 1, -180, 180),
      avgTorsoLeanDeg: maybe(mean(shown.map(r => r.torsoLeanDeg)), 1, -180, 180),
      avgEccentricSec: maybe(mean(shown.map(r => r.eccentricS)), 2, 0, 60),
      avgConcentricSec: maybe(mean(shown.map(r => r.concentricS)), 2, 0, 60),
      maxHorizontalDriftPct: maybe(maxOf(shown.map(r => r.driftPct)), 1, 0, 100),
      maxHorizontalDriftCm: calibrated ? maybe(maxOf(shown.map(r => r.driftCm)), 1, 0, 200) : null,
      meanConcentricVelocityMs: calibrated ? maybe(mean(velocities), 2, 0, 5) : null,
      velocityLossPct: calibrated && analysis.velocity.status === 'measured' ? maybe(analysis.velocity.lossPct, 1, -100, 100) : null,
    },
    // A rep the engine couldn't measure has no honest pass/watch/issue status, so it isn't saved as one.
    reps: shown.filter(r => r.status !== 'withheld').map(r => ({
      repIndex: r.rep,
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
      romScore: review.scores.rom, overallScore: review.scores.overall!,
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
      kneeAngleDeg: saved?.bottomKneeAngleDeg ?? null, thighAngleDeg: saved?.bottomThighAngleDeg ?? null, elbowAngleDeg: null,
      torsoLeanDeg: saved?.torsoLeanDeg ?? null, eccentricS: saved?.eccentricSec ?? null, pauseS: saved?.pauseSec ?? null,
      concentricS: saved?.concentricSec ?? null, driftPct: saved?.horizontalDriftPct ?? null,
      driftCm: calibrated ? saved?.horizontalDriftCm ?? null : null, velocityMps: calibrated ? saved?.meanVelocityMs ?? null : null,
    };
  });
  const scope = POSE_COPY.review.scope[family];
  return {
    source: 'saved', exercise: record.exerciseKind, exerciseLabel: record.exerciseLabel ?? exerciseKindLabel(record.exerciseKind),
    captureMode: record.captureMode, sample: false, status: 'reviewed',
    summary: MC.repsSummary(record.summary.repCount), scope,
    calibration: { calibrated, plateDiameterMm: record.captureProtocol.plateDiameterMm },
    trackerMode: record.captureProtocol.trackerMode, proportionAdjusted: record.critique.proportionAdjusted,
    reps, strengths: record.critique.strengths,
    issues: record.critique.issues.map(issue => ({ code: issue.code, title: issue.title, severity: issue.severity === 'high' ? 'issue' : 'warn',
      reps: issue.reps ?? [], seen: null, cue: issue.cue, note: null })),
    notes: calibrated ? [] : [POSE_COPY.review.speedWithheld],
    scores: { overall: record.capability.overallScore, depth: record.capability.depthConsistency, tempo: record.capability.tempoControl,
      barPath: record.capability.barPathEfficiency, rom: record.capability.romScore },
    replay: paths.length ? { aspectRatio: 9 / 16, family, side: 'left', paths, frames: [], reps: [] } : null,
    saveInput: null, saveBlocked: null, savedId: record.id, createdAt: record.createdAt,
  };
}

/** The live count without a replay: rep timing and depth from the native tracker. Shown, never saved. */
export function reviewFromLiveSummary(summary: MovementSetSummary, options: { exerciseLabel?: string; proportionAdjusted: boolean }): MovementReview {
  const calibrated = summary.calibration.calibrated === true && finite(summary.calibration.confirmedDiameterMm);
  const reps: ReviewRep[] = summary.reps.map((rep, i) => ({
    rep: i + 1, status: rep.reachedTargetZone ? 'pass' : 'warn',
    kneeAngleDeg: rep.minKneeDeg, thighAngleDeg: rep.minThighDeg, elbowAngleDeg: rep.minElbowDeg, torsoLeanDeg: rep.maxTorsoLeanDeg,
    eccentricS: rep.eccentricSec, pauseS: null, concentricS: rep.concentricSec, driftPct: null,
    driftCm: calibrated && finite(rep.barDriftMaxM) ? rep.barDriftMaxM * 100 : null,
    velocityMps: calibrated ? rep.meanConcentricVelocityMps : null,
  }));
  const family = exerciseFamily(summary.exerciseKind);
  return {
    source: 'live_summary', exercise: summary.exerciseKind, exerciseLabel: options.exerciseLabel ?? exerciseKindLabel(summary.exerciseKind),
    captureMode: 'live', sample: false, status: reps.length ? 'reviewed' : 'abstained',
    summary: reps.length ? `${MC.repsSummary(reps.length)} · ${summary.repsInTargetZone} in the target zone` : POSE_COPY.withheld.no_reps,
    scope: POSE_COPY.review.scope[family],
    calibration: { calibrated, plateDiameterMm: calibrated ? summary.calibration.confirmedDiameterMm : null },
    trackerMode: summary.calibration.detection === 'none' ? 'pose_only' : 'pose_and_plate',
    proportionAdjusted: options.proportionAdjusted,
    reps, strengths: [], issues: [], notes: [MC.liveSummaryOnly], scores: NO_SCORES, replay: null,
    saveInput: null, saveBlocked: MC.saveSummaryBlocked, savedId: null, createdAt: null,
  };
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
  return MC.formCheckBadge(Math.round(record.capability.overallScore), record.summary.repCount);
}
