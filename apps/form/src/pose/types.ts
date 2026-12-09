// Pose provider contract and result types. Pure: no React, native, storage or network imports.
// Photos, clips and landmarks never leave the device; nothing in src/pose performs I/O.

export type Joint =
  | 'nose' | 'neck'
  | 'leftShoulder' | 'rightShoulder' | 'leftElbow' | 'rightElbow' | 'leftWrist' | 'rightWrist'
  | 'leftHip' | 'rightHip' | 'root'
  | 'leftKnee' | 'rightKnee' | 'leftAnkle' | 'rightAnkle';

export const JOINTS: readonly Joint[] = Object.freeze([
  'nose', 'neck', 'leftShoulder', 'rightShoulder', 'leftElbow', 'rightElbow', 'leftWrist', 'rightWrist',
  'leftHip', 'rightHip', 'root', 'leftKnee', 'rightKnee', 'leftAnkle', 'rightAnkle',
]);

/** x and y are 0..1 of the image width and height, origin top left. confidence is 0..1. */
export type Landmark = { x: number; y: number; confidence: number };

/**
 * One analysed image or video frame. t is seconds from the clip start (0 for a still).
 * aspectRatio is image width / height. Normalised x and y are scaled differently, so every
 * length and angle needs it; providers must report it.
 */
export type PoseFrame = { t: number; aspectRatio: number; joints: Partial<Record<Joint, Landmark>> };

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

export type VideoPose = { frames: PoseFrame[]; durationS: number };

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

// Lift review ------------------------------------------------------------------------------------

export type ReviewLift = 'squat' | 'rdl' | 'deadlift';
export type CheckId = 'depth' | 'hipsFirst' | 'hingeKnees';
export type CheckStatus = 'ok' | 'try' | 'withheld';
export type WithheldReason = 'joints_not_seen' | 'no_reps' | 'setup';

export type Rep = { index: number; startT: number; bottomT: number; endT: number };

export type LiftCheck =
  | { id: CheckId; status: 'ok' | 'try'; confidence: 'high' | 'medium'; seen: string; cue: string | null;
      /** Zero-based reps where the thing was seen ('try') or all reps ('ok'). */
      reps: number[]; t: number; reason: null }
  | { id: CheckId; status: 'withheld'; confidence: 'low'; seen: string; cue: null; reps: number[]; t: null;
      reason: WithheldReason };

export type LiftReview = {
  lift: ReviewLift;
  /** null when the movement could not be followed; never a guess. */
  reps: Rep[] | null;
  setup: SetupIssue[];
  checks: LiftCheck[];
};
