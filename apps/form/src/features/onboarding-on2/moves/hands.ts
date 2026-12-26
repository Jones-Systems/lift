// What the host needs on top of the shared engine when its hands are empty. The engine always closes a hand round whatever
// it holds, so with nothing to hold it makes a fist: here the hand is relaxed or open instead. And the rep gets an even
// pace of its own. Everything else is the engine's.
import { SIDES, type Body, type Side } from '../../shared/figure3d/body';
import { parseExercise, read } from '../../shared/figure3d/exercise';
import { add, len, mul, rotate, slerp, sub, turn, type Vec } from '../../shared/figure3d/math';
import { createClip, phaseAt, type Clip } from '../../shared/figure3d/motion';
import { at, centreOfMass, closeHand, kneeDistance, measure, solveArmAngles, solveHelpers, solveLeg, type ArmAngles, type Bones, type Grasp } from '../../shared/figure3d/solve';
import { compileTrack, type Track } from '../../shared/figure3d/track';
import type { Move, MoveId } from './index';

/** How far each finger is bent at its three joints, added up from the knuckle, in degrees; then the thumb, out from the palm. */
type Shape = { fingers: Record<'i' | 'm' | 'r' | 'l', readonly [number, number, number]>; thumb: readonly [number, number, number]; /** Degrees the fingers spread. */ spread: number };
const EASY: Shape = { fingers: { i: [12, 32, 42], m: [18, 42, 54], r: [23, 49, 62], l: [26, 52, 66] }, thumb: [20, 8, 10], spread: 2 };
const OPEN: Shape = { fingers: { i: [0, 6, 10], m: [3, 9, 14], r: [5, 13, 18], l: [6, 14, 20] }, thumb: [-12, -4, 0], spread: 7 };
const FLAT: Shape = { fingers: { i: [3, 11, 16], m: [5, 14, 20], r: [6, 16, 23], l: [8, 18, 26] }, thumb: [10, 4, 6], spread: 3 };
const CHIN: Shape = { fingers: { i: [30, 62, 78], m: [54, 118, 150], r: [62, 130, 165], l: [66, 134, 168] }, thumb: [-8, 0, 0], spread: 0 };
const FIST: Shape = { fingers: { i: [52, 116, 146], m: [56, 124, 156], r: [60, 128, 162], l: [62, 130, 164] }, thumb: [16, 6, 14], spread: 0 };
/** Empty hands at the start and at the far end of a move, easy unless set. Only the right hand waves. */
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
function evenly(clip: Clip, watched = WATCHED): Clip {
  const { exercise: e, seconds } = clip, { start, out } = e.tempo;
  const outward = (x: number): number => (start + out * Math.min(x, 0.99999)) / seconds;
  const seen: [number, number][] = [];
  let far = 0, last = clip.pose(outward(0)).bones;
  for (let i = 0; i <= STEPS; i += 1) {
    const { bones } = clip.pose(outward(i / STEPS));
    far += watched.reduce((sum, [name, weight]) => sum + weight * len(sub(bones[name].p, last[name].p)), 1e-6);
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

/** One slow circle of both shoulders with the fingertips resting on them: up, back, down and round to the front. The elbows draw it. */
const circling = (body: Body, clip: Clip): Clip => ({
  ...clip,
  pose: (t) => {
    const p = clip.pose(0), a = 2 * Math.PI * t, up = Math.sin(a), back = -Math.cos(a);
    for (const S of SIDES) {
      solveArmAngles(body, p.bones, S, { elevation: 52 + 17 * up + 2 * back, plane: 48 - 24 * back, rotation: 36 + 3 * up + 19 * back, elbow: 142, pronation: 9, wrist: -56 }, { retract: 4 + 15 * back, elevate: 7 + 9 * up });
    }
    solveHelpers(body, p.bones);
    return { ...p, angles: { L: measure(body, p.bones, 'L'), R: measure(body, p.bones, 'R') }, depth: (1 + back) / 2, phase: t % 1 < 0.5 ? 'lift' : 'lower' };
  },
});

/** Once with the left leg and once with the right, each in half of the file's time. `clip` does it with the right. */
const bothSides = (body: Body, clip: Clip): Clip => ({
  ...clip,
  pose: (t) => {
    const p = clip.pose((2 * t) % 1);
    if (t % 1 >= 0.5) return p;
    const bones = mirrored(p.bones);
    return { ...p, bones, angles: { L: measure(body, bones, 'L'), R: measure(body, bones, 'R') }, com: [-p.com[0], p.com[1], p.com[2]] };
  },
});

const TRUNK = ['pelvis', 'L5', 'L4', 'L3', 'L2', 'L1', 'thorax', 'neckA', 'neckB', 'head'];
/** Degrees, at the start and at the far end of the rep. Positive tips the head toward the figure's right. */
type Lean = readonly [number, number];
type Arms = readonly [ArmAngles, ArmAngles];
/** Someone standing with their weight on the left leg: that hip rises, the shoulder above it drops, and the head tilts back. */
type Stance = { /** Metres the hips move over the left foot. */ over: number; hips: Lean; chest: Lean; head: Lean; /** Where an arm does not follow the file. */ left?: Arms; right?: Arms };
const between = (a: ArmAngles, b: ArmAngles, d: number): ArmAngles => Object.fromEntries((Object.keys(a) as (keyof ArmAngles)[]).map((k) => [k, a[k]! + (b[k]! - a[k]!) * d])) as ArmAngles;
/** The file's move on the same two footprints, standing the way people do: on one leg more than the other. */
const onOneHip = (stance: Stance) => (body: Body, clip: Clip): Clip => {
  const { exercise: e } = clip, paced = evenly(clip), arms = e.hands;
  if (arms.mode !== 'free') return paced;
  return {
    ...paced,
    pose: (t) => {
      const p = paced.pose(t), { bones, depth: d } = p, lean = ([a, b]: Lean): number => a + (b - a) * d;
      const hips = lean(stance.hips), chest = lean(stance.chest), head = lean(stance.head), ankles = { L: bones.footL.p, R: bones.footR.p };
      const roll = (i: number): number => (i <= 6 ? hips + (chest - hips) * i / 6 : chest + (head - chest) * (i - 6) / 3);
      const upright = TRUNK.map((name) => bones[name].r), placed = add(bones.pelvis.p, [stance.over, 0, 0]);
      const stand = (pelvis: Vec): void => TRUNK.forEach((name, i) => { bones[name] = { r: mul(turn(Z, roll(i)), upright[i]), p: i ? at(body, bones, TRUNK[i - 1], body.rest[name]) : pelvis }; });
      stand(placed);
      // The left leg stands nearly straight, which sets how high the hips are. The right one takes up the slack.
      const hip = sub(at(body, bones, 'pelvis', body.leg.L.hip), ankles.L), reach = kneeDistance(body, 'L', 4);
      stand(add(placed, [0, Math.sqrt(reach * reach - hip[0] * hip[0] - hip[2] * hip[2]) - hip[1], 0]));
      for (const S of SIDES) {
        solveLeg(body, bones, S, ankles[S], rotate(turn(Y, S === 'L' ? e.feet.toeOut : 2 - e.feet.toeOut), Z));
        const own = S === 'L' ? stance.left : stance.right, bent = own ? between(own[0], own[1], d) : { elevation: read(arms.elevation, d), plane: read(arms.plane, d), rotation: read(arms.rotation, d), elbow: read(arms.bend, d), pronation: read(arms.pronation, d), wrist: read(e.pose.wrist, d) };
        solveArmAngles(body, bones, S, bent, { retract: read(e.pose.retract, d), elevate: read(e.pose.elevate, d) });
      }
      solveHelpers(body, bones);
      return { ...p, bones, angles: { L: measure(body, bones, 'L'), R: measure(body, bones, 'R') }, com: centreOfMass(body, bones) };
    },
  };
};
const arm = (elevation: number, plane: number, rotation: number, elbow: number, pronation: number, wrist: number): ArmAngles => ({ elevation, plane, rotation, elbow, pronation, wrist });

/** How a few moves are led. The rest get an even pace. */
const LED: Partial<Record<MoveId, (body: Body, clip: Clip) => Clip>> = {
  wave: onOneHip({ over: 0.045, hips: [5, 5.6], chest: [-3, -3.8], head: [4, 6], left: [arm(12, 20, -4, 16, 84, 0), arm(13, 20, -4, 18, 84, 0)] }),
  proud: onOneHip({
    over: 0.05, hips: [5.5, 5.5], chest: [-2, -2.4], head: [1, 1.5],
    left: [arm(47.4, -18.7, -57.4, 100.8, 63.9, 36.4), arm(46.8, -20.2, -53.9, 99.5, 63.5, 32.8)],
    right: [arm(41.4, -19.7, -56.9, 91, 50.5, 25.3), arm(40.5, -21.8, -53.6, 89.1, 50.2, 22.5)],
  }),
  march: walking,
  'shoulder-roll': circling,
  balance: (body, clip) => bothSides(body, evenly(clip, [...WATCHED, ['tibR', 1]])),
};

/** The engine's clip, with hands and a pace that suit the move. Weights and bars are left to the engine. */
export function clipOf(body: Body, move: Move): Clip {
  const parsed = parseExercise(move.file);
  if (!parsed.ok) throw new Error(`${move.id}: ${parsed.errors.join('; ')}`);
  const e = parsed.exercise, clip = createClip(body, e);
  if (e.hands.mode !== 'free' || e.load.kind !== 'none') return clip;
  const led = LED[move.id], paced = led ? led(body, clip) : e.feet.rear ? clip : evenly(clip);
  const hands = (['L', 'R'] as const).map((S): [Side, [Grasp, Grasp]] => { const held = move.band && closeHand(body, S, 'grip', 0), shapes = (S === 'L' && move.id === 'wave' ? null : SHAPES[move.id]) ?? [EASY, EASY]; return [S, held ? [held, held] : [shaped(body, S, shapes[0]), shaped(body, S, shapes[1])]]; });
  return { ...paced, pose: (t) => { const p = paced.pose(t); for (const [S, hand] of hands) put(body, p.bones, S, hand, p.depth); return p; } };
}

/** Solves a move once, ready for sampleTrack. Use this rather than compileTrack, or bare hands come out as fists. */
export function compileMove(body: Body, move: Move): Track {
  const clip = clipOf(body, move);
  return compileTrack(body, clip.exercise, clip);
}
