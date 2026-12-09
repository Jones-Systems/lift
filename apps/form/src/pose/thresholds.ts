// Every number the pose analysis uses to decide, in one file. Changing a value here is a product
// decision: tests in tests/renderer/pose/thresholds.test.tsx pin the gate.

/** A joint counts as seen at this confidence or more. */
export const JOINT_CONFIDENCE_GATE = 0.5;
/** A still estimate is high confidence when every joint it uses is at this level or more. */
export const HIGH_CONFIDENCE_JOINT = 0.8;
/** A clip check needs its joints seen in at least this share of the frames of every rep. */
export const REP_FRAME_COVERAGE_GATE = 0.7;
/** A clip check is high confidence when coverage of every rep is at least this share. */
export const HIGH_CONFIDENCE_COVERAGE = 0.9;

/** Range half-width as a share of the value: a floor, plus a slope as the weakest joint drops from 1. */
export const RANGE_BASE_HALF_WIDTH = 0.04;
export const RANGE_CONFIDENCE_SLOPE = 0.2;
/** Extra half-width when two views disagree, as a share of their difference. */
export const RANGE_VIEW_DISAGREEMENT = 0.5;

/** Stick-figure model used to turn joint points into a height and an arm span (shares of standing height). */
export const NOSE_TO_ANKLE_SHARE_OF_HEIGHT = 0.9;
export const HAND_SHARE_OF_HEIGHT = 0.08;
/** Extra half-width on arm span for the model above, as a share of the value. */
export const ARM_SPAN_MODEL_HALF_WIDTH = 0.03;
export const HEIGHT_CM_MIN = 100;
export const HEIGHT_CM_MAX = 250;

/** Setup checks. Lengths are shares of the frame height. */
export const FRAME_EDGE_MARGIN = 0.01;
export const MIN_BODY_SHARE_OF_FRAME = 0.4;
/** Shoulder width / torso length: at least this from the front, at most this from the side. */
export const FRONT_MIN_SHOULDER_TO_TORSO = 0.5;
export const SIDE_MAX_SHOULDER_TO_TORSO = 0.3;
/** T shape: wrist height within this share of torso length of shoulder height. */
export const ARMS_OUT_MAX_DROP_TO_TORSO = 0.35;
/** A clip with fewer usable frames than this share is treated as hard to see. */
export const MIN_TRACKED_FRAME_SHARE = 0.7;
export const MIN_CLIP_SECONDS = 1;
/** A clip is cut off when joints touch the frame edge in more than this share of frames. */
export const MAX_EDGE_FRAME_SHARE = 0.1;

/** Rep finding on the smoothed signal, as shares of its full travel. */
export const REP_SMOOTHING_FRAMES = 3;
export const REP_MIN_TRAVEL_SHARE_OF_TORSO = 0.25;
export const REP_DOWN_SHARE = 0.6;
export const REP_UP_SHARE = 0.3;

/** Squat depth: hips are at knee height when the thigh is within this many degrees above level. */
export const DEPTH_MAX_THIGH_ABOVE_LEVEL_DEG = 10;
/** Hips first: the torso leans further forward by more than this early in the way up. */
export const HIPS_FIRST_LEAN_INCREASE_DEG = 8;
/** Share of each rep's way up, from the bottom, looked at for hips first. */
export const HIPS_FIRST_ASCENT_WINDOW = 0.5;
/** Hinges: knee bend / hip bend at the bottom above this suggests sending the hips back more. */
export const HINGE_KNEE_TO_HIP_MAX: Readonly<Record<'rdl' | 'deadlift', number>> = Object.freeze({ rdl: 0.45, deadlift: 0.9 });

/** Suggestion rule cut-offs on the ratio value; only medium or high estimates are used. */
export const RULES = Object.freeze({
  longLegsTorsoToLegBelow: 0.58,
  longTorsoTorsoToLegAbove: 0.68,
  longArmsSpanAbove: 1.04,
  shortArmsSpanBelow: 0.98,
  longUpperArmAbove: 1.25,
  broadShouldersAbove: 1.5,
});
