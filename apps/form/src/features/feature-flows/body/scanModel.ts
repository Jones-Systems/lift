// Filming a set: the words, the sample set's clock, and the poses the paper figure walks, grips and celebrates with.
// Nothing here is a camera: the "picture" is the paper figure moving through the review's own sample reps at their
// true speed. Every pose is a list of hinge angles or a solved rig, so the figure only ever folds.
import { poseFrom } from '../../shared/figure/clip';
import { contactAt, RIG_PARTS, solveRig, type Joint } from '../../shared/figure/rig';
import { scan } from './scan.tokens';
import { REVIEW_ANCHOR, reviewFrame, repSeconds, SAMPLE_SET, type Point, type RepReview } from './reviewModel';

/* ---------------- what is being filmed ---------------- */

/** The set this flow films. The review's own sample keeps its own set number. */
export const FILM = { exercise: SAMPLE_SET.exercise, set: 3, sets: 3, load: '60 kg', cue: 'Chest tall as you stand' } as const;
export const FILM_LINE = `Set ${FILM.set} of ${FILM.sets} · ${FILM.load}`;
export const REPS = SAMPLE_SET.reps as readonly RepReview[];

export const CHECKS = ['Head and feet in view', 'Side-on to the phone', 'Bar in view'] as const;

export const TIPS = [
  { id: 'prop', short: 'Hip high', title: 'Prop your phone hip high', text: 'A chair and a few books work well. Lean the phone so it stands by itself.' },
  { id: 'back', short: 'Step back', title: 'Take three big steps back', text: 'Stop when your head and your feet both fit in the picture.' },
  { id: 'side', short: 'Side-on', title: 'Have the phone to your side', text: 'Point one shoulder at it. From there it sees your bar and how low you go.' },
] as const;

export const CAN_TELL = ['Where the bar travels', 'How low you go', 'How long each part takes'] as const;
export const CANT_TELL = ['Your knees or feet from the front', 'How heavy it feels', 'How you feel'] as const;

/** Said once per finished rep: a count and a kind word, never a judgement in the middle of a set. */
export const REP_WORDS = ['That’s 1.', 'And 2.', 'Nice, that’s 3.', 'Four. Keep breathing.', 'That’s all 5!'] as const;

/* ---------------- folding between solved rigs ---------------- */

const lerp = (from: number, to: number, u: number) => from + (to - from) * u;
export const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
export const easeInOut = (u: number) => (u < 0.5 ? 2 * u * u : 1 - ((-2 * u + 2) ** 2) / 2);
export const easeOut = (u: number) => 1 - (1 - u) ** 3;
/** How far through [from, from + span] a clock is, 0–1. */
export const through = (now: number, from: number, span: number) => clamp01((now - from) / span);
/** Rises past 1 once and settles, for a pose that arrives with a little life. */
export const overshoot = (u: number) => (u >= 1 ? 1 : 1 + 2.2 * (u - 1) ** 3 + 1.2 * (u - 1) ** 2);

/** Moves every card's angle and rebuilds the joints from the hips out, so no card leaves its hinge on the way. */
export function foldRig(from: readonly number[], to: readonly number[], u: number): number[] {
  if (u <= 0) return from as number[];
  const out: number[] = new Array(from.length);
  for (let i = 0; i < RIG_PARTS.length; i += 1) {
    const { parent, pivot } = RIG_PARTS[i];
    out[i * 3 + 2] = lerp(from[i * 3 + 2], to[i * 3 + 2], u);
    if (parent < 0) {
      out[i * 3] = lerp(from[i * 3], to[i * 3], u);
      out[i * 3 + 1] = lerp(from[i * 3 + 1], to[i * 3 + 1], u);
      continue;
    }
    const radians = (out[parent * 3 + 2] * Math.PI) / 180;
    const dx = pivot[0] - RIG_PARTS[parent].pivot[0];
    const dy = pivot[1] - RIG_PARTS[parent].pivot[1];
    out[i * 3] = out[parent * 3] + dx * Math.cos(radians) - dy * Math.sin(radians);
    out[i * 3 + 1] = out[parent * 3 + 1] + dx * Math.sin(radians) + dy * Math.cos(radians);
  }
  return out;
}

export function shiftRig(solved: readonly number[], dx: number, dy = 0): number[] {
  return solved.map((value, index) => (index % 3 === 0 ? value + dx : index % 3 === 1 ? value + dy : value));
}

/* ---------------- standing and walking ---------------- */

export const ANKLE = REVIEW_ANCHOR;
const FAR_FOOT = 14;

/** Solves a pose with either foot planted at `x` on the floor. */
function plant(angles: readonly number[], foot: 'near' | 'far', x: number): number[] {
  const solved = solveRig(angles, 'nearAnkle', [x, ANKLE[1]]);
  return foot === 'near' ? solved : shiftRig(solved, x - solved[FAR_FOOT * 3], ANKLE[1] - solved[FAR_FOOT * 3 + 1]);
}

export const IDLE_ANGLES = poseFrom({ pelvis: 2, neck: -2, shoulderNear: 7, elbowNear: 10, shoulderFar: 0, elbowFar: 12, hipNear: 2, hipFar: 2 });
export const standAt = (x: number) => plant(IDLE_ANGLES, 'near', x);

const LEG = 90;
const STRIDE = 24;
const sin = (degrees: number) => Math.sin((degrees * Math.PI) / 180);
/** Rig units covered by one full step, foot to foot. */
export const STEP_LENGTH = 2 * LEG * sin(STRIDE);

/**
 * A walk that starts and ends with the feet together. `strides` full footfalls cover `strides * STEP_LENGTH`; the last
 * foot then joins the first, so there is one more leg swing than there are strides. The planted foot never slides.
 */
export function walkPose(progress: number, strides: number, startX: number, direction: 1 | -1, stride = STRIDE): { solved: number[]; footfalls: number } {
  const swings = strides + 1;
  const at = clamp01(progress) * swings;
  const index = Math.min(swings - 1, Math.floor(at));
  const u = at - index;
  const eased = lerp(u, easeInOut(u), 0.45);
  const from = index === 0 ? 0 : stride;
  const to = index === swings - 1 ? 0 : stride;
  const stance = lerp(from, -to, eased) * direction;
  const swing = lerp(-from, to, eased) * direction;
  const lift = Math.sin(Math.PI * u) * (direction > 0 ? 44 : 34);
  const nearStance = index % 2 === 0;
  const lean = 3 + (direction > 0 ? 2 : 1);
  const stanceKnee = 5 * Math.sin(Math.PI * u);
  const legs = (hip: number, knee: number, foot: number) => ({ hip: hip + knee * 0.55, knee, ankle: lean - (hip + knee * 0.55) + knee + foot });
  const planted = legs(stance, stanceKnee, 0);
  const moving = legs(swing, lift, -10 * Math.sin(Math.PI * u));
  const near = nearStance ? planted : moving;
  const far = nearStance ? moving : planted;
  const armSwing = (nearStance ? stance : swing) * -0.8;
  const angles: Partial<Record<Joint, number>> = {
    pelvis: lean, neck: -lean,
    hipNear: near.hip, kneeNear: near.knee, ankleNear: near.ankle, hipFar: far.hip, kneeFar: far.knee, ankleFar: far.ankle,
    shoulderNear: 5 + armSwing, elbowNear: 16, shoulderFar: 5 - armSwing, elbowFar: 16,
  };
  // The planted foot's spot: the start for the first swing, then half a pace further on for each footfall.
  const spot = index === 0 ? startX : startX + direction * 2 * LEG * sin(stride) * index;
  return { solved: plant(poseFrom(angles), nearStance ? 'near' : 'far', spot), footfalls: Math.min(strides, index + (u >= 0.98 ? 1 : 0)) };
}

/** Turns the near arm so its hand reaches for `target`; out of reach, the arm simply points at it. */
export function reachFor(angles: readonly number[], solvedAt: (angles: readonly number[]) => number[], target: Point, amount: number): number[] {
  const base = solvedAt(angles);
  const SHOULDER = 3;
  const upper = 34;
  const fore = 39;
  const dx = target[0] - base[SHOULDER * 3];
  const dy = target[1] - base[SHOULDER * 3 + 1];
  const reach = Math.min(upper + fore - 0.5, Math.hypot(dx, dy));
  const bend = Math.acos(Math.min(1, Math.max(-1, (reach * reach - upper * upper - fore * fore) / (2 * upper * fore))));
  const towards = Math.atan2(dx, dy) - Math.atan2(fore * Math.sin(bend), upper + fore * Math.cos(bend));
  const torso = base[1 * 3 + 2];
  const next = [...angles];
  next[3] = lerp(angles[3], (towards * 180) / Math.PI + torso, amount);
  next[4] = lerp(angles[4], (bend * 180) / Math.PI, amount);
  return solvedAt(next);
}

/* ---------------- the reps, solved once ---------------- */

const FRAMES = 72;
export type CachedRep = Readonly<{ solved: readonly (readonly number[])[]; bar: readonly Point[]; trace: readonly string[] }>;
const cache: (CachedRep | undefined)[] = [];
const two = (value: number) => Math.round(value * 100) / 100;

/** A rep's frames, solved the first time they are needed and kept, so playing it back only looks them up. */
export function cachedRep(index: number): CachedRep {
  const kept = cache[index];
  if (kept) return kept;
  const solved: number[][] = [];
  const bar: Point[] = [];
  const trace: string[] = [];
  let line = '';
  for (let i = 0; i <= FRAMES; i += 1) {
    const frame = reviewFrame(REPS[index], i / FRAMES);
    solved.push(frame.solved as number[]);
    bar.push(frame.bar);
    line += `${i ? 'L' : 'M'}${two(frame.bar[0])} ${two(frame.bar[1])}`;
    trace.push(line);
  }
  const next = { solved, bar, trace };
  cache[index] = next;
  return next;
}

export type LiftFrame = Readonly<{ solved: readonly number[]; bar: Point; trace: string }>;

export function liftFrame(index: number, progress: number): LiftFrame {
  const rep = cachedRep(index);
  const at = clamp01(progress) * FRAMES;
  const i = Math.min(FRAMES - 1, Math.floor(at));
  const u = at - i;
  const a = rep.solved[i];
  const b = rep.solved[i + 1];
  const solved = a.map((value, k) => value + (b[k] - value) * u);
  const bar: Point = [lerp(rep.bar[i][0], rep.bar[i + 1][0], u), lerp(rep.bar[i][1], rep.bar[i + 1][1], u)];
  return { solved, bar, trace: `${rep.trace[i]}L${two(bar[0])} ${two(bar[1])}` };
}

/** Standing with the bar on the back: where every rep starts and ends. */
export const HOLDING = liftFrame(0, 0);
/** The hooks hold the bar a touch lower than the lifter does, so taking it is a small, visible lift. */
export const RACKED_BAR: Point = [HOLDING.bar[0], HOLDING.bar[1] + 4];
const UNDER_BAR = liftFrame(0, 0.13);

/** How deep the bar is through a rep, 0 at the top and 1 at the set's deepest point: the shape of a rep's mark. */
const DEEPEST = Math.max(...REPS.map((_, index) => Math.max(...cachedRep(index).bar.map(([, y]) => y))));
export function repDepth(index: number, progress: number): number {
  return clamp01((liftFrame(index, progress).bar[1] - HOLDING.bar[1]) / (DEEPEST - HOLDING.bar[1]));
}

/** `count + 1` heights across one rep's mark. */
export function repShape(index: number, count = 26): number[] {
  return Array.from({ length: count + 1 }, (_, i) => repDepth(index, i / count));
}

/* ---------------- the set's clock ---------------- */

const M = scan.motion;
export type SetMoment = Readonly<{ rep: number; progress: number; done: number; over: boolean }>;
const STARTS = REPS.reduce<number[]>((starts, rep, index) => {
  starts.push(index === 0 ? M.leadInMs : starts[index - 1] + repSeconds(REPS[index - 1]) * 1000 + M.betweenRepsMs);
  return starts;
}, []);
export const SET_MS = STARTS[REPS.length - 1] + repSeconds(REPS[REPS.length - 1]) * 1000;

/** Which rep is on, how far through it is and how many are finished, `ms` into the set. */
export function setMoment(ms: number): SetMoment {
  let rep = 0;
  for (let i = 0; i < REPS.length; i += 1) if (ms >= STARTS[i]) rep = i;
  const progress = clamp01((ms - STARTS[rep]) / (repSeconds(REPS[rep]) * 1000));
  const done = progress >= 1 ? rep + 1 : rep;
  return { rep, progress, done, over: done >= REPS.length };
}

export const clock = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;

/* ---------------- taking the bar, and the finish ---------------- */

/** Hands to the bar and a small dip to get under it (0–0.55), then standing up with it (0.55–1). */
export function takeBar(u: number): { solved: readonly number[]; bar: Point } {
  if (u >= 1) return { solved: HOLDING.solved, bar: HOLDING.bar };
  if (u < 0.55) return { solved: foldRig(standAt(ANKLE[0]), UNDER_BAR.solved, easeInOut(u / 0.55)), bar: RACKED_BAR };
  const rise = easeInOut((u - 0.55) / 0.45);
  const solved = foldRig(UNDER_BAR.solved, HOLDING.solved, rise);
  return { solved, bar: [RACKED_BAR[0], lerp(RACKED_BAR[1], HOLDING.bar[1], rise)] };
}

/** After the last rep the lifter leaves the bar on its hooks and takes one small step clear of it. */
const CLEAR_STRIDE = 13;
export const CHEER_X = ANKLE[0] - 2 * LEG * sin(CLEAR_STRIDE);
export function stepClear(u: number): readonly number[] {
  if (u >= 1) return standAt(CHEER_X);
  const pace = walkPose(u, 1, ANKLE[0], -1, CLEAR_STRIDE).solved;
  if (u < 0.45) return foldRig(HOLDING.solved, pace, easeInOut(u / 0.45));
  return u > 0.85 ? foldRig(pace, standAt(CHEER_X), (u - 0.85) / 0.15) : pace;
}

const DIP = plant(poseFrom({ pelvis: 16, spine: 6, neck: -12, hipNear: 50, kneeNear: 58, ankleNear: 24, hipFar: 50, kneeFar: 58, ankleFar: 24,
  shoulderNear: -34, elbowNear: 24, shoulderFar: -28, elbowFar: 28 }), 'near', CHEER_X);
/** Arms opened out: seen from the side, one goes straight up behind the head and the other reaches ahead. */
const openArms = (near: number, far: number) => ({ shoulderNear: near, elbowNear: 4, shoulderFar: far, elbowFar: 8 });
const ON_TOES = solveRig(poseFrom({ pelvis: -3, spine: -8, neck: -14, hipNear: -3, kneeNear: 0, ankleNear: -26, hipFar: -3, kneeFar: 0, ankleFar: -26,
  ...openArms(140, 194) }), 'nearToe', [CHEER_X + 24, ANKLE[1] + 6]);
export const CHEERING = plant(poseFrom({ spine: -5, neck: -12, ...openArms(134, 188) }), 'near', CHEER_X);
/** Where the raised hand is, in rig units: the finish hangs its thread from here. */
export const HELD_AT: Point = contactAt(CHEERING, 'farPalm');

/** One rise of joy: dip, up onto the toes with both arms high, settle. */
export function cheer(u: number): readonly number[] {
  if (u >= 1) return CHEERING;
  if (u < 0.3) return foldRig(standAt(CHEER_X), DIP, easeInOut(u / 0.3));
  if (u < 0.62) return foldRig(DIP, ON_TOES, easeOut((u - 0.3) / 0.32));
  return foldRig(ON_TOES, CHEERING, easeInOut((u - 0.62) / 0.38));
}

/* ---------------- the coach in the pause sheet ---------------- */

export const COACH_OPENERS = [
  { ask: 'How low should I go?', answer: 'As low as you can with your heels down and the bar steady. Aim for about the same spot each rep.' },
  { ask: 'Where should I look?', answer: 'Pick a spot on the wall ahead, a little below eye level, and stay with it all the way up.' },
  { ask: 'Can I use less weight?', answer: 'Of course. A lighter set still counts. Change the weight before you carry on.' },
] as const;
export const COACH_OTHER = 'Thanks for asking. This is a sample, so I can’t answer that one here. In the app, your coach replies in this spot.';
