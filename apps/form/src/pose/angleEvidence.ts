// Diagnostic provenance only. Keep the review's raw numbers separate from calibrated readings.
import { allSeen, angleAboveLevel, angleAt, angleFromVertical, distance, seen } from './geometry';
import { analyzeLiftSet, preSetJoint, sideVote, type LiftSetInput } from './liftReview';
import { steadyFrames } from './steady';
import { LIFT_JOINT_GATE, PRE_SET, SIDE_MAX_SHOULDER_TO_TORSO } from './thresholds';
import type { Joint, LiftSetAnalysis, PoseFrame, RepAnalysis } from './types';

type Side = LiftSetAnalysis['side'];

/** Verified for the whole capture. Roll is the residual after any image correction. */
export type AngleCapture = {
  nearSide: Side | null;
  rollDeg: number | null;
  facing?: 1 | -1 | null; // positive toward image right
};

type JointSource = 'observed' | 'inferred' | 'interpolated' | 'missing' | 'unreliable';
type Sample = { frame: PoseFrame; index: number };
type View = 'side' | 'unsuitable' | 'unknown';

export type AngleEvidence = {
  rawReviewDeg: number | null;
  frame: { index: number; t: number } | null;
  joints: readonly { joint: Joint; source: JointSource }[];
  side: Side;
  sideAtFrame: Side | null;
  confirmedSide: Side | null;
  measuredView: View;
  rollDeg: number | null;
  directEvidence: boolean;
  evidenceReason: string | null;
  status: 'withheld';
  valueDeg: null;
  confidence: null;
  intervalDeg: null;
  calibrationReason: string;
};

function source(frame: PoseFrame, joint: Joint): JointSource {
  const p = frame.joints[joint];
  if (!p) return 'missing';
  if (p.source === 'inferred' || p.source === 'interpolated') return p.source;
  return p.confidence <= 1 && preSetJoint(frame, joint) === 'seen' ? 'observed' : 'unreliable';
}

// Require a direct shoulder pair and a torso scale at this instant. A clip setting
// or the absence of a recorded-setup warning cannot establish the view here.
function profile(frame: PoseFrame, side: Side): View {
  const hip = `${side}Hip` as const;
  if (source(frame, hip) !== 'observed' || source(frame, 'leftShoulder') !== 'observed'
    || source(frame, 'rightShoulder') !== 'observed') return 'unknown';
  const a = seen(frame, 'leftShoulder')!;
  const b = seen(frame, 'rightShoulder')!;
  const scale = distance(side === 'left' ? a : b, seen(frame, hip)!);
  if (!(scale > 0)) return 'unknown';
  if (distance(a, b) / scale > SIDE_MAX_SHOULDER_TO_TORSO
    || Math.abs(a.x - b.x) / scale > PRE_SET.maxSideShoulderOffset) return 'unsuitable';
  if (source(frame, 'leftHip') === 'observed' && source(frame, 'rightHip') === 'observed'
    && Math.abs(seen(frame, 'leftHip')!.x - seen(frame, 'rightHip')!.x) / scale > PRE_SET.maxSideHipOffset) return 'unsuitable';
  return 'side';
}

/**
 * Run the unmodified review on these exact frames. It reads the steadied copies of them, so
 * the witnesses are looked up there; each keeps its own frame's confidence and source. The
 * review's private extrema use inclusive rep times and the first tied frame. Resolve their witnesses with the same geometry
 * and visibility filters, including filled points, before auditing their sources.
 */
export function analyzeAngleEvidence(input: LiftSetInput, capture?: AngleCapture) {
  const review = analyzeLiftSet(input);
  const { side, exercise } = review;
  const hip = `${side}Hip` as const;
  const knee = `${side}Knee` as const;
  const ankle = `${side}Ankle` as const;
  const shoulder = `${side}Shoulder` as const;
  const elbow = `${side}Elbow` as const;
  const wrist = `${side}Wrist` as const;
  const lower = [hip, knee, ankle];
  const leg = [shoulder, ...lower];
  const arm = [shoulder, elbow, wrist];
  const squat = exercise === 'squat' || exercise === 'hack_squat';
  const hinge = exercise === 'rdl' || exercise === 'deadlift';
  const roll = capture?.rollDeg;
  const rollDeg = roll != null && Number.isFinite(roll) && Math.abs(roll) <= 180 ? roll : null;
  const samples = steadyFrames(input.frames, input.rollDeg ?? null).map((frame, index) => ({ frame, index }));
  const valid = samples.every(({ frame }, i) => Number.isFinite(frame.t) && frame.t >= 0
    && (!i || frame.t > samples[i - 1]!.frame.t) && frame.aspectRatio === samples[0]!.frame.aspectRatio
    && frame.aspectRatio > 0 && Number.isFinite(frame.aspectRatio));

  function forRep(rep: RepAnalysis) {
    const { measures: m } = rep;
    const span = samples.filter(({ frame }) => frame.t >= rep.startT && frame.t <= rep.endT);
    function match(value: number | null, required: Joint[], measure: (frame: PoseFrame) => number) {
      if (value === null || !Number.isFinite(value)) return undefined;
      return span.find(({ frame }) => allSeen(frame, required) && measure(frame) === value);
    }
    const bottom = match(m.bottomThighAngleDeg, lower, f => angleAboveLevel(seen(f, knee)!, seen(f, hip)!));
    const minimum = match(m.minKneeAngleDeg, lower, f => angleAt(seen(f, hip)!, seen(f, knee)!, seen(f, ankle)!));
    const peak = match(m.hingeHipBendDeg, leg, f => 180 - angleAt(seen(f, shoulder)!, seen(f, hip)!, seen(f, knee)!));
    const press = match(m.minElbowAngleDeg, arm, f => angleAt(seen(f, shoulder)!, seen(f, elbow)!, seen(f, wrist)!));

    function audit(supported: boolean, raw: number | null, sample: Sample | undefined, required: Joint[],
      extraReason?: string): AngleEvidence {
      const frame = sample?.frame;
      const joints = frame ? required.map(joint => ({ joint, source: source(frame, joint) })) : [];
      const measuredView = frame ? profile(frame, side) : 'unknown';
      const sideAtFrame = frame ? sideVote(frame) : null;
      const problem = joints.find(j => j.source !== 'observed');
      function reason(): string | null {
        if (!supported) return 'The review does not measure this angle for this lift.';
        if (!valid) return 'Frame times or image dimensions are inconsistent.';
        if (problem) return `${problem.joint} was ${problem.source} at the selected frame.`;
        if (raw === null) return 'The review lacked enough visible joints for this angle.';
        if (!frame || !Number.isFinite(raw)) return 'No frame reproduces the review angle.';
        if (!capture?.nearSide || !sideAtFrame) return 'The near side was not verified.';
        if (sideAtFrame !== side || capture.nearSide !== side) return 'The selected side disagrees with the near side.';
        if (input.protocol?.view !== 'side' || measuredView !== 'side') return 'A suitable side view was not verified at this frame.';
        if (rollDeg === null) return 'Camera roll is unknown.';
        if (rollDeg !== 0) return 'The review uses an image that is not level.';
        return extraReason ?? null;
      }
      const evidenceReason = reason();
      return {
        rawReviewDeg: raw, frame: sample ? { index: sample.index, t: sample.frame.t } : null, joints,
        side, sideAtFrame, confirmedSide: capture?.nearSide ?? null, measuredView, rollDeg,
        directEvidence: evidenceReason === null, evidenceReason,
        status: 'withheld', valueDeg: null, intervalDeg: null, confidence: null,
        calibrationReason: 'No independent reference validates an error interval or confidence for this angle.',
      };
    }

    // Both squat bottom readings use the frame chosen by the thigh, including its ankle gate.
    // Lean in the review is unsigned. Never take a default facing direction as evidence.
    const facing = capture?.facing;
    const trunk = bottom?.frame;
    const hipPoint = trunk && seen(trunk, hip);
    const shoulderPoint = trunk && seen(trunk, shoulder);
    const kneePoint = trunk && seen(trunk, knee);
    const bottomProblem = kneePoint && hipPoint && !distance(kneePoint, hipPoint)
      ? 'The hip and knee coincide at the selected bottom.' : undefined;
    const leanProblem = !hipPoint || !shoulderPoint || !distance(hipPoint, shoulderPoint)
      || angleFromVertical(hipPoint, shoulderPoint) !== m.bottomTorsoLeanDeg ? 'Cannot reproduce lean at the squat bottom.'
      : facing !== 1 && facing !== -1 ? 'Facing direction is unknown.' : bottomProblem;
    const lean = audit(squat, m.bottomTorsoLeanDeg, bottom, leg, leanProblem);
    const signedLeanDeg = lean.directEvidence && hipPoint && shoulderPoint && facing && m.bottomTorsoLeanDeg !== null
      ? (shoulderPoint.x - hipPoint.x) * facing < 0 ? -m.bottomTorsoLeanDeg : m.bottomTorsoLeanDeg
      : null;
    return {
      index: rep.index, startT: rep.startT, endT: rep.endT,
      kneeInteriorDeg: audit(squat, m.minKneeAngleDeg, minimum, lower),
      trunkThighBendDeg: audit(hinge, m.hingeHipBendDeg, peak, leg),
      trunkLeanDeg: { ...lean, facing: facing ?? null, signedLeanDeg },
      elbowInteriorDeg: audit(!squat && !hinge, m.minElbowAngleDeg, press, arm),
      thighAboveLevelDeg: audit(squat, m.bottomThighAngleDeg, bottom, lower, bottomProblem),
    };
  }

  return { exercise, side, abstained: review.abstained, reps: review.reps.map(forRep) };
}
