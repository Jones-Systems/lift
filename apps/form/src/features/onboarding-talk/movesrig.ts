// How the coach moves. Every movement is a pure function of its phase (0..1 through one rep), so 60 and 120 Hz show
// the same pose and a still is just one phase. Feet and hands that must stay put are targets, and two-bone inverse
// kinematics finds the knee or elbow between; the rest follows down the body. Floor is y 0, up is negative, the near
// ankle starts at x 0 and the coach faces +x. A rotation is clockwise on screen: 0 hangs a limb down or stands the
// body up, a positive trunk leans forward, a negative arm reaches forward, a positive foot lifts the heel.
import type { MoveClip } from './model';
import { BONE, CHAIR, STANDS, type PartArt, type Pt } from './movestokens';

/** Slots in one solved frame, five numbers each: x, y, rotation in degrees, scale across, scale along. */
export const SLOT = {
  farUpper: 0, farFore: 1, farHand: 2, farThigh: 3, farShin: 4, farFoot: 5, farToe: 6, hips: 7, head: 8,
  nearThigh: 9, nearShin: 10, nearFoot: 11, nearToe: 12, trunk: 13, nearUpper: 14, nearFore: 15, nearHand: 16,
  bell: 17, bandNear: 18, bandFar: 19, markA: 20, markB: 21, markC: 22, lid: 23,
  pleased: 24, nearOpen: 25, farOpen: 26, downNear: 27, downFar: 28, facing: 29,
} as const;
export type Slot = keyof typeof SLOT;
export const STRIDE = 5;
const SLOTS = 30;
const RAD = Math.PI / 180;

/** Hands stay where they are put; how each clip holds them. */
export type Grip = 'handLoose' | 'handGrip' | 'handFlat' | 'handBell' | 'handBellEnd' | 'handKettle';
export type Setting = 'chairBehind' | 'chairAhead' | 'wall' | 'post' | 'mat' | 'floor';

type ClipSet = Readonly<{
  /** Where the camera puts the world: box = [x, y] + world * scale, in a 200-unit square. */
  view: readonly [x: number, y: number, scale: number];
  setting: Setting;
  /** The setting's own x on the floor. */
  at: number;
  /** Phase that says the most in a still, and the phase it is travelling from. */
  still: number; from: number;
  /** Centre and half-width of the soft shadow on the floor. */
  shade: readonly [x: number, half: number];
  /** Whether the coach holds weights when nobody says otherwise. */
  weighted: boolean;
  /** Which way the body goes, for a still under reduced motion: from, to and how far the arrow bows. */
  way: readonly [from: Pt, to: Pt, bow: number];
}>;

export const CLIPS: Readonly<Record<MoveClip, ClipSet>> = {
  sitstand: { view: [104, 187, 1.06], setting: 'chairBehind', at: -53, still: 0.35, from: 0.98, shade: [-14, 62], weighted: false, way: [[54, -104], [50, -140], 5] },
  squat: { view: [98, 187, 1.06], setting: 'floor', at: 0, still: 0.5, from: 0, shade: [2, 46], weighted: false, way: [[-40, -122], [-42, -84], 5] },
  hinge: { view: [92, 187, 1.06], setting: 'floor', at: 0, still: 0.5, from: 0, shade: [4, 48], weighted: false, way: [[-37, -84], [-64, -76], 4] },
  wallpush: { view: [52, 187, 1.06], setting: 'wall', at: 87, still: 0.48, from: 0, shade: [28, 74], weighted: false, way: [[44, -64], [72, -66], -4] },
  floorpress: { view: [107, 154, 1.13], setting: 'mat', at: 0, still: 0.7, from: 0, shade: [-6, 84], weighted: true, way: [[4, -56], [-4, -88], 3] },
  row: { view: [44, 187, 1.06], setting: 'chairAhead', at: 91, still: 0.46, from: 0, shade: [52, 88], weighted: true, way: [[36, -50], [27, -80], 3] },
  bandrow: { view: [66, 187, 1.06], setting: 'post', at: 92, still: 0.46, from: 0, shade: [30, 76], weighted: false, way: [[-33, -106], [-58, -104], 3] },
  squeeze: { view: [96, 187, 1.06], setting: 'floor', at: 0, still: 0.5, from: 0, shade: [4, 38], weighted: false, way: [[-36, -106], [-62, -104], 3] },
  calf: { view: [66, 187, 1.06], setting: 'chairAhead', at: 50, still: 0.45, from: 0, shade: [40, 74], weighted: false, way: [[-20, -6], [-20, -36], -3] },
  carry: { view: [97, 187, 1.06], setting: 'floor', at: 0, still: 0.02, from: 0.52, shade: [4, 44], weighted: true, way: [[38, -58], [66, -58], -3] },
  march: { view: [59, 187, 1.06], setting: 'chairAhead', at: 63, still: 0.47, from: 0, shade: [48, 80], weighted: false, way: [[33, -4], [33, -29], 2] },
};

/** The slow march alternates legs, so its loop is two reps long. */
export const REPS_IN_LOOP: Readonly<Partial<Record<MoveClip, number>>> = { march: 2 };

/** The weight is one thing in both hands, drawn on its own: at the chest in the squat, or a kettlebell in the hinge. */
function bellSlot(clip: MoveClip, weighted: boolean, kettle: boolean): boolean {
  'worklet';
  return weighted && (clip === 'squat' || (clip === 'hinge' && kettle));
}

export type Card = Readonly<{ slot: number; art: PartArt; far: boolean }>;

/**
 * What to draw for a movement, back to front. `kettle` swaps the dumbbells for one kettlebell; `lively` adds what the
 * coach needs to mark a finished rep: a look round at you, open hands, and the weights once they are on the floor.
 */
export function cardsFor(clip: MoveClip, weighted: boolean, kettle = false, lively = false): readonly Card[] {
  const one = weighted && kettle;
  const grip: Readonly<Record<MoveClip, Grip>> = {
    sitstand: 'handLoose', squat: weighted ? 'handGrip' : 'handFlat', hinge: one ? 'handGrip' : weighted ? 'handBellEnd' : 'handFlat', wallpush: 'handFlat',
    floorpress: weighted ? 'handBell' : 'handGrip', row: one ? 'handKettle' : weighted ? 'handBell' : 'handGrip', bandrow: 'handGrip', squeeze: 'handGrip',
    calf: 'handFlat', carry: one ? 'handKettle' : weighted ? 'handBell' : 'handLoose', march: 'handFlat',
  };
  const farGrip: Grip = clip === 'row' ? 'handFlat' : clip === 'carry' && one ? 'handLoose' : grip[clip];
  const down: PartArt = one ? 'kettle' : clip === 'hinge' ? 'bellEnd' : 'bell';
  const art = (slot: Slot): PartArt => {
    if (slot === 'nearHand') return grip[clip];
    if (slot === 'farHand') return farGrip;
    if (slot === 'nearOpen' || slot === 'farOpen') return 'handLoose';
    if (slot === 'downNear' || slot === 'downFar') return down;
    if (slot === 'bell') return clip === 'hinge' ? 'kettle' : one ? 'gobletKettle' : 'goblet';
    if (slot === 'bandNear') return 'band';
    if (slot === 'bandFar') return 'bandFar';
    if (slot.startsWith('mark')) return 'mark';
    if (slot === 'hips' || slot === 'trunk' || slot === 'head' || slot === 'lid' || slot === 'pleased' || slot === 'facing') return slot;
    const part = slot.replace('near', '').replace('far', '');
    return ({ Upper: 'upperArm', Fore: 'forearm', Thigh: 'thigh', Shin: 'shin', Foot: 'foot', Toe: 'toe' } as const)[part as 'Upper'];
  };
  const held = bellSlot(clip, weighted, kettle);
  const inHands = weighted && !held && clip !== 'floorpress';
  const order: readonly Slot[] = [
    ...(clip === 'carry' ? ['markA', 'markB', 'markC'] as const : []), ...(clip === 'bandrow' ? ['bandFar'] as const : []),
    ...(lively && inHands && farGrip === grip[clip] ? ['downFar'] as const : []),
    'farUpper', 'farFore', 'farHand', ...(lively ? ['farOpen'] as const : []),
    'farToe', 'farFoot', 'farShin', 'farThigh', 'hips', 'head', ...(lively ? ['pleased'] as const : []), 'lid', ...(lively ? ['facing'] as const : []),
    'nearToe', 'nearFoot', 'nearShin', 'nearThigh', 'trunk',
    ...(held ? ['bell'] as const : []), ...(clip === 'bandrow' ? ['bandNear'] as const : []), ...(lively && inHands ? ['downNear'] as const : []),
    'nearUpper', 'nearFore', 'nearHand', ...(lively ? ['nearOpen'] as const : []),
  ];
  return order.map((slot) => ({ slot: SLOT[slot], art: art(slot), far: slot.startsWith('far') || slot === 'downFar' }));
}

/* ---------------- worklet maths (helpers come before their callers) ---------------- */

/** Slow out of every turn and slow into it, a little quicker through the middle, as a person moves a weight. */
function ease(u: number): number {
  'worklet';
  const q = u * u * u * (10 - 15 * u + 6 * u * u);
  const s = u * u * (3 - 2 * u);
  return (q + s) / 2;
}
/** Value at phase `p` from [time, value, time, value, ...]; equal neighbours are a pause. */
function track(p: number, keys: readonly number[]): number {
  'worklet';
  const last = keys.length - 2;
  if (p <= keys[0]) return keys[1];
  for (let i = 0; i < last; i += 2) {
    if (p <= keys[i + 2]) return keys[i + 1] + (keys[i + 3] - keys[i + 1]) * ease((p - keys[i]) / (keys[i + 2] - keys[i]));
  }
  return keys[last + 1];
}
function lerp(a: number, b: number, t: number): number {
  'worklet';
  return a + (b - a) * t;
}
function put(out: number[], slot: number, x: number, y: number, deg: number, sx = 1, sy = 1): void {
  'worklet';
  const i = slot * 5;
  out[i] = x; out[i + 1] = y; out[i + 2] = deg; out[i + 3] = sx; out[i + 4] = sy;
}
/** The angle that points a hanging limb from one place to another. */
function toward(dx: number, dy: number): number {
  'worklet';
  return Math.atan2(-dx, dy) / RAD;
}
/** Two bones from `a` to `c`: the angles of both, bending to the front (+1) or the back (-1). */
function bones(ax: number, ay: number, cx: number, cy: number, l1: number, l2: number, bend: number): number[] {
  'worklet';
  const dx = cx - ax; const dy = cy - ay;
  const d = Math.min(Math.max(Math.hypot(dx, dy), Math.abs(l1 - l2) + 0.5), l1 + l2 - 0.02);
  const line = Math.atan2(-dx, dy);
  const open = Math.acos(Math.min(1, Math.max(-1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))));
  const upper = line - bend * open;
  const jx = ax - Math.sin(upper) * l1; const jy = ay + Math.cos(upper) * l1;
  const ex = ax - Math.sin(line) * d; const ey = ay + Math.cos(line) * d;
  return [upper / RAD, toward(ex - jx, ey - jy), jx, jy, ex, ey];
}
/** A leg from the hip to a foot whose ball is planted at (bx, by); `foot` lifts the heel and `toes` stay on the floor. */
function plantLeg(out: number[], base: number, hx: number, hy: number, bx: number, by: number, foot: number, toes: number): void {
  'worklet';
  const c = Math.cos(foot * RAD); const s = Math.sin(foot * RAD);
  const ax = bx - (BONE.ball * c - 7 * s); const ay = by - (BONE.ball * s + 7 * c);
  const k = bones(hx, hy, ax, ay, BONE.thigh, BONE.shin, 1);
  put(out, base, hx, hy, k[0]);
  put(out, base + 1, k[2], k[3], k[1]);
  put(out, base + 2, ax, ay, foot);
  put(out, base + 3, bx, by, toes);
}
/** An arm from its angles. `near` below 1 shortens an upper arm that points out of the picture. */
function freeArm(out: number[], base: number, sx: number, sy: number, upper: number, fore: number, hand: number, near = 1): void {
  'worklet';
  const ex = sx - Math.sin(upper * RAD) * BONE.upperArm * near; const ey = sy + Math.cos(upper * RAD) * BONE.upperArm * near;
  put(out, base, sx, sy, upper, 1, near);
  put(out, base + 1, ex, ey, fore);
  put(out, base + 2, ex - Math.sin(fore * RAD) * BONE.forearm, ey + Math.cos(fore * RAD) * BONE.forearm, hand);
}
/** An arm to a wrist that has a place to be; the elbow goes back or down. */
function reachArm(out: number[], base: number, sx: number, sy: number, wx: number, wy: number, hand: number): void {
  'worklet';
  const k = bones(sx, sy, wx, wy, BONE.upperArm, BONE.forearm, -1);
  put(out, base, sx, sy, k[0]);
  put(out, base + 1, k[2], k[3], k[1]);
  put(out, base + 2, k[4], k[5], hand);
}
/** The head's size against the body, for an adult a little over seven heads tall. */
const HEAD = 0.93;
/** Hips, body and head; returns the near shoulder. `draw` pulls the shoulders back. */
function body(out: number[], hx: number, hy: number, pelvis: number, trunk: number, head: number, draw = 0): number[] {
  'worklet';
  const wx = hx + Math.sin(pelvis * RAD) * BONE.waist; const wy = hy - Math.cos(pelvis * RAD) * BONE.waist;
  const c = Math.cos(trunk * RAD); const s = Math.sin(trunk * RAD);
  put(out, 7, hx, hy, pelvis);
  put(out, 13, wx, wy, trunk);
  put(out, 8, wx + 1.5 * c + 41.5 * s, wy + 1.5 * s - 41.5 * c, head, HEAD, HEAD);
  const x = -0.5 - draw;
  return [wx + x * c + 35 * s, wy + x * s - 35 * c, wx, wy];
}

const FAR_FOOT_X = 6; const FAR_FOOT_Y = -2.8; const FAR_HIP_X = 2.5; const FAR_HIP_Y = -2.6; const FAR_ARM_X = 3; const FAR_ARM_Y = -1.6;
const BALL_Y = -2;

const SIT_RISE = [0.03, 0, 0.23, 0, 0.47, 1, 0.56, 1, 0.9, 0, 1, 0];
const SIT_LEAN = [0.03, 4, 0.25, 45, 0.49, 1, 0.56, 1, 0.8, 39, 0.96, 4, 1, 4];
const SIT_UPPER = [0.04, 14, 0.27, -52, 0.5, 4, 0.55, 4, 0.76, -50, 0.97, 14, 1, 14];
const SIT_FORE = [0.04, -71, 0.27, -78, 0.52, -9, 0.56, -9, 0.76, -74, 0.98, -71, 1, -71];
const DOWN_UP = [0.03, 0, 0.44, 1, 0.55, 1, 0.9, 0, 1, 0];
const DOWN_UP_LATE = [0.05, 0, 0.47, 1, 0.56, 1, 0.92, 0, 1, 0];
const PULL = [0.05, 0, 0.36, 1, 0.52, 1, 0.94, 0, 1, 0];
const SQUEEZE = [0.04, 0, 0.27, 1, 0.76, 1, 0.97, 0, 1, 0];
const SQUEEZE_CHEST = [0.02, 0, 0.32, 1, 0.76, 1, 0.98, 0, 1, 0];
const CALF = [0.04, 0, 0.32, 1, 0.5, 1, 0.95, 0, 1, 0];
const MARCH_UP = [0.07, 0, 0.38, 1, 0.58, 1, 0.9, 0, 1, 0];
const MARCH_ON = [0.09, 0, 0.42, 1, 0.58, 1, 0.87, 0, 1, 0];
const MARCH_HEEL = [0, 0, 0.13, 20, 0.4, -5, 0.58, -5, 0.82, 11, 0.93, 0, 1, 0];

/** Walking: how far the ball of the foot is ahead of the hip, its height, the lift of
 * the heel and the angle of the toes, at `q` of a stride. */
const STEP = 10.5;
const STANCE = 0.6;
const LAND = -9;
const HEEL_TO_BALL = 19.4;
function walkFoot(q: number): number[] {
  'worklet';
  const v = (2 * STEP) / STANCE;
  if (q <= STANCE) {
    const heel = q < 0.08 ? LAND * (1 - ease(q / 0.08)) : q > 0.4 ? 27 * ease((q - 0.4) / 0.2) * 0.86 : 0;
    // The heel lands first, so the ball starts a little higher and rolls down.
    return [STEP - v * q, HEEL_TO_BALL * Math.min(0, Math.sin(heel * RAD)), heel, Math.min(0, heel)];
  }
  // Swing: a Hermite curve that leaves and meets the floor at the floor's own speed.
  const u = (q - STANCE) / (1 - STANCE); const m = -v * (1 - STANCE);
  const h00 = 2 * u * u * u - 3 * u * u + 1; const h10 = u * u * u - 2 * u * u + u; const h01 = -2 * u * u * u + 3 * u * u; const h11 = u * u * u - u * u;
  const x = h00 * -STEP + h10 * m + h01 * STEP + h11 * m;
  const lift = -6.2 * Math.sin(Math.PI * u) ** 1.4;
  const heel = u < 0.72 ? lerp(23.2, -13, ease(u / 0.72)) : lerp(-13, LAND, ease((u - 0.72) / 0.28));
  return [x, lift + HEEL_TO_BALL * Math.sin(LAND * RAD) * ease(u), heel, heel > 0 ? heel * Math.min(1, -lift / 5) : heel];
}

/** Every joint at phase `p` of a rep. `stand` (0..1) brings the walk to a halt with the feet together. */
export function solve(clip: MoveClip, phase: number, weighted: boolean, kettle = false, stand = 0): number[] {
  'worklet';
  const out: number[] = new Array(SLOTS * 5).fill(0);
  const side = Math.floor(phase + 1e-6) % 2;
  const p = phase - Math.floor(phase + 1e-6);

  if (clip === 'sitstand') {
    const up = track(p, SIT_RISE); const lean = track(p, SIT_LEAN);
    // Forward first, then up: the hips leave the seat once the shoulders are over the feet.
    const hx = lerp(-30, 1.5, 1 - (1 - up) ** 1.35); const hy = lerp(-54.6, -81.75, up ** 1.18);
    const s = body(out, hx, hy, lean * 0.86, lean, lean * 0.42);
    plantLeg(out, SLOT.nearThigh, hx, hy, BONE.ball, BALL_Y, 0, 0);
    plantLeg(out, SLOT.farThigh, hx + FAR_HIP_X, hy + FAR_HIP_Y, BONE.ball + FAR_FOOT_X, BALL_Y + FAR_FOOT_Y, 0, 0);
    const a = track(p, SIT_UPPER); const f = track(p, SIT_FORE);
    freeArm(out, SLOT.nearUpper, s[0], s[1], a, f, f - 4);
    freeArm(out, SLOT.farUpper, s[0] + FAR_ARM_X, s[1] + FAR_ARM_Y, a - 5, f - 5, f - 8);
  } else if (clip === 'squat') {
    const d = track(p, DOWN_UP); const late = track(p, DOWN_UP_LATE);
    const hx = lerp(1.5, weighted ? -18 : -20, d); const hy = lerp(-81.75, -48, d);
    const lean = lerp(1, weighted ? 27 : 33, d);
    const s = body(out, hx, hy, lean * 0.86, lean, lerp(0, 6, late));
    plantLeg(out, SLOT.nearThigh, hx, hy, BONE.ball, BALL_Y, 0, 0);
    plantLeg(out, SLOT.farThigh, hx + FAR_HIP_X, hy + FAR_HIP_Y, BONE.ball + FAR_FOOT_X, BALL_Y + FAR_FOOT_Y, 0, 0);
    if (weighted) {
      const c = Math.cos(lean * RAD); const n = Math.sin(lean * RAD);
      const bx = s[2] + 21 * c + 27 * n; const by = s[3] + 21 * n - 27 * c;
      put(out, SLOT.bell, bx, by, lean * 0.7);
      reachArm(out, SLOT.nearUpper, s[0], s[1], bx - 7.6, by + 3, -152 + lean * 0.7);
      reachArm(out, SLOT.farUpper, s[0] + FAR_ARM_X, s[1] + FAR_ARM_Y, bx - 3.6, by + 1.4, -152 + lean * 0.7);
    } else {
      const a = lerp(4, -76, d); const f = lerp(-9, -84, d);
      freeArm(out, SLOT.nearUpper, s[0], s[1], a, f, f - 2);
      freeArm(out, SLOT.farUpper, s[0] + FAR_ARM_X, s[1] + FAR_ARM_Y, a - 4, f - 4, f - 6);
    }
  } else if (clip === 'hinge') {
    const d = track(p, DOWN_UP); const late = track(p, DOWN_UP_LATE);
    const hx = lerp(1.5, -18, d); const hy = lerp(-81.75, -76.6, d);
    const lean = lerp(1, 67, d);
    const s = body(out, hx, hy, lean * 0.94, lean, lerp(0, 46, late));
    plantLeg(out, SLOT.nearThigh, hx, hy, BONE.ball, BALL_Y, 0, 0);
    plantLeg(out, SLOT.farThigh, hx + FAR_HIP_X, hy + FAR_HIP_Y, BONE.ball + FAR_FOOT_X, BALL_Y + FAR_FOOT_Y, 0, 0);
    if (weighted) {
      const wx = lerp(13.5, 14.5, d); const wy = lerp(-71.5, -42, d);
      reachArm(out, SLOT.nearUpper, s[0], s[1], wx, wy, 0);
      reachArm(out, SLOT.farUpper, s[0] + FAR_ARM_X, s[1] + FAR_ARM_Y, wx + 4, wy - 1.6, 0);
      if (kettle) put(out, SLOT.bell, wx + 2, wy, 0);
    } else {
      // Palms slide down the fronts of the thighs to just above the knees.
      const t = out[SLOT.nearThigh * 5 + 2] * RAD; const along = lerp(10, 27, d);
      const wx = hx - Math.sin(t) * along + Math.cos(t) * 12.4; const wy = hy + Math.cos(t) * along + Math.sin(t) * 12.4;
      const turn = lerp(12, 6, d);
      reachArm(out, SLOT.nearUpper, s[0], s[1], wx, wy, turn);
      reachArm(out, SLOT.farUpper, s[0] + FAR_ARM_X, s[1] + FAR_ARM_Y, wx + 4, wy - 1.4, turn);
    }
  } else if (clip === 'wallpush') {
    const d = track(p, DOWN_UP); const late = track(p, DOWN_UP_LATE);
    // One straight line from ankle to head, turning about the ankle.
    const lean = lerp(16.5, 26, d); const n = Math.sin(lean * RAD); const c = Math.cos(lean * RAD);
    const hx = 72.9 * n; const hy = -BONE.ankle - 72.9 * c;
    const s = body(out, hx, hy, lean, lean, lerp(10, 18, late), d * 1.6);
    plantLeg(out, SLOT.nearThigh, hx, hy, BONE.ball, BALL_Y, 0, 0);
    plantLeg(out, SLOT.farThigh, hx + FAR_HIP_X, hy + FAR_HIP_Y, BONE.ball + FAR_HIP_X, BALL_Y + FAR_FOOT_Y, 0, 0);
    reachArm(out, SLOT.nearUpper, s[0], s[1], 87 - 3.2, -108, 180);
    reachArm(out, SLOT.farUpper, s[0] + FAR_ARM_X, s[1] + FAR_ARM_Y, 87 + 1.6, -111, 180);
  } else if (clip === 'floorpress') {
    const d = track(p, DOWN_UP);
    const s = body(out, 0, -13, -90, -90, -87);
    plantLeg(out, SLOT.nearThigh, 0, -13, 48, BALL_Y, 0, 0);
    plantLeg(out, SLOT.farThigh, FAR_HIP_X, -13 + FAR_HIP_Y, 48 + FAR_FOOT_X, BALL_Y + FAR_FOOT_Y, 0, 0);
    // Elbows travel out and down to the floor (nearer to you, so the upper arm looks shorter); the forearms stay
    // upright under the weights the whole way.
    const near = lerp(1, 0.8, d); const a = lerp(183, 286, d); const f = lerp(181, 184, d);
    freeArm(out, SLOT.nearUpper, s[0], s[1], a, f, 180, near);
    freeArm(out, SLOT.farUpper, s[0] + FAR_ARM_X, s[1] + FAR_ARM_Y, a, f, 180, near);
  } else if (clip === 'row') {
    const d = track(p, PULL);
    const lean = lerp(50, 47, d); const hx = -10; const hy = -76;
    const s = body(out, hx, hy, lean * 0.94, lean, lerp(31, 28, d), d * 2.4);
    plantLeg(out, SLOT.nearThigh, hx, hy, BONE.ball - 11, BALL_Y, 0, 0);
    plantLeg(out, SLOT.farThigh, hx + FAR_HIP_X, hy + FAR_HIP_Y, BONE.ball + 15, BALL_Y + FAR_FOOT_Y, 0, 0);
    const wx = lerp(s[0] + 2, hx + 9, d); const wy = lerp(s[1] + 54, hy - 6, d) + 3 * Math.sin(Math.PI * d);
    reachArm(out, SLOT.nearUpper, s[0], s[1], wx, wy, 0);
    reachArm(out, SLOT.farUpper, 25.5 + FAR_ARM_X, -106 + FAR_ARM_Y, 91 - 13.5, -CHAIR.rail - 4.4, -74);
  } else if (clip === 'bandrow') {
    const d = track(p, PULL);
    const hx = lerp(-0.5, -2, d); const hy = -80.4;
    const s = body(out, hx, hy, 0, lerp(3, -2, d), lerp(2, 0, d), lerp(-2, 3, d));
    plantLeg(out, SLOT.nearThigh, hx, hy, BONE.ball - 4, BALL_Y, 0, 0);
    plantLeg(out, SLOT.farThigh, hx + FAR_HIP_X, hy + FAR_HIP_Y, BONE.ball + 9, BALL_Y + FAR_FOOT_Y, 0, 0);
    const wx = lerp(47, 7, d); const wy = lerp(-105, -98.5, d);
    reachArm(out, SLOT.nearUpper, s[0], s[1], wx, wy, -90);
    reachArm(out, SLOT.farUpper, s[0] + FAR_ARM_X, s[1] + FAR_ARM_Y, wx + 3, wy - 2, -90);
    const px = 88; const py = -102;
    const dx = px - (wx + 6); const dy = py - wy; const len = Math.hypot(dx, dy);
    put(out, SLOT.bandNear, wx + 6, wy, toward(dx, dy), Math.sqrt(40 / len) ** 0.8, len / 40);
    put(out, SLOT.bandFar, wx + 9, wy - 2, toward(px - wx - 6, py - 1 - wy + 2), Math.sqrt(40 / len) ** 0.8, len / 40);
  } else if (clip === 'squeeze') {
    const d = track(p, SQUEEZE); const chest = track(p, SQUEEZE_CHEST);
    const hx = 1.5; const hy = -81.55 - 0.3 * chest;
    const s = body(out, hx, hy, 0, lerp(3, -3, chest), lerp(2, -2, chest), lerp(-2, 3.6, d));
    plantLeg(out, SLOT.nearThigh, hx, hy, BONE.ball, BALL_Y, 0, 0);
    plantLeg(out, SLOT.farThigh, hx + FAR_HIP_X, hy + FAR_HIP_Y, BONE.ball + FAR_FOOT_X, BALL_Y + FAR_FOOT_Y, 0, 0);
    const a = lerp(-12, 42, d); const f = lerp(-92, -78, d);
    freeArm(out, SLOT.nearUpper, s[0], s[1], a, f, f);
    freeArm(out, SLOT.farUpper, s[0] + FAR_ARM_X, s[1] + FAR_ARM_Y, a - 3, f - 3, f - 3);
  } else if (clip === 'calf') {
    const d = track(p, CALF); const heel = 42 * d; const c = Math.cos(heel * RAD); const n = Math.sin(heel * RAD);
    const ax = BONE.ball * (1 - c) + 7 * n; const ay = BALL_Y - BONE.ball * n - 7 * c;
    const hx = 1.5 + ax; const hy = ay - 72.8;
    const s = body(out, hx, hy, 0, lerp(2, 1, d), 0);
    plantLeg(out, SLOT.nearThigh, hx, hy, BONE.ball, BALL_Y, heel, 0);
    plantLeg(out, SLOT.farThigh, hx + FAR_HIP_X, hy + FAR_HIP_Y, BONE.ball + FAR_FOOT_X, BALL_Y + FAR_FOOT_Y, heel, 0);
    reachArm(out, SLOT.nearUpper, s[0], s[1], 50 - 15, -CHAIR.rail - 3.5, -74);
    reachArm(out, SLOT.farUpper, s[0] + FAR_ARM_X, s[1] + FAR_ARM_Y, 50 - 9.5, -CHAIR.rail - 6, -74);
  } else if (clip === 'carry') {
    const other = (p + 0.5) % 1; const go = 1 - stand;
    const bob = Math.cos(4 * Math.PI * (p - 0.3));
    const hx = 2; const hy = lerp(-80.9 - 0.8 * bob, -81.7, stand);
    const s = body(out, hx, hy, 0.5, lerp(2, 0.5, stand), 1);
    const a = walkFoot(p); const b = walkFoot(other);
    plantLeg(out, SLOT.nearThigh, hx, hy, hx + BONE.ball - 1 + a[0] * go, BALL_Y + a[1] * go, a[2] * go, a[3] * go);
    plantLeg(out, SLOT.farThigh, hx + FAR_HIP_X, hy + FAR_HIP_Y, hx + BONE.ball + 3 + b[0] * go, BALL_Y + FAR_FOOT_Y + b[1] * go, b[2] * go, b[3] * go);
    // Weights hang heavy: the arms barely swing, opposite to the legs.
    const swing = 3.4 * go * Math.cos(2 * Math.PI * (p - 0.02)); const free = weighted && !kettle ? 1 : 3.4;
    freeArm(out, SLOT.nearUpper, s[0], s[1], 3 + swing, -3 + swing, 0);
    freeArm(out, SLOT.farUpper, s[0] + FAR_ARM_X, s[1] + FAR_ARM_Y, 1 - swing * free, -6 - swing * free, 0);
    // Marks on the floor pass at the speed of the planted foot.
    const travel = (2 * STEP) / STANCE;
    for (let i = 0; i < 3; i += 1) {
      const m = (((i * travel - p * travel) % (3 * travel)) + 3 * travel) % (3 * travel);
      const x = m - 1.5 * travel; const seen = Math.max(0, 1 - (Math.abs(x) / 46) ** 2);
      put(out, SLOT.markA + i, x + 4, 3.4 + (i % 2) * 1.6, 0, seen, seen);
    }
  } else {
    const t = track(p, MARCH_UP); const on = track(p, MARCH_ON); const heel = track(p, MARCH_HEEL);
    // The heel peels off first, the foot comes up and then forward, and the toes are first to touch down again.
    const bx = 30.5 * on; const by = -33.5 * t; const toes = heel * t;
    const hx = 1.5; const hy = -81.75;
    const s = body(out, hx, hy, lerp(0, -3, t), lerp(3.5, 2, t), 1);
    const near = side === 0 ? 1 : 0; const far = 1 - near;
    plantLeg(out, SLOT.nearThigh, hx, hy, BONE.ball + bx * near, BALL_Y + by * near, heel * near, toes * near);
    plantLeg(out, SLOT.farThigh, hx + FAR_HIP_X, hy + FAR_HIP_Y, BONE.ball + FAR_FOOT_X + bx * far, BALL_Y + FAR_FOOT_Y + by * far, heel * far, toes * far);
    reachArm(out, SLOT.nearUpper, s[0], s[1], 63 - 15, -CHAIR.rail - 3.8, -74);
    reachArm(out, SLOT.farUpper, s[0] + FAR_ARM_X, s[1] + FAR_ARM_Y, 63 - 11, -CHAIR.rail - 6.2, -74);
  }
  // A breath in the chest, and one blink a rep.
  out[SLOT.trunk * 5 + 3] = 1.01 + 0.012 * Math.sin(2 * Math.PI * p);
  const shut = p > 0.655 && p < 0.695 ? 1 : 0;
  put(out, SLOT.lid, out[SLOT.head * 5], out[SLOT.head * 5 + 1], out[SLOT.head * 5 + 2], shut * HEAD, shut * HEAD);
  return out;
}

/* ---------------- finishing: after a rep, and after the last one ---------------- */

/** The phase where each movement is done: standing tall, arms long, or heels down. */
export const FINISH: Readonly<Record<MoveClip, number>> = {
  sitstand: 0.5, squat: 0, hinge: 0, wallpush: 0, floorpress: 0, row: 0, bandrow: 0, squeeze: 0, calf: 0, carry: 0, march: 0,
};
const stays = (clip: MoveClip): boolean => {
  'worklet';
  return clip === 'wallpush' || clip === 'floorpress';
};
const holds = (clip: MoveClip, weighted: boolean): boolean => {
  'worklet';
  return weighted && (clip === 'squat' || clip === 'hinge' || clip === 'row' || clip === 'carry');
};
/** Seconds from the end of the last rep to standing at ease. */
export function restSeconds(clip: MoveClip, weighted: boolean): number {
  'worklet';
  return holds(clip, weighted) ? 3.5 : 2.2;
}

/** A small nod on top of any pose, `nod` running 0..1, and the eased mouth that ends a set. */
export function greet(out: number[], pleased: boolean, nod: number): number[] {
  'worklet';
  const h = SLOT.head * 5; const dip = 4.5 * Math.sin(Math.PI * ease(Math.min(1, Math.max(0, nod))));
  out[h + 2] += dip; out[SLOT.lid * 5 + 2] += dip;
  const seen = pleased && out[h + 3] > 0 ? HEAD : 0;
  put(out, SLOT.pleased, out[h], out[h + 1], out[h + 2], seen, seen);
  return out;
}

/**
 * After the last rep, `t` seconds on from its end. The coach sets down whatever is in hand with bent knees, stands tall,
 * breathes in, lets the breath and the shoulders go, looks round to you, nods once and stands at ease.
 * At the wall and on the floor the pose stays where the movement ends.
 */
export function rest(clip: MoveClip, t: number, weighted: boolean, kettle: boolean): number[] {
  'worklet';
  const b = solve(clip, FINISH[clip], weighted, kettle, 1);
  const loaded = holds(clip, weighted); const t0 = loaded ? 1.35 : 0;
  const air = track(t - t0, [0.1, 0, 0.75, 1, 0.85, 1, 1.45, -0.35, 1.9, 0]);
  if (stays(clip)) {
    b[SLOT.trunk * 5 + 3] = 1.01 + 0.03 * air;
    return greet(b, t > 1.1, (t - 1.3) / 0.7);
  }
  const out: number[] = new Array(SLOTS * 5).fill(0);
  const v = (slot: number, k: number) => b[slot * 5 + k];
  const step = ease(Math.min(1, Math.max(0, t / 0.5)));
  // Both feet stay where the movement left them, flat on the floor.
  const nx = v(SLOT.nearToe, 0); const fx = v(SLOT.farToe, 0);
  const tallX = (nx + fx) / 2 - 14.5;
  const wide = Math.max(Math.abs(tallX - nx + BONE.ball), Math.abs(tallX + FAR_HIP_X - fx + BONE.ball));
  const tallY = -BONE.ankle - Math.sqrt(72.75 * 72.75 - wide * wide);

  // The lowest point: how far down depends on what has to reach the floor.
  const inBell = bellSlot(clip, weighted, kettle);
  const reach = -(clip === 'squat' ? 12 + (kettle ? STANDS.gobletKettle : STANDS.goblet) : kettle ? STANDS.kettle : clip === 'hinge' ? STANDS.bellEnd : STANDS.bell);
  const k = Math.min(1, Math.max(0, (reach + STANDS.bell) / -17.9));
  const lowX = tallX - lerp(23, 21, k); const lowY = lerp(-38.9, -50, k); const lowLean = lerp(57, 45, k);
  const down = loaded ? track(t, [0, 0, 0.75, 1, 0.92, 1, 1.75, 0]) : 0;
  const after = loaded && t > 0.84;
  const up = loaded ? (after ? 1 : 0) : ease(Math.min(1, t / 0.7));
  const mixed = (from: number, tall: number, low: number) => {
    'worklet';
    return lerp(lerp(from, tall, up), low, down);
  };
  const hx = mixed(v(SLOT.hips, 0), tallX, lowX); const hy = mixed(v(SLOT.hips, 1), tallY, lowY);
  const lean = mixed(v(SLOT.trunk, 2), 0.5 - 1.6 * Math.max(0, air), lowLean);
  const pelvis = mixed(v(SLOT.hips, 2), 0, lowLean * 0.8);
  // Where the shoulders sat at the end of the rep, against where the trunk alone would put them; that eases away.
  const s0 = body(out, v(SLOT.hips, 0), v(SLOT.hips, 1), v(SLOT.hips, 2), v(SLOT.trunk, 2), 0);
  const s = body(out, hx, hy, pelvis, lean, mixed(v(SLOT.head, 2), 0, 24));
  out[SLOT.trunk * 5 + 3] = 1.01 + 0.03 * air;
  plantLeg(out, SLOT.nearThigh, hx, hy, nx, lerp(v(SLOT.nearToe, 1), BALL_Y, step), lerp(v(SLOT.nearFoot, 2), 0, step), lerp(v(SLOT.nearToe, 2), 0, step));
  plantLeg(out, SLOT.farThigh, hx + FAR_HIP_X, hy + FAR_HIP_Y, fx, lerp(v(SLOT.farToe, 1), BALL_Y + FAR_FOOT_Y, step),
    lerp(v(SLOT.farFoot, 2), 0, step), lerp(v(SLOT.farToe, 2), 0, step));

  // Arms: down to the floor with the weight, then loose at the sides as the shoulders drop.
  const sy = s[1] - 1.5 * air; const sway = -1.5 * air; const held = (1 - up) * (1 - down);
  const nsx = held * (v(SLOT.nearUpper, 0) - s0[0]); const nsy = held * (v(SLOT.nearUpper, 1) - s0[1]);
  const fsx = held * (v(SLOT.farUpper, 0) - s0[0] - FAR_ARM_X); const fsy = held * (v(SLOT.farUpper, 1) - s0[1] - FAR_ARM_Y);
  const c = Math.cos(lowLean * RAD); const n = Math.sin(lowLean * RAD); const cp = Math.cos(lowLean * 0.8 * RAD); const np = Math.sin(lowLean * 0.8 * RAD);
  const lx = lowX + np * BONE.waist - 0.5 * c + 35 * n; const ly = lowY - cp * BONE.waist - 0.5 * n - 35 * c;
  const wx = lx + 2; const both = clip !== 'row' && !(clip === 'carry' && kettle);
  const a = bones(lx, ly, wx, reach, BONE.upperArm, BONE.forearm, -1);
  const f = bones(lx + FAR_ARM_X, ly + FAR_ARM_Y, wx + 5, reach - 2, BONE.upperArm, BONE.forearm, -1);
  freeArm(out, SLOT.nearUpper, s[0] + nsx, sy + nsy, mixed(v(SLOT.nearUpper, 2), 5 + sway, a[0]), mixed(v(SLOT.nearFore, 2), -9 + sway, a[1]), mixed(v(SLOT.nearHand, 2), -8, clip === 'squat' ? -30 : 0));
  freeArm(out, SLOT.farUpper, s[0] + FAR_ARM_X + fsx, sy + FAR_ARM_Y + fsy, mixed(v(SLOT.farUpper, 2), 1 + sway, both ? f[0] : -8), mixed(v(SLOT.farFore, 2), -13 + sway, both ? f[1] : -34), mixed(v(SLOT.farHand, 2), -12, both ? (clip === 'squat' ? -30 : 0) : -30));

  // Hands open once the weight is on the floor, or as they leave whatever they were resting on.
  const open = loaded ? after : t > 0.3;
  const swap = (closed: number, opened: number) => {
    'worklet';
    for (let i = 0; i < 5; i += 1) out[opened * 5 + i] = out[closed * 5 + i];
    const gone = open ? closed : opened;
    out[gone * 5 + 3] = 0; out[gone * 5 + 4] = 0;
  };
  swap(SLOT.nearHand, SLOT.nearOpen); swap(SLOT.farHand, SLOT.farOpen);
  if (inBell) {
    const ox = clip === 'squat' ? 5 : 2; const oy = clip === 'squat' ? 12 : 0;
    const x = v(SLOT.bell, 0) - v(SLOT.nearHand, 0); const y = v(SLOT.bell, 1) - v(SLOT.nearHand, 1);
    if (after) put(out, SLOT.bell, a[4] + ox, a[5] + oy, 0);
    else put(out, SLOT.bell, out[SLOT.nearHand * 5] + lerp(x, ox, down), out[SLOT.nearHand * 5 + 1] + lerp(y, oy, down), lerp(v(SLOT.bell, 2), 0, down));
  } else if (after) {
    put(out, SLOT.downNear, a[4], a[5], 0);
    if (both) put(out, SLOT.downFar, f[4], f[5], 0);
  }
  if (clip === 'bandrow') {
    // Let go, the band swings down and hangs from its post.
    const fall = track(t, [0.25, 0, 0.8, 1]);
    for (let i = 0; i < 2; i += 1) {
      const from = i === 0 ? SLOT.bandNear : SLOT.bandFar;
      const a0 = (v(from, 2) + 180) * RAD; const long = v(from, 4) * 40;
      const turn = lerp(v(from, 2) + 180, 0, fall); const len = lerp(long, 40, fall);
      // Turn about the end that is looped round the post, not the end the hand let go of.
      const px = lerp(v(from, 0) + Math.sin(a0) * long, 88 + i * 2.4, fall); const py = lerp(v(from, 1) - Math.cos(a0) * long, -102, fall);
      put(out, from, px - Math.sin(turn * RAD) * len, py + Math.cos(turn * RAD) * len, turn - 180, lerp(v(from, 3), 1, fall), len / 40);
    }
  }

  // Looking round: the side view narrows as it turns, and the head that faces you takes over.
  const look = track(t - t0, [0.95, 0, 1.35, 1]); const nod = Math.sin(Math.PI * ease(Math.min(1, Math.max(0, (t - t0 - 1.5) / 0.6))));
  const h = SLOT.head * 5; const round = look > 0.5; const thin = HEAD * (1 - 0.14 * (1 - Math.abs(2 * look - 1)));
  put(out, SLOT.facing, out[h], out[h + 1] + 0.9 * nod, 1.2 * nod, round ? thin : 0, round ? HEAD * (1 - 0.035 * nod) : 0);
  if (round) { out[h + 3] = 0; out[h + 4] = 0; } else out[h + 3] = thin;
  return out;
}
