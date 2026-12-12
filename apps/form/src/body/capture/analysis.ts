import type { CaptureView, PhotoAnalysisConsent, PhotoAnalysisResult } from './types';

const standing = ['nose', 'leftShoulder', 'rightShoulder', 'leftHip', 'rightHip',
  'leftKnee', 'rightKnee', 'leftAnkle', 'rightAnkle'] as const;
const extended = [...standing, 'leftElbow', 'rightElbow', 'leftWrist', 'rightWrist'] as const;
type Joint = typeof extended[number];
type Point = Readonly<{ x: number; y: number }>;
type Pose = Record<Joint, Point>;
type StandingPose = Pick<Pose, typeof standing[number]>;
type Refusal = Extract<PhotoAnalysisResult, { status: 'unable_to_assess' }>;
type Projection = {
  status: 'projected'; confidence: number; height: number; center: number; floor: number;
  shoulderWidth: number; hipWidth: number; torsoToLeg: number;
  arms: { upper: number; lower: number; wristSpan: number } | null;
};

// Conservative setup heuristics for synthetic qualification. Scores describe detection, not measurement error.
const minimumScore = 0.5;
const highScore = 0.8;
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const middle = (a: Point, b: Point) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const similar = (a: number, b: number, tolerance: number) =>
  Math.abs(a - b) <= tolerance * Math.max(a, b);
const refuse = (view: Refusal['view'], reason: Refusal['reason']): Refusal =>
  Object.freeze({ status: 'unable_to_assess', view, reason });
const record = (v: unknown): v is Record<string, unknown> =>
  v !== null && typeof v === 'object' && !Array.isArray(v);
const exact = (v: Record<string, unknown>, keys: readonly string[]) =>
  Object.keys(v).length === keys.length && keys.every(k => Object.prototype.hasOwnProperty.call(v, k));
const unit = (v: unknown): v is number => typeof v === 'number' && v >= 0 && v <= 1;
const count = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;

// Invalid envelopes return null and retire the lease. A valid but unusable pose can be retaken.
function project(value: unknown, view: CaptureView, id: string): Projection | Refusal | null {
  if (!record(value) || value.frameId !== id || value.view !== view
    || !count(value.personCount) || !count(value.poseCount)) return null;
  const keys = ['frameId', 'view', 'personCount', 'poseCount'];
  if (value.personCount !== 1 || value.poseCount !== 1) {
    if (!exact(value, keys)) return null;
    if (value.personCount > 1 || value.poseCount > 1) return refuse(view, 'multiple_people');
    return refuse(view, value.personCount === value.poseCount ? 'no_person' : 'uncertain_person');
  }
  const { aspectRatio, joints } = value;
  if (!exact(value, [...keys, 'aspectRatio', 'joints', 'confidence', 'personAligned'])
    || typeof value.personAligned !== 'boolean' || !unit(value.confidence)
    || typeof aspectRatio !== 'number' || !Number.isFinite(aspectRatio) || aspectRatio <= 0 || !record(joints)) return null;
  const names: readonly string[] = view === 'front' ? extended : standing;
  if (Object.keys(joints).some(name => !names.includes(name))) return null;
  let confidence = value.confidence;
  const pose: Partial<Pose> = {};
  let clipped = false;
  for (const [name, joint] of Object.entries(joints)) {
    if (!record(joint) || !exact(joint, ['x', 'y', 'confidence']) || !unit(joint.confidence)
      || !unit(joint.x) || !unit(joint.y)) return null;
    confidence = Math.min(confidence, joint.confidence);
    clipped ||= joint.x < 0.025 || joint.x > 0.975 || joint.y < 0.025 || joint.y > 0.975;
    // Both axes in image-height units, centered horizontally for comparison across different crops.
    pose[name as Joint] = { x: (joint.x - 0.5) * aspectRatio, y: joint.y };
  }
  if (!exact(joints, names)) return refuse(view, 'missing_landmarks');
  if (!value.personAligned) return refuse(view, 'uncertain_person');
  if (confidence < minimumScore) return refuse(view, 'low_confidence');
  if (clipped || aspectRatio < 0.4 || aspectRatio > 2.5) return refuse(view, 'poor_framing');
  return projectStanding(pose as StandingPose, confidence, view === 'front' ? pose as Pose : null);
}

function projectStanding(p: StandingPose, confidence: number, front: Pose | null): Projection | Refusal {
  const view = front ? 'front' : 'side';
  const shoulders = middle(p.leftShoulder, p.rightShoulder);
  const hips = middle(p.leftHip, p.rightHip);
  const ankles = middle(p.leftAnkle, p.rightAnkle);
  const height = ankles.y - p.nose.y;
  if (height < 0.45 || p.nose.y < 0.07 || ankles.y > 0.95 || Math.abs(hips.x) > 0.16) {
    return refuse(view, 'poor_framing');
  }
  const leg = (hip: Point, knee: Point, ankle: Point) => {
    if (knee.y - hip.y < 0.12 * height || ankle.y - knee.y < 0.12 * height
      || Math.abs(hip.x - ankle.x) > 0.16 * height
      || Math.abs(knee.x - middle(hip, ankle).x) > 0.08 * height) return 0;
    return distance(hip, knee) + distance(knee, ankle);
  };
  const left = leg(p.leftHip, p.leftKnee, p.leftAnkle);
  const right = leg(p.rightHip, p.rightKnee, p.rightAnkle);
  const shoulderWidth = distance(p.leftShoulder, p.rightShoulder);
  const hipWidth = distance(p.leftHip, p.rightHip);
  if (!left || !right || !similar(left, right, 0.15)
    || shoulders.y - p.nose.y < 0.04 * height || hips.y - shoulders.y < 0.18 * height
    || Math.abs(shoulders.x - hips.x) > 0.08 * height || Math.abs(p.nose.x - shoulders.x) > 0.16 * height
    || Math.abs(hips.x - ankles.x) > 0.1 * height
    || Math.abs(p.leftShoulder.y - p.rightShoulder.y) > 0.045 * height
    || Math.abs(p.leftHip.y - p.rightHip.y) > 0.045 * height
    // A total leg length can agree even when the two projected knee heights contradict one another.
    || Math.abs(p.leftKnee.y - p.rightKnee.y) > 0.05 * height
    || Math.abs(p.leftAnkle.y - p.rightAnkle.y) > 0.05 * height) return refuse(view, 'misaligned');

  const common = { status: 'projected' as const, confidence, height, center: hips.x, floor: ankles.y,
    shoulderWidth, hipWidth, torsoToLeg: distance(shoulders, hips) / ((left + right) / 2) };
  if (!front) {
    if (shoulderWidth > 0.09 * height || hipWidth > 0.08 * height
      || distance(p.leftAnkle, p.rightAnkle) > 0.12 * height) return refuse(view, 'misaligned');
    return { ...common, arms: null };
  }
  const direction = Math.sign(p.leftShoulder.x - p.rightShoulder.x);
  if (shoulderWidth < 0.15 * height || shoulderWidth > 0.45 * height
    || hipWidth < 0.09 * height || hipWidth > 0.4 * height
    || direction * (p.leftHip.x - p.rightHip.x) <= 0
    || direction * (p.leftKnee.x - p.rightKnee.x) <= 0
    || direction * (p.leftAnkle.x - p.rightAnkle.x) <= 0) return refuse(view, 'misaligned');
  const arm = (shoulder: Point, elbow: Point, wrist: Point, outward: number) => {
    if (outward * (elbow.x - shoulder.x) < 0.06 * height || outward * (wrist.x - elbow.x) < 0.06 * height
      || Math.abs(shoulder.y - elbow.y) > 0.05 * height || Math.abs(shoulder.y - wrist.y) > 0.06 * height) return null;
    // Reject visibly bent projections. This consistency check concerns the framing of
    // a requested straight pose and cannot establish anatomical ranges of motion.
    const upper = distance(shoulder, elbow), lower = distance(elbow, wrist);
    const aligned = (elbow.x - shoulder.x) * (wrist.x - elbow.x) + (elbow.y - shoulder.y) * (wrist.y - elbow.y);
    if (aligned < Math.cos(Math.PI / 6) * upper * lower) return null;
    return { upper, lower };
  };
  const a = arm(p.leftShoulder, front.leftElbow, front.leftWrist, direction);
  const b = arm(p.rightShoulder, front.rightElbow, front.rightWrist, -direction);
  if (!a || !b || !similar(a.upper, b.upper, 0.2) || !similar(a.lower, b.lower, 0.2)) return refuse(view, 'misaligned');
  const wristSpan = distance(front.leftWrist, front.rightWrist);
  if (wristSpan > 1.4 * height) return refuse(view, 'misaligned');
  return { ...common, arms: { upper: (a.upper + b.upper) / 2, lower: (a.lower + b.lower) / 2, wristSpan } };
}

export function measurePhotoPair(value: unknown, consent: PhotoAnalysisConsent, synthetic: boolean): PhotoAnalysisResult | null {
  if (!record(value) || !exact(value, ['leaseId', 'operationId', 'front', 'side'])
    || value.leaseId !== consent.leaseId || value.operationId !== consent.operationId
    || consent.frontFrameId === consent.sideFrameId) return null;
  const front = project(value.front, 'front', consent.frontFrameId);
  const side = project(value.side, 'side', consent.sideFrameId);
  if (!front || !side) return null;
  if (front.status === 'unable_to_assess') return front;
  if (side.status === 'unable_to_assess') return side;
  if (!front.arms) return null;
  if (!similar(front.height, side.height, 0.1) || !similar(front.torsoToLeg, side.torsoToLeg, 0.15)
    || Math.abs(front.center - side.center) > 0.08 || Math.abs(front.floor - side.floor) > 0.08
    || side.shoulderWidth > front.shoulderWidth * 0.45 || side.hipWidth > front.hipWidth * 0.55) {
    return refuse('pair', 'inconsistent_pair');
  }
  const minimumConfidence = Math.min(front.confidence, side.confidence);
  return Object.freeze({
    status: 'estimated', source: synthetic ? 'synthetic' : 'vision', basis: 'projected_2d', qualified: false,
    minimumConfidence, confidence: minimumConfidence >= highScore ? 'high' : 'medium',
    ratios: Object.freeze({
      shoulderWidthToHipWidth: front.shoulderWidth / front.hipWidth,
      upperArmToForearm: front.arms.upper / front.arms.lower,
      wristSpanToNoseAnkle: front.arms.wristSpan / front.height,
      torsoToLeg: (front.torsoToLeg + side.torsoToLeg) / 2,
    }),
  } as const);
}
