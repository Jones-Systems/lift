// Pose provider contract and result types. Pure: no React, native, storage or network imports.
// Photos, clips and landmarks never leave the device; nothing in src/pose performs I/O, and no result
// here comes from a language model: every number and sentence is computed from the landmarks by rules.

export type Joint =
  | 'nose' | 'neck'
  | 'leftShoulder' | 'rightShoulder' | 'leftElbow' | 'rightElbow' | 'leftWrist' | 'rightWrist'
  | 'leftHip' | 'rightHip' | 'root'
  | 'leftKnee' | 'rightKnee' | 'leftAnkle' | 'rightAnkle'
  | 'leftHeel' | 'rightHeel' | 'leftToe' | 'rightToe';

/** Joints every provider is expected to report. Heels and toes are optional extras some providers add. */
export const JOINTS: readonly Joint[] = Object.freeze([
  'nose', 'neck', 'leftShoulder', 'rightShoulder', 'leftElbow', 'rightElbow', 'leftWrist', 'rightWrist',
  'leftHip', 'rightHip', 'root', 'leftKnee', 'rightKnee', 'leftAnkle', 'rightAnkle',
]);
export const FOOT_JOINTS: readonly Joint[] = Object.freeze(['leftHeel', 'rightHeel', 'leftToe', 'rightToe']);

/** x and y are 0..1 of the image width and height, origin top left. confidence is 0..1. */
export type Landmark = {
  x: number; y: number; confidence: number;
  /** Omitted for raw detector output. Mark any point filled in by the caller. */
  source?: 'observed' | 'inferred' | 'interpolated';
};

/**
 * One analysed image or video frame. t is seconds from the clip start (0 for a still).
 * aspectRatio is image width / height. Normalised x and y are scaled differently, so every
 * length and angle needs it; providers must report it. The same shape serves post-clip analysis
 * (a whole array at once) and live camera frames (pushed one by one, in time order).
 */
export type PoseFrame = { t: number; aspectRatio: number; joints: Partial<Record<Joint, Landmark>> };

/**
 * One position of the bar (or the centre of the plate) from a bar tracker, in the same normalised
 * image coordinates as landmarks. confidence is the tracker's own 0..1 score; low points are gaps.
 */
export type BarTrackPoint = { t: number; x: number; y: number; confidence: number };

export type PoseProviderKind = 'vision' | 'fixture' | 'unavailable';

export type PoseUnavailableReason = 'simulator_no_camera' | 'permission_denied' | 'module_missing';

export type PoseCapability =
  | { available: true; reason: null }
  | { available: false; reason: PoseUnavailableReason };

export type PoseCapabilities = {
  camera: PoseCapability;
  videoImport: PoseCapability;
  stillPose: PoseCapability;
  videoPose: PoseCapability;
};

export type FixtureStillId = 'front' | 'side' | 'noisyFront' | 'noisySide';
export type FixtureClipId = 'squat' | 'hinge' | 'shallowSquat' | 'hipsFirstSquat' | 'noisySquat';

/** A still to analyse. Camera frames and picked images are opaque on-device handles, never uploaded. */
export type StillSource =
  | { kind: 'fixture'; id: FixtureStillId }
  | { kind: 'camera'; frameId: string }
  | { kind: 'image'; imageId: string };

export type ClipRef =
  | { kind: 'fixture'; id: FixtureClipId }
  | { kind: 'device'; clipId: string };

/** Landmarks for a clip, plus bar positions when the provider tracks the bar or plate. */
export type VideoPose = { frames: PoseFrame[]; durationS: number; bar?: BarTrackPoint[] };

export interface PoseProvider {
  readonly kind: PoseProviderKind;
  capabilities(): Promise<PoseCapabilities>;
  stillPose(source: StillSource): Promise<PoseFrame>;
  videoPose(clip: ClipRef, options: { fps: number }): Promise<VideoPose>;
  deleteClip(clip: ClipRef): Promise<void>;
}

export class PoseUnavailableError extends Error {
  readonly reason: PoseUnavailableReason;
  constructor(reason: PoseUnavailableReason) {
    super(`Pose analysis unavailable: ${reason}`);
    this.name = 'PoseUnavailableError';
    this.reason = reason;
  }
}

// Body scan ---------------------------------------------------------------------------------------

export type ScanView = 'front' | 'side';
export type RatioId = 'torsoToLeg' | 'armSpanToHeight' | 'upperArmToForearm' | 'shoulderToHip';
export const RATIO_IDS: readonly RatioId[] = Object.freeze(['torsoToLeg', 'armSpanToHeight', 'upperArmToForearm', 'shoulderToHip']);

export type ConfidenceLevel = 'high' | 'medium' | 'low';

/** Why a still or clip could not be used as recorded. */
export type SetupIssue =
  | 'body_cut_off'
  | 'too_far'
  | 'hard_to_see'
  | 'not_facing_camera'
  | 'not_side_on'
  | 'arms_not_out'
  | 'frame_shape_unknown'
  | 'too_short';

export type LowConfidenceReason = 'joints_not_seen' | 'setup' | 'height_out_of_range';

/** A shown estimate always carries a range; a low-confidence one carries no number at all. */
export type RatioEstimate =
  | { id: RatioId; confidence: 'high' | 'medium'; value: number; low: number; high: number; basis: string;
      views: ScanView[]; reason: null }
  | { id: RatioId; confidence: 'low'; value: null; low: null; high: null; basis: string;
      views: ScanView[]; reason: LowConfidenceReason };

export type CmRange = { value: number; low: number; high: number };

export type ProportionEstimates = {
  ratios: Record<RatioId, RatioEstimate>;
  /** Arm span in centimetres from the confirmed height; null whenever the ratio is low confidence. */
  armSpanCm: CmRange | null;
  setup: { front: SetupIssue[]; side: SetupIssue[] };
};

export type MovementPattern = 'squat' | 'hinge' | 'press' | 'row';

export type VariationSuggestion = {
  id: string;
  title: string;
  why: string;
  tryThis: string;
  appliesTo: MovementPattern[];
  basedOn: RatioId;
  confidence: 'high' | 'medium';
};

/**
 * Segment-length ratios saved from a Body Scan, used only to adapt what the lift review expects.
 * torsoToLeg: shoulder-to-hip over hip-to-ankle. femurToTibia: hip-to-knee over knee-to-ankle.
 * upperArmToForearm: shoulder-to-elbow over elbow-to-wrist. Low confidence is ignored.
 */
export type BodyProportionsInput = {
  torsoToLeg: number | null;
  femurToTibia: number | null;
  upperArmToForearm: number | null;
  confidence: ConfidenceLevel;
};

// Lift analysis ----------------------------------------------------------------------------------

/** Lifts the movement engine reviews. Squat covers barbell back and front squats. */
export type ExerciseKind = 'squat' | 'hack_squat' | 'rdl' | 'deadlift' | 'bench_press' | 'overhead_press';
export const EXERCISE_KINDS: readonly ExerciseKind[] = Object.freeze(
  ['squat', 'hack_squat', 'rdl', 'deadlift', 'bench_press', 'overhead_press'],
);

/** The lifts the earlier three-check review covered; kept as a subset for callers that only know these. */
export type ReviewLift = Extract<ExerciseKind, 'squat' | 'rdl' | 'deadlift'>;

export type CameraView = 'side' | 'front' | 'oblique';

/** Raw pose and plate observations from the same camera frame. */
export type PreSetFrame = {
  frame: PoseFrame;
  bar: BarSample | null;
  sequence?: number;
  sessionId?: string;
  view?: CameraView | 'unknown';
};

export type PreSetBodyPart = 'shoulder' | 'elbow' | 'wrist' | 'hip' | 'knee' | 'ankle' | 'foot';
export type PreSetIssue =
  | { code: 'joint_not_seen' | 'body_cut_off'; part: PreSetBodyPart; side: 'left' | 'right' }
  | { code: 'wrong_angle'; view: CameraView }
  | { code: 'too_close' | 'too_far' | 'bar_not_seen' | 'bar_cut_off' };

export type PreSetUncertainty =
  | { code: 'joint_uncertain'; part: PreSetBodyPart; side: 'left' | 'right' }
  | { code: 'angle_uncertain' | 'side_unresolved' | 'bar_unavailable' | 'bar_uncertain'
      | 'window_too_short' | 'frame_shape_unknown' | 'visibility_changes' };

export type PreSetDecision =
  | { status: 'ready'; reasons: readonly [] }
  | { status: 'not_ready'; reasons: readonly [PreSetIssue, ...PreSetIssue[]] }
  | { status: 'cant_tell'; reasons: readonly [PreSetUncertainty, ...PreSetUncertainty[]] };

export type PreSetMeasurement =
  | 'rep_count' | 'knee_angle' | 'hip_angle' | 'trunk_angle' | 'elbow_angle' | 'upper_arm_angle'
  | 'shin_angle' | 'thigh_angle' | 'hip_height'
  | 'bar_path' | 'heel_lift' | 'midfoot_alignment';

/** Overall readiness covers the core body view. A measurement's result covers its own inputs. */
export type PreSetSetup = PreSetDecision & {
  measurements: Readonly<Partial<Record<PreSetMeasurement, PreSetDecision>>>;
};

/** All currently reviewed lifts default to a side view. */
export type PreSetSetupOptions = { view?: CameraView; footPoints?: boolean };

/**
 * How the clip was captured. 'offline' is a finished clip analysed after the set; 'live' is camera
 * frames analysed as they arrive. Only side views are reviewed; other views are recorded so the result
 * says why it abstained. nominalFps is the capture rate the provider asked for.
 */
export type CaptureProtocol = { mode: 'offline' | 'live'; view: CameraView; nominalFps: number };

/**
 * Real-world scale from a plate whose diameter the person confirmed (for example a 450 mm bumper).
 * plateDiameterFrameHeight is that plate's diameter on screen as a share of the frame height.
 * Without a confirmed plate nothing is ever shown in metres, centimetres or metres per second.
 */
export type PlateCalibration =
  | { calibrated: true; plateDiameterMm: number; plateDiameterFrameHeight: number }
  | { calibrated: false };

// Movement assessment preview -------------------------------------------------------------------

export type Reason = WithheldReason | 'unknown_view' | 'ambiguous' | 'unsupported' | 'invalid_input' | 'identity_uncertain'
  | 'missing_reference' | 'uncertain_contact' | 'not_comparable' | 'insufficient_evidence' | 'disabled' | 'safety_hold';
export type Confidence = Exclude<ConfidenceLevel, 'low'>;
export type UnknownResult = { status: 'not_sure'; confidence: 'low'; reason: Reason };
export type BarSample = { source: 'tracked' | 'interpolated'; point: BarTrackPoint } | { source: 'occluded'; t: number };

/** Detector capabilities. A supported signal can still be absent in individual frames. */
export type PreviewSignals = { footPoints: boolean; supportPlane: boolean; plateTracker: boolean };
export type PreviewPoseEvent = PreSetFrame & {
  schema: 'movement.preview-pose/v1';
  signals: PreviewSignals;
  sessionId: string;
  sequence: number;
  /** An observation in one frame. Continuity across frames is part of Film instead. */
  singleSubject: boolean | null;
  actualFps: number;
  view: CameraView | 'unknown';
};
export type Film = {
  previewSignals?: PreviewSignals;
  frames: readonly PoseFrame[];
  bar: readonly BarSample[];
  protocol: Omit<CaptureProtocol, 'view'> & { view: CameraView | 'unknown' };
  calibration: PlateCalibration;
  /** Direct evidence about the starting surface, independent of the joint detector. */
  support: 'flat' | 'raised' | 'unknown';
  singleSubject: boolean | null;
};

export type Fix = {
  code: SetupIssue | 'joint_hidden' | 'foot_hidden' | 'plate_hidden' | 'unstable';
  side?: 'left' | 'right';
  joint?: Joint;
  message: string;
};

export type Metric = 'kneeInteriorDeg' | 'trunkThighBendDeg' | 'pelvisThighFlexionDeg' | 'trunkLeanDeg' | 'flatFootShinDeg'
  | 'armElevationDeg' | 'elbowInteriorDeg' | 'thighAboveLevelDeg' | 'hipDropCm' | 'kneeOffsetShins' | 'kneeDifferenceDeg'
  | 'eccentricS' | 'pauseS' | 'concentricS' | 'driftShare' | 'meanConcentricMps' | 'midfootTurnShareHeight' | 'midfootMaxShareHeight';
export type FramingTarget = Metric | 'reps' | 'ascent' | 'heel' | 'speed';
export type UnavailableFraming =
  | { target: FramingTarget; status: 'unavailable'; reason: Reason; fix?: Fix }
  | { target: FramingTarget; status: 'not_sure'; reason: Reason };
export type MeasurementFraming = UnavailableFraming | { target: FramingTarget; status: 'framed'; confidence: Confidence };
export type FilmingCheckResult =
  | (UnknownResult & { measurements: readonly UnavailableFraming[] })
  | { status: 'ready'; confidence: Confidence; measurements: readonly MeasurementFraming[] }
  | { status: 'not_ready'; fixes: readonly [Fix, ...Fix[]]; confidence: Confidence; measurements: readonly UnavailableFraming[] };

/** Eccentric (lowering) duration the review compares against, in seconds; null means no target. */
export type TempoTarget = { eccentricMinS: number; eccentricMaxS: number } | null;

/** Where a lift starts: at the top (squat, RDL, bench) or the bottom (deadlift from the floor, overhead press). */
export type RepStart = 'top' | 'bottom';

export type Rep = {
  index: number;
  /** When the load leaves its resting position, and when it is back there. */
  startT: number;
  endT: number;
  /**
   * The turnaround: the deepest point of a lift that starts at the top, the lockout of a lift that
   * starts at the bottom.
   */
  turnT: number;
  start: RepStart;
  /** Lowering, held-at-turnaround and lifting durations, in seconds. */
  eccentricS: number;
  pauseS: number;
  concentricS: number;
  phases: { eccentric: TimeSpan; pause: TimeSpan; concentric: TimeSpan };
};
export type TimeSpan = { startT: number; endT: number };

/** Every check the engine can run. */
export type CheckId =
  | 'depth' | 'eccentricTempo' | 'torsoLean' | 'hipsFirst' | 'heelLift' | 'lockout' | 'barOverMidfoot'
  | 'hingeKnees' | 'pressDepth' | 'barPath' | 'tempoConsistency' | 'velocityLoss';
export type CheckStatus = 'pass' | 'warn' | 'issue' | 'withheld';
export type WithheldReason =
  | 'joints_not_seen' | 'no_reps' | 'setup' | 'camera_angle' | 'bar_not_seen' | 'not_calibrated' | 'too_few_reps';

/** Measurements for one rep. A null means it could not be measured, never a guess. */
export type RepMeasures = {
  /** Smallest interior knee angle (180 is straight). */
  minKneeAngleDeg: number | null;
  /** Thigh angle at the bottom against level: positive above, negative below parallel. */
  bottomThighAngleDeg: number | null;
  /** Torso line (hip to shoulder) away from vertical at the bottom. */
  bottomTorsoLeanDeg: number | null;
  /** How much further the torso tipped forward early in the lift up (hips rising first). */
  hipsRiseFirstDeg: number | null;
  /** Heel (or ankle) rise during the rep as a share of shin length. */
  heelRiseShareOfShin: number | null;
  /** Largest knee and hip bend at the deepest hinge, and knee bend over hip bend. */
  hingeKneeBendDeg: number | null;
  hingeHipBendDeg: number | null;
  hingeKneeToHipRatio: number | null;
  /** Smallest interior elbow angle (presses). */
  minElbowAngleDeg: number | null;
  /** Hands above the shoulder at the bottom of a press, as a share of arm length (0 level, 1 lockout). */
  pressBottomShareOfArm: number | null;
  /** Largest knee, hip and elbow angles at the top of the rep (straightness at lockout). */
  lockoutKneeAngleDeg: number | null;
  lockoutHipAngleDeg: number | null;
  lockoutElbowAngleDeg: number | null;
};

export type BarSource = 'tracker' | 'pose_proxy';

/** Bar path for one rep. Lengths are frame heights; shares are unitless; cm only with a confirmed plate. */
export type RepBarMetrics = {
  source: BarSource;
  verticalTravel: number;
  /** Largest sideways distance from a plumb line through the starting position. */
  plumbDriftShareOfTravel: number;
  plumbDriftShareOfHeight: number | null;
  plumbDriftCm: number | null;
  /** Bar ahead (+) or behind (−) mid-foot, where the feet are seen: at the turnaround and the largest. */
  midfootOffsetTurnShareOfHeight: number | null;
  midfootOffsetMaxShareOfHeight: number | null;
  midfootOffsetMaxCm: number | null;
  /** Average sideways gap between the lowering and lifting paths at the same heights. */
  loopWidthShareOfTravel: number | null;
  /** Sideways shift on the way up, positive towards the head (presses) or the facing direction. */
  concentricShiftShareOfTravel: number;
};

export type RepVelocity =
  | { status: 'measured'; meanConcentricMps: number; peakConcentricMps: number; stickingSlowdown: number;
      lossVsBestPct: number; reason: null }
  | { status: 'withheld'; meanConcentricMps: null; peakConcentricMps: null; stickingSlowdown: null;
      lossVsBestPct: null; reason: WithheldReason };

export type RepCheck = { id: CheckId; status: CheckStatus; value: number | null; reason: WithheldReason | null };

export type RepAnalysis = Rep & {
  /** Share of this rep's frames in which the joints the lift needs are seen. */
  coverage: number;
  measures: RepMeasures;
  bar: RepBarMetrics | null;
  velocity: RepVelocity;
  checks: RepCheck[];
};

/** Set-level result of one check across reps. Values are in the check's own unit. */
export type SetCheck =
  | { id: CheckId; status: 'pass' | 'warn' | 'issue'; confidence: 'high' | 'medium';
      /** Zero-based reps that were flagged (warn or issue), or every measured rep when it passed. */
      reps: number[]; min: number | null; max: number | null; reason: null;
      /** Set when the expectation was adapted from saved body proportions. */
      adaptedByProportions: boolean }
  | { id: CheckId; status: 'withheld'; confidence: 'low'; reps: number[]; min: null; max: null;
      reason: WithheldReason; adaptedByProportions: false };

export type ProportionSource = 'body_scan' | 'reference';

export type LiftSetAnalysis = {
  schema: 'lift.pose-analysis/v2';
  exercise: ExerciseKind;
  protocol: CaptureProtocol;
  /** Body side nearest the camera, and the image direction (+1 right, −1 left) the lifter faces. */
  side: 'left' | 'right';
  facing: 1 | -1;
  setup: SetupIssue[];
  /** Set when the whole set could not be reviewed honestly. */
  abstained: WithheldReason | null;
  coverage: number;
  reps: RepAnalysis[];
  checks: SetCheck[];
  bar: {
    source: BarSource | null;
    coverage: number;
    track: SmoothedBarPoint[];
    segments: BarPathSegment[];
  };
  calibration: { calibrated: boolean; metresPerFrameHeight: number | null };
  proportions: { source: ProportionSource; torsoToLeg: number; femurToTibia: number };
  /** Eccentric target the tempo check used (null: no target for this lift or turned off). */
  tempoTarget: TempoTarget;
  velocity:
    | { status: 'measured'; bestMeanMps: number; lastMeanMps: number; lossPct: number; reason: null }
    | { status: 'withheld'; bestMeanMps: null; lastMeanMps: null; lossPct: null; reason: WithheldReason };
  /** Lean the engine expected at the bottom for these proportions, and the most it accepts (squat only). */
  leanEnvelope: { expectedDeg: number; maxDeg: number; referenceMaxDeg: number } | null;
};

// Bar path -------------------------------------------------------------------------------------

export type SmoothedBarStatus = 'measured' | 'predicted' | 'rejected' | 'gap';

/**
 * A filtered bar position. x and y are normalised image coordinates (drawable over the clip); vx and
 * vy are frame heights per second (vy positive is downward on screen).
 */
export type SmoothedBarPoint = { t: number; x: number; y: number; vx: number; vy: number; status: SmoothedBarStatus };

export type ReplayPhase = 'eccentric' | 'bottom' | 'concentric' | 'lockout';

/** A piece of the bar path for one rep and phase, for colour-coded ribbons over a replay or live view. */
export type BarPathSegment = { rep: number; phase: ReplayPhase; points: { t: number; x: number; y: number }[] };

// Critique and capability ---------------------------------------------------------------------

export type CritiqueSeverity = 'issue' | 'warn';

export type CritiqueBadge = { id: CheckId; status: CheckStatus; label: string };

export type CritiqueRepRow = {
  /** One-based rep number, as shown. */
  rep: number;
  status: 'pass' | 'warn' | 'issue' | 'withheld';
  depth: string | null;
  kneeAngle: string | null;
  torsoLean: string | null;
  elbowAngle: string | null;
  eccentric: string;
  pause: string;
  concentric: string;
  barDrift: string | null;
  velocity: string | null;
  badges: CritiqueBadge[];
};

export type CritiqueIssue = {
  id: CheckId;
  severity: CritiqueSeverity;
  confidence: 'high' | 'medium';
  /** One-based reps, as shown. */
  reps: number[];
  seen: string;
  cue: string;
  note: string | null;
};

export type LiftCritique = {
  exercise: ExerciseKind;
  title: string;
  status: 'reviewed' | 'abstained';
  abstainReason: WithheldReason | null;
  summary: string;
  scope: string;
  rows: CritiqueRepRow[];
  wentWell: string[];
  issues: CritiqueIssue[];
  withheld: { id: CheckId; text: string }[];
  notes: string[];
};

export type CapabilityComponent = 'depthConsistency' | 'tempoControl' | 'barPathEfficiency' | 'romScore';

/** Comparable per-set scores (0–100) for longitudinal trends. Only compare snapshots with equal fingerprints. */
export type MovementCapability = {
  schema: 'lift.movement-capability/v1';
  exercise: ExerciseKind;
  protocolFingerprint: string;
  repCount: number;
  scores: Record<CapabilityComponent, number | null>;
  overallScore: number | null;
  faultCounts: Partial<Record<CheckId, number>>;
  withheld: Partial<Record<CapabilityComponent, WithheldReason>>;
};
