// The movements, written the way a coach would: where the feet stay, where the hips go, how far the body
// leans and where the hands are. A few key poses per movement; everything between is worked out here.
import { BODY, GRIP, P, POSE_SIZE, SPACE, type Rules } from './body';

export type MoveId = 'chair-stand' | 'squat' | 'hinge' | 'floor-press' | 'counter-push' | 'row' | 'band-row'
  | 'overhead-press' | 'bridge' | 'step-up' | 'calf' | 'carry' | 'dead-bug' | 'warm-up' | 'march';
export type MoveTool = 'none' | 'dumbbell' | 'kettlebell' | 'band';
export type SceneId = 'none' | 'chair' | 'chair-back' | 'counter' | 'bench' | 'step' | 'post' | 'mat'
  | 'park-bench' | 'railing' | 'wall' | 'flat-bench' | 'stone-step';
/** Two people show the movements; 'b' is a generation older. */
export type PersonId = 'a' | 'b';

export const MOVE_IDS: readonly MoveId[] = ['chair-stand', 'squat', 'hinge', 'floor-press', 'counter-push', 'row',
  'band-row', 'overhead-press', 'bridge', 'step-up', 'calf', 'carry', 'dead-bug', 'warm-up', 'march'];

type XY = readonly [number, number];
/** Ball of the foot x, y, then heel lift in degrees. `free` feet keep their toes in line with the sole. */
type Foot = readonly [number, number, number?, 'free'?];
type Key = Readonly<{
  /** Moment in the rep, 0 to 1. The first key is also the last. */
  at: number;
  root: XY;
  lean: number;
  curl?: number;
  head: number;
  near: Foot;
  far: Foot;
  hand: XY;
  farHand?: XY;
}>;
type Hold = Readonly<{ hand?: readonly XY[]; farHand?: readonly XY[]; space?: keyof typeof SPACE; grip: number }>;
type Move = Readonly<{
  keys: readonly Key[];
  /** Length of one rep. */
  ms: number;
  /** The most telling moment, used whenever the figure is not moving. */
  still: number;
  /** Part of the drawing that is shown: left, top, width, height. */
  frame: readonly [number, number, number, number];
  scene?: SceneId;
  lying?: boolean;
  space?: keyof typeof SPACE;
  farSpace?: keyof typeof SPACE;
  bandFrom?: XY;
  /** Where the fingers of a resting hand point, in degrees. */
  palm?: number;
  travel?: number;
  usual: MoveTool;
  holds?: Partial<Record<MoveTool, Hold>>;
}>;

const FLOOR = 229;
const FAR_FLOOR = 225;
const RAD = Math.PI / 180;

/** Ball-of-foot position for an ankle in the air. */
function inAir(ankleX: number, ankleY: number, pitch: number): Foot {
  const c = Math.cos(pitch * RAD);
  const s = Math.sin(pitch * RAD);
  return [ankleX - (BODY.ankleX * c - BODY.ankleY * s), ankleY - (BODY.ankleX * s + BODY.ankleY * c), pitch, 'free'];
}

/** A straight body leaning from planted toes. */
function plank(ball: XY, pitch: number, lean: number): { root: XY; lean: number } {
  const c = Math.cos(pitch * RAD);
  const s = Math.sin(pitch * RAD);
  const ankleX = ball[0] + BODY.ankleX * c - BODY.ankleY * s;
  const ankleY = ball[1] + BODY.ankleX * s + BODY.ankleY * c;
  const long = BODY.thigh + BODY.shank - 0.6;
  return { root: [ankleX + long * Math.sin(lean * RAD), ankleY - long * Math.cos(lean * RAD)], lean };
}

/** Same hand place at every key. */
const always = (hand: XY, count: number): XY[] => Array.from({ length: count }, () => hand);

/** Ordinary walking, sampled: one foot is on the floor at every moment and moves back with it. */
const WALK_TRAVEL = 84;
function walk(): Key[] {
  const samples = 32;
  const stand = 20 / samples;
  const landing = 2 / samples;
  const rising = 12 / samples;
  const front = 135;
  const back = front - WALK_TRAVEL * stand;
  const foot = (phase: number, floor: number): Foot => {
    const p = phase - Math.floor(phase);
    if (p < landing) return [front - WALK_TRAVEL * p, floor - 1.4 * (1 - p / landing), -14 * (1 - p / landing)];
    if (p <= stand) {
      const lift = Math.max(0, (p - rising) / (stand - rising));
      return [front - WALK_TRAVEL * p, floor, 38 * lift * lift];
    }
    const q = (p - stand) / (1 - stand);
    const e = q * q * (3 - 2 * q);
    return [back + (front - back) * e, floor - 1.4 * q - 13 * Math.sin(Math.PI * q), 38 - 52 * e, 'free'];
  };
  return Array.from({ length: samples }, (_, i): Key => {
    const at = i / samples;
    const sway = Math.cos(at * 2 * Math.PI);
    return {
      at,
      root: [109, 135 + 1.5 * Math.cos(at * 4 * Math.PI)],
      lean: 3,
      head: 1,
      near: foot(at, FLOOR),
      far: foot(at + 0.5, FAR_FLOOR),
      hand: [3 - 4 * sway, 58.4],
      farHand: [5 + 4 * sway, 57.6],
    };
  });
}

const STAND_NEAR: Foot = [133, FLOOR];
const STAND_FAR: Foot = [139, FAR_FLOOR];
const STAND: XY = [115.5, 130.5];
const PUSH_BALL: XY = [60, FLOOR];

const MOVES: Readonly<Record<MoveId, Move>> = {
  'chair-stand': {
    ms: 3600, still: 0.24, frame: [46, 38, 124, 198], scene: 'chair', space: 'shoulder', usual: 'none',
    keys: [
      { at: 0, root: [92, 177], lean: 2, head: 0, near: [150, FLOOR], far: [157, FAR_FLOOR], hand: [36, 38] },
      { at: 0.06, root: [92, 177], lean: 2, head: 0, near: [150, FLOOR], far: [157, FAR_FLOOR], hand: [36, 38] },
      { at: 0.24, root: [101, 169], lean: 38, curl: 2, head: 14, near: [150, FLOOR], far: [157, FAR_FLOOR], hand: [50, 20] },
      { at: 0.48, root: [131, 130.6], lean: 2, head: 0, near: [150, FLOOR], far: [157, FAR_FLOOR], hand: [8, 57] },
      { at: 0.56, root: [131, 130.6], lean: 2, head: 0, near: [150, FLOOR], far: [157, FAR_FLOOR], hand: [8, 57] },
      { at: 0.78, root: [103, 168], lean: 36, curl: 2, head: 14, near: [150, FLOOR], far: [157, FAR_FLOOR], hand: [50, 18] },
      { at: 0.96, root: [92, 177], lean: 2, head: 0, near: [150, FLOOR], far: [157, FAR_FLOOR], hand: [36, 38] },
    ],
    holds: {
      dumbbell: { hand: always([22, -4], 7), space: 'chest', grip: GRIP.gobletDumbbell },
      kettlebell: { hand: always([22, -3], 7), space: 'chest', grip: GRIP.gobletKettlebell },
    },
  },
  squat: {
    ms: 3400, still: 0.46, frame: [62, 38, 124, 198], space: 'shoulder', usual: 'none', bandFrom: [128, 226],
    keys: [
      { at: 0, root: STAND, lean: 2, head: 0, near: STAND_NEAR, far: STAND_FAR, hand: [12, 56] },
      { at: 0.06, root: STAND, lean: 2, head: 0, near: STAND_NEAR, far: STAND_FAR, hand: [12, 56] },
      { at: 0.44, root: [91, 183], lean: 37, curl: -1, head: 12, near: STAND_NEAR, far: STAND_FAR, hand: [57, -3], farHand: [58, -7] },
      { at: 0.54, root: [91, 183], lean: 37, curl: -1, head: 12, near: STAND_NEAR, far: STAND_FAR, hand: [57, -3], farHand: [58, -7] },
      { at: 0.92, root: STAND, lean: 2, head: 0, near: STAND_NEAR, far: STAND_FAR, hand: [12, 56] },
    ],
    holds: {
      dumbbell: { hand: always([22, -4], 5), space: 'chest', grip: GRIP.gobletDumbbell },
      kettlebell: { hand: always([22, -3], 5), space: 'chest', grip: GRIP.gobletKettlebell },
      band: { hand: always([17, 1], 5), space: 'chest', grip: GRIP.band },
    },
  },
  hinge: {
    ms: 3400, still: 0.46, frame: [52, 38, 124, 198], space: 'shoulder', usual: 'kettlebell', bandFrom: [128, 226],
    keys: [
      { at: 0, root: STAND, lean: 1, head: 0, near: STAND_NEAR, far: STAND_FAR, hand: [11, 57] },
      { at: 0.06, root: STAND, lean: 1, head: 0, near: STAND_NEAR, far: STAND_FAR, hand: [11, 57] },
      { at: 0.44, root: [84, 142], lean: 70, curl: -2, head: 44, near: STAND_NEAR, far: STAND_FAR, hand: [-2, 59] },
      { at: 0.54, root: [84, 142], lean: 70, curl: -2, head: 44, near: STAND_NEAR, far: STAND_FAR, hand: [-2, 59] },
      { at: 0.92, root: STAND, lean: 1, head: 0, near: STAND_NEAR, far: STAND_FAR, hand: [11, 57] },
    ],
    holds: {
      dumbbell: { grip: GRIP.dumbbells },
      kettlebell: { grip: GRIP.oneKettlebell },
      band: { grip: GRIP.band },
    },
  },
  'floor-press': {
    ms: 3400, still: 0.46, frame: [23, 132, 194, 107], scene: 'mat', lying: true, space: 'shoulder', usual: 'dumbbell', bandFrom: [86, 214],
    keys: [
      { at: 0, root: [80, 214.8], lean: -90, head: -86, near: [193, 228], far: [186, 225], hand: [27, -22], farHand: [31, -24] },
      { at: 0.08, root: [80, 214.8], lean: -90, head: -86, near: [193, 228], far: [186, 225], hand: [27, -22], farHand: [31, -24] },
      { at: 0.44, root: [80, 214.8], lean: -90, head: -86, near: [193, 228], far: [186, 225], hand: [1, -59], farHand: [7, -58] },
      { at: 0.54, root: [80, 214.8], lean: -90, head: -86, near: [193, 228], far: [186, 225], hand: [1, -59], farHand: [7, -58] },
      { at: 0.94, root: [80, 214.8], lean: -90, head: -86, near: [193, 228], far: [186, 225], hand: [27, -22], farHand: [31, -24] },
    ],
    holds: {
      dumbbell: { grip: GRIP.dumbbells },
      kettlebell: { grip: GRIP.kettlebell },
      band: { grip: GRIP.band },
    },
  },
  'counter-push': {
    ms: 3400, still: 0.46, frame: [28, 46, 204, 190], scene: 'counter', space: 'world', usual: 'none',
    keys: [
      { at: 0, ...plank(PUSH_BALL, 34, 34.6), head: 30, near: [60, FLOOR, 34], far: [61, FAR_FLOOR, 34], hand: [178, 125], farHand: [180, 123] },
      { at: 0.06, ...plank(PUSH_BALL, 34, 34.6), head: 30, near: [60, FLOOR, 34], far: [61, FAR_FLOOR, 34], hand: [178, 125], farHand: [180, 123] },
      { at: 0.44, ...plank(PUSH_BALL, 38, 45), head: 38, near: [60, FLOOR, 38], far: [61, FAR_FLOOR, 38], hand: [178, 125], farHand: [180, 123] },
      { at: 0.53, ...plank(PUSH_BALL, 38, 45), head: 38, near: [60, FLOOR, 38], far: [61, FAR_FLOOR, 38], hand: [178, 125], farHand: [180, 123] },
      { at: 0.92, ...plank(PUSH_BALL, 34, 34.6), head: 30, near: [60, FLOOR, 34], far: [61, FAR_FLOOR, 34], hand: [178, 125], farHand: [180, 123] },
    ],
  },
  row: {
    ms: 3200, still: 0.44, frame: [46, 56, 172, 180], scene: 'bench', space: 'shoulder', farSpace: 'world', palm: 6, usual: 'dumbbell', bandFrom: [122, 226],
    keys: [
      { at: 0, root: [92, 142], lean: 72, curl: -1, head: 52, near: [112, FLOOR], far: [134, FAR_FLOOR], hand: [1, 59], farHand: [160, 176] },
      { at: 0.07, root: [92, 142], lean: 72, curl: -1, head: 52, near: [112, FLOOR], far: [134, FAR_FLOOR], hand: [1, 59], farHand: [160, 176] },
      { at: 0.42, root: [92, 142], lean: 69, curl: -2, head: 50, near: [112, FLOOR], far: [134, FAR_FLOOR], hand: [-24, 18], farHand: [160, 176] },
      { at: 0.52, root: [92, 142], lean: 69, curl: -2, head: 50, near: [112, FLOOR], far: [134, FAR_FLOOR], hand: [-24, 18], farHand: [160, 176] },
      { at: 0.92, root: [92, 142], lean: 72, curl: -1, head: 52, near: [112, FLOOR], far: [134, FAR_FLOOR], hand: [1, 59], farHand: [160, 176] },
    ],
    holds: {
      dumbbell: { grip: GRIP.oneDumbbell },
      kettlebell: { grip: GRIP.oneKettlebell },
      band: { grip: GRIP.band },
    },
  },
  'band-row': {
    ms: 3200, still: 0.46, frame: [56, 38, 178, 198], scene: 'post', space: 'shoulder', usual: 'band', bandFrom: [212, 112],
    keys: [
      { at: 0, root: [94, 135], lean: 7, head: 2, near: [100, FLOOR], far: [126, FAR_FLOOR], hand: [57, 12], farHand: [57, 6] },
      { at: 0.07, root: [94, 135], lean: 7, head: 2, near: [100, FLOOR], far: [126, FAR_FLOOR], hand: [57, 12], farHand: [57, 6] },
      { at: 0.42, root: [92, 135], lean: -3, curl: -2, head: 0, near: [100, FLOOR], far: [126, FAR_FLOOR], hand: [8, 28], farHand: [16, 26] },
      { at: 0.54, root: [92, 135], lean: -3, curl: -2, head: 0, near: [100, FLOOR], far: [126, FAR_FLOOR], hand: [8, 28], farHand: [16, 26] },
      { at: 0.92, root: [94, 135], lean: 7, head: 2, near: [100, FLOOR], far: [126, FAR_FLOOR], hand: [57, 12], farHand: [57, 6] },
    ],
    holds: { none: { grip: GRIP.band }, dumbbell: { grip: GRIP.band }, kettlebell: { grip: GRIP.band }, band: { grip: GRIP.band } },
  },
  // The weights travel just ahead of the face, and only come back over the shoulders once they are above it.
  'overhead-press': {
    ms: 3400, still: 0.48, frame: [70, 6, 104, 230], space: 'shoulder', usual: 'dumbbell', bandFrom: [128, 226],
    keys: [
      { at: 0, root: STAND, lean: 0, head: 0, near: STAND_NEAR, far: STAND_FAR, hand: [33, 8], farHand: [37, 6] },
      { at: 0.06, root: STAND, lean: 0, head: 0, near: STAND_NEAR, far: STAND_FAR, hand: [33, 8], farHand: [37, 6] },
      { at: 0.22, root: STAND, lean: 0, head: 0, near: STAND_NEAR, far: STAND_FAR, hand: [43, -19], farHand: [46, -21] },
      { at: 0.31, root: STAND, lean: 0, head: 0, near: STAND_NEAR, far: STAND_FAR, hand: [35, -46], farHand: [38, -44] },
      { at: 0.44, root: STAND, lean: 1, head: 0, near: STAND_NEAR, far: STAND_FAR, hand: [-3, -59.5], farHand: [6, -59] },
      { at: 0.54, root: STAND, lean: 1, head: 0, near: STAND_NEAR, far: STAND_FAR, hand: [-3, -59.5], farHand: [6, -59] },
      { at: 0.68, root: STAND, lean: 0, head: 0, near: STAND_NEAR, far: STAND_FAR, hand: [35, -46], farHand: [38, -44] },
      { at: 0.78, root: STAND, lean: 0, head: 0, near: STAND_NEAR, far: STAND_FAR, hand: [43, -19], farHand: [46, -21] },
      { at: 0.94, root: STAND, lean: 0, head: 0, near: STAND_NEAR, far: STAND_FAR, hand: [33, 8], farHand: [37, 6] },
    ],
    holds: {
      dumbbell: { grip: GRIP.dumbbells },
      kettlebell: { grip: GRIP.kettlebell },
      band: { grip: GRIP.band },
    },
  },
  bridge: {
    ms: 3400, still: 0.46, frame: [23, 140, 194, 99], scene: 'mat', lying: true, space: 'world', usual: 'none',
    keys: [
      { at: 0, root: [80, 214.8], lean: -90, head: -88, near: [186, 228], far: [179, 225], hand: [146.4, 224.4], farHand: [147, 222.4] },
      { at: 0.06, root: [80, 214.8], lean: -90, head: -88, near: [186, 228], far: [179, 225], hand: [146.4, 224.4], farHand: [147, 222.4] },
      { at: 0.42, root: [80, 214.8], lean: -115, head: -86, near: [186, 228], far: [179, 225], hand: [146.4, 224.4], farHand: [147, 222.4] },
      { at: 0.56, root: [80, 214.8], lean: -115, head: -86, near: [186, 228], far: [179, 225], hand: [146.4, 224.4], farHand: [147, 222.4] },
      { at: 0.94, root: [80, 214.8], lean: -90, head: -88, near: [186, 228], far: [179, 225], hand: [146.4, 224.4], farHand: [147, 222.4] },
    ],
    holds: { dumbbell: { hand: always([21, -36], 5), space: 'chest', grip: GRIP.hipDumbbell } },
  },
  'step-up': {
    ms: 3800, still: 0.26, frame: [64, 1, 148, 235], scene: 'step', space: 'shoulder', usual: 'none',
    keys: [
      { at: 0, root: [103, 135], lean: 8, head: 2, near: [158, 201], far: [112, FAR_FLOOR], hand: [30, 40], farHand: [-10, 54] },
      { at: 0.05, root: [103, 135], lean: 8, head: 2, near: [158, 201], far: [112, FAR_FLOOR], hand: [30, 40], farHand: [-10, 54] },
      { at: 0.22, root: [123, 126.5], lean: 17, head: 4, near: [158, 201], far: [112, FAR_FLOOR, 52], hand: [-6, 55], farHand: [38, 30] },
      { at: 0.35, root: [134, 112], lean: 10, head: 2, near: [158, 201], far: [132, 193, 38, 'free'], hand: [-6, 56], farHand: [32, 38] },
      { at: 0.46, root: [139, 104], lean: 1, head: 0, near: [158, 201], far: [151, 198], hand: [6, 58], farHand: [10, 57] },
      { at: 0.56, root: [139, 104], lean: 1, head: 0, near: [158, 201], far: [151, 198], hand: [6, 58], farHand: [10, 57] },
      { at: 0.7, root: [130, 115], lean: 10, head: 3, near: [158, 201], far: [128, 196, 30, 'free'], hand: [16, 53], farHand: [6, 56] },
      { at: 0.86, root: [111, 131], lean: 11, head: 3, near: [158, 201], far: [112, FAR_FLOOR, 12], hand: [28, 42], farHand: [-6, 55] },
      { at: 0.96, root: [103, 135], lean: 8, head: 2, near: [158, 201], far: [112, FAR_FLOOR], hand: [30, 40], farHand: [-10, 54] },
    ],
    holds: {
      dumbbell: { hand: always([4, 58], 9), farHand: always([9, 57], 9), grip: GRIP.dumbbells },
      kettlebell: { hand: always([4, 58], 9), farHand: always([9, 57], 9), grip: GRIP.oneKettlebell },
    },
  },
  calf: {
    ms: 3000, still: 0.46, frame: [66, 28, 154, 208], scene: 'chair-back', space: 'world', palm: 28, usual: 'none',
    keys: [
      { at: 0, root: [103, 131], lean: 1, head: 0, near: [120, FLOOR], far: [125, FAR_FLOOR], hand: [142, 122], farHand: [148, 121] },
      { at: 0.07, root: [103, 131], lean: 1, head: 0, near: [120, FLOOR], far: [125, FAR_FLOOR], hand: [142, 122], farHand: [148, 121] },
      { at: 0.4, root: [113, 122.4], lean: 1, head: 0, near: [120, FLOOR, 46], far: [125, FAR_FLOOR, 46], hand: [142, 122], farHand: [148, 121] },
      { at: 0.55, root: [113, 122.4], lean: 1, head: 0, near: [120, FLOOR, 46], far: [125, FAR_FLOOR, 46], hand: [142, 122], farHand: [148, 121] },
      { at: 0.92, root: [103, 131], lean: 1, head: 0, near: [120, FLOOR], far: [125, FAR_FLOOR], hand: [142, 122], farHand: [148, 121] },
    ],
  },
  carry: {
    ms: 1700, still: 0.02, frame: [42, 38, 136, 200], space: 'shoulder', usual: 'kettlebell', travel: WALK_TRAVEL,
    keys: walk(),
    holds: { none: { grip: GRIP.kettlebell }, dumbbell: { grip: GRIP.dumbbells }, kettlebell: { grip: GRIP.kettlebell }, band: { grip: GRIP.kettlebell } },
  },
  'dead-bug': {
    ms: 4800, still: 0.24, frame: [17, 132, 234, 107], scene: 'mat', lying: true, space: 'shoulder', usual: 'none',
    keys: [
      { at: 0, root: [86, 214.8], lean: -90, head: -84, near: inAir(183, 166, -84), far: inAir(179, 163, -84), hand: [2, -59], farHand: [7, -58] },
      { at: 0.04, root: [86, 214.8], lean: -90, head: -84, near: inAir(183, 166, -84), far: inAir(179, 163, -84), hand: [2, -59], farHand: [7, -58] },
      { at: 0.22, root: [86, 214.8], lean: -90, head: -84, near: inAir(224, 192, -62), far: inAir(179, 163, -84), hand: [2, -59], farHand: [-57, -15] },
      { at: 0.3, root: [86, 214.8], lean: -90, head: -84, near: inAir(224, 192, -62), far: inAir(179, 163, -84), hand: [2, -59], farHand: [-57, -15] },
      { at: 0.48, root: [86, 214.8], lean: -90, head: -84, near: inAir(183, 166, -84), far: inAir(179, 163, -84), hand: [2, -59], farHand: [7, -58] },
      { at: 0.54, root: [86, 214.8], lean: -90, head: -84, near: inAir(183, 166, -84), far: inAir(179, 163, -84), hand: [2, -59], farHand: [7, -58] },
      { at: 0.72, root: [86, 214.8], lean: -90, head: -84, near: inAir(183, 166, -84), far: inAir(224, 189, -62), hand: [-57, -15], farHand: [7, -58] },
      { at: 0.8, root: [86, 214.8], lean: -90, head: -84, near: inAir(183, 166, -84), far: inAir(224, 189, -62), hand: [-57, -15], farHand: [7, -58] },
      { at: 0.98, root: [86, 214.8], lean: -90, head: -84, near: inAir(183, 166, -84), far: inAir(179, 163, -84), hand: [2, -59], farHand: [7, -58] },
    ],
  },
  // Tall reach: arms sweep forward and up, the body grows long, then everything floats down again.
  'warm-up': {
    ms: 4200, still: 0.56, frame: [54, 8, 134, 228], space: 'shoulder', usual: 'none',
    keys: [
      { at: 0, root: STAND, lean: 1, head: 0, near: STAND_NEAR, far: STAND_FAR, hand: [6, 58], farHand: [11, 57] },
      { at: 0.05, root: STAND, lean: 1, head: 0, near: STAND_NEAR, far: STAND_FAR, hand: [6, 58], farHand: [11, 57] },
      { at: 0.17, root: [111, 137], lean: 7, curl: 1, head: 5, near: STAND_NEAR, far: STAND_FAR, hand: [24, 51], farHand: [30, 49] },
      { at: 0.33, root: [114, 132], lean: 2, head: -2, near: STAND_NEAR, far: STAND_FAR, hand: [55, 2], farHand: [57, -4] },
      { at: 0.51, root: [117.5, 130.6], lean: -3, curl: -2, head: -13, near: STAND_NEAR, far: STAND_FAR, hand: [-9, -58.4], farHand: [16, -57] },
      { at: 0.63, root: [117.5, 130.6], lean: -3, curl: -2, head: -13, near: STAND_NEAR, far: STAND_FAR, hand: [-9, -58.4], farHand: [16, -57] },
      { at: 0.79, root: [115.5, 131], lean: 0, head: -3, near: STAND_NEAR, far: STAND_FAR, hand: [54, 6], farHand: [57, 0] },
      { at: 0.96, root: STAND, lean: 1, head: 0, near: STAND_NEAR, far: STAND_FAR, hand: [6, 58], farHand: [11, 57] },
    ],
  },
  // Slow marching on the spot. The heel peels up first, and the opposite arm swings with the knee.
  march: {
    ms: 4000, still: 0.24, frame: [66, 36, 122, 200], space: 'shoulder', usual: 'none',
    keys: [
      { at: 0, root: STAND, lean: 1, head: 0, near: STAND_NEAR, far: STAND_FAR, hand: [7, 57.5], farHand: [10, 57] },
      { at: 0.07, root: STAND, lean: 1, head: 0, near: [133, FLOOR, 30], far: STAND_FAR, hand: [1, 57.5], farHand: [18, 53] },
      { at: 0.22, root: [116, 130.4], lean: -1, head: 0, near: inAir(153, 184, 14), far: STAND_FAR, hand: [-17, 53], farHand: [37, 26] },
      { at: 0.28, root: [116, 130.4], lean: -1, head: 0, near: inAir(153, 184, 14), far: STAND_FAR, hand: [-17, 53], farHand: [37, 26] },
      { at: 0.43, root: STAND, lean: 1, head: 0, near: [133, FLOOR, 16], far: STAND_FAR, hand: [1, 57.5], farHand: [18, 53] },
      { at: 0.5, root: STAND, lean: 1, head: 0, near: STAND_NEAR, far: STAND_FAR, hand: [7, 57.5], farHand: [10, 57] },
      { at: 0.57, root: STAND, lean: 1, head: 0, near: STAND_NEAR, far: [139, FAR_FLOOR, 30], hand: [15, 54.5], farHand: [3, 57.5] },
      { at: 0.72, root: [116, 130.4], lean: -1, head: 0, near: STAND_NEAR, far: inAir(156, 180, 14), hand: [34, 28], farHand: [-14, 53] },
      { at: 0.78, root: [116, 130.4], lean: -1, head: 0, near: STAND_NEAR, far: inAir(156, 180, 14), hand: [34, 28], farHand: [-14, 53] },
      { at: 0.93, root: STAND, lean: 1, head: 0, near: STAND_NEAR, far: [139, FAR_FLOOR, 16], hand: [15, 54.5], farHand: [3, 57.5] },
    ],
  },
};

/** A movement ready to play: flat numbers only, so it can be handed to the UI thread as it is. */
export type CompiledMove = Readonly<{
  id: MoveId;
  grip: number;
  rules: Rules;
  scene: SceneId;
  frame: readonly [number, number, number, number];
  ms: number;
  still: number;
  times: readonly number[];
  values: readonly (readonly number[])[];
  slopes: readonly (readonly number[])[];
}>;

function flatten(key: Key): number[] {
  const pose = new Array<number>(POSE_SIZE).fill(0);
  pose[P.rootX] = key.root[0];
  pose[P.rootY] = key.root[1];
  pose[P.lean] = key.lean;
  pose[P.curl] = key.curl ?? 0;
  pose[P.head] = key.head;
  const feet: readonly (readonly [Foot, number])[] = [[key.near, P.nearFootX], [key.far, P.farFootX]];
  for (const [foot, at] of feet) {
    pose[at] = foot[0];
    pose[at + 1] = foot[1];
    pose[at + 2] = foot[2] ?? 0;
    pose[at + 3] = foot[3] === 'free' ? 0 : 1;
  }
  const farHand = key.farHand ?? [key.hand[0] + 5, key.hand[1] - 1];
  pose[P.nearHandX] = key.hand[0];
  pose[P.nearHandY] = key.hand[1];
  pose[P.farHandX] = farHand[0];
  pose[P.farHandY] = farHand[1];
  return pose;
}

/** Slopes for a smooth curve through the keys that never overshoots one: rests at holds, glides elsewhere. */
function slopesFor(times: readonly number[], values: readonly (readonly number[])[]): number[][] {
  const count = times.length;
  return values.map((value, i) => value.map((here, k) => {
    const before = (i - 1 + count) % count;
    const after = (i + 1) % count;
    const h0 = times[i] - times[before] + (i === 0 ? 1 : 0);
    const h1 = times[after] - times[i] + (after === 0 ? 1 : 0);
    const d0 = (here - values[before][k]) / h0;
    const d1 = (values[after][k] - here) / h1;
    if (d0 * d1 <= 0) return 0;
    const w1 = 2 * h1 + h0;
    const w2 = h1 + 2 * h0;
    return (w1 + w2) / (w1 / d0 + w2 / d1);
  }));
}

const compiled = new Map<string, CompiledMove>();

/** The movement with a tool in hand. A tool a movement cannot use falls back to doing it without one. */
export function compileMove(id: MoveId, tool?: MoveTool, person: PersonId = 'a'): CompiledMove {
  const move = MOVES[id];
  const chosen = tool ?? move.usual;
  const cacheKey = `${id}/${chosen}/${person}`;
  const ready = compiled.get(cacheKey);
  if (ready) return ready;
  const hold = move.holds?.[chosen];
  const keys = move.keys.map((key, i) => {
    const hand = hold?.hand?.[i];
    return hand ? { ...key, hand, farHand: hold?.farHand?.[i] ?? ([hand[0] + 2, hand[1] - 1] as XY) } : key;
  });
  const times = keys.map((key) => key.at);
  const values = keys.map(flatten);
  const space = hold?.space ?? move.space ?? 'shoulder';
  const result: CompiledMove = {
    id,
    grip: hold?.grip ?? GRIP.none,
    rules: {
      person: person === 'b' ? 1 : 0,
      root: move.lying ? 1 : 0,
      nearSpace: SPACE[space],
      farSpace: SPACE[hold?.space ?? move.farSpace ?? space],
      grip: hold?.grip ?? GRIP.none,
      bandX: move.bandFrom?.[0] ?? 0,
      bandY: move.bandFrom?.[1] ?? 0,
      palm: move.palm ?? 0,
      travel: move.travel ?? 0,
    },
    scene: move.scene ?? 'none',
    frame: move.frame,
    ms: move.ms,
    still: move.still,
    times,
    values,
    slopes: slopesFor(times, values),
  };
  compiled.set(cacheKey, result);
  return result;
}

/** The pose at a moment of the rep. 0 and 1 are the same pose, and any number wraps. */
export function poseAt(move: Pick<CompiledMove, 'times' | 'values' | 'slopes'>, moment: number): number[] {
  'worklet';
  const { times, values, slopes } = move;
  const p = moment - Math.floor(moment);
  const count = times.length;
  let i = count - 1;
  while (i > 0 && times[i] > p) i -= 1;
  const next = (i + 1) % count;
  const start = times[i];
  const h = (next === 0 ? 1 + times[0] : times[next]) - start;
  const u = Math.min(1, Math.max(0, (p - start) / h));
  const u2 = u * u;
  const u3 = u2 * u;
  const a = 2 * u3 - 3 * u2 + 1;
  const b = (u3 - 2 * u2 + u) * h;
  const c = 3 * u2 - 2 * u3;
  const d = (u3 - u2) * h;
  const from = values[i];
  const to = values[next];
  const out: number[] = [];
  for (let k = 0; k < from.length; k += 1) out.push(a * from[k] + b * slopes[i][k] + c * to[k] + d * slopes[next][k]);
  return out;
}
