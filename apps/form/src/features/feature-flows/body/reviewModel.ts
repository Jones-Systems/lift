// Form review: the model behind the side-view replay. A rep is a few plain numbers (how long each part
// took, how deep the knees bent, how far the bar wandered); this file turns one moment of a rep into a
// solved paper-rig pose plus the overlay geometry the stage draws.
//
// The lean of the torso is not stored. It is solved: the knees and ankles follow the rep's depth, and the
// torso leans exactly as far as it must for the bar to sit where the rep says it was. That is how a lifter
// balances, so a bar that drifts forward shows up as a chest that drops, without any invented pose data.
// Every number is a hand-authored sample; no motion capture, video or third-party animation data.
import { JOINTS, RIG_BOX, RIG_PARTS, solveRig, type Joint } from '../../shared/figure/rig';

export type RepPart = 'down' | 'pause' | 'up';
export const REP_PARTS: readonly RepPart[] = ['down', 'pause', 'up'];
export const REP_PART_LABEL: Record<RepPart, string> = { down: 'Down', pause: 'Pause', up: 'Up' };

export type RepReview = Readonly<{
  id: number;
  /** `steady` reps need nothing; `look` reps have one thing worth watching. Never a score. */
  verdict: 'steady' | 'look';
  headline: string;
  detail: string;
  /** One cue to try next set, in a coach's plain words; null when the rep was steady. */
  cue: string | null;
  /** Seconds lowering, paused at the bottom and standing up. */
  seconds: Readonly<Record<RepPart, number>>;
  /** Knee and ankle bend at the bottom, in the rig's anatomical degrees. */
  kneeBend: number;
  ankleBend: number;
  /** Furthest the bar moved ahead of the mid-foot line on the way up, in rig units. */
  drift: number;
}>;

export type Point = readonly [number, number];

export type ReviewFrame = Readonly<{
  /** Per card: pivot x, pivot y, rotation (see `solveRig`). */
  solved: readonly number[];
  bar: Point;
  ankle: Point;
  knee: Point;
  hip: Point;
  shoulder: Point;
  /** Angle between the bones at each joint, and the back's lean from upright, in whole degrees. */
  kneeAngle: number;
  hipAngle: number;
  backLean: number;
  /** 0 standing, 1 at the bottom of this rep. */
  depth: number;
  part: RepPart;
}>;

/** Rig-space layout of the lift: where the planted ankle sits, and the mid-foot line the bar is judged against. */
export const REVIEW_ANCHOR: Point = [104, 220];
const MID_FOOT = 8;
export const REVIEW_LINE_X = REVIEW_ANCHOR[0] + MID_FOOT;
export const REVIEW_FLOOR_Y = RIG_BOX.ground;
/** One rig unit in centimetres for the sample lifter. */
export const CM_PER_UNIT = 0.85;

/** Standing with a loaded bar: a slight forward set through the ankle, so the bar starts over mid-foot. */
const STANDING_ANKLE = 3;
/**
 * The grip. In a real back squat the hands are out to the side of the shoulders; seen from the side the
 * forearm folds almost onto the upper arm, further than a planar elbow bends. The review pose is drawn
 * as seen, so these two angles pass the rig's planar elbow limit on purpose and are not clamped.
 */
const GRIP = { shoulderNear: -24, elbowNear: 172, wristNear: -12, shoulderFar: -19, elbowFar: 169, wristFar: -12 } as const;
/** Bar centre in the torso's own frame, relative to the shoulder pivot: a little behind and above it. */
const BAR_BACK = 3;
const BAR_LIFT = 4;
const LEAN_RANGE: readonly [number, number] = [-12, 72];

const part = (id: string) => RIG_PARTS.findIndex((card) => card.id === id);
const TORSO = part('torso');
const SHOULDER = part('upperArmNear');
const HIP = part('thighNear');
const KNEE = part('shinNear');
const ANKLE = part('footNear');

const at = (solved: readonly number[], index: number): Point => [solved[index * 3], solved[index * 3 + 1]];
const easeInOut = (u: number) => (u < 0.5 ? 2 * u * u : 1 - ((-2 * u + 2) ** 2) / 2);
const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

export function repSeconds(rep: RepReview): number {
  return rep.seconds.down + rep.seconds.pause + rep.seconds.up;
}

/** Where `progress` (0–1 through the rep) falls: which part, how far through it, and how deep the lifter is. */
export function repMoment(rep: RepReview, progress: number): { part: RepPart; within: number; depth: number } {
  const total = repSeconds(rep);
  const seconds = clamp01(progress) * total;
  if (seconds < rep.seconds.down) {
    const within = seconds / rep.seconds.down;
    return { part: 'down', within, depth: easeInOut(within) };
  }
  if (seconds < rep.seconds.down + rep.seconds.pause) {
    return { part: 'pause', within: (seconds - rep.seconds.down) / rep.seconds.pause, depth: 1 };
  }
  const within = clamp01((seconds - rep.seconds.down - rep.seconds.pause) / rep.seconds.up);
  return { part: 'up', within, depth: 1 - easeInOut(within) };
}

/** Progress (0–1) at which a part of the rep starts. */
export function partStart(rep: RepReview, target: RepPart): number {
  const total = repSeconds(rep);
  if (target === 'down') return 0;
  if (target === 'pause') return rep.seconds.down / total;
  return (rep.seconds.down + rep.seconds.pause) / total;
}

/** How far ahead of the mid-foot line the bar is at this moment, in rig units (negative is behind). */
function barOffset(rep: RepReview, moment: { part: RepPart; within: number }): number {
  // Lowering settles a touch behind the line; the rep's own drift arrives halfway up and is gone at the top.
  if (moment.part === 'down') return -0.8 * Math.sin(Math.PI * moment.within);
  if (moment.part === 'pause') return 0;
  return rep.drift * Math.sin(Math.PI * moment.within);
}

function poseAngles(lean: number, knee: number, ankle: number, depth: number): number[] {
  // Feet stay flat: the foot card's rotation is lean - hip + knee - ankle, so the hip takes what is left.
  const hip = lean + knee - ankle;
  const angles: Partial<Record<Joint, number>> = {
    pelvis: lean, spine: 4 * depth, neck: -0.62 * lean,
    hipNear: hip, kneeNear: knee, ankleNear: ankle, hipFar: hip, kneeFar: knee, ankleFar: ankle,
    ...GRIP,
  };
  return JOINTS.map((joint) => angles[joint] ?? 0);
}

function barOf(solved: readonly number[]): Point {
  const [x, y] = at(solved, SHOULDER);
  const radians = (solved[TORSO * 3 + 2] * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  return [x - BAR_BACK * cos + BAR_LIFT * sin, y - BAR_BACK * sin - BAR_LIFT * cos];
}

const degrees = (radians: number) => (radians * 180) / Math.PI;

/** Angle at `joint` between the bones running to `a` and `b`, in degrees. */
export function angleBetween(joint: Point, a: Point, b: Point): number {
  const ux = a[0] - joint[0];
  const uy = a[1] - joint[1];
  const vx = b[0] - joint[0];
  const vy = b[1] - joint[1];
  const cos = (ux * vx + uy * vy) / (Math.hypot(ux, uy) * Math.hypot(vx, vy) || 1);
  return degrees(Math.acos(Math.min(1, Math.max(-1, cos))));
}

/** The solved pose and overlay geometry at `progress` (0–1) through a rep. Pure: same input, same frame. */
export function reviewFrame(rep: RepReview, progress: number): ReviewFrame {
  const moment = repMoment(rep, progress);
  const knee = rep.kneeBend * moment.depth;
  const ankle = STANDING_ANKLE + (rep.ankleBend - STANDING_ANKLE) * moment.depth;
  const target = REVIEW_LINE_X + barOffset(rep, moment);
  let [low, high] = LEAN_RANGE;
  let solved: number[] = [];
  // The bar moves forward as the torso leans, so a bisection finds the lean that puts it on target.
  for (let step = 0; step < 22; step += 1) {
    const lean = (low + high) / 2;
    solved = solveRig(poseAngles(lean, knee, ankle, moment.depth), 'nearAnkle', REVIEW_ANCHOR);
    if (barOf(solved)[0] < target) low = lean;
    else high = lean;
  }
  const anklePoint = at(solved, ANKLE);
  const kneePoint = at(solved, KNEE);
  const hipPoint = at(solved, HIP);
  const shoulderPoint = at(solved, SHOULDER);
  return {
    solved,
    bar: barOf(solved),
    ankle: anklePoint,
    knee: kneePoint,
    hip: hipPoint,
    shoulder: shoulderPoint,
    kneeAngle: Math.round(angleBetween(kneePoint, hipPoint, anklePoint)),
    hipAngle: Math.round(angleBetween(hipPoint, shoulderPoint, kneePoint)),
    backLean: Math.round(degrees(Math.atan2(shoulderPoint[0] - hipPoint[0], hipPoint[1] - shoulderPoint[1]))),
    depth: moment.depth,
    part: moment.part,
  };
}

/** Where the hip crease is against the knee line right now: whole centimetres and which side, level within a centimetre. */
export function hipAgainstKnee(frame: ReviewFrame): { cm: number; side: 'above' | 'below' | 'level' } {
  // Screen y grows downward: a positive gap means the hip is below the knee.
  const gap = (frame.hip[1] - frame.knee[1]) * CM_PER_UNIT;
  if (Math.abs(gap) < 1) return { cm: 0, side: 'level' };
  return { cm: Math.round(Math.abs(gap)), side: gap > 0 ? 'below' : 'above' };
}

/** The bar's whole path through a rep, as `samples + 1` points in rig space. */
export function barPath(rep: RepReview, samples: number): Point[] {
  const points: Point[] = [];
  for (let index = 0; index <= samples; index += 1) points.push(reviewFrame(rep, index / samples).bar);
  return points;
}

export type DepthWord = 'below' | 'level' | 'above';

/** What a lifter can check against their own replay: drift, depth and tempo, in plain units. */
export function repReadout(rep: RepReview, samples = 48): {
  driftCm: number; driftSide: 'ahead' | 'behind'; depth: DepthWord; depthCm: number; tempo: string;
} {
  let extreme = 0;
  for (const [x] of barPath(rep, samples)) if (Math.abs(x - REVIEW_LINE_X) > Math.abs(extreme)) extreme = x - REVIEW_LINE_X;
  const bottom = reviewFrame(rep, partStart(rep, 'pause') + 0.0001);
  // Screen y grows downward: a positive gap means the hip finished below the knee.
  const gap = (bottom.hip[1] - bottom.knee[1]) * CM_PER_UNIT;
  const round = (value: number) => Math.round(value * 10) / 10;
  return {
    driftCm: round(Math.abs(extreme) * CM_PER_UNIT),
    driftSide: extreme >= 0 ? 'ahead' : 'behind',
    depth: gap > 1 ? 'below' : gap < -1 ? 'above' : 'level',
    depthCm: round(Math.abs(gap)),
    tempo: REP_PARTS.map((name) => rep.seconds[name].toFixed(1)).join(' · '),
  };
}

export const DEPTH_WORDS: Record<DepthWord, string> = {
  below: 'Hip crease finished just below your knee.',
  level: 'Hip crease finished level with your knee.',
  above: 'Hip crease finished above your knee.',
};

/**
 * A sample set: five invented reps of a back squat. `drift`, bends and seconds are chosen so each rep shows
 * one thing a lifter might notice, and the stage is drawn from these numbers alone.
 */
export const SAMPLE_SET = {
  exercise: 'Back squat',
  context: 'Set 2 of 3 · 60 kg · side view',
  reps: [
    { id: 1, verdict: 'steady', headline: 'Smooth and steady', detail: 'The bar stayed over mid-foot and you reached your usual depth.', cue: null,
      seconds: { down: 3.0, pause: 0.8, up: 2.1 }, kneeBend: 130, ankleBend: 36, drift: 1.1 },
    { id: 2, verdict: 'steady', headline: 'Smooth and steady', detail: 'Very close to rep 1: same depth, same pace.', cue: null,
      seconds: { down: 3.1, pause: 0.9, up: 2.2 }, kneeBend: 131, ankleBend: 36, drift: 1.4 },
    { id: 3, verdict: 'look', headline: 'Quick on the way down', detail: 'You lowered in 1.7 seconds. Your other reps took about 3.',
      cue: 'Count “one, two, three” as you sit down.',
      seconds: { down: 1.7, pause: 0.3, up: 2.0 }, kneeBend: 128, ankleBend: 35, drift: 1.8 },
    { id: 4, verdict: 'look', headline: 'Bar drifted forward standing up', detail: 'Halfway up, the bar moved ahead of your mid-foot line and your chest dipped.',
      cue: 'Think “chest tall” as you push the floor away.',
      seconds: { down: 2.9, pause: 0.8, up: 2.6 }, kneeBend: 130, ankleBend: 36, drift: 7.2 },
    { id: 5, verdict: 'look', headline: 'Stopped a little high', detail: 'This rep ended above the depth you reached on reps 1 to 4.',
      cue: 'Sit to the depth you found on rep 1 before you stand.',
      seconds: { down: 2.8, pause: 0.4, up: 2.2 }, kneeBend: 119, ankleBend: 34, drift: 1.6 },
  ] satisfies RepReview[],
} as const;

/** The moment a rep is opened at: the one that shows what its headline is about. */
export function openingProgress(rep: RepReview): number {
  if (rep.drift > 3) return partStart(rep, 'up') + (1 - partStart(rep, 'up')) * 0.5;
  return partStart(rep, 'pause') + 0.0001;
}
