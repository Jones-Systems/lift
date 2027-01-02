// Deterministic lift analysis from a side-view landmark series (and bar positions when tracked):
// camera-setup checks, rep segmentation with phase timing, per-rep joint angles and bar metrics, and
// pass / too close to call / warn / issue checks. Every result is computed by the rules below; nothing is generated or
// inferred by a model. Anything that cannot be measured honestly is withheld with its reason.
// Side view only: back rounding, knees from the front and left–right differences are not assessed.
import {
  barCoverage, measureRepBar, measureRepVelocity, metresPerFrameHeight, smoothBarTrack, splitBarPath, type RepBarContext,
} from './barPath';
import {
  allSeen, angleAboveLevel, angleAt, angleFromVertical, coefficientOfVariation, distance, fillGaps, median,
  midpoint, point, seen, smooth, weakest, type Point,
} from './geometry';
import { levelled, steadyFrames } from './steady';
import {
  BAR_CONFIDENCE_GATE, CLOSE_CALL, CLOSE_CALL_UNKNOWN_ROLL_DEG, FRONT_MIN_SHOULDER_TO_TORSO, PRE_SET,
  BAR_COVERAGE_GATE, BAR_MIDFOOT_ISSUE_SHARE_OF_HEIGHT, BAR_MIDFOOT_WARN_SHARE_OF_HEIGHT, BENCH_TOWARD_FEET_MAX_SHARE_OF_TRAVEL,
  DEPTH_PASS_MAX_THIGH_ABOVE_LEVEL_DEG, DEPTH_WARN_MAX_THIGH_ABOVE_LEVEL_DEG, EXTREME_MAX_GAP_S, FRAME_EDGE_MARGIN, HEEL_RISE_ISSUE_SHARE_OF_SHIN,
  HEEL_RISE_WARN_SHARE_OF_SHIN, HIGH_CONFIDENCE_COVERAGE, HIGH_CONFIDENCE_JOINT, HINGE_ISSUE_FACTOR, HINGE_KNEE_TO_HIP_MAX,
  HIPS_FIRST_ASCENT_WINDOW, HIPS_FIRST_ISSUE_DEG, HIPS_FIRST_LOOKBACK_S, HIPS_FIRST_LEAN_INCREASE_DEG, LIFT_JOINT_GATE, LOCKOUT_ELBOW_MIN_DEG,
  LOCKOUT_HIP_MIN_DEG, LOCKOUT_ISSUE_SHORTFALL_DEG, LOCKOUT_KNEE_MIN_DEG, LOCKOUT_WINDOW_S, MAX_EDGE_FRAME_SHARE,
  MIDFOOT_AHEAD_OF_ANKLE_SHARE_OF_HEIGHT, MIDFOOT_AHEAD_OF_ANKLE_SHARE_OF_LEG, MIN_BODY_SHARE_OF_FRAME, MIN_CLIP_SECONDS,
  MIN_TRACKED_FRAME_SHARE, NEAR_SIDE_CLEAR_SHARE, NOSE_TO_ANKLE_SHARE_OF_HEIGHT, PHASE_MOTION_SPEED_SHARE, PRESS_DEPTH_MAX_SHARE_OF_ARM,
  PROPORTION_FEMUR_TO_TIBIA_RANGE, PROPORTION_TORSO_TO_LEG_RANGE, REFERENCE_FEMUR_TO_TIBIA, REFERENCE_TORSO_TO_LEG,
  REP_DOWN_SHARE, REP_FRAME_COVERAGE_GATE, REP_MIN_TRAVEL_SHARE_OF_TORSO, REP_SMOOTHING_FRAMES, REP_START_END_SHARE,
  REP_START_WINDOW_S, REP_UP_SHARE, SIDE_MAX_SHOULDER_TO_TORSO, TEMPO_CONSISTENCY_MAX_CV, TEMPO_CONSISTENCY_MIN_REPS,
  TEMPO_ISSUE_SHARE_OF_MIN, TEMPO_TARGETS, TORSO_LEAN_ISSUE_EXTRA_DEG, TORSO_LEAN_TOLERANCE_DEG, VELOCITY_LOSS_ISSUE_PCT,
  VELOCITY_LOSS_WARN_PCT,
} from './thresholds';
import type {
  BarSource, BarTrackPoint, BodyProportionsInput, CameraView, CaptureProtocol, CheckId, CheckStatus, ExerciseKind, Joint, Landmark,
  LiftSetAnalysis, PlateCalibration, PoseFrame, PreSetBodyPart, PreSetDecision, PreSetEvidence, PreSetFrame, PreSetIssue, PreSetMeasurement,
  PreSetSetup, PreSetSetupOptions, PreSetUncertainty,
  ProportionSource, Rep, RepAnalysis, RepCheck, RepMeasures, RepStart,
  SetCheck, SetupIssue, SmoothedBarPoint, TempoTarget, WithheldReason,
} from './types';

type Side = 'left' | 'right';
type Chain = { shoulder: Joint; elbow: Joint; wrist: Joint; hip: Joint; knee: Joint; ankle: Joint; heel: Joint; toe: Joint };
const chainOf = (side: Side): Chain => ({
  shoulder: `${side}Shoulder` as Joint, elbow: `${side}Elbow` as Joint, wrist: `${side}Wrist` as Joint,
  hip: `${side}Hip` as Joint, knee: `${side}Knee` as Joint, ankle: `${side}Ankle` as Joint,
  heel: `${side}Heel` as Joint, toe: `${side}Toe` as Joint,
});

type Family = 'squat' | 'hinge' | 'press';
type ExerciseSpec = {
  family: Family;
  start: RepStart;
  /** Landmark followed for reps when no bar tracker is present. */
  signal: 'hip' | 'shoulder' | 'wrist';
  /** Landmark that stands in for the bar when no tracker is present; null when there is no bar. */
  barProxy: 'shoulder' | 'wrist' | null;
  /** Per-rep checks, in display order. */
  checks: readonly CheckId[];
};

const SPECS: Readonly<Record<ExerciseKind, ExerciseSpec>> = Object.freeze({
  squat: { family: 'squat', start: 'top', signal: 'hip', barProxy: 'shoulder',
    checks: ['depth', 'eccentricTempo', 'torsoLean', 'hipsFirst', 'heelLift', 'barOverMidfoot', 'lockout'] },
  hack_squat: { family: 'squat', start: 'top', signal: 'hip', barProxy: null,
    checks: ['depth', 'eccentricTempo', 'heelLift', 'lockout'] },
  rdl: { family: 'hinge', start: 'top', signal: 'shoulder', barProxy: 'wrist',
    checks: ['hingeKnees', 'eccentricTempo', 'barOverMidfoot', 'lockout'] },
  deadlift: { family: 'hinge', start: 'bottom', signal: 'shoulder', barProxy: 'wrist',
    checks: ['hingeKnees', 'hipsFirst', 'barOverMidfoot', 'lockout'] },
  bench_press: { family: 'press', start: 'top', signal: 'wrist', barProxy: 'wrist',
    checks: ['pressDepth', 'eccentricTempo', 'barPath', 'lockout'] },
  overhead_press: { family: 'press', start: 'bottom', signal: 'wrist', barProxy: 'wrist',
    checks: ['pressDepth', 'eccentricTempo', 'barPath', 'lockout'] },
});

const SET_CHECKS: readonly CheckId[] = Object.freeze(['tempoConsistency', 'velocityLoss']);

/** Checks reported for each lift: per-rep checks in display order, then the set-level ones. */
const listChecks = (exercise: ExerciseKind): readonly CheckId[] => Object.freeze([...SPECS[exercise].checks, ...SET_CHECKS]);
export const LIFT_CHECKS: Readonly<Record<ExerciseKind, readonly CheckId[]>> = Object.freeze({
  squat: listChecks('squat'), hack_squat: listChecks('hack_squat'), rdl: listChecks('rdl'), deadlift: listChecks('deadlift'),
  bench_press: listChecks('bench_press'), overhead_press: listChecks('overhead_press'),
});

export function exerciseStart(exercise: ExerciseKind): RepStart {
  return SPECS[exercise].start;
}

/** Joint tests at the recorded review's gate. The pre-set check keeps the stricter one. */
const sighted = (frame: PoseFrame, joint: Joint) => seen(frame, joint, LIFT_JOINT_GATE);
const allSighted = (frame: PoseFrame, joints: readonly Joint[]) => allSeen(frame, joints, LIFT_JOINT_GATE);
/** Share of frames where the camera really saw every joint. A bridged gap can carry a line across, never count as seen. */
const sightedShare = (frames: readonly PoseFrame[], joints: readonly Joint[]) => (frames.length
  ? frames.filter(f => allSighted(f, joints) && joints.every(j => f.joints[j]!.source !== 'interpolated')).length / frames.length : 0);

const LEG_CHAIN = ['shoulder', 'hip', 'knee', 'ankle'] as const;
const ARM_CHAIN = ['shoulder', 'elbow', 'wrist'] as const;
const legJoints = (c: Chain): Joint[] => LEG_CHAIN.map(name => c[name]);
const armJoints = (c: Chain): Joint[] => ARM_CHAIN.map(name => c[name]);
const chainParts = (exercise: ExerciseKind) => SPECS[exercise].family === 'press' ? ARM_CHAIN : LEG_CHAIN;
const sideJoints = (exercise: ExerciseKind, c: Chain): Joint[] => chainParts(exercise).map(name => c[name]);

/** Joints a check needs seen in a frame. Bar-only and timing checks need none. */
function checkJoints(id: CheckId, exercise: ExerciseKind, c: Chain): Joint[] {
  switch (id) {
    case 'depth': return [c.hip, c.knee, c.ankle];
    case 'torsoLean': case 'hingeKnees': return legJoints(c);
    case 'hipsFirst': return [c.shoulder, c.hip];
    case 'heelLift': return [c.knee, c.ankle];
    case 'lockout': return SPECS[exercise].family === 'press' ? armJoints(c) : SPECS[exercise].family === 'hinge' ? legJoints(c) : [c.hip, c.knee, c.ankle];
    case 'pressDepth': return armJoints(c);
    default: return [];
  }
}

/**
 * The side whose chain for this lift is seen best across the clip. When both are seen about equally well, a
 * small change in the picture could pick either, so the way the lifter faces decides: in a side view a person
 * facing right shows the camera their right side.
 */
export function nearSideOfClip(frames: readonly PoseFrame[], exercise: ExerciseKind = 'squat'): Side {
  const score = (side: Side) => frames.reduce((sum, frame) => sum + weakest(frame, sideJoints(exercise, chainOf(side))), 0);
  const left = score('left'); const right = score('right');
  if (SPECS[exercise].family !== 'press' && Math.min(left, right) >= NEAR_SIDE_CLEAR_SHARE * Math.max(left, right)) {
    const ahead = median(frames.map(frame => {
      const nose = sighted(frame, 'nose'); const a = sighted(frame, 'leftShoulder'); const b = sighted(frame, 'rightShoulder');
      return nose && a && b ? Math.sign(nose.x - (a.x + b.x) / 2) : Number.NaN;
    }));
    if (ahead) return ahead > 0 ? 'right' : 'left'; // NaN (no face seen) and 0 fall through
  }
  return left >= right ? 'left' : 'right';
}

const atFrameEdge = ({ x, y }: Point) =>
  x < FRAME_EDGE_MARGIN || x > 1 - FRAME_EDGE_MARGIN || y < FRAME_EDGE_MARGIN || y > 1 - FRAME_EDGE_MARGIN;

const hasFrameShape = (frame: PoseFrame) => Number.isFinite(frame.aspectRatio) && frame.aspectRatio > 0;

function widthToTorso(joint: (name: Joint) => Point | null, chain: Chain, across: readonly [Joint, Joint]): number {
  const left = joint(across[0]); const right = joint(across[1]);
  const shoulder = joint(chain.shoulder); const hip = joint(chain.hip);
  return left && right && shoulder && hip ? distance(left, right) / distance(shoulder, hip) : Number.NaN;
}

const SHOULDERS = ['leftShoulder', 'rightShoulder'] as const;
const HIPS = ['leftHip', 'rightHip'] as const;

/** With two arguments, check a recorded clip. An empty list means it can be reviewed. */
export function checkClipSetup(frames: readonly PoseFrame[], exercise?: ExerciseKind): SetupIssue[];
/** With pre-set options, judge the latest raw live observations, supplied oldest first. */
export function checkClipSetup(frames: readonly PreSetFrame[], exercise: ExerciseKind, preSet: PreSetSetupOptions): PreSetSetup;
export function checkClipSetup(frames: readonly PoseFrame[] | readonly PreSetFrame[], exercise: ExerciseKind = 'squat', preSet?: PreSetSetupOptions): SetupIssue[] | PreSetSetup {
  return preSet ? checkPreSet(frames as readonly PreSetFrame[], exercise, preSet) : checkRecordedSetup(frames as readonly PoseFrame[], exercise);
}

function checkRecordedSetup(frames: readonly PoseFrame[], exercise: ExerciseKind): SetupIssue[] {
  if (frames.length < 2 || frames[frames.length - 1]!.t - frames[0]!.t < MIN_CLIP_SECONDS) return ['too_short'];
  if (frames.some(frame => !hasFrameShape(frame))) return ['frame_shape_unknown'];
  const issues: SetupIssue[] = [];
  const chain = chainOf(nearSideOfClip(frames, exercise));
  const joints = sideJoints(exercise, chain);
  if (sightedShare(frames, joints) < MIN_TRACKED_FRAME_SHARE) issues.push('hard_to_see');
  const edge = frames.filter(frame => [...joints, 'nose' as Joint].some(joint => {
    const l = frame.joints[joint];
    return l && l.confidence >= LIFT_JOINT_GATE && atFrameEdge(l);
  })).length;
  if (edge > frames.length * MAX_EDGE_FRAME_SHARE) issues.push('body_cut_off');
  const widths = frames.map(frame => widthToTorso(joint => sighted(frame, joint), chain, SHOULDERS));
  if (median(widths) > SIDE_MAX_SHOULDER_TO_TORSO) issues.push('not_side_on');
  const extents = frames.map(frame => {
    const nose = sighted(frame, 'nose'); const ankle = sighted(frame, chain.ankle);
    return nose && ankle ? distance(nose, ankle) / NOSE_TO_ANKLE_SHARE_OF_HEIGHT : Number.NaN;
  }).filter(Number.isFinite);
  if (extents.length && Math.max(...extents) < MIN_BODY_SHARE_OF_FRAME) issues.push('too_far');
  return issues;
}

type Visibility = 'seen' | 'cut_off' | 'unseen' | 'unknown';
type SetupNeeds = { parts: readonly PreSetBodyPart[]; bar?: true };
const SIDES = ['left', 'right'] as const;
const TORSO = ['shoulder', 'hip'] as const;

function setupPartJoints(side: Side, part: PreSetBodyPart): Joint[] {
  const chain = chainOf(side);
  return part === 'foot' ? [chain.heel, chain.toe] : [chain[part]];
}

function measuredInSetup(exercise: ExerciseKind): Partial<Record<PreSetMeasurement, SetupNeeds>> {
  const { family, signal, checks } = SPECS[exercise];
  const measures: Partial<Record<PreSetMeasurement, SetupNeeds>> = {
    rep_count: { parts: [signal] }, trunk_angle: { parts: TORSO },
  };
  if (family === 'press') {
    measures.elbow_angle = { parts: ARM_CHAIN };
    measures.upper_arm_angle = { parts: [...TORSO, 'elbow'] };
  } else {
    measures.hip_angle = { parts: [...TORSO, 'knee'] };
    measures.knee_angle = { parts: ['hip', 'knee', 'ankle'] };
    measures.shin_angle = { parts: ['knee', 'ankle', 'foot'] };
    measures.heel_lift = { parts: ['ankle', 'foot'] };
    if (family === 'squat') {
      measures.thigh_angle = { parts: ['hip', 'knee'] };
      measures.hip_height = { parts: ['hip'] };
    }
  }
  if (checks.includes('barOverMidfoot') || checks.includes('barPath')) measures.bar_path = { parts: [], bar: true };
  if (checks.includes('barOverMidfoot') || exercise === 'overhead_press') {
    measures.midfoot_alignment = { parts: ['foot'], bar: true };
  }
  return measures;
}

const rawLandmark = (value: Landmark | undefined): value is Landmark =>
  value !== undefined && (value.source === undefined || value.source === 'observed');

/** Weak detector readings leave the location unknown. A substituted landmark supplies no sighting. */
export function preSetJoint(frame: PoseFrame, joint: Joint): Visibility {
  const value = frame.joints[joint];
  if (!rawLandmark(value)) return 'unseen';
  if (!seen(frame, joint) || !Number.isFinite(value.confidence)) return 'unknown';
  return atFrameEdge(value) ? 'cut_off' : 'seen';
}

function preSetBar({ frame, bar }: PreSetFrame): Visibility {
  if (!bar || frame.t !== (bar.source === 'occluded' ? bar.t : bar.point.t)) return 'unknown';
  if (bar.source === 'occluded' || bar.source === 'interpolated') return 'unseen';
  const { point } = bar;
  if (![point.x, point.y, point.confidence].every(Number.isFinite) || point.confidence < BAR_CONFIDENCE_GATE) return 'unknown';
  return atFrameEdge(point) ? 'cut_off' : 'seen';
}

function partVisibility(frame: PoseFrame, part: PreSetBodyPart, joints: readonly Joint[], footPoints: boolean): Visibility {
  // Some providers emit an ankle and have no heel or toe detector. An omitted foot point is inconclusive.
  const votes = joints.map(joint => part === 'foot' && !footPoints && !frame.joints[joint] ? 'unknown' : preSetJoint(frame, joint));
  if (votes.includes('cut_off')) return 'cut_off';
  if (votes.includes('unknown')) return 'unknown';
  return votes.includes('unseen') ? 'unseen' : 'seen';
}

function observedPoint(frame: PoseFrame, joint: Joint): Point | null {
  return preSetJoint(frame, joint) === 'seen' ? point(frame, frame.joints[joint]!) : null;
}

/** Use the shoulders for the side vote so a missing hip, knee or foot can't switch the chain. */
export function sideVote(frame: PoseFrame): Side | null {
  const left = frame.joints.leftShoulder; const right = frame.joints.rightShoulder;
  if (!rawLandmark(left) || !rawLandmark(right)) return null;
  if (![left.x, left.y, right.x, right.y, left.confidence, right.confidence].every(Number.isFinite)) return null;
  const gap = left.confidence - right.confidence;
  const side = gap >= 0 ? 'left' : 'right';
  // A weak far shoulder can contribute to the relative score. Only a seen near shoulder can lead it.
  return Math.abs(gap) >= PRE_SET.nearShoulderConfidenceGap && observedPoint(frame, chainOf(side).shoulder) ? side : null;
}

function viewEvidence(frame: PoseFrame, needed: CameraView, family: Family): 'aligned' | 'wrong' | 'unknown' {
  const joint = (name: Joint) => observedPoint(frame, name);
  if (needed === 'side') {
    const scale = median(SIDES.map(side => {
      const chain = chainOf(side);
      const shoulder = joint(chain.shoulder); const hip = joint(chain.hip);
      return shoulder && hip ? 1 / distance(shoulder, hip) : Number.NaN;
    }));
    if (!Number.isFinite(scale)) return 'unknown';
    const pair = ([left, right]: readonly [Joint, Joint]) => {
      const a = joint(left); const b = joint(right);
      return a && b ? { width: distance(a, b) * scale, offset: Math.abs(a.x - b.x) * scale } : null;
    };
    const shoulders = pair(SHOULDERS); const hips = pair(HIPS);
    // A narrow pelvis can support a leg view when the far shoulder is weak. Neither pair
    // can overrule contradictory horizontal separation in the other.
    const profile = (shoulders && shoulders.width <= SIDE_MAX_SHOULDER_TO_TORSO)
      || (family !== 'press' && hips && hips.width <= SIDE_MAX_SHOULDER_TO_TORSO);
    if (profile && (!shoulders || shoulders.offset <= PRE_SET.maxSideShoulderOffset)
      && (!hips || hips.offset <= PRE_SET.maxSideHipOffset)) return 'aligned';
    // A close camera can separate the shoulders vertically even in a true profile.
    if (!profile && shoulders && shoulders.offset > SIDE_MAX_SHOULDER_TO_TORSO) return 'wrong';
    return 'unknown';
  }
  const width = median(SIDES.map(side => widthToTorso(joint, chainOf(side), SHOULDERS)));
  if (width <= SIDE_MAX_SHOULDER_TO_TORSO) return 'wrong';
  if (width >= FRONT_MIN_SHOULDER_TO_TORSO) {
    if (observedPoint(frame, 'nose')) return needed === 'front' ? 'aligned' : 'wrong';
  }
  // The middle band can be yaw or body proportions. It can't verify a three-quarter view.
  return 'unknown';
}

/** In a long gap the unobserved time earns no vote, even if both endpoint samples agree. */
export function filmingSampleWeight(previous: number | undefined, t: number, next: number | undefined, start: number): number {
  const half = PRE_SET.maxSampleSpanS / 2;
  const from = previous === undefined ? t : (previous + t) / 2;
  const to = next === undefined ? t : (t + next) / 2;
  return Math.max(0, Math.min(to, t + half) - Math.max(start, from, t - half));
}

function checkPreSet(frames: readonly PreSetFrame[], exercise: ExerciseKind, { view = 'side', footPoints = false }: PreSetSetupOptions): PreSetSetup {
  const measures = measuredInSetup(exercise);
  const withMeasures = (core: PreSetDecision, observations: PreSetEvidence | null,
    measure: (needs: SetupNeeds, id: PreSetMeasurement) => PreSetDecision): PreSetSetup => ({
    ...core, evidence: observations,
    measurements: Object.fromEntries(Object.entries(measures).map(([id, needs]) => [id, measure(needs, id as PreSetMeasurement)])),
  });
  const unavailable = (reason: PreSetUncertainty): PreSetSetup => {
    const decision = { status: 'cant_tell', reasons: [reason] } as const;
    return withMeasures(decision, null, () => decision);
  };
  const last = frames.at(-1)?.frame;
  if (!last || !Number.isFinite(last.t)) return unavailable({ code: 'window_too_short' });
  if (!hasFrameShape(last)) return unavailable({ code: 'frame_shape_unknown' });
  if (frames.at(-1)?.view === 'unknown') return unavailable({ code: 'angle_uncertain' });

  const start = last.t - PRE_SET.windowS;
  let first = frames.length - 1;
  while (first > 0 && frames[first]!.frame.t > start) {
    const current = frames[first]!;
    const previous = frames[first - 1]!;
    const step = current.frame.t - previous.frame.t;
    const sequenceContinuous = current.sequence === undefined ? previous.sequence === undefined
      : previous.sequence === current.sequence - 1;
    if (!(step > 0 && step < PRE_SET.maxGapS) || previous.frame.aspectRatio !== last.aspectRatio
      || current.sessionId !== previous.sessionId || current.view !== previous.view || !sequenceContinuous) break;
    first--;
  }
  const recent = frames.slice(first);
  const span = last.t - Math.max(start, recent[0]!.frame.t);
  if (span < PRE_SET.minSpanS) return unavailable({ code: 'window_too_short' });

  const { family } = SPECS[exercise];
  const coreParts = family === 'press' ? [...ARM_CHAIN, 'hip'] as const : LEG_CHAIN;
  const anchors = SIDES.flatMap(side => coreParts.flatMap(part => setupPartJoints(side, part)));
  const samples = recent.map((sample, i) => {
    const { frame, bar } = sample;
    const weight = filmingSampleWeight(recent[i - 1]?.frame.t, frame.t, recent[i + 1]?.frame.t, start);
    const hasPose = anchors.filter(joint => observedPoint(frame, joint)).length >= PRE_SET.minObservedJoints;
    const small = (side: Side) => {
      const chainPoints = sideJoints(exercise, chainOf(side)).map(joint => observedPoint(frame, joint));
      return chainPoints.every(p => p !== null) && chainPoints.slice(1).reduce((length, p, i) => length + distance(chainPoints[i]!, p!), 0)
        < PRE_SET.minChainFrameHeight[family];
    };
    return { frame, bar, weight, hasPose, small, side: sideVote(frame), plate: preSetBar(sample), view: viewEvidence(frame, view, family) };
  });

  const seconds = (votes: readonly boolean[]) => votes.reduce((sum, vote, i) => vote ? sum + samples[i]!.weight : sum, 0);
  const sustained = (votes: readonly boolean[], share: number = PRE_SET.issueTimeShare) => seconds(votes) >= span * share;
  const nearSide = view === 'side' ? SIDES.find(side => sustained(samples.map(s => s.side === side))) : undefined;
  const sides = nearSide ? [nearSide] : SIDES;
  const barAvailable = recent.some(({ bar }) => bar !== null);

  const aligned = samples.map(s => s.view === 'aligned');
  const footSeen = (part: 'heel' | 'toe') => {
    const joints = sides.map(side => chainOf(side)[part]);
    if (!footPoints && !samples.some(s => joints.some(j => s.frame.joints[j]))) return null;
    return sustained(samples.map(s => joints.every(j => preSetJoint(s.frame, j) === 'seen')), MIN_TRACKED_FRAME_SHARE);
  };
  const observations: PreSetEvidence = {
    window: {
      spanS: span, sampledS: samples.reduce((sum, s) => sum + s.weight, 0), side: nearSide ?? 'both',
      alignedS: seconds(aligned), measuredView: sustained(aligned, MIN_TRACKED_FRAME_SHARE) ? view : 'unknown',
      joints: [], chainS: 0, sustainedChain: false, simultaneousS: 0,
    },
    directChains: {},
    heel: footSeen('heel'), toe: footSeen('toe'),
    plate: barAvailable ? sustained(samples.map(s => s.plate === 'seen'), MIN_TRACKED_FRAME_SHARE) : null,
  };

  function decide(needs: SetupNeeds, id?: PreSetMeasurement): PreSetDecision {
    const checkView = id !== 'rep_count';
    if (needs.bar && !barAvailable) return { status: 'cant_tell', reasons: [{ code: 'bar_unavailable' }] };
    const required = sides.flatMap(side => needs.parts.map(part => ({ part, side, joints: setupPartJoints(side, part) })));
    const evidence = samples.map(s => {
      const visibility = required.map(({ part, joints }) => partVisibility(s.frame, part, joints, footPoints));
      const points: Point[] = required.flatMap(({ joints }, i) => visibility[i] === 'seen' ? joints.map(joint => s.frame.joints[joint]!) : []);
      if (needs.bar && s.plate === 'seen' && s.bar?.source === 'tracked') points.push(s.bar.point);
      const x = points.map(p => p.x); const y = points.map(p => p.y);
      const tooClose = Math.max(Math.max(...x) - Math.min(...x), Math.max(...y) - Math.min(...y)) >= PRE_SET.maxFrameSpan;
      const tooFar = !tooClose && required.length > 0 && sides.every(s.small);
      return { ...s, visibility, tooClose, tooFar };
    });
    const issues: PreSetIssue[] = [];
    const reportPart = (visibility: 'cut_off' | 'unseen', code: 'body_cut_off' | 'joint_not_seen') => {
      const votes = required.map((_, i) => sustained(evidence.map(s => s.hasPose && s.visibility[i] === visibility)));
      required.forEach(({ part, side }, i) => {
        // With unresolved side, a side-specific warning needs the same evidence on both sides.
        if (votes[i] && (view !== 'side' || nearSide || required.every((other, j) => other.part !== part || votes[j]))) {
          issues.push({ code, part, side });
        }
      });
    };
    if (checkView && sustained(evidence.map(s => s.view === 'wrong'))) issues.push({ code: 'wrong_angle', view });
    reportPart('cut_off', 'body_cut_off');
    if (sustained(evidence.map(s => s.tooClose))) issues.push({ code: 'too_close' });
    if (sustained(evidence.map(s => s.tooFar))) issues.push({ code: 'too_far' });
    reportPart('unseen', 'joint_not_seen');
    if (needs.bar && sustained(evidence.map(s => s.plate === 'cut_off'))) issues.push({ code: 'bar_cut_off' });
    if (needs.bar && sustained(evidence.map(s => s.plate === 'unseen'))) issues.push({ code: 'bar_not_seen' });
    const jointsReady = evidence.map(s => s.visibility.every(v => v === 'seen'));
    const ready = evidence.map((s, i) => (!checkView || s.view === 'aligned') && (!needs.bar || s.plate === 'seen')
      && !s.tooClose && !s.tooFar && jointsReady[i]);
    if (!id) {
      observations.window.joints = required.flatMap(r => r.joints);
      observations.window.chainS = seconds(jointsReady);
      observations.window.sustainedChain = sustained(jointsReady, MIN_TRACKED_FRAME_SHARE);
      observations.window.simultaneousS = seconds(ready);
    } else if (needs.parts.some(part => part !== 'foot')) {
      // Foot landmarks are reported independently from the anatomical chain.
      observations.directChains[id] = sustained(evidence.map(s =>
        required.every(({ part }, i) => part === 'foot' || s.visibility[i] === 'seen')), MIN_TRACKED_FRAME_SHARE);
    }
    const [issue, ...others] = issues;
    if (issue) return { status: 'not_ready', reasons: [issue, ...others] };
    if (sustained(ready, MIN_TRACKED_FRAME_SHARE)) return { status: 'ready', reasons: [] };

    const reasons: PreSetUncertainty[] = [];
    if (checkView && !sustained(evidence.map(s => s.view === 'aligned'), MIN_TRACKED_FRAME_SHARE)) reasons.push({ code: 'angle_uncertain' });
    if (!sustained(jointsReady, MIN_TRACKED_FRAME_SHARE)) {
      if (view === 'side' && !nearSide) reasons.push({ code: 'side_unresolved' });
      required.forEach(({ part, side }, i) => {
        if (!sustained(evidence.map(s => s.visibility[i] === 'seen'), MIN_TRACKED_FRAME_SHARE)) reasons.push({ code: 'joint_uncertain', part, side });
      });
    }
    if (needs.bar && !sustained(evidence.map(s => s.plate === 'seen'), MIN_TRACKED_FRAME_SHARE)) reasons.push({ code: 'bar_uncertain' });
    const [reason, ...rest] = reasons;
    return { status: 'cant_tell', reasons: [reason ?? { code: 'visibility_changes' }, ...rest] };
  }

  return withMeasures(decide({ parts: coreParts }), observations, decide);
}

// Rep segmentation ---------------------------------------------------------------------------

type Signal = { t: number[]; y: number[] };

function landmarkSignal(frames: readonly PoseFrame[], joint: Joint): Signal | null {
  if (sightedShare(frames, [joint]) < MIN_TRACKED_FRAME_SHARE) return null;
  const raw = frames.map(frame => sighted(frame, joint)?.y ?? Number.NaN);
  return { t: frames.map(f => f.t), y: smooth(fillGaps(raw), REP_SMOOTHING_FRAMES) };
}

function barSignal(track: readonly SmoothedBarPoint[]): Signal | null {
  if (barCoverage(track) < BAR_COVERAGE_GATE) return null;
  const kept = track.filter(p => p.status !== 'gap');
  return { t: kept.map(p => p.t), y: kept.map(p => p.y) };
}

/** Time where a series falls through a threshold between samples i and i + 1 (linear). */
function crossingTime(t: readonly number[], v: readonly number[], i: number, threshold: number): number {
  const a = v[i]!; const b = v[i + 1]!;
  if (a === b) return t[i]!;
  return t[i]! + ((a - threshold) / (a - b)) * (t[i + 1]! - t[i]!);
}

/** Where motion at the given speeds starts before, and stops after, the peak index (within bounds). */
function motionBounds(t: readonly number[], speed: readonly number[], from: number, to: number): { startT: number; endT: number } {
  let peak = from;
  for (let i = from; i <= to; i += 1) if (speed[i]! > speed[peak]!) peak = i;
  const threshold = PHASE_MOTION_SPEED_SHARE * speed[peak]!;
  let s = peak;
  while (s > from && speed[s - 1]! >= threshold) s -= 1;
  const startT = s > from ? crossingTime(t, speed, s - 1, threshold) : t[s]!;
  let e = peak;
  while (e < to && speed[e + 1]! >= threshold) e += 1;
  const endT = e < to ? crossingTime(t, speed, e, threshold) : t[e]!;
  return { startT: Math.min(startT, t[peak]!), endT: Math.max(endT, t[peak]!) };
}

/**
 * Reps from a vertical signal (y grows downward). The lift starts at the top or bottom as the clip's
 * first moments show, falling back to the lift's usual start. A rep is counted when the excursion
 * passes REP_DOWN_SHARE of the travel and comes back under REP_UP_SHARE (hysteresis); phase times are
 * where the speed crosses PHASE_MOTION_SPEED_SHARE of each phase's peak. A rep already under way in the
 * first frame is left out, like one the film ends before: its start and maybe its turn were never filmed.
 */
export function segmentReps(signal: Signal, preferred: RepStart, minTravel: number, alwaysPreferred = false): Rep[] {
  const { t, y } = signal;
  if (t.length < 3) return [];
  const top = Math.min(...y); const bottom = Math.max(...y); const travel = bottom - top;
  if (!(travel >= minTravel) || !(travel > 0)) return [];
  const startLevel = median(y.filter((_, i) => t[i]! <= t[0]! + REP_START_WINDOW_S));
  const startShare = (startLevel - top) / travel;
  const start: RepStart = alwaysPreferred ? preferred : startShare <= REP_START_END_SHARE ? 'top' : startShare >= 1 - REP_START_END_SHARE ? 'bottom' : preferred;
  const excursion = y.map(v => (start === 'top' ? (v - top) / travel : (bottom - v) / travel));
  // Rate of excursion: positive while moving away from the resting position.
  const rate = excursion.map((_, i) => {
    const a = Math.max(0, i - 1); const b = Math.min(excursion.length - 1, i + 1);
    return b > a ? (excursion[b]! - excursion[a]!) / (t[b]! - t[a]!) : 0;
  });
  const raw: { from: number; turn: number; to: number }[] = [];
  let out = false; let lastRest: number | null = null; let from: number | null = null; let turn = 0;
  excursion.forEach((e, i) => {
    if (!out) {
      if (e <= REP_UP_SHARE) lastRest = i;
      else if (e >= REP_DOWN_SHARE) { out = true; from = lastRest; turn = i; }
    } else {
      if (e > excursion[turn]!) turn = i;
      if (e <= REP_UP_SHARE) { if (from !== null) raw.push({ from, turn, to: i }); out = false; lastRest = i; }
    }
  });
  const away = rate.map(v => Math.max(0, v));
  const back = rate.map(v => Math.max(0, -v));
  return raw.map((r, index) => {
    // Search back to the previous turnaround and on to the next, so slow starts and finishes count.
    const lower = index > 0 ? raw[index - 1]!.turn : 0;
    const upper = index < raw.length - 1 ? raw[index + 1]!.turn : t.length - 1;
    const outward = motionBounds(t, away, lower, r.turn);
    const inward = motionBounds(t, back, r.turn, upper);
    const turnT = t[r.turn]!;
    const outEnd = Math.min(outward.endT, inward.startT);
    const inStart = Math.max(inward.startT, outEnd);
    const leaving = { startT: outward.startT, endT: outEnd };
    const returning = { startT: inStart, endT: inward.endT };
    const pause = { startT: outEnd, endT: inStart };
    const eccentric = start === 'top' ? leaving : returning;
    const concentric = start === 'top' ? returning : leaving;
    return {
      index, startT: leaving.startT, endT: returning.endT, turnT, start,
      eccentricS: eccentric.endT - eccentric.startT, pauseS: pause.endT - pause.startT, concentricS: concentric.endT - concentric.startT,
      phases: { eccentric, pause, concentric },
    };
  });
}

function torsoLength(frames: readonly PoseFrame[], chain: Chain): number {
  return median(frames.map(frame => {
    const s = sighted(frame, chain.shoulder); const h = sighted(frame, chain.hip);
    return s && h ? distance(s, h) : Number.NaN;
  }));
}

/**
 * Reps for a lift. Uses the bar track when it is given and seen well enough, otherwise the lift's
 * landmark (hips for squats, shoulders for hinges, wrists for presses). Returns null when that cannot
 * be followed in enough frames; [] when it never travels far enough to be a rep.
 */
export function findReps(
  frames: readonly PoseFrame[], exercise: ExerciseKind, options: { bar?: readonly SmoothedBarPoint[] | null } = {},
): Rep[] | null {
  const spec = SPECS[exercise];
  const chain = chainOf(nearSideOfClip(frames, exercise));
  const signal = (options.bar && barSignal(options.bar)) || landmarkSignal(frames, chain[spec.signal]);
  if (!signal) return null;
  const torso = torsoLength(frames, chain);
  if (!Number.isFinite(torso)) return [];
  // A squat is always down then up. A film that opens at the bottom joined a rep partway; it didn't start from there.
  return segmentReps(signal, spec.start, REP_MIN_TRAVEL_SHARE_OF_TORSO * torso, spec.family === 'squat');
}

// Body proportions ---------------------------------------------------------------------------

export type ResolvedProportions = { source: ProportionSource; torsoToLeg: number; femurToTibia: number };

const within = (v: number | null, [low, high]: readonly [number, number]) => v !== null && Number.isFinite(v) && v >= low && v <= high;

/** Saved Body Scan ratios when usable (medium or high confidence, plausible), otherwise the reference ones. */
export function resolveProportions(input: BodyProportionsInput | null | undefined): ResolvedProportions {
  const reference: ResolvedProportions = { source: 'reference', torsoToLeg: REFERENCE_TORSO_TO_LEG, femurToTibia: REFERENCE_FEMUR_TO_TIBIA };
  if (!input || input.confidence === 'low') return reference;
  const torso = within(input.torsoToLeg, PROPORTION_TORSO_TO_LEG_RANGE);
  const femur = within(input.femurToTibia, PROPORTION_FEMUR_TO_TIBIA_RANGE);
  if (!torso && !femur) return reference;
  return {
    source: 'body_scan',
    torsoToLeg: torso ? input.torsoToLeg! : REFERENCE_TORSO_TO_LEG,
    femurToTibia: femur ? input.femurToTibia! : REFERENCE_FEMUR_TO_TIBIA,
  };
}

const degrees = (radians: number) => (radians * 180) / Math.PI;
const radians = (deg: number) => (deg * Math.PI) / 180;

/**
 * Torso lean (degrees from vertical) that keeps the shoulders over mid-foot for the thigh and shin
 * angles (degrees from vertical) measured at the bottom, with segment lengths from the ratios. Longer
 * thighs relative to the shins and torso need more lean for the same depth.
 */
export function expectedSquatLeanDeg(props: ResolvedProportions, thighFromVerticalDeg: number, shinFromVerticalDeg: number): number {
  const thigh = props.femurToTibia / (1 + props.femurToTibia);
  const shin = 1 / (1 + props.femurToTibia);
  const reach = thigh * Math.sin(radians(thighFromVerticalDeg)) - shin * Math.sin(radians(shinFromVerticalDeg))
    + MIDFOOT_AHEAD_OF_ANKLE_SHARE_OF_LEG;
  return degrees(Math.asin(Math.max(0, Math.min(1, reach / props.torsoToLeg))));
}

// Per-rep measures ---------------------------------------------------------------------------

type Measured = RepMeasures & {
  bottomShinDeg: number | null; bottomThighFromVerticalDeg: number | null;
  /** Lowest thigh angle seen when the camera lost the bottom itself. The squat went at least this deep; never shown. */
  lostBottomThighDeg: number | null;
};

type Ctx = {
  exercise: ExerciseKind;
  frames: readonly PoseFrame[];
  chain: Chain;
  props: ResolvedProportions;
  tempo: TempoTarget;
  /** The bar itself was followed, and the near heel and toe were seen. */
  barTracked: boolean;
  feetSeen: boolean;
  /** Extra room for angles against level when nothing measured the camera's roll. */
  unknownRollDeg: number;
};

const inSpan = (frames: readonly PoseFrame[], startT: number, endT: number) => frames.filter(f => f.t >= startT && f.t <= endT);
const at = (frame: PoseFrame, joint: Joint) => sighted(frame, joint)!;
const maxOf = (values: number[]) => (values.length ? Math.max(...values) : null);
const minOf = (values: number[]) => (values.length ? Math.min(...values) : null);

function bend(frame: PoseFrame, a: Joint, b: Joint, c: Joint): number {
  return angleAt(at(frame, a), at(frame, b), at(frame, c));
}

function lockoutFrames(frames: readonly PoseFrame[], rep: Rep): PoseFrame[] {
  const top = rep.phases.concentric.endT;
  const until = rep.start === 'top' ? top : rep.phases.eccentric.startT;
  return inSpan(frames, top - LOCKOUT_WINDOW_S, until + LOCKOUT_WINDOW_S);
}

/**
 * Lean increase early in the lift up: the hips rising before the chest. The reference is the lean just
 * before the load starts up, so hips that shoot up before the bar leaves the floor still count.
 */
function hipsRiseFirst(frames: readonly PoseFrame[], rep: Rep, c: Chain): number | null {
  const span = rep.phases.concentric;
  const lean = (frame: PoseFrame) => angleFromVertical(at(frame, c.hip), at(frame, c.shoulder));
  const windowEnd = span.startT + HIPS_FIRST_ASCENT_WINDOW * (span.endT - span.startT);
  const from = Math.max(rep.start === 'top' ? rep.turnT : span.startT - HIPS_FIRST_LOOKBACK_S, span.startT - HIPS_FIRST_LOOKBACK_S);
  const early = inSpan(frames, from, windowEnd).filter(f => allSighted(f, [c.shoulder, c.hip]));
  if (early.length < 2) return null;
  return Math.max(0, Math.max(...early.map(lean)) - lean(early[0]!));
}

/** Whether the camera really saw these joints around a moment. If it lost them for longer, the true extreme may be in the gap. */
function seenAround(frames: readonly PoseFrame[], joints: readonly Joint[], t: number): boolean {
  const times = frames.filter(f => allSighted(f, joints) && joints.every(j => f.joints[j]!.source !== 'interpolated')).map(f => f.t);
  const on = times.includes(t) ? [t] : [];
  const edges = [times.filter(v => v < t).at(-1) ?? frames[0]!.t, ...on, times.find(v => v > t) ?? frames.at(-1)!.t];
  return edges.every((v, i) => i === 0 || v - edges[i - 1]! <= EXTREME_MAX_GAP_S);
}

function measureRep(ctx: Ctx, rep: Rep): Measured {
  const { chain: c, exercise } = ctx;
  const family = SPECS[exercise].family;
  const frames = inSpan(ctx.frames, rep.startT, rep.endT);
  // Joints seen in too few frames of a rep measure nothing: the frames that are left may miss its deepest point.
  const showing = (joints: Joint[]) => (sightedShare(frames, joints) < REP_FRAME_COVERAGE_GATE ? [] : frames.filter(f => allSighted(f, joints)));
  const legs = showing(legJoints(c));
  const lower = showing([c.hip, c.knee, c.ankle]);
  const arms = showing(armJoints(c));
  const out: Measured = {
    minKneeAngleDeg: null, bottomThighAngleDeg: null, bottomTorsoLeanDeg: null, hipsRiseFirstDeg: null,
    heelRiseShareOfShin: null, hingeKneeBendDeg: null, hingeHipBendDeg: null, hingeKneeToHipRatio: null,
    minElbowAngleDeg: null, pressBottomShareOfArm: null, lockoutKneeAngleDeg: null, lockoutHipAngleDeg: null, lockoutElbowAngleDeg: null,
    bottomShinDeg: null, bottomThighFromVerticalDeg: null, lostBottomThighDeg: null, bottomT: rep.turnT,
  };
  const top = lockoutFrames(ctx.frames, rep);
  if (family !== 'press') {
    out.lockoutKneeAngleDeg = maxOf(top.filter(f => allSighted(f, [c.hip, c.knee, c.ankle])).map(f => bend(f, c.hip, c.knee, c.ankle)));
    out.lockoutHipAngleDeg = maxOf(top.filter(f => allSighted(f, legJoints(c))).map(f => bend(f, c.shoulder, c.hip, c.knee)));
  } else {
    out.lockoutElbowAngleDeg = maxOf(top.filter(f => allSighted(f, armJoints(c))).map(f => bend(f, c.shoulder, c.elbow, c.wrist)));
    out.minElbowAngleDeg = minOf(arms.map(f => bend(f, c.shoulder, c.elbow, c.wrist)));
    if (arms.length) {
      const lowest = arms.reduce((low, f) => (at(f, c.wrist).y > at(low, c.wrist).y ? f : low));
      const armLength = median(arms.map(f => distance(at(f, c.shoulder), at(f, c.elbow)) + distance(at(f, c.elbow), at(f, c.wrist))));
      if (armLength > 0) out.pressBottomShareOfArm = (at(lowest, c.shoulder).y - at(lowest, c.wrist).y) / armLength;
    }
  }
  if (family === 'squat' && lower.length) {
    const thigh = (f: PoseFrame) => angleAboveLevel(at(f, c.knee), at(f, c.hip));
    const deepest = lower.reduce((best, f) => (thigh(f) < thigh(best) ? f : best));
    out.bottomT = deepest.t;
    if (seenAround(ctx.frames, [c.hip, c.knee], deepest.t)) {
      out.minKneeAngleDeg = Math.min(...lower.map(f => bend(f, c.hip, c.knee, c.ankle)));
      out.bottomThighAngleDeg = thigh(deepest);
      out.bottomThighFromVerticalDeg = angleFromVertical(at(deepest, c.knee), at(deepest, c.hip));
      out.bottomShinDeg = angleFromVertical(at(deepest, c.ankle), at(deepest, c.knee));
      if (allSighted(deepest, [c.shoulder])) out.bottomTorsoLeanDeg = angleFromVertical(at(deepest, c.hip), at(deepest, c.shoulder));
    } else out.lostBottomThighDeg = thigh(deepest);
  }
  if (exercise === 'squat' || exercise === 'deadlift') out.hipsRiseFirstDeg = hipsRiseFirst(ctx.frames, rep, c);
  if (family === 'hinge' && legs.length) {
    let best = { hip: -Infinity, knee: 0, t: rep.turnT };
    for (const f of legs) {
      const hip = 180 - bend(f, c.shoulder, c.hip, c.knee);
      const knee = 180 - bend(f, c.hip, c.knee, c.ankle);
      if (hip > best.hip) best = { hip, knee, t: f.t };
    }
    out.bottomT = best.t; out.hingeHipBendDeg = best.hip; out.hingeKneeBendDeg = best.knee;
    out.hingeKneeToHipRatio = best.hip > 0 ? best.knee / best.hip : null;
  }
  if (family === 'squat') out.heelRiseShareOfShin = heelRise(ctx.frames, frames, rep, c);
  return out;
}

/** Highest rise of the heel over the rep, as a share of shin length. Null when the heel isn't seen: an ankle also moves as the shin tips. */
function heelRise(all: readonly PoseFrame[], frames: readonly PoseFrame[], rep: Rep, c: Chain): number | null {
  if (sightedShare(frames, [c.heel]) < REP_FRAME_COVERAGE_GATE) return null;
  const joint = c.heel;
  const before = inSpan(all, rep.startT - LOCKOUT_WINDOW_S, rep.startT).map(f => sighted(f, joint)?.y ?? Number.NaN);
  const base = median(before.length ? before : [sighted(frames[0]!, joint)?.y ?? Number.NaN]);
  const shin = median(frames.map(f => {
    const k = sighted(f, c.knee); const a = sighted(f, c.ankle);
    return k && a ? distance(k, a) : Number.NaN;
  }));
  const highest = minOf(frames.map(f => sighted(f, joint)?.y ?? Number.NaN).filter(Number.isFinite));
  if (!Number.isFinite(base) || !Number.isFinite(shin) || shin <= 0 || highest === null) return null;
  return Math.max(0, (base - highest) / shin);
}

// Checks -------------------------------------------------------------------------------------

export type GradedStatus = Exclude<CheckStatus, 'withheld'>;
/** What a measured value alone can be graded as. */
export type SizedStatus = Exclude<GradedStatus, 'unsized'>;
type Graded = { status: GradedStatus; value: number | null };
/**
 * Above the line is worse. Within `margin` of the line the answer is 'close', so a small difference between two
 * films can't turn a pass into a warning. A clear issue must also be past its own line by the margin.
 */
export const gradeAbove = (value: number, warnAbove: number, issueAbove: number, margin = 0): SizedStatus =>
  (value > issueAbove + margin ? 'issue' : value > warnAbove + margin ? 'warn' : margin > 0 && value >= warnAbove - margin ? 'close' : 'pass');
export const gradeBelow = (value: number, warnBelow: number, issueBelow: number, margin = 0): SizedStatus =>
  gradeAbove(-value, -warnBelow, -issueBelow, margin);
const grade = (value: number, warnAbove: number, issueAbove: number, margin = 0): Graded =>
  ({ status: gradeAbove(value, warnAbove, issueAbove, margin), value });

type RepInputs = {
  rep: Rep;
  measures: ReturnType<typeof measureRep>;
  bar: RepAnalysis['bar'];
};

/** Lean envelope (degrees) for a rep's bottom angles with given proportions. */
function leanLimit(props: ResolvedProportions, m: RepInputs['measures']): number | null {
  if (m.bottomThighFromVerticalDeg === null || m.bottomShinDeg === null) return null;
  return expectedSquatLeanDeg(props, m.bottomThighFromVerticalDeg, m.bottomShinDeg) + TORSO_LEAN_TOLERANCE_DEG;
}

function evaluate(id: CheckId, ctx: Ctx, input: RepInputs): Graded | WithheldReason {
  const m = input.measures; const exercise = ctx.exercise;
  switch (id) {
    case 'depth': {
      const lowest = m.bottomThighAngleDeg ?? m.lostBottomThighDeg;
      if (lowest === null) return 'joints_not_seen';
      const graded = grade(lowest, DEPTH_PASS_MAX_THIGH_ABOVE_LEVEL_DEG, DEPTH_WARN_MAX_THIGH_ABOVE_LEVEL_DEG, CLOSE_CALL.depthDeg + ctx.unknownRollDeg);
      if (m.bottomThighAngleDeg !== null) return graded;
      // The angle beside a lost bottom reads high by an unknown amount, so it can't say how shallow.
      return { status: graded.status === 'warn' || graded.status === 'issue' ? 'unsized' : graded.status, value: null };
    }
    case 'eccentricTempo': {
      const target = ctx.tempo;
      if (!target) return 'no_reps';
      const { eccentricS } = input.rep;
      return { status: gradeBelow(eccentricS, target.eccentricMinS, target.eccentricMinS * TEMPO_ISSUE_SHARE_OF_MIN, CLOSE_CALL.eccentricS), value: eccentricS };
    }
    case 'torsoLean': {
      const limit = leanLimit(ctx.props, m);
      if (limit === null || m.bottomTorsoLeanDeg === null) return 'joints_not_seen';
      return grade(m.bottomTorsoLeanDeg - limit, 0, TORSO_LEAN_ISSUE_EXTRA_DEG, CLOSE_CALL.torsoLeanDeg + ctx.unknownRollDeg);
    }
    case 'hipsFirst':
      return m.hipsRiseFirstDeg === null ? 'joints_not_seen' : grade(m.hipsRiseFirstDeg, HIPS_FIRST_LEAN_INCREASE_DEG, HIPS_FIRST_ISSUE_DEG, CLOSE_CALL.hipsFirstDeg);
    case 'heelLift':
      return m.heelRiseShareOfShin === null ? 'foot_not_seen'
        : grade(m.heelRiseShareOfShin, HEEL_RISE_WARN_SHARE_OF_SHIN, HEEL_RISE_ISSUE_SHARE_OF_SHIN);
    case 'lockout': {
      const family = SPECS[exercise].family;
      const pairs: [number | null, number][] = family === 'press' ? [[m.lockoutElbowAngleDeg, LOCKOUT_ELBOW_MIN_DEG]]
        : family === 'hinge' ? [[m.lockoutKneeAngleDeg, LOCKOUT_KNEE_MIN_DEG], [m.lockoutHipAngleDeg, LOCKOUT_HIP_MIN_DEG]]
          : [[m.lockoutKneeAngleDeg, LOCKOUT_KNEE_MIN_DEG]];
      if (pairs.some(([v]) => v === null)) return 'joints_not_seen';
      const shortfall = Math.max(...pairs.map(([v, min]) => min - v!));
      return grade(shortfall, 0, LOCKOUT_ISSUE_SHORTFALL_DEG, CLOSE_CALL.lockoutDeg);
    }
    case 'barOverMidfoot': {
      // A hand or shoulder isn't the bar, and an ankle doesn't show where the foot is. Guessing either called
      // nearly every film of good lifters an issue, so this is judged only when both were seen.
      if (!ctx.barTracked) return 'bar_not_seen';
      if (!ctx.feetSeen) return 'foot_not_seen';
      const offset = input.bar?.midfootOffsetMaxShareOfHeight ?? null;
      if (offset === null) return 'bar_not_seen';
      return { ...grade(Math.abs(offset), BAR_MIDFOOT_WARN_SHARE_OF_HEIGHT, BAR_MIDFOOT_ISSUE_SHARE_OF_HEIGHT), value: offset };
    }
    case 'hingeKnees': {
      if (m.hingeKneeToHipRatio === null) return 'joints_not_seen';
      const max = HINGE_KNEE_TO_HIP_MAX[exercise === 'rdl' ? 'rdl' : 'deadlift'];
      return grade(m.hingeKneeToHipRatio, max, max * HINGE_ISSUE_FACTOR, CLOSE_CALL.hingeRatio);
    }
    case 'pressDepth': {
      if (m.pressBottomShareOfArm === null) return 'joints_not_seen';
      const limits = PRESS_DEPTH_MAX_SHARE_OF_ARM[exercise === 'overhead_press' ? 'overhead_press' : 'bench_press'];
      return grade(m.pressBottomShareOfArm, limits.pass, limits.warn);
    }
    case 'barPath': {
      if (!input.bar) return 'bar_not_seen';
      if (exercise === 'bench_press') {
        // Positive shift is towards the head (the usual J-curve); towards the feet is noted.
        const towardFeet = -input.bar.concentricShiftShareOfTravel;
        return { ...grade(towardFeet, BENCH_TOWARD_FEET_MAX_SHARE_OF_TRAVEL, 2 * BENCH_TOWARD_FEET_MAX_SHARE_OF_TRAVEL), value: input.bar.concentricShiftShareOfTravel };
      }
      if (!ctx.barTracked) return 'bar_not_seen';
      if (!ctx.feetSeen) return 'foot_not_seen';
      const lockout = input.bar.midfootOffsetTurnShareOfHeight;
      if (lockout === null) return 'bar_not_seen';
      return { ...grade(Math.abs(lockout), BAR_MIDFOOT_WARN_SHARE_OF_HEIGHT, BAR_MIDFOOT_ISSUE_SHARE_OF_HEIGHT), value: lockout };
    }
    default:
      return 'no_reps';
  }
}

const STATUS_ORDER: Record<CheckStatus, number> = { pass: 0, close: 1, unsized: 2, warn: 3, issue: 4, withheld: 5 };

/** Confidence of a check from its joints' coverage and strength across the reps. */
function checkConfidence(id: CheckId, ctx: Ctx, reps: readonly RepAnalysis[]): 'high' | 'medium' {
  const joints = checkJoints(id, ctx.exercise, ctx.chain);
  const required = joints.length ? joints : sideJoints(ctx.exercise, ctx.chain);
  const spans = reps.map(rep => inSpan(ctx.frames, rep.startT, rep.endT));
  const minCoverage = Math.min(...spans.map(frames => sightedShare(frames, required)));
  const strength = median(spans.flatMap(frames => frames.map(frame => weakest(frame, required))));
  return minCoverage >= HIGH_CONFIDENCE_COVERAGE && strength >= HIGH_CONFIDENCE_JOINT ? 'high' : 'medium';
}

function withheldCheck(id: CheckId, reason: WithheldReason): SetCheck {
  return { id, status: 'withheld', confidence: 'low', reps: [], min: null, max: null, reason, adaptedByProportions: false };
}

function aggregate(id: CheckId, ctx: Ctx, reps: readonly RepAnalysis[], adapted: boolean): SetCheck {
  const results = reps.map(rep => rep.checks.find(c => c.id === id)!);
  const blocked = results.find(r => r.status === 'withheld');
  if (blocked) return withheldCheck(id, blocked.reason ?? 'joints_not_seen');
  const worst = results.reduce((w, r) => (STATUS_ORDER[r.status] > STATUS_ORDER[w] ? r.status : w), 'pass' as CheckStatus);
  // The reps behind the answer: flagged ones, or the ones too close to call when none was flagged.
  const from = Math.min(STATUS_ORDER[worst], STATUS_ORDER.unsized);
  const flagged = reps.filter((_, i) => STATUS_ORDER[results[i]!.status] >= from).map(r => r.index);
  const values = results.map(r => r.value).filter((v): v is number => v !== null);
  return {
    id, status: worst as GradedStatus, confidence: checkConfidence(id, ctx, reps),
    reps: flagged,
    min: values.length ? Math.min(...values) : null, max: values.length ? Math.max(...values) : null,
    reason: null, adaptedByProportions: adapted,
  };
}

// Set analysis -------------------------------------------------------------------------------

export type LiftSetInput = {
  exercise: ExerciseKind;
  frames: readonly PoseFrame[];
  /** Bar tracker points; when absent a landmark stands in for the bar where the lift has one. */
  bar?: readonly BarTrackPoint[] | null;
  protocol?: Partial<CaptureProtocol>;
  calibration?: PlateCalibration | null;
  proportions?: BodyProportionsInput | null;
  /** Replaces the lift's default eccentric target; null turns the tempo check off. */
  tempoTarget?: TempoTarget;
  /** Camera roll measured by the phone while filming, in degrees clockwise. Omit when nothing measured it. */
  rollDeg?: number | null;
};

function nominalFps(frames: readonly PoseFrame[]): number {
  const steps = frames.slice(1).map((f, i) => f.t - frames[i]!.t).filter(dt => dt > 0);
  const step = median(steps);
  return Number.isFinite(step) && step > 0 ? Math.round(1 / step) : 0;
}

/** Image direction (+1 right, −1 left) the lifter faces, or the head points for a bench press. */
function facingOf(frames: readonly PoseFrame[], exercise: ExerciseKind, c: Chain): 1 | -1 {
  const sign = (pairs: [Joint, Joint]) => median(frames.map(f => {
    const a = sighted(f, pairs[0]); const b = sighted(f, pairs[1]);
    return a && b ? Math.sign(a.x - b.x) : Number.NaN;
  }));
  const vote = exercise === 'bench_press' ? sign(['nose', c.hip])
    : Number.isFinite(sign([c.toe, c.heel])) ? sign([c.toe, c.heel]) : sign(['nose', c.shoulder]);
  return vote < 0 ? -1 : 1;
}

/** Standing height in frame heights from the tallest nose-to-ankle reach, or null (presses lying down). */
function statureOf(frames: readonly PoseFrame[], exercise: ExerciseKind, c: Chain): number | null {
  if (exercise === 'bench_press') return null;
  const reach = frames.map(f => {
    const nose = sighted(f, 'nose'); const ankle = sighted(f, c.ankle);
    return nose && ankle ? (ankle.y - nose.y) / NOSE_TO_ANKLE_SHARE_OF_HEIGHT : Number.NaN;
  }).filter(Number.isFinite);
  return reach.length ? Math.max(...reach) : null;
}

/** Mid-foot x in frame heights: between heel and toe when seen, else ahead of the ankle; null if unseen. */
function midfootOf(frames: readonly PoseFrame[], exercise: ExerciseKind, c: Chain, facing: 1 | -1, stature: number | null): number | null {
  if (exercise === 'bench_press') return null;
  const feet = frames.map(f => {
    const heel = sighted(f, c.heel); const toe = sighted(f, c.toe);
    return heel && toe ? midpoint(heel, toe).x : Number.NaN;
  });
  if (sightedShare(frames, [c.heel, c.toe]) >= MIN_TRACKED_FRAME_SHARE) return median(feet);
  const ankle = median(frames.map(f => sighted(f, c.ankle)?.x ?? Number.NaN));
  if (!Number.isFinite(ankle) || stature === null) return null;
  return ankle + facing * MIDFOOT_AHEAD_OF_ANKLE_SHARE_OF_HEIGHT * stature;
}

/** Stand-in bar positions from a landmark on the near side (shoulder for squats, wrist otherwise). */
export function barTrackFromPose(frames: readonly PoseFrame[], exercise: ExerciseKind): BarTrackPoint[] {
  const proxy = SPECS[exercise].barProxy;
  if (!proxy) return [];
  const joint = chainOf(nearSideOfClip(frames, exercise))[proxy];
  return frames.map(f => {
    const l = f.joints[joint];
    return l ? { t: f.t, x: l.x, y: l.y, confidence: l.confidence } : { t: f.t, x: Number.NaN, y: Number.NaN, confidence: 0 };
  });
}

/** The bar in the same levelled picture as the joints. */
function levelledBar(track: readonly BarTrackPoint[], aspectRatio: number, rollDeg: number | null): readonly BarTrackPoint[] {
  if (!rollDeg) return track;
  return track.map(p => {
    const q = levelled({ x: p.x * aspectRatio, y: p.y }, aspectRatio, rollDeg);
    return { ...p, x: q.x / aspectRatio, y: q.y };
  });
}

function emptyAnalysis(base: Omit<LiftSetAnalysis, 'reps' | 'checks' | 'abstained' | 'bar' | 'velocity' | 'leanEnvelope'>,
  reason: WithheldReason): LiftSetAnalysis {
  return {
    ...base, abstained: reason, reps: [], checks: LIFT_CHECKS[base.exercise].map(id => withheldCheck(id, reason)),
    bar: { source: null, pathScored: false, coverage: 0, track: [], segments: [] },
    velocity: { status: 'withheld', bestMeanMps: null, lastMeanMps: null, lossPct: null, reason },
    leanEnvelope: null,
  };
}

/** Analyse one set. Frames (and bar points) must be in time order. */
export function analyzeLiftSet(input: LiftSetInput): LiftSetAnalysis {
  const { exercise } = input;
  const rollDeg = Number.isFinite(input.rollDeg) ? input.rollDeg! : null;
  const frames = steadyFrames(input.frames, rollDeg);
  const spec = SPECS[exercise];
  const protocol: CaptureProtocol = {
    mode: input.protocol?.mode ?? 'offline', view: input.protocol?.view ?? 'side',
    nominalFps: input.protocol?.nominalFps ?? nominalFps(frames),
  };
  const side = nearSideOfClip(frames, exercise);
  const chain = chainOf(side);
  const props = resolveProportions(input.proportions);
  const tempo = input.tempoTarget === undefined ? TEMPO_TARGETS[exercise] : input.tempoTarget;
  const metres = metresPerFrameHeight(input.calibration);
  const setup = checkClipSetup(frames, exercise);
  const facing = frames.length ? facingOf(frames, exercise, chain) : 1;
  const base = {
    schema: 'lift.pose-analysis/v2' as const, exercise, protocol, side, facing, setup,
    coverage: sightedShare(frames, sideJoints(exercise, chain)),
    calibration: { calibrated: metres !== null, metresPerFrameHeight: metres },
    proportions: { ...props },
    tempoTarget: tempo,
  };
  if (protocol.view !== 'side' || setup.includes('not_side_on')) return emptyAnalysis(base, 'camera_angle');
  if (setup.length) return emptyAnalysis(base, 'setup');
  if (base.coverage < MIN_TRACKED_FRAME_SHARE) return emptyAnalysis(base, 'joints_not_seen');

  const aspectRatio = frames[0]!.aspectRatio;
  const tracked = input.bar && input.bar.length ? levelledBar(input.bar, aspectRatio, rollDeg) : null;
  const barSource: BarSource | null = tracked ? 'tracker' : spec.barProxy ? 'pose_proxy' : null;
  const rawBar = tracked ?? (barSource ? barTrackFromPose(frames, exercise) : []);
  const track = rawBar.length ? smoothBarTrack(rawBar, { aspectRatio }) : [];
  const trackCoverage = barCoverage(track);
  const barUsable = track.length > 0 && trackCoverage >= BAR_COVERAGE_GATE;

  const reps = findReps(frames, exercise, { bar: barSource === 'tracker' && barUsable ? track : null });
  if (reps === null) return emptyAnalysis(base, 'joints_not_seen');
  if (reps.length === 0) return emptyAnalysis(base, 'no_reps');

  const ctx: Ctx = {
    exercise, frames, chain, props, tempo, barTracked: barSource === 'tracker' && barUsable,
    feetSeen: sightedShare(frames, [chain.heel, chain.toe]) >= MIN_TRACKED_FRAME_SHARE,
    unknownRollDeg: rollDeg === null ? CLOSE_CALL_UNKNOWN_ROLL_DEG : 0,
  };
  const pathScored = exercise === 'bench_press' || (tracked !== null && ctx.feetSeen && spec.checks.some(id => id === 'barPath' || id === 'barOverMidfoot'));
  const stature = statureOf(frames, exercise, chain);
  // One line per rep, from that rep's planted foot: a hand-held camera drifts between reps, and people step.
  const barCtx = (midfoot: number | null): RepBarContext => ({
    aspectRatio, source: barSource ?? 'pose_proxy', stature, midfootX: midfoot === null ? null : () => midfoot,
    forward: facing, metresPerFrameHeight: metres,
  });
  const reference: ResolvedProportions = resolveProportions(null);
  const perRepChecks = spec.checks.filter(id => id !== 'eccentricTempo' || tempo !== null);
  let adaptedLean = false;
  const shins: number[] = [];

  const analysed: RepAnalysis[] = reps.map(rep => {
    const repFrames = inSpan(frames, rep.startT, rep.endT);
    const measures = measureRep(ctx, rep);
    const midfoot = midfootOf(repFrames, exercise, chain, facing, stature);
    const bar = barUsable ? measureRepBar(track, rep, barCtx(midfoot)) : null;
    const velocity = barUsable ? measureRepVelocity(track, rep, aspectRatio, metres)
      : { status: 'withheld' as const, meanConcentricMps: null, peakConcentricMps: null, stickingSlowdown: null, lossVsBestPct: null,
        reason: (metres === null ? 'not_calibrated' : 'bar_not_seen') as WithheldReason };
    const inputs: RepInputs = { rep, measures, bar };
    const checks: RepCheck[] = perRepChecks.map(id => {
      const joints = checkJoints(id, exercise, chain);
      if (joints.length && sightedShare(repFrames, joints) < REP_FRAME_COVERAGE_GATE) {
        return { id, status: 'withheld', value: null, reason: 'joints_not_seen' };
      }
      const result = evaluate(id, ctx, inputs);
      if (typeof result === 'string') return { id, status: 'withheld', value: null, reason: result };
      if (id === 'torsoLean' && props.source === 'body_scan') {
        const referenceResult = evaluate(id, { ...ctx, props: reference }, inputs);
        if (typeof referenceResult !== 'string' && referenceResult.status !== result.status) adaptedLean = true;
      }
      const value = id === 'torsoLean' ? measures.bottomTorsoLeanDeg : result.value;
      return { id, status: result.status, value, reason: null };
    });
    const { bottomShinDeg, bottomThighFromVerticalDeg: _thigh, lostBottomThighDeg: _lost, ...publicMeasures } = measures;
    if (bottomShinDeg !== null) shins.push(bottomShinDeg);
    return { ...rep, coverage: sightedShare(repFrames, sideJoints(exercise, chain)), measures: publicMeasures,
      centreLineX: midfoot === null ? null : midfoot / aspectRatio, bar, velocity, checks };
  });

  // Velocity loss against the fastest rep, only when every rep has a measured speed.
  const speeds = analysed.map(r => (r.velocity.status === 'measured' ? r.velocity.meanConcentricMps : null));
  const velocityBlocked = analysed.find(r => r.velocity.status === 'withheld');
  let velocity: LiftSetAnalysis['velocity'];
  if (velocityBlocked) {
    velocity = { status: 'withheld', bestMeanMps: null, lastMeanMps: null, lossPct: null, reason: velocityBlocked.velocity.reason ?? 'bar_not_seen' };
  } else {
    const best = Math.max(...(speeds as number[]));
    analysed.forEach(r => { if (r.velocity.status === 'measured') r.velocity.lossVsBestPct = best > 0 ? ((best - r.velocity.meanConcentricMps) / best) * 100 : 0; });
    const last = speeds[speeds.length - 1]!;
    velocity = { status: 'measured', bestMeanMps: best, lastMeanMps: last, lossPct: best > 0 ? ((best - last) / best) * 100 : 0, reason: null };
  }

  const checks: SetCheck[] = perRepChecks.map(id => aggregate(id, ctx, analysed, id === 'torsoLean' && adaptedLean));
  // Lowering-time consistency across the set.
  if (analysed.length < TEMPO_CONSISTENCY_MIN_REPS) checks.push(withheldCheck('tempoConsistency', 'too_few_reps'));
  else {
    const cv = coefficientOfVariation(analysed.map(r => r.eccentricS));
    const graded = grade(cv, TEMPO_CONSISTENCY_MAX_CV, 2 * TEMPO_CONSISTENCY_MAX_CV);
    checks.push({ id: 'tempoConsistency', status: graded.status, confidence: checkConfidence('tempoConsistency', ctx, analysed),
      reps: analysed.map(r => r.index), min: cv, max: cv, reason: null, adaptedByProportions: false });
  }
  if (velocity.status === 'withheld' || analysed.length < 2) {
    checks.push(withheldCheck('velocityLoss', velocity.status === 'withheld' ? velocity.reason : 'too_few_reps'));
  } else {
    const graded = grade(velocity.lossPct, VELOCITY_LOSS_WARN_PCT, VELOCITY_LOSS_ISSUE_PCT);
    const slow = analysed.filter(r => (r.velocity.lossVsBestPct ?? 0) > VELOCITY_LOSS_WARN_PCT).map(r => r.index);
    checks.push({ id: 'velocityLoss', status: graded.status, confidence: checkConfidence('velocityLoss', ctx, analysed),
      reps: graded.status === 'pass' ? analysed.map(r => r.index) : slow, min: velocity.lossPct, max: velocity.lossPct, reason: null,
      adaptedByProportions: false });
  }

  let leanEnvelope: LiftSetAnalysis['leanEnvelope'] = null;
  if (exercise === 'squat') {
    const thighs = analysed.map(r => r.measures.bottomThighAngleDeg).filter((v): v is number => v !== null);
    if (thighs.length && shins.length) {
      const thighFromVertical = 90 - median(thighs); const shin = median(shins);
      const expectedDeg = expectedSquatLeanDeg(props, thighFromVertical, shin);
      leanEnvelope = {
        expectedDeg, maxDeg: expectedDeg + TORSO_LEAN_TOLERANCE_DEG,
        referenceMaxDeg: expectedSquatLeanDeg(reference, thighFromVertical, shin) + TORSO_LEAN_TOLERANCE_DEG,
      };
    }
  }

  return {
    ...base, abstained: null, reps: analysed, checks,
    bar: { source: barUsable ? barSource : null, pathScored, coverage: trackCoverage, track: barUsable ? track : [], segments: barUsable ? splitBarPath(track, reps) : [] },
    velocity, leanEnvelope,
  };
}

/** Helper for tests and callers: the per-lift spec facts that matter outside this module. */
export function exerciseFamily(exercise: ExerciseKind): Family {
  return SPECS[exercise].family;
}
