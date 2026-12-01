// Coarse proportion estimates from a front still and a side still plus the confirmed height.
// Each ratio describes distances between detected joint points in these photos, with a range and a
// confidence. Below the confidence gate a ratio is 'low' and carries no number.
import { POSE_COPY } from './copy';
import { allSeen, distance, median, midpoint, seen, weakest, confidenceOf, type Point } from './geometry';
import {
  ARMS_OUT_MAX_DROP_TO_TORSO, ARM_SPAN_MODEL_HALF_WIDTH, FRAME_EDGE_MARGIN, FRONT_MIN_SHOULDER_TO_TORSO,
  HAND_SHARE_OF_HEIGHT, HEIGHT_CM_MAX, HEIGHT_CM_MIN, HIGH_CONFIDENCE_JOINT, JOINT_CONFIDENCE_GATE,
  MIN_BODY_SHARE_OF_FRAME, NOSE_TO_ANKLE_SHARE_OF_HEIGHT, RANGE_BASE_HALF_WIDTH, RANGE_CONFIDENCE_SLOPE,
  RANGE_VIEW_DISAGREEMENT, SIDE_MAX_SHOULDER_TO_TORSO,
} from './thresholds';
import type {
  Joint, LowConfidenceReason, PoseFrame, ProportionEstimates, RatioEstimate, RatioId, ScanView, SetupIssue,
} from './types';

type Side = 'left' | 'right';
const sideJoints = (side: Side) => ({
  shoulder: `${side}Shoulder` as Joint, elbow: `${side}Elbow` as Joint, wrist: `${side}Wrist` as Joint,
  hip: `${side}Hip` as Joint, knee: `${side}Knee` as Joint, ankle: `${side}Ankle` as Joint,
});
const L = sideJoints('left');
const R = sideJoints('right');

const FRONT_REQUIRED: readonly Joint[] = ['nose', L.shoulder, R.shoulder, L.elbow, R.elbow, L.wrist, R.wrist,
  L.hip, R.hip, L.knee, R.knee, L.ankle, R.ankle];
const sideChain = (side: Side): Joint[] => { const j = sideJoints(side); return [j.shoulder, j.hip, j.knee, j.ankle]; };

/** The side whose shoulder–hip–knee–ankle chain is seen best in a side still. */
export function nearSide(frame: PoseFrame): Side {
  return weakest(frame, sideChain('left')) >= weakest(frame, sideChain('right')) ? 'left' : 'right';
}

function validAspect(frame: PoseFrame): boolean {
  return Number.isFinite(frame.aspectRatio) && frame.aspectRatio > 0;
}

function nearEdge(frame: PoseFrame, joints: readonly Joint[]): boolean {
  return joints.some(joint => {
    const landmark = frame.joints[joint];
    if (!landmark || landmark.confidence < JOINT_CONFIDENCE_GATE) return false;
    return landmark.x < FRAME_EDGE_MARGIN || landmark.x > 1 - FRAME_EDGE_MARGIN
      || landmark.y < FRAME_EDGE_MARGIN || landmark.y > 1 - FRAME_EDGE_MARGIN;
  });
}

/** Problems with how a scan photo was taken. An empty list means it can be used. */
export function checkStill(frame: PoseFrame, view: ScanView): SetupIssue[] {
  if (!validAspect(frame)) return ['frame_shape_unknown'];
  const issues: SetupIssue[] = [];
  const required = view === 'front' ? FRONT_REQUIRED : ['nose' as Joint, ...sideChain(nearSide(frame))];
  if (median(required.map(joint => confidenceOf(frame, joint))) < JOINT_CONFIDENCE_GATE) issues.push('hard_to_see');
  const ends: Joint[] = view === 'front' ? ['nose', L.ankle, R.ankle] : ['nose', sideJoints(nearSide(frame)).ankle];
  if (ends.some(joint => !frame.joints[joint]) || nearEdge(frame, required)) issues.push('body_cut_off');
  const nose = seen(frame, 'nose');
  const ankles = ends.slice(1).map(joint => seen(frame, joint)).filter((p): p is Point => p !== null);
  if (nose && ankles.length) {
    const ankleY = ankles.reduce((sum, p) => sum + p.y, 0) / ankles.length;
    if ((ankleY - nose.y) / NOSE_TO_ANKLE_SHARE_OF_HEIGHT < MIN_BODY_SHARE_OF_FRAME) issues.push('too_far');
  }
  const ls = seen(frame, L.shoulder); const rs = seen(frame, R.shoulder);
  const lh = seen(frame, L.hip); const rh = seen(frame, R.hip);
  if (ls && rs && (lh || rh)) {
    const hip = lh && rh ? midpoint(lh, rh) : (lh ?? rh)!;
    const torso = distance(midpoint(ls, rs), hip);
    const ratio = torso > 0 ? distance(ls, rs) / torso : 0;
    if (view === 'front' && ratio < FRONT_MIN_SHOULDER_TO_TORSO) issues.push('not_facing_camera');
    if (view === 'side' && ratio > SIDE_MAX_SHOULDER_TO_TORSO) issues.push('not_side_on');
    if (view === 'front') {
      const armsOut = ([[ls, L], [rs, R]] as const).every(([shoulder, joints]) => {
        const elbow = seen(frame, joints.elbow); const wrist = seen(frame, joints.wrist);
        if (!elbow || !wrist) return true; // unseen joints are reported through confidence, not here
        const midX = (ls.x + rs.x) / 2;
        const outward = Math.abs(wrist.x - midX) > Math.abs(elbow.x - midX) && Math.abs(elbow.x - midX) > Math.abs(shoulder.x - midX);
        return outward && Math.abs(wrist.y - shoulder.y) <= ARMS_OUT_MAX_DROP_TO_TORSO * torso;
      });
      if (!armsOut) issues.push('arms_not_out');
    }
  }
  return issues;
}

type Measurement = { value: number; weakest: number; view: ScanView };
type Attempt = Measurement | { blocked: LowConfidenceReason; view: ScanView };

/** Setup issues that make a view unusable for a ratio. */
const IGNORED_ISSUES: Record<RatioId, readonly SetupIssue[]> = {
  torsoToLeg: ['arms_not_out'],
  armSpanToHeight: [],
  upperArmToForearm: ['body_cut_off', 'too_far'],
  shoulderToHip: ['body_cut_off', 'too_far', 'arms_not_out'],
};

function attempt(ratio: RatioId, view: ScanView, frame: PoseFrame, issues: readonly SetupIssue[], joints: readonly Joint[],
  measure: () => number): Attempt {
  if (issues.some(issue => !IGNORED_ISSUES[ratio].includes(issue))) return { blocked: 'setup', view };
  if (!allSeen(frame, joints)) return { blocked: 'joints_not_seen', view };
  const value = measure();
  if (!Number.isFinite(value) || value <= 0) return { blocked: 'joints_not_seen', view };
  return { value, weakest: weakest(frame, joints), view };
}

const at = (frame: PoseFrame, joint: Joint) => seen(frame, joint)!;
const leg = (frame: PoseFrame, side: Side) => {
  const j = sideJoints(side);
  return distance(at(frame, j.hip), at(frame, j.knee)) + distance(at(frame, j.knee), at(frame, j.ankle));
};

function frontTorsoToLeg(frame: PoseFrame) {
  const torso = distance(midpoint(at(frame, L.shoulder), at(frame, R.shoulder)), midpoint(at(frame, L.hip), at(frame, R.hip)));
  return torso / ((leg(frame, 'left') + leg(frame, 'right')) / 2);
}

function sideTorsoToLeg(frame: PoseFrame, side: Side) {
  const j = sideJoints(side);
  return distance(at(frame, j.shoulder), at(frame, j.hip)) / leg(frame, side);
}

/** Standing height in frame-height units, from nose to ankle height and the stick-figure model. */
function statureInFrame(frame: PoseFrame) {
  const ankleY = (at(frame, L.ankle).y + at(frame, R.ankle).y) / 2;
  return (ankleY - at(frame, 'nose').y) / NOSE_TO_ANKLE_SHARE_OF_HEIGHT;
}

function armSpanToHeight(frame: PoseFrame) {
  const stature = statureInFrame(frame);
  return (distance(at(frame, L.wrist), at(frame, R.wrist)) + 2 * HAND_SHARE_OF_HEIGHT * stature) / stature;
}

function upperArmToForearm(frame: PoseFrame) {
  const upper = distance(at(frame, L.shoulder), at(frame, L.elbow)) + distance(at(frame, R.shoulder), at(frame, R.elbow));
  const fore = distance(at(frame, L.elbow), at(frame, L.wrist)) + distance(at(frame, R.elbow), at(frame, R.wrist));
  return upper / fore;
}

function shoulderToHip(frame: PoseFrame) {
  return distance(at(frame, L.shoulder), at(frame, R.shoulder)) / distance(at(frame, L.hip), at(frame, R.hip));
}

const round = (value: number) => Math.round(value * 1000) / 1000;

/** Half-width of a range as a share of the value: widens as the weakest joint's confidence falls. */
export function rangeHalfShare(weakestConfidence: number): number {
  const c = Math.max(0, Math.min(1, weakestConfidence));
  return RANGE_BASE_HALF_WIDTH + RANGE_CONFIDENCE_SLOPE * (1 - c);
}

function combine(id: RatioId, attempts: readonly Attempt[], extraHalfShare = 0): RatioEstimate {
  const basis = POSE_COPY.ratios[id].basis;
  const used = attempts.filter((a): a is Measurement => 'value' in a);
  if (used.length === 0) {
    const reason = attempts.some(a => 'blocked' in a && a.blocked === 'setup') ? 'setup' : 'joints_not_seen';
    return { id, confidence: 'low', value: null, low: null, high: null, basis, views: attempts.map(a => a.view), reason };
  }
  const value = used.reduce((sum, m) => sum + m.value, 0) / used.length;
  const weakestConfidence = Math.min(...used.map(m => m.weakest));
  const spread = used.length > 1 ? Math.max(...used.map(m => m.value)) - Math.min(...used.map(m => m.value)) : 0;
  const half = value * (rangeHalfShare(weakestConfidence) + extraHalfShare) + RANGE_VIEW_DISAGREEMENT * spread;
  return {
    id, confidence: weakestConfidence >= HIGH_CONFIDENCE_JOINT ? 'high' : 'medium',
    value: round(value), low: round(value - half), high: round(value + half), basis,
    views: used.map(m => m.view), reason: null,
  };
}

function lowEstimate(id: RatioId, reason: LowConfidenceReason, views: ScanView[]): RatioEstimate {
  return { id, confidence: 'low', value: null, low: null, high: null, basis: POSE_COPY.ratios[id].basis, views, reason };
}

/**
 * Proportion estimates from a front still (T shape) and a side still. Either still may be null.
 * The height converts arm span to centimetres; an implausible height withholds that ratio.
 */
export function estimateProportions(front: PoseFrame | null, side: PoseFrame | null, heightCm: number): ProportionEstimates {
  const frontIssues = front ? checkStill(front, 'front') : [];
  const sideIssues = side ? checkStill(side, 'side') : [];
  const torsoAttempts: Attempt[] = [];
  if (front) torsoAttempts.push(attempt('torsoToLeg', 'front', front, frontIssues,
    [L.shoulder, R.shoulder, L.hip, R.hip, L.knee, R.knee, L.ankle, R.ankle], () => frontTorsoToLeg(front)));
  if (side) {
    const near = nearSide(side);
    torsoAttempts.push(attempt('torsoToLeg', 'side', side, sideIssues, sideChain(near), () => sideTorsoToLeg(side, near)));
  }
  const frontOnly = (id: RatioId, joints: readonly Joint[], measure: (frame: PoseFrame) => number, extra = 0) =>
    front ? combine(id, [attempt(id, 'front', front, frontIssues, joints, () => measure(front))], extra)
      : lowEstimate(id, 'joints_not_seen', []);

  const heightOk = Number.isFinite(heightCm) && heightCm >= HEIGHT_CM_MIN && heightCm <= HEIGHT_CM_MAX;
  const armSpan = heightOk
    ? frontOnly('armSpanToHeight', ['nose', L.wrist, R.wrist, L.ankle, R.ankle], armSpanToHeight, ARM_SPAN_MODEL_HALF_WIDTH)
    : lowEstimate('armSpanToHeight', 'height_out_of_range', front ? ['front'] : []);
  const ratios: Record<RatioId, RatioEstimate> = {
    torsoToLeg: torsoAttempts.length ? combine('torsoToLeg', torsoAttempts) : lowEstimate('torsoToLeg', 'joints_not_seen', []),
    armSpanToHeight: armSpan,
    upperArmToForearm: frontOnly('upperArmToForearm', [L.shoulder, R.shoulder, L.elbow, R.elbow, L.wrist, R.wrist], upperArmToForearm),
    shoulderToHip: frontOnly('shoulderToHip', [L.shoulder, R.shoulder, L.hip, R.hip], shoulderToHip),
  };
  const armSpanCm = armSpan.confidence === 'low' ? null : {
    value: Math.round(armSpan.value * heightCm), low: Math.round(armSpan.low * heightCm), high: Math.round(armSpan.high * heightCm),
  };
  return { ratios, armSpanCm, setup: { front: frontIssues, side: sideIssues } };
}
