import type { analyzeAngleEvidence, AngleCapture, AngleEvidence } from '../../../pose/angleEvidence';
import type { readRepBarEvidence } from '../../../pose/barEvidence';
import type { checkFilming } from '../../../pose/filming';
import type { Confidence, Estimate, Reason } from '../../../pose/movementAssessment';
import { MIN_TRACKED_FRAME_SHARE, PRE_SET } from '../../../pose/thresholds';
import type { ExerciseKind, PreSetWindow, Rep as ReaderRep } from '../../../pose/types';
import type { GuidanceFinding } from './guidance';
import { dense, plain } from './input';
import { strongestStop, type GuidanceWithheld } from './safety';

type Capture = Pick<GuidanceFinding, 'reviewToken' | 'clipToken' | 'applicability' | 'readerVersion' |
  'observedAtMs' | 'expiresAtMs'> & {
  readonly basis: string;
  readonly camera: Readonly<Required<AngleCapture>>;
  // An independent decision covering the start, end and intervening gaps. The
  // provisional cycle list can miss partial attempts at either edge of the film.
  readonly countAssessment: { wholeSetSeen: 'yes' | 'no' | 'not_sure'; count: number | null } | null;
  // From the original lift reader, before the deliveries are assembled. Never derive from the batch under test.
  readonly expectedReps: readonly (Pick<ReaderRep, 'index' | 'startT' | 'endT'> &
    Pick<AngleEvidence, 'frame' | 'rawReviewDeg'> & { metric: Metric })[];
};

// Activation requires a trusted owner to bind person, recording, origin and review lifetime at capture.
// Shared object identity alone cannot detect old evidence relabeled with a fresh clip token.
type Bound<T> = T & { readonly capture: Capture | null };
type Angles = ReturnType<typeof analyzeAngleEvidence>;
type Rep = Angles['reps'][number];
type ReadingRep = { [K in keyof Rep]: K extends typeof metricFor[ExerciseKind] ? Rep[K] | Delivered : Rep[K] };
type ClipEvidence = {
  filming: Bound<ReturnType<typeof checkFilming>>;
  angles: Bound<Omit<Angles, 'reps'> & { reps: readonly ReadingRep[] }>;
} | { bar: ReturnType<typeof readRepBarEvidence> };

type Result = { status: 'observed'; findings: readonly GuidanceFinding[] }
  | (GuidanceWithheld & { evidenceReason?: Reason });

const metricFor = {
  squat: 'kneeInteriorDeg', hack_squat: 'kneeInteriorDeg', rdl: 'trunkThighBendDeg',
  deadlift: 'trunkThighBendDeg', bench_press: 'elbowInteriorDeg', overhead_press: 'elbowInteriorDeg',
} as const satisfies Record<ExerciseKind, keyof Rep>;

// Only the withheld branch exists in the reader today. A future delivery must be explicit,
// bound to the same capture and rep, and independent of the diagnostic raw number.
type Delivered = Omit<AngleEvidence, 'status' | 'calibrationReason' | 'valueDeg' | 'confidence' | 'intervalDeg'> & {
  status: 'observed'; calibrationReason: null; valueDeg: number; intervalDeg: Pick<Estimate, 'low' | 'high'>;
  confidence: Confidence; capture: Capture; rep: number; metric: typeof metricFor[ExerciseKind];
};

const confident = (v: unknown) => v === 'high' || v === 'medium';
const named = (s: string) => typeof s === 'string' && !!s.trim() && s.trim() !== 'unknown';
const time = (n: number) => Number.isFinite(n) && n >= 0;
const hold = (reason: Reason): GuidanceWithheld => ({ status: 'withheld', confidence: 'low', reason });
const readerReasons: readonly Reason[] = ['joints_not_seen', 'no_reps', 'setup', 'camera_angle', 'bar_not_seen',
  'not_calibrated', 'too_few_reps'];
const framingReasons: readonly Reason[] = ['unknown_view', 'invalid_input', 'identity_uncertain', 'insufficient_evidence',
  'joints_not_seen', 'bar_not_seen', 'setup', 'camera_angle', 'unsupported', 'uncertain_contact', 'not_calibrated'];

function exact(value: unknown, keys: readonly string[]): boolean {
  return plain(value) && Object.keys(value).length === keys.length && keys.every(key => {
    const field = Object.getOwnPropertyDescriptor(value, key);
    return field?.enumerable && 'value' in field;
  });
}

type Metric = typeof metricFor[ExerciseKind];
const leg = ['Shoulder', 'Hip', 'Knee', 'Ankle'];
const arm = ['Shoulder', 'Elbow', 'Wrist'];

// Match checkPreSet's core chain and time-weighted readiness, including its capped sampling gaps.
function supportedWindow(window: PreSetWindow | null, side: Angles['side'], metric: Metric): boolean {
  if (!window || !exact(window, ['spanS', 'sampledS', 'side', 'joints', 'alignedS', 'measuredView',
    'chainS', 'sustainedChain', 'simultaneousS'])) return false;
  const { spanS, sampledS, joints, alignedS, chainS, simultaneousS } = window;
  const parts = metric === 'elbowInteriorDeg' ? [...arm, 'Hip'] : leg;
  return window.side === side && window.measuredView === 'side' && window.sustainedChain === true &&
    dense(joints) && joints.length === parts.length && parts.every((part, i) => joints[i] === side + part) &&
    [spanS, sampledS, alignedS, chainS, simultaneousS].every(time) &&
    spanS >= PRE_SET.minSpanS && spanS <= PRE_SET.windowS && sampledS <= spanS &&
    alignedS <= sampledS && chainS <= sampledS && simultaneousS <= Math.min(alignedS, chainS) &&
    simultaneousS >= spanS * MIN_TRACKED_FRAME_SHARE;
}

const angleKeys = ['rawReviewDeg', 'frame', 'joints', 'side', 'sideAtFrame', 'confirmedSide', 'measuredView',
  'rollDeg', 'directEvidence', 'evidenceReason', 'status', 'valueDeg', 'confidence', 'intervalDeg', 'calibrationReason'];
const metrics = ['kneeInteriorDeg', 'trunkThighBendDeg', 'trunkLeanDeg', 'elbowInteriorDeg', 'thighAboveLevelDeg'] as const;

// A reader record also contains diagnostics for other angles. They must stay withheld.
function repShape(rep: ReadingRep, metric: Metric, camera: Capture['camera']): boolean {
  if (!exact(rep, ['index', 'startT', 'endT', ...metrics])) return false;
  return metrics.every(key => {
    const a = rep[key];
    const keys = key === metric ? [...angleKeys, 'capture', 'rep', 'metric'] :
      key === 'trunkLeanDeg' ? [...angleKeys, 'facing', 'signedLeanDeg'] : angleKeys;
    if (!exact(a, keys) || !dense(a.joints) || !a.joints.every(j => exact(j, ['joint', 'source']) &&
        typeof j.joint === 'string' && typeof j.source === 'string')) return false;
    // All angle extrema share the capture. Their local view and visible joints may differ.
    if (a.side !== camera.nearSide || a.confirmedSide !== camera.nearSide || a.rollDeg !== camera.rollDeg) return false;
    if (a.frame !== null && (!exact(a.frame, ['index', 't']) || !Number.isSafeInteger(a.frame.index) ||
        a.frame.index < 0 || !time(a.frame.t))) return false;
    if (key === metric) return true;
    const lean = rep.trunkLeanDeg;
    return a.status === 'withheld' && a.valueDeg === null && a.confidence === null && a.intervalDeg === null &&
      typeof a.calibrationReason === 'string' && (a.evidenceReason === null || typeof a.evidenceReason === 'string') &&
      (a.rawReviewDeg === null || Number.isFinite(a.rawReviewDeg)) &&
      (a.sideAtFrame === null || typeof a.sideAtFrame === 'string') && typeof a.measuredView === 'string' &&
      typeof a.directEvidence === 'boolean' && (key !== 'trunkLeanDeg' ||
        (lean.facing === camera.facing &&
         (lean.signedLeanDeg === null || Number.isFinite(lean.signedLeanDeg))));
  });
}

/** Translate one complete clip with a filming check requested for its single guidance metric.
 * Forward any withheld stop to the decision owner. Film never supplies safety clearance. */
export function filmFindings(clip: ClipEvidence): Result {
  const stop = strongestStop(clip);
  if (stop) return stop;
  if (!clip || typeof clip !== 'object') return hold('invalid_input');
  if ('bar' in clip) return hold('identity_uncertain');
  const { angles, filming } = clip;
  if (!exact(clip, ['angles', 'filming']) || !exact(angles, ['exercise', 'side', 'abstained', 'reps', 'capture']) ||
      typeof angles.exercise !== 'string' || !Object.hasOwn(metricFor, angles.exercise)) return hold('invalid_input');
  if (angles.abstained !== null) return hold(readerReasons.includes(angles.abstained) ? angles.abstained : 'invalid_input');
  if (!dense(angles.reps) || !angles.reps.length) return hold('no_reps');
  const metric = metricFor[angles.exercise];
  const readings: Delivered[] = [];
  const reps: readonly ReadingRep[] = angles.reps;
  const source = angles.capture;
  if (source) {
    const { countAssessment, expectedReps, camera } = source;
    if (!countAssessment || !exact(countAssessment, ['wholeSetSeen', 'count']) ||
        countAssessment.wholeSetSeen !== 'yes' || countAssessment.count !== reps.length ||
        !dense(expectedReps) || expectedReps.length !== reps.length) return hold('missing_reference');
    if (!exact(camera, ['nearSide', 'rollDeg', 'facing']) || camera.nearSide !== angles.side ||
        camera.rollDeg !== 0 || (camera.facing !== null && camera.facing !== 1 && camera.facing !== -1)) {
      return hold('not_comparable');
    }
  }
  for (const [i, rep] of reps.entries()) {
    const angle = rep?.[metric];
    if (!angle || rep.index !== i) return hold('invalid_input');
    if (angle.status === 'withheld') {
      // Never echo producer messages or arbitrary diagnostic payloads.
      const refusal = hold('not_calibrated');
      if (angle.rawReviewDeg === null) return { ...refusal, evidenceReason: 'joints_not_seen' };
      if (angle.confirmedSide === null) return { ...refusal, evidenceReason: 'identity_uncertain' };
      return refusal;
    }
    if (!source) return hold('missing_reference');
    if (!repShape(rep, metric, source.camera)) return hold('invalid_input');
    if (angle.status !== 'observed' || angle.calibrationReason !== null || angle.evidenceReason !== null ||
        angle.directEvidence !== true || !confident(angle.confidence)) return hold('insufficient_evidence');
    if (angle.capture !== source || angle.rep !== i || angle.metric !== metric ||
        angle.sideAtFrame !== angles.side || angle.measuredView !== 'side') return hold('not_comparable');
    const { frame, joints, valueDeg, intervalDeg } = angle;
    const cycle = source.expectedReps[i];
    const previous = reps[i - 1];
    const priorFrame = readings[i - 1]?.frame;
    if (!cycle || !exact(cycle, ['index', 'startT', 'endT', 'metric', 'frame', 'rawReviewDeg']) || cycle.index !== i ||
        cycle.metric !== metric || cycle.rawReviewDeg !== angle.rawReviewDeg ||
        !cycle.frame || !exact(cycle.frame, ['index', 't']) || !frame || cycle.frame === frame ||
        frame.index !== cycle.frame.index || frame.t !== cycle.frame.t ||
        cycle.startT !== rep.startT || cycle.endT !== rep.endT || !time(rep.startT) || !time(rep.endT) ||
        rep.endT <= rep.startT || (previous && rep.startT < previous.endT) ||
        frame.t < rep.startT || frame.t > rep.endT ||
        (priorFrame && (frame.index <= priorFrame.index || frame.t <= priorFrame.t))) return hold('invalid_input');
    const parts = metric === 'elbowInteriorDeg' ? arm : metric === 'kneeInteriorDeg' ? leg.slice(1) : leg;
    if (joints.length !== parts.length || !parts.every(part =>
      joints.some(j => j.joint === angles.side + part && j.source === 'observed'))) return hold('joints_not_seen');
    if (angle.rawReviewDeg === null || !Number.isFinite(angle.rawReviewDeg) ||
        angle.rawReviewDeg < 0 || angle.rawReviewDeg > 180 || !Number.isFinite(valueDeg) ||
        !exact(intervalDeg, ['low', 'high']) ||
        !Number.isFinite(intervalDeg.low) || !Number.isFinite(intervalDeg.high) ||
        intervalDeg.low < 0 || intervalDeg.low > valueDeg || intervalDeg.high < valueDeg || intervalDeg.high > 180 ||
        Math.max(valueDeg - intervalDeg.low, intervalDeg.high - valueDeg) > 5) return hold('insufficient_evidence');
    readings.push(angle);
  }

  if (!source || !exact(source, ['reviewToken', 'clipToken', 'readerVersion', 'basis', 'observedAtMs',
      'expiresAtMs', 'applicability', 'expectedReps', 'countAssessment', 'camera']) ||
      !filming || filming.capture !== source || typeof source.reviewToken !== 'symbol' ||
      typeof source.clipToken !== 'symbol' || source.reviewToken === source.clipToken) return hold('not_comparable');
  const { applicability: a, readerVersion, basis, reviewToken, clipToken, observedAtMs, expiresAtMs } = source;
  if (!exact(a, ['exercise', 'variantId', 'setupId', 'purposeId', 'reviewGeneration', 'view', 'side']) ||
      a.exercise !== angles.exercise || a.side !== angles.side || a.view !== 'side' ||
      (a.side !== 'left' && a.side !== 'right') || !Number.isSafeInteger(a.reviewGeneration) || a.reviewGeneration < 0 ||
      ![a.variantId, a.purposeId, a.setupId, readerVersion, basis].every(named) ||
      !time(observedAtMs) || !time(expiresAtMs) || expiresAtMs <= observedAtMs) return hold('not_comparable');

  if (filming.status === 'not_sure') return hold(framingReasons.includes(filming.reason) ? filming.reason : 'invalid_input');
  if (filming.status !== 'ready' || !confident(filming.confidence)) return hold('setup');
  const { evidence, measurements } = filming;
  if (!exact(filming, ['capture', 'status', 'confidence', 'measurements', 'evidence']) ||
      !exact(evidence, ['singleSubject', 'subjectCoveredS', 'protocolView', 'window', 'targets']) ||
      evidence.singleSubject !== true || evidence.protocolView !== a.view ||
      !supportedWindow(evidence.window, a.side, metric) || evidence.subjectCoveredS !== evidence.window?.sampledS ||
      !exact(evidence.targets, [metric]) || !exact(evidence.targets[metric], ['directChain']) ||
      evidence.targets[metric]?.directChain !== true) return hold('insufficient_evidence');
  if (!dense(measurements) || measurements.length !== 1) return hold('ambiguous');
  const [target] = measurements;
  if (!target || target.target !== metric) return hold('insufficient_evidence');
  if (target.status !== 'framed') return hold(framingReasons.includes(target.reason) ? target.reason : 'invalid_input');
  if (!exact(target, ['status', 'target', 'confidence']) || !confident(target.confidence)) return hold('invalid_input');

  const { view, side, exercise, variantId, setupId, purposeId, reviewGeneration } = a;
  return { status: 'observed', findings: readings.map(({ rep, valueDeg, intervalDeg, confidence }): GuidanceFinding => ({
    kind: 'film_finding', version: 1, reviewToken, clipToken, readerVersion, observedAtMs, expiresAtMs,
    applicability: { exercise, variantId, setupId, purposeId, reviewGeneration, view, side },
    filming: { reviewToken, clipToken, view, side, status: 'ready', confidence: filming.confidence,
      measurements: [{ target: metric, status: 'framed', confidence: target.confidence }] },
    finding: { status: 'observed', view, side, rep, basis, confidence,
      observation: { kind: 'number', metric, estimate: { value: valueDeg, low: intervalDeg.low, high: intervalDeg.high } } },
  })) };
}
