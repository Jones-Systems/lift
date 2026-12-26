// Filming a set: the words, the sample set's clock, and every pose the paper figure moves through on the way: walking
// into view, taking the bar and stepping back with it, the reps themselves, and putting it back. Nothing here is a
// camera: the "picture" is the paper figure moving through the next set's own sample reps at their true speed. Every
// pose is a list of hinge angles or a solved rig, so the figure only ever folds.
import { poseFrom } from '../../shared/figure/clip';
import { RIG_PARTS, solveRig, type Joint } from '../../shared/figure/rig';
import { scan } from './scan.tokens';
import { NEXT_SET, REVIEW_ANCHOR, reviewFrame, repSeconds, type Point } from './reviewModel';

/* ---------------- what is being filmed ---------------- */

export const REPS = NEXT_SET.reps;
export const FILM = { exercise: NEXT_SET.exercise, set: NEXT_SET.set } as const;
export const FILM_LINE = `Set ${NEXT_SET.set} of ${NEXT_SET.sets} · ${NEXT_SET.load}`;
export const STOPS = `Stops by itself after ${REPS.length} reps.`;
export const repsText = (count: number) => `${count} ${count === 1 ? 'rep' : 'reps'}`;

export const filmedText = (count: number) => (count > 0 ? `${repsText(count)} filmed so far.` : 'No reps filmed yet.');

/** What the camera looks for: a short name for its mark, and the words shown and spoken when it is true. */
export const CHECKS = [
  { short: 'Head to feet', said: ['Head and feet', 'in view.'] },
  { short: 'Side-on', said: ['Side-on', 'to the phone.'] },
  { short: 'Bar', said: ['Bar in view.'] },
] as const;

/** Every message is a few short lines, so that it can be set very large. */
export type Lines = readonly string[];
export const spoken = (lines: Lines) => lines.join(' ');

export const SAY = {
  walk: ['Walk to', 'your spot.'],
  closer: ['One more', 'step back.'],
  clear: ['Clear view.', 'You’re set.'],
  count: ['Filming in'],
  take: ['Take the bar', 'when you’re ready.'],
  cue: ['Chest tall', 'as you stand.'],
  paused: ['Paused.'],
} as const satisfies Record<string, Lines>;
export const COUNTED = ['Filming in three.', 'Two.', 'One.'] as const;
/** Said once per finished rep: a plain count, never a judgement in the middle of a set. */
export const REP_LINES: readonly Lines[] = [['One.'], ['Two.'], ['Three.'], ['Four.', 'One more.'], ['Five.', 'Rack the bar.']];

export const TIPS = [
  { id: 'side', short: 'To the side', title: 'Put the phone to the side of your rack', text: 'From there it sees you side-on, and the bar.' },
  { id: 'prop', short: 'Hip high', title: 'Hip high', text: 'A stool and a few books work well.' },
  { id: 'back', short: 'Three steps', title: 'Three big steps away', text: 'Far enough to see your head and your feet.' },
] as const;

export const CAN_TELL = ['Where the bar travels', 'How low you go', 'How long each part takes'] as const;
export const CANT_TELL = ['Your knees or feet from the front', 'How heavy it feels', 'How you feel'] as const;

/* ---------------- folding between solved rigs ---------------- */

export const lerp = (from: number, to: number, u: number) => from + (to - from) * u;
export const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
export const easeInOut = (u: number) => (u < 0.5 ? 2 * u * u : 1 - ((-2 * u + 2) ** 2) / 2);
export const easeOut = (u: number) => 1 - (1 - u) ** 3;
/** How far through [from, from + span] a clock is, 0–1. */
export const through = (now: number, from: number, span: number) => clamp01((now - from) / span);
/** Builds a solved rig from every card's own angle and the place of the hips, so no card leaves its hinge. */
function build(turn: (card: number) => number, hips: Point): number[] {
  const out: number[] = new Array(RIG_PARTS.length * 3);
  for (let i = 0; i < RIG_PARTS.length; i += 1) {
    const { parent, pivot } = RIG_PARTS[i];
    out[i * 3 + 2] = turn(i);
    if (parent < 0) { [out[i * 3], out[i * 3 + 1]] = hips; continue; }
    const radians = (out[parent * 3 + 2] * Math.PI) / 180;
    const dx = pivot[0] - RIG_PARTS[parent].pivot[0];
    const dy = pivot[1] - RIG_PARTS[parent].pivot[1];
    out[i * 3] = out[parent * 3] + dx * Math.cos(radians) - dy * Math.sin(radians);
    out[i * 3 + 1] = out[parent * 3 + 1] + dx * Math.sin(radians) + dy * Math.cos(radians);
  }
  return out;
}

/** Part-way between two solved rigs: every card turns and the figure folds. */
export function foldRig(from: readonly number[], to: readonly number[], u: number): readonly number[] {
  if (u <= 0) return from;
  if (u >= 1) return to;
  return build((i) => lerp(from[i * 3 + 2], to[i * 3 + 2], u), [lerp(from[0], to[0], u), lerp(from[1], to[1], u)]);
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

/**
 * One sideways step, away from the phone: first one foot is lifted and set down, then the other. Seen from the side
 * the figure stays where it is and only gets a little smaller; the scene does that part.
 */
export function sideStep(u: number): readonly number[] {
  const first = u < 0.5;
  const lift = Math.sin(Math.PI * ((u * 2) % 1));
  const bent = { hip: 2 + 16 * lift, knee: 30 * lift, ankle: 14 * lift };
  const still = { hip: 2, knee: 0, ankle: 0 };
  const near = first ? bent : still;
  const far = first ? still : bent;
  return plant(poseFrom({ pelvis: 2, neck: -2, shoulderNear: 7 + 5 * lift, elbowNear: 12, shoulderFar: -5 * lift, elbowFar: 14,
    hipNear: near.hip, kneeNear: near.knee, ankleNear: near.ankle, hipFar: far.hip, kneeFar: far.knee, ankleFar: far.ankle }), first ? 'far' : 'near', ANKLE[0]);
}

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

/* ---------------- holding the bar ---------------- */

/** One step back from the stand before the first rep, so that the squat is clear of the hooks. */
export const LIFT_STEP = 36;
const CARRY_STRIDE = (Math.asin(LIFT_STEP / (2 * LEG)) * 180) / Math.PI;

const SHOULDER = 3;
const FIRST_LEG_CARD = 9;
const atStand = reviewFrame(REPS[0], 0);
/** Standing with the bar on the back, at the stand and one step back from it. */
const HELD = atStand.solved;
export const HOLDING: LiftFrame = { solved: shiftRig(HELD, -LIFT_STEP), bar: [atStand.bar[0] - LIFT_STEP, atStand.bar[1]], trace: '' };
/** The hooks hold the bar a touch lower than the lifter does, so taking it is a small, visible lift. */
export const RACKED_BAR: Point = [atStand.bar[0], atStand.bar[1] + 4];
const UNDER_BAR = reviewFrame(REPS[0], 0.13).solved;
const BAR_FROM_SHOULDER: Point = [atStand.bar[0] - HELD[SHOULDER * 3], atStand.bar[1] - HELD[SHOULDER * 3 + 1]];

export type Holding = Readonly<{ solved: readonly number[]; bar: Point }>;
export type LiftFrame = Holding & Readonly<{ trace: string }>;

/** Hands to the bar and a small dip to get under it (0–0.55), then standing up with it (0.55–1). At the stand. */
function takeBar(u: number): Holding {
  if (u < 0.55) return { solved: foldRig(standAt(ANKLE[0]), UNDER_BAR, easeInOut(u / 0.55)), bar: RACKED_BAR };
  const rise = easeInOut(Math.min(1, (u - 0.55) / 0.45));
  return { solved: foldRig(UNDER_BAR, HELD, rise), bar: [RACKED_BAR[0], lerp(RACKED_BAR[1], atStand.bar[1], rise)] };
}

/** One step with the bar on the back. The legs walk; the back, the arms and the bar stay exactly as they are. */
function carry(u: number, direction: 1 | -1): Holding {
  const startX = direction < 0 ? ANKLE[0] : ANKLE[0] - LIFT_STEP;
  const from = direction < 0 ? HELD : HOLDING.solved;
  const to = direction < 0 ? HOLDING.solved : HELD;
  const pace = walkPose(u, 1, startX, direction, CARRY_STRIDE).solved;
  const walking = build((i) => (i >= FIRST_LEG_CARD ? pace[i * 3 + 2] : HELD[i * 3 + 2]), [pace[0], pace[1]]);
  const solved = u < 0.18 ? foldRig(from, walking, u / 0.18) : u > 0.82 ? foldRig(walking, to, (u - 0.82) / 0.18) : walking;
  return { solved, bar: [solved[SHOULDER * 3] + BAR_FROM_SHOULDER[0], solved[SHOULDER * 3 + 1] + BAR_FROM_SHOULDER[1]] };
}

const M = scan.motion;
const TAKEN = M.readyMs + M.takeMs;
/** From standing at the stand to standing ready for the first rep. */
export const INTRO_MS = TAKEN + 200 + M.carryMs + M.settleMs;
export function takingBar(ms: number): Holding {
  if (ms < TAKEN + 200) return takeBar(through(ms, M.readyMs, M.takeMs));
  return carry(through(ms, TAKEN + 200, M.carryMs), -1);
}

/** How far into the lift a held frame is, 0 standing and 1 at the bottom, from the bar alone. */
const sunk = (from: Holding) => clamp01((from.bar[1] - HOLDING.bar[1]) / (DEEPEST - HOLDING.bar[1]));
/** True while the bar is still on its hooks or on its way back to them. */
const atHooks = (from: Holding) => from.bar[0] > HOLDING.bar[0] + 1;

/** How long it takes to put the bar back from wherever the lifter is. */
export const putBackMs = (from: Holding) => (atHooks(from) ? M.rackMs : M.standUpMs * sunk(from) + M.carryMs + M.rackMs);

/** Stand up if need be, one step in, and the bar goes back onto its hooks. Ends standing at the stand, hands free. */
export function putBack(from: Holding, ms: number): Holding {
  const stand = standAt(ANKLE[0]);
  if (atHooks(from)) {
    const u = easeInOut(through(ms, 0, M.rackMs));
    return { solved: foldRig(from.solved, stand, u), bar: [lerp(from.bar[0], RACKED_BAR[0], u), lerp(from.bar[1], RACKED_BAR[1], u)] };
  }
  const up = M.standUpMs * sunk(from);
  if (ms < up) {
    const u = easeInOut(ms / up);
    return { solved: foldRig(from.solved, HOLDING.solved, u), bar: [lerp(from.bar[0], HOLDING.bar[0], u), lerp(from.bar[1], HOLDING.bar[1], u)] };
  }
  if (ms < up + M.carryMs) return carry((ms - up) / M.carryMs, 1);
  return takeBar(1 - through(ms, up + M.carryMs, M.rackMs));
}

/* ---------------- the finish ---------------- */

/** One small step clear of the bar, back to where the set was lifted. */
const CLEAR_X = ANKLE[0] - LIFT_STEP;
/** A breath in, then the shoulders drop and the lifter stands tall, looking up along their own line. */
const BREATH = plant(poseFrom({ pelvis: 1, spine: 3, neck: 3, shoulderNear: 13, elbowNear: 18, shoulderFar: 7, elbowFar: 20, hipNear: 1, hipFar: 1 }), 'near', CLEAR_X);
export const TALL = plant(poseFrom({ pelvis: 0, spine: -3, neck: -10, shoulderNear: 0, elbowNear: 6, shoulderFar: -6, elbowFar: 9 }), 'near', CLEAR_X);

export const FINISH_POSE_MS = M.clearMs + M.breathMs;
export function finishPose(ms: number): readonly number[] {
  const clear = through(ms, 0, M.clearMs);
  if (clear < 1) {
    const pace = walkPose(clear, 1, ANKLE[0], -1, CARRY_STRIDE).solved;
    if (clear < 0.2) return foldRig(standAt(ANKLE[0]), pace, clear / 0.2);
    return clear > 0.8 ? foldRig(pace, standAt(CLEAR_X), (clear - 0.8) / 0.2) : pace;
  }
  const breath = through(ms, M.clearMs, M.breathMs);
  if (breath < 0.42) return foldRig(standAt(CLEAR_X), BREATH, easeInOut(breath / 0.42));
  return foldRig(BREATH, TALL, easeInOut((breath - 0.42) / 0.58));
}

/* ---------------- the reps, solved once ---------------- */

const FRAMES = 72;
type CachedRep = Readonly<{ solved: readonly (readonly number[])[]; bar: readonly Point[]; trace: readonly string[] }>;
const cache: (CachedRep | undefined)[] = [];
const two = (value: number) => Math.round(value * 100) / 100;

/** A rep's frames, one step back from the stand, solved the first time they are needed and kept. */
export function cachedRep(index: number): CachedRep {
  const kept = cache[index];
  if (kept) return kept;
  const solved: number[][] = [];
  const bar: Point[] = [];
  const trace: string[] = [];
  let line = '';
  for (let i = 0; i <= FRAMES; i += 1) {
    const frame = reviewFrame(REPS[index], i / FRAMES);
    solved.push(shiftRig(frame.solved, -LIFT_STEP));
    bar.push([frame.bar[0] - LIFT_STEP, frame.bar[1]]);
    line += `${i ? 'L' : 'M'}${two(frame.bar[0] - LIFT_STEP)} ${two(frame.bar[1])}`;
    trace.push(line);
  }
  const next = { solved, bar, trace };
  cache[index] = next;
  return next;
}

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

/** How deep the bar is through a rep, 0 at the top and 1 at the set's deepest point: the shape of a rep's line. */
const DEEPEST = Math.max(...REPS.map((rep) => reviewFrame(rep, (rep.seconds.down + 0.01) / repSeconds(rep)).bar[1]));
export function repDepth(index: number, progress: number): number {
  return clamp01((liftFrame(index, progress).bar[1] - HOLDING.bar[1]) / (DEEPEST - HOLDING.bar[1]));
}

const shapes: number[][] = [];
const SHAPE_STEPS = 32;
/** One rep's line as heights, evenly spaced through its time. */
export function repShape(index: number): readonly number[] {
  shapes[index] ??= Array.from({ length: SHAPE_STEPS + 1 }, (_, i) => repDepth(index, i / SHAPE_STEPS));
  return shapes[index];
}

/* ---------------- the set's clock ---------------- */

export type SetMoment = Readonly<{ rep: number; progress: number; done: number; over: boolean }>;

/** Which rep is on, how far through it is and how many are finished, `ms` after the first rep of this take starts. */
export function setMoment(ms: number, first: number): SetMoment {
  let rep = first;
  let start = 0;
  for (;;) {
    const length = repSeconds(REPS[rep]) * 1000;
    if (rep === REPS.length - 1 || ms < start + length + M.betweenRepsMs) {
      const progress = clamp01((ms - start) / length);
      const done = progress >= 1 ? rep + 1 : rep;
      return { rep, progress, done, over: done >= REPS.length };
    }
    start += length + M.betweenRepsMs;
    rep += 1;
  }
}

export const clock = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;

/* ---------------- the coach in the pause sheet ---------------- */

const STOP_FIRST = 'If something doesn’t feel right, stop and put the bar back.';
export const COACH_OPENERS = [
  { ask: 'How low should I go?', answer: 'As low as you can with your heels down and the bar steady. Aim for about the same spot each rep.' },
  { ask: 'Can I use less weight?', answer: 'Yes. Take some off before you carry on. A lighter set still counts.' },
  { ask: 'Something doesn’t feel right', answer: `${STOP_FIRST} Sit down for a while, and ask someone near you if you need help.` },
] as const;
const DISCOMFORT = /pain|hurt|ache|aching|sore|odd|dizzy|faint|sick|unwell|tight|pinch|twinge|strain|numb|feel right|not right/i;
/** A typed question gets an honest sample answer; one about discomfort always hears the same thing first. */
export function coachAnswer(question: string): string {
  const ready = COACH_OPENERS.find((item) => item.ask === question);
  if (ready) return ready.answer;
  const rest = 'This is a sample, so I can’t answer more here. In the app, your coach replies in this spot.';
  return DISCOMFORT.test(question) ? `${STOP_FIRST} ${rest}` : `Thanks for asking. ${rest}`;
}
