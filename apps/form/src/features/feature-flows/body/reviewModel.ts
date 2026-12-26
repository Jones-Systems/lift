// Form review: the model behind the side-view replay. A rep is a few plain numbers (how long each part
// took, how deep the knees bent, how far the bar wandered); this file turns one moment of a rep into a
// solved paper-rig pose plus the overlay geometry the stage draws.
//
// The lean of the torso is not stored. It is solved: the knees and ankles follow the rep's depth, and the
// torso leans exactly as far as it must for the bar to sit where the rep says it was. That is how a lifter
// balances, so a bar that drifts forward shows up as a chest that drops, without any invented pose data.
// Every number is a hand-authored sample; no motion capture, video or third-party animation data.
import { JOINTS, RIG_BOX, RIG_PARTS, solveRig, type Joint } from '../../shared/figure/rig';

const NBSP = '\u00a0';

export type RepPart = 'down' | 'pause' | 'up';
export const REP_PARTS: readonly RepPart[] = ['down', 'pause', 'up'];
export const REP_PART_LABEL: Record<RepPart, string> = { down: 'Down', pause: 'Pause', up: 'Up' };

/** What the stage draws over the figure. One at a time: a picture that shows one thing is a picture people can read. */
export type Lens = 'path' | 'depth' | 'pace' | 'angles';
export const LENSES: readonly Lens[] = ['path', 'depth', 'pace', 'angles'];

export type RepReview = Readonly<{
  id: number;
  /** `steady` reps need nothing; `look` reps have one thing worth watching. Never a score. */
  verdict: 'steady' | 'look';
  headline: string;
  detail: string;
  /** What went well in this rep. Said first, for every rep, and always true to its numbers. */
  good: string;
  /** The lens that shows what the headline is about. */
  focus: Lens;
  /** Two or three words of the cue, and where on the body they land; null when the rep was steady. */
  mark: Readonly<{ words: string; at: BodyPoint }> | null;
  /** One cue to try next set, in a coach's plain words; null when the rep was steady. */
  cue: string | null;
  /** Seconds lowering, paused at the bottom and standing up. */
  seconds: Readonly<Record<RepPart, number>>;
  /** Knee and ankle bend at the bottom, in the rig's anatomical degrees. */
  kneeBend: number;
  ankleBend: number;
  /** Furthest the bar moved ahead of the mid-foot line on the way up, in rig units. */
  drift: number;
  /** The same rep of the set before, drawn pale behind this one, when that is where a cue was given. */
  before?: Readonly<{ set: number; rep: RepReview }>;
}>;

/** One recorded set: what was lifted, and its reps in order. */
export type ReviewSet = Readonly<{ exercise: string; set: number; sets: number; load: string; reps: readonly RepReview[] }>;

export type Point = readonly [number, number];
/** Places on the figure a coach would point at. */
export type BodyPoint = 'chest' | 'hip' | 'thigh';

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
  set: 2,
  sets: 3,
  load: '60 kg',
  context: 'Set 2 of 3 · 60 kg · side view',
  reps: [
    { id: 1, verdict: 'steady', headline: 'Smooth all the way', detail: 'The bar stayed over mid-foot and you reached your usual depth.', cue: null,
      good: 'Controlled on the way down, steady on the way\u00a0up.', focus: 'path', mark: null,
      seconds: { down: 3.0, pause: 0.8, up: 2.1 }, kneeBend: 130, ankleBend: 36, drift: 1.1 },
    { id: 2, verdict: 'steady', headline: 'Smooth again', detail: 'Very close to rep 1: same depth, same pace.', cue: null,
      good: 'The same depth and pace as rep 1.', focus: 'path', mark: null,
      seconds: { down: 3.1, pause: 0.9, up: 2.2 }, kneeBend: 131, ankleBend: 36, drift: 1.4 },
    { id: 3, verdict: 'look', headline: 'Quick on the way down', detail: 'You lowered in 1.7 seconds. Your other reps took about 3.',
      good: 'Full depth again, and the bar stayed close.', focus: 'pace', mark: { words: 'Count to three', at: 'thigh' },
      cue: 'Count “one, two, three” as you sit down.',
      seconds: { down: 1.7, pause: 0.3, up: 2.0 }, kneeBend: 128, ankleBend: 35, drift: 1.8 },
    { id: 4, verdict: 'look', headline: 'The bar drifted forward', detail: 'Halfway up, the bar moved ahead of your mid-foot line and your chest dipped.',
      good: 'You took your time and reached full depth.', focus: 'path', mark: { words: 'Chest tall', at: 'chest' },
      cue: 'Think “chest tall” as you push the floor away.',
      seconds: { down: 2.9, pause: 0.8, up: 2.6 }, kneeBend: 130, ankleBend: 36, drift: 7.2 },
    { id: 5, verdict: 'look', headline: 'Stopped a little high', detail: 'This rep ended above the depth you reached on reps 1 to 4.',
      good: 'The same calm way down on your last rep.', focus: 'depth', mark: { words: 'Sit a bit lower', at: 'hip' },
      cue: 'Sit to the depth you found on rep 1 before you stand.',
      seconds: { down: 2.8, pause: 0.4, up: 2.2 }, kneeBend: 119, ankleBend: 34, drift: 1.6 },
  ] satisfies RepReview[],
} as const;

/** The set before, as `SAMPLE_SET` holds it, for the reps of the next set that answer one of its cues. */
const LAST = SAMPLE_SET.reps as readonly RepReview[];

/**
 * The set that is filmed next, just as invented. It is mostly smooth and not perfect: rep 4's bar stays much closer to
 * the line than it did in the set before, rep 5 reaches full depth, and rep 3 is still a little quick.
 */
export const NEXT_SET: ReviewSet = {
  exercise: SAMPLE_SET.exercise,
  set: 3,
  sets: SAMPLE_SET.sets,
  load: SAMPLE_SET.load,
  reps: [
    { id: 1, verdict: 'steady', headline: 'Smooth all the way', detail: 'The bar stayed over mid-foot and you reached your usual depth.', cue: null,
      good: 'Controlled on the way down, steady on the way\u00a0up.', focus: 'path', mark: null,
      seconds: { down: 3.0, pause: 0.8, up: 2.2 }, kneeBend: 130, ankleBend: 36, drift: 1.2 },
    { id: 2, verdict: 'steady', headline: 'Smooth again', detail: 'Very close to rep 1: same depth, same pace.', cue: null,
      good: 'The same depth and pace as rep 1.', focus: 'path', mark: null,
      seconds: { down: 2.9, pause: 0.8, up: 2.3 }, kneeBend: 130, ankleBend: 36, drift: 1.5 },
    { id: 3, verdict: 'look', headline: 'A little quick going down', detail: 'You lowered in 2.1 seconds. Your other reps took about 3.',
      good: 'Full depth, and slower than rep 3 of set 2.', focus: 'pace', mark: { words: 'Count to three', at: 'thigh' },
      cue: 'Count “one, two, three” as you sit down.',
      seconds: { down: 2.1, pause: 0.5, up: 2.1 }, kneeBend: 129, ankleBend: 35, drift: 1.6 },
    { id: 4, verdict: 'steady', headline: 'The bar stayed close', detail: 'Halfway up, where the bar drifted in set 2, it stayed near your mid-foot line.', cue: null,
      good: 'Within 2\u00a0cm this time. In set 2 it was 6.1\u00a0cm.', focus: 'path', mark: null,
      seconds: { down: 3.0, pause: 0.8, up: 2.5 }, kneeBend: 130, ankleBend: 36, drift: 2.2, before: { set: 2, rep: LAST[3] } },
    { id: 5, verdict: 'steady', headline: 'Full depth to finish', detail: 'Your last rep went as deep as the four before it.', cue: null,
      good: 'Controlled on the way down, steady on the way\u00a0up.', focus: 'depth', mark: null,
      seconds: { down: 2.8, pause: 0.6, up: 2.4 }, kneeBend: 129, ankleBend: 35, drift: 1.4 },
  ],
};

/** The reps that were filmed of the next set: never none, never more than there are. */
export function filmedSet(filmed: number): ReviewSet {
  return { ...NEXT_SET, reps: NEXT_SET.reps.slice(0, Math.max(1, Math.min(NEXT_SET.reps.length, filmed))) };
}

/** A cue the person chose to carry into the next set: the set and rep it came from, and its short words. */
export type KeptCue = { set: number; rep: number; words: string };

/** The moment a rep is opened at: the one that shows what its headline is about. */
export function openingProgress(rep: RepReview): number {
  if (rep.focus === 'path' && (rep.verdict === 'look' || rep.before)) return partStart(rep, 'up') + (1 - partStart(rep, 'up')) * 0.5;
  // Halfway down is where a quick descent is at its quickest.
  if (rep.verdict === 'look' && rep.focus === 'pace') return partStart(rep, 'pause') * 0.5;
  return partStart(rep, 'pause') + 0.0001;
}

/* ---------------- the set, in words ---------------- */

const isSteady = (rep: RepReview) => rep.verdict === 'steady';

/** The rep a review opens on: the one with the clearest thing to try (the bar first, then pace, then depth). */
export function openingIndex(reps: readonly RepReview[]): number {
  for (const lens of ['path', 'pace', 'depth'] as const) {
    const index = reps.findIndex((rep) => !isSteady(rep) && rep.focus === lens);
    if (index >= 0) return index;
  }
  return 0;
}

/** The rep to compare the others with: the steady one whose bar stayed closest to the line. */
export function steadiestRep(reps: readonly RepReview[]): RepReview | null {
  const steady = reps.filter(isSteady);
  return steady.length ? steady.reduce((best, rep) => (rep.drift < best.drift ? rep : best)) : null;
}

/** "1", "1 and 2", "1, 2 and 5". */
export function listed(ids: readonly number[]): string {
  return ids.length < 2 ? ids.join('') : `${ids.slice(0, -1).join(', ')} and ${ids[ids.length - 1]}`;
}

/** One warm line for the set. It leads with what went well and names one rep to start with. `short` fits a small phone. */
export function setLine(reps: readonly RepReview[], short = false): string {
  const steady = reps.filter(isSteady).map((rep) => rep.id);
  if (steady.length === reps.length) return reps.length === 1 ? 'That rep was smooth.' : reps.length === 2 ? 'Both reps were smooth.' : 'Every rep was smooth.';
  const start = `${short ? 'See' : 'Start with'} rep${NBSP}${reps[openingIndex(reps)].id}.`;
  if (!steady.length) return `${reps.length} ${reps.length > 1 ? 'reps' : 'rep'} done. ${start}`;
  if (short && steady.length > 2) return `Reps ${listed(steady)} smooth. ${start}`;
  return `${steady.length > 1 ? 'Reps' : 'Rep'} ${listed(steady)} ${steady.length > 1 ? 'were' : 'was'} smooth. ${start}`;
}

/** The rep of this set that shows how a cue kept from the set before went, or null when it was not filmed. */
const answerTo = (kept: KeptCue, reps: readonly RepReview[]) => reps.find((rep) => rep.id === kept.rep) ?? null;

/** The rep to open on: the one that answers the kept cue if there is one, or the one with the clearest thing to try. */
export function firstToShow(reps: readonly RepReview[], kept: KeptCue | null): number {
  const answer = kept ? answerTo(kept, reps) : null;
  return answer ? reps.indexOf(answer) : openingIndex(reps);
}

/** The set's line when a cue was carried into it: what was kept, and what the same rep did this time. Only measured things. */
export function keptLine(kept: KeptCue, reps: readonly RepReview[], short = false): string {
  const cue = kept.words.charAt(0).toLowerCase() + kept.words.slice(1);
  const rep = answerTo(kept, reps);
  const last = LAST.find((item) => item.id === kept.rep);
  if (!rep || !last) return short ? setLine(reps, true) : `You kept “${cue}”. ${setLine(reps)}`;
  const on = `rep${NBSP}${rep.id}`;
  if (last.focus === 'path') {
    const cm = `${Math.ceil(repReadout(rep).driftCm)}${NBSP}cm`;
    return short ? `“${kept.words}”: within ${cm} on ${on}.` : `You kept “${cue}”. Rep${NBSP}${rep.id} stayed within ${cm}.`;
  }
  if (last.focus === 'pace') {
    const now = `${rep.seconds.down.toFixed(1)}${NBSP}s`;
    return short ? `“${kept.words}”: ${now} on ${on}.` : `You kept “${cue}”. Rep${NBSP}${rep.id} went down in ${now}.`;
  }
  const deep = repReadout(rep).depth;
  const where = deep === 'below' ? 'just below your knee' : deep === 'level' ? 'level with your knee' : 'above your knee';
  return short ? `“${kept.words}”: ${deep} knee on ${on}.` : `You kept “${cue}”. Rep${NBSP}${rep.id} finished ${where}.`;
}

/* ---------------- frames, ready to draw ---------------- */

/** Samples kept per rep. The replay reads between them, so playing never has to solve a pose. */
const SAMPLES = 160;
const kept = new WeakMap<RepReview, readonly ReviewFrame[]>();

/** Every sampled frame of a rep, solved once and kept. */
export function repFrames(rep: RepReview): readonly ReviewFrame[] {
  let frames = kept.get(rep);
  if (!frames) {
    frames = Array.from({ length: SAMPLES + 1 }, (_, index) => reviewFrame(rep, index / SAMPLES));
    kept.set(rep, frames);
  }
  return frames;
}

/** A frame part-way between two others: every joint travels and every card turns, so the figure folds. */
export function mixFrames(from: ReviewFrame, to: ReviewFrame, amount: number): ReviewFrame {
  if (amount >= 1) return to;
  const mix = (a: Point, b: Point): Point => [a[0] + (b[0] - a[0]) * amount, a[1] + (b[1] - a[1]) * amount];
  const near = (a: number, b: number) => Math.round(a + (b - a) * amount);
  return {
    solved: to.solved.map((value, index) => from.solved[index] + (value - from.solved[index]) * amount),
    bar: mix(from.bar, to.bar), ankle: mix(from.ankle, to.ankle), knee: mix(from.knee, to.knee),
    hip: mix(from.hip, to.hip), shoulder: mix(from.shoulder, to.shoulder),
    kneeAngle: near(from.kneeAngle, to.kneeAngle), hipAngle: near(from.hipAngle, to.hipAngle), backLean: near(from.backLean, to.backLean),
    depth: from.depth + (to.depth - from.depth) * amount, part: to.part,
  };
}

/** The kept frames read at any moment: smooth enough to play, cheap enough for an older phone. */
export function frameAt(rep: RepReview, progress: number): ReviewFrame {
  const frames = repFrames(rep);
  const at = clamp01(progress) * SAMPLES;
  const index = Math.min(SAMPLES - 1, Math.floor(at));
  return mixFrames(frames[index], frames[index + 1], at - index);
}

/** The same point of another rep: as far through the same part, so two reps with different tempos stay in step. */
export function inStep(rep: RepReview, progress: number, other: RepReview): number {
  const moment = repMoment(rep, progress);
  return clamp01(partStart(other, moment.part) + (moment.within * other.seconds[moment.part]) / repSeconds(other));
}

/** The same second of another rep, counted from the start of the way down or of the way up: what a difference in pace looks like. */
export function sameSecond(rep: RepReview, progress: number, other: RepReview): number {
  const from = repMoment(rep, progress).part === 'up' ? 'up' : 'down';
  const seconds = (progress - partStart(rep, from)) * repSeconds(rep);
  return clamp01(partStart(other, from) + seconds / repSeconds(other));
}

/** Where the hip is at each step of time through one part of a rep, from its first instant to its last. */
export function paceSteps(rep: RepReview, target: RepPart, step: number): { progress: number; y: number }[] {
  const total = repSeconds(rep);
  const from = partStart(rep, target) * total;
  const steps: { progress: number; y: number }[] = [];
  for (let time = 0; time <= rep.seconds[target] + 0.001; time += step) {
    const progress = clamp01((from + time) / total);
    steps.push({ progress, y: frameAt(rep, progress).hip[1] });
  }
  return steps;
}

/** The chest mark: how far down from the shoulder to the hip, and how far out from the spine. */
const CHEST_DOWN = 0.1;
const CHEST_OUT = 11.6;

/** A place on the drawn figure, on the side facing the open half of the stage. */
export function bodyPoint(frame: ReviewFrame, at: BodyPoint): Point {
  const along = (a: Point, b: Point, share: number): Point => [a[0] + (b[0] - a[0]) * share, a[1] + (b[1] - a[1]) * share];
  if (at === 'hip') return [frame.hip[0] - 6, frame.hip[1] + 2];
  if (at === 'thigh') return along(frame.hip, frame.knee, 0.62);
  // High on the front of the chest, out past the thread that runs down through the shoulder.
  const high = along(frame.shoulder, frame.hip, CHEST_DOWN);
  const length = Math.hypot(frame.shoulder[0] - frame.hip[0], frame.shoulder[1] - frame.hip[1]) || 1;
  return [high[0] + ((frame.hip[1] - frame.shoulder[1]) / length) * CHEST_OUT, high[1] + ((frame.shoulder[0] - frame.hip[0]) / length) * CHEST_OUT];
}
