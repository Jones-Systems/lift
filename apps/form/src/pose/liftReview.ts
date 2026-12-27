// Deterministic lift analysis from a side-view landmark series (and bar positions when tracked):
// camera-setup checks, rep segmentation with phase timing, per-rep joint angles and bar metrics, and
// pass / warn / issue checks. Every result is computed by the rules below; nothing is generated or
// inferred by a model. Anything that cannot be measured honestly is withheld with its reason.
// Side view only: back rounding, knees from the front and left–right differences are not assessed.
import {
  barCoverage, measureRepBar, measureRepVelocity, metresPerFrameHeight, smoothBarTrack, splitBarPath, type RepBarContext,
} from './barPath';
import {
  allSeen, angleAboveLevel, angleAt, angleFromVertical, coefficientOfVariation, coverage, distance, fillGaps, median,
  midpoint, point, seen, smooth, weakest, type Point,
} from './geometry';
import {
  BAR_CONFIDENCE_GATE, BAR_REP_MAX_GAP_S, FRONT_MIN_SHOULDER_TO_TORSO, PRE_SET,
  BAR_COVERAGE_GATE, BAR_MIDFOOT_ISSUE_SHARE_OF_HEIGHT, BAR_MIDFOOT_WARN_SHARE_OF_HEIGHT, BENCH_TOWARD_FEET_MAX_SHARE_OF_TRAVEL,
  DEPTH_PASS_MAX_THIGH_ABOVE_LEVEL_DEG, DEPTH_WARN_MAX_THIGH_ABOVE_LEVEL_DEG, FRAME_EDGE_MARGIN, HEEL_RISE_ISSUE_SHARE_OF_SHIN,
  HEEL_RISE_WARN_SHARE_OF_SHIN, HIGH_CONFIDENCE_COVERAGE, HIGH_CONFIDENCE_JOINT, HINGE_ISSUE_FACTOR, HINGE_KNEE_TO_HIP_MAX,
  HIPS_FIRST_ASCENT_WINDOW, HIPS_FIRST_ISSUE_DEG, HIPS_FIRST_LOOKBACK_S, HIPS_FIRST_LEAN_INCREASE_DEG, JOINT_CONFIDENCE_GATE, LOCKOUT_ELBOW_MIN_DEG,
  LOCKOUT_HIP_MIN_DEG, LOCKOUT_ISSUE_SHORTFALL_DEG, LOCKOUT_KNEE_MIN_DEG, LOCKOUT_WINDOW_S, MAX_EDGE_FRAME_SHARE,
  MIDFOOT_AHEAD_OF_ANKLE_SHARE_OF_HEIGHT, MIDFOOT_AHEAD_OF_ANKLE_SHARE_OF_LEG, MIN_BODY_SHARE_OF_FRAME, MIN_CLIP_SECONDS,
  MIN_TRACKED_FRAME_SHARE, NOSE_TO_ANKLE_SHARE_OF_HEIGHT, PHASE_MOTION_SPEED_SHARE, PRESS_DEPTH_MAX_SHARE_OF_ARM,
  PROPORTION_FEMUR_TO_TIBIA_RANGE, PROPORTION_TORSO_TO_LEG_RANGE, REFERENCE_FEMUR_TO_TIBIA, REFERENCE_TORSO_TO_LEG,
  REP_COMPLETION_BAND, REP_DOWN_SHARE, REP_FRAME_COVERAGE_GATE, REP_MIN_PHASE_S, REP_MIN_TRAVEL_SHARE_OF_TORSO, REP_PLATEAU_SHARE, REP_SMOOTHING_FRAMES, REP_START_END_SHARE,
  REP_START_WINDOW_S, REP_TIMING_GAP_S, REP_TURN_TOLERANCE_S, REP_UP_SHARE, SIDE_MAX_SHOULDER_TO_TORSO, TEMPO_CONSISTENCY_MAX_CV, TEMPO_CONSISTENCY_MIN_REPS,
  TEMPO_ISSUE_SHARE_OF_MIN, TEMPO_TARGETS, TORSO_LEAN_ISSUE_EXTRA_DEG, TORSO_LEAN_TOLERANCE_DEG, VELOCITY_LOSS_ISSUE_PCT,
  VELOCITY_LOSS_WARN_PCT,
} from './thresholds';
import type {
  BarSource, BarTrackPoint, BodyProportionsInput, CameraView, CaptureProtocol, CheckId, CheckStatus, ExerciseKind, Joint, Landmark,
  LiftSetAnalysis, PlateCalibration, PoseFrame, PreSetBodyPart, PreSetDecision, PreSetFrame, PreSetIssue, PreSetMeasurement,
  PreSetSetup, PreSetSetupOptions, PreSetUncertainty,
  ProportionSource, Rep, RepAnalysis, RepCheck, RepCountAssessment, RepMeasures, RepStart, RepTimeRange, RepTiming,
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
    case 'heelLift': return [c.ankle];
    case 'lockout': return SPECS[exercise].family === 'press' ? armJoints(c) : SPECS[exercise].family === 'hinge' ? legJoints(c) : [c.hip, c.knee, c.ankle];
    case 'pressDepth': return armJoints(c);
    default: return [];
  }
}

/** The side whose chain for this lift is seen best across the clip. */
export function nearSideOfClip(frames: readonly PoseFrame[], exercise: ExerciseKind = 'squat'): Side {
  const score = (side: Side) => frames.reduce((sum, frame) => sum + weakest(frame, sideJoints(exercise, chainOf(side))), 0);
  return score('left') >= score('right') ? 'left' : 'right';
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
  if (coverage(frames, joints) < MIN_TRACKED_FRAME_SHARE) issues.push('hard_to_see');
  const edge = frames.filter(frame => [...joints, 'nose' as Joint].some(joint => {
    const l = frame.joints[joint];
    return l && l.confidence >= JOINT_CONFIDENCE_GATE && atFrameEdge(l);
  })).length;
  if (edge > frames.length * MAX_EDGE_FRAME_SHARE) issues.push('body_cut_off');
  const widths = frames.map(frame => widthToTorso(joint => seen(frame, joint), chain, SHOULDERS));
  if (median(widths) > SIDE_MAX_SHOULDER_TO_TORSO) issues.push('not_side_on');
  const extents = frames.map(frame => {
    const nose = seen(frame, 'nose'); const ankle = seen(frame, chain.ankle);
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
function preSetJoint(frame: PoseFrame, joint: Joint): Visibility {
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
function sideVote(frame: PoseFrame): Side | null {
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
  const width = median(SIDES.map(side => widthToTorso(joint, chainOf(side), SHOULDERS)));
  if (needed === 'side') {
    // For leg measurements the pelvis can corroborate a profile while the shoulders turn.
    const hips = family === 'press' ? Number.NaN : median(SIDES.map(side => widthToTorso(joint, chainOf(side), HIPS)));
    if (width <= SIDE_MAX_SHOULDER_TO_TORSO || hips <= SIDE_MAX_SHOULDER_TO_TORSO) return 'aligned';
    return Number.isFinite(width) ? 'wrong' : 'unknown';
  }
  if (width <= SIDE_MAX_SHOULDER_TO_TORSO) return 'wrong';
  if (width >= FRONT_MIN_SHOULDER_TO_TORSO) {
    if (observedPoint(frame, 'nose')) return needed === 'front' ? 'aligned' : 'wrong';
  }
  // The middle band can be yaw or body proportions. It can't verify a three-quarter view.
  return 'unknown';
}

function checkPreSet(frames: readonly PreSetFrame[], exercise: ExerciseKind, { view = 'side', footPoints = false }: PreSetSetupOptions): PreSetSetup {
  const measures = measuredInSetup(exercise);
  const withMeasures = (core: PreSetDecision, measure: (needs: SetupNeeds, id: string) => PreSetDecision): PreSetSetup => ({
    ...core,
    measurements: Object.fromEntries(Object.entries(measures).map(([id, needs]) => [id, measure(needs, id)])),
  });
  const unavailable = (reason: PreSetUncertainty): PreSetSetup => {
    const decision = { status: 'cant_tell', reasons: [reason] } as const;
    return withMeasures(decision, () => decision);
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
    // In a long gap the unobserved time earns no vote, even if both endpoint samples agree.
    const half = PRE_SET.maxSampleSpanS / 2;
    const from = i > 0 ? (recent[i - 1]!.frame.t + frame.t) / 2 : frame.t;
    const to = i + 1 < recent.length ? (frame.t + recent[i + 1]!.frame.t) / 2 : frame.t;
    const weight = Math.max(0, Math.min(to, frame.t + half) - Math.max(start, from, frame.t - half));
    const hasPose = anchors.filter(joint => observedPoint(frame, joint)).length >= PRE_SET.minObservedJoints;
    const small = (side: Side) => {
      const chainPoints = sideJoints(exercise, chainOf(side)).map(joint => observedPoint(frame, joint));
      return chainPoints.every(p => p !== null) && chainPoints.slice(1).reduce((length, p, i) => length + distance(chainPoints[i]!, p!), 0)
        < PRE_SET.minChainFrameHeight[family];
    };
    return { frame, bar, weight, hasPose, small, side: sideVote(frame), plate: preSetBar(sample), view: viewEvidence(frame, view, family) };
  });

  function sustained(votes: readonly boolean[], share: number = PRE_SET.issueTimeShare): boolean {
    const seconds = votes.reduce((sum, vote, i) => vote ? sum + samples[i]!.weight : sum, 0);
    return seconds >= span * share;
  }
  const nearSide = view === 'side' ? SIDES.find(side => sustained(samples.map(s => s.side === side))) : undefined;
  const sides = nearSide ? [nearSide] : SIDES;
  const barAvailable = recent.some(({ bar }) => bar !== null);

  function decide(needs: SetupNeeds, checkView: boolean): PreSetDecision {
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
    const [issue, ...others] = issues;
    if (issue) return { status: 'not_ready', reasons: [issue, ...others] };

    const jointsReady = evidence.map(s => s.visibility.every(v => v === 'seen'));
    const ready = evidence.map((s, i) => (!checkView || s.view === 'aligned') && (!needs.bar || s.plate === 'seen')
      && !s.tooClose && !s.tooFar && jointsReady[i]);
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

  return withMeasures(decide({ parts: coreParts }, true), (needs, id) => decide(needs, id !== 'rep_count'));
}

// Rep segmentation ---------------------------------------------------------------------------

type Signal = { t: number[]; y: number[]; breaks?: number[] };

function landmarkSignal(frames: readonly PoseFrame[], joint: Joint): Signal | null {
  if (coverage(frames, [joint]) < MIN_TRACKED_FRAME_SHARE) return null;
  const raw = frames.map(frame => seen(frame, joint)?.y ?? Number.NaN);
  return { t: frames.map(f => f.t), y: smooth(fillGaps(raw), REP_SMOOTHING_FRAMES) };
}

function barSignal(track: readonly SmoothedBarPoint[]): Signal | null {
  if (barCoverage(track) < BAR_COVERAGE_GATE) return null;
  // The bridge can omit occluded frames entirely.
  // Predicted and rejected samples cannot extend the last actual sighting.
  const kept: SmoothedBarPoint[] = [];
  const breaks: number[] = [];
  let measuredCount = 0;
  for (const point of track) {
    const previous = kept[measuredCount - 1];
    if (previous && point.t - previous.t > BAR_REP_MAX_GAP_S + 1e-6) {
      kept.length = measuredCount;
      if (point.status !== 'measured') continue;
      breaks.push(measuredCount);
    }
    if (point.status !== 'gap') kept.push(point);
    if (point.status === 'measured') measuredCount = kept.length;
  }
  return { t: kept.map(p => p.t), y: kept.map(p => p.y), breaks };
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
 * where the speed crosses PHASE_MOTION_SPEED_SHARE of each phase's peak.
 */
export function segmentReps(signal: Signal, preferred: RepStart, minTravel: number): Rep[] {
  const { t, y } = signal;
  if (t.length < 3) return [];
  const top = Math.min(...y); const bottom = Math.max(...y); const travel = bottom - top;
  if (!(travel >= minTravel) || !(travel > 0)) return [];
  const startLevel = median(y.filter((_, i) => t[i]! <= t[0]! + REP_START_WINDOW_S));
  const startShare = (startLevel - top) / travel;
  const start: RepStart = startShare <= REP_START_END_SHARE ? 'top' : startShare >= 1 - REP_START_END_SHARE ? 'bottom' : preferred;
  const excursion = y.map(v => (start === 'top' ? (v - top) / travel : (bottom - v) / travel));
  if (!signal.breaks?.length) return segmentRun(t, excursion, start);

  // Keep the set's direction and range. Never compute speeds or phase bounds
  // across a loss, and skip a partial return until we see the bar at rest.
  const reps: Rep[] = [];
  let from = 0;
  for (const end of [...signal.breaks, t.length]) {
    for (const rep of segmentRun(t.slice(from, end), excursion.slice(from, end), start)) {
      reps.push({ ...rep, index: reps.length });
    }
    from = end;
  }
  return reps;
}

function segmentRun(t: number[], excursion: number[], start: RepStart): Rep[] {
  // Rate of excursion: positive while moving away from the resting position.
  const rate = excursion.map((_, i) => {
    const a = Math.max(0, i - 1); const b = Math.min(excursion.length - 1, i + 1);
    return b > a ? (excursion[b]! - excursion[a]!) / (t[b]! - t[a]!) : 0;
  });
  const raw: { from: number; turn: number; to: number }[] = [];
  let out = false; let lastRest = -1; let from = 0; let turn = 0;
  excursion.forEach((e, i) => {
    if (!out) {
      if (e <= REP_UP_SHARE) lastRest = i;
      else if (lastRest >= 0 && e >= REP_DOWN_SHARE) { out = true; from = lastRest; turn = i; }
    } else {
      if (e > excursion[turn]!) turn = i;
      if (e <= REP_UP_SHARE) { raw.push({ from, turn, to: i }); out = false; lastRest = i; }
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
    // Use the beginning of a hold, not a later sample at the same height.
    let arrival = r.turn;
    while (arrival > r.from && excursion[arrival - 1]! >= excursion[r.turn]! * (1 - REP_PLATEAU_SHARE)) arrival -= 1;
    const turnT = Math.min(t[r.turn]!, Math.max(t[arrival]!, outward.endT));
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
    const s = seen(frame, chain.shoulder); const h = seen(frame, chain.hip);
    return s && h ? distance(s, h) : Number.NaN;
  }));
}

// A deadlift tap can follow a stationary object. Only use the shoulder
// instead if we observed the bar throughout the clip. A short fragment
// before or after a loss cannot establish that the bar stayed still.
function stationaryDeadlift(signal: Signal, frames: readonly PoseFrame[], minTravel: number): boolean {
  if (!signal.t.length || !frames.length || signal.breaks?.length) return false;
  const last = signal.t.length - 1;
  return signal.t[0]! - frames[0]!.t <= BAR_REP_MAX_GAP_S
    && frames[frames.length - 1]!.t - signal.t[last]! <= BAR_REP_MAX_GAP_S
    && Math.max(...signal.y) - Math.min(...signal.y) < minTravel;
}

function segmentLift(frames: readonly PoseFrame[], exercise: ExerciseKind, chain: Chain, track?: readonly SmoothedBarPoint[] | null) {
  const spec = SPECS[exercise];
  const minTravel = REP_MIN_TRAVEL_SHARE_OF_TORSO * torsoLength(frames, chain);
  const bar = track && barSignal(track);
  const stationary = exercise === 'deadlift' && bar && stationaryDeadlift(bar, frames, minTravel);
  const tracked = !!bar && !stationary;
  const signal = tracked ? bar : landmarkSignal(frames, chain[spec.signal]);
  const reps = signal ? segmentReps(signal, spec.start, minTravel) : null;
  // A top-first hinge with an unmoving plate is not evidence of a pull from the floor.
  if (stationary && reps?.[0]?.start === 'top') return { tracked, reps: [] };
  return { tracked, reps };
}

/**
 * Reps for a lift. Uses the bar track when it is given and seen well enough, otherwise the lift's
 * landmark (hips for squats, shoulders for hinges, wrists for presses). Returns null when that cannot
 * be followed in enough frames; [] when it never travels far enough to be a rep.
 */
export function findReps(
  frames: readonly PoseFrame[], exercise: ExerciseKind, options: { bar?: readonly SmoothedBarPoint[] | null } = {},
): Rep[] | null {
  const chain = chainOf(nearSideOfClip(frames, exercise));
  return segmentLift(frames, exercise, chain, options.bar).reps;
}

type Edge = { time: number; error: number; entry: number; near: number };

/** Locate the observed plateau independently of the count filter. Each search
 * spans only the rests either side of one provisional turn. Never bridge an
 * unseen transition with predicted, interpolated or out-of-order samples. */
function repTiming(points: readonly { t: number; y: number }[], reps: Rep[]): (RepTiming | null)[] {
  const t = points.map(p => p.t);
  const variation = restVariation(points);
  const y = points.map(p => reps[0]?.start === 'top' ? p.y : -p.y);
  if (t.some((v, i) => !Number.isFinite(v) || !Number.isFinite(y[i]) || v < 0 || (i && v <= t[i - 1]!))) {
    return reps.map(() => null);
  }
  let cursor = 0;
  const pivots = reps.map(rep => {
    while (cursor < t.length && t[cursor]! < rep.turnT) cursor += 1;
    return cursor;
  });
  return pivots.map((pivot, index) => {
    if (pivot >= t.length) return null;
    let left = pivot; let right = pivot;
    for (let j = pivot - 1; j > (pivots[index - 1] ?? -1); j -= 1) if (y[j]! < y[left]!) left = j;
    for (let j = pivot + 1; j < (pivots[index + 1] ?? t.length); j += 1) if (y[j]! < y[right]!) right = j;
    let peak = left;
    for (let j = left; j <= right; j += 1) if (y[j]! > y[peak]!) peak = j;
    const travel = y[peak]! - Math.max(y[left]!, y[right]!);
    if (!(travel > 0) || pivot <= left || pivot >= right || y[pivot]! < y[peak]! - (1 - REP_DOWN_SHARE) * travel) return null;
    const band = REP_PLATEAU_SHARE * travel;

    // For a phase boundary, bracket the inner crossing with its two actual
    // frames. Allow another band transit for deceleration near rest.
    function edge(from: number, to: number): Edge {
      const step = Math.sign(to - from);
      let entry = from;
      while (Math.abs(y[entry]! - y[to]!) > band) entry += step;
      let near = entry;
      while (Math.abs(y[near]! - y[to]!) > band / 4) near += step;
      const before = t[near - step]!;
      const spread = Math.abs(t[near]! - t[entry]!);
      return { entry, near, time: (t[near]! + before + step * spread) / 2, error: (Math.abs(t[near]! - before) + spread) / 2 };
    }
    const arrival = edge(left, peak); const departure = edge(right, peak);
    if (arrival.time > departure.time) arrival.time = departure.time = (arrival.time + departure.time) / 2;

    // Reject competing approaches before reporting a narrow turn interval.
    // Require the first observed endpoint in the interval.
    let approach = arrival.entry; let high = y[left]!;
    for (let j = left + 1; j <= peak; j += 1) {
      high = Math.max(high, y[j]!);
      if (high < y[peak]! - travel * REP_COMPLETION_BAND) continue;
      approach = Math.min(approach, j);
      if (high - y[j]! > band || t[j]! - t[j - 1]! > REP_TIMING_GAP_S) return null;
    }
    if (t[arrival.entry]! - t[approach]! > 2 * REP_TURN_TOLERANCE_S ||
      t[arrival.near]! - t[arrival.entry]! > REP_TURN_TOLERANCE_S) return null;
    let near = arrival.entry;
    while (near < peak && y[near]! < y[peak]! - band / 2) near += 1;
    // Ignore later fluctuations no bigger than observed sensor jitter.
    let endpoint = arrival.near;
    while (endpoint < peak && y[peak]! - y[endpoint]! > variation) endpoint += 1;
    if (t[endpoint]! > t[near]! + REP_TURN_TOLERANCE_S) return null;
    const turn = timeRange(t[near]!, REP_TURN_TOLERANCE_S);
    const start = edge(peak, left); const end = edge(peak, right);
    if (!start.near || end.near === t.length - 1 || y[start.near - 1]! > y[left]! + band ||
      y[end.near + 1]! > y[right]! + band || Math.abs(y[left]! - y[right]!) > band ||
      Math.abs(turn.estimate - arrival.time) > REP_TURN_TOLERANCE_S) return { turn };
    for (let j = start.near + 1; j <= end.near; j += 1) {
      if (t[j]! - t[j - 1]! > REP_TIMING_GAP_S || (j <= peak ? 1 : -1) * (y[j - 1]! - y[j]!) > band) return { turn };
    }
    const away = duration(start, arrival); const back = duration(departure, end); const pause = duration(arrival, departure);
    if (!away || !back || !pause) return { turn };
    return reps[index]!.start === 'top' ? { turn, pause, lifting: back, lowering: away } : { turn, pause, lifting: away, lowering: back };
  });
}

function timeRange(estimate: number, error: number): RepTimeRange {
  return { estimate, lower: Math.max(0, estimate - error), upper: estimate + error };
}

function duration(start: Edge, end: Edge): RepTimeRange | null {
  const error = Math.max(REP_TURN_TOLERANCE_S / 2, start.error + end.error);
  return error > REP_TURN_TOLERANCE_S + 1e-6 ? null
    : timeRange(Math.max(0, end.time - start.time), Math.min(error, REP_TURN_TOLERANCE_S));
}

type CountFailure = Extract<RepCountAssessment, { count: null }>['reason'];

function uncertainCount(reason: CountFailure): RepCountAssessment {
  const cut = reason === 'start_cut' || reason === 'end_cut' || reason === 'hidden_interval';
  return { count: null, source: null, wholeSetSeen: cut ? 'no' : 'not_sure', reason, confidence: 'low', turnaroundsSec: [] };
}

// Check sightings before smoothing or filling holes. An interpolated position
// cannot show whether a whole cycle happened while the camera lost the load.
function coverageLoss(times: readonly number[], frames: readonly PoseFrame[]): CountFailure | null {
  if (!times.length || !frames.length) return 'hidden_interval';
  if (times[0]! - frames[0]!.t > BAR_REP_MAX_GAP_S) return 'start_cut';
  if (frames[frames.length - 1]!.t - times[times.length - 1]! > BAR_REP_MAX_GAP_S) return 'end_cut';
  return times.some((t, i) => i > 0 && t - times[i - 1]! > BAR_REP_MAX_GAP_S + 1e-6) ? 'hidden_interval' : null;
}

function cycleFailure(signal: Signal | null, reps: Rep[], start: RepStart, minTravel: number): CountFailure | null {
  if (!signal || !signal.y.length) return 'no_reps';
  const { y } = signal;
  const top = Math.min(...y); const bottom = Math.max(...y);
  const travel = bottom - top;
  if (!(travel >= minTravel)) return 'no_reps';
  const away = (v: number) => start === 'top' ? v - top : bottom - v;
  if (away(y[0]!) > REP_UP_SHARE * travel) return 'start_cut';
  if (away(y[y.length - 1]!) > REP_UP_SHARE * travel) return 'end_cut';
  return reps.length ? null : 'no_reps';
}

// Each endpoint can vary by the observed spread during the initial rest.
function restVariation(points: readonly { t: number; y: number }[]): number {
  if (!points.length) return 0;
  const start = points[0]!.t;
  const rest = points.filter(p => p.t - start <= REP_START_WINDOW_S).map(p => p.y);
  return 2 * (Math.max(...rest) - Math.min(...rest));
}

// A fast cycle may be missing from the speed estimate. Conversely,
// unequal heights across a gap do not rule out an extra turn.
function hasHiddenCycle(points: readonly { t: number; y: number }[], frames: readonly PoseFrame[], start: RepStart): boolean {
  return gapShapeCanHideCycle(points, frames, start) || speedAllowsExtraCycle(points, frames, start);
}

// Match LiveKinematicsEngine.gapShapeCanHideCycle on raw sightings. Two phases
// can fit in a long gap. Even a shorter one can hide the return between
// cycles if travel reverses without reaching the rest band.
function gapShapeCanHideCycle(points: readonly { t: number; y: number }[], frames: readonly PoseFrame[], start: RepStart): boolean {
  const cycle = 2 * REP_MIN_PHASE_S - 1e-6;
  if (!points.length || points[0]!.t - frames[0]!.t >= cycle
    || frames[frames.length - 1]!.t - points[points.length - 1]!.t >= cycle) return true;
  const y = points.map(p => p.y);
  const low = Math.min(...y); const high = Math.max(...y);
  const travel = high - low; const band = travel * REP_COMPLETION_BAND;
  const distance = (i: number) => start === 'top' ? y[i]! - low : high - y[i]!;
  for (let i = 1; i < points.length; i += 1) {
    const gap = points[i]!.t - points[i - 1]!.t;
    const a = distance(i - 1); const b = distance(i);
    // Preserve continuous travel across the gap. A hidden cycle would
    // return to rest or to roughly the same height.
    if (gap >= cycle && (Math.max(a, b) <= travel * REP_UP_SHARE || Math.abs(a - b) <= band)) return true;
    if (i < 2 || i + 1 >= points.length || Math.min(a, b) <= band || Math.min(a, b) >= travel - band) continue;
    const cadence = Math.max(points[i - 1]!.t - points[i - 2]!.t, points[i + 1]!.t - points[i]!.t);
    if ((gap > REP_MIN_PHASE_S || gap > 1.5 * cadence) && distance(i - 2) > a && distance(i + 1) > b) return true;
  }
  return false;
}

// A missed turn matters only if it changes the number of alternating
// visits to the two ends of the travel. Match LiveKinematicsEngine.
function speedAllowsExtraCycle(points: readonly { t: number; y: number }[], frames: readonly PoseFrame[], start: RepStart): boolean {
  if (!points.length) return true;
  const periods = frames.slice(1).map((f, i) => f.t - frames[i]!.t).filter(dt => dt > 0);
  const step = median(periods);
  if (!(step > 0)) return true;
  const clean = 1.5 * step;
  const y = points.map(p => p.y);
  const low = Math.min(...y); const high = Math.max(...y);
  const travel = high - low;
  const span = travel * (1 - REP_COMPLETION_BAND - REP_PLATEAU_SHARE);
  if (!(span > 0)) return true;

  // Use only runs of at least three consecutive sightings. A 0.4 s
  // cycle can traverse 5 ranges/s unseen among 1.1 s cosine phases
  // sampled at a peak of 1.38 ranges/s. Round that ratio up to 3.75.
  let peak = 0; let previous = -1;
  for (let i = 1; i < points.length; i += 1) {
    const dt = points[i]!.t - points[i - 1]!.t;
    const speed = dt > 0 && dt <= clean ? Math.abs(y[i]! - y[i - 1]!) / dt : -1;
    if (speed >= 0 && previous >= 0) peak = Math.max(peak, previous, speed);
    previous = speed;
  }
  const speed = 3.75 * peak;
  const leg = (a: number, b: number) => Math.max(Math.abs(b - a) / speed,
    Math.abs(b - a) === span ? REP_MIN_PHASE_S : 0);
  // Virtual rest at both clip bounds makes an unseen first or last cycle
  // subject to the same reachability test as a middle cycle.
  const path = [{ t: frames[0]!.t, x: 0 }, ...points.map(p => ({
    t: p.t, x: Math.min(span, Math.max(0, (start === 'top' ? p.y - low : high - p.y) - travel * REP_COMPLETION_BAND)),
  })), { t: frames[frames.length - 1]!.t, x: 0 }];
  const gap = (i: number) => path[i]!.t - path[i - 1]!.t > (i === 1 || i === path.length - 1 ? step / 2 : clean);
  const next = (visits: number) => visits % 2 === 0 ? span : 0;
  // Carry visits across gaps, but each sighting fixes the position
  // and time between them. Unused travel time cannot carry over.
  let observed = 0; let possible = 0;
  for (let i = 1; i < path.length; i += 1) {
    if (gap(i)) {
      if (!(speed > 0)) return true;
      const left = path[i - 1]!; const right = path[i]!;
      let x = left.x; let budget = right.t - left.t + 1e-6;
      // Greedily visit the next end as early as possible while reserving
      // enough time to reach the next actual sighting.
      while (leg(x, next(possible)) + leg(next(possible), right.x) <= budget) {
        budget -= leg(x, next(possible));
        x = next(possible);
        possible += 1;
      }
    }
    if (path[i]!.x === next(observed)) observed += 1;
    if (path[i]!.x === next(possible)) possible += 1;
    possible = Math.max(observed, possible);
  }
  return possible > observed;
}

// Check the complete observed path even if just one event survived.
// Size alone cannot certify a second attempt. Require the same endpoint
// within observed rest variation, capped at the plateau band.
function confirmsRepeatedTravel(points: readonly { t: number; y: number }[], reps: Rep[]): boolean {
  if (!points.length || !reps.length) return false;
  const values = points.map(p => p.y);
  const low = Math.min(...values); const high = Math.max(...values);
  const travel = high - low;
  const uncertainty = Math.min(restVariation(points), travel * REP_PLATEAU_SHARE);
  const top = reps[0]!.start === 'top';
  const single = reps.length === 1;
  const restBand = travel * (single ? REP_UP_SHARE : REP_COMPLETION_BAND);
  let lastRest: number | null = null; let peak = 0; let complete = 0;
  for (const { t, y } of points) {
    const distance = top ? y - low : high - y;
    if (distance <= restBand) {
      // A one-frame joint jump cannot be two observable phases.
      if (lastRest !== null && peak > travel / 2 + uncertainty && (!single || t - lastRest >= 2 * REP_MIN_PHASE_S)) {
        if (!single && travel - peak > uncertainty) return false;
        complete += 1;
      }
      lastRest = t;
      peak = 0;
    } else if (lastRest !== null) peak = Math.max(peak, distance);
  }
  return peak <= travel / 2 + uncertainty && complete === reps.length;
}

/** Decide a whole-set count independently of the provisional cycles used for
 * replay. These are observed movement cycles, not judgments of quality or
 * completion. A return up to 10% short of rest can separate two cycles.
 * Choose one entire timeline. Never patch a gap with a different joint. */
export function assessRepCount(
  frames: readonly PoseFrame[], exercise: ExerciseKind, options: { bar?: readonly SmoothedBarPoint[] | null } = {},
): RepCountAssessment {
  const spec = SPECS[exercise];
  const chain = chainOf(nearSideOfClip(frames, exercise));
  const joint = chain[spec.signal];
  const minTravel = REP_MIN_TRAVEL_SHARE_OF_TORSO * torsoLength(frames, chain);
  const track = options.bar;
  const bar = track?.length ? barSignal(track) : null;
  const body = landmarkSignal(frames, joint);
  const bodyGap = coverageLoss(frames.filter(f => seen(f, joint)).map(f => f.t), frames);
  const barGap = coverageLoss(track?.filter(p => p.status === 'measured').map(p => p.t) ?? [], frames);
  const from = (signal: Signal | null) => signal ? segmentReps(signal, spec.start, minTravel) : [];
  const barReps = from(bar); const bodyReps = from(body);
  const barFailure = barGap ?? cycleFailure(bar, barReps, spec.start, minTravel);
  const bodyFailure = bodyGap ?? cycleFailure(body, bodyReps, spec.start, minTravel);

  if (!barFailure && !bodyFailure && barReps.length !== bodyReps.length) return uncertainCount('disagreement');
  if (!barFailure) {
    const measured = track!.filter(p => p.status === 'measured' && !p.interpolated).map(p => p.observation ?? p);
    if (hasHiddenCycle(measured, frames, barReps[0]!.start)) return uncertainCount('hidden_interval');
    if (!confirmsRepeatedTravel(measured, barReps)) return uncertainCount('incomplete_cycles');
    const agree = !bodyFailure && barReps.every((r, i) => Math.abs(r.turnT - bodyReps[i]!.turnT) <= REP_TURN_TOLERANCE_S);
    return { count: barReps.length, source: 'bar', wholeSetSeen: 'yes', reason: agree ? 'agreement' : 'bar_only',
      confidence: agree ? 'high' : 'medium', turnaroundsSec: barReps.map(r => r.turnT),
      timing: repTiming(measured, barReps) };
  }
  if (!bodyFailure && (!bar || barGap || barFailure === 'no_reps')) {
    const observed = frames.flatMap(frame => {
      const point = seen(frame, joint); const source = frame.joints[joint]?.source;
      return point && (!source || source === 'observed') ? [{ t: frame.t, y: point.y }] : [];
    });
    if (hasHiddenCycle(observed, frames, bodyReps[0]!.start)) return uncertainCount('hidden_interval');
    if (!confirmsRepeatedTravel(observed, bodyReps)) return uncertainCount('incomplete_cycles');
    return { count: bodyReps.length, source: 'body', wholeSetSeen: 'yes', confidence: 'medium',
      reason: !track?.length ? 'body_only' : barGap || !bar ? 'bar_lost' : 'bar_still', turnaroundsSec: bodyReps.map(r => r.turnT),
      // Shoulder event markers can support counting, but do not date a bar turn.
      timing: spec.signal === 'shoulder' ? bodyReps.map(() => null) : repTiming(observed, bodyReps) };
  }
  return uncertainCount(track?.length ? barFailure : bodyFailure ?? 'no_reps');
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

type Ctx = {
  exercise: ExerciseKind;
  frames: readonly PoseFrame[];
  chain: Chain;
  props: ResolvedProportions;
  tempo: TempoTarget;
};

const inSpan = (frames: readonly PoseFrame[], startT: number, endT: number) => frames.filter(f => f.t >= startT && f.t <= endT);
const at = (frame: PoseFrame, joint: Joint) => seen(frame, joint)!;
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
  const early = inSpan(frames, from, windowEnd).filter(f => allSeen(f, [c.shoulder, c.hip]));
  if (early.length < 2) return null;
  return Math.max(0, Math.max(...early.map(lean)) - lean(early[0]!));
}

function measureRep(ctx: Ctx, rep: Rep): RepMeasures & { bottomShinDeg: number | null; bottomThighFromVerticalDeg: number | null } {
  const { chain: c, exercise } = ctx;
  const family = SPECS[exercise].family;
  const frames = inSpan(ctx.frames, rep.startT, rep.endT);
  // Joints seen in too few frames of a rep measure nothing: the frames that are left may miss its deepest point.
  const showing = (joints: Joint[]) => (coverage(frames, joints) < REP_FRAME_COVERAGE_GATE ? [] : frames.filter(f => allSeen(f, joints)));
  const legs = showing(legJoints(c));
  const lower = showing([c.hip, c.knee, c.ankle]);
  const arms = showing(armJoints(c));
  const out: RepMeasures & { bottomShinDeg: number | null; bottomThighFromVerticalDeg: number | null } = {
    minKneeAngleDeg: null, bottomThighAngleDeg: null, bottomTorsoLeanDeg: null, hipsRiseFirstDeg: null,
    heelRiseShareOfShin: null, hingeKneeBendDeg: null, hingeHipBendDeg: null, hingeKneeToHipRatio: null,
    minElbowAngleDeg: null, pressBottomShareOfArm: null, lockoutKneeAngleDeg: null, lockoutHipAngleDeg: null, lockoutElbowAngleDeg: null,
    bottomShinDeg: null, bottomThighFromVerticalDeg: null,
  };
  const top = lockoutFrames(ctx.frames, rep);
  if (family !== 'press') {
    out.lockoutKneeAngleDeg = maxOf(top.filter(f => allSeen(f, [c.hip, c.knee, c.ankle])).map(f => bend(f, c.hip, c.knee, c.ankle)));
    out.lockoutHipAngleDeg = maxOf(top.filter(f => allSeen(f, legJoints(c))).map(f => bend(f, c.shoulder, c.hip, c.knee)));
  } else {
    out.lockoutElbowAngleDeg = maxOf(top.filter(f => allSeen(f, armJoints(c))).map(f => bend(f, c.shoulder, c.elbow, c.wrist)));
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
    out.minKneeAngleDeg = Math.min(...lower.map(f => bend(f, c.hip, c.knee, c.ankle)));
    out.bottomThighAngleDeg = thigh(deepest);
    out.bottomThighFromVerticalDeg = angleFromVertical(at(deepest, c.knee), at(deepest, c.hip));
    out.bottomShinDeg = angleFromVertical(at(deepest, c.ankle), at(deepest, c.knee));
    if (allSeen(deepest, [c.shoulder])) out.bottomTorsoLeanDeg = angleFromVertical(at(deepest, c.hip), at(deepest, c.shoulder));
  }
  if (exercise === 'squat' || exercise === 'deadlift') out.hipsRiseFirstDeg = hipsRiseFirst(ctx.frames, rep, c);
  if (family === 'hinge' && legs.length) {
    let best = { hip: -Infinity, knee: 0 };
    for (const f of legs) {
      const hip = 180 - bend(f, c.shoulder, c.hip, c.knee);
      const knee = 180 - bend(f, c.hip, c.knee, c.ankle);
      if (hip > best.hip) best = { hip, knee };
    }
    out.hingeHipBendDeg = best.hip; out.hingeKneeBendDeg = best.knee;
    out.hingeKneeToHipRatio = best.hip > 0 ? best.knee / best.hip : null;
  }
  if (family === 'squat') out.heelRiseShareOfShin = heelRise(ctx.frames, frames, rep, c);
  return out;
}

/** Highest rise of the heel (ankle when heels are not seen) over the rep, as a share of shin length. */
function heelRise(all: readonly PoseFrame[], frames: readonly PoseFrame[], rep: Rep, c: Chain): number | null {
  const heelSeen = coverage(frames, [c.heel]) >= REP_FRAME_COVERAGE_GATE;
  const joint = heelSeen ? c.heel : c.ankle;
  const before = inSpan(all, rep.startT - LOCKOUT_WINDOW_S, rep.startT).map(f => seen(f, joint)?.y ?? Number.NaN);
  const base = median(before.length ? before : [seen(frames[0]!, joint)?.y ?? Number.NaN]);
  const shin = median(frames.map(f => {
    const k = seen(f, c.knee); const a = seen(f, c.ankle);
    return k && a ? distance(k, a) : Number.NaN;
  }));
  const highest = minOf(frames.map(f => seen(f, joint)?.y ?? Number.NaN).filter(Number.isFinite));
  if (!Number.isFinite(base) || !Number.isFinite(shin) || shin <= 0 || highest === null) return null;
  return Math.max(0, (base - highest) / shin);
}

// Checks -------------------------------------------------------------------------------------

type Graded = { status: Exclude<CheckStatus, 'withheld'>; value: number };
const grade = (value: number, warnAbove: number, issueAbove: number): Graded =>
  ({ status: value > issueAbove ? 'issue' : value > warnAbove ? 'warn' : 'pass', value });
const gradeBelow = (value: number, warnBelow: number, issueBelow: number): Graded =>
  ({ status: value < issueBelow ? 'issue' : value < warnBelow ? 'warn' : 'pass', value });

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
    case 'depth':
      return m.bottomThighAngleDeg === null ? 'joints_not_seen'
        : grade(m.bottomThighAngleDeg, DEPTH_PASS_MAX_THIGH_ABOVE_LEVEL_DEG, DEPTH_WARN_MAX_THIGH_ABOVE_LEVEL_DEG);
    case 'eccentricTempo': {
      const target = ctx.tempo;
      if (!target) return 'no_reps';
      return gradeBelow(input.rep.eccentricS, target.eccentricMinS, target.eccentricMinS * TEMPO_ISSUE_SHARE_OF_MIN);
    }
    case 'torsoLean': {
      const limit = leanLimit(ctx.props, m);
      if (limit === null || m.bottomTorsoLeanDeg === null) return 'joints_not_seen';
      return grade(m.bottomTorsoLeanDeg - limit, 0, TORSO_LEAN_ISSUE_EXTRA_DEG);
    }
    case 'hipsFirst':
      return m.hipsRiseFirstDeg === null ? 'joints_not_seen' : grade(m.hipsRiseFirstDeg, HIPS_FIRST_LEAN_INCREASE_DEG, HIPS_FIRST_ISSUE_DEG);
    case 'heelLift':
      return m.heelRiseShareOfShin === null ? 'joints_not_seen'
        : grade(m.heelRiseShareOfShin, HEEL_RISE_WARN_SHARE_OF_SHIN, HEEL_RISE_ISSUE_SHARE_OF_SHIN);
    case 'lockout': {
      const family = SPECS[exercise].family;
      const pairs: [number | null, number][] = family === 'press' ? [[m.lockoutElbowAngleDeg, LOCKOUT_ELBOW_MIN_DEG]]
        : family === 'hinge' ? [[m.lockoutKneeAngleDeg, LOCKOUT_KNEE_MIN_DEG], [m.lockoutHipAngleDeg, LOCKOUT_HIP_MIN_DEG]]
          : [[m.lockoutKneeAngleDeg, LOCKOUT_KNEE_MIN_DEG]];
      if (pairs.some(([v]) => v === null)) return 'joints_not_seen';
      const shortfall = Math.max(...pairs.map(([v, min]) => min - v!));
      return grade(shortfall, 0, LOCKOUT_ISSUE_SHORTFALL_DEG);
    }
    case 'barOverMidfoot': {
      const offset = input.bar?.midfootOffsetMaxShareOfHeight ?? null;
      if (offset === null) return 'bar_not_seen';
      return { ...grade(Math.abs(offset), BAR_MIDFOOT_WARN_SHARE_OF_HEIGHT, BAR_MIDFOOT_ISSUE_SHARE_OF_HEIGHT), value: offset };
    }
    case 'hingeKnees': {
      if (m.hingeKneeToHipRatio === null) return 'joints_not_seen';
      const max = HINGE_KNEE_TO_HIP_MAX[exercise === 'rdl' ? 'rdl' : 'deadlift'];
      return grade(m.hingeKneeToHipRatio, max, max * HINGE_ISSUE_FACTOR);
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
      const lockout = input.bar.midfootOffsetTurnShareOfHeight;
      if (lockout === null) return 'bar_not_seen';
      return { ...grade(Math.abs(lockout), BAR_MIDFOOT_WARN_SHARE_OF_HEIGHT, BAR_MIDFOOT_ISSUE_SHARE_OF_HEIGHT), value: lockout };
    }
    default:
      return 'no_reps';
  }
}

const STATUS_ORDER: Record<CheckStatus, number> = { pass: 0, warn: 1, issue: 2, withheld: 3 };

/** Confidence of a check from its joints' coverage and strength across the reps. */
function checkConfidence(id: CheckId, ctx: Ctx, reps: readonly RepAnalysis[]): 'high' | 'medium' {
  const joints = checkJoints(id, ctx.exercise, ctx.chain);
  const required = joints.length ? joints : sideJoints(ctx.exercise, ctx.chain);
  const spans = reps.map(rep => inSpan(ctx.frames, rep.startT, rep.endT));
  const minCoverage = Math.min(...spans.map(frames => coverage(frames, required)));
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
  const flagged = reps.filter((_, i) => results[i]!.status !== 'pass').map(r => r.index);
  const values = results.map(r => r.value).filter((v): v is number => v !== null);
  return {
    id, status: worst as 'pass' | 'warn' | 'issue', confidence: checkConfidence(id, ctx, reps),
    reps: worst === 'pass' ? reps.map(r => r.index) : flagged,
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
};

function nominalFps(frames: readonly PoseFrame[]): number {
  const steps = frames.slice(1).map((f, i) => f.t - frames[i]!.t).filter(dt => dt > 0);
  const step = median(steps);
  return Number.isFinite(step) && step > 0 ? Math.round(1 / step) : 0;
}

/** Image direction (+1 right, −1 left) the lifter faces, or the head points for a bench press. */
function facingOf(frames: readonly PoseFrame[], exercise: ExerciseKind, c: Chain): 1 | -1 {
  const sign = (pairs: [Joint, Joint]) => median(frames.map(f => {
    const a = seen(f, pairs[0]); const b = seen(f, pairs[1]);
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
    const nose = seen(f, 'nose'); const ankle = seen(f, c.ankle);
    return nose && ankle ? (ankle.y - nose.y) / NOSE_TO_ANKLE_SHARE_OF_HEIGHT : Number.NaN;
  }).filter(Number.isFinite);
  return reach.length ? Math.max(...reach) : null;
}

/** Mid-foot x in frame heights: between heel and toe when seen, else ahead of the ankle; null if unseen. */
function midfootOf(frames: readonly PoseFrame[], exercise: ExerciseKind, c: Chain, facing: 1 | -1, stature: number | null): number | null {
  if (exercise === 'bench_press') return null;
  const feet = frames.map(f => {
    const heel = seen(f, c.heel); const toe = seen(f, c.toe);
    return heel && toe ? midpoint(heel, toe).x : Number.NaN;
  });
  if (coverage(frames, [c.heel, c.toe]) >= MIN_TRACKED_FRAME_SHARE) return median(feet);
  const ankle = median(frames.map(f => seen(f, c.ankle)?.x ?? Number.NaN));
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

function emptyAnalysis(base: Omit<LiftSetAnalysis, 'reps' | 'checks' | 'abstained' | 'bar' | 'velocity' | 'leanEnvelope'>,
  reason: WithheldReason): LiftSetAnalysis {
  return {
    ...base, abstained: reason, reps: [], checks: LIFT_CHECKS[base.exercise].map(id => withheldCheck(id, reason)),
    bar: { source: null, coverage: 0, track: [], segments: [] },
    velocity: { status: 'withheld', bestMeanMps: null, lastMeanMps: null, lossPct: null, reason },
    leanEnvelope: null,
  };
}

/** Analyse one set. Frames (and bar points) must be in time order. */
export function analyzeLiftSet(input: LiftSetInput): LiftSetAnalysis {
  const { exercise, frames } = input;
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
    countAssessment: uncertainCount('setup'),
    coverage: coverage(frames, sideJoints(exercise, chain)),
    calibration: { calibrated: metres !== null, metresPerFrameHeight: metres },
    proportions: { ...props },
    tempoTarget: tempo,
  };
  if (protocol.view !== 'side' || setup.includes('not_side_on')) return emptyAnalysis(base, 'camera_angle');
  if (setup.length) return emptyAnalysis(base, 'setup');
  if (base.coverage < MIN_TRACKED_FRAME_SHARE) return emptyAnalysis(base, 'joints_not_seen');

  const aspectRatio = frames[0]!.aspectRatio;
  const tracked = input.bar && input.bar.length ? input.bar : null;
  const barSource: BarSource | null = tracked ? 'tracker' : spec.barProxy ? 'pose_proxy' : null;
  const rawBar = tracked ?? (barSource ? barTrackFromPose(frames, exercise) : []);
  const track = rawBar.length ? smoothBarTrack(rawBar, { aspectRatio }) : [];
  const trackCoverage = barCoverage(track);
  base.countAssessment = assessRepCount(frames, exercise, { bar: tracked ? track : null });
  const { reps, tracked: countedFromBar } = segmentLift(frames, exercise, chain, tracked ? track : null);
  const barUsable = barSource === 'tracker' ? countedFromBar : track.length > 0 && trackCoverage >= BAR_COVERAGE_GATE;

  if (reps === null) return emptyAnalysis(base, 'joints_not_seen');
  if (reps.length === 0) return emptyAnalysis(base, 'no_reps');

  const ctx: Ctx = { exercise, frames, chain, props, tempo };
  const stature = statureOf(frames, exercise, chain);
  const midfoot = midfootOf(frames, exercise, chain, facing, stature);
  const barCtx: RepBarContext = {
    aspectRatio, source: barSource ?? 'pose_proxy', stature, midfootX: midfoot === null ? null : () => midfoot,
    forward: facing, metresPerFrameHeight: metres,
  };
  const reference: ResolvedProportions = resolveProportions(null);
  const perRepChecks = spec.checks.filter(id => id !== 'eccentricTempo' || tempo !== null);
  let adaptedLean = false;
  const shins: number[] = [];

  const analysed: RepAnalysis[] = reps.map(rep => {
    const repFrames = inSpan(frames, rep.startT, rep.endT);
    const measures = measureRep(ctx, rep);
    const bar = barUsable ? measureRepBar(track, rep, barCtx) : null;
    const velocity = barUsable ? measureRepVelocity(track, rep, aspectRatio, metres)
      : { status: 'withheld' as const, meanConcentricMps: null, peakConcentricMps: null, stickingSlowdown: null, lossVsBestPct: null,
        reason: (metres === null ? 'not_calibrated' : 'bar_not_seen') as WithheldReason };
    const inputs: RepInputs = { rep, measures, bar };
    const checks: RepCheck[] = perRepChecks.map(id => {
      const joints = checkJoints(id, exercise, chain);
      if (joints.length && coverage(repFrames, joints) < REP_FRAME_COVERAGE_GATE) {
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
    const { bottomShinDeg, bottomThighFromVerticalDeg: _thigh, ...publicMeasures } = measures;
    if (bottomShinDeg !== null) shins.push(bottomShinDeg);
    return { ...rep, coverage: coverage(repFrames, sideJoints(exercise, chain)), measures: publicMeasures, bar, velocity, checks };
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
    bar: { source: barUsable ? barSource : null, coverage: trackCoverage, track: barUsable ? track : [], segments: barUsable ? splitBarPath(track, reps) : [] },
    velocity, leanEnvelope,
  };
}

/** Helper for tests and callers: the per-lift spec facts that matter outside this module. */
export function exerciseFamily(exercise: ExerciseKind): Family {
  return SPECS[exercise].family;
}
