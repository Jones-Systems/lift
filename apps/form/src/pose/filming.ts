import { metresPerFrameHeight } from './barPath';
import { preSetIssueText } from './copy';
import { checkClipSetup, filmingSampleWeight, preSetJoint, sideVote } from './liftReview';
import { DEADLIFT_SIGNAL_WINDOW_S, JOINT_CONFIDENCE_GATE, MIN_TRACKED_FRAME_SHARE, PRE_SET } from './thresholds';
import type {
  BarSample, Confidence, Film, FilmingCheckResult, FilmingEvidence, Fix, FramingTarget, Reason, Side, TargetEvidence,
  UnavailableFraming, UnknownResult,
} from './movementAssessment';
import { EXERCISE_KINDS } from './types';
import type {
  CameraView, ExerciseKind, Joint, PreSetFrame, PreSetIssue, PreSetMeasurement, PreSetSetup, PreSetUncertainty,
} from './types';

type TargetNeeds = {
  measurement: PreSetMeasurement;
  view?: CameraView;
  foot?: true;
  plate?: true;
  scale?: true;
};

const TIMING = { measurement: 'rep_count' } as const;
const PLATE_PATH = { measurement: 'bar_path', view: 'side', plate: true } as const;
const SPEED = { ...PLATE_PATH, scale: true } as const;
const MIDFOOT = { measurement: 'midfoot_alignment', view: 'side', foot: true, plate: true } as const;
const TARGETS: Readonly<Record<FramingTarget, TargetNeeds | null>> = {
  reps: TIMING,
  ascent: PLATE_PATH,
  heel: { measurement: 'heel_lift', view: 'side', foot: true },
  speed: SPEED,
  kneeInteriorDeg: { measurement: 'knee_angle', view: 'side' },
  trunkThighBendDeg: { measurement: 'hip_angle', view: 'side' },
  pelvisThighFlexionDeg: null,
  trunkLeanDeg: { measurement: 'trunk_angle', view: 'side' },
  flatFootShinDeg: { measurement: 'shin_angle', view: 'side', foot: true },
  armElevationDeg: { measurement: 'upper_arm_angle', view: 'side' },
  elbowInteriorDeg: { measurement: 'elbow_angle', view: 'side' },
  thighAboveLevelDeg: { measurement: 'thigh_angle', view: 'side' },
  hipDropCm: { measurement: 'hip_height', view: 'side', scale: true },
  kneeOffsetShins: { measurement: 'knee_angle', view: 'front' },
  kneeDifferenceDeg: null,
  eccentricS: TIMING,
  pauseS: TIMING,
  concentricS: TIMING,
  driftShare: PLATE_PATH,
  meanConcentricMps: SPEED,
  midfootTurnShareHeight: MIDFOOT,
  midfootMaxShareHeight: MIDFOOT,
};

const FRAMING_CONFIDENCE: Confidence = 'medium';
const normalized = (value: number) => Number.isFinite(value) && value >= 0 && value <= 1;
const knownView = (view: string): view is CameraView => view === 'side' || view === 'front' || view === 'oblique';

function validFrames({ frames, protocol }: Film): boolean {
  return Number.isFinite(protocol.nominalFps) && protocol.nominalFps > 0
    && frames.every(({ t, aspectRatio, joints }, i) => Number.isFinite(t) && t >= 0 && (i === 0 || t > frames[i - 1]!.t)
      && Number.isFinite(aspectRatio) && aspectRatio > 0 && aspectRatio === frames[0]!.aspectRatio
      && Object.values(joints).every(joint => normalized(joint.x) && normalized(joint.y) && normalized(joint.confidence)));
}

/**
 * Inspect the opening of one continuous side-view deadlift recording once the window has elapsed.
 * Weak detections describe tracker reliability only. They cannot establish physical occlusion,
 * a camera correction, or whether the rest of the lift will be measurable.
 */
export function checkDeadliftTracking(film: Film): UnknownResult | {
  status: 'weak_tracking'; side: Side | 'both'; part: 'hip' | 'knee';
} {
  const unknown = (reason: Reason): UnknownResult => ({ status: 'not_sure', confidence: 'low', reason });
  if (film.singleSubject !== true) return unknown('identity_uncertain');
  if (film.protocol.view !== 'side') return unknown('unknown_view');
  const start = film.frames[0]?.t;
  if (start === undefined) return unknown('insufficient_evidence');
  if (!Number.isFinite(start) || start < 0) return unknown('invalid_input');
  const end = start + DEADLIFT_SIGNAL_WINDOW_S;
  const boundary = film.frames.findIndex(frame => frame.t >= end);
  if (boundary < 0) return unknown('insufficient_evidence');
  const clock = film.frames[boundary]!.t;
  if (!Number.isFinite(clock)) return unknown('invalid_input');
  const frames = film.frames.slice(0, clock === end ? boundary + 1 : boundary);
  if (!validFrames({ ...film, frames })) return unknown('invalid_input');
  const last = frames.at(-1)!.t;
  if (last <= start || end - last >= PRE_SET.maxGapS || frames.some((f, i) => i > 0 && f.t - frames[i - 1]!.t >= PRE_SET.maxGapS)) {
    return unknown('insufficient_evidence');
  }

  const samples = frames.map((frame, i) => ({
    frame, side: sideVote(frame),
    weight: filmingSampleWeight(frames[i - 1]?.t, frame.t, frames[i + 1]?.t, start),
  }));
  const span = last - start;
  const sides = ['left', 'right'] as const;
  const near = sides.find(side => samples.reduce((sum, s) => sum + (s.side === side ? s.weight : 0), 0)
    >= span * PRE_SET.issueTimeShare);
  const required = near ? [near] : sides;
  for (const part of ['Hip', 'Knee'] as const) {
    const weak = required.every(side => {
      let seconds = 0;
      for (const { frame, weight } of samples) {
        if (preSetJoint(frame, `${side}Shoulder`) !== 'seen') continue;
        const joint = frame.joints[`${side}${part}`];
        if (!joint || ((joint.source === undefined || joint.source === 'observed') && joint.confidence < JOINT_CONFIDENCE_GATE)) {
          seconds += weight;
        }
      }
      return seconds >= span * MIN_TRACKED_FRAME_SHARE;
    });
    if (weak) return { status: 'weak_tracking', side: near ?? 'both', part: part === 'Hip' ? 'hip' : 'knee' };
  }
  return unknown('insufficient_evidence');
}

/** Preview observations share a timestamp with their pose; absent or mistimed samples never fill a gap. */
function attachBar(film: Film): { frames: readonly PreSetFrame[]; valid: boolean } {
  const { bar, previewSignals } = film;
  const frames = film.frames.map(frame => ({ frame, bar: null }));
  if (previewSignals?.plateTracker === false || !bar.length) return { frames, valid: true };
  const times = new Set(film.frames.map(frame => frame.t));
  const byTime = new Map<number, BarSample>();
  let lastTime = -1;
  for (const sample of bar) {
    const t = sample.source === 'occluded' ? sample.t : sample.point.t;
    if (!times.has(t) || t <= lastTime) return { frames, valid: false };
    lastTime = t;
    if (sample.source !== 'occluded') {
      const { x, y, confidence } = sample.point;
      if (![x, y, confidence].every(normalized)) return { frames, valid: false };
    }
    byTime.set(t, sample);
  }
  return { frames: film.frames.map(frame => ({ frame, bar: byTime.get(frame.t) ?? null })), valid: true };
}

function toFix(issue: PreSetIssue): Fix {
  const message = preSetIssueText(issue);
  switch (issue.code) {
    case 'wrong_angle': return { code: issue.view === 'side' ? 'not_side_on' : 'not_facing_camera', message };
    case 'too_close': return { code: 'body_cut_off', message };
    case 'too_far': return { code: 'too_far', message };
    case 'bar_cut_off':
    case 'bar_not_seen': return { code: 'plate_hidden', message };
    case 'joint_not_seen':
    case 'body_cut_off': {
      const { part, side } = issue;
      const code = issue.code === 'body_cut_off' ? issue.code : part === 'foot' ? 'foot_hidden' : 'joint_hidden';
      if (part === 'foot') return { code, side, message };
      const joint = `${side}${part.charAt(0).toUpperCase()}${part.slice(1)}` as Joint;
      return { code, side, joint, message };
    }
  }
}

function unknownReason(reasons: readonly PreSetUncertainty[]): Reason {
  const first = reasons[0]?.code;
  if (first === 'angle_uncertain') return 'unknown_view';
  if (first === 'frame_shape_unknown') return 'invalid_input';
  if (first === 'bar_unavailable' || first === 'bar_uncertain') return 'bar_not_seen';
  if (first === 'joint_uncertain') return 'joints_not_seen';
  return 'insufficient_evidence';
}

function framingHold(target: FramingTarget, film: Film, required: CameraView, barValid: boolean, setup?: PreSetSetup): UnavailableFraming | null {
  const needs = TARGETS[target];
  const decision = needs && setup?.measurements[needs.measurement];
  const signals = film.previewSignals;
  if (!needs || (setup && !decision) || (needs.foot && (signals?.footPoints === false || signals?.supportPlane === false))
    || (needs.plate && signals?.plateTracker === false)) return { target, status: 'unavailable', reason: 'unsupported' };
  if (needs.view && needs.view !== required) return { target, status: 'unavailable', reason: 'camera_angle' };
  if (needs.plate && !barValid) return { target, status: 'not_sure', reason: 'invalid_input' };
  if (needs.foot && film.support !== 'flat') return { target, status: 'not_sure', reason: 'uncertain_contact' };
  if (needs.scale && metresPerFrameHeight(film.calibration) === null) {
    return { target, status: 'not_sure', reason: film.calibration.calibrated ? 'invalid_input' : 'not_calibrated' };
  }
  if (decision?.status === 'cant_tell') return { target, status: 'not_sure', reason: unknownReason(decision.reasons) };
  if (decision?.status === 'not_ready') {
    const issue = decision.reasons[0];
    const fix = toFix(issue);
    const reason = fix.code === 'plate_hidden' ? 'bar_not_seen' : issue.code === 'joint_not_seen' ? 'joints_not_seen' : 'setup';
    return { target, status: 'unavailable', reason, fix, confidence: FRAMING_CONFIDENCE };
  }
  return null;
}

function filmingEvidence(film: Film, targets: readonly FramingTarget[], observations: PreSetSetup['evidence']): FilmingEvidence {
  const { directChains, heel, toe, plate, window } = observations ?? {};
  const foot = {
    directHeel: film.previewSignals?.footPoints === false ? null : heel ?? null,
    directToe: film.previewSignals?.footPoints === false ? null : toe ?? null,
    directPlane: null, // Neither detector capability nor a support label observes a plane.
  };
  const visiblePlate = plate ?? null;
  const calibratedScale = observations ? metresPerFrameHeight(film.calibration) !== null : null;
  const clock = observations ? true : null; // The window passed the increasing frame time check.
  function forTarget(target: FramingTarget): TargetEvidence {
    const needs = TARGETS[target];
    const directChain = needs ? directChains?.[needs.measurement] ?? null : null;
    switch (target) {
      case 'reps': return { sustainedChain: window?.sustainedChain ?? null };
      case 'heel': return foot;
      case 'ascent': return { visiblePlate };
      case 'speed': return { visiblePlate, calibratedScale };
      case 'kneeInteriorDeg':
      case 'trunkThighBendDeg':
      case 'elbowInteriorDeg':
      case 'thighAboveLevelDeg': return { directChain };
      case 'pelvisThighFlexionDeg': return { pelvisFrame: null };
      case 'trunkLeanDeg': return { directChain, knownRoll: null };
      case 'flatFootShinDeg': return { directChain, ...foot,
        flatSupport: !observations || film.support === 'unknown' ? null : film.support === 'flat' };
      case 'armElevationDeg': return { directChain, unloaded: null, inPlane: null };
      case 'hipDropCm': return { directChain, calibratedScale, independentScale: null, stablePlane: null };
      case 'kneeOffsetShins': return { directChain, knownSide: null,
        frontal: observations ? window?.measuredView === 'front' && film.protocol.view === 'front' : null };
      case 'kneeDifferenceDeg': return { simultaneousBilateral: null };
      case 'eccentricS':
      case 'pauseS':
      case 'concentricS': return { clock };
      case 'driftShare': return { visiblePlate, plumb: null };
      case 'meanConcentricMps': return { visiblePlate, plateCalibrated: calibratedScale, calibratedScale, clock };
      case 'midfootTurnShareHeight':
      case 'midfootMaxShareHeight': return { visiblePlate, ...foot, standingHeight: null };
    }
  }
  return {
    singleSubject: film.singleSubject, subjectCoveredS: window?.sampledS ?? null, protocolView: film.protocol.view,
    window: window ?? null,
    targets: Object.fromEntries(targets.map(target => [target, forTarget(target)])),
  };
}

/** Checks the currently observed setup. Framing alone makes no claim about a later rep. */
export function checkFilming(film: Film, chosen: ExerciseKind, required: CameraView, requested: readonly FramingTarget[]): FilmingCheckResult {
  const targets = [...new Set(requested)];
  const unknown = (reason: Reason, evidence = filmingEvidence(film, targets, null), measurements: readonly UnavailableFraming[] = targets.map(target =>
    framingHold(target, film, required, true) ?? { target, status: 'not_sure', reason })): FilmingCheckResult =>
    ({ status: 'not_sure', confidence: 'low', reason, measurements, evidence });

  if (!EXERCISE_KINDS.includes(chosen)) return unknown('unsupported');
  if (!validFrames(film) || !knownView(required)) return unknown('invalid_input');
  if (film.protocol.view === 'unknown') return unknown('unknown_view');
  if (film.singleSubject !== true) return unknown('identity_uncertain');

  const { frames, valid } = attachBar(film);
  const setup = checkClipSetup(frames, chosen, { view: required, footPoints: film.previewSignals?.footPoints === true });
  const evidence = filmingEvidence(film, targets, setup.evidence);
  const hold = (target: FramingTarget) => framingHold(target, film, required, valid, setup);
  const withhold = (reason: Reason): UnavailableFraming[] => targets.map(target => hold(target) ?? { target, status: 'not_sure', reason });

  if (setup.status === 'not_ready') {
    const [first, ...other] = setup.reasons;
    return { status: 'not_ready', confidence: FRAMING_CONFIDENCE, fixes: [toFix(first), ...other.map(toFix)], measurements: withhold('setup'), evidence };
  }
  if (setup.status === 'cant_tell') {
    const reason = unknownReason(setup.reasons);
    return unknown(reason, evidence, withhold(reason));
  }
  if (film.protocol.view !== required) return unknown('unknown_view', evidence, withhold('unknown_view'));
  return {
    status: 'ready', confidence: FRAMING_CONFIDENCE, evidence,
    measurements: targets.map(target => hold(target) ?? { target, status: 'framed', confidence: FRAMING_CONFIDENCE }),
  };
}
