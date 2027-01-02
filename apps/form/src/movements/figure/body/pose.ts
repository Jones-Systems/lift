// Puts the measured body into the library's poses. The clips say where hips, feet, hands and gaze are; the engine in
// features/shared/figure3d finds the joint angles that get there with real bone lengths.
import { chairs, counters, handsOn, walls } from './setup';
import type { Limb, Point, Pose } from '../athlete/contract';
import type { Body, Hold, Side } from '../../../features/shared/figure3d/body';
import { wardrobe } from './cast';
import { add, clamp, cross, dot, frame, inv, len, mix, mul, reject, rotate, scale, slerp, sub, turn, unit, type Vec } from '../../../features/shared/figure3d/math';
import {
  at, createGrasp, seatOf, solveArm, solveHelpers, solveLeg, solveTrunk, type Bones, type HandContact,
} from '../../../features/shared/figure3d/solve';

/** The clips are drawn for someone this much larger than the measured body. Every bone then agrees within a centimetre. */
export const SCALE = 1.075;
/** Clip axes (+X ahead, +Z to the right) to body axes (+Z ahead, +X to the left). */
export const point = ([x, y, z]: Point): Vec => [-z / SCALE, y / SCALE, x / SCALE];
export const heading = ([x, y, z]: Point): Vec => [-z, y, x];
export const HANDLE = 0.0155;

const X: Vec = [1, 0, 0], UP: Vec = [0, 1, 0], AHEAD: Vec = [0, 0, 1];
const minus = (a: Vec): Vec => scale(a, -1);
const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

type Hands = 'free' | 'bells' | 'press' | 'cup' | 'clasp' | 'hips' | 'thighs' | 'floor' | 'wall' | 'beside' | 'forearms';
/** What the hands do: both the same, or the left one and then the right one. */
const kinds: Record<string, Hands | [Hands, Hands]> = {
  'goblet-squat': 'cup', 'overhead-triceps': 'cup', 'split-squat': 'clasp',
  'hip-hinge': 'hips', 'reverse-lunge': 'hips', 'side-leg-lift': 'hips', 'wall-sit': 'thighs',
  'push-up': 'floor', 'knee-push-up': 'floor', 'incline-push-up': 'floor', 'bird-dog': 'floor', 'wall-push-up': 'wall',
  'plank-leg-lift': 'forearms', 'bridge-march': 'beside', 'toe-taps': 'beside', 'one-arm-push-up': ['free', 'floor'], 'forearm-plank': 'forearms', 'knee-plank': 'forearms', 'glute-bridge': 'beside', 'single-leg-bridge': 'beside',
  'bicep-curl': 'bells', 'hammer-curl': 'bells', 'dumbbell-hinge': 'bells', 'bent-over-row': 'bells', 'reverse-fly': 'bells',
  'side-raise': 'bells', 'triceps-kickback': 'bells', 'floor-press': 'press', 'overhead-press': 'press',
  'supported-row': ['floor', 'bells'], 'suitcase-carry': ['free', 'bells'],
  'check-ankles-left': 'wall', 'check-ankles-right': 'wall', 'check-pushup': 'floor', 'check-hips-right': ['floor', 'free'], 'check-hips-left': ['free', 'floor'],
  'check-side-left': ['free', 'hips'], 'check-side-right': ['hips', 'free'], 'check-lean-left': ['free', 'hips'], 'check-lean-right': ['hips', 'free'],
};
const kindOf = (id: string, S: Side): Hands => { const k = kinds[id] ?? handsOn.get(id) ?? 'free'; return typeof k === 'string' ? k : k[S === 'L' ? 0 : 1]; };

export type Solved = { bones: Bones; bells: { at: Vec; dir: Vec }[] };
export type Solver = (pose: Pose) => Solved;

/** The slope of a flat foot from ankle to toe in the clips, in degrees. */
const FLAT = 15.55;

export function createSolver(body: Body, id: string): Solver {
  // A hand that holds nothing is steered by the point below its knuckles, in line with the wrist.
  const open: Body = { ...body, arm: { L: { ...body.arm.L }, R: { ...body.arm.R } } };
  for (const S of ['L', 'R'] as const) open.arm[S].palm = add(body.arm[S].wrist, rotate(body.arm[S].hand, [0, -0.0777, 0]));
  const grasp: Partial<Record<Hold, ReturnType<typeof createGrasp>>> = {};
  const graspOf = (hold: Hold) => grasp[hold] ??= createGrasp(body, hold, HANDLE);
  const lying = ['floor-press', 'dead-bug', 'toe-taps', 'glute-bridge', 'bridge-march', 'single-leg-bridge'].includes(id);

  const upright = !lying && !['back-lift', 'long-arm-back-lift', 'bird-dog', 'plank-leg-lift'].includes(id) && !(['L', 'R'] as const).some(S => ['floor', 'forearms'].includes(kindOf(id, S)) && !counters.has(id));
  return pose => {
    const limbs: Record<Side, Limb> = { L: pose.left, R: pose.right };
    const surface = pose.support && !walls.has(id) && !chairs.has(id) && !id.startsWith('check-balance') ? (pose.support.center[1] + pose.support.size[1] / 2) / SCALE : 0;
    let hips = point(pose.pelvis);
    const shoulders = scale(add(point(limbs.L.shoulder), point(limbs.R.shoulder)), 0.5);
    const slope = (to: Vec, from: Vec) => { const d = sub(to, from); return Math.atan2(d[2], d[1]) * 180 / Math.PI; };
    const looks = Math.atan2(-pose.forward[1], pose.forward[0]) * 180 / Math.PI, gaze = upright && looks > 0 && looks < 60 ? looks * (1 - (wardrobe.poise ?? 0)) : looks;

    // ---------------------------------------------------------------- feet
    type Foot = { ankle: Vec; toe: Vec; foot: ReturnType<typeof turn>; toes: ReturnType<typeof turn>; down: boolean; ahead: Vec; planned: Vec };
    const feet = {} as Record<Side, Foot>;
    for (const S of ['L', 'R'] as const) {
      const leg = body.leg[S], a = point(limbs[S].ankle), t = point(limbs[S].toe), d = unit(sub(t, a));
      if (id === 'step-up' && S === 'L') {
        // A shoe is longer than the planned foot, so the one that travels stays behind the step until it has come up over the edge.
        const edge = (pose.support!.center[0] - pose.support!.size[0] / 2) / SCALE - 0.012, over = Math.max(0, t[2] + 0.07 - edge) * smooth(surface + 0.05, surface - 0.02, t[1]);
        a[2] -= over; t[2] -= over;
      }
      const floor = surface && t[1] > surface ? surface : 0;
      const rolls = id === 'side-leg-lift' && S === 'R';
      const side = rolls ? unit(cross(unit(sub(point(limbs[S].knee), a)), d)) : reject(X, d);
      const ahead = rotate(turn(side, -FLAT), d);
      const r = mul(frame(cross(ahead, side), side), inv(turn(UP, leg.yaw)));
      const raise = Math.asin(clamp(-d[1], -1, 1)) * 180 / Math.PI - FLAT;
      // Near the floor the foot settles into standing on it, instead of switching from one to the other.
      const settle = d[2] > -0.2 ? smooth(0.075, 0.03, t[1] - floor) * smooth(-9, -3, raise) * smooth(86, 78, raise) : 0, down = settle > 0.98;
      const level = unit([d[0], 0, Math.max(d[2], 0.05)]);
      let ankle = a, toes = r;
      if (settle > 0) {
        // The ball of the foot stays on the floor and the toes stay flat while the heel comes up.
        const yaw = Math.atan2(level[0], level[2]) * 180 / Math.PI, k = smooth(1, 12, raise);
        toes = slerp(r, turn(UP, yaw - leg.yaw), settle * smooth(0, 4, raise));
        const flatAnkle: Vec = [a[0], floor + leg.ankle[1], a[2]];
        const tuck = smooth(38, 50, raise);
        const ball: Vec = add([t[0], floor + leg.toe[1], t[2]], scale(level, -0.062 * (1 - tuck)));
        ankle = mix(a, mix(flatAnkle, add(ball, rotate(r, sub(leg.ankle, leg.toe))), k), settle);
      }
      feet[S] = { ankle, foot: r, toes, toe: add(ankle, rotate(r, sub(leg.toe, leg.ankle))), down, ahead, planned: a };
    }

    // ---------------------------------------------------------------- hips and trunk
    const standing = (['L', 'R'] as const).filter(S => feet[S].down);
    if (standing.length && !lying) {
      const moved = standing.map(S => sub(feet[S].ankle, feet[S].planned)).sort((a, b) => len(a) - len(b))[0];
      if (len(moved) > 0.004) hips = add(hips, moved);
    }
    for (let i = 0; i < 4; i += 1) for (const S of standing) {
      const leg = body.leg[S], tilt = slope(shoulders, hips), h = add(hips, rotate(turn(X, tilt), sub(leg.hip, body.rest.pelvis)));
      const gap = sub(feet[S].ankle, h), over = len(gap) - (leg.thigh + leg.shank) * 0.9992;
      if (over > 0) hips = add(hips, scale(unit(gap), over));
    }
    const kinds = { L: kindOf(id, 'L'), R: kindOf(id, 'R') };
    const held = (['L', 'R'] as const).some(S => ['floor', 'forearms', 'wall'].includes(kinds[S]));
    let pitch = held ? slope(shoulders, hips) : slope(shoulders, point(pose.pelvis));
    pitch += 2.7;

    let bones: Bones = {}, bells: Solved['bells'] = [];
    // Hands that lean on something must reach it, so the trunk gives way by the last few millimetres.
    for (let round = 0; round < (held ? 6 : 1); round += 1) {
      let neck = gaze - pitch;
      // Lying face down, the head comes up just enough to breathe.
      if (id === 'back-lift' || id === 'long-arm-back-lift') neck -= 20;
      while (neck > 180) neck -= 360;
      while (neck < -180) neck += 360;
      const curl = clamp((pitch < 80 && !held && !lying ? pitch : 0) * 0.12, 0, 9);
      bones = solveTrunk(body, hips, { pelvisTilt: pitch - curl * 0.55, lumbar: curl, neck: neck - curl * 0.45 });
      for (const S of ['L', 'R'] as const) {
        const f = feet[S], leg = limbs[S], h = point(leg.hip), a = point(leg.ankle), k = point(leg.knee), line = unit(sub(a, h));
        const out = sub(sub(k, h), scale(line, dot(sub(k, h), line)));
        const spare = lying ? UP : rotate(bones.pelvis.r, AHEAD);
        bones['foot' + S] = { r: f.foot, p: f.ankle };
        bones['toe' + S] = { r: f.toes, p: f.toe };
        solveLeg(body, bones, S, f.ankle, add(scale(out, 1 / 0.05), scale(spare, 0.25)));
        bones['foot' + S].p = at(body, bones, 'tib' + S, body.leg[S].ankle);
        bones['toe' + S].p = at(body, bones, 'foot' + S, body.leg[S].toe);
      }
      let lift = 0;
      bells = [];
      const cups: Vec[] = [];
      for (const S of ['L', 'R'] as const) {
        const result = arm(S, bones, limbs[S], kinds[S], pose, surface);
        if (result.short < 0) lift = Math.min(lift, result.short);
        if (result.high !== undefined) lift = Math.abs(result.high) > Math.abs(lift) ? result.high : lift;
        if (result.bell) bells.push(result.bell);
        if (result.cup) cups.push(result.cup);
      }
      if (cups.length === 2 && pose.weights.length) {
        const [bell] = pose.weights, middle = scale(add(cups[0], cups[1]), 0.5);
        bells.push({ at: [0, middle[1] + (id === 'goblet-squat' ? -0.032 : -0.095), middle[2]], dir: heading(bell.axis) });
      }
      if (!held || Math.abs(lift) < 0.0012) break;
      const reach = 0.47;
      pitch += -lift / reach * 57.3;
    }
    return { bones: laid(solveHelpers(body, bones), pose), bells };
  };

  /** Someone posed upright, turned over onto one side. */
  function laid(bones: Bones, pose: Pose): Bones {
    if (!pose.lay) return bones;
    const over = turn(AHEAD, pose.lay.roll), from = point(pose.lay.pivot), to = point(pose.lay.to);
    return Object.fromEntries(Object.entries(bones).map(([name, { r, p }]) => [name, { r: mul(over, r), p: add(rotate(over, sub(p, from)), to) }]));
  }

  function arm(S: Side, bones: Bones, limb: Limb, kind: Hands, pose: Pose, surface: number): { short: number; high?: number; bell?: Solved['bells'][number]; cup?: Vec } {
    const k = S === 'L' ? 1 : -1, rest = body.arm[S], foreLength = len(sub(rest.elbow, rest.wrist));
    const shoulder = point(limb.shoulder), elbow = point(limb.elbow), wrist = point(limb.wrist), grip = point(limb.grip);
    const upper = unit(sub(elbow, shoulder)), fore = unit(sub(wrist, elbow));
    // The thumb leads: ahead while the arm hangs, up while it reaches forward, back once it is overhead.
    const lead = (f: Vec): Vec => { const d: Vec = [0, -f[2], f[1]]; return len(d) > 0.35 ? unit([0, f[2], -f[1]]) : AHEAD; };
    let thumb = lead(fore);
    if (id === 'side-raise' || id === 'reverse-fly') thumb = AHEAD;
    if (id === 'bicep-curl') thumb = [k, 0, 0];
    const trunk = bones.thorax.r, behind = dot(upper, rotate(trunk, AHEAD));
    const shoulderPose = { retract: clamp(-behind * 14, -9, 12) + (id === 'reverse-fly' ? 8 * smooth(0.1, 0.9, Math.abs(upper[0])) : 0), elevate: id === 'overhead-press' ? 0 : -1 };
    /** Turns a wanted palm into the bar direction the solver counts from: `y` runs from knuckles to wrist, the palm faces `palm`. */
    const barFor = (y: Vec, palm: Vec): Vec => minus(cross(y, reject(palm, y)));
    const solve = (hand: Omit<HandContact, 'wristExtension'> & { wristExtension?: number }, pole: Vec, own = body) =>
      solveArm(own, bones, S, { wristExtension: 0, ...hand }, { ...shoulderPose, pole });
    const bent = (from: Vec, mid: Vec, to: Vec): Vec => { const l = unit(sub(to, from)); return sub(sub(mid, from), scale(l, dot(sub(mid, from), l))); };
    /** Rough shoulder joint, before the shoulder blade has moved with the arm. */
    let joint = at(body, bones, 'thorax', rest.gh);

    if (kind === 'free' || kind === 'bells' || kind === 'press' || kind === 'beside') {
      const straight = scale(kind === 'free' && thumb === AHEAD ? minus(thumb) : minus(thumb), 0.012);
      const pole = add(bent([0, 0, 0], scale(upper, rest.upper), add(scale(upper, rest.upper), scale(fore, foreLength))), id === 'bicep-curl' ? [0, 0, -0.012] : straight);
      let turned = thumb;
      if (kind === 'free') {
        // An idle hand rolls in a little, as relaxed hands do.
        const inward = id === 'bodyweight-squat' ? 55 : id === 'dead-bug' ? 8 : 24;
        turned = rotate(turn(fore, k * inward), reject(thumb, fore));
        // The arm that carries a side hold lies palm down on the floor, or flat on the wall.
        if (/^check-side/.test(id)) turned = reject(minus(UP), fore);
        if (/^check-lean/.test(id)) turned = reject(AHEAD, fore);
      }
      if (kind === 'beside') turned = [-k, 0, 0];
      // The solver wants the bar from thumb to little finger on the left and the other way on the right.
      const bar = scale(reject(turned, fore), -k);
      const press = kind === 'press';
      let short = 0;
      for (let i = 0; i < 2; i += 1) {
        const to = add(add(joint, scale(upper, rest.upper)), scale(fore, foreLength + (press ? 0.045 : 0.0777)));
        if (kind === 'free' || kind === 'beside') short = solve({ at: kind === 'beside' ? [to[0], Math.max(to[1], 0.024), to[2]] : to, bar, hold: 'palm' }, pole, open);
        else short = solve({ at: to, bar, hold: press ? 'press' : 'grip', wristExtension: press ? 28 : 0 }, pole);
        joint = bones['hum' + S].p;
      }
      if (kind === 'free' || kind === 'beside') { relax(bones, S, kind === 'beside' ? 0.2 : 1); return { short: 0 }; }
      const hold: Hold = press ? 'press' : 'grip';
      graspOf(hold)(bones, S, bar);
      return { short: 0, bell: { at: at(body, bones, 'hand' + S, seatOf(body, S, hold, HANDLE)), dir: bar } };
    }

    if (kind === 'cup' || kind === 'clasp') {
      const pole = bent(shoulder, elbow, grip);
      const over = id === 'overhead-triceps';
      // Palms come up under the top bell from both sides, and the fingers close round its rim.
      const palm = unit(kind === 'clasp' ? [-k, 0.12, 0] : over ? [-k * 0.55, 0.8, 0] : [-k * 0.85, 0.5, 0.02]);
      const spread = kind === 'clasp' ? 0.021 : over ? 0.05 : 0.052;
      const to: Vec = [k * spread, grip[1] + (kind === 'clasp' ? 0 : over ? 0.0 : -0.03), grip[2] + (kind === 'clasp' || over ? 0 : -0.024)];
      const back = unit(sub(elbow, wrist));
      const y = kind === 'clasp' ? unit([k * 0.12, -0.62, -0.78]) : over ? unit([k * 0.35, 0.35, 0.9]) : unit([k * -0.45, -0.85, -0.3]);
      solve({ at: to, bar: barFor(y, palm), hold: 'palm', flat: reject(mix(y, back, 0.15), palm) }, pole);
      if (kind === 'clasp') relax(bones, S, 0.5); else cupped(bones, S);
      return { short: 0, cup: to };
    }

    if (kind === 'hips' || kind === 'thighs') {
      const pole = bent(shoulder, elbow, wrist);
      const frameUp = rotate(trunk, UP), front = rotate(trunk, AHEAD), out = scale(rotate(trunk, X), k);
      let to: Vec, y: Vec, palm: Vec;
      if (kind === 'hips') {
        const hip = bones.pelvis.p;
        to = add(hip, add(add(scale(frameUp, 0.108), scale(front, 0.012)), scale(out, 0.172)));
        palm = unit(add(scale(out, -1), scale(front, -0.12)));
        y = unit(add(add(scale(frameUp, 0.34), scale(front, -0.86)), scale(out, 0.28)));
      } else {
        const hip = bones['fem' + S].p, knee = bones['tib' + S].p, thigh = unit(sub(knee, hip)), over = reject(UP, thigh);
        to = add(mix(hip, knee, 0.56), scale(over, 0.079));
        palm = minus(over); y = minus(thigh);
      }
      y = reject(y, palm);
      solve({ at: to, bar: barFor(y, palm), hold: 'palm', flat: y }, pole);
      relax(bones, S, 0.35);
      return { short: 0 };
    }

    if (kind === 'forearms') {
      // Elbows rest on the floor below the shoulders, forearms point ahead, palms down.
      const lie: Vec = [elbow[0], 0.047, elbow[2]], ahead = unit([k * -0.1, 0, 1]);
      const to = add(lie, scale(ahead, foreLength + 0.05)); to[1] = 0.002;
      const y = minus(ahead);
      const joints = bones; solve({ at: [to[0], 0.0, to[2]], bar: barFor(y, [0, -1, 0]), hold: 'palm', flat: y }, [0, -1, -0.35]);
      graspOf('palm')(joints, S, X);
      return { short: 0, high: clamp(lie[1] - joints['ulna' + S].p[1], -0.05, 0.05) };
    }

    // Flat on the floor, the bench or a wall.
    const wall = kind === 'wall';
    const run = unit(sub(wrist, grip)), up = wall ? (pose.support!.center[0] - pose.support!.size[0] / 2) / SCALE : surface;
    const away = wall ? 0 : Math.max(0, grip[1] - surface - 0.0225);
    const loose = smooth(0.002, 0.1, away);
    const palm: Vec = wall ? AHEAD : [0, -1, 0];
    const level: Vec = wall ? unit([run[0] - k * 0.1, run[1], 0]) : unit([run[0] - k * 0.12, 0, run[2]]);
    const y = unit(mix(level, unit(sub(elbow, wrist)), loose));
    const centre = mix(grip, wrist, 0.38);
    const to: Vec = wall ? [centre[0], centre[1], up] : [centre[0], up + away, centre[2]];
    const pole = add(bent(shoulder, elbow, wrist), scale(wall ? [k * 0.4, -1, 0] as Vec : [k * 0.6, 0, -1] as Vec, 0.02));
    const face = reject(palm, y);
    const spare = solve({ at: to, bar: barFor(y, face), hold: 'palm', flat: y }, pole);
    graspOf('palm')(bones, S, X);
    return { short: loose > 0 ? 0 : spare };
  }

  /** Fingers of an idle hand: the relaxed curl of the sculpted one, a little more or less of it. */
  function relax(bones: Bones, S: Side, amount: number) {
    const hand = bones['hand' + S].r, q = body.arm[S].hand, axis = rotate(q, X), k = S === 'L' ? 1 : -1;
    const curl: Record<string, number[]> = { i: [8, 16, 10], m: [12, 20, 12], r: [15, 22, 13], l: [16, 22, 13] };
    const aside: Record<string, number> = { i: -2, m: 0, r: 2, l: 5 }, close = id === 'goblet-squat' ? 0.95 : 0.5;
    const front = rotate(q, [0, 0, 1]);
    for (const f of ['i', 'm', 'r', 'l']) {
      let parent = 'hand' + S, r = hand;
      for (let i = 0; i < 3; i += 1) {
        const name = f + (i + 1) + S, bend = turn(axis, -curl[f][i] * amount);
        r = mul(r, i ? bend : mul(turn(front, k * aside[f] - body.arm[S].fingers[f][0][0] * close), bend));
        bones[name] = { r, p: at(body, bones, parent, body.rest[name]) };
        parent = name;
      }
    }
    // Holding a bell, the thumb lies along the hand over the rim; otherwise it rests as sculpted.
    let parent = 'hand' + S, r = id === 'goblet-squat' ? mul(hand, mul(turn(front, k * -32), turn(rotate(q, UP), k * -32))) : hand;
    for (const digit of ['thA', 'thB', 'thC']) {
      bones[digit + S] = { r, p: at(body, bones, parent, body.rest[digit + S]) };
      parent = digit + S;
    }
  }
  /** Fingers of a hand that holds a bell from below, closed round it. */
  function cupped(bones: Bones, S: Side) { relax(bones, S, id === 'goblet-squat' ? 2.4 : 0.9); }
}
