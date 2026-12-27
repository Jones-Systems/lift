// Body Scan policy: what a front view says about proportions, or leg length alone if the arms are unreadable.
// Pure module. Inputs are already-validated native observations (see ../capture/analysis.ts).
// When neither result is possible, abstain with one actionable retake instruction.
//
// See design/body-scan-bench for the checks on drawn bodies and public recordings. Depth is simulated in both.
// None of these corrections has been checked on people using an iPhone at home.
import type { SavedLength, SavedLengths, ScanLengthId } from './proportions';

export type ScanView = 'front' | 'side';
export type ScanPoint = Readonly<{ x: number; y: number; confidence: number }>;

/** Pinhole intrinsics in pixels of the analyzed image, top-left origin. */
export type ScanIntrinsics = Readonly<{ fx: number; fy: number; cx: number; cy: number }>;

/** Device geometry and leveling provenance captured natively with each still. */
export type ScanCapture = Readonly<{
  widthPx: number;
  heightPx: number;
  zoomFactor: number;
  lensType: 'rear_wide' | 'other';
  motion: 'measured' | 'unavailable';
  pitchDeg: number | null;
  rollDeg: number | null;
  opticalCenter: Readonly<{ x: number; y: number }>;
  visionRevision: number;
  deviceModel: string;
  /** Without them, tilt and distance cannot be undone and no lengths are given. */
  intrinsics?: ScanIntrinsics;
}>;

export type ScanObservation = Readonly<{
  view: ScanView;
  personCount: number;
  poseCount: number;
  personAligned: boolean;
  aspectRatio: number;
  joints: Readonly<Partial<Record<ScanJoint, ScanPoint>>>;
  /** Optional LiDAR distances to the visible surface along the camera axis in metres. Never saved. */
  jointDepthM?: Readonly<Partial<Record<ScanJoint, number>>>;
  capture: ScanCapture;
  /** Which time the person took this position: 1, then 2 after stepping away and back. Frames without one are one stand. */
  stand?: number;
}>;

export const STANDING_JOINTS = ['nose', 'leftShoulder', 'rightShoulder', 'leftHip', 'rightHip',
  'leftKnee', 'rightKnee', 'leftAnkle', 'rightAnkle'] as const;
export const ARM_JOINTS = ['leftElbow', 'rightElbow', 'leftWrist', 'rightWrist'] as const;
export const FRONT_JOINTS = [...STANDING_JOINTS, ...ARM_JOINTS] as const;
export type ScanJoint = typeof FRONT_JOINTS[number];

export type ScanReason =
  | 'capture_geometry' | 'no_person' | 'multiple_people' | 'uncertain_person'
  | 'missing_landmarks' | 'low_confidence' | 'out_of_frame' | 'too_far' | 'too_close' | 'off_center'
  | 'not_level' | 'knees_bent' | 'leaning' | 'not_facing' | 'not_side_on' | 'arms_position' | 'views_disagree';

export type ScanAbstention = Readonly<{
  status: 'unable_to_assess';
  view: ScanView | 'pair';
  reason: ScanReason;
  guidance: string;
}>;

export type ProportionRange = Readonly<{
  value: number;
  low: number;
  high: number;
  /** Confidence-widened endpoints rounded outward to hundredths. */
  display: Readonly<{ low: number; high: number }>;
}>;

export type ScanRatioId = 'torsoToLeg' | 'shoulderToHip' | 'upperArmToForearm' | 'armSpanToHeight';
export type ScanCaptureSummary = Readonly<{
  motion: 'measured' | 'unavailable';
  maxTiltDeg: number | null;
  shortEdgePx: number;
  lensType: 'rear_wide';
  zoomFactor: 1;
  visionRevision: number;
}>;

export type ScanEstimate = Readonly<{
  status: 'estimated';
  source: 'vision' | 'synthetic';
  basis: 'projected_2d';
  /** Always medium: no accuracy has been shown on people using an iPhone, and landmark scores do not predict it. */
  confidence: 'medium' | 'high';
  /** The weakest landmark score in a typical photo. It is not a measure of accuracy. */
  minimumConfidence: number;
  /** How far the furthest stand's torso ÷ leg is from the mean of the stands. Zero with one stand. */
  disagreement: number;
  /** Ratios of the pose model's own points, which are not joint centres. The range holds 8 in 10 people. */
  ranges: Readonly<Record<ScanRatioId, ProportionRange>>;
  /** The average for everyone. A photo cannot tell people apart by it. */
  femurToTibiaRatio: number;
  /** Only with a typed height and with lens and level data from the phone. */
  lengths?: SavedLengths;
  capture: ScanCaptureSummary;
}>;

/** Without both arms there are no complete camera ratios. This result stays on the result screen. */
export type LegOnlyEstimate = Readonly<{
  status: 'leg_only';
  source: ScanEstimate['source'];
  lengths: SavedLengths & { readonly hipToAnkle: SavedLength; readonly armSpan?: never; readonly depth: 'none' };
}>;

export type ScanResult = ScanEstimate | LegOnlyEstimate | ScanAbstention;

/**
 * The one place that says how good a scan must be. Guided capture reads its limits from here.
 * Score, body size, edge and hip limits were loosened only as far as the bench found no extra error; see its RESULTS.md.
 */
export const SCAN_LIMITS = Object.freeze({
  minShortEdgePx: 720,
  maxZoomDeviation: 0.01,
  minScore: 0.40,
  minBodySpan: 0.40,
  maxBodySpan: 0.85,
  edgeMargin: 0.01,
  maxHipOffset: 0.20,
  maxCameraTiltDeg: 3,
  minKneeAngleDeg: 165,
  maxTorsoTiltDeg: 8,
  minFrontShoulderRatio: 0.50,
  maxSideShoulderRatio: 0.30,
  maxDisagreement: 0.030,
});

/** Typical (one standard deviation) error of each raw ratio, as a share of it. */
const RATIO_ERROR: Readonly<Record<ScanRatioId, number>> = Object.freeze({
  torsoToLeg: 0.055, shoulderToHip: 0.11, upperArmToForearm: 0.06, armSpanToHeight: 0.030,
});
/** Thigh ÷ shin of an average person. It matches the reference that form review uses without a scan. */
const AVERAGE_THIGH_TO_SHIN = 1.04;

/**
 * The pose model's points are not joint centres, so each length needs one constant: true length ÷ seen length.
 * Made-up bodies and recordings of real people gave the same leg constant to within 1%. The arm constant assumes arms held
 * out about as straight as people manage: perfectly straight arms would read about 3% long.
 */
const LENGTHS = Object.freeze({
  /**
   * Hip centre to knee centre to ankle centre. More rounds do not help: the pose model misplaces one person's hips the
   * same way each time, and toward the average build. `widen` allows for the second part, which `usedLength` cannot see.
   */
  hipToAnkle: { factor: 0.850, errorShare: [0.012, 0.012, 0.012], widen: 1.2 },
  /** Fingertip to fingertip, from both arms and the shoulders between them. */
  armSpan: { factor: 1.097, errorShare: [0.030, 0.026, 0.025], widen: 1 },
} as const satisfies Partial<Record<ScanLengthId, unknown>>);
type LengthId = keyof typeof LENGTHS;
const LENGTH_IDS = Object.keys(LENGTHS) as LengthId[];
const CORRECTION = Object.freeze({ version: 'bench-2026-12-25', testedOn: 'public_data' } as const);
const DEPTH_CORRECTION = Object.freeze({ version: 'bench-2026-12-25-depth1', testedOn: 'public_data' } as const);

/**
 * The average length at each height, men and women mixed equally, and how much people of one height differ (SD).
 * From 6,068 measured adults (ANSUR II). Heights outside `heightCm` have too few people behind them.
 */
export const LENGTH_AVERAGES = Object.freeze({
  heightCm: [135, 215],
  hipToAnkle: { perCm: 0.4705, plusCm: 1.13, spreadCm: 2.33 },
  armSpan: { perCm: 1.118, plusCm: -15.55, spreadCm: 4.83 },
} as const);

/** Nose to ankle as a share of height, and how far each point sits toward the phone from the hips, in the same share. */
const NOSE_TO_ANKLE = 0.87;
const TOWARD_PHONE: Readonly<Record<string, number>> = Object.freeze({
  nose: 0.095, Shoulder: 0, Elbow: -0.025, Wrist: 0, Hip: 0, Knee: -0.015, Ankle: -0.045,
});

export const RETAKE_GUIDANCE: Readonly<Record<ScanReason, string>> = Object.freeze({
  capture_geometry: 'Use the rear camera at 1× zoom in portrait, then retake the photos.',
  no_person: 'Stand in the middle of the frame so your whole body is visible.',
  multiple_people: 'Make sure only you are in the frame.',
  uncertain_person: 'Stand in the middle of the frame against a plain background.',
  missing_landmarks: 'Keep your head, hands and feet visible and uncovered.',
  low_confidence: 'Use brighter, even light and fitted clothing so your joints are clear.',
  out_of_frame: 'Step back so head and ankles are inside the frame.',
  too_far: 'Step closer so your body fills more of the frame.',
  too_close: 'Step back so head and ankles are inside the frame.',
  off_center: 'Hold the phone at hip height and center your body in the frame.',
  not_level: 'Level the phone vertically. Prop it upright or ask someone to hold it straight.',
  knees_bent: 'Stand tall with your knees straight.',
  leaning: 'Stand upright without leaning forward, back or to the side.',
  not_facing: 'Face the camera squarely with your shoulders square to the phone.',
  not_side_on: 'Turn 90° for a clean side profile.',
  arms_position: 'Raise both arms straight out to the sides at shoulder height.',
  views_disagree: 'Your rounds came out too different. Stand tall with your arms straight out and scan again.',
});

type Point = Readonly<{ x: number; y: number }>;
type At = (name: ScanJoint) => Point;
/** One usable photo. Only a front view measures; a side view only shows that the person stood properly. */
type Reading = Readonly<{
  weakest: number;
  capture: ScanCapture;
  ratios: Readonly<{ torsoToLeg: number } & Partial<Record<ScanRatioId, number>>> | null;
  /** Length seen ÷ nose-to-ankle seen, with tilt and distance undone. Null without lens and level data. */
  shares: Readonly<{ hipToAnkle: number; armSpan?: number; wristScale: number | null }> | null;
}>;

const radToDeg = 180 / Math.PI;
// Allow for floating-point arithmetic at inclusive geometric boundaries.
const slop = 8 * Number.EPSILON;
export const atMost = (value: number, limit: number): boolean => value <= limit + slop * Math.max(1, Math.abs(limit));
export const atLeast = (value: number, limit: number): boolean => atMost(-value, -limit);
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const midpoint = (a: Point, b: Point): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

export function abstain(view: ScanAbstention['view'], reason: ScanReason): ScanAbstention {
  return Object.freeze({ status: 'unable_to_assess', view, reason, guidance: RETAKE_GUIDANCE[reason] });
}

function jointAngle(a: Point, vertex: Point, b: Point): number {
  const length = distance(a, vertex) * distance(b, vertex);
  if (!(length > 0)) return NaN;
  const dot = (a.x - vertex.x) * (b.x - vertex.x) + (a.y - vertex.y) * (b.y - vertex.y);
  return Math.acos(Math.max(-1, Math.min(1, dot / length))) * radToDeg;
}

function captureIssue(capture: ScanCapture, aspectRatio: number): boolean {
  const { widthPx, heightPx } = capture;
  return !Number.isSafeInteger(widthPx) || !Number.isSafeInteger(heightPx)
    || Math.min(widthPx, heightPx) < SCAN_LIMITS.minShortEdgePx
    || Math.abs(aspectRatio - widthPx / heightPx) > 1e-3
    || capture.lensType !== 'rear_wide'
    || !(Math.abs(capture.zoomFactor - 1) <= SCAN_LIMITS.maxZoomDeviation)
    || !Number.isSafeInteger(capture.visionRevision) || capture.visionRevision < 1
    || capture.deviceModel.trim().length === 0;
}

function tilted(capture: ScanCapture): boolean {
  if (capture.motion === 'unavailable') return false;
  return typeof capture.pitchDeg !== 'number' || typeof capture.rollDeg !== 'number'
    || !atMost(Math.abs(capture.pitchDeg), SCAN_LIMITS.maxCameraTiltDeg)
    || !atMost(Math.abs(capture.rollDeg), SCAN_LIMITS.maxCameraTiltDeg);
}

// The side view uses whichever anatomical side faces the camera: the chain with the stronger weakest point.
function nearSide(joints: ScanObservation['joints']): 'left' | 'right' {
  const weakest = (side: 'left' | 'right') => Math.min(...(['Shoulder', 'Hip', 'Knee', 'Ankle'] as const)
    .map(part => joints[`${side}${part}`]?.confidence ?? 0));
  return weakest('left') > weakest('right') ? 'left' : 'right';
}

function readView(observation: ScanObservation, heightCm?: number, legsOnly = false): Reading | ScanAbstention {
  const { view, joints, aspectRatio, capture } = observation;
  if (captureIssue(capture, aspectRatio)) return abstain(view, 'capture_geometry');
  if (observation.personCount !== 1 || observation.poseCount !== 1) {
    if (observation.personCount > 1 || observation.poseCount > 1) return abstain(view, 'multiple_people');
    return abstain(view, observation.personCount === observation.poseCount ? 'no_person' : 'uncertain_person');
  }
  if (!observation.personAligned) return abstain(view, 'uncertain_person');

  const isFront = view === 'front';
  const side = nearSide(joints);
  const required: readonly ScanJoint[] = isFront ? (legsOnly ? STANDING_JOINTS : FRONT_JOINTS)
    : ['nose', `${side}Shoulder`, `${side}Hip`, `${side}Knee`, `${side}Ankle`];
  if (required.some(name => !joints[name])) return abstain(view, 'missing_landmarks');
  const points = required.map(name => joints[name]!);
  const weakest = Math.min(...points.map(point => point.confidence));
  if (!atLeast(weakest, SCAN_LIMITS.minScore)) return abstain(view, 'low_confidence');
  const edge = SCAN_LIMITS.edgeMargin;
  if (points.some(({ x, y }) => [x, y].some(v => !atLeast(v, edge) || !atMost(v, 1 - edge)))) {
    return abstain(view, 'out_of_frame');
  }

  // Both axes in image-height units so distances compare across orientation and crop.
  const at: At = name => ({ x: joints[name]!.x * aspectRatio, y: joints[name]!.y });
  const nose = at('nose');
  const shoulderL = isFront ? at('leftShoulder') : at(`${side}Shoulder`);
  const shoulderR = isFront ? at('rightShoulder') : shoulderL;
  const hipL = isFront ? at('leftHip') : at(`${side}Hip`);
  const hipR = isFront ? at('rightHip') : hipL;
  const kneeL = isFront ? at('leftKnee') : at(`${side}Knee`);
  const kneeR = isFront ? at('rightKnee') : kneeL;
  const ankleL = isFront ? at('leftAnkle') : at(`${side}Ankle`);
  const ankleR = isFront ? at('rightAnkle') : ankleL;
  const shoulder = midpoint(shoulderL, shoulderR), hip = midpoint(hipL, hipR), ankle = midpoint(ankleL, ankleR);

  const span = ankle.y - nose.y;
  if (!atLeast(span, SCAN_LIMITS.minBodySpan)) return abstain(view, 'too_far');
  if (!atMost(span, SCAN_LIMITS.maxBodySpan)) return abstain(view, 'too_close');
  const centerY = capture.opticalCenter.y;
  if (!atMost(Math.abs(hip.y - centerY), SCAN_LIMITS.maxHipOffset)) return abstain(view, 'off_center');
  if (tilted(capture)) return abstain(view, 'not_level');

  const thighL = distance(hipL, kneeL), shinL = distance(kneeL, ankleL);
  const thighR = distance(hipR, kneeR), shinR = distance(kneeR, ankleR);
  const torso = distance(shoulder, hip);
  const leg = (thighL + shinL + thighR + shinR) / 2;
  const kneeAngle = Math.min(jointAngle(hipL, kneeL, ankleL), jointAngle(hipR, kneeR, ankleR));
  if (!(torso > 0) || !(leg > 0) || !(thighL > 0) || !(thighR > 0) || !(shinL > 0) || !(shinR > 0)
    || !Number.isFinite(kneeAngle)) return abstain(view, 'missing_landmarks');
  if (!atLeast(kneeAngle, SCAN_LIMITS.minKneeAngleDeg)) return abstain(view, 'knees_bent');
  const torsoTilt = Math.atan2(Math.abs(hip.x - shoulder.x), hip.y - shoulder.y) * radToDeg;
  if (!(hip.y > shoulder.y) || !atMost(torsoTilt, SCAN_LIMITS.maxTorsoTiltDeg)) return abstain(view, 'leaning');

  if (!isFront) {
    // A visible far shoulder must sit close to the near one in a true profile.
    const other = side === 'left' ? 'rightShoulder' : 'leftShoulder';
    const far = joints[other];
    if (far && far.confidence >= 0.5) {
      const width = distance(shoulderL, { x: far.x * aspectRatio, y: far.y });
      if (!atMost(width / torso, SCAN_LIMITS.maxSideShoulderRatio)) return abstain(view, 'not_side_on');
    }
    return { weakest, capture, ratios: null, shares: null };
  }

  const shoulderWidth = distance(shoulderL, shoulderR), hipWidth = distance(hipL, hipR);
  if (!atLeast(shoulderWidth / torso, SCAN_LIMITS.minFrontShoulderRatio) || !(hipWidth > 0)) {
    return abstain(view, 'not_facing');
  }
  if (legsOnly) {
    const level = levelled(observation);
    if (!level) return abstain(view, 'capture_geometry');
    const seen = measureStanding(level), straight = measureStanding(atOneDistance(level));
    return { weakest, capture, ratios: { torsoToLeg: seen.torso / seen.leg },
      shares: { hipToAnkle: straight.leg / straight.noseToAnkle, wristScale: null } };
  }
  const height = span;
  const direction = Math.sign(shoulderL.x - shoulderR.x);
  const armOut = (s: Point, elbow: Point, wrist: Point, outward: number) =>
    outward * (elbow.x - s.x) >= 0.06 * height && outward * (wrist.x - elbow.x) >= 0.06 * height
    && Math.abs(s.y - elbow.y) <= 0.06 * height && Math.abs(s.y - wrist.y) <= 0.08 * height
    // A visibly bent elbow shortens the projected forearm; require a near-straight arm.
    && atLeast(jointAngle(s, elbow, wrist), 150);
  if (!direction || !armOut(shoulderL, at('leftElbow'), at('leftWrist'), direction)
    || !armOut(shoulderR, at('rightElbow'), at('rightWrist'), -direction)) return abstain(view, 'arms_position');

  const level = levelled(observation);
  const seen = measure(level ?? at);
  const straight = level && measure(atOneDistance(level));
  return {
    weakest, capture,
    ratios: { torsoToLeg: seen.torso / seen.leg, shoulderToHip: seen.shoulders / seen.hips,
      upperArmToForearm: seen.upperArm / seen.forearm, armSpanToHeight: seen.wrists / seen.noseToAnkle },
    shares: straight && { hipToAnkle: straight.leg / straight.noseToAnkle,
      armSpan: (straight.shoulders + 2 * (straight.upperArm + straight.forearm)) / straight.noseToAnkle,
      wristScale: wristScale(observation.jointDepthM, straight.noseToAnkle, heightCm) },
  };
}

/**
 * A wrist nearer the camera looks farther out to the side. Compare both wrists with the depth of the points
 * that set the image scale. For straight arms the wrist surface sits about 2% of height behind that midpoint
 * (nose forward, ankles back, wrists and ankles measured at skin). The sensor cannot see joint centres.
 */
function wristScale(depth: ScanObservation['jointDepthM'], noseToAnkle: number, heightCm?: number): number | null {
  if (!depth || !heightCm) return null;
  const { nose, leftWrist, rightWrist, leftAnkle, rightAnkle } = depth;
  if (!nose || !leftWrist || !rightWrist || !leftAnkle || !rightAnkle
    || ![nose, leftWrist, rightWrist, leftAnkle, rightAnkle].every(z => z > 0.1 && z <= 10)) return null;
  const wrists = (leftWrist + rightWrist) / 2, ankles = (leftAnkle + rightAnkle) / 2;
  const middle = (nose + ankles) / 2, height = middle * noseToAnkle / NOSE_TO_ANKLE;
  // Discard inconsistent depths (for example, a patch of wall beside a wrist) without losing the 2D reading.
  if (!(Math.abs(100 * height / heightCm - 1) < 0.20
    && Math.abs(leftWrist - rightWrist) < 0.25 * height && Math.abs(leftAnkle - rightAnkle) < 0.12 * height
    && Math.abs((ankles - nose) / height - 0.12) < 0.12 && Math.abs(wrists - middle) < 0.14 * height)) return null;
  // The partial correction held up better with noisy depth. Limit its effect to 2.8% of the arm reading.
  const offset = (wrists - middle - 0.02 * height) / middle;
  return 1 + 0.40 * Math.max(-0.07, Math.min(0.07, offset));
}

/** Lengths between the front view's points, left and right averaged, so swapped labels change nothing. */
function measureStanding(at: At) {
  const both = (from: 'Hip' | 'Knee', to: 'Knee' | 'Ankle') =>
    (distance(at(`left${from}`), at(`left${to}`)) + distance(at(`right${from}`), at(`right${to}`))) / 2;
  const middle = (part: 'Shoulder' | 'Hip' | 'Ankle') => midpoint(at(`left${part}`), at(`right${part}`));
  return { torso: distance(middle('Shoulder'), middle('Hip')), leg: both('Hip', 'Knee') + both('Knee', 'Ankle'),
    noseToAnkle: middle('Ankle').y - at('nose').y };
}

function measure(at: At) {
  const both = (from: 'Shoulder' | 'Elbow', to: 'Elbow' | 'Wrist') =>
    (distance(at(`left${from}`), at(`left${to}`)) + distance(at(`right${from}`), at(`right${to}`))) / 2;
  const across = (part: 'Shoulder' | 'Hip' | 'Wrist') => distance(at(`left${part}`), at(`right${part}`));
  return { ...measureStanding(at), shoulders: across('Shoulder'), hips: across('Hip'), wrists: across('Wrist'),
    upperArm: both('Shoulder', 'Elbow'), forearm: both('Elbow', 'Wrist') };
}

/**
 * Turns each point into its direction from a level phone: how far across and down it is per unit of distance.
 * Pitch and roll are the gravity angles from FormPhotoMotion.swift, whose axes are right, up and out of the screen.
 */
function levelled({ joints, capture }: ScanObservation): At | null {
  const { intrinsics, motion, pitchDeg, rollDeg, widthPx, heightPx } = capture;
  if (!intrinsics || motion !== 'measured' || pitchDeg === null || rollDeg === null) return null;
  const unit = (v: Vector): Vector => { const size = Math.hypot(...v); return [v[0] / size, v[1] / size, v[2] / size]; };
  const dot = (a: Vector, b: Vector) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const up = unit([-Math.tan(rollDeg / radToDeg), 1, -Math.tan(pitchDeg / radToDeg)]);
  const ahead = unit([up[2] * up[0], up[2] * up[1], up[2] * up[2] - 1]);
  const right: Vector = [ahead[1] * up[2] - ahead[2] * up[1], ahead[2] * up[0] - ahead[0] * up[2], ahead[0] * up[1] - ahead[1] * up[0]];
  return name => {
    const { x, y } = joints[name]!;
    const ray: Vector = [(x * widthPx - intrinsics.cx) / intrinsics.fx, (intrinsics.cy - y * heightPx) / intrinsics.fy, -1];
    const depth = dot(ray, ahead);
    return { x: dot(ray, right) / depth, y: -dot(ray, up) / depth };
  };
}
type Vector = readonly [number, number, number];

/** Nearer points look larger. Moves every point to the distance of the hips, using where each sits on a standing person. */
function atOneDistance(at: At): At {
  const seen = (at('leftAnkle').y + at('rightAnkle').y) / 2 - at('nose').y;
  return name => {
    const { x, y } = at(name), scale = 1 - TOWARD_PHONE[name.replace(/^(left|right)/, '')]! * seen / NOSE_TO_ANKLE;
    return { x: x * scale, y: y * scale };
  };
}

function outwardHundredth(value: number, round: (value: number) => number): number {
  const scaled = value * 100;
  const integer = Math.round(scaled);
  const atInteger = Math.abs(scaled - integer) <= slop * Math.max(1, Math.abs(scaled));
  return (atInteger ? integer : round(scaled)) / 100;
}

/** The range that holds 8 in 10 people, given the typical (one SD) error as a share of the value. */
export function proportionRange(value: number, errorShare: number): ProportionRange {
  const halfWidth = value * EIGHT_IN_TEN * errorShare;
  const low = value - halfWidth, high = value + halfWidth;
  return Object.freeze({ value, low, high,
    display: Object.freeze({ low: outwardHundredth(low, Math.floor), high: outwardHundredth(high, Math.ceil) }) });
}
const EIGHT_IN_TEN = 1.28;

export const formatRange = (range: Pick<ProportionRange, 'display'>): string =>
  `${range.display.low.toFixed(2)}–${range.display.high.toFixed(2)}`;

const mean = (values: readonly number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b), middle = sorted.length >> 1;
  return sorted.length % 2 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2;
}

/** The usable frames of one view, by stand. When no frame is usable, the most common reason. */
function readStands(frames: readonly ScanObservation[], view: ScanView, heightCm?: number, legsOnly = false): readonly (readonly Reading[])[] | ScanAbstention {
  const stands = new Map<number, Reading[]>();
  const refused = new Map<ScanReason, { count: number; abstention: ScanAbstention }>();
  for (const frame of frames) {
    const reading = readView(frame, heightCm, legsOnly);
    if ('status' in reading) {
      const entry = refused.get(reading.reason);
      if (entry) entry.count += 1; else refused.set(reading.reason, { count: 1, abstention: reading });
    } else {
      const stand = stands.get(frame.stand ?? 1);
      if (stand) stand.push(reading); else stands.set(frame.stand ?? 1, [reading]);
    }
  }
  if (stands.size) return [...stands.values()];
  const reasons = [...refused.values()];
  return reasons.length ? reasons.reduce((most, entry) => entry.count > most.count ? entry : most).abstention : abstain(view, 'no_person');
}

/** Frames of one stand share their errors, so they count once. Separate stands are averaged. */
const overStands = <T>(stands: readonly (readonly T[])[], pick: (reading: T) => number): number =>
  mean(stands.map(stand => median(stand.map(pick))));

function lengthsOf(stands: readonly (readonly Reading[])[], heightCm: number | undefined): SavedLengths | null {
  const [shortest, tallest] = LENGTH_AVERAGES.heightCm;
  if (heightCm === undefined || !(heightCm >= shortest && heightCm <= tallest)) return null;
  const measured = stands.map(stand => stand.flatMap(reading => reading.shares ?? [])).filter(stand => stand.length);
  if (!measured.length) return null;
  const rounds = Math.min(measured.length, 3);
  let depth: SavedLengths['depth'] = 'none';
  const found: [LengthId, SavedLength][] = [];
  for (const id of LENGTH_IDS) {
    if (id === 'armSpan' && measured.some(stand => stand.some(shares => shares.armSpan === undefined))) continue;
    const scale = heightCm * LENGTHS[id].factor;
    let cm = scale * overStands(measured, shares => shares[id]!);
    const errorCm = heightCm * LENGTHS[id].errorShare[rounds - 1]!;
    const { perCm, plusCm, spreadCm } = LENGTH_AVERAGES[id];
    // Nobody is built this far from the average, so the points must be wrong.
    const plausible = (value: number) => Math.abs(value - perCm * heightCm - plusCm) <= 4 * Math.hypot(spreadCm, errorCm);
    if (!plausible(cm)) continue;
    if (id === 'armSpan' && measured.some(stand => stand.some(shares => shares.wristScale !== null))) {
      const corrected = scale * overStands(measured, shares => shares.armSpan! * (shares.wristScale ?? 1));
      if (plausible(corrected)) {
        cm = corrected;
        depth = 'lidar';
      }
    }
    found.push([id, Object.freeze({ cm: Math.round(cm * 10) / 10, errorCm: Math.round(errorCm * 10) / 10 })]);
  }
  return found.length ? Object.freeze({
    method: 'height_scaled_pose_v1', heightCm, ...Object.fromEntries(found) as Partial<Record<LengthId, SavedLength>>, rounds,
    shotsPerView: Math.min(60, Math.max(...measured.map(stand => stand.length))), depth,
    correction: depth === 'lidar' ? DEPTH_CORRECTION : CORRECTION,
  }) : null;
}

/**
 * The length to use: the reading, pulled toward the average for that height as far as its own error says.
 * `low` to `high` holds the true length for about 8 in 10 people.
 */
export function usedLength(id: LengthId, { cm, errorCm }: SavedLength, heightCm: number): Readonly<{ cm: number; low: number; high: number }> {
  const { perCm, plusCm, spreadCm } = LENGTH_AVERAGES[id];
  const average = perCm * heightCm + plusCm, weight = spreadCm ** 2 / (spreadCm ** 2 + errorCm ** 2);
  const used = average + weight * (cm - average), halfWidth = EIGHT_IN_TEN * errorCm * Math.sqrt(weight) * LENGTHS[id].widen;
  return Object.freeze({ cm: used, low: used - halfWidth, high: used + halfWidth });
}

/**
 * Every frame of a scan, in any order. Each front frame is measured; the side view is optional and only checked, because
 * it says nothing about build that the front view does not. Frames from one stand share one error, so more of them
 * change little. Standing again helps more. Pass a frame's mirror image, read again, as one more frame of its stand.
 */
export function estimateBodyScanFromFrames(front: readonly ScanObservation[], side: readonly ScanObservation[],
  source: ScanEstimate['source'], options: Readonly<{ heightCm?: number }> = {}): ScanResult {
  // Retry the whole visit only when every front frame failed. Never mix partial frames into a good stand.
  const full = readStands(front, 'front', options.heightCm);
  const failure = 'status' in full ? full : null;
  if (failure && options.heightCm === undefined) return failure;
  const fronts = failure ? readStands(front, 'front', options.heightCm, true) : full;
  if ('status' in fronts) return failure ?? fronts;
  const sides = side.length ? readStands(side, 'side') : [];
  if ('status' in sides) return sides;
  // Only the photos that count. A refused one must not decide the tilt or size that is saved.
  const captures = [...fronts, ...sides].flat().map(reading => reading.capture), first = captures[0]!;
  if (captures.some(capture => capture.deviceModel !== first.deviceModel || capture.visionRevision !== first.visionRevision
    || capture.lensType !== first.lensType)) return abstain('pair', 'capture_geometry');

  const value = (id: ScanRatioId) => overStands(fronts, reading => reading.ratios![id]!);
  const torsoToLeg = value('torsoToLeg');
  const disagreement = Math.max(...fronts.map(stand => Math.abs(median(stand.map(reading => reading.ratios!.torsoToLeg)) - torsoToLeg)));
  if (!atMost(disagreement, SCAN_LIMITS.maxDisagreement)) return abstain('pair', 'views_disagree');

  const lengths = lengthsOf(fronts, options.heightCm);
  if (failure) {
    if (!lengths?.hipToAnkle) return failure;
    const { method, heightCm, hipToAnkle, rounds, shotsPerView, correction } = lengths;
    return Object.freeze({ status: 'leg_only', source,
      lengths: Object.freeze({ method, heightCm, hipToAnkle, rounds, shotsPerView, correction, depth: 'none' }) } as const);
  }
  const measured = captures.every(capture => capture.motion === 'measured');
  const range = (id: ScanRatioId) => proportionRange(value(id), RATIO_ERROR[id]);
  return Object.freeze({
    status: 'estimated', source, basis: 'projected_2d', confidence: 'medium',
    minimumConfidence: Math.min(...[...fronts, ...sides].map(stand => median(stand.map(reading => reading.weakest)))),
    disagreement,
    ranges: Object.freeze({ torsoToLeg: range('torsoToLeg'), shoulderToHip: range('shoulderToHip'),
      upperArmToForearm: range('upperArmToForearm'), armSpanToHeight: range('armSpanToHeight') }),
    femurToTibiaRatio: AVERAGE_THIGH_TO_SHIN,
    ...(lengths ? { lengths } : {}),
    capture: Object.freeze({
      motion: measured ? 'measured' : 'unavailable',
      maxTiltDeg: measured ? Math.max(...captures.flatMap(({ pitchDeg, rollDeg }) => [Math.abs(pitchDeg ?? 0), Math.abs(rollDeg ?? 0)])) : null,
      shortEdgePx: Math.min(...captures.flatMap(({ widthPx, heightPx }) => [widthPx, heightPx])),
      lensType: 'rear_wide', zoomFactor: 1, visionRevision: first.visionRevision,
    }),
  } as const);
}

export const estimateBodyScan = (front: ScanObservation, side: ScanObservation, source: ScanEstimate['source']): ScanResult =>
  estimateBodyScanFromFrames([front], [side], source);
