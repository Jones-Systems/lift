// The rig behind the little exerciser. A pose is where things ARE (hips, planted feet, hands on the counter)
// and limbs are solved to fit, so a planted foot or hand cannot slide however the poses are blended.
// World units: x to the right, height up from the floor. Angles in degrees; every solved part is drawn y-down.
import { bone, foot } from './tokens';

/** What a pose holds, in the order it is stored. Meanings of arms and legs depend on the clip's modes. */
export const CHANNELS = [
  'hipX', 'hipY', 'torso', 'head',
  'armNearA', 'armNearB', 'armFarA', 'armFarB',
  'legNearA', 'legNearB', 'legNearC', 'legFarA', 'legFarB', 'legFarC',
] as const;
const N = CHANNELS.length;

/**
 * Arms. `at`: the hand is at a place in the world. `swing`: upper arm and forearm angles from straight down,
 * forwards positive. `body`: the hand is at a place on the body (forwards of the spine, up from the hips).
 */
export type ArmMode = 'at' | 'swing' | 'body';
/** Legs. `foot`: ankle x, lift and heel rise, pivoting on the ball (or on the heel when toes lift). `swing`: thigh, shin, foot. */
export type LegMode = 'foot' | 'swing';
export type Pose = Readonly<{
  hip: readonly [number, number];
  /** Lean from upright, forwards positive. */
  torso: number;
  head: number;
  armNear: readonly [number, number];
  armFar: readonly [number, number];
  legNear: readonly [number, number, number];
  legFar: readonly [number, number, number];
}>;

export type Clip = Readonly<{
  ms: number;
  /** The moment that best says which exercise this is, 0..1. */
  stillAt: number;
  times: readonly number[];
  /** Poses then their slopes, one row per key. */
  rows: readonly (readonly number[])[];
  slopes: readonly (readonly number[])[];
  arms: readonly [ArmMode, ArmMode];
  legs: readonly [LegMode, LegMode];
  /** Lying clips keep the shoulders still and let the hips travel. */
  rootAtShoulder: boolean;
  /** How far the head and free arms trail the body, as a share of the cycle. */
  trail: number;
  /** Degrees on screen for each hand; null follows the forearm. */
  hands: readonly [number | null, number | null];
  /** Walking on the spot: distance the floor travels in one cycle. 0 for everything else. */
  walk: number;
  breaths: number;
  /** How deep each breath looks; more when breathing is the only thing to see. */
  depth: number;
}>;

const row = (p: Pose): number[] => [...p.hip, p.torso, p.head, ...p.armNear, ...p.armFar, ...p.legNear, ...p.legFar];

type Options = Partial<Pick<Clip, 'arms' | 'legs' | 'rootAtShoulder' | 'trail' | 'hands' | 'walk' | 'breaths' | 'depth'>>;
type Key = readonly [at: number, change: Partial<Pose>];

/**
 * Turns keys into a smooth loop. Each key changes only what it names. Slopes are monotone: a hold really holds,
 * nothing overshoots into the floor, and keys in the middle of a movement are passed through without a stop.
 */
export function clip(ms: number, stillAt: number, start: Pose, keys: readonly Key[], options: Options = {}): Clip {
  const times = [0], rows = [row(start)];
  let now = start;
  for (const [at, change] of keys) {
    now = { ...now, ...change };
    times.push(at);
    rows.push(row(now));
  }
  if (times[times.length - 1] < 1) { times.push(1); rows.push(row(start)); }
  const last = rows.length - 1;
  const rate = (i: number, c: number) => (rows[i + 1][c] - rows[i][c]) / (times[i + 1] - times[i]);
  const slopes = rows.map((_, i) => rows[0].map((__, c) => {
    const before = i === 0 ? last - 1 : i - 1, after = i === last ? 0 : i;
    const a = rate(before, c), b = rate(after, c);
    if (a * b <= 0) return 0;
    const ha = times[before + 1] - times[before], hb = times[after + 1] - times[after];
    const wa = 2 * hb + ha, wb = hb + 2 * ha;
    return (wa + wb) / (wa / a + wb / b);
  }));
  return {
    ms, stillAt, times, rows, slopes, arms: ['swing', 'swing'], legs: ['foot', 'foot'], rootAtShoulder: false, trail: 0.02,
    hands: [null, null], walk: 0, breaths: 1, depth: 1, ...options,
  };
}

const RAD = Math.PI / 180;

function channel(c: Clip, index: number, phase: number): number {
  'worklet';
  const p = phase - Math.floor(phase);
  let i = 0;
  while (i < c.times.length - 2 && p >= c.times[i + 1]) i += 1;
  const h = c.times[i + 1] - c.times[i];
  const u = (p - c.times[i]) / h, u2 = u * u, u3 = u2 * u;
  return c.rows[i][index] * (2 * u3 - 3 * u2 + 1) + c.slopes[i][index] * h * (u3 - 2 * u2 + u)
    + c.rows[i + 1][index] * (3 * u2 - 2 * u3) + c.slopes[i + 1][index] * h * (u3 - u2);
}

const ease = (v: number): number => {
  'worklet';
  const u = Math.min(1, Math.max(0, v));
  return u * u * (3 - 2 * u);
};

const STANCE = 0.62;
/** One foot of a slow walk: it lands on the heel, travels back with the floor, then peels off the ball. */
function step(phase: number, travel: number): [number, number, number] {
  'worklet';
  const u = phase - Math.floor(phase);
  const reach = (travel * STANCE) / 2;
  const land = -16, peel = 34;
  if (u < STANCE) {
    const pitch = u < 0.1 ? land * (1 - ease(u / 0.1)) : u > 0.42 ? peel * ease((u - 0.42) / (STANCE - 0.42) * 0.9) : 0;
    return [reach - travel * u, 0, pitch];
  }
  const s = (u - STANCE) / (1 - STANCE);
  return [-reach + 2 * reach * ease(s), 8 * Math.sin(Math.PI * s), peel * (1 - ease(s * 1.5)) + land * ease(s * 2 - 1)];
}

/** The pose at a moment, with loose parts trailing, so nothing starts and stops all at once. */
export function samplePose(c: Clip, phase: number): number[] {
  'worklet';
  const pose: number[] = [];
  for (let i = 0; i < N; i += 1) {
    const loose = i === 3 || (i >= 4 && i < 6 && c.arms[0] === 'swing') || (i >= 6 && i < 8 && c.arms[1] === 'swing');
    // Forearms trail a little more than upper arms.
    const lag = loose ? c.trail * (i === 5 || i === 7 ? 1.7 : 1) : 0;
    pose.push(channel(c, i, phase - lag));
  }
  if (c.walk) {
    const near = step(phase, c.walk), far = step(phase + 0.5, c.walk);
    for (let i = 0; i < 3; i += 1) { pose[8 + i] = near[i]; pose[11 + i] = far[i]; }
  }
  return pose;
}

export function mixPose(a: readonly number[], b: readonly number[], amount: number): number[] {
  'worklet';
  return a.map((v, i) => v + (b[i] - v) * amount);
}

/** Two bones from a to b. Returns the middle joint and both angles from straight down; `side` picks the bend. */
function reach(ax: number, ay: number, bx: number, by: number, first: number, second: number, side: 1 | -1): [number, number, number, number, number] {
  'worklet';
  const dx = bx - ax, dy = by - ay;
  const far = Math.max(0.001, Math.hypot(dx, dy));
  const d = Math.min(first + second - 0.05, Math.max(Math.abs(first - second) + 0.5, far));
  const ux = dx / far, uy = dy / far;
  const along = (first * first - second * second + d * d) / (2 * d);
  const off = Math.sqrt(Math.max(0, first * first - along * along)) * side;
  const mx = ax + ux * along - uy * off, my = ay + uy * along + ux * off;
  const ex = ax + ux * d, ey = ay + uy * d;
  return [mx, my, Math.atan2(mx - ax, ay - my) / RAD, Math.atan2(ex - mx, my - ey) / RAD, far - d];
}

/** Everything that moves. Each is solved to x, y (up), turn on screen, and a stretch along its own x. */
export const PARTS = [
  'upperArmFar', 'foreArmFar', 'handFar', 'thighFar', 'shinFar', 'shoeFar', 'bun', 'head', 'eye', 'seat', 'torso',
  'thigh', 'shin', 'shoe', 'upperArm', 'foreArm', 'hand',
] as const;
export type Part = (typeof PARTS)[number];
export const FIELDS = 4;
export const at = (part: Part): number => PARTS.indexOf(part) * FIELDS;

const EYE = [11.4, 28] as const;
const BUN = [-6.4, 43.6] as const;
const BUN_TILT = -24;
/** Far limbs sit a touch ahead, so there are always two of everything. */
const FAR_HIP = 1.6;
const FAR_SHOULDER = 2.4;

/** Pose to parts. `bob` tips the bun, `breath` fills the jumper, `blink` closes the eye (0 open, 1 shut). */
export function solve(pose: readonly number[], c: Clip, bob = 0, breath = 0, blink = 0): number[] {
  'worklet';
  const lean = pose[2] * RAD, sin = Math.sin(lean), cos = Math.cos(lean);
  let hipX = pose[0], hipY = pose[1];
  if (c.rootAtShoulder) { hipX -= bone.torso * sin; hipY -= bone.torso * cos; }
  const shX = hipX + bone.torso * sin, shY = hipY + bone.torso * cos;

  const arm = (mode: ArmMode, a: number, b: number, offset: number, turn: number | null): number[] => {
    const sx = shX + offset * cos, sy = shY - offset * sin;
    let upper = a, lower = b, ex = sx + bone.upperArm * Math.sin(a * RAD), ey = sy - bone.upperArm * Math.cos(a * RAD);
    if (mode !== 'swing') {
      const hx = mode === 'at' ? a : hipX + a * cos + b * sin, hy = mode === 'at' ? b : hipY - a * sin + b * cos;
      const r = reach(sx, sy, hx, hy, bone.upperArm, bone.foreArm, -1);
      ex = r[0]; ey = r[1]; upper = r[2]; lower = r[3];
    }
    return [sx, sy, -upper, 1, ex, ey, -lower, 1,
      ex + bone.foreArm * Math.sin(lower * RAD), ey - bone.foreArm * Math.cos(lower * RAD), turn === null ? -lower : turn, 1];
  };
  const leg = (mode: LegMode, a: number, b: number, d: number, offset: number): number[] => {
    const hx = hipX + offset;
    if (mode === 'swing') {
      const kx = hx + bone.thigh * Math.sin(a * RAD), ky = hipY - bone.thigh * Math.cos(a * RAD);
      return [hx, hipY, -a, 1, kx, ky, -b, 1, kx + bone.shin * Math.sin(b * RAD), ky - bone.shin * Math.cos(b * RAD), d - b, 1];
    }
    const px = d >= 0 ? foot.ballX : foot.heelX, py = d >= 0 ? foot.ballY : foot.heelY;
    const s = Math.sin(d * RAD), k = Math.cos(d * RAD), rx = -px, ry = foot.ankle - py;
    const ankleX = a + px + rx * k + ry * s, ankleY = b + py - rx * s + ry * k;
    const r = reach(hx, hipY, ankleX, ankleY, bone.thigh, bone.shin, 1);
    return [hx, hipY, -r[2], 1, r[0], r[1], -r[3], 1, ankleX, ankleY, d, 1];
  };

  const tilt = pose[3] * RAD, hs = Math.sin(tilt), hc = Math.cos(tilt);
  const armFar = arm(c.arms[1], pose[6], pose[7], FAR_SHOULDER, c.hands[1]);
  const legFar = leg(c.legs[1], pose[11], pose[12], pose[13], FAR_HIP);
  const armNear = arm(c.arms[0], pose[4], pose[5], 0, c.hands[0]);
  const legNear = leg(c.legs[0], pose[8], pose[9], pose[10], 0);
  return [
    ...armFar, ...legFar,
    shX + BUN[0] * hc + BUN[1] * hs, shY - BUN[0] * hs + BUN[1] * hc, pose[3] + BUN_TILT + bob, 1,
    shX, shY, pose[3], 1,
    shX + EYE[0] * hc + EYE[1] * hs, shY - EYE[0] * hs + EYE[1] * hc, pose[3], 1 - blink * 0.85,
    hipX, hipY, pose[2], 1,
    hipX, hipY, pose[2], 1 + breath * c.depth * 0.022,
    ...legNear, ...armNear,
  ];
}

/** How far a hand or foot falls short of where a pose asks it to be. For checking the drawings, not for drawing them. */
export function shortfall(pose: readonly number[], c: Clip): number[] {
  const solved = solve(pose, c);
  const gap = (part: Part, x: number, y: number) => Math.hypot(solved[at(part)] - x, solved[at(part) + 1] - y);
  const lean = pose[2] * RAD, hip = at('torso');
  const goal = (mode: ArmMode, a: number, b: number): [number, number] => (mode === 'at' ? [a, b]
    : [solved[hip] + a * Math.cos(lean) + b * Math.sin(lean), solved[hip + 1] - a * Math.sin(lean) + b * Math.cos(lean)]);
  const legGap = (shin: Part, shoe: Part) => {
    const turn = -solved[at(shin) + 2] * RAD;
    return gap(shoe, solved[at(shin)] + bone.shin * Math.sin(turn), solved[at(shin) + 1] - bone.shin * Math.cos(turn));
  };
  return [
    c.arms[0] === 'swing' ? 0 : gap('hand', ...goal(c.arms[0], pose[4], pose[5])),
    c.arms[1] === 'swing' ? 0 : gap('handFar', ...goal(c.arms[1], pose[6], pose[7])),
    legGap('shin', 'shoe'), legGap('shinFar', 'shoeFar'),
  ];
}

/** Things she holds, appended after the parts: load near, load far, tether near, tether far, tail near, tail far. */
export const HELD = PARTS.length;
const HAND = PARTS.indexOf('hand') * FIELDS, HAND_FAR = PARTS.indexOf('handFar') * FIELDS;
const SHOE = PARTS.indexOf('shoe') * FIELDS, SHOE_FAR = PARTS.indexOf('shoeFar') * FIELDS, TRUNK = PARTS.indexOf('torso') * FIELDS;
/** Where the band leaves the shoe, in the shoe's own space. */
const LOOP = [9.4, 0] as const;

export function solveHeld(f: readonly number[], upright: boolean, tetherLength: number): number[] {
  'worklet';
  const lean = f[TRUNK + 2] * RAD;
  // Held close, the weight stands upright against the chest just below the hands.
  const load = upright
    ? [f[HAND] + 2 - 4 * Math.sin(lean), f[HAND + 1] - 10, f[TRUNK + 2] * 0.4 + 90, 1]
    : [f[HAND], f[HAND + 1], 0, 1];
  const pull = (shoe: number, hand: number): number[] => {
    const r = f[shoe + 2] * RAD;
    const x = f[shoe] + LOOP[0] * Math.cos(r) - LOOP[1] * Math.sin(r), y = f[shoe + 1] - LOOP[0] * Math.sin(r) - LOOP[1] * Math.cos(r);
    const dx = f[hand] - x, dy = f[hand + 1] - y;
    return [(x + f[hand]) / 2, (y + f[hand + 1]) / 2, -Math.atan2(dy, dx) / RAD, Math.hypot(dx, dy) / tetherLength];
  };
  return [
    ...load, f[HAND_FAR], f[HAND_FAR + 1], 0, 1, ...pull(SHOE, HAND), ...pull(SHOE_FAR, HAND_FAR),
    f[HAND], f[HAND + 1], 0, 1, f[HAND_FAR], f[HAND_FAR + 1], 0, 1,
  ];
}
