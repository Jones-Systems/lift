// What the host needs on top of the shared engine when its hands are empty. The engine always closes a hand round whatever
// it holds, so with nothing to hold it makes a fist: here the hand is relaxed or open instead. And the rep gets an even
// pace of its own. Everything else is the engine's.
import { SIDES, type Body, type Side } from '../../shared/figure3d/body';
import { parseExercise, read } from '../../shared/figure3d/exercise';
import { len, mul, rotate, slerp, sub, turn, type Vec } from '../../shared/figure3d/math';
import { createClip, phaseAt, type Clip } from '../../shared/figure3d/motion';
import { at, closeHand, measure, solveArmAngles, solveHelpers, type Bones, type Grasp } from '../../shared/figure3d/solve';
import { compileTrack, type Track } from '../../shared/figure3d/track';
import type { Move, MoveId } from './index';

/** How far each finger is bent at its three joints, added up from the knuckle, in degrees; then the thumb, out from the palm. */
type Shape = { fingers: Record<'i' | 'm' | 'r' | 'l', readonly [number, number, number]>; thumb: readonly [number, number, number]; /** Degrees the fingers spread. */ spread: number };
const EASY: Shape = { fingers: { i: [12, 32, 42], m: [18, 42, 54], r: [23, 49, 62], l: [26, 52, 66] }, thumb: [20, 8, 10], spread: 2 };
const OPEN: Shape = { fingers: { i: [0, 6, 10], m: [3, 9, 14], r: [5, 13, 18], l: [6, 14, 20] }, thumb: [-12, -4, 0], spread: 7 };
const FLAT: Shape = { fingers: { i: [3, 11, 16], m: [5, 14, 20], r: [6, 16, 23], l: [8, 18, 26] }, thumb: [10, 4, 6], spread: 3 };
const CHIN: Shape = { fingers: { i: [30, 62, 78], m: [54, 118, 150], r: [62, 130, 165], l: [66, 134, 168] }, thumb: [-8, 0, 0], spread: 0 };
const FIST: Shape = { fingers: { i: [52, 116, 146], m: [56, 124, 156], r: [60, 128, 162], l: [62, 130, 164] }, thumb: [16, 6, 14], spread: 0 };
/** Empty hands at the start and at the far end of a move. */
const SHAPES: Partial<Record<MoveId, readonly [Shape, Shape]>> = {
  wave: [OPEN, OPEN], offer: [EASY, OPEN], think: [CHIN, CHIN], heart: [FLAT, FLAT], stretch: [EASY, OPEN], cheer: [FIST, OPEN],
  'sit-to-stand': [EASY, FLAT], squat: [EASY, FLAT], hinge: [EASY, FLAT], 'reach-press': [EASY, OPEN], 'lift-up': [FLAT, OPEN],
};
const X: Vec = [1, 0, 0], Y: Vec = [0, 1, 0], Z: Vec = [0, 0, 1], FAN = { i: 1, m: 0.1, r: -0.8, l: -1.9 } as const;

function shaped(body: Body, S: Side, shape: Shape): Grasp {
  const q = body.arm[S].hand, k = S === 'L' ? 1 : -1, out: Grasp = {};
  for (const f of ['i', 'm', 'r', 'l'] as const) {
    // The hand was sculpted with its fingers apart and a little bent, so that is taken off first.
    body.arm[S].fingers[f].forEach(([aside, bent], i) => { out[f + (i + 1) + S] = mul(turn(rotate(q, X), bent - shape.fingers[f][i]), turn(rotate(q, Z), k * FAN[f] * shape.spread - aside)); });
  }
  let r = turn(X, 0);
  ['thA', 'thB', 'thC'].forEach((n, i) => { r = mul(r, turn(rotate(q, Y), -k * shape.thumb[i])); out[n + S] = r; });
  return out;
}

const DIGITS = ['i', 'm', 'r', 'l'].map((f) => [1, 2, 3].map((n) => f + n)).concat([['thA', 'thB', 'thC']]);
function put(body: Body, bones: Bones, S: Side, hand: readonly [Grasp, Grasp], depth: number): void {
  const { r } = bones['hand' + S];
  for (const digit of DIGITS) {
    let parent = 'hand' + S;
    for (const n of digit) { const name = n + S; bones[name] = { r: mul(r, slerp(hand[0][name], hand[1][name], depth)), p: at(body, bones, parent, body.rest[name]) }; parent = name; }
  }
}

/** Steps in which a rep is measured before it is paced. */
const STEPS = 48;
const WATCHED: readonly (readonly [string, number])[] = [['pelvis', 1], ['head', 1], ['tibL', 0.5], ['ulnaL', 0.7], ['handL', 0.7]];
/**
 * The engine paces a rep by the path of the load, which suits a weight. An empty-handed body that starts to bend, or arms
 * that only open, hardly move their centre of mass at first, so the joints would jump ahead of it. Here the pace is even
 * over all the eye can see: hips, head, knees, elbows and hands together.
 */
function evenly(clip: Clip): Clip {
  const { exercise: e, seconds } = clip, { start, out } = e.tempo;
  const outward = (x: number): number => (start + out * Math.min(x, 0.99999)) / seconds;
  const seen: [number, number][] = [];
  let far = 0, last = clip.pose(outward(0)).bones;
  for (let i = 0; i <= STEPS; i += 1) {
    const { bones } = clip.pose(outward(i / STEPS));
    far += WATCHED.reduce((sum, [name, weight]) => sum + weight * len(sub(bones[name].p, last[name].p)), 1e-6);
    seen.push([far, i / STEPS]); last = bones;
  }
  for (const point of seen) point[0] = (point[0] - 1e-6) / (far - 1e-6);
  return {
    ...clip,
    pose: (t) => {
      const { phase, x, depth } = phaseAt(e, t), speed = Math.sin(Math.PI * x);
      return { ...clip.pose(outward(read(seen, depth))), depth, phase, effort: phase === 'lift' ? 0.78 + 0.22 * speed : phase === 'lower' ? 0.62 + 0.08 * speed : phase === 'end' ? 0.74 : 0.55 };
    },
  };
}

const other = (name: string): string => name.replace(/[LR]$/, (S) => (S === 'L' ? 'R' : 'L'));
/** The same pose seen in a mirror. The engine's joints are even from side to side, so it fits the same body. */
function mirrored(bones: Bones): Bones {
  return Object.fromEntries(Object.entries(bones).map(([name, { r, p }]) => [other(name), { r: [r[0], -r[1], -r[2], r[3]], p: [-p[0], p[1], p[2]] }]));
}
/** Degrees each arm swings to either side, and how much the elbow bends with it. Forward goes further than back. */
const SWING = { arm: 20, more: 4, bend: 12, fold: 8 };
/** How gently the walk starts and ends: 0 keeps one even speed, 1 would come to a stop. */
const SOFT = 0.4;
/** A walk on the spot. `clip` is one step, from standing to the right knee raised. First the left knee rises, then the right. */
function walking(body: Body, clip: Clip): Clip {
  const { exercise: e, seconds } = clip, { rear } = e.feet, arms = e.hands, deg = 180 / Math.PI;
  if (!rear || arms.mode !== 'free') return clip;
  const over = read(rear.shift, 1), upward = (x: number): number => e.tempo.out * Math.min(x, 0.99999) / seconds;
  // The engine paces the step by its load. The hips go sideways evenly with the joints, so they tell how far each moment is into the step.
  const seen = Array.from({ length: STEPS + 1 }, (_, i): [number, number] => [clip.pose(upward(i / STEPS)).bones.pelvis.p[0] / over + i * 1e-7, i / STEPS]);
  const hang = { elevation: read(arms.elevation, 0) / deg, plane: read(arms.plane, 0) / deg };
  const out = Math.sin(hang.elevation) * Math.cos(hang.plane), ahead = Math.asin(Math.sin(hang.elevation) * Math.sin(hang.plane)) * deg;
  return {
    ...clip,
    pose: (t) => {
      const soft = 2 * Math.PI * t - SOFT * Math.sin(2 * Math.PI * t), sway = Math.sin(soft), share = Math.abs(sway), left = sway > 0;
      const step = clip.pose(upward(read(seen, share))), bones = left ? mirrored(step.bones) : step.bones;
      for (const S of SIDES) {
        // The arm on the side of the raised knee goes back, the other one forward.
        const s = (S === 'L') === left ? -share : share, a = (ahead + SWING.arm * s + SWING.more * s * s) / deg;
        solveArmAngles(body, bones, S, { elevation: Math.atan2(Math.hypot(out, Math.sin(a)), Math.cos(a)) * deg, plane: Math.atan2(Math.sin(a), out) * deg, rotation: read(arms.rotation, 0), elbow: read(arms.bend, 0) + SWING.bend * s + SWING.fold * s * s, pronation: read(arms.pronation, 0) }, { retract: read(e.pose.retract, 0) - 4 * s, elevate: read(e.pose.elevate, 0) });
      }
      solveHelpers(body, bones);
      return { ...step, bones, angles: { L: measure(body, bones, 'L'), R: measure(body, bones, 'R') }, com: left ? [-step.com[0], step.com[1], step.com[2]] : step.com, depth: share, phase: Math.cos(soft) * sway > 0 ? 'lift' : 'lower' };
    },
  };
}

/** The engine's clip, with hands and a pace that suit the move. Weights and bars are left to the engine. */
export function clipOf(body: Body, move: Move): Clip {
  const parsed = parseExercise(move.file);
  if (!parsed.ok) throw new Error(`${move.id}: ${parsed.errors.join('; ')}`);
  const e = parsed.exercise, clip = createClip(body, e);
  if (e.hands.mode !== 'free' || e.load.kind !== 'none') return clip;
  const paced = move.id === 'march' ? walking(body, clip) : e.feet.rear ? clip : evenly(clip);
  const shapes = SHAPES[move.id] ?? [EASY, EASY];
  const hands = (['L', 'R'] as const).map((S): [Side, [Grasp, Grasp]] => { const held = move.band && closeHand(body, S, 'grip', 0); return [S, held ? [held, held] : [shaped(body, S, shapes[0]), shaped(body, S, shapes[1])]]; });
  return { ...paced, pose: (t) => { const p = paced.pose(t); for (const [S, hand] of hands) put(body, p.bones, S, hand, p.depth); return p; } };
}

/** Solves a move once, ready for sampleTrack. Use this rather than compileTrack, or bare hands come out as fists. */
export function compileMove(body: Body, move: Move): Track {
  const clip = clipOf(body, move);
  return compileTrack(body, clip.exercise, clip);
}
