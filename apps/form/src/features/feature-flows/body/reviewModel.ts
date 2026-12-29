// Form review: the model behind the side-view replay. A rep is a few plain numbers (how long each part
// took, how deep the knees bent, how far the bar wandered); this file turns one moment of a rep into a
// solved pose of the 3D body plus the side-view points the stage draws and measures.
//
// The pose is not stored. It is solved (`figure/poses.ts`): the knees follow the rep's depth, the feet stay planted and
// the body balances under the bar, so a bar that drifts forward shows up as a chest that dips.
// Every number is a hand-authored sample; no motion capture, video or third-party animation data.
import { travel } from '../../shared/figure3d/motion';
import { mixRows, repPoses, type Row, type SidePose, type SidePoint } from './figure/poses';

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
  /** Knee bend at the bottom, in degrees. */
  kneeBend: number;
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
  /** The whole body at this moment, for the renderer. */
  row: Row;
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

/** Side-view layout of the lift, in stage units: the mid-foot line the bar is judged against, and the floor. */
export const REVIEW_LINE_X = 112;
export const REVIEW_FLOOR_Y = 228;
/** One stage unit in centimetres for the sample lifter. */
export const CM_PER_UNIT = 0.85;
const PER_METRE = 100 / CM_PER_UNIT;
const toUnits = ([ahead, up]: SidePoint): Point => [REVIEW_LINE_X + ahead * PER_METRE, REVIEW_FLOOR_Y - up * PER_METRE];

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

export function repSeconds(rep: RepReview): number {
  return rep.seconds.down + rep.seconds.pause + rep.seconds.up;
}

/** Where a heavy bar slows on the way up, and by how much. The same as the solved pose. */
const STICK = [0.45, 0.25] as const;

/** Where `progress` (0–1 through the rep) falls: which part, how far through it, and how deep the lifter is. */
export function repMoment(rep: RepReview, progress: number): { part: RepPart; within: number; depth: number } {
  const total = repSeconds(rep);
  const seconds = clamp01(progress) * total;
  if (seconds < rep.seconds.down) {
    const within = seconds / rep.seconds.down;
    return { part: 'down', within, depth: travel(within, false) };
  }
  if (seconds < rep.seconds.down + rep.seconds.pause) {
    return { part: 'pause', within: (seconds - rep.seconds.down) / rep.seconds.pause, depth: 1 };
  }
  const within = clamp01((seconds - rep.seconds.down - rep.seconds.pause) / rep.seconds.up);
  return { part: 'up', within, depth: 1 - travel(within, true, STICK) };
}

/** Progress (0–1) at which a part of the rep starts. */
export function partStart(rep: RepReview, target: RepPart): number {
  const total = repSeconds(rep);
  if (target === 'down') return 0;
  if (target === 'pause') return rep.seconds.down / total;
  return (rep.seconds.down + rep.seconds.pause) / total;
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

const posers = new WeakMap<RepReview, (t: number) => SidePose>();
/** The solved pose and side-view points at `progress` (0–1) through a rep. Pure: same input, same frame. */
export function reviewFrame(rep: RepReview, progress: number): ReviewFrame {
  let poser = posers.get(rep);
  if (!poser) posers.set(rep, poser = repPoses({ seconds: rep.seconds, knee: rep.kneeBend, ahead: rep.drift / PER_METRE }));
  const moment = repMoment(rep, progress);
  const pose = poser(progress);
  const hip = toUnits(pose.hip), knee = toUnits(pose.knee), ankle = toUnits(pose.ankle), shoulder = toUnits(pose.shoulder);
  return {
    row: pose.row, bar: toUnits(pose.bar), ankle, knee, hip, shoulder,
    kneeAngle: Math.round(angleBetween(knee, hip, ankle)),
    hipAngle: Math.round(angleBetween(hip, shoulder, knee)),
    backLean: Math.round(degrees(Math.atan2(shoulder[0] - hip[0], hip[1] - shoulder[1]))),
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

/** The bar's whole path through a rep, as `samples + 1` points in stage units. */
export function barPath(rep: RepReview, samples: number): Point[] {
  return Array.from({ length: samples + 1 }, (_, index) => frameAt(rep, index / samples).bar);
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
      seconds: { down: 3.0, pause: 0.8, up: 2.1 }, kneeBend: 124, drift: 1.1 },
    { id: 2, verdict: 'steady', headline: 'Smooth again', detail: 'Very close to rep 1: same depth, same pace.', cue: null,
      good: 'The same depth and pace as rep 1.', focus: 'path', mark: null,
      seconds: { down: 3.1, pause: 0.9, up: 2.2 }, kneeBend: 124.5, drift: 1.4 },
    { id: 3, verdict: 'look', headline: 'Quick on the way down', detail: 'You lowered in 1.7 seconds. Your other reps took about 3.',
      good: 'Full depth again, and the bar stayed close.', focus: 'pace', mark: { words: 'Count to three', at: 'thigh' },
      cue: 'Count “one, two, three” as you sit down.',
      seconds: { down: 1.7, pause: 0.3, up: 2.0 }, kneeBend: 123.5, drift: 1.8 },
    { id: 4, verdict: 'look', headline: 'The bar drifted forward', detail: 'Halfway up, the bar moved ahead of your mid-foot line and your chest dipped.',
      good: 'You took your time and reached full depth.', focus: 'path', mark: { words: 'Chest tall', at: 'chest' },
      cue: 'Think “chest tall” as you push the floor away.',
      seconds: { down: 2.9, pause: 0.8, up: 2.6 }, kneeBend: 124, drift: 7.45 },
    { id: 5, verdict: 'look', headline: 'Stopped a little high', detail: 'This rep ended above the depth you reached on reps 1 to 4.',
      good: 'The same calm way down on your last rep.', focus: 'depth', mark: { words: 'Sit a bit lower', at: 'hip' },
      cue: 'Sit to the depth you found on rep 1 before you stand.',
      seconds: { down: 2.8, pause: 0.4, up: 2.2 }, kneeBend: 116, drift: 1.6 },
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
      seconds: { down: 3.0, pause: 0.8, up: 2.2 }, kneeBend: 124, drift: 1.2 },
    { id: 2, verdict: 'steady', headline: 'Smooth again', detail: 'Very close to rep 1: same depth, same pace.', cue: null,
      good: 'The same depth and pace as rep 1.', focus: 'path', mark: null,
      seconds: { down: 2.9, pause: 0.8, up: 2.3 }, kneeBend: 124, drift: 1.5 },
    { id: 3, verdict: 'look', headline: 'A little quick going down', detail: 'You lowered in 2.1 seconds. Your other reps took about 3.',
      good: 'Full depth, and slower than rep 3 of set 2.', focus: 'pace', mark: { words: 'Count to three', at: 'thigh' },
      cue: 'Count “one, two, three” as you sit down.',
      seconds: { down: 2.1, pause: 0.5, up: 2.1 }, kneeBend: 123.6, drift: 1.6 },
    { id: 4, verdict: 'steady', headline: 'The bar stayed close', detail: 'Halfway up, where the bar drifted in set 2, it stayed near your mid-foot line.', cue: null,
      good: 'Within 2\u00a0cm this time. In set 2 it was 6.1\u00a0cm.', focus: 'path', mark: null,
      seconds: { down: 3.0, pause: 0.8, up: 2.5 }, kneeBend: 124, drift: 2.2, before: { set: 2, rep: LAST[3] } },
    { id: 5, verdict: 'steady', headline: 'Full depth to finish', detail: 'Your last rep went as deep as the four before it.', cue: null,
      good: 'Controlled on the way down, steady on the way\u00a0up.', focus: 'depth', mark: null,
      seconds: { down: 2.8, pause: 0.6, up: 2.4 }, kneeBend: 123.6, drift: 1.4 },
  ],
};

/** The reps that were filmed of the next set: never none, never more than there are. */
export function filmedSet(filmed: number, load?: string | null): ReviewSet {
  return { ...NEXT_SET, load: load ?? NEXT_SET.load, reps: NEXT_SET.reps.slice(0, Math.max(1, Math.min(NEXT_SET.reps.length, filmed))) };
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
  const more = reps.length - steady.length > 1 && !short;
  if (more) return `${steady.length > 1 ? 'Reps' : 'Rep'} ${listed(steady)} ${steady.length > 1 ? 'were' : 'was'} smooth. A dot marks a tip.`;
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
const SAMPLES = 48;
const kept = new WeakMap<RepReview, ReviewFrame[]>();
const part = (rep: RepReview) => { let frames = kept.get(rep); if (!frames) kept.set(rep, frames = []); return frames; };

/** One sampled frame of a rep, solved the first time it is asked for and then kept. */
function sample(rep: RepReview, index: number): ReviewFrame { return (part(rep)[index] ??= reviewFrame(rep, index / SAMPLES)); }

/** Solves the frames of these reps a little at a time, so that choosing any rep is instant. Returns how to stop. */
export function solveAhead(reps: readonly RepReview[]): () => void {
  const todo = reps.flatMap((rep) => Array.from({ length: SAMPLES + 1 }, (_, index) => () => { sample(rep, index); }));
  let next = 0;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const work = () => {
    const until = Date.now() + 6;
    do { todo[next]?.(); next += 1; } while (next < todo.length && Date.now() < until);
    timer = next < todo.length ? setTimeout(work, 24) : null;
  };
  timer = setTimeout(work, 0);
  return () => { if (timer) clearTimeout(timer); };
}

/** A frame part-way between two others: every joint travels and turns, so the figure moves as a body does. */
export function mixFrames(from: ReviewFrame, to: ReviewFrame, amount: number): ReviewFrame {
  if (amount >= 1) return to;
  const mix = (a: Point, b: Point): Point => [a[0] + (b[0] - a[0]) * amount, a[1] + (b[1] - a[1]) * amount];
  const near = (a: number, b: number) => Math.round(a + (b - a) * amount);
  return {
    row: mixRows(from.row, to.row, amount),
    bar: mix(from.bar, to.bar), ankle: mix(from.ankle, to.ankle), knee: mix(from.knee, to.knee),
    hip: mix(from.hip, to.hip), shoulder: mix(from.shoulder, to.shoulder),
    kneeAngle: near(from.kneeAngle, to.kneeAngle), hipAngle: near(from.hipAngle, to.hipAngle), backLean: near(from.backLean, to.backLean),
    depth: from.depth + (to.depth - from.depth) * amount, part: to.part,
  };
}

/** The kept frames read at any moment: smooth enough to play, cheap enough for an older phone. */
export function frameAt(rep: RepReview, progress: number): ReviewFrame {
  const at = clamp01(progress) * SAMPLES;
  const index = Math.min(SAMPLES - 1, Math.floor(at));
  return mixFrames(sample(rep, index), sample(rep, index + 1), at - index);
}

/** The same point of another rep: as far through the same part, so two reps with different tempos stay in step. */
export function inStep(rep: RepReview, progress: number, other: RepReview): number {
  const moment = repMoment(rep, progress);
  return clamp01(partStart(other, moment.part) + (moment.within * other.seconds[moment.part]) / repSeconds(other));
}

/** The moment two reps are furthest apart, so that comparing them opens where there is something to see. */
export function furthestApart(rep: RepReview, other: RepReview, bySecond: boolean): number {
  let best = 0, most = -1;
  for (let step = 2; step < SAMPLES - 1; step += 1) {
    const at = step / SAMPLES, a = frameAt(rep, at), b = frameAt(other, bySecond ? sameSecond(rep, at, other) : inStep(rep, at, other));
    const gap = Math.abs(a.bar[0] - b.bar[0]) + Math.hypot(a.hip[0] - b.hip[0], a.hip[1] - b.hip[1]) + Math.hypot(a.shoulder[0] - b.shoulder[0], a.shoulder[1] - b.shoulder[1]);
    if (gap > most) { most = gap; best = at; }
  }
  return best;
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
