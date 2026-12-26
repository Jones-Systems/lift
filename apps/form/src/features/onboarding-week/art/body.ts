// The person: joint lengths, a small solver and the soft shapes drawn round the joints. Pure functions
// (worklets), so the same code draws a still figure in JavaScript and a moving one on the UI thread.
//
// Drawing units, y down, facing right. Angles are degrees, clockwise on screen. `lean` 0 is upright,
// 90 is bent flat forward and -90 is lying on the back with the head to the left.

export const BODY = {
  thigh: 45,
  shank: 43,
  torso: 55,
  shoulder: 47,
  upperArm: 31,
  foreArm: 29,
  /** Ankle seen from the ball of a flat foot. */
  ankleX: -16,
  ankleY: -11,
} as const;

/** One pose as a flat list, so poses can be blended number by number. */
export const P = {
  rootX: 0, rootY: 1, lean: 2, curl: 3, head: 4,
  nearFootX: 5, nearFootY: 6, nearPitch: 7, nearFlex: 8,
  farFootX: 9, farFootY: 10, farPitch: 11, farFlex: 12,
  nearHandX: 13, nearHandY: 14, farHandX: 15, farHandY: 16,
} as const;
export const POSE_SIZE = 17;

/** Where hand targets are measured from: the drawing, the shoulder, or the shoulder turned with the chest. */
export const SPACE = { world: 0, shoulder: 1, chest: 2 } as const;
/** How a tool sits in the hands. */
export const GRIP = { none: 0, dumbbells: 1, kettlebell: 2, gobletDumbbell: 3, gobletKettlebell: 4, band: 5, hipDumbbell: 6, oneDumbbell: 7, oneKettlebell: 8 } as const;

/** Everything about a move that does not change during the rep. */
export type Rules = Readonly<{
  /** Who is drawn: 0 the first person, 1 the older one. */
  person: number;
  /** The fixed point the body hangs from: 0 the hip, 1 the base of the neck (lying moves). */
  root: number;
  nearSpace: number;
  farSpace: number;
  grip: number;
  /** Where a stretch band is fixed; ignored without a band. */
  bandX: number;
  bandY: number;
  /** Which way the fingers point, in degrees, for a hand resting on something in the drawing. */
  palm: number;
  /** Distance the floor travels in one cycle (walking), 0 for a still floor. */
  travel: number;
}>;

export const LAYER = {
  marks: 0, farTool: 1, farArm: 2, farSleeve: 3, farLeg: 4, farShoe: 5, farSole: 6,
  nearLeg: 7, nearShoe: 8, nearSole: 9, neck: 10, torso: 11, head: 12, hair: 13,
  /** Drawn strands of long hair, or the beard. */
  strands: 14, ear: 15, face: 16, seam: 17, band: 18, nearTool: 19, toolGrip: 20, nearArm: 21, nearSleeve: 22,
} as const;
export const LAYER_COUNT = 23;

const RAD = Math.PI / 180;

function n(value: number): string {
  'worklet';
  return String(Math.round(value * 10) / 10);
}

// Helpers come before the shapes that use them: a worklet can only hold on to what already exists.
function dot(x: number, y: number, r: number): string {
  'worklet';
  return `M${n(x - r)} ${n(y)}A${n(r)} ${n(r)} 0 1 1 ${n(x + r)} ${n(y)}A${n(r)} ${n(r)} 0 1 1 ${n(x - r)} ${n(y)}Z`;
}

/** A soft limb piece: two round ends of different size joined by straight sides. */
function limb(ax: number, ay: number, ra: number, bx: number, by: number, rb: number): string {
  'worklet';
  const dx = bx - ax;
  const dy = by - ay;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d <= Math.abs(ra - rb) + 0.05) {
    const big = ra > rb;
    return dot(big ? ax : bx, big ? ay : by, big ? ra : rb);
  }
  const along = Math.atan2(dy, dx);
  const open = Math.acos((ra - rb) / d);
  const a1 = along + open;
  const a2 = along - open;
  return `M${n(ax + ra * Math.cos(a1))} ${n(ay + ra * Math.sin(a1))}`
    + `A${n(ra)} ${n(ra)} 0 ${open < Math.PI / 2 ? 1 : 0} 1 ${n(ax + ra * Math.cos(a2))} ${n(ay + ra * Math.sin(a2))}`
    + `L${n(bx + rb * Math.cos(a2))} ${n(by + rb * Math.sin(a2))}`
    + `A${n(rb)} ${n(rb)} 0 ${open > Math.PI / 2 ? 1 : 0} 1 ${n(bx + rb * Math.cos(a1))} ${n(by + rb * Math.sin(a1))}Z`;
}

/** The middle joint of a two-part limb. `side` 1 bends like a knee, -1 like an elbow. */
function bend(ax: number, ay: number, bx: number, by: number, first: number, second: number, side: number): number[] {
  'worklet';
  let dx = bx - ax;
  let dy = by - ay;
  let d = Math.sqrt(dx * dx + dy * dy) || 0.001;
  const longest = first + second - 0.05;
  const ux = dx / d;
  const uy = dy / d;
  if (d > longest) {
    d = longest;
    dx = ux * d;
    dy = uy * d;
  }
  const shortest = Math.abs(first - second) + 0.5;
  if (d < shortest) d = shortest;
  const along = (first * first - second * second + d * d) / (2 * d);
  const out = Math.sqrt(Math.max(0, first * first - along * along)) * side;
  return [ax + ux * along + uy * out, ay + uy * along - ux * out];
}

/** Smooth closed line through points [x, y, x, y, …]. */
function smooth(points: number[]): string {
  'worklet';
  const count = points.length / 2;
  let d = `M${n(points[0])} ${n(points[1])}`;
  for (let i = 0; i < count; i += 1) {
    const a = ((i - 1 + count) % count) * 2;
    const b = i * 2;
    const c = ((i + 1) % count) * 2;
    const e = ((i + 2) % count) * 2;
    d += `C${n(points[b] + (points[c] - points[a]) / 6)} ${n(points[b + 1] + (points[c + 1] - points[a + 1]) / 6)}`
      + ` ${n(points[c] - (points[e] - points[b]) / 6)} ${n(points[c + 1] - (points[e + 1] - points[b + 1]) / 6)}`
      + ` ${n(points[c])} ${n(points[c + 1])}`;
  }
  return `${d}Z`;
}

/** Shapes drawn once in their own space, then turned and placed: [command code, numbers…]. 0 M, 1 L, 2 C, 3 Z. */
function place(shape: readonly (readonly number[])[], x: number, y: number, degrees: number, size: number): string {
  'worklet';
  const c = Math.cos(degrees * RAD) * size;
  const s = Math.sin(degrees * RAD) * size;
  let d = '';
  for (let i = 0; i < shape.length; i += 1) {
    const step = shape[i];
    d += step[0] === 0 ? 'M' : step[0] === 1 ? 'L' : step[0] === 2 ? 'C' : 'Z';
    for (let k = 1; k < step.length; k += 2) {
      d += `${k > 1 ? ' ' : ''}${n(x + step[k] * c - step[k + 1] * s)} ${n(y + step[k] * s + step[k + 1] * c)}`;
    }
  }
  return d;
}

// Heads in profile. A natural face line (brow, nose, lips, chin), a clear jaw and very little inside it.
const HEAD_SHAPE: readonly (readonly number[])[] = [
  [0, 0, -15.6],
  [2, 6.6, -15.8, 11.8, -13, 12.8, -8.4],
  [2, 13.3, -6.2, 13.7, -4.6, 13.1, -2.8],
  [2, 13.6, -0.8, 16.4, 2.2, 16.6, 3.5],
  [2, 16.5, 4.7, 14.6, 4.6, 14.2, 5.2],
  [2, 14.3, 6, 15.1, 6.5, 14.9, 7.3],
  [2, 14.7, 7.8, 14.2, 7.7, 14.2, 8],
  [2, 14.4, 8.6, 14.6, 9.4, 13.6, 10.1],
  [2, 13.6, 11, 14, 12, 13.3, 13.4],
  [2, 12.4, 15.4, 9.6, 15.6, 7, 14.8],
  [2, 3.4, 13.8, -0.6, 12.2, -3.2, 9.4],
  [2, -9, 9, -14, 4.6, -14.2, -1.8],
  [2, -14.4, -10, -8, -15.4, 0, -15.6],
  [3],
];
// Hair drawn back into a low knot.
const HAIR_SHAPE: readonly (readonly number[])[] = [
  [0, 12.8, -9.2],
  [2, 9.4, -9.4, 4.8, -8, 2, -5],
  [2, 0.6, -3.4, 0, -1.8, -1.6, -1.8],
  [2, -4.6, -1.6, -5, 1.6, -4.6, 4.2],
  [2, -5, 7.4, -7.2, 9.4, -10.4, 8.6],
  [2, -12.4, 12.2, -19.6, 11, -19.8, 5.4],
  [2, -19.9, 2.6, -18, 0.6, -15.6, 0.2],
  [2, -17.4, -9.2, -11.6, -18, -1, -18.4],
  [2, 6.4, -18.7, 12.6, -15.6, 13.6, -11.4],
  [2, 13.9, -10, 13.6, -9.3, 12.8, -9.2],
  [3],
];
// A few drawn strands.
const STRAND_SHAPE: readonly (readonly number[])[] = [
  [0, 10.4, -13],
  [2, 3.4, -14.2, -6.4, -11, -11.8, -1.6],
  [0, 6.6, -10.2],
  [2, 0.6, -9.6, -6.4, -5.4, -10, 2.4],
];
// A quiet brow, a small open eye under its lid, and a closed, easy mouth.
const FACE_SHAPE: readonly (readonly number[])[] = [
  [0, 8.2, -4.7],
  [2, 9.8, -5.4, 11.4, -5.3, 12.5, -4.7],
  [0, 9, -0.9],
  [2, 10, -1.4, 11.2, -1.5, 12.1, -1.3],
  [0, 11.1, -1.2],
  [1, 11, 0.1],
  [0, 14.1, 7.9],
  [2, 13, 8.3, 11.8, 8.3, 10.7, 7.6],
];
const EAR_SHAPE: readonly (readonly number[])[] = [
  [0, -0.9, 3.6],
  [2, -3.6, 4.6, -4.8, -1, -2.2, -1.2],
];

// The older person: a squarer jaw, short silver hair and a trimmed beard.
const HEAD_B_SHAPE: readonly (readonly number[])[] = [
  [0, 0, -15.6],
  [2, 6.6, -15.8, 12, -13, 12.9, -8.2],
  [2, 13.4, -6.2, 14.4, -4.8, 13.6, -3],
  [2, 13.6, -1, 17, 1.8, 17, 3.6],
  [2, 16.8, 4.9, 14.8, 4.8, 14.4, 5.4],
  [2, 14.5, 6.2, 15.1, 6.6, 14.9, 7.4],
  [2, 14.7, 7.9, 14.2, 7.8, 14.2, 8.1],
  [2, 14.4, 8.7, 14.8, 9.6, 14.2, 10.4],
  [2, 14.6, 11.6, 14.8, 13, 13.8, 14.4],
  [2, 12.6, 16, 9.6, 16.2, 6.6, 15.4],
  [2, 2.6, 14.4, -1.6, 13, -4, 10],
  [2, -9.4, 9.2, -14.2, 4.6, -14.4, -1.8],
  [2, -14.4, -10, -8, -15.4, 0, -15.6],
  [3],
];
const HAIR_B_SHAPE: readonly (readonly number[])[] = [
  [0, 11.6, -11],
  [2, 8.4, -10.4, 6, -9.4, 4.4, -7],
  [2, 3.2, -5, 2.8, -2.6, 1.6, 0.4],
  [2, 0.8, -1.2, -1.4, -2.4, -3.4, -1.2],
  [2, -5, 0.6, -4.8, 3.6, -5.2, 6],
  [2, -6.4, 9, -9.6, 8.6, -11.6, 5.6],
  [2, -15.4, 1, -16.6, -5, -14.6, -10.2],
  [2, -12.2, -15.8, -5.4, -18.4, 1.6, -18.2],
  [2, 7.6, -18, 12.4, -15.6, 12.8, -12.6],
  [2, 12.9, -11.6, 12.4, -11.1, 11.6, -11],
  [3],
];
const BEARD_SHAPE: readonly (readonly number[])[] = [
  [0, 1.6, -0.4],
  [2, 2, 3.6, 3.6, 7.6, 7.4, 8.4],
  [2, 9.4, 8.6, 10.2, 6.2, 14.4, 5.9],
  [2, 14.6, 6.4, 15.2, 6.8, 14.9, 7.6],
  [2, 14.4, 8.2, 14.8, 9.6, 14.4, 10.4],
  [2, 15.2, 12, 15, 14, 13.8, 15],
  [2, 12.2, 16.8, 9.4, 16.8, 6.4, 15.9],
  [2, 2.2, 14.8, -2, 12.8, -3.8, 9.6],
  [2, -2.6, 6.8, 0.2, 3.6, 1.6, -0.4],
  [3],
];
/** Body landmarks for a pose, shared by the shapes and by the checks. */
export function joints(pose: readonly number[], rules: Rules): number[] {
  'worklet';
  const lean = pose[2] * RAD;
  const upX = Math.sin(lean);
  const upY = -Math.cos(lean);
  const outX = Math.cos(lean);
  const outY = Math.sin(lean);
  const hipX = rules.root === 1 ? pose[0] - upX * BODY.torso : pose[0];
  const hipY = rules.root === 1 ? pose[1] - upY * BODY.torso : pose[1];
  const neckX = hipX + upX * BODY.torso;
  const neckY = hipY + upY * BODY.torso;
  const shoulderX = hipX + upX * BODY.shoulder - outX * 1.5;
  const shoulderY = hipY + upY * BODY.shoulder - outY * 1.5;
  // The far leg starts a touch higher, as the far foot does: a little depth, and both legs stay long.
  const farHipX = hipX + 1;
  const farHipY = hipY - 3.6;
  const out: number[] = [hipX, hipY, neckX, neckY, shoulderX, shoulderY];
  for (let side = 0; side < 2; side += 1) {
    const at = 5 + side * 4;
    const pitch = pose[at + 2] * RAD;
    const ankleX = pose[at] + BODY.ankleX * Math.cos(pitch) - BODY.ankleY * Math.sin(pitch);
    const ankleY = pose[at + 1] + BODY.ankleX * Math.sin(pitch) + BODY.ankleY * Math.cos(pitch);
    const knee = bend(side === 0 ? hipX : farHipX, side === 0 ? hipY : farHipY, ankleX, ankleY, BODY.thigh, BODY.shank, 1);
    out.push(knee[0], knee[1], ankleX, ankleY);
  }
  for (let side = 0; side < 2; side += 1) {
    const at = 13 + side * 2;
    const space = side === 0 ? rules.nearSpace : rules.farSpace;
    let handX = pose[at];
    let handY = pose[at + 1];
    if (space === 1) {
      handX += shoulderX;
      handY += shoulderY;
    } else if (space === 2) {
      const forward = pose[at];
      const up = pose[at + 1];
      handX = shoulderX + outX * forward + upX * up;
      handY = shoulderY + outY * forward + upY * up;
    }
    const elbow = bend(shoulderX, shoulderY, handX, handY, BODY.upperArm, BODY.foreArm, -1);
    // Keep the drawn hand on the arm if a target is a hair out of reach.
    const dx = handX - elbow[0];
    const dy = handY - elbow[1];
    const d = Math.sqrt(dx * dx + dy * dy) || 1;
    out.push(elbow[0], elbow[1], elbow[0] + (dx / d) * BODY.foreArm, elbow[1] + (dy / d) * BODY.foreArm);
  }
  out.push(farHipX, farHipY);
  return out;
}

function leg(j: readonly number[], hip: number, wide: number, at: number): string {
  'worklet';
  const hipX = j[hip];
  const hipY = j[hip + 1];
  const kneeX = j[at];
  const kneeY = j[at + 1];
  const ankleX = j[at + 2];
  const ankleY = j[at + 3];
  const sx = (ankleX - kneeX) / BODY.shank;
  const sy = (ankleY - kneeY) / BODY.shank;
  // Straight-cut trousers over a real leg: a long thigh, a small knee, a calf just behind the shin.
  return limb(hipX, hipY, wide, kneeX, kneeY, 7.8) + limb(kneeX, kneeY, 7.8, ankleX, ankleY, 5.9)
    + limb(kneeX + sx * 8 - sy * 0.3, kneeY + sy * 8 + sx * 0.3, 7.2, ankleX, ankleY, 5.9);
}

function shoe(pose: readonly number[], j: readonly number[], foot: number, joint: number): string[] {
  'worklet';
  const x = pose[foot];
  const y = pose[foot + 1];
  const pitch = pose[foot + 2] * RAD;
  const c = Math.cos(pitch);
  const s = Math.sin(pitch);
  // While the ball is on the floor the toes stay flat on it.
  const toe = pitch * (1 - pose[foot + 3]);
  const tc = Math.cos(toe);
  const ts = Math.sin(toe);
  const heelX = x - 18.6 * c + 6.2 * s;
  const heelY = y - 18.6 * s - 6.2 * c;
  const ballX = x + 5 * s;
  const ballY = y - 5 * c;
  const tipX = x + 7.6 * tc + 3.9 * ts;
  const tipY = y + 7.6 * ts - 3.9 * tc;
  const upper = limb(heelX, heelY, 5.4, ballX, ballY, 4.2) + limb(ballX, ballY, 4.2, tipX, tipY, 3)
    + limb(j[joint + 2] + 1.4 * s, j[joint + 3] - 0.6 * c, 5, x - 7 * c + 5 * s, y - 7 * s - 5 * c, 4.2);
  const sole = `M${n(x - 22 * c + 1.3 * s)} ${n(y - 22 * s - 1.3 * c)}L${n(x + 1.3 * s)} ${n(y - 1.3 * c)}L${n(x + 9 * tc + 1.3 * ts)} ${n(y + 9 * ts - 1.3 * tc)}`;
  return [upper, sole];
}

function arm(j: readonly number[], at: number, open: boolean, resting: boolean, palm: number, full: number): string[] {
  'worklet';
  const sx = j[4];
  const sy = j[5];
  const ex = j[at];
  const ey = j[at + 1];
  const hx = j[at + 2];
  const hy = j[at + 3];
  // An open hand follows the forearm; a resting one lies along what it rests on.
  const fx = resting ? Math.cos(palm * RAD) : (hx - ex) / BODY.foreArm;
  const fy = resting ? Math.sin(palm * RAD) : (hy - ey) / BODY.foreArm;
  let skin = limb(sx, sy, 5.8 + full, ex, ey, 4.7 + full) + limb(ex, ey, 4.7 + full, hx - (hx - ex) * 0.12, hy - (hy - ey) * 0.12, 3.1);
  if (open) {
    // Palm, fingers together, and a thumb lying close.
    const side = resting ? 0.7 : 1;
    skin += limb(hx - fx * 2, hy - fy * 2, 3.3, hx + fx * 4, hy + fy * 4, 3.5)
      + limb(hx + fx * 4, hy + fy * 4, 3.2, hx + fx * 11.4, hy + fy * 11.4, 1.7)
      + limb(hx, hy, 2, hx + fx * 6 + fy * 5 * side, hy + fy * 6 - fx * 5 * side, 1.4);
  } else skin += limb(hx - fx * 1.6, hy - fy * 1.6, 4, hx + fx * 1.8, hy + fy * 1.8, 4.5);
  const sleeve = limb(sx, sy, 7.9 + full, sx + (ex - sx) * 0.6, sy + (ey - sy) * 0.6, 6.4 + full);
  return [skin, sleeve];
}

/** A soft block lying along (ax, ay), from `near` to `far` along it and `half` to each side. */
function block(x: number, y: number, ax: number, ay: number, near: number, far: number, half: number, round: number): string {
  'worklet';
  const at = (u: number, v: number): string => `${n(x + ax * u - ay * v)} ${n(y + ay * u + ax * v)}`;
  return `M${at(near + round, -half)}L${at(far - round, -half)}Q${at(far, -half)} ${at(far, -half + round)}`
    + `L${at(far, half - round)}Q${at(far, half)} ${at(far - round, half)}L${at(near + round, half)}`
    + `Q${at(near, half)} ${at(near, half - round)}L${at(near, -half + round)}Q${at(near, -half)} ${at(near + round, -half)}Z`;
}

/** Two soft weights either side of the hand, lying along (ax, ay): [weights, bar]. `long` 1 is seen square on, less is turned away. */
function dumbbell(x: number, y: number, ax: number, ay: number, long: number): string[] {
  'worklet';
  const near = 7.4 * long;
  const far = 16 * long;
  const end = 17 * long;
  const round = Math.min(2.4, (far - near) / 2.2);
  return [
    block(x, y, ax, ay, near, far, 7.2, round) + block(x, y, -ax, -ay, near, far, 7.2, round),
    limb(x - ax * end, y - ay * end, 1.6, x + ax * end, y + ay * end, 1.6),
  ];
}

/** The bell hangs from the hand along (dx, dy): [bell, handle]. */
function kettlebell(x: number, y: number, dx: number, dy: number): string[] {
  'worklet';
  const px = -dy;
  const py = dx;
  const at = (u: number, v: number): string => `${n(x + dx * u + px * v)} ${n(y + dy * u + py * v)}`;
  return [
    // Round shoulders and a flat foot.
    `M${at(9.5, 0)}C${at(9.5, 6.4)} ${at(14, 11)} ${at(19.8, 11)}C${at(24.6, 11)} ${at(27.4, 8.6)} ${at(29, 5.8)}`
      + `L${at(29, -5.8)}C${at(27.4, -8.6)} ${at(24.6, -11)} ${at(19.8, -11)}C${at(14, -11)} ${at(9.5, -6.4)} ${at(9.5, 0)}Z`,
    // One loop, wide enough to show on both sides of the hand.
    `M${at(15, -8.2)}C${at(6.4, -9.8)} ${at(-1.8, -9)} ${at(-1.8, -4.4)}L${at(-1.8, 4.4)}C${at(-1.8, 9)} ${at(6.4, 9.8)} ${at(15, 8.2)}`
      + `L${at(15, 4.6)}C${at(8, 6.8)} ${at(1.4, 6.6)} ${at(1.4, 3.6)}L${at(1.4, -3.6)}C${at(1.4, -6.6)} ${at(8, -6.8)} ${at(15, -4.6)}Z`,
  ];
}

/** Every layer of the figure for one pose, as SVG path data in LAYER order. Unused layers are 'M0 0'. */
export function drawBody(pose: readonly number[], rules: Rules, phase: number): string[] {
  'worklet';
  const j = joints(pose, rules);
  const out: string[] = [];
  for (let i = 0; i < LAYER_COUNT; i += 1) out.push('M0 0');
  const hipX = j[0];
  const hipY = j[1];
  const neckX = j[2];
  const neckY = j[3];
  const lean = pose[2] * RAD;
  const upX = Math.sin(lean);
  const upY = -Math.cos(lean);
  const fX = Math.cos(lean);
  const fY = Math.sin(lean);

  const older = rules.person === 1;
  const full = older ? 0.6 : 0;
  out[4] = leg(j, 22, 8.6, 10);
  const farShoe = shoe(pose, j, 9, 10);
  out[5] = farShoe[0];
  out[6] = farShoe[1];
  out[7] = leg(j, 0, older ? 12.6 : 11.9, 6);
  const nearShoe = shoe(pose, j, 5, 6);
  out[8] = nearShoe[0];
  out[9] = nearShoe[1];

  // Torso: a soft shape round a spine that can round a little.
  const curl = pose[3];
  // Stations up the spine: how far along, how deep behind it and how deep in front.
  const back = older
    ? [[0.06, 12.4, 12.4], [0.36, 10.8, 12.2], [0.68, 12, 12], [0.88, 8.8, 8.4]]
    : [[0.06, 11.8, 10.8], [0.36, 9.2, 9.4], [0.68, 10.8, 11.4], [0.88, 8, 7.4]];
  const outline: number[] = [];
  for (let i = 0; i < 4; i += 1) {
    const s = back[i][0];
    const bow = -curl * 4 * s * (1 - s);
    outline.push(hipX + upX * BODY.torso * s + fX * (bow - back[i][1]), hipY + upY * BODY.torso * s + fY * (bow - back[i][1]));
  }
  outline.push(neckX + upX * 1.5, neckY + upY * 1.5);
  for (let i = 3; i >= 0; i -= 1) {
    const s = back[i][0];
    const bow = -curl * 4 * s * (1 - s);
    outline.push(hipX + upX * BODY.torso * s + fX * (bow + back[i][2]), hipY + upY * BODY.torso * s + fY * (bow + back[i][2]));
  }
  outline.push(hipX - upX * 2, hipY - upY * 2);
  out[11] = smooth(outline);

  // Head on a short neck, turned on its own.
  const turn = pose[4];
  const hc = Math.cos(turn * RAD);
  const hs = Math.sin(turn * RAD);
  // Lying down, the back of the head rests on the mat.
  const ahead = rules.root === 1 ? 0.4 : 3.2;
  const size = 0.82;
  const headX = neckX + hc * ahead + hs * 15.6;
  const headY = neckY + hs * ahead - hc * 15.6;
  const throat = older ? 5.7 : 4.7;
  out[10] = limb(neckX - upX * 4, neckY - upY * 4, throat + 1, headX - hc * 3.4, headY - hs * 3.4, throat);
  out[12] = place(older ? HEAD_B_SHAPE : HEAD_SHAPE, headX, headY, turn, size);
  out[13] = place(older ? HAIR_B_SHAPE : HAIR_SHAPE, headX, headY, turn, size);
  out[14] = place(older ? BEARD_SHAPE : STRAND_SHAPE, headX, headY, turn, size);
  out[15] = place(EAR_SHAPE, headX, headY, turn, size);
  out[16] = place(FACE_SHAPE, headX, headY, turn, size);

  // The side seam of the trousers, hip to hem.
  out[17] = `M${n(hipX + (j[6] - hipX) * 0.3)} ${n(hipY + (j[7] - hipY) * 0.3)}L${n(j[6])} ${n(j[7])}L${n(j[6] + (j[8] - j[6]) * 0.86)} ${n(j[7] + (j[9] - j[7]) * 0.86)}`;

  const open = rules.grip === 0;
  const farArm = arm(j, 18, open || rules.grip === 7 || rules.grip === 8 || rules.farSpace === 0, rules.farSpace === 0, rules.palm, full);
  out[2] = farArm[0];
  out[3] = farArm[1];
  const nearArm = arm(j, 14, open || rules.nearSpace === 0, rules.nearSpace === 0, rules.palm, full);
  out[21] = nearArm[0];
  out[22] = nearArm[1];

  const grip = rules.grip;
  const nX = j[16];
  const nY = j[17];
  const wX = j[20];
  const wY = j[21];
  let near: string[] = [];
  let far: string[] = [];
  if (grip === 1 || grip === 7) {
    // Pressing up from a stand, the wrists turn a little as the weights pass the head.
    const raised = rules.root === 1 ? 0 : Math.max(0, Math.min(1, (j[5] - nY) / 59));
    const long = 1 - 0.4 * Math.sin(Math.PI * raised);
    near = dumbbell(nX, nY, (nY - j[15]) / BODY.foreArm, -(nX - j[14]) / BODY.foreArm, long);
    if (grip === 1) far = dumbbell(wX, wY, (wY - j[19]) / BODY.foreArm, -(wX - j[18]) / BODY.foreArm, long);
  } else if (grip === 2 || grip === 8) {
    // Hangs down below a low hand, and rests back along the arm above a raised one.
    const up = Math.max(0, Math.min(1, (j[5] - nY + 12) / 30));
    const down = Math.PI / 2;
    let rest = Math.atan2(nY - j[15], nX - j[14]) + Math.PI * (rules.root === 1 ? 0.86 : -0.86);
    if (rest < down - Math.PI) rest += Math.PI * 2;
    if (rest > down + Math.PI) rest -= Math.PI * 2;
    const a = down + (rest - down) * up;
    near = kettlebell(nX, nY, Math.cos(a), Math.sin(a));
    if (grip === 2) far = kettlebell(wX, wY, Math.cos(a), Math.sin(a));
  } else if (grip === 3) near = dumbbell(nX + fX * 4 - upX * 5, nY + fY * 4 - upY * 5, upX, upY, 1);
  else if (grip === 4) near = kettlebell(nX + fX * 4, nY + fY * 4, -upX, -upY);
  else if (grip === 6) near = dumbbell(hipX + upX * 6 + fX * 20, hipY + upY * 6 + fY * 20, upX, upY, 1);
  if (grip === 5) {
    const fromX = rules.bandX;
    const fromY = rules.bandY;
    out[18] = `M${rules.farSpace === 0 ? '' : `${n(wX)} ${n(wY)}L`}${n(fromX)} ${n(fromY)}L${n(nX)} ${n(nY)}`;
    const bx = (fromX - nX);
    const by = (fromY - nY);
    const bd = Math.sqrt(bx * bx + by * by) || 1;
    out[20] = limb(nX - (by / bd) * 5.6, nY + (bx / bd) * 5.6, 2, nX + (by / bd) * 5.6, nY - (bx / bd) * 5.6, 2);
  } else if (near.length > 0) {
    // A kettlebell is cast in one piece; a dumbbell has a bar of its own.
    const cast = grip === 2 || grip === 4 || grip === 8;
    out[19] = cast ? near[0] + near[1] : near[0];
    if (!cast) out[20] = near[1];
    if (far.length > 0) out[1] = far[0] + far[1];
  }

  if (rules.travel > 0) {
    // Marks on the floor pass at the speed of the planted foot, and thin out at both ends.
    const gap = rules.travel / 2;
    let d = '';
    for (let i = 0; i < 7; i += 1) {
      const x = 18 + ((i * gap - phase * rules.travel) % (gap * 6) + gap * 6) % (gap * 6);
      const near = Math.min(1, Math.max(0, Math.min(x - 24, 214 - x) / 34));
      if (near > 0.02) d += `M${n(x - 7 * near)} 236L${n(x + 7 * near)} 236`;
    }
    out[0] = d || 'M0 0';
  }
  return out;
}
