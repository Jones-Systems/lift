// From a pose to a drawn body. A pose names where the hips, feet and hands ARE; the limbs are then worked out with
// two-bone inverse kinematics and handed to the shared rig (joint names, limits and forward kinematics). Planted
// feet and hands are therefore fixed points of the floor, wall or bench, and cannot slide between key moments.
import { contactPoint, solveRig, RIG_PARTS } from '../../shared/figure/rig';
import { BOARD } from './figureTokens';

export { BOARD };

/** Pose channels. Positions are board units (y down); rotations are on-screen degrees, clockwise. */
export const CH = {
  hipX: 0, hipY: 1, pelvis: 2, spine: 3, neck: 4,
  footNX: 5, footNY: 6, footNR: 7, footFX: 8, footFY: 9, footFR: 10,
  handNX: 11, handNY: 12, handNR: 13, handFX: 14, handFY: 15, handFR: 16,
  prop: 17, shadowX: 18, shadowW: 19, shadowO: 20,
  /** 1: elbows fold forward. -1: elbows sit under a bar on the back, as seen from the side when the arms go wide. */
  elbows: 21,
} as const;
export const CHANNELS = 22;
/** Channels that are absolute rotations: they blend the short way round. */
const TURNS = [2, 7, 10, 13, 16, 17];

/** Extra rows after the rig's 15 cards: toes, held things, bands and the shadow. Each row is [x, y, degrees]; the last holds the two line lengths. */
export const ROW = { toeN: 15, toeF: 16, propN: 17, propF: 18, lineN: 19, lineF: 20, shadow: 21, stack: 22, lengths: 23 } as const;

const THIGH = 46;
const SHIN = 44;
const UPPER = 34;
const FORE = 30;
/** Ball of the foot relative to the ankle: where the shoe bends. */
export const BALL = [14, 3] as const;
export const SOLE = 6;
/** Middle of a closed hand relative to the wrist. */
export const GRIP = 7;

const RAD = Math.PI / 180;

/** Limb angles for a reach of (dx, dy): upper-bone screen rotation and how far the middle joint bends. `side` -1 folds the other way. */
function bend(dx: number, dy: number, a: number, b: number, side: number): [number, number] {
  'worklet';
  const far = a + b - 0.02;
  const d = Math.min(far, Math.max(Math.abs(a - b) + 4, Math.sqrt(dx * dx + dy * dy)));
  const aim = Math.atan2(-dx, dy) / RAD;
  const lift = Math.acos(Math.min(1, Math.max(-1, (a * a + d * d - b * b) / (2 * a * d)))) / RAD;
  const inner = Math.acos(Math.min(1, Math.max(-1, (a * a + b * b - d * d) / (2 * a * b)))) / RAD;
  return [aim + side * lift, side * (180 - inner)];
}

function turn(x: number, y: number, degrees: number): [number, number] {
  'worklet';
  const c = Math.cos(degrees * RAD);
  const s = Math.sin(degrees * RAD);
  return [x * c - y * s, x * s + y * c];
}

export function shoulderAt(hipX: number, hipY: number, pelvis: number, spine: number): [number, number] {
  'worklet';
  const waist = turn(0, -6, pelvis);
  const top = turn(0, -46, pelvis + spine);
  return [hipX + waist[0] + top[0], hipY + waist[1] + top[1]];
}

/** Joint angles in the shared rig's order, from a pose. */
export function anglesOf(p: readonly number[]): number[] {
  'worklet';
  const torso = p[2] + p[3];
  const socket = turn(0, 2, p[2]);
  const hx = p[0] + socket[0];
  const hy = p[1] + socket[1];
  const [sx, sy] = shoulderAt(p[0], p[1], p[2], p[3]);
  const [armN, elbowN] = bend(p[11] - sx, p[12] - sy, UPPER, FORE, p[21]);
  const [armF, elbowF] = bend(p[14] - sx, p[15] - sy, UPPER, FORE, p[21]);
  const [legN, turnN] = bend(p[5] - hx, p[6] - hy, THIGH, SHIN, -1);
  const [legF, turnF] = bend(p[8] - hx, p[9] - hy, THIGH, SHIN, -1);
  const kneeN = -turnN;
  const kneeF = -turnF;
  return [
    p[2], p[3], p[4],
    torso - armN, elbowN, armN - elbowN - p[13], torso - armF, elbowF, armF - elbowF - p[16],
    p[2] - legN, kneeN, legN + kneeN - p[7], p[2] - legF, kneeF, legF + kneeF - p[10],
  ];
}

/** A hand seen from its own shoulder: how far the arm is raised (0 by the side, 90 ahead, 180 overhead) and how long it reaches. */
function raised(p: readonly number[], hand: number): [number, number] {
  'worklet';
  const [sx, sy] = shoulderAt(p[0], p[1], p[2], p[3]);
  const dx = p[hand] - sx;
  const dy = p[hand + 1] - sy;
  let up = p[2] + p[3] - Math.atan2(-dx, dy) / RAD;
  up -= Math.floor((up + 90) / 360) * 360;
  return [up, Math.hypot(dx, dy)];
}

/** Mixes two poses. Rotations take the short way; arms swing round the shoulder through the front, never through the face. */
export function mixPose(from: readonly number[], to: readonly number[], amount: number): number[] {
  'worklet';
  const out: number[] = [];
  for (let i = 0; i < to.length; i += 1) {
    let step = to[i] - from[i];
    if (TURNS.includes(i)) step -= Math.round(step / 360) * 360;
    out.push(from[i] + step * amount);
  }
  const [sx, sy] = shoulderAt(out[0], out[1], out[2], out[3]);
  for (const hand of [11, 14]) {
    // A hand that keeps its place (on the floor, a bench or a wall) simply stays there.
    if (Math.hypot(to[hand] - from[hand], to[hand + 1] - from[hand + 1]) < 2) continue;
    const a = raised(from, hand);
    const b = raised(to, hand);
    const way = turn(0, a[1] + (b[1] - a[1]) * amount, out[2] + out[3] - (a[0] + (b[0] - a[0]) * amount));
    out[hand] = sx + way[0];
    out[hand + 1] = sy + way[1];
    // The hand turns with the arm rather than the short way round.
    const start = from[2] + from[3] - a[0];
    const swing = to[2] + to[3] - b[0] - start;
    let extra = to[hand + 2] - from[hand + 2] - swing;
    extra -= Math.round(extra / 360) * 360;
    out[hand + 2] = from[hand + 2] + (swing + extra) * amount;
  }
  return out;
}

/** The far arm and leg are drawn this much further away, so both sides show and both knees stay equally straight. */
const DEPTH = [4.5, -2] as const;
const FAR_ROWS = [6, 7, 8, 12, 13, 14];

/** How the held thing follows the body. */
export type Hold = 'each' | 'both' | 'chest' | 'back';

/** Every drawn piece's place: the rig's cards, then the rows in ROW. */
export function frameOf(p: readonly number[], hold: Hold, anchorX: number, anchorY: number): number[] {
  'worklet';
  const angles = anglesOf(p);
  // The near ankle is the rig's anchor. Work out where it truly is, so an over-long reach never moves the hips.
  const thigh = p[2] - angles[9];
  const socket = turn(0, 2, p[2]);
  const knee = turn(0, THIGH, thigh);
  const ankle = turn(0, SHIN, thigh + angles[10]);
  const out = solveRig(angles, 'nearAnkle', [p[0] + socket[0] + knee[0] + ankle[0], p[1] + socket[1] + knee[1] + ankle[1]]);
  for (const row of FAR_ROWS) {
    out[row * 3] += DEPTH[0];
    out[row * 3 + 1] += DEPTH[1];
  }
  // Toes lie flat while the ball of the foot is on the floor and follow the foot once it has left.
  for (const part of [11, 14]) {
    const [bx, by] = contactPoint(out, part, BALL);
    const turned = out[part * 3 + 2];
    const flat = Math.min(1, Math.max(0, (BOARD.floor - by - 6) / 8));
    out.push(bx, by, turned > 0 ? turned * flat : turned);
  }
  const near = contactPoint(out, 5, [0, GRIP]);
  const far = contactPoint(out, 8, [0, GRIP]);
  if (hold === 'back') {
    const bar = contactPoint(out, 1, [-13.5, -47]);
    out.push(bar[0], bar[1], p[17], bar[0] + 5, bar[1] - 3, p[17]);
  } else if (hold === 'each') {
    out.push(near[0], near[1], p[17], far[0], far[1], p[17]);
  } else {
    out.push(near[0], near[1], p[17], near[0] + 5, near[1] - 3, p[17]);
  }
  const lineN = Math.atan2(near[1] - anchorY, near[0] - anchorX) / RAD;
  const lineF = Math.atan2(far[1] - anchorY, far[0] - anchorX) / RAD;
  out.push(anchorX, anchorY, lineN, anchorX, anchorY, lineF);
  out.push(p[18], p[19], p[20]);
  // The weight stack rises as the cable comes out.
  out.push(anchorX, BOARD.floor - Math.max(0, Math.hypot(near[0] - anchorX, near[1] - anchorY) - 72) * 0.32, 0);
  out.push(Math.hypot(near[0] - anchorX, near[1] - anchorY), Math.hypot(far[0] - anchorX, far[1] - anchorY), 0);
  return out;
}

export const PIVOTS: readonly (readonly [number, number])[] = [
  ...RIG_PARTS.map((part) => part.pivot), [BALL[0], 92 + BALL[1]], [BALL[0], 92 + BALL[1]], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0],
];
