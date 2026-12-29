// The movements. Feet, seat, armrests and counter are contacts that a limb is solved to, with the shared engine's own
// solver, so nothing slides. Every movement is one number: `d` runs from 0, where it starts, to 1, its far end.
import { SIDES, type Body, type Side } from '../../shared/figure3d/body';
import { read, type Channel } from '../../shared/figure3d/exercise';
import { add, clamp, mix, mul as mulQ, rotate, scale, slerp, sub, turn, unit, type Quat, type Vec } from '../../shared/figure3d/math';
import { at, centreOfMass, createGrasp, solveArm, solveArmAngles, solveFoot, solveHelpers, solveLeg, solveTrunk, type ArmAngles, type Bones, type Trunk } from '../../shared/figure3d/solve';
import { STRIDE } from '../../shared/figure3d/track';
import type { PersonMove, Scene } from './contract';
import { ARMREST, CHAIR, COUNTER, COUNTER_FRONT, COUNTER_SIDE, RAIL, RAIL_IN, RAIL_R, SEAT, SEATS, TABLE, WALL, WALL_SIDE, seatOf, type FurnitureId, type SeatId, type SupportId } from './furniture';
import type { Bell, Bounds } from './renderer';
/** Degrees a relaxed arm hangs away from the body. */
const HANG = 6;

/** Small shifts of a living body, in metres: sideways and forward. */
export type Sway = { x: number; z: number };
export type Posed = { bones: Bones; bells: Bell[] };
export type Move = {
  furniture: FurnitureId | null; /** Whether the seat carries the body, so cloth flattens on it. */ seated?: boolean;
  /** Seconds: hold at the start, go, hold at the far end, come back. */ tempo: readonly [number, number, number, number];
  /** A movement that goes round instead of there and back. */ round?: boolean;
  /** How much a standing body sways while it plays, 1 is quiet standing. */ sway: number;
  /** Where the camera stands: turned to the side and up, in radians. */ view: { yaw: number; pitch: number };
  pose: (rig: Rig, d: number, sway: Sway) => Posed;
};

const smooth = (a: number, b: number, v: number): number => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const sideOf = (S: Side) => S === 'L' ? 1 : -1;
type Hand = 'rest' | 'palm' | 'edge' | 'grip';

/** One adult's body with the helpers that place it. */
export class Rig {
  private readonly grip: ReturnType<typeof createGrasp>; private readonly found = new Map<string, number[]>();
  constructor(readonly body: Body) { this.grip = createGrasp(body, 'grip'); }

  /** Where the ankle is of a foot whose heel stands at `x`, `z`. Heels up pivot on the ball of the foot. */
  foot(b: Bones, S: Side, x: number, z: number, out = 8, heel = 0): Vec {
    const leg = this.body.leg[S], yaw = sideOf(S) * out, spin = turn([0, 1, 0], yaw - leg.yaw), r = rotate(spin, sub(leg.toe, leg.heel));
    return solveFoot(this.body, b, S, { toe: [x + r[0], leg.toe[1], z + r[2]], yaw, heelRaise: heel });
  }
  /** A foot in the air: its ankle at `p`, toes pointing down by `pitch` degrees. */
  lifted(b: Bones, S: Side, p: Vec, pitch: number, out = 4): Vec {
    const yaw = sideOf(S) * out, r = turnFoot(yaw, pitch, this.body.leg[S].yaw); b['foot' + S] = { r, p }; b['toe' + S] = { r, p: at(this.body, b, 'foot' + S, this.body.leg[S].toe) }; return p;
  }
  /** Height of the hips over an ankle with the knee bent so far. */
  height(ankle: Vec, S: Side, hip: [number, number], knee: number): number {
    const { thigh: a, shank: c } = this.body.leg[S], reach = Math.sqrt(a * a + c * c + 2 * a * c * Math.cos(knee * Math.PI / 180)), dx = hip[0] + sideOf(S) * 0.086 - ankle[0], dz = hip[1] - ankle[2];
    return ankle[1] + Math.sqrt(Math.max(0.01, reach * reach - dx * dx - dz * dz));
  }
  trunk(hip: Vec, t: Trunk, feet: Bones): Bones { return Object.assign(solveTrunk(this.body, hip, t), feet); }
  legs(b: Bones, out = 8): void { for (const S of SIDES) solveLeg(this.body, b, S, b['foot' + S].p, rotate(turn([0, 1, 0], sideOf(S) * out), [0, 0, 1])); }
  /** An arm by its joint angles. */
  free(b: Bones, S: Side, a: Partial<ArmAngles>, lift = 0, back = 4): void { solveArmAngles(this.body, b, S, { elevation: HANG, plane: 14, rotation: -6, elbow: 13, pronation: 84, wrist: 2, ...a }, { retract: back, elevate: lift }); }
  /** A flat hand on something: `p` is the middle of the palm, `flat` points from the knuckles to the wrist. */
  press(b: Bones, S: Side, p: Vec, flat: Vec, pole: Vec, across: Vec = [1, 0, 0], lift = 0): void { solveArm(this.body, b, S, { at: p, bar: unit(across), wristExtension: 0, hold: 'palm', flat: unit(flat) }, { retract: 3, elevate: lift, pole: rotate(b.thorax.r, [sideOf(S) * pole[0], pole[1], pole[2]]) }); }
  /** Only the fingertips on something. `from` runs from them back to the wrist, `face` is the way the surface looks. */
  tips(b: Bones, S: Side, tip: Vec, pole: Vec, from: Vec = [sideOf(S) * 0.12, 0.42, -0.9], face: Vec = [0, 1, 0], across: Vec = [1, 0, 0]): void {
    const f = unit(from); let p = add(tip, scale(f, 0.128));
    // The hand is placed, then moved by as much as its middle fingertip missed.
    for (let i = 0; i < 3; i += 1) { this.press(b, S, p, f, pole, across); this.fingers(b, S, 'palm'); const last = b['m3' + S].p, end = add(last, scale(unit(sub(last, b['m2' + S].p)), 0.021)); p = add(p, sub(add(tip, scale(face, 0.0085)), end)); }
    this.press(b, S, p, f, pole, across);
  }
  /** A dumbbell held at `p`. Its handle runs from front to back. */
  hold(b: Bones, S: Side, p: Vec, pole: Vec, bend = 5, lift = 0): number { return solveArm(this.body, b, S, { at: p, bar: [0, 0, -sideOf(S)], wristExtension: 12, bend }, { retract: 4, elevate: lift, pole: rotate(b.thorax.r, [sideOf(S) * pole[0], pole[1], pole[2]]) }); }
  /** A dumbbell that hangs straight down beside the leg. */
  hang(b: Bones, S: Side, aside: number, ahead = 0.012, bend = 8): void {
    const g = at(this.body, b, 'thorax', this.body.rest['hum' + S]); let drop = 0.56;
    for (let i = 0; i < 5; i += 1) drop += this.hold(b, S, [g[0] + sideOf(S) * aside, g[1] - drop, g[2] + ahead], [0.35, 0, -1], bend);
  }
  /** Part of the way from one way of holding an arm to another, joint by joint, so it swings and never cuts through. */
  between(b: Bones, S: Side, from: (b: Bones) => void, to: (b: Bones) => void, k: number): void {
    if (k <= 0) return from(b); if (k >= 1) return to(b);
    const p = { ...b }, q = { ...b }; from(p); to(q); const turnOf = (n: string): Quat => slerp(p[n + S].r, q[n + S].r, k), put = (n: string, parent: string) => { b[n + S] = { r: turnOf(n), p: at(this.body, b, parent, this.body.rest[n + S]) }; };
    put('clav', 'thorax'); put('scap', 'clav' + S); put('hum', 'scap' + S); put('ulna', 'hum' + S); put('rad', 'ulna' + S); put('hand', 'rad' + S);
  }
  /** Sets the fingers, and the small joints between the big ones. */
  finish(b: Bones, hands: Record<Side, Hand>): void {
    for (const S of SIDES) {
      if (hands[S] === 'grip') this.grip(b, S, [0, 0, -sideOf(S)]); else this.fingers(b, S, hands[S]);
    }
    solveHelpers(this.body, b);
  }
  /** Fingers of a hand that holds nothing: together, and softly bent unless they lie on something. */
  private fingers(b: Bones, S: Side, how: 'rest' | 'palm' | 'edge'): void {
    const k = sideOf(S), hand = b['hand' + S].r, { hand: q, fingers } = this.body.arm[S], X = rotate(q, [1, 0, 0]), Y = rotate(q, [0, 1, 0]), Z = rotate(q, [0, 0, 1]);
    for (const f of ['i', 'm', 'r', 'l'] as const) { let parent = 'hand' + S; const lean = { i: 3, m: 0.5, r: -2, l: -5 }[f], more = { i: 0, m: 4, r: 8, l: 11 }[f];
      fingers[f].forEach(([aside, bent], i) => { const n = `${f}${i + 1}${S}`, bend = how === 'palm' ? [1, 5, 9][i] : how === 'edge' ? [22, 58, 78][i] : [15, 36, 50][i] + more, t = mulQ(turn(X, bent - bend), turn(Z, k * lean * (how === 'rest' ? 0.6 : 1.2) - aside * (i ? 1 : 0.92))); b[n] = { r: mulQ(hand, t), p: at(this.body, b, parent, this.body.rest[n]) }; parent = n; }); }
    let parent = 'hand' + S, r: Quat = [0, 0, 0, 1]; ['thA', 'thB', 'thC'].forEach((n, i) => { r = mulQ(r, mulQ(turn(Y, k * (how === 'rest' ? [4, 2, 2] : [10, 4, 0])[i]), turn(Z, -k * (how === 'rest' ? [12, 8, 6] : how === 'edge' ? [14, 16, 12] : [2, 6, 4])[i]))); b[n + S] = { r: mulQ(hand, r), p: at(this.body, b, parent, this.body.rest[n + S]) }; parent = n + S; });
  }
  bells(b: Bones): Bell[] { return SIDES.map((S) => ({ at: at(this.body, b, 'hand' + S, this.body.arm[S].grip), dir: unit(rotate(b['hand' + S].r, rotate(this.body.arm[S].hand, [1, 0, 0]))) })); }
  /** How far forward the hips are when the body's weight stands over `over`, worked out once for a movement and read after. */
  balanced(id: string, d: number, over: number, build: (d: number, z: number) => Bones): number {
    let list = this.found.get(id);
    if (!list) { list = []; let z = over - 0.05; for (let i = 0; i <= 16; i += 1) { for (let n = 0; n < 7; n += 1) z -= clamp(centreOfMass(this.body, build(i / 16, z))[2] - over, -0.1, 0.1) * 1.15; list.push(z); } this.found.set(id, list); }
    const x = clamp(d, 0, 1) * 16, i = Math.min(15, Math.floor(x)); return list[i] + (list[i + 1] - list[i]) * (x - i);
  }
}
const turnFoot = (yaw: number, pitch: number, rest: number): Quat => mulQ(turn(rotate(turn([0, 1, 0], yaw), [1, 0, 0]), pitch), turn([0, 1, 0], yaw - rest));
const REST: Record<Side, Hand> = { L: 'rest', R: 'rest' };

/** Standing hips, forward of the heels. */
const STAND_Z = 0.05, FEET = 0.086;
function standing(rig: Rig, sway: Sway, t: Partial<Trunk> = {}, knee = 5, z = STAND_Z): Bones {
  const feet: Bones = {}, a = rig.foot(feet, 'L', FEET, 0); rig.foot(feet, 'R', -FEET, 0); const hip: [number, number] = [sway.x, z + sway.z];
  const b = rig.trunk([hip[0], rig.height(a, 'L', [Math.abs(hip[0]) * -1, hip[1]], knee), hip[1]], { pelvisTilt: 2, lumbar: -1, neck: -1, roll: -sway.x * 40, ...t }, feet); rig.legs(b); return b;
}

/** Hips over the seat, and how far behind the heels. */
const SIT = 0.092, SIT_Y = SEAT + SIT, SIT_Z = -0.285;
const RISE = {
  y: [[0, SIT_Y], [0.2, SIT_Y], [0.36, SIT_Y + 0.008], [0.55, 0.655], [0.78, 0.79], [1, 0.858]], z: [[0, SIT_Z], [0.2, SIT_Z + 0.004], [0.36, SIT_Z + 0.03], [0.55, -0.145], [0.78, -0.01], [1, STAND_Z]],
  tilt: [[0, 1], [0.2, 20], [0.36, 37], [0.55, 34], [0.78, 14], [1, 2]], lumbar: [[0, 2], [0.36, 8], [0.78, 3], [1, -1]], neck: [[0, -2], [0.36, -22], [0.55, -20], [0.78, -8], [1, -1]],
} satisfies Record<string, Channel>;
/** A hand resting on the thigh. */
function lap(rig: Rig, b: Bones, S: Side): void { const hip = b['fem' + S].p, knee = b['tib' + S].p, along = unit(sub(knee, hip)), up = unit(sub([0, 1, 0], scale(along, along[1]))); rig.press(b, S, add(add(mix(hip, knee, 0.66), scale(up, 0.088)), [sideOf(S) * -0.012, 0, 0]), add(scale(along, -1), scale(up, 0.12)), [0.55, 0, -1]); }
function rise(rig: Rig, d: number, sway: Sway, easier: boolean, id: SeatId): Posed {
  const feet: Bones = {}; rig.foot(feet, 'L', FEET + 0.012, 0); rig.foot(feet, 'R', -FEET - 0.012, 0); const free = smooth(0.6, 1, d), seat = SEATS[id], higher = (seat.level - SEAT) * (1 - smooth(0.36, 0.92, d)), armrests = id === 'chairArms' || id === 'cushionArms';
  const b = rig.trunk([sway.x * free, read(RISE.y, d) + higher, read(RISE.z, d) + sway.z * free], { pelvisTilt: read(RISE.tilt, d), lumbar: read(RISE.lumbar, d), neck: read(RISE.neck, d) }, feet); rig.legs(b);
  let palm = false;
  for (const S of SIDES) {
    const k = sideOf(S);
    const ahead = (q: Bones) => rig.free(q, S, { elevation: read([[0, 40], [0.36, 72], [0.6, 66], [0.8, 40], [1, 24]], d), plane: 86, elbow: read([[0.36, 20], [0.8, 26], [1, 24]], d), pronation: 88, rotation: 0 }), sides = (q: Bones) => rig.free(q, S, {});
    // The hands push on the armrests, or on the front edge of the seat beside the hips.
    const arm = (q: Bones) => armrests ? rig.press(q, S, [k * CHAIR.arm, ARMREST - 0.004, CHAIR.front - 0.085], [k * 0.05, 0.16, -1], [0.45, -0.75, -1]) : rig.press(q, S, [k * 0.27, seat.level + (id === 'bed' ? 0.012 : 0.006), seat.front - (id === 'bed' ? 0.095 : 0.05)], [k * -0.12, 0.1, -1], [0.5, 0.1, -1], [1, 0, k * -0.12]);
    if (easier) { const [from, to] = armrests ? [0.6, 0.88] : [0.44, 0.74]; palm ||= d < (from + to) / 2 - 0.04; rig.between(b, S, arm, sides, smooth(from, to, d)); }
    else { palm ||= d < 0.2; rig.between(b, S, (q) => rig.between(q, S, (l) => lap(rig, l, S), ahead, smooth(0.06, 0.36, d)), sides, smooth(0.7, 1, d)); }
  }
  const how: Hand = palm ? easier && id !== 'bed' ? 'edge' : 'palm' : 'rest'; rig.finish(b, { L: how, R: how }); return { bones: b, bells: [] };
}

/** What the left hand rests on when something steady stands beside the person. Returns how the hand holds it. */
type Support = 'counter' | 'wall' | 'rail' | 'table';
function steady(rig: Rig, b: Bones, on: Support): Hand {
  if (on === 'wall') { rig.tips(b, 'L', [WALL_SIDE, 1.2, 0.19], [0.9, -0.9, -0.5], [-0.42, -1, -0.12], [-1, 0, 0], [0, -0.12, -1]); return 'palm'; }
  if (on === 'rail') { rig.hold(b, 'L', [COUNTER_SIDE + RAIL_IN, RAIL - RAIL_R, 0.16], [0.5, 0, -1], 8); return 'grip'; }
  rig.tips(b, 'L', [COUNTER_SIDE + 0.045, COUNTER, 0.2], [0.8, 0, -1]); return 'palm';
}

function balance(rig: Rig, d: number, sway: Sway, easier: boolean, on: Support): Posed {
  const over = smooth(0, 0.45, d), up = smooth(0.25, 1, d), feet: Bones = {}, a = rig.foot(feet, 'L', FEET - 0.012, 0, 6), r = rig.foot({}, 'R', -FEET + 0.012, 0, 6);
  rig.lifted(feet, 'R', add(r, [0.012 * up, 0.17 * up, -0.2 * up]), 52 * up, 6);
  const x = 0.062 * over + sway.x, z = STAND_Z + 0.004 * over + sway.z, y = rig.height(a, 'L', [x, z], 5 + 4 * over);
  const b = rig.trunk([x, y, z], { pelvisTilt: 2 + 3 * up, lumbar: -1, neck: -3, roll: 1.2 * over - sway.x * 60 }, feet); rig.legs(b, 4);
  let held: Hand = 'rest'; for (const S of SIDES) { if (easier && S === 'L') held = steady(rig, b, on); else rig.free(b, S, { elevation: 7 + 9 * up, plane: 20 - 12 * up, elbow: 16 + 8 * up }); }
  rig.finish(b, { L: held, R: 'rest' }); return { bones: b, bells: [] };
}

function reach(rig: Rig, d: number, sway: Sway, seat: SeatId | null, load: boolean, low: boolean): Posed {
  const seated = !!seat, far = low ? 0 : d;
  let b: Bones;
  if (seated) { const feet: Bones = {}; for (const S of SIDES) rig.foot(feet, S, sideOf(S) * (FEET + 0.012), 0); b = rig.trunk([0, SEATS[seat!].level + SIT, SIT_Z], { pelvisTilt: -1 + far, lumbar: 2 - 6 * smooth(0.6, 1, far), neck: -1 + 2 * far }, feet); rig.legs(b); }
  else b = standing(rig, sway, { lumbar: -1 - 5 * smooth(0.6, 1, far), pelvisTilt: 2 + 1.5 * far, neck: -1 + 2 * far });
  if (low) {
    // The far end is the height of the shoulders, straight ahead, and never above it.
    for (const S of SIDES) rig.between(b, S, (q) => seated ? lap(rig, q, S) : rig.free(q, S, {}), (q) => rig.free(q, S, { elevation: (seated ? 26 : 8) + (seated ? 56 : 74) * d, plane: 82, rotation: -4 * (1 - d), elbow: 15 - 8 * smooth(0, 0.7, d), pronation: 86, wrist: load ? 0 : 4 }), smooth(0, seated ? 0.42 : 0.16, d));
    const how: Hand = load ? 'grip' : seated && d < 0.12 ? 'palm' : 'rest'; rig.finish(b, { L: how, R: how }); return { bones: b, bells: load ? rig.bells(b) : [] };
  }
  if (load) {
    // With a light weight in each hand the movement runs from the shoulders to overhead.
    for (const S of SIDES) { const k = sideOf(S), g = at(rig.body, b, 'thorax', rig.body.rest['hum' + S]); rig.hold(b, S, add(g, [k * read([[0, 0.055], [0.5, 0.07], [1, 0.035]], d), read([[0, 0.01], [1, 0.6]], d), read([[0, 0.125], [0.4, 0.085], [1, 0.035]], d)]), [0.55, -1, 0.1 - 0.3 * d], 6, 12 * smooth(0.4, 1, d)); }
    rig.finish(b, { L: 'grip', R: 'grip' }); return { bones: b, bells: rig.bells(b) };
  }
  // Someone who sits starts with their hands in their lap.
  for (const S of SIDES) rig.between(b, S, (q) => seated ? lap(rig, q, S) : rig.free(q, S, {}), (q) => rig.free(q, S, { elevation: 6 + 164 * d, plane: read([[0, 40], [0.12, 74], [1, 80]], d), rotation: -4 * (1 - d), elbow: 16 - 9 * smooth(0, 0.6, d), pronation: read([[0, 78], [0.5, 88], [1, 84]], d), wrist: 4 }, 5 * smooth(0.5, 1, d)), smooth(0, seated ? 0.3 : 0.12, d));
  const lying: Hand = seated && d < 0.1 ? 'palm' : 'rest'; rig.finish(b, { L: lying, R: lying }); return { bones: b, bells: [] };
}

function hinge(rig: Rig, d: number, sway: Sway, load: boolean): Posed {
  const build = (e: number, z: number, s: Sway): Bones => {
    const b = standing(rig, s, { pelvisTilt: 2 + 58 * e, lumbar: -1 + 6 * e, neck: -1 - 20 * e }, 5 + 15 * e, z);
    if (load) for (const S of SIDES) rig.hang(b, S, 0.085 - 0.03 * e, 0.012);
    else for (const S of SIDES) { const hip = b['fem' + S].p, knee = b['tib' + S].p, along = unit(sub(knee, hip)), out = unit(sub([0, 0, 1], scale(along, along[2]))), k = 0.2 + 0.72 * e; rig.press(b, S, add(add(mix(hip, knee, k), scale(out, 0.094 - 0.03 * k)), [sideOf(S) * 0.02, 0, 0]), scale(along, -1), [0.6, 0, -1]); }
    return b;
  };
  const z = rig.balanced(load ? 'hinge+' : 'hinge', d, 0.085, (e, q) => build(e, q, { x: 0, z: 0 })), b = build(d, z, sway), how: Hand = load ? 'grip' : 'palm'; rig.finish(b, { L: how, R: how }); return { bones: b, bells: load ? rig.bells(b) : [] };
}

/** A push-up against something steady: a straight body that leans from the feet, lower on a table and more upright against a wall. */
const WALL_HANDS = 1.27, PRESS: Record<Support, { feet: number; from: number; to: number; near: number }> = {
  counter: { feet: -0.74, from: 18, to: 58, near: 0.3 }, rail: { feet: -0.74, from: 18, to: 58, near: 0.3 }, table: { feet: -0.87, from: 26, to: 68, near: 0.31 }, wall: { feet: -0.42, from: 2, to: 34, near: 0.33 },
};
function press(rig: Rig, d: number, on: Support): Posed {
  const { feet: stand, from, to, near } = PRESS[on], hand: Hand = on === 'rail' ? 'edge' : 'palm';
  const build = (lean: number): Bones => {
    const feet: Bones = {}, heel = clamp((lean - 14) * 1.05, 0, 60), a = rig.foot(feet, 'L', FEET, stand, 4, heel), c = Math.cos(lean * Math.PI / 180), s = Math.sin(lean * Math.PI / 180), long = rig.body.leg.L.thigh + rig.body.leg.L.shank - 0.002; rig.foot(feet, 'R', -FEET, stand, 4, heel);
    const b = rig.trunk([0, a[1] + c * long, a[2] + s * long], { pelvisTilt: lean, lumbar: 0, neck: -6 }, feet); rig.legs(b, 4);
    for (const S of SIDES) {
      if (on === 'wall') rig.press(b, S, [sideOf(S) * 0.215, WALL_HANDS, WALL - 0.001], [-sideOf(S) * 0.12, -1, -0.1], [0.75, -0.9, -0.5], [1, -sideOf(S) * 0.12, 0]);
      else rig.press(b, S, [sideOf(S) * 0.235, (on === 'table' ? TABLE : on === 'rail' ? RAIL : COUNTER) + 0.001, COUNTER_FRONT + (on === 'rail' ? RAIL_IN - 0.012 : 0.062)], [-sideOf(S) * 0.1, 0.12, -1], [0.9, 0.1, -0.9], [1, 0, sideOf(S) * 0.1]);
    }
    return b;
  };
  const gap = (lean: number): number => { const b = build(lean), g = b.humL.p, w = b.handL.p; return Math.hypot(g[0] - w[0], g[1] - w[1], g[2] - w[2]); };
  // Straight arms at the start, elbows bent to about a right angle at the end.
  const lean = (want: number) => { let lo = from, hi = to; for (let i = 0; i < 18; i += 1) { const m = (lo + hi) / 2; if (gap(m) > want) lo = m; else hi = m; } return (lo + hi) / 2; };
  const [a, z] = ends(rig, on, () => [lean(0.498), lean(near)]), b = build(a + (z - a) * d); rig.finish(b, { L: hand, R: hand }); return { bones: b, bells: [] };
}
const kept = new WeakMap<Rig, Map<string, number[]>>();
function ends(rig: Rig, id: string, find: () => number[]): number[] { let m = kept.get(rig); if (!m) kept.set(rig, m = new Map()); let v = m.get(id); if (!v) m.set(id, v = find()); return v; }

function row(rig: Rig, d: number, sway: Sway, load: boolean): Posed {
  const build = (e: number, z: number, s: Sway): Bones => {
    const b = standing(rig, s, { pelvisTilt: 44, lumbar: 3, neck: -18 }, 24, z);
    for (const S of SIDES) { const k = sideOf(S), g = at(rig.body, b, 'thorax', rig.body.rest['hum' + S]), low: Vec = [g[0] + k * 0.03, g[1] - 0.565, g[2] + 0.0], high = at(rig.body, b, 'thorax', [k * 0.232, 1.05, 0.115]); rig.hold(b, S, add(mix(low, high, e), [k * 0.02 * Math.sin(Math.PI * e), 0, 0]), [0.42, 0.1, -1], 8); }
    return b;
  };
  const z = rig.balanced('row', d, 0.085, (e, q) => build(e, q, { x: 0, z: 0 })), b = build(d, z, sway); rig.finish(b, { L: 'grip', R: 'grip' }); return { bones: b, bells: load ? rig.bells(b) : [] };
}

/** Up on the toes, with both hands on something steady in front. */
function heel(rig: Rig, d: number, sway: Sway, on: Support): Posed {
  const feet: Bones = {}, up = 34 * d, F = on === 'wall' ? -0.02 : 0.07, a = rig.foot(feet, 'L', FEET, F, 6, up); rig.foot(feet, 'R', -FEET, F, 6, up); const z = F + STAND_Z + 0.062 * smooth(0, 0.6, d) + sway.z;
  const b = rig.trunk([sway.x, rig.height(a, 'L', [0, z], 4), z], { pelvisTilt: 2, lumbar: -1, neck: -2 }, feet); rig.legs(b, 6);
  for (const S of SIDES) {
    if (on === 'wall') rig.tips(b, S, [sideOf(S) * 0.17, 1.24 + 0.02 * d, WALL], [0.8, -0.9, -0.5], [-sideOf(S) * 0.1, -1, -0.42], [0, 0, -1], [1, -sideOf(S) * 0.1, 0]);
    else if (on === 'rail') rig.press(b, S, [sideOf(S) * 0.2, RAIL + 0.001, COUNTER_FRONT + RAIL_IN - 0.012], [sideOf(S) * 0.06, 0.3, -1], [0.7, 0, -1]);
    else rig.tips(b, S, [sideOf(S) * 0.2, COUNTER, COUNTER_FRONT + 0.045], [0.7, 0, -1]);
  }
  const hand: Hand = on === 'rail' ? 'edge' : 'palm'; rig.finish(b, { L: hand, R: hand }); return { bones: b, bells: [] };
}

/** Slow marching on the spot, with a weight at each side or with arms that swing a little. Here `d` goes once round: left knee, then right. */
function carry(rig: Rig, d: number, sway: Sway, load: boolean): Posed {
  const w = Math.sin(2 * Math.PI * d), l = Math.max(0, w) ** 1.5, r = Math.max(0, -w) ** 1.5, over = clamp(Math.sin(2 * Math.PI * d) * 1.5, -1, 1), feet: Bones = {}, spare: Bones = {};
  const up: Record<Side, number> = { L: l, R: r }, a = {} as Record<Side, Vec>;
  for (const S of SIDES) { const p = rig.foot(up[S] > 0 ? spare : feet, S, sideOf(S) * FEET, 0, 6); a[S] = up[S] > 0 ? rig.lifted(feet, S, add(p, [0, 0.115 * up[S], 0.075 * up[S]]), 16 * up[S], 6) : p; }
  const x = -0.045 * over + sway.x, z = STAND_Z + sway.z, S: Side = over > 0 ? 'R' : 'L', b = rig.trunk([x, Math.min(rig.height(a[S], S, [x, z], 6), 0.858), z], { pelvisTilt: 2, lumbar: -1, neck: -1, roll: -0.8 * over }, feet); rig.legs(b, 6);
  if (load) { for (const T of SIDES) rig.hang(b, T, 0.085, 0.012 + 0.012 * w * sideOf(T)); rig.finish(b, { L: 'grip', R: 'grip' }); return { bones: b, bells: rig.bells(b) }; }
  // An arm goes forward with the opposite knee.
  for (const T of SIDES) { const ahead = up[T === 'L' ? 'R' : 'L']; rig.free(b, T, { elevation: 6 + 17 * ahead, plane: 14 + 62 * Math.min(1, ahead * 1.6), elbow: 14 + 20 * ahead }); } rig.finish(b, REST); return { bones: b, bells: [] };
}

function curl(rig: Rig, d: number, sway: Sway, load: boolean): Posed {
  const b = standing(rig, sway); for (const S of SIDES) rig.free(b, S, { elevation: 10 + 6 * d, plane: read([[0, 20], [1, 66]], d), elbow: 10 + 116 * d, pronation: read([[0, 82], [0.45, 30], [1, 8]], d), rotation: 0, wrist: 8 });
  rig.finish(b, { L: 'grip', R: 'grip' }); return { bones: b, bells: load ? rig.bells(b) : [] };
}

/** Quiet standing. The easier version stands with the feet together and one hand on something steady. */
function stand(rig: Rig, sway: Sway, held: boolean, on: Support): Posed {
  if (!held) { const b = standing(rig, sway); for (const S of SIDES) rig.free(b, S, {}); rig.finish(b, REST); return { bones: b, bells: [] }; }
  const feet: Bones = {}, near = 0.05, a = rig.foot(feet, 'L', near, 0, 3), z = STAND_Z + sway.z; rig.foot(feet, 'R', -near, 0, 3);
  const b = rig.trunk([sway.x, rig.height(a, 'L', [-Math.abs(sway.x), z], 4), z], { pelvisTilt: 2, lumbar: -1, neck: -2, roll: -sway.x * 40 }, feet); rig.legs(b, 4);
  const hand = steady(rig, b, on); rig.free(b, 'R', {}); rig.finish(b, { L: hand, R: 'rest' }); return { bones: b, bells: [] };
}

const deg = Math.PI / 180;
/** Movements that are shown with dumbbells unless the page says otherwise. */
export const loaded = (id: PersonMove, load?: boolean): boolean => load ?? (id === 'row' || id === 'carry' || id === 'curl');
/** A movement as it looks here: its version, and what the answers say is in the room. */
export function moveOf(id: PersonMove, easier: boolean, load: boolean, scene: Scene = {}): Move {
  const on: Support = scene.support ?? 'counter', low = !!scene.low, chair: SeatId = scene.seat ?? 'chair', seat: SeatId = !easier ? chair : chair === 'chair' ? 'chairArms' : chair === 'cushion' ? 'cushionArms' : chair;
  // A table is too low to steady a standing person, so a counter takes its place beside them.
  const beside: SupportId = on === 'wall' ? 'wallSide' : on === 'rail' ? 'railSide' : 'counterSide', ahead: SupportId = on === 'wall' ? 'wallFront' : on === 'rail' ? 'railFront' : 'counterFront', wall = easier || on === 'wall';
  switch (id) {
    case 'rise': return { furniture: seat, seated: true, tempo: [0.7, 1.7, 0.7, 2], sway: 0.5, view: { yaw: 52 * deg, pitch: 5 * deg }, pose: (r, d, s) => rise(r, d, s, easier, seat) };
    case 'balance': return { furniture: beside, tempo: [0.8, 1.2, 4, 1.2], sway: 1.6, view: { yaw: -48 * deg, pitch: 6 * deg }, pose: (r, d, s) => balance(r, d, s, easier, on) };
    case 'reach': return { furniture: easier ? chair : null, seated: easier, tempo: [0.6, 1.9, 0.6, 1.9], sway: easier ? 0 : 0.6, view: { yaw: (low ? 56 : easier ? 44 : 34) * deg, pitch: (easier ? 5 : 3) * deg }, pose: (r, d, s) => reach(r, d, s, easier ? chair : null, load, low) };
    case 'hinge': return { furniture: null, tempo: [0.5, 2, 0.4, 1.7], sway: 0.4, view: { yaw: 62 * deg, pitch: 4 * deg }, pose: (r, d, s) => hinge(r, d, s, load) };
    case 'press': return { furniture: wall ? 'wallFront' : on === 'table' ? 'table' : ahead, tempo: [0.4, 1.9, 0.3, 1.6], sway: 0, view: { yaw: (wall ? -112 : 76) * deg, pitch: (wall ? 4 : 5) * deg }, pose: (r, d) => press(r, d, wall ? 'wall' : on) };
    case 'row': return { furniture: null, tempo: [0.5, 1.4, 0.5, 1.9], sway: 0.3, view: { yaw: 54 * deg, pitch: 4 * deg }, pose: (r, d, s) => row(r, d, s, load) };
    case 'heel': return { furniture: ahead, tempo: [0.5, 1.4, 0.7, 1.8], sway: 0.4, view: { yaw: (on === 'wall' ? 108 : 104) * deg, pitch: 5 * deg }, pose: (r, d, s) => heel(r, d, s, on) };
    // The easier march stays beside something steady.
    case 'carry': return { furniture: easier ? beside : null, tempo: [0, 3.4, 0, 0], round: true, sway: 0.3, view: { yaw: (easier ? -40 : 32) * deg, pitch: (easier ? 5 : 3) * deg }, pose: (r, d, s) => carry(r, d, s, load) };
    case 'curl': return { furniture: null, tempo: [0.4, 1.7, 0.3, 2], sway: 0.4, view: { yaw: 34 * deg, pitch: 3 * deg }, pose: (r, d, s) => curl(r, d, s, load) };
    default: return { furniture: easier ? beside : null, tempo: [0, 6, 0, 0], round: true, sway: 1, view: { yaw: (easier ? -48 : 26) * deg, pitch: (easier ? 6 : 3) * deg }, pose: (r, _, s) => stand(r, s, easier, on) };
  }
}
export const secondsOf = (m: Move): number => m.tempo[0] + m.tempo[1] + m.tempo[2] + m.tempo[3];
/** Starts and stops without a jolt, and spends a little longer slowing down than speeding up. */
const ease = (x: number) => { const t = clamp(x, 0, 1), s = t * (1.12 - 0.12 * t); return s * s * s * (s * (s * 6 - 15) + 10) * 0.55 + s * s * (3 - 2 * s) * 0.45; };
/** Where the movement is after so many seconds of a repetition. */
export function placeAt(m: Move, seconds: number): number {
  const all = secondsOf(m), [hold, out, stay, back] = m.tempo; let s = ((seconds % all) + all) % all;
  if (m.round) return s / all;
  if (s < hold) return 0; s -= hold; if (s < out) return ease(s / out); s -= out; if (s < stay) return 1; s -= stay; return 1 - ease(s / back);
}
/** A moment of the repetition at which the body is where it is now, so playing starts from there. */
export function timeOf(m: Move, d: number): number {
  if (m.round) return d * secondsOf(m); if (d <= 0) return 0; if (d >= 1) return m.tempo[0] + m.tempo[1];
  let lo = 0, hi = 1; for (let i = 0; i < 24; i += 1) { const x = (lo + hi) / 2; if (ease(x) < d) lo = x; else hi = x; } return m.tempo[0] + lo * m.tempo[1];
}

/** Writes a pose the way the renderer reads it. */
export function writeRow(body: Body, bones: Bones, out: Float32Array): void { body.names.forEach((n, i) => { const b = bones[n]; out.set(b.r, i * STRIDE); out.set(b.p, i * STRIDE + 4); }); }

/** Room for the whole movement and its furniture, so the camera never moves while the body does. A counter may run out of the picture. */
export function boundsOf(rig: Rig, m: Move): Bounds {
  const b: Bounds = { x0: 9, x1: -9, y0: -0.03, y1: 0, z0: 9, z1: -9 };
  for (let i = 0; i <= 10; i += 1) for (const [n, { p }] of Object.entries(m.pose(rig, i / 10, { x: 0, z: 0 }).bones)) { b.x0 = Math.min(b.x0, p[0]); b.x1 = Math.max(b.x1, p[0]); b.y1 = Math.max(b.y1, p[1] + (n === 'head' ? 0.18 : 0.035)); b.z0 = Math.min(b.z0, p[2]); b.z1 = Math.max(b.z1, p[2]); }
  b.x0 -= 0.06; b.x1 += 0.06; b.z0 -= 0.09; b.z1 += 0.07;
  const seat = seatOf(m.furniture), side = m.furniture?.endsWith('Side'), room: Partial<Record<FurnitureId, number>> = { wallFront: WALL + 0.05, counterFront: COUNTER_FRONT + 0.26, railFront: COUNTER_FRONT + 0.12, table: COUNTER_FRONT + 0.3 };
  if (seat) { const wide = Math.max(0.28, seat.half + 0.02); b.x0 = Math.min(b.x0, -wide); b.x1 = Math.max(b.x1, wide); b.z0 = Math.min(b.z0, m.furniture === 'bed' ? -0.62 : seat.back - (m.furniture === 'box' ? 0.05 : 0.09)); }
  if (side) b.x1 = Math.max(b.x1, COUNTER_SIDE + (m.furniture === 'counterSide' ? 0.16 : 0.09));
  b.z1 = Math.max(b.z1, room[m.furniture ?? 'chair'] ?? -9);
  return b;
}
