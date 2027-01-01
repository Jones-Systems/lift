import { analyzeAngleEvidence, type AngleCapture, type AngleEvidence } from '../../../pose/angleEvidence';
import type { readRepBarEvidence } from '../../../pose/barEvidence';
import type { checkFilming } from '../../../pose/filming';
import { analyzeLiftSet, type LiftSetInput } from '../../../pose/liftReview';
import type { Confidence, Estimate, Reason } from '../../../pose/movementAssessment';
import { MIN_TRACKED_FRAME_SHARE, PRE_SET } from '../../../pose/thresholds';
import { JOINTS, FOOT_JOINTS, type ExerciseKind, type Joint, type PreSetWindow, type Rep as ReaderRep } from '../../../pose/types';
import type { GuidanceFinding } from './guidance';
import { dense, plain } from './input';
import { strongestStop, type GuidanceWithheld } from './safety';
import { snapshot } from './snapshot';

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

// Before enabling guidance, all six conditions must hold:
// 1. Trusted capture binds person, recording, origin and review lifetime.
// 2. An independent reader confirms the whole set, including both edges and gaps.
// 3. A reviewed calibration step issues each result directly via issueFilmCalibration.
// 4. Safety records come directly from the app's validated readers.
// 5. A clinician has reviewed all six guidance rules.
// 6. Film tests have passed on new people.
type Bound<T> = T & { readonly capture: Capture | null };
type Angles = ReturnType<typeof analyzeAngleEvidence>;
type Rep = Angles['reps'][number];
type ClipEvidence = {
  filming: Bound<ReturnType<typeof checkFilming>>;
  angles: Bound<Angles>;
  deliveries?: readonly Delivered[];
} | { bar: ReturnType<typeof readRepBarEvidence> };

type Result = { status: 'observed'; findings: readonly GuidanceFinding[] }
  | (GuidanceWithheld & { evidenceReason?: Reason });

const metricFor = {
  squat: 'kneeInteriorDeg', hack_squat: 'kneeInteriorDeg', rdl: 'trunkThighBendDeg',
  deadlift: 'trunkThighBendDeg', bench_press: 'elbowInteriorDeg', overhead_press: 'elbowInteriorDeg',
} as const satisfies Record<ExerciseKind, keyof Rep>;

// Bind the original objects privately. Copies, including serialized round trips,
// lose the binding. No sample identity or coordinates go into the finding.
type Samples = Pick<LiftSetInput, 'frames' | 'bar'>;
type Issued = {
  samples: Samples; angles: Angles; camera: Capture['camera']; expectedReps: Capture['expectedReps'];
};
const issued = new WeakMap<object, Issued>();
// The frozen angle is unique to this read of these samples, side, rep, metric and frame.
const originalAngle = new WeakMap<AngleEvidence, AngleEvidence>();
const coverageOf = new WeakMap<object, { samples: Samples; decision: NonNullable<Capture['countAssessment']> }>();

// Compare exact, ordered values across separate reads. The common case shares
// one immutable snapshot. No rounded timestamps, coordinate tolerances or hash.
function sameSamples(a: Samples, b: Samples | undefined): boolean {
  if (!b) return false;
  if (a === b) return true;
  if (a.frames.length !== b.frames.length || a.bar?.length !== b.bar?.length) return false;
  if (!a.bar && a.bar !== b.bar) return false;
  if (a.bar && !a.bar.every((p, i) => {
    const q = b.bar![i]!;
    return Object.is(p.t, q.t) && Object.is(p.x, q.x) && Object.is(p.y, q.y) && Object.is(p.confidence, q.confidence);
  })) return false;
  return a.frames.every((frame, i) => {
    const other = b.frames[i]!;
    const names = Object.keys(frame.joints) as Joint[];
    return Object.is(frame.t, other.t) && Object.is(frame.aspectRatio, other.aspectRatio) &&
      names.length === Object.keys(other.joints).length && names.every(name => {
        const p = frame.joints[name], q = other.joints[name];
        return p && q && Object.is(p.x, q.x) && Object.is(p.y, q.y) &&
          Object.is(p.confidence, q.confidence) && p.source === q.source;
      });
  });
}

const joints = new Set<string>([...JOINTS, ...FOOT_JOINTS]);
const coordinate = (n: number) => Number.isFinite(n) && n >= 0 && n <= 1;

// Inspect the detached data before invoking either reader or the assessor.
// A missing landmark is legal. A present key must have a complete point.
function validSamples(input: LiftSetInput): boolean {
  if (!plain(input) || typeof input.exercise !== 'string' || !Object.hasOwn(metricFor, input.exercise)) return false;
  const { frames, bar } = input;
  if (!dense(frames) || !frames.length || !frames.every((frame, i) =>
    exact(frame, ['t', 'aspectRatio', 'joints']) && time(frame.t) && (!i || frame.t > frames[i - 1]!.t) &&
    Number.isFinite(frame.aspectRatio) && frame.aspectRatio > 0 && plain(frame.joints) &&
    Object.entries(frame.joints).every(([name, point]) => joints.has(name) && plain(point) &&
      coordinate(point.x) && coordinate(point.y) && coordinate(point.confidence) &&
      Object.keys(point).every(k => ['x', 'y', 'confidence', 'source'].includes(k)) &&
      (point.source === undefined || ['observed', 'inferred', 'interpolated'].includes(point.source))))) return false;
  return bar == null || (dense(bar) && bar.length > 0 && bar.every((point, i) =>
    exact(point, ['t', 'x', 'y', 'confidence']) && time(point.t) && (!i || point.t > bar[i - 1]!.t) &&
    coordinate(point.x) && coordinate(point.y) && coordinate(point.confidence)));
}

function validCamera(camera: Capture['camera']): boolean {
  return exact(camera, ['nearSide', 'rollDeg', 'facing']) &&
    (camera.nearSide === null || camera.nearSide === 'left' || camera.nearSide === 'right') &&
    (camera.rollDeg === null || (Number.isFinite(camera.rollDeg) && Math.abs(camera.rollDeg) <= 180)) &&
    (camera.facing === null || camera.facing === 1 || camera.facing === -1);
}

/** Only a trusted assessor computing on the supplied snapshot can provide coverage.
 * A fresh object claiming a cached decision cannot be distinguished from a fresh assessment. */
export function readFilmSamples(input: LiftSetInput, camera: Required<AngleCapture>,
  assess?: (finalInput: LiftSetInput) => Capture['countAssessment']) {
  try {
    const copy = snapshot({ input, camera });
    const { input: data, camera: settings } = copy.data;
    if (!copy.valid || !validSamples(data) || !validCamera(settings)) return null;
    const samples = { frames: data.frames, bar: data.bar };
    const countAssessment = assess ? assess(data) : null;
    if (countAssessment !== null) {
      const { data: decision, valid } = snapshot(countAssessment);
      if (!valid || !exact(decision, ['wholeSetSeen', 'count']) ||
          (decision.wholeSetSeen === 'yes' ? !Number.isSafeInteger(decision.count) || !decision.count || decision.count < 1 :
            !['no', 'not_sure'].includes(decision.wholeSetSeen) || decision.count !== null)) return null;
      if (!coverageOf.has(countAssessment)) coverageOf.set(countAssessment, { samples, decision });
    }
    const angles = analyzeAngleEvidence(data, settings);
    const metric = metricFor[data.exercise];
    const expectedReps = analyzeLiftSet(data).reps.map(({ index, startT, endT }) => {
      const { frame, rawReviewDeg } = angles.reps[index]![metric];
      return { index, startT, endT, metric, rawReviewDeg, frame: frame && { ...frame } };
    });
    const frozen = snapshot({ angles, expectedReps });
    if (!frozen.valid) return null;
    const record = { samples, camera: settings, ...frozen.data };
    issued.set(angles.reps, record);
    issued.set(expectedReps, record);
    for (const [i, rep] of angles.reps.entries()) originalAngle.set(rep[metric], record.angles.reps[i]![metric]);
    for (const cycle of expectedReps) issued.set(cycle, record);
    return { angles, expectedReps, countAssessment };
  } catch {
    // No partial result on malformed input or a failed assessment.
    return null;
  }
}

// Calibration belongs to a separate delivery. It cannot overwrite the reader.
type Delivered = {
  reading: AngleEvidence; status: 'observed'; calibrationReason: null;
  valueDeg: number; intervalDeg: Pick<Estimate, 'low' | 'high'>;
  confidence: Confidence; capture: Capture; rep: number; metric: Metric;
};

type Calibration = Omit<Delivered, 'reading' | 'capture'>;
const calibrationOf = new WeakMap<Delivered, {
  reading: AngleEvidence; angle: AngleEvidence; capture: Capture;
  reviewToken: symbol; clipToken: symbol; result: Calibration;
}>();

// The calibration producer must call this when it computes the result. A plausible
// error already present then (e.g. a one-degree narrower bound) is undetectable.
export function issueFilmCalibration(reading: AngleEvidence, capture: Capture, result: Calibration): Delivered {
  const delivery = { ...result, reading, capture };
  const angle = originalAngle.get(reading);
  const copy = snapshot(result);
  if (angle && capture && copy.valid && validCalibration(copy.data, angle.rawReviewDeg) && unchanged(reading, angle)) {
    calibrationOf.set(delivery, { reading, angle, capture, reviewToken: capture.reviewToken,
      clipToken: capture.clipToken, result: copy.data });
  }
  return delivery;
}

function validCalibration(result: Calibration, raw: number | null): boolean {
  if (!exact(result, ['rep', 'metric', 'status', 'calibrationReason', 'confidence', 'valueDeg', 'intervalDeg']) ||
      !Number.isSafeInteger(result.rep) || typeof result.metric !== 'string' ||
      result.status !== 'observed' || result.calibrationReason !== null || !confident(result.confidence)) return false;
  const { valueDeg, intervalDeg } = result;
  if (raw === null || !Number.isFinite(raw) || !Number.isFinite(valueDeg) || !exact(intervalDeg, ['low', 'high'])) return false;
  const { low, high } = intervalDeg;
  // Until a correction model is reviewed, the interval must also cover the raw reading.
  return Number.isFinite(low) && Number.isFinite(high) && low >= 0 && high <= 180 &&
    low <= valueDeg && valueDeg <= high && low <= raw && raw <= high && Math.max(valueDeg - low, high - valueDeg) <= 5;
}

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

// Compare against an acyclic, bounded reader record. Only the private frozen
// copy is used for evidence. Reject edits, missing fields and unexpected keys.
function unchanged(current: unknown, original: unknown): boolean {
  if (Object.is(current, original)) return true;
  if (Array.isArray(original)) return dense(current) && current.length === original.length &&
    original.every((value, i) => unchanged(current[i], value));
  if (!plain(original) || !plain(current)) return false;
  const keys = Object.keys(original);
  return exact(current, keys) && keys.every(k => unchanged(Reflect.get(current, k), Reflect.get(original, k)));
}

/** Translate one complete clip with a filming check requested for its single guidance metric.
 * Forward any withheld stop to the decision owner. Film never supplies safety clearance. */
export function filmFindings(clip: ClipEvidence): Result {
  const stop = strongestStop(clip);
  if (stop) return stop;
  if (!clip || typeof clip !== 'object') return hold('invalid_input');
  if ('bar' in clip) return hold('identity_uncertain');
  const { angles: supplied, filming, deliveries } = clip;
  const keys = deliveries === undefined ? ['angles', 'filming'] : ['angles', 'filming', 'deliveries'];
  if (!exact(clip, keys) || !exact(supplied, ['exercise', 'side', 'abstained', 'reps', 'capture']) ||
      typeof supplied.exercise !== 'string' || !Object.hasOwn(metricFor, supplied.exercise)) return hold('invalid_input');
  if (supplied.abstained !== null) return hold(readerReasons.includes(supplied.abstained) ? supplied.abstained : 'invalid_input');
  if (!dense(supplied.reps) || !supplied.reps.length) return hold('no_reps');
  const metric = metricFor[supplied.exercise];
  if (deliveries === undefined) {
    const angle = supplied.reps[0]?.[metric];
    const refusal = hold('not_calibrated');
    if (angle?.rawReviewDeg === null) return { ...refusal, evidenceReason: 'joints_not_seen' };
    if (angle?.confirmedSide === null) return { ...refusal, evidenceReason: 'identity_uncertain' };
    return refusal;
  }
  const source = supplied.capture;
  if (!source || !dense(deliveries) || deliveries.length !== supplied.reps.length) return hold('missing_reference');
  const { countAssessment, expectedReps, camera } = source;
  const coverage = countAssessment && coverageOf.get(countAssessment);
  const measured = issued.get(supplied.reps);
  const reference = issued.get(expectedReps);
  if (!coverage || !measured || !reference || !unchanged(countAssessment, coverage.decision) ||
      coverage.decision.wholeSetSeen !== 'yes' || coverage.decision.count !== deliveries.length ||
      !unchanged(expectedReps, reference.expectedReps) || reference.expectedReps.length !== deliveries.length ||
      !unchanged(supplied.reps, measured.angles.reps)) return hold('missing_reference');
  const { angles } = measured;
  if (angles.abstained !== null || supplied.exercise !== angles.exercise || supplied.side !== angles.side ||
      !unchanged(camera, measured.camera) || measured.camera.nearSide !== angles.side || measured.camera.rollDeg !== 0 ||
      !sameSamples(coverage.samples, measured.samples) ||
      (measured !== reference && !sameSamples(coverage.samples, reference.samples))) return hold('not_comparable');

  const verified: Calibration[] = [];
  for (const [i, rep] of angles.reps.entries()) {
    const angle = rep[metric];
    const delivery = deliveries[i]!;
    if (!exact(delivery, ['reading', 'capture', 'rep', 'metric', 'status', 'calibrationReason', 'confidence',
        'valueDeg', 'intervalDeg'])) return hold('not_comparable');
    const bound = calibrationOf.get(delivery);
    const { reading, capture, ...current } = delivery;
    if (!bound || bound.angle !== angle || bound.reading !== reading || reading !== supplied.reps[i]![metric] ||
        issued.get(expectedReps[i]!) !== reference || bound.capture !== capture || capture !== source ||
        bound.clipToken !== source.clipToken || bound.reviewToken !== source.reviewToken ||
        !unchanged(current, bound.result) || bound.result.rep !== i || bound.result.metric !== metric) {
      return hold('not_comparable');
    }
    const result = bound.result;
    if (angle.directEvidence !== true || angle.evidenceReason !== null || angle.sideAtFrame !== angles.side ||
        angle.measuredView !== 'side') return hold('insufficient_evidence');
    const { frame, joints } = angle;
    const cycle = reference.expectedReps[i]!;
    const previous = angles.reps[i - 1];
    const priorFrame = previous?.[metric].frame;
    if (cycle.index !== i || rep.index !== i || cycle.metric !== metric || cycle.rawReviewDeg !== angle.rawReviewDeg ||
        !cycle.frame || !frame || expectedReps[i]!.frame === delivery.reading.frame ||
        frame.index !== cycle.frame.index || frame.t !== cycle.frame.t ||
        cycle.startT !== rep.startT || cycle.endT !== rep.endT || !time(rep.startT) || !time(rep.endT) ||
        rep.endT <= rep.startT || (previous && rep.startT < previous.endT) ||
        frame.t < rep.startT || frame.t > rep.endT ||
        (priorFrame && (frame.index <= priorFrame.index || frame.t <= priorFrame.t))) return hold('invalid_input');
    const parts = metric === 'elbowInteriorDeg' ? arm : metric === 'kneeInteriorDeg' ? leg.slice(1) : leg;
    if (joints.length !== parts.length || !parts.every(part =>
      joints.some(j => j.joint === angles.side + part && j.source === 'observed'))) return hold('joints_not_seen');
    verified.push(result);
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
  return { status: 'observed', findings: verified.map(({ rep, valueDeg, intervalDeg, confidence }): GuidanceFinding => ({
    kind: 'film_finding', version: 1, reviewToken, clipToken, readerVersion, observedAtMs, expiresAtMs,
    applicability: { exercise, variantId, setupId, purposeId, reviewGeneration, view, side },
    filming: { reviewToken, clipToken, view, side, status: 'ready', confidence: filming.confidence,
      measurements: [{ target: metric, status: 'framed', confidence: target.confidence }] },
    finding: { status: 'observed', view, side, rep, basis, confidence,
      observation: { kind: 'number', metric, estimate: { value: valueDeg, low: intervalDeg.low, high: intervalDeg.high } } },
  })) };
}
