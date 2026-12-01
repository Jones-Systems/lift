// Post-set lift review from a side-view landmark series: reps, a camera-setup check, and up to three
// plain checks. A check needs its joints seen in enough frames of every rep, or it is withheld with the
// reason and no cue. Side view only: back rounding, bar path and knees from the front are not assessed.
import { checkSentence, POSE_COPY } from './copy';
import {
  allSeen, angleAboveLevel, angleAt, angleFromVertical, coverage, distance, fillGaps, median, seen, smooth, weakest,
  type Point,
} from './geometry';
import {
  DEPTH_MAX_THIGH_ABOVE_LEVEL_DEG, FRAME_EDGE_MARGIN, HIGH_CONFIDENCE_COVERAGE, HIGH_CONFIDENCE_JOINT,
  HINGE_KNEE_TO_HIP_MAX, HIPS_FIRST_ASCENT_WINDOW, MAX_EDGE_FRAME_SHARE, HIPS_FIRST_LEAN_INCREASE_DEG, JOINT_CONFIDENCE_GATE,
  MIN_BODY_SHARE_OF_FRAME, MIN_CLIP_SECONDS, MIN_TRACKED_FRAME_SHARE, NOSE_TO_ANKLE_SHARE_OF_HEIGHT,
  REP_DOWN_SHARE, REP_FRAME_COVERAGE_GATE, REP_MIN_TRAVEL_SHARE_OF_TORSO, REP_SMOOTHING_FRAMES, REP_UP_SHARE,
  SIDE_MAX_SHOULDER_TO_TORSO,
} from './thresholds';
import type { CheckId, Joint, LiftCheck, LiftReview, PoseFrame, Rep, ReviewLift, SetupIssue, WithheldReason } from './types';

type Side = 'left' | 'right';
type Chain = { shoulder: Joint; hip: Joint; knee: Joint; ankle: Joint };
const chainOf = (side: Side): Chain => ({
  shoulder: `${side}Shoulder` as Joint, hip: `${side}Hip` as Joint, knee: `${side}Knee` as Joint, ankle: `${side}Ankle` as Joint,
});
const chainJoints = (chain: Chain): Joint[] => [chain.shoulder, chain.hip, chain.knee, chain.ankle];

export const LIFT_CHECKS: Readonly<Record<ReviewLift, readonly CheckId[]>> = Object.freeze({
  squat: ['depth', 'hipsFirst'],
  rdl: ['hingeKnees'],
  deadlift: ['hingeKnees', 'hipsFirst'],
});

/** The side whose shoulder–hip–knee–ankle chain is seen best across the clip. */
export function nearSideOfClip(frames: readonly PoseFrame[]): Side {
  const score = (side: Side) => frames.reduce((sum, frame) => sum + weakest(frame, chainJoints(chainOf(side))), 0);
  return score('left') >= score('right') ? 'left' : 'right';
}

/** Problems with how the clip was filmed. An empty list means it can be reviewed. */
export function checkClipSetup(frames: readonly PoseFrame[]): SetupIssue[] {
  if (frames.length < 2 || frames[frames.length - 1]!.t - frames[0]!.t < MIN_CLIP_SECONDS) return ['too_short'];
  if (frames.some(frame => !Number.isFinite(frame.aspectRatio) || frame.aspectRatio <= 0)) return ['frame_shape_unknown'];
  const issues: SetupIssue[] = [];
  const chain = chainOf(nearSideOfClip(frames));
  const joints = chainJoints(chain);
  if (coverage(frames, joints) < MIN_TRACKED_FRAME_SHARE) issues.push('hard_to_see');
  const edge = frames.filter(frame => [...joints, 'nose' as Joint].some(joint => {
    const l = frame.joints[joint];
    return l && l.confidence >= JOINT_CONFIDENCE_GATE
      && (l.x < FRAME_EDGE_MARGIN || l.x > 1 - FRAME_EDGE_MARGIN || l.y < FRAME_EDGE_MARGIN || l.y > 1 - FRAME_EDGE_MARGIN);
  })).length;
  if (edge > frames.length * MAX_EDGE_FRAME_SHARE) issues.push('body_cut_off');
  const widths = frames.map(frame => {
    const ls = seen(frame, 'leftShoulder'); const rs = seen(frame, 'rightShoulder');
    const s = seen(frame, chain.shoulder); const h = seen(frame, chain.hip);
    return ls && rs && s && h ? distance(ls, rs) / distance(s, h) : Number.NaN;
  });
  if (median(widths) > SIDE_MAX_SHOULDER_TO_TORSO) issues.push('not_side_on');
  const extents = frames.map(frame => {
    const nose = seen(frame, 'nose'); const ankle = seen(frame, chain.ankle);
    return nose && ankle ? (ankle.y - nose.y) / NOSE_TO_ANKLE_SHARE_OF_HEIGHT : Number.NaN;
  }).filter(Number.isFinite);
  if (extents.length && Math.max(...extents) < MIN_BODY_SHARE_OF_FRAME) issues.push('too_far');
  return issues;
}

/**
 * Reps from the vertical travel of the hips (squat) or shoulders (hinges), with hysteresis.
 * Returns null when that joint is not followed in enough frames; [] when it never travels far enough.
 */
export function findReps(frames: readonly PoseFrame[], lift: ReviewLift): Rep[] | null {
  const chain = chainOf(nearSideOfClip(frames));
  const signalJoint = lift === 'squat' ? chain.hip : chain.shoulder;
  if (coverage(frames, [signalJoint]) < MIN_TRACKED_FRAME_SHARE) return null;
  const raw = frames.map(frame => seen(frame, signalJoint)?.y ?? Number.NaN);
  const signal = smooth(fillGaps(raw), REP_SMOOTHING_FRAMES);
  const top = Math.min(...signal); const bottom = Math.max(...signal);
  const torso = median(frames.map(frame => {
    const s = seen(frame, chain.shoulder); const h = seen(frame, chain.hip);
    return s && h ? distance(s, h) : Number.NaN;
  }));
  const travel = bottom - top;
  if (!Number.isFinite(torso) || travel < REP_MIN_TRAVEL_SHARE_OF_TORSO * torso) return [];
  const down = top + REP_DOWN_SHARE * travel; const up = top + REP_UP_SHARE * travel;
  const reps: Rep[] = [];
  let lastUp = 0; let start = -1; let deepest = -1;
  signal.forEach((y, i) => {
    if (start < 0) {
      if (y <= up) lastUp = i;
      else if (y >= down) { start = lastUp; deepest = i; }
    } else {
      if (y > signal[deepest]!) deepest = i;
      if (y <= up) {
        reps.push({ index: reps.length, startT: frames[start]!.t, bottomT: frames[deepest]!.t, endT: frames[i]!.t });
        start = -1; lastUp = i;
      }
    }
  });
  return reps;
}

const CHECK_JOINTS: Record<CheckId, (chain: Chain) => Joint[]> = {
  depth: chain => [chain.hip, chain.knee],
  hipsFirst: chain => [chain.shoulder, chain.hip],
  hingeKnees: chain => chainJoints(chain),
};

type RepVerdict = 'ok' | 'try';

function repFrames(frames: readonly PoseFrame[], rep: Rep) {
  return frames.filter(frame => frame.t >= rep.startT && frame.t <= rep.endT);
}

function measureRep(id: CheckId, lift: ReviewLift, frames: readonly PoseFrame[], rep: Rep, chain: Chain): RepVerdict {
  const joints = CHECK_JOINTS[id](chain);
  const usable = repFrames(frames, rep).filter(frame => allSeen(frame, joints));
  const p = (frame: PoseFrame, joint: Joint) => seen(frame, joint)!;
  if (id === 'depth') {
    const deepest = Math.min(...usable.map(frame => angleAboveLevel(p(frame, chain.knee), p(frame, chain.hip))));
    return deepest > DEPTH_MAX_THIGH_ABOVE_LEVEL_DEG ? 'try' : 'ok';
  }
  if (id === 'hipsFirst') {
    const lean = (frame: PoseFrame) => angleFromVertical(p(frame, chain.hip), p(frame, chain.shoulder));
    const ascent = usable.filter(frame => frame.t >= rep.bottomT);
    if (ascent.length < 2) return 'ok';
    const windowEnd = rep.bottomT + HIPS_FIRST_ASCENT_WINDOW * (rep.endT - rep.bottomT);
    const early = ascent.filter(frame => frame.t <= windowEnd);
    const atBottom = lean(ascent[0]!);
    const increase = Math.max(...early.map(lean)) - atBottom;
    return increase > HIPS_FIRST_LEAN_INCREASE_DEG ? 'try' : 'ok';
  }
  // hingeKnees: at the frame of most hip bend, compare knee bend with hip bend.
  let best = { hip: -Infinity, knee: 0 };
  for (const frame of usable) {
    const pts: Record<keyof Chain, Point> = { shoulder: p(frame, chain.shoulder), hip: p(frame, chain.hip), knee: p(frame, chain.knee), ankle: p(frame, chain.ankle) };
    const hip = 180 - angleAt(pts.shoulder, pts.hip, pts.knee);
    const knee = 180 - angleAt(pts.hip, pts.knee, pts.ankle);
    if (hip > best.hip) best = { hip, knee };
  }
  if (!(best.hip > 0)) return 'ok';
  return best.knee / best.hip > HINGE_KNEE_TO_HIP_MAX[lift === 'rdl' ? 'rdl' : 'deadlift'] ? 'try' : 'ok';
}

function withheld(id: CheckId, reason: WithheldReason): LiftCheck {
  return { id, status: 'withheld', confidence: 'low', seen: checkSentence({ id, status: 'withheld', confidence: 'low', reason }),
    cue: null, reps: [], t: null, reason };
}

function runCheck(id: CheckId, lift: ReviewLift, frames: readonly PoseFrame[], reps: readonly Rep[], chain: Chain): LiftCheck {
  const joints = CHECK_JOINTS[id](chain);
  const repCoverage = reps.map(rep => coverage(repFrames(frames, rep), joints));
  if (repCoverage.some(share => share < REP_FRAME_COVERAGE_GATE)) return withheld(id, 'joints_not_seen');
  const strength = median(reps.flatMap(rep => repFrames(frames, rep).map(frame => weakest(frame, joints))));
  const confidence = Math.min(...repCoverage) >= HIGH_CONFIDENCE_COVERAGE && strength >= HIGH_CONFIDENCE_JOINT ? 'high' : 'medium';
  const verdicts = reps.map(rep => measureRep(id, lift, frames, rep, chain));
  const tryReps = reps.filter((_, i) => verdicts[i] === 'try');
  const status = tryReps.length ? 'try' : 'ok';
  const marked = status === 'try' ? tryReps : reps;
  return {
    id, status, confidence, seen: checkSentence({ id, status, confidence, reason: null }),
    cue: status === 'try' ? POSE_COPY.checks[id].cue : null,
    reps: marked.map(rep => rep.index), t: marked[0]!.bottomT, reason: null,
  };
}

/** Review a side-view clip of one set. Frames must be in time order. */
export function reviewLift(frames: readonly PoseFrame[], lift: ReviewLift): LiftReview {
  const ids = LIFT_CHECKS[lift];
  const setup = checkClipSetup(frames);
  if (setup.length) return { lift, reps: null, setup, checks: ids.map(id => withheld(id, 'setup')) };
  const reps = findReps(frames, lift);
  if (reps === null) return { lift, reps: null, setup, checks: ids.map(id => withheld(id, 'joints_not_seen')) };
  if (reps.length === 0) return { lift, reps, setup, checks: ids.map(id => withheld(id, 'no_reps')) };
  const chain = chainOf(nearSideOfClip(frames));
  return { lift, reps, setup, checks: ids.map(id => runCheck(id, lift, frames, reps, chain)) };
}

/** At most three cards: things to try first, then what went well, then what couldn't be seen. */
export function reviewCards(review: LiftReview, max = 3): LiftCheck[] {
  const order = { try: 0, ok: 1, withheld: 2 } as const;
  return [...review.checks].sort((a, b) => order[a.status] - order[b.status]).slice(0, Math.min(3, max));
}
