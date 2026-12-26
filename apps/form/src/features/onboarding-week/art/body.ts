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
  nearLeg: 7, nearShoe: 8, nearSole: 9, neck: 10, torso: 11, head: 12, hair: 13, streak: 14, blush: 15, face: 16,
  sheen: 17, band: 18, nearTool: 19, toolGrip: 20, nearArm: 21, nearSleeve: 22, tie: 23,
} as const;
export const LAYER_COUNT = 24;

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

const HEAD_SHAPE: readonly (readonly number[])[] = [
  [0, 1, -15.5],
  [2, 9.5, -15.5, 14.2, -9.5, 14, -3.2],
  [2, 14.6, -1.4, 17.6, 1.6, 17, 3.4],
  [2, 16.5, 4.7, 14.4, 4.4, 14.1, 5.4],
  [2, 14, 6.6, 14.6, 7.4, 14, 8.8],
  [2, 13.4, 13.6, 8.6, 16, 3.6, 15],
  [2, -6, 13.6, -14, 8, -14, -1.4],
  [2, -14, -10, -7.5, -15.5, 1, -15.5],
  [3],
];
const HAIR_SHAPE: readonly (readonly number[])[] = [
  [0, 14.8, -8],
  [2, 9.8, -6, 4.6, -8.6, 1.6, -4.4],
  [2, 0.4, -2.6, 0.2, -0.8, -1.4, -0.6],
  [2, -4.8, -0.4, -5.2, 4.4, -3.6, 6.6],
  [2, -4.8, 11.4, -10.4, 13, -13.6, 9.2],
  [2, -17.4, 4.6, -18.4, -1.4, -17.6, -6.4],
  [2, -22.6, -7.6, -24.2, -14.6, -20.2, -18.4],
  [2, -16.6, -21.8, -10.6, -20.8, -8.8, -18.4],
  [2, 2.4, -23.6, 15.8, -18.8, 16.6, -11.6],
  [2, 16.8, -9.6, 16, -8.4, 14.8, -8],
  [3],
];
const STREAK_SHAPE: readonly (readonly number[])[] = [
  [0, 12.4, -14.8],
  [2, 4, -17.8, -7.4, -14.6, -11.8, -4.6],
  [2, -8.4, -11, -0.4, -14, 6.4, -12.8],
  [2, 9.4, -12.3, 12.4, -11.8, 14, -11.8],
  [2, 14, -13, 13.4, -14.2, 12.4, -14.8],
  [3],
];
const TIE_SHAPE: readonly (readonly number[])[] = [
  [0, -10.4, -18.8],
  [2, -12.4, -14.6, -14.4, -11.4, -17.8, -8.2],
];
// An open eye and a small smile, each a soft line.
const FACE_SHAPE: readonly (readonly number[])[] = [
  [0, 9.9, -2.3],
  [1, 10, -0.5],
  [0, 12.5, 8.2],
  [2, 11.6, 9.8, 9.8, 10.1, 8.3, 8.7],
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
  // Soft wide trousers: one long taper to the knee, and barely any after it.
  return limb(hipX, hipY, wide, kneeX, kneeY, 9.9) + limb(kneeX, kneeY, 9.9, ankleX, ankleY, 7.7);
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
  const heelX = x - 20 * c + 7 * s;
  const heelY = y - 20 * s - 7 * c;
  const ballX = x + 5.6 * s;
  const ballY = y - 5.6 * c;
  const tipX = x + 7 * tc + 4.6 * ts;
  const tipY = y + 7 * ts - 4.6 * tc;
  const upper = limb(heelX, heelY, 7, ballX, ballY, 5.6) + limb(ballX, ballY, 5.6, tipX, tipY, 4.6)
    + limb(j[joint + 2], j[joint + 3], 6.8, x - 8 * c + 6 * s, y - 8 * s - 6 * c, 6);
  const sole = `M${n(x - 22 * c + 1.4 * s)} ${n(y - 22 * s - 1.4 * c)}L${n(x + 1.4 * s)} ${n(y - 1.4 * c)}L${n(x + 8.6 * tc + 1.4 * ts)} ${n(y + 8.6 * ts - 1.4 * tc)}`;
  return [upper, sole];
}

function arm(j: readonly number[], at: number, open: boolean, resting: boolean, palm: number): string[] {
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
  const thumb = resting ? 4.6 : 6.4;
  let skin = limb(sx, sy, 7.4, ex, ey, 6.1) + limb(ex, ey, 6.1, hx, hy, 4.4);
  if (open) skin += limb(hx, hy, 5, hx + fx * 7.4, hy + fy * 7.4, 3.3) + limb(hx, hy, 3, hx + fx * 3 + fy * thumb, hy + fy * 3 - fx * thumb, 2.3);
  else skin += dot(hx, hy, 5.8);
  const sleeve = limb(sx, sy, 10, sx + (ex - sx) * 0.62, sy + (ey - sy) * 0.62, 8.4);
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
  const near = 8 * long;
  const far = 18.5 * long;
  const end = 21 * long;
  const round = Math.min(4.4, (far - near) / 2.2);
  return [
    block(x, y, ax, ay, near, far, 9.4, round) + block(x, y, -ax, -ay, near, far, 9.4, round),
    limb(x - ax * end, y - ay * end, 2.3, x + ax * end, y + ay * end, 2.3),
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
    `M${at(9.5, 0)}C${at(9.5, 8)} ${at(15, 13)} ${at(21.5, 13)}C${at(27, 13)} ${at(30, 10.5)} ${at(32.5, 7)}`
      + `L${at(32.5, -7)}C${at(30, -10.5)} ${at(27, -13)} ${at(21.5, -13)}C${at(15, -13)} ${at(9.5, -8)} ${at(9.5, 0)}Z`,
    // One loop, wide enough to show on both sides of the hand.
    `M${at(17, -10)}C${at(7, -11.5)} ${at(-1.5, -10)} ${at(-1.5, -5)}L${at(-1.5, 5)}C${at(-1.5, 10)} ${at(7, 11.5)} ${at(17, 10)}`
      + `L${at(17, 5)}C${at(9, 7.6)} ${at(3, 7)} ${at(3, 4)}L${at(3, -4)}C${at(3, -7)} ${at(9, -7.6)} ${at(17, -5)}Z`,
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

  out[4] = leg(j, 22, 10.4, 10);
  const farShoe = shoe(pose, j, 9, 10);
  out[5] = farShoe[0];
  out[6] = farShoe[1];
  out[7] = leg(j, 0, 13.8, 6);
  const nearShoe = shoe(pose, j, 5, 6);
  out[8] = nearShoe[0];
  out[9] = nearShoe[1];

  // Torso: a soft shape round a spine that can round a little.
  const curl = pose[3];
  const back = [[0.1, 13.4, 13], [0.38, 11.4, 11.6], [0.7, 13, 12.8], [0.9, 9.6, 9.4]];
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
  const headX = neckX + hc * 4.5 + hs * 19.5;
  const headY = neckY + hs * 4.5 - hc * 19.5;
  out[10] = limb(neckX - upX * 3, neckY - upY * 3, 6.4, headX - hc * 3, headY - hs * 3, 6.6);
  out[12] = place(HEAD_SHAPE, headX, headY, turn, 1.06);
  out[13] = place(HAIR_SHAPE, headX, headY, turn, 1.06);
  out[14] = place(STREAK_SHAPE, headX, headY, turn, 1.06);
  out[23] = place(TIE_SHAPE, headX, headY, turn, 1.06);
  out[16] = place(FACE_SHAPE, headX, headY, turn, 1.06);
  out[15] = dot(headX + (hc * 5.8 - hs * 4.4) * 1.06, headY + (hs * 5.8 + hc * 4.4) * 1.06, 3);

  // Light along the silk: thigh, shin and back.
  const tx = (j[6] - hipX) / BODY.thigh;
  const ty = (j[7] - hipY) / BODY.thigh;
  const shx = (j[8] - j[6]) / BODY.shank;
  const shy = (j[9] - j[7]) / BODY.shank;
  out[17] = limb(hipX + tx * 15 + ty * 6.4, hipY + ty * 15 - tx * 6.4, 1.1, hipX + tx * 35 + ty * 4.8, hipY + ty * 35 - tx * 4.8, 1.9)
    + limb(j[6] + shx * 7 + shy * 4.4, j[7] + shy * 7 - shx * 4.4, 1.9, j[6] + shx * 27 + shy * 2.4, j[7] + shy * 27 - shx * 2.4, 0.9);

  const open = rules.grip === 0;
  const farArm = arm(j, 18, open || rules.grip === 7 || rules.grip === 8 || rules.farSpace === 0, rules.farSpace === 0, rules.palm);
  out[2] = farArm[0];
  out[3] = farArm[1];
  const nearArm = arm(j, 14, open || rules.nearSpace === 0, rules.nearSpace === 0, rules.palm);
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
    out[20] = limb(nX - (by / bd) * 6.5, nY + (bx / bd) * 6.5, 3, nX + (by / bd) * 6.5, nY - (bx / bd) * 6.5, 3);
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
