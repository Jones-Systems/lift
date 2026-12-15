// Body Scan policy: projected 2D proportion ranges from one matched front + side still pair.
// Pure module. Inputs are already-validated native observations (see ../capture/analysis.ts).
// Every check that cannot be met abstains with one actionable retake instruction; nothing is guessed.

export type ScanView = 'front' | 'side';
export type ScanPoint = Readonly<{ x: number; y: number; confidence: number }>;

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
}>;

export type ScanObservation = Readonly<{
  view: ScanView;
  personCount: number;
  poseCount: number;
  personAligned: boolean;
  aspectRatio: number;
  joints: Readonly<Partial<Record<ScanJoint, ScanPoint>>>;
  capture: ScanCapture;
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
  confidence: 'medium' | 'high';
  minimumConfidence: number;
  disagreement: number;
  ranges: Readonly<Record<ScanRatioId, ProportionRange>>;
  femurToTibiaRatio: number;
  capture: ScanCaptureSummary;
}>;

export type ScanResult = ScanEstimate | ScanAbstention;

/** Provisional still-capture tolerances, shared with Form's strict Body Scan contract. */
export const SCAN_LIMITS = Object.freeze({
  minShortEdgePx: 720,
  maxZoomDeviation: 0.01,
  minScore: 0.80,
  highScore: 0.90,
  minBodySpan: 0.55,
  maxBodySpan: 0.85,
  edgeMargin: 0.04,
  maxHipOffset: 0.10,
  maxCameraTiltDeg: 3,
  minKneeAngleDeg: 165,
  maxTorsoTiltDeg: 8,
  minFrontShoulderRatio: 0.50,
  maxSideShoulderRatio: 0.30,
  maxDisagreement: 0.030,
  highQualityDisagreement: 0.015,
  baseHalfWidth: 0.04,
  confidenceSlope: 0.20,
});

export const RETAKE_GUIDANCE: Readonly<Record<ScanReason, string>> = Object.freeze({
  capture_geometry: 'Use the rear camera at 1× zoom in portrait, then retake both photos.',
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
  views_disagree: 'Keep the phone in the same place and turn exactly 90° for the side photo.',
});

type Point = Readonly<{ x: number; y: number }>;
type Measured = Readonly<{
  torsoToLeg: number; femurToTibia: number; weakest: number;
  front: Readonly<{ shoulderToHip: number; upperArmToForearm: number; armSpanToHeight: number }> | null;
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

function measureView(observation: ScanObservation): Measured | ScanAbstention {
  const { view, joints, aspectRatio, capture } = observation;
  if (captureIssue(capture, aspectRatio)) return abstain(view, 'capture_geometry');
  if (observation.personCount !== 1 || observation.poseCount !== 1) {
    if (observation.personCount > 1 || observation.poseCount > 1) return abstain(view, 'multiple_people');
    return abstain(view, observation.personCount === observation.poseCount ? 'no_person' : 'uncertain_person');
  }
  if (!observation.personAligned) return abstain(view, 'uncertain_person');

  const isFront = view === 'front';
  const side = nearSide(joints);
  const required: readonly ScanJoint[] = isFront ? FRONT_JOINTS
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
  const at = (name: ScanJoint): Point => ({ x: joints[name]!.x * aspectRatio, y: joints[name]!.y });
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

  const femurToTibia = (thighL + thighR) / (shinL + shinR);
  if (!isFront) {
    // A visible far shoulder must sit close to the near one in a true profile.
    const other = side === 'left' ? 'rightShoulder' : 'leftShoulder';
    const far = joints[other];
    if (far && far.confidence >= 0.5) {
      const width = distance(shoulderL, { x: far.x * aspectRatio, y: far.y });
      if (!atMost(width / torso, SCAN_LIMITS.maxSideShoulderRatio)) return abstain(view, 'not_side_on');
    }
    return { torsoToLeg: torso / leg, femurToTibia, weakest, front: null };
  }

  const shoulderWidth = distance(shoulderL, shoulderR), hipWidth = distance(hipL, hipR);
  if (!atLeast(shoulderWidth / torso, SCAN_LIMITS.minFrontShoulderRatio) || !(hipWidth > 0)) {
    return abstain(view, 'not_facing');
  }
  const height = span;
  const direction = Math.sign(shoulderL.x - shoulderR.x);
  const arm = (s: Point, elbow: Point, wrist: Point, outward: number) => {
    if (outward * (elbow.x - s.x) < 0.06 * height || outward * (wrist.x - elbow.x) < 0.06 * height
      || Math.abs(s.y - elbow.y) > 0.06 * height || Math.abs(s.y - wrist.y) > 0.08 * height) return null;
    const upper = distance(s, elbow), lower = distance(elbow, wrist);
    // A visibly bent elbow shortens the projected forearm; require a near-straight arm.
    if (!atLeast(jointAngle(s, elbow, wrist), 150)) return null;
    return { upper, lower };
  };
  const left = arm(shoulderL, at('leftElbow'), at('leftWrist'), direction);
  const right = arm(shoulderR, at('rightElbow'), at('rightWrist'), -direction);
  if (!direction || !left || !right) return abstain(view, 'arms_position');
  const wristSpan = distance(at('leftWrist'), at('rightWrist'));
  return {
    torsoToLeg: torso / leg, femurToTibia, weakest,
    front: {
      shoulderToHip: shoulderWidth / hipWidth,
      upperArmToForearm: (left.upper + right.upper) / (left.lower + right.lower),
      armSpanToHeight: wristSpan / height,
    },
  };
}

function outwardHundredth(value: number, round: (value: number) => number): number {
  const scaled = value * 100;
  const integer = Math.round(scaled);
  const atInteger = Math.abs(scaled - integer) <= slop * Math.max(1, Math.abs(scaled));
  return (atInteger ? integer : round(scaled)) / 100;
}

/** Confidence-widened range. `extra` adds view disagreement to the half width. */
export function proportionRange(value: number, weakest: number, extra = 0): ProportionRange {
  const halfWidth = value * (SCAN_LIMITS.baseHalfWidth + SCAN_LIMITS.confidenceSlope * (1 - weakest)) + extra;
  const low = value - halfWidth, high = value + halfWidth;
  return Object.freeze({ value, low, high,
    display: Object.freeze({ low: outwardHundredth(low, Math.floor), high: outwardHundredth(high, Math.ceil) }) });
}

export const formatRange = (range: Pick<ProportionRange, 'display'>): string =>
  `${range.display.low.toFixed(2)}–${range.display.high.toFixed(2)}`;

export function estimateBodyScan(front: ScanObservation, side: ScanObservation, source: ScanEstimate['source']): ScanResult {
  const frontMeasured = measureView(front);
  if ('status' in frontMeasured) return frontMeasured;
  const sideMeasured = measureView(side);
  if ('status' in sideMeasured) return sideMeasured;
  if (!frontMeasured.front) return abstain('front', 'not_facing');
  const a = front.capture, b = side.capture;
  if (a.deviceModel !== b.deviceModel || a.visionRevision !== b.visionRevision || a.lensType !== b.lensType) {
    return abstain('pair', 'capture_geometry');
  }
  const disagreement = Math.abs(frontMeasured.torsoToLeg - sideMeasured.torsoToLeg);
  if (!atMost(disagreement, SCAN_LIMITS.maxDisagreement)) return abstain('pair', 'views_disagree');

  const weakest = Math.min(frontMeasured.weakest, sideMeasured.weakest);
  const measured = a.motion === 'measured' && b.motion === 'measured';
  const tilts = measured ? [a.pitchDeg, a.rollDeg, b.pitchDeg, b.rollDeg].map(v => Math.abs(v ?? 0)) : [];
  const torsoToLeg = (frontMeasured.torsoToLeg + sideMeasured.torsoToLeg) / 2;
  const { shoulderToHip, upperArmToForearm, armSpanToHeight } = frontMeasured.front;
  return Object.freeze({
    status: 'estimated', source, basis: 'projected_2d',
    // Without motion telemetry the leveling check could not run, so High is withheld.
    confidence: measured && atLeast(weakest, SCAN_LIMITS.highScore)
      && atMost(disagreement, SCAN_LIMITS.highQualityDisagreement) ? 'high' : 'medium',
    minimumConfidence: weakest,
    disagreement,
    ranges: Object.freeze({
      torsoToLeg: proportionRange(torsoToLeg, weakest, disagreement / 2),
      shoulderToHip: proportionRange(shoulderToHip, frontMeasured.weakest),
      upperArmToForearm: proportionRange(upperArmToForearm, frontMeasured.weakest),
      armSpanToHeight: proportionRange(armSpanToHeight, frontMeasured.weakest),
    }),
    femurToTibiaRatio: (frontMeasured.femurToTibia + sideMeasured.femurToTibia) / 2,
    capture: Object.freeze({
      motion: measured ? 'measured' : 'unavailable',
      maxTiltDeg: measured ? Math.max(...tilts) : null,
      shortEdgePx: Math.min(a.widthPx, a.heightPx, b.widthPx, b.heightPx),
      lensType: 'rear_wide', zoomFactor: 1, visionRevision: a.visionRevision,
    }),
  } as const);
}
