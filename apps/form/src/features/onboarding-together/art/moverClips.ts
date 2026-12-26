// Movement data for the exercise figure, plus the pure functions that turn a moment of a loop into joint angles.
// Keyframes say where the hips, feet and hands are and how the spine leans; the solver bends knees and elbows to
// match. That is what keeps planted feet planted and hands on the wall, the chair or the weight.
// Figure units, x to the right (the way the person faces), h = height above the floor. Angles are clockwise degrees.
import { bone, box, depth } from './mover.tokens';

export type MoveFigure = 'sit-to-stand' | 'goblet-squat' | 'wall-press' | 'counter-press' | 'floor-press' | 'band-press'
  | 'machine-press' | 'row' | 'band-row' | 'machine-row' | 'squeeze' | 'hinge' | 'deadlift' | 'bridge' | 'march' | 'carry'
  | 'calf-raise' | 'bird-dog' | 'knee-lift';

type Foot = readonly [ballX: number, ballH: number, pitch: number];
/** Without an angle the hand follows the forearm. */
type Hand = readonly [x: number, h: number, angle?: number];
export type Pose = Readonly<{
  /** Hip joint, or the shoulder joint when the clip is anchored there. */
  root: readonly [x: number, h: number];
  lean: number; bend?: number; head?: number;
  /** Shoulder blades: forward positive, squeezed back negative. */
  blade?: number;
  near: Foot; far: Foot; nearHand: Hand; farHand: Hand;
}>;

export type Held = 'none' | 'dumbbells' | 'dumbbell' | 'goblet' | 'kettlebell' | 'handle';
export type Clip = Readonly<{
  figure: MoveFigure;
  /** Loop length in seconds. */
  seconds: number;
  times: readonly number[];
  keys: readonly (readonly number[])[];
  slopes: readonly (readonly number[])[];
  /** The moment to hold when nothing moves, and the other end of the movement. */
  still: number; other: number;
  fromShoulder: boolean; nearFlat: boolean; farFlat: boolean;
  held: Held;
  walks: boolean;
}>;

const rad = Math.PI / 180;

function flat(ankleX: number): Foot { return [ankleX + bone.toe, 0, 0]; }
/** A foot given by its ankle, for feet off the floor. Pitch lifts the heel. */
function foot(ankleX: number, ankleH: number, pitch: number): Foot {
  const s = Math.sin(pitch * rad), c = Math.cos(pitch * rad);
  return [ankleX + bone.toe * c - bone.ankle * s, ankleH - (bone.toe * s + bone.ankle * c), pitch];
}
function ankleOf(f: Foot): [number, number] {
  const s = Math.sin(f[2] * rad), c = Math.cos(f[2] * rad);
  return [f[0] - bone.toe * c + bone.ankle * s, f[1] + bone.toe * s + bone.ankle * c];
}
/** Hips on one straight line with the heels, for presses against a wall or counter and for calf raises. */
function plank(f: Foot, lean: number, length: number = bone.thigh + bone.shin - 0.3): [number, number] {
  const [x, h] = ankleOf(f);
  return [x + length * Math.sin(lean * rad), h + length * Math.cos(lean * rad)];
}

function pack(p: Pose): number[] {
  return [
    p.root[0], p.root[1], p.lean, p.bend ?? 0, p.head ?? p.lean * 0.6, p.blade ?? 0,
    ...p.near, ...p.far,
    p.nearHand[0], p.nearHand[1], p.nearHand[2] ?? 0, p.farHand[0], p.farHand[1], p.farHand[2] ?? 0,
  ];
}

type Plan = {
  figure: MoveFigure; keys: readonly (readonly [seconds: number, pose: Pose])[]; still: number; other: number;
  fromShoulder?: boolean; held?: Held; walks?: boolean;
};

/** Seconds are the time from this key to the next one; the last key leads back to the first. */
function clip({ figure, keys, still, other, fromShoulder = false, held = 'none', walks = false }: Plan): Clip {
  const seconds = keys.reduce((sum, [s]) => sum + s, 0);
  const times: number[] = [0];
  for (const [s] of keys) times.push(times[times.length - 1] + s / seconds);
  times[times.length - 1] = 1;
  const packed = keys.map(([, pose]) => pack(pose));
  packed.push(packed[0]);
  const n = keys.length;
  // Monotone cubic slopes: smooth through the middle keys, exactly still wherever two keys hold.
  const slopes = packed.map((_, k) => packed[0].map((__, ch) => {
    const i = k % n, before = (i + n - 1) % n;
    const h0 = times[before + 1] - times[before], h1 = times[i + 1] - times[i];
    const d0 = (packed[before + 1][ch] - packed[before][ch]) / h0, d1 = (packed[i + 1][ch] - packed[i][ch]) / h1;
    if (d0 * d1 <= 0) return 0;
    const w0 = 2 * h1 + h0, w1 = h1 + 2 * h0;
    return (w0 + w1) / (w0 / d0 + w1 / d1);
  }));
  const first = keys[0][1];
  return {
    figure, seconds, times, keys: packed, slopes, still: times[still], other: times[other], fromShoulder, held, walks,
    nearFlat: first.nearHand[2] !== undefined, farFlat: first.farHand[2] !== undefined,
  };
}

// ---- The movements ----

const standHip = bone.ankle + bone.thigh + bone.shin - 0.25;

const sit: Pose = { root: [94, 55], lean: 3, head: 0, near: flat(130), far: flat(132), nearHand: [128, 68], farHand: [131, 68] };
const sitLean: Pose = { root: [99, 57], lean: 40, bend: 2, head: 18, near: flat(130), far: flat(132), nearHand: [170, 90], farHand: [172, 92] };
const sitRise: Pose = { root: [115, 75], lean: 28, head: 10, near: flat(130), far: flat(132), nearHand: [168, 104], farHand: [170, 106] };
const sitUp: Pose = { root: [129.5, standHip], lean: 0, head: 0, near: flat(130), far: flat(132), nearHand: [135, 87.6], farHand: [140, 88.6] };

const gobletUp: Pose = { root: [117, standHip], lean: 1, near: flat(118), far: flat(121), nearHand: [141, 134.5, -150], farHand: [142, 134.5, -150] };
const gobletDown: Pose = { root: [91, 49], lean: 29, bend: -5, head: 6, near: flat(118), far: flat(121), nearHand: [138, 88, -142], farHand: [139, 88, -142] };

const wallHands = { nearHand: [173.6, 124, -176] as Hand, farHand: [173.6, 128, -176] as Hand };
const wallOut: Pose = { ...wallHands, near: flat(97), far: flat(100), root: plank(flat(97), 14), lean: 14, head: 9 };
const wallIn: Pose = { ...wallOut, root: plank(flat(97), 21), lean: 21, head: 15 };

const counterHands = { nearHand: [170, 91, -92] as Hand, farHand: [172, 91, -92] as Hand };
const counterFoot = (pitch: number): { near: Foot; far: Foot } => ({ near: [72, 0, pitch], far: [75, 0, pitch] });
const counterOut: Pose = { ...counterHands, ...counterFoot(14), root: plank([72, 0, 14], 31), lean: 31, head: 24, blade: 1 };
const counterIn: Pose = { ...counterHands, ...counterFoot(24), root: plank([72, 0, 24], 41), lean: 41, head: 34, blade: -2 };

const lieLegs = { near: flat(182), far: flat(185) };
const floorDown: Pose = { root: [140, 14], lean: -90, head: -88, ...lieLegs, nearHand: [111, 41], farHand: [115, 41] };
const floorUp: Pose = { ...floorDown, nearHand: [93, 69], farHand: [97, 69], blade: 2 };

const step = { near: flat(100), far: flat(126) };
const bandIn: Pose = { root: [112, standHip - 2.4], lean: 4, ...step, nearHand: [139, 123.5], farHand: [142, 123.5], blade: -2 };
const bandOut: Pose = { ...bandIn, nearHand: [171, 132.5], farHand: [174, 132.5], blade: 3 };

const seat = { near: flat(134), far: flat(138) };
const chestIn: Pose = { root: [97, 57], lean: -6, head: 0, ...seat, nearHand: [122, 98], farHand: [124, 98], blade: -3 };
const chestOut: Pose = { ...chestIn, nearHand: [147, 101], farHand: [149, 101], blade: 2 };

const rowBase = { root: [86, 80] as const, lean: 72, bend: -3, head: 58, near: flat(80), far: flat(108), farHand: [155.6, 50.8, -90] as Hand };
const rowDown: Pose = { ...rowBase, nearHand: [130, 44], blade: 3 };
const rowUp: Pose = { ...rowBase, nearHand: [112, 61], blade: -3 };

const pullOut: Pose = { root: [96, standHip - 3], lean: 2, head: 0, near: flat(88), far: flat(108), nearHand: [149, 119], farHand: [152, 119], blade: 4 };
const pullIn: Pose = { ...pullOut, lean: -2, nearHand: [113, 112], farHand: [116, 112], blade: -5 };

const cableFeet = { near: foot(140, 27, -58), far: foot(143, 27, -58) };
const cableOut: Pose = { root: [76, 44], lean: 9, head: 4, ...cableFeet, nearHand: [136, 82], farHand: [139, 82], blade: 5 };
const cableIn: Pose = { ...cableOut, lean: -4, head: 0, nearHand: [97, 75], farHand: [100, 75], blade: -5 };

const squeezeOut: Pose = { root: [117, standHip], lean: 0, bend: 4, head: 3, near: flat(118), far: flat(121), nearHand: [147, 115.5], farHand: [150, 115.5], blade: 5 };
const squeezeIn: Pose = { ...squeezeOut, bend: -5, head: -1, nearHand: [122, 116.5], farHand: [126, 116.5], blade: -6 };

const hingeFeet = { near: flat(116), far: flat(119) };
const hingeUp: Pose = { root: [115.5, standHip], lean: 0, head: 0, ...hingeFeet, nearHand: [124, 98.5], farHand: [128, 98.5] };
const hingeDown: Pose = { root: [89, 83.5], lean: 66, bend: -4, head: 52, ...hingeFeet, nearHand: [103, 79.5], farHand: [107, 79.5] };
const deadUp: Pose = { root: [115.5, standHip], lean: 0, head: 0, ...hingeFeet, nearHand: [122, 86.1], farHand: [126, 87.5] };
const deadMid: Pose = { root: [102, 87.5], lean: 33, bend: -2, head: 24, ...hingeFeet, nearHand: [130, 75], farHand: [134, 76] };
const deadDown: Pose = { root: [89, 79.5], lean: 66, bend: -4, head: 54, ...hingeFeet, nearHand: [132, 46], farHand: [136, 47] };

const bridgeLegs = { near: flat(168), far: flat(171), nearHand: [140, 6, -88] as Hand, farHand: [141, 6, -88] as Hand };
const bridgeDown: Pose = { root: [86, 15], lean: -91, head: -90, ...bridgeLegs };
const bridgeUp: Pose = { root: [86, 15], lean: -119, bend: 9, head: -90, ...bridgeLegs };

const tall = { root: [115.5, standHip] as const, lean: 0, head: 0, near: flat(116), far: flat(119) };
const marchLow: Pose = { ...tall, nearHand: [119, 87.5], farHand: [122, 87.5] };
const marchNear: Pose = { ...tall, near: foot(147, 50, 12), nearHand: [100, 91.5], farHand: [142, 98.5] };
const marchFar: Pose = { ...tall, far: foot(150, 50, 12), nearHand: [139, 98.5], farHand: [101, 91.5] };

const beside = [146, 101, -80] as Hand;
const liftLow: Pose = { ...tall, nearHand: [119, 87.5], farHand: beside };
const liftHigh: Pose = { ...tall, near: foot(149, 57, 8), nearHand: [119, 87.5], farHand: beside };

const heels = (pitch: number): Pose => ({
  root: plank([121, 0, pitch], 1.5 + pitch * 0.08), lean: 1.5 + pitch * 0.08, head: 0, near: [121, 0, pitch], far: [124, 0, pitch], nearHand: [142, 102, -84], farHand: [145, 102, -84],
});

const fours = { root: [98, 49] as const, lean: 86, bend: -2, head: 106 };
const kneeN = foot(60, 8, 172), kneeF = foot(63, 8, 172);
const palmN = [151, 5, -88] as Hand, palmF = [154, 5, -88] as Hand;
const slid = foot(27, 20, 138), lifted = foot(20, 55, 118);
const along = [189, 25, -70] as Hand;
const dogRest: Pose = { ...fours, near: kneeN, far: kneeF, nearHand: palmN, farHand: palmF };
/** The near arm and the far leg first, so the whole arm shows and the face stays clear. */
const dogOneSlide: Pose = { ...dogRest, far: slid, nearHand: along };
const dogOne: Pose = { ...dogRest, far: lifted, nearHand: [197.6, 75, -110] };
/** The far arm shows above the head because the chin tucks a little. */
const dogTwoSlide: Pose = { ...dogRest, head: 118, near: slid, farHand: along };
const dogTwo: Pose = { ...dogRest, head: 124, near: lifted, farHand: [194.6, 79.6, -112] };

/** Eight moments of one foot in a walk: down on the heel, back with the floor, up on the ball, then through. */
const tread: readonly Foot[] = [
  foot(138, 9.8, -16), flat(128), flat(117.5), [121, 0, 9], [110.5, 0, 30], foot(98, 24, 40), foot(114, 18, 16), foot(131, 13, -8),
];
const swing = [140, 135, 123, 111, 105, 110, 122, 134] as const;
const stride = (k: number): Pose => ({
  root: [117, standHip - [1.6, 1, 0.1, 0.5][k % 4]], lean: 2, head: 0, near: tread[k], far: tread[(k + 4) % 8],
  nearHand: [120 + [1, 0.6, 0, -0.6, -1, -0.6, 0, 0.6][k], 86.5], farHand: [swing[k], 87.5 + Math.abs(swing[k] - 122) * 0.24],
});

export const moverClips: Readonly<Record<MoveFigure, Clip>> = {
  'sit-to-stand': clip({ figure: 'sit-to-stand', still: 2, other: 0, keys: [[0.5, sit], [0.75, sitLean], [0.8, sitUp], [0.6, sitUp], [0.9, sitRise], [0.55, sit]] }),
  'goblet-squat': clip({ figure: 'goblet-squat', held: 'goblet', still: 1, other: 0, keys: [[1.5, gobletUp], [0.45, gobletDown], [1.2, gobletDown], [0.45, gobletUp]] }),
  'wall-press': clip({ figure: 'wall-press', still: 1, other: 0, keys: [[1.4, wallOut], [0.4, wallIn], [1.1, wallIn], [0.5, wallOut]] }),
  'counter-press': clip({ figure: 'counter-press', still: 1, other: 0, keys: [[1.4, counterOut], [0.4, counterIn], [1.1, counterIn], [0.5, counterOut]] }),
  'floor-press': clip({ figure: 'floor-press', held: 'dumbbells', still: 1, other: 0, keys: [[1.2, floorDown], [0.5, floorUp], [1.4, floorUp], [0.45, floorDown]] }),
  'band-press': clip({ figure: 'band-press', still: 1, other: 0, keys: [[1.2, bandIn], [0.5, bandOut], [1.4, bandOut], [0.45, bandIn]] }),
  'machine-press': clip({ figure: 'machine-press', held: 'handle', still: 1, other: 0, keys: [[1.2, chestIn], [0.5, chestOut], [1.4, chestOut], [0.45, chestIn]] }),
  row: clip({ figure: 'row', held: 'dumbbell', still: 1, other: 0, keys: [[1.2, rowDown], [0.5, rowUp], [1.4, rowUp], [0.45, rowDown]] }),
  'band-row': clip({ figure: 'band-row', still: 1, other: 0, keys: [[1.2, pullOut], [0.5, pullIn], [1.4, pullIn], [0.45, pullOut]] }),
  'machine-row': clip({ figure: 'machine-row', held: 'handle', still: 1, other: 0, keys: [[1.2, cableOut], [0.5, cableIn], [1.4, cableIn], [0.45, cableOut]] }),
  squeeze: clip({ figure: 'squeeze', still: 1, other: 0, keys: [[1.2, squeezeOut], [0.8, squeezeIn], [1.2, squeezeIn], [0.4, squeezeOut]] }),
  hinge: clip({ figure: 'hinge', still: 1, other: 0, keys: [[1.5, hingeUp], [0.45, hingeDown], [1.3, hingeDown], [0.45, hingeUp]] }),
  deadlift: clip({ figure: 'deadlift', held: 'dumbbells', still: 2, other: 0, keys: [[0.75, deadUp], [0.8, deadMid], [0.45, deadDown], [0.7, deadDown], [0.65, deadMid], [0.5, deadUp]] }),
  bridge: clip({ figure: 'bridge', fromShoulder: true, still: 1, other: 0, keys: [[1.3, bridgeDown], [0.7, bridgeUp], [1.4, bridgeUp], [0.45, bridgeDown]] }),
  march: clip({ figure: 'march', still: 1, other: 0, keys: [[0.7, marchLow], [0.25, marchNear], [0.7, marchNear], [0.7, marchLow], [0.25, marchFar], [0.7, marchFar]] }),
  carry: clip({ figure: 'carry', held: 'kettlebell', walks: true, still: 0, other: 4, keys: [0, 1, 2, 3, 4, 5, 6, 7].map((k) => [0.31, stride(k)] as const) }),
  'calf-raise': clip({ figure: 'calf-raise', still: 1, other: 0, keys: [[1.2, heels(0)], [0.6, heels(32)], [1.4, heels(32)], [0.5, heels(0)]] }),
  'bird-dog': clip({ figure: 'bird-dog', still: 2, other: 0, keys: [
    [0.6, dogRest], [0.7, dogOneSlide], [0.9, dogOne], [0.6, dogOne], [0.6, dogOneSlide], [0.3, dogRest],
    [0.6, dogRest], [0.7, dogTwoSlide], [0.9, dogTwo], [0.6, dogTwo], [0.6, dogTwoSlide], [0.3, dogRest],
  ] }),
  'knee-lift': clip({ figure: 'knee-lift', still: 1, other: 0, keys: [[1.2, liftLow], [0.8, liftHigh], [1.2, liftHigh], [0.5, liftLow]] }),
};
/** Empty space above the low movements, in figure units, left out so the picture is no taller than it needs to be. */
export const headroom: Readonly<Partial<Record<MoveFigure, number>>> = { 'floor-press': 92, bridge: 98, 'bird-dog': 92, row: 60 };
export const moveFigures = Object.keys(moverClips) as MoveFigure[];

// ---- Three quiet poses for the small pictures about getting down to the floor. ----

const onMat: Pose = { root: [92, 17], lean: -14, bend: 4, head: 2, near: flat(150), far: foot(163, 11, -62), nearHand: [127, 50], farHand: [66, 8] };
const oneKnee: Pose = { root: [94, 50], lean: 9, head: 4, near: foot(56, 9, 172), far: flat(126), nearHand: [146, 99, -82], farHand: [118, 62, -60] };
const beChair: Pose = { ...tall, nearHand: [146, 101, -80], farHand: [128, 88, -20] };
const picture = (pose: Pose, nearFlat: boolean): readonly number[] =>
  solvePose({ ...moverClips['knee-lift'], nearFlat, farFlat: nearFlat }, pack(pose));
export const quietPoses = { mat: () => picture(onMat, false), knee: () => picture(oneKnee, true), stand: () => picture(beChair, true) } as const;

// ---- Sampling and solving. Worklets, so the UI thread can run them on every frame. ----

/** The pose channels at a moment of the loop, 0 to 1. */
export function samplePose(c: Clip, phase: number): number[] {
  'worklet';
  const p = phase - Math.floor(phase);
  let k = 0;
  while (k < c.times.length - 2 && p >= c.times[k + 1]) k += 1;
  const h = c.times[k + 1] - c.times[k];
  const t = (p - c.times[k]) / h, t2 = t * t, t3 = t2 * t;
  const a = 2 * t3 - 3 * t2 + 1, b = (t3 - 2 * t2 + t) * h, d = 3 * t2 - 2 * t3, e = (t3 - t2) * h;
  const from = c.keys[k], to = c.keys[k + 1], s0 = c.slopes[k], s1 = c.slopes[k + 1];
  const out: number[] = [];
  for (let i = 0; i < from.length; i += 1) out.push(a * from[i] + b * s0[i] + d * to[i] + e * s1[i]);
  return out;
}

/** Rotation of a segment that points down at rest, clockwise degrees. */
function turn(dx: number, dy: number): number {
  'worklet';
  return Math.atan2(-dx, dy) * 180 / Math.PI;
}

/** Two bones from a root to a target. side 1 bends to the back (elbows), -1 to the front (knees). */
function reach(x: number, y: number, tx: number, ty: number, l1: number, l2: number, side: number): number[] {
  'worklet';
  const dx = tx - x, dy = ty - y;
  const raw = Math.sqrt(dx * dx + dy * dy) || 0.001;
  const d = Math.max(Math.abs(l1 - l2) + 0.01, Math.min(raw, l1 + l2 - 0.01));
  const ux = dx / raw, uy = dy / raw;
  const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const out = Math.sqrt(Math.max(0, l1 * l1 - along * along)) * side;
  const mx = x + ux * along - uy * out, my = y + uy * along + ux * out;
  const ex = x + ux * d, ey = y + uy * d;
  return [mx, my, turn(mx - x, my - y), turn(ex - mx, ey - my), ex, ey];
}

export const PARTS = [
  'farUpper', 'farFore', 'farHand', 'farThigh', 'farShin', 'farShoe', 'neck', 'pelvis', 'chest', 'head',
  'nearThigh', 'nearShin', 'nearShoe', 'nearUpper', 'nearFore', 'nearHand', 'nearGrip', 'farGrip', 'back', 'shade',
] as const;
export type PartName = (typeof PARTS)[number];

/** Pivot x, pivot y (box units, y down) and rotation for each entry of PARTS, one after the other. */
export function solvePose(c: Clip, v: readonly number[]): number[] {
  'worklet';
  const g = box.ground, r = Math.PI / 180;
  const lean = v[2], chest = v[2] + v[3];
  const sl = Math.sin(lean * r), cl = Math.cos(lean * r), sc = Math.sin(chest * r), cc = Math.cos(chest * r);
  let hx = v[0], hy = g - v[1];
  if (c.fromShoulder) {
    hx -= bone.waist * sl + bone.chest * sc;
    hy += bone.waist * cl + bone.chest * cc;
  }
  const wx = hx + bone.waist * sl, wy = hy - bone.waist * cl;
  const bx = wx + bone.chest * sc, by = wy - bone.chest * cc;
  // A hand that holds on to something keeps its own shoulder still.
  const farBlade = c.farFlat && !c.nearFlat ? 0 : v[5];
  const nx = wx + bone.neck * sc + cc, ny = wy - bone.neck * cc + sc;
  const mid = (chest + v[4]) / 2;
  const kx = nx + bone.skull * Math.sin(mid * r), ky = ny - bone.skull * Math.cos(mid * r);

  const leg = (fx: number, fh: number, pitch: number, ox: number, oy: number): number[] => {
    const s = Math.sin(pitch * r), k = Math.cos(pitch * r);
    const ax = fx - bone.toe * k + bone.ankle * s, ay = g - fh - bone.toe * s - bone.ankle * k;
    const q = reach(hx + ox, hy - oy, ax + ox, ay - oy, bone.thigh, bone.shin, -1);
    return [hx + ox, hy - oy, q[2], q[0], q[1], q[3], q[4], q[5], pitch];
  };
  const arm = (tx: number, th: number, angle: number, flatHand: boolean, oy: number, blade: number): number[] => {
    const sx = bx + blade * cc, y0 = by + blade * sc - oy;
    const px = tx, py = g - th - oy;
    if (flatHand) {
      const wx2 = px + bone.palm * Math.sin(angle * r), wy2 = py - bone.palm * Math.cos(angle * r);
      const q = reach(sx, y0, wx2, wy2, bone.upper, bone.fore, 1);
      return [sx, y0, q[2], q[0], q[1], q[3], q[4], q[5], angle, px, py, angle];
    }
    const q = reach(sx, y0, px, py, bone.upper, bone.fore + bone.palm, 1);
    const f = bone.fore / (bone.fore + bone.palm);
    return [sx, y0, q[2], q[0], q[1], q[3], q[0] + (q[4] - q[0]) * f, q[1] + (q[5] - q[1]) * f, q[3], q[4], q[5], q[3]];
  };
  const ln = leg(v[6], v[7], v[8], 0, 0), lf = leg(v[9], v[10], v[11], depth.legX, depth.leg);
  const an = arm(v[12], v[13], v[14], c.nearFlat, 0, v[5]), af = arm(v[15], v[16], v[17], c.farFlat, depth.arm, farBlade);
  return [
    af[0], af[1], af[2], af[3], af[4], af[5], af[6], af[7], af[8],
    lf[0], lf[1], lf[2], lf[3], lf[4], lf[5], lf[6], lf[7], lf[8],
    nx, ny, mid, hx, hy, lean, wx, wy, chest, kx, ky, v[4],
    ln[0], ln[1], ln[2], ln[3], ln[4], ln[5], ln[6], ln[7], ln[8],
    an[0], an[1], an[2], an[3], an[4], an[5], an[6], an[7], an[8],
    an[9], an[10], an[11], af[9], af[10], af[11],
    wx + 10 * sc - 15 * cc, wy - 10 * cc - 15 * sc, chest,
    (hx + kx) / 2, g, 0,
  ];
}
