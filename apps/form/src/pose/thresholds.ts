// Every number the pose analysis uses to decide, in one file. Changing a value here is a product
// decision: tests in tests/renderer/pose/thresholds.test.tsx pin the gates.
import type { ExerciseKind, TempoTarget } from './types';

/** A joint counts as seen at this confidence or more. */
export const JOINT_CONFIDENCE_GATE = 0.5;
/**
 * A joint is used in a recorded review at this confidence or more. On side views of real lifters the near hip
 * often scores 0.3 to 0.5 while staying within 1 to 2 percent of body length across repeat readings, so the
 * stricter gate above refused usable films. steady.ts removes the jumps that weaker points bring.
 */
export const LIFT_JOINT_GATE = 0.3;
/** With the two sides' scores at least this close, the way the lifter faces picks the near side. */
export const NEAR_SIDE_CLEAR_SHARE = 0.85;
/** Seconds either side of a frame whose sightings are combined into one point. */
export const STEADY_WINDOW_S = 0.12;
/** A sighting further than this share of body length from the middle of its neighbours is a jump. */
export const STEADY_JUMP_WINDOW_S = 0.3;
export const STEADY_JUMP_SHARE_OF_BODY = 0.1;
/** Limb length on screen against its usual length in the clip; outside this one of the two joints is wrong. */
export const STEADY_LIMB_RANGE: readonly [number, number] = Object.freeze([0.6, 1.35] as const);
/** Gaps up to this long are bridged. */
export const STEADY_MAX_BRIDGE_S = 0.3;
/** A still estimate is high confidence when every joint it uses is at this level or more. */
export const HIGH_CONFIDENCE_JOINT = 0.8;
/**
 * Longest time between real sightings around a rep's deepest point. Hiding the legs for this long on real films moved
 * the depth by more than its own margin in about 1 rep in 12, and for one frame longer in 1 rep in 5.
 */
export const EXTREME_MAX_GAP_S = 0.14;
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

/** Provisional pre-set gates pending filming evidence and specification review. */
export const PRE_SET = Object.freeze({
  windowS: 1,
  minSpanS: 0.6,
  maxGapS: 0.5, // Restart after the preview's freshness limit.
  maxSampleSpanS: 0.25, // Bound how much time each observation can represent near 5 Hz.
  issueTimeShare: 0.65,
  nearShoulderConfidenceGap: 0.08,
  // Horizontal separation in torso lengths. These are conservative profile cues, not yaw estimates.
  maxSideShoulderOffset: 0.08,
  maxSideHipOffset: 0.055,
  minObservedJoints: 3,
  maxFrameSpan: 0.88,
  minChainFrameHeight: Object.freeze({ squat: 0.3, hinge: 0.3, press: 0.12 }),
});

/** A single opening sample window for the deadlift tracking diagnostic. */
export const DEADLIFT_SIGNAL_WINDOW_S = 2;

/** Rep finding on the smoothed signal, as shares of its full travel. */
export const REP_SMOOTHING_FRAMES = 3;
export const REP_MIN_TRAVEL_SHARE_OF_TORSO = 0.25;
export const REP_DOWN_SHARE = 0.6;
export const REP_UP_SHARE = 0.3;
/** The first stretch of the clip used to tell whether the lift starts at the top or the bottom. */
export const REP_START_WINDOW_S = 0.5;
/** A start level within this share of the travel from one end decides the starting position. */
export const REP_START_END_SHARE = 0.35;
/**
 * Phase boundaries: the load is moving while its speed is above this share of the phase's peak speed.
 * Movement starts and stops where the speed crosses it, so a slow start is still counted as lowering.
 */
export const PHASE_MOTION_SPEED_SHARE = 0.1;

/**
 * How far a value must be past a line before the review says which side it is on. Anything nearer is "too close
 * to call". These cover how far the same lift moved between shifted, tilted, cropped and dimmed readings, plus
 * the camera's own position for angles against level. They say nothing about what good form is.
 */
export const CLOSE_CALL = Object.freeze({
  depthDeg: 5, torsoLeanDeg: 5, hipsFirstDeg: 4, lockoutDeg: 5, hingeRatio: 0.1, eccentricS: 0.2,
});
/** Added to the two angles measured against level when the phone didn't measure its own roll. */
export const CLOSE_CALL_UNKNOWN_ROLL_DEG = 2;

/** Squat depth, from the thigh angle against level at the bottom: at or below parallel passes. */
export const DEPTH_PASS_MAX_THIGH_ABOVE_LEVEL_DEG = 0;
/** Up to this many degrees above parallel is "just above"; more is short of depth. */
export const DEPTH_WARN_MAX_THIGH_ABOVE_LEVEL_DEG = 10;
/** Hips first: the torso leans further forward by more than this early in the way up. */
export const HIPS_FIRST_LEAN_INCREASE_DEG = 8;
/** Beyond this lean increase hips first is a clear issue rather than a note. */
export const HIPS_FIRST_ISSUE_DEG = 16;
/** Seconds before the lift up starts that set the reference lean (hips can rise before the bar moves). */
export const HIPS_FIRST_LOOKBACK_S = 0.3;
/** Share of each rep's way up, from the bottom, looked at for hips first. */
export const HIPS_FIRST_ASCENT_WINDOW = 0.5;
/** Hinges: knee bend / hip bend at the bottom above this suggests sending the hips back more. */
export const HINGE_KNEE_TO_HIP_MAX: Readonly<Record<'rdl' | 'deadlift', number>> = Object.freeze({ rdl: 0.45, deadlift: 0.9 });
/** A ratio beyond the maximum times this factor is a clear issue. */
export const HINGE_ISSUE_FACTOR = 1.5;

/**
 * Squat torso lean envelope. The expected lean keeps the shoulders (and the bar on them) over mid-foot
 * for the thigh and shin angles measured at the bottom, using the saved segment ratios (or the
 * reference ones). Mid-foot sits ahead of the ankle by a share of leg length.
 */
export const REFERENCE_TORSO_TO_LEG = 0.56;
export const REFERENCE_FEMUR_TO_TIBIA = 1.04;
export const MIDFOOT_AHEAD_OF_ANKLE_SHARE_OF_LEG = 0.08;
/** Lean accepted above the expected lean, and the extra beyond which it is a clear issue. */
export const TORSO_LEAN_TOLERANCE_DEG = 10;
export const TORSO_LEAN_ISSUE_EXTRA_DEG = 10;
/** Plausible saved ratios; anything outside is ignored as a bad input. */
export const PROPORTION_TORSO_TO_LEG_RANGE: readonly [number, number] = Object.freeze([0.35, 0.9] as const);
export const PROPORTION_FEMUR_TO_TIBIA_RANGE: readonly [number, number] = Object.freeze([0.7, 1.5] as const);

/** Heel lift: the heel (or ankle) rising more than this share of shin length during a rep. */
export const HEEL_RISE_WARN_SHARE_OF_SHIN = 0.06;
export const HEEL_RISE_ISSUE_SHARE_OF_SHIN = 0.12;

/** Lockout: the largest angle near the top of the rep must reach these (180 is straight). */
export const LOCKOUT_KNEE_MIN_DEG = 165;
export const LOCKOUT_HIP_MIN_DEG = 165;
export const LOCKOUT_ELBOW_MIN_DEG = 160;
/** Falling short of a lockout minimum by more than this is a clear issue. */
export const LOCKOUT_ISSUE_SHORTFALL_DEG = 15;
/** Seconds either side of the top of a rep searched for lockout. */
export const LOCKOUT_WINDOW_S = 0.3;

/**
 * Press depth: how far above the shoulder the hands still are at the bottom, as a share of arm length
 * (1 is straight-arm lockout). At or under pass passes; up to warn is a little short. Elbow angles are
 * reported too, but a side view foreshortens flared elbows, so they do not decide.
 */
export const PRESS_DEPTH_MAX_SHARE_OF_ARM: Readonly<Record<'bench_press' | 'overhead_press', { pass: number; warn: number }>> = Object.freeze({
  bench_press: { pass: 0.35, warn: 0.5 },
  overhead_press: { pass: 0.3, warn: 0.45 },
});

/** Eccentric tempo targets per lift. Faster than min warns; faster than min × the issue share is an issue. */
export const TEMPO_TARGETS: Readonly<Record<ExerciseKind, TempoTarget>> = Object.freeze({
  squat: { eccentricMinS: 2, eccentricMaxS: 3 },
  hack_squat: { eccentricMinS: 2, eccentricMaxS: 3 },
  rdl: { eccentricMinS: 2, eccentricMaxS: 3 },
  deadlift: null,
  bench_press: { eccentricMinS: 1.5, eccentricMaxS: 3 },
  overhead_press: { eccentricMinS: 1.5, eccentricMaxS: 3 },
});
export const TEMPO_ISSUE_SHARE_OF_MIN = 0.5;
/** Lowering times across a set vary too much above this coefficient of variation (needs 3 reps). */
export const TEMPO_CONSISTENCY_MAX_CV = 0.25;
export const TEMPO_CONSISTENCY_MIN_REPS = 3;

// Bar path ------------------------------------------------------------------------------------

/** Bar tracker points below this confidence are gaps. */
export const BAR_CONFIDENCE_GATE = 0.3;
/** Bar metrics need the bar measured in at least this share of frames. */
export const BAR_COVERAGE_GATE = 0.7;
/**
 * Constant-velocity Kalman filter, in frame heights: process noise is white acceleration with this
 * standard deviation (per s²); measurement noise is this standard deviation divided by confidence.
 */
export const BAR_PROCESS_ACCEL_SD = 6;
export const BAR_MEASUREMENT_SD = 0.004;
export const BAR_MEASUREMENT_CONFIDENCE_FLOOR = 0.3;
export const BAR_INITIAL_SPEED_SD = 1;
/** Innovation gate (squared Mahalanobis distance, two axes; about 99.9 percent). */
export const BAR_OUTLIER_GATE = 13.8;
/** After this many rejected points in a row the filter restarts at the new position. */
export const BAR_REACQUIRE_AFTER = 3;
/** A gap longer than this many seconds breaks the track; positions inside it are interpolated. */
export const BAR_MAX_GAP_S = 0.4;

/** Bar over mid-foot, as a share of standing height: beyond warn is noted, beyond issue is clear. */
export const BAR_MIDFOOT_WARN_SHARE_OF_HEIGHT = 0.03;
export const BAR_MIDFOOT_ISSUE_SHARE_OF_HEIGHT = 0.05;
/** Mid-foot ahead of the ankle, as a share of standing height, when heel and toe are not seen. */
export const MIDFOOT_AHEAD_OF_ANKLE_SHARE_OF_HEIGHT = 0.04;
/** Heights (shares of travel) at which lowering and lifting paths are compared for loop width. */
export const LOOP_SAMPLE_SHARES: readonly number[] = Object.freeze([0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9]);
/** Bench: a lift-up path drifting towards the feet by more than this share of travel is noted. */
export const BENCH_TOWARD_FEET_MAX_SHARE_OF_TRAVEL = 0.1;
/** Bench: a lift-up shift towards the head within this share counts as the usual J-curve. */
export const BENCH_J_CURVE_MIN_SHARE_OF_TRAVEL = 0.05;
/** Squat and presses: plumb-line drift above this share of travel is noted. */
export const PLUMB_DRIFT_WARN_SHARE_OF_TRAVEL = 0.15;
/** Sticking point: a slowdown below this share of the earlier peak speed is reported. */
export const STICKING_REPORT_MIN_SLOWDOWN = 0.15;
/** Velocity loss across the set above this percentage is noted (only with a confirmed plate). */
export const VELOCITY_LOSS_WARN_PCT = 20;
export const VELOCITY_LOSS_ISSUE_PCT = 40;
/** Plausible confirmed plate sizes in millimetres. */
export const PLATE_DIAMETER_MM_RANGE: readonly [number, number] = Object.freeze([150, 500] as const);

// Capability scores ---------------------------------------------------------------------------

/** Score loss per unit: depth spread (degrees), tempo spread (coefficient), drift and loop (share of travel). */
export const SCORE_DEPTH_SPREAD_PER_DEG = 3;
export const SCORE_TEMPO_CV_PENALTY = 150;
export const SCORE_DRIFT_PENALTY = 200;
export const SCORE_LOOP_PENALTY = 100;
/** Points per rep status. Too close to call sits between the two it could be. */
export const SCORE_STATUS_POINTS: Readonly<Record<'pass' | 'close' | 'warn' | 'issue', number>> = Object.freeze({ pass: 100, close: 80, warn: 60, issue: 20 });
/** Weights of the components in the overall score. */
export const SCORE_WEIGHTS = Object.freeze({ depthConsistency: 1, tempoControl: 1, barPathEfficiency: 1, romScore: 1 });
/** Bump when anything that changes scores changes, so old and new snapshots never compare. */
export const ENGINE_VERSION = 4;

/** Suggestion rule cut-offs on the ratio value; only medium or high estimates are used. */
export const RULES = Object.freeze({
  longLegsTorsoToLegBelow: 0.58,
  longTorsoTorsoToLegAbove: 0.68,
  longArmsSpanAbove: 1.04,
  shortArmsSpanBelow: 0.98,
  longUpperArmAbove: 1.25,
  broadShouldersAbove: 1.5,
});
