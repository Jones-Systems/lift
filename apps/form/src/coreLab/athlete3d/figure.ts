// Loads the 3D body file and turns it into a dressed person: skin, short hair, plain shoes, and a tee and trousers that
// hang over the body (cloth.ts). The loader and the shoe smoothing are adapted from design/form-figure-engine/view.
import { bump, cutShell, drape, even, noise, normals, relax, setWeights, smooth, type Shell } from './cloth';
import type { Build } from './people';
import { growBob } from './bob';
import { loftShoe } from './shoe';

export type FigureHeader = { schema: string; lo: number[]; hi: number[]; count: number; bones: string[]; bind: number[][]; views: Record<string, [number, number, string]>; bytes: number; adler: number };
export type Figure = { count: number; joints: string[]; /** Where each joint sits in the sculpted pose, then the turn from the solver's rest pose to it (xyzw). */ bind: number[][]; base: Float32Array; indices: Uint32Array; bones: Uint8Array; weights: Uint8Array; ao: Float32Array };
/** `extra` is contact shade, share of arm, share of head and what the point is made of (see MADE). On clothes the third is metres to the hem, on shoes the middle two are the way from heel to toe and from side to side. */
export type Surface = { pos: Float32Array; nor: Float32Array; rest: Float32Array; extra: Float32Array; bones: Uint8Array; weights: Uint8Array; indices: Uint32Array };
export const MADE = { skin: 0, tee: 1, trousers: 2, shoe: 3, hair: 4 } as const;
/** The middle and size of the left eyeball. */
export const EYE = [0.0329, 1.578, 0.1218], EYE_R = 0.0144;

function adler32(b: Uint8Array): number {
  let x = 1, y = 0;
  for (let i = 0; i < b.length;) { const end = Math.min(i + 3800, b.length); for (; i < end; i += 1) { x += b[i]; y += x; } x %= 65521; y %= 65521; }
  return ((y << 16) | x) >>> 0;
}

export function readFigure(header: FigureHeader, bin: ArrayBuffer): Figure {
  if (header.schema !== 'form.figure/2') throw new Error('This figure file is a newer or unknown format');
  // The index and the mesh are two files. A stale one paired with the other would draw a tangle instead of failing.
  if (bin.byteLength !== header.bytes || adler32(new Uint8Array(bin)) !== header.adler) throw new Error('The figure files do not match');
  const { lo, hi, views, count } = header, u8 = (k: string) => new Uint8Array(bin, views[k][0], views[k][1]), pos = new Uint16Array(bin, views.pos[0], views.pos[1]);
  return {
    count, joints: header.bones, bind: header.bind, base: Float32Array.from(pos, (p, i) => lo[i % 3] + p / 65535 * (hi[i % 3] - lo[i % 3])),
    indices: views.idx[2] === 'u2' ? Uint32Array.from(new Uint16Array(bin, views.idx[0], views.idx[1])) : new Uint32Array(bin, views.idx[0], views.idx[1]),
    bones: u8('bone'), weights: u8('weight'), ao: Float32Array.from(u8('ao'), x => x / 255),
  };
}

/** Lines the clothes follow on the body standing still, in metres. */
const HEM = 0.872, WAIST = 0.93, SLEEVE = 0.74, CUFF = 0.1, KNEE = 0.2;
/** How far below its neckline a point of the skin lies. */
const neckline = (x: number, y: number, z: number) => 1.456 - 0.056 * smooth(-0.045, 0.075, z) + 1.6 * x * x - y;
/** Below 0 inside the hair: how far a point lies under the hairline, which runs over the brow, down before the ear, over it and on to the nape. The ear itself has none. */
export function hairAt(x: number, y: number, z: number, recede: number): number {
  const a = Math.atan2(Math.abs(x), z - 0.02);
  return 1.638 + 0.014 * recede + (0.008 + 0.014 * recede) * smooth(0.2, 0.7, a) - (0.084 + 0.028 * recede) * smooth(0.82, 1.2, a) + 0.018 * smooth(1.24, 1.32, a) - 0.026 * smooth(1.6, 1.78, a) - 0.046 * smooth(1.8, 2.3, a) - y
    + 0.06 * smooth(0.0785, 0.081, Math.abs(x)) * smooth(1.594, 1.588, y);
}
export const hairGLSL = `float hairAt(vec3 p, float r){ float a=atan(abs(p.x),p.z-.02);
  return 1.638+.014*r+(.008+.014*r)*smoothstep(.2,.7,a)-(.084+.028*r)*smoothstep(.82,1.2,a)+.018*smoothstep(1.24,1.32,a)-.026*smoothstep(1.6,1.78,a)-.046*smoothstep(1.8,2.3,a)-p.y
    +.06*smoothstep(.0785,.081,abs(p.x))*(1.-smoothstep(1.588,1.594,p.y)); }`;

/** Dresses a person. It pauses between its parts, so whoever runs it can let the screen draw in between. */
export function* dressing(fig: Figure, build: Build): Generator<void, Surface> {
  const { count, base, joints, indices } = fig, pos = base.slice(), arm = new Float32Array(count), head = new Float32Array(count), hand = new Float32Array(count);
  const isArm = joints.map(n => /^(hum|ulna|rad|elbH|hand|th[ABC]|[imrl]\d)/.test(n)), isHand = joints.map(n => /^(hand|th[ABC]|[imrl]\d)/.test(n)), isHead = joints.map(n => n === 'head');
  for (let v = 0; v < count; v += 1) for (let j = 0; j < 4; j += 1) { const w = fig.weights[v * 4 + j] / 255, b = fig.bones[v * 4 + j]; if (isArm[b]) arm[v] += w; if (isHead[b]) head[v] += w; if (isHand[b]) hand[v] += w; }
  const J = (n: string) => fig.bind[joints.indexOf(n)], shoulder = J('humL'), elbow = J('ulnaL'), axis = [0, 1, 2].map(i => elbow[i] - shoulder[i]), long = Math.hypot(axis[0], axis[1], axis[2]);
  const down = (v: number) => ((Math.abs(base[v * 3]) - shoulder[0]) * axis[0] + (base[v * 3 + 1] - shoulder[1]) * axis[1] + (base[v * 3 + 2] - shoulder[2]) * axis[2]) / long / long;

  // The body itself. Leaner arms and neck, or a softer middle, on the same skeleton.
  const raise = new Float32Array(count), soft = new Float32Array(count), { lean, belly, chest, fine, broad } = build;
  for (let v = 0; v < count; v += 1) {
    const x = base[v * 3], ax = Math.abs(x), y = base[v * 3 + 1], z = base[v * 3 + 2], trunk = 1 - Math.max(arm[v], head[v]), jaw = head[v] * bump(y, 1.51, 0.032) * smooth(0.028, 0.05, ax);
    const hair = head[v] > 0.5 ? smooth(-0.002, 0.027, -hairAt(ax, y, z, build.recede)) * (0.4 + 0.6 * smooth(1.59, 1.66, y)) : 0;
    let r = hair * (build.hair + 0.0022 * noise(x * 70, y * 70, z * 70));
    r += -lean * (0.0065 * arm[v] * (1 - hand[v]) + 0.0018 * hand[v] + 0.008 * bump(y, 1.45, 0.05) * (1 - head[v]) * (1 - arm[v]) + 0.012 * trunk * bump(y, 1.09, 0.09) + 0.004 * jaw);
    r += belly * trunk * (0.034 * bump(y, 1.04, 0.1) * smooth(-0.05, 0.1, z) + 0.012 * bump(y, 1.03, 0.12)) + belly * 0.0035 * jaw;
    r -= fine * ((0.003 + 0.005 * smooth(0.6, 0.2, down(v))) * arm[v] * (1 - hand[v]) + 0.0012 * hand[v] + 0.005 * bump(y, 1.435, 0.035) * (1 - arm[v]));
    if (z > 0) r += chest * trunk * 0.02 * Math.exp(-(((ax - 0.07) / 0.075) ** 2) - ((y - 1.215) / 0.065) ** 2);
    raise[v] = r; soft[v] = Math.max((1 - hand[v]) * arm[v] * 0.8, hair * 0.85, y > 0.2 && y < 1.46 ? trunk * 0.5 : 0);
  }
  relax(pos, 3, indices, 12, soft);
  const up = normals(pos, indices);
  for (let o = 0; o < pos.length; o += 1) pos[o] += up[o] * raise[(o / 3) | 0];
  // Another frame and another face on the same skeleton: every step is a smooth push, small enough that no joint notices.
  if (fine || broad) for (let v = 0; v < count; v += 1) {
    const o = v * 3, ax = Math.abs(base[o]), y = base[o + 1], z = base[o + 2], s = Math.sign(base[o]), trunk = 1 - Math.max(arm[v], head[v]);
    pos[o] -= s * fine * 0.019 * smooth(0.07, 0.17, ax) * (arm[v] > 0.02 ? 1 - smooth(0.15, 0.85, down(v)) : smooth(1.22, 1.36, y)) * smooth(1.2, 1.3, y);
    pos[o] += s * fine * trunk * smooth(0.04, 0.13, ax) * (0.011 * bump(y, 0.9, 0.075) + 0.006 * bump(y, 0.78, 0.07) - 0.006 * bump(y, 1.12, 0.06));
    pos[o + 1] -= fine * 0.013 * smooth(0.05, 0.19, ax) * smooth(1.2, 1.38, y) * (arm[v] > 0.02 ? 1 - smooth(0.1, 0.6, down(v)) : 1);
    if (y < 1.4 || arm[v] > 0.1) continue;
    const front = smooth(0.09, 0.125, z), mid = Math.exp(-((ax / 0.015) ** 2)), jaw = smooth(1.565, 1.5, y) * smooth(1.42, 1.46, y);
    pos[o] *= 1 + jaw * (broad * 0.05 - fine * 0.085) - fine * (0.03 * bump(y, 1.6, 0.05) + -0.05 * bump(y, 1.507, 0.012) * smooth(0.1, 0.12, z) * smooth(0.05, 0.03, ax)) + (ax < 0.024 ? (broad * 0.12 - fine * 0.13) * bump(y, 1.537, 0.011) * smooth(0.13, 0.142, z) : 0);
    pos[o + 1] += fine * (0.004 * smooth(1.49, 1.458, y) * smooth(0.06, 0.1, z) + 0.0026 * bump(y, 1.508, 0.015) * front * smooth(0.045, 0.02, ax) + 0.0022 * bump(ax, 0.021, 0.011) * bump(y, 1.591, 0.0075) * front);
    pos[o + 2] += fine * (-0.0035 * bump(y, 1.516, 0.018) * front * smooth(0.036, 0.01, ax) - 0.0055 * mid * bump(y, 1.542, 0.013) * front - 0.0036 * bump(y, 1.606, 0.011) * front * smooth(0.055, 0.04, ax) + 0.0015 * bump(y, 1.632, 0.014) * front - 0.0035 * bump(y, 1.47, 0.014) * front - 0.004 * bump(y, 1.432, 0.02) * mid * smooth(0.05, 0.07, z) + 0.0018 * bump(y, 1.545, 0.018) * bump(ax, 0.043, 0.014));
  }
  // The sculpt's lips stand a little open. Here they rest closed.
  for (let v = 0; v < count; v += 1) { const x = Math.abs(base[v * 3]), y = base[v * 3 + 1]; if (base[v * 3 + 2] > 0.1 && x < 0.034 && y > 1.48 && y < 1.53) pos[v * 3 + 1] += (y > 1.5066 ? -1 : 1) * 0.0023 * Math.exp(-(((y - 1.5066) / 0.008) ** 2)) * (1 - smooth(0.02, 0.031, x)); }
  // A trace of ease: the corners of the mouth lie a little higher, the lower lip is not pulled in, and the brow does not press down.
  for (let v = 0; v < count; v += 1) {
    const x = Math.abs(base[v * 3]), y = base[v * 3 + 1]; if (base[v * 3 + 2] < 0.08) continue;
    pos[v * 3 + 1] += 0.0044 * bump(x, 0.029, 0.013) * bump(y, 1.506, 0.012) + 0.0044 * bump(x, 0.02, 0.022) * bump(y, 1.6, 0.013);
    if (base[v * 3 + 2] > 0.12) pos[v * 3 + 2] += 0.0024 * bump(y, 1.4995, 0.0058) * smooth(0.025, 0.006, x) + 0.0008 * bump(y, 1.511, 0.004) * smooth(0.02, 0.004, x);
  }
  // And its eyes stare. The upper lids come down and the lower ones up a little, turning on the eyeball.
  for (let v = 0; v < count; v += 1) {
    const side = base[v * 3] > 0 ? 1 : -1, ex = base[v * 3] * side - EYE[0], ey = base[v * 3 + 1] - EYE[1], ez = base[v * 3 + 2] - EYE[2], far = Math.hypot(ex, ey, ez);
    if (far < EYE_R + 0.0003 || far > EYE_R + 0.013 || ez < -0.002) continue;
    const near = 1 - smooth(EYE_R + 0.002, EYE_R + 0.0125, far), turn = near * (0.38 * smooth(-0.002, 0.003, ey) - 0.12 * smooth(0.001, -0.004, ey)), c = Math.cos(turn), n = Math.sin(turn);
    pos[v * 3 + 1] += ey * c - ez * n - ey; pos[v * 3 + 2] += ey * n + ez * c - ez;
  }

  yield;
  // Where each garment lies, in metres to its nearest edge.
  const tee = new Float32Array(count), legs = new Float32Array(count);
  for (let v = 0; v < count; v += 1) {
    const x = base[v * 3], y = base[v * 3 + 1], z = base[v * 3 + 2];
    tee[v] = head[v] > 0.6 ? -1 : arm[v] > 0.5 ? (SLEEVE - down(v)) * long : Math.min(y - HEM, neckline(x, y, z));
    legs[v] = arm[v] > 0.5 ? -1 : Math.min(y - CUFF, WAIST - y);
  }
  const trunkPoints: number[][] = [], legPoints: Record<number, number[][]> = { 1: [], [-1]: [] };
  for (let v = 0; v < count; v += 1) if (arm[v] < 0.06) { const p = [pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]], y = p[1]; if (y > 0.74 && y < 1.36) trunkPoints.push(p); if (y > 0.112 && y < 0.86) legPoints[p[0] > 0 ? 1 : -1].push(p); }
  // Trousers fall over the heel of the shoe and break on its instep in front.
  const feet = (['L', 'R'] as const).map(S => { const own: number[][] = []; for (let v = 0; v < count; v += 1) if (arm[v] < 0.5 && base[v * 3 + 1] < 0.11 && base[v * 3] > 0 === (S === 'L')) own.push([base[v * 3], base[v * 3 + 1], base[v * 3 + 2]]); return { ...loftShoe(own, J('foot' + S), J('toe' + S)), foot: joints.indexOf('foot' + S), front: joints.indexOf('toe' + S) }; });
  for (const f of feet) for (let o = 0; o < f.pos.length; o += 3) if (f.pos[o + 2] < J('footL')[2] + 0.012 && f.pos[o + 1] > 0.026) legPoints[f.pos[o] > 0 ? 1 : -1].push([f.pos[o], f.pos[o + 1], f.pos[o + 2]]);
  const hip = J('femL'), knee = J('tibL'), ankle = J('footL'), middle = (): [number, number] => [0, 0.015];
  const line = (side: number) => (y: number): [number, number] => { const [a, b] = y > knee[1] ? [hip, knee] : [knee, ankle], t = Math.min(1.2, Math.max(-0.2, (a[1] - y) / (a[1] - b[1]))); return [side * (a[0] + (b[0] - a[0]) * t), a[2] + (b[2] - a[2]) * t]; };
  const over = drape(trunkPoints, 0.8, 1.32, middle, y => 0.009 + 0.01 * smooth(1.05, 0.88, y), a => 0.3 + 0.2 * Math.cos(a) ** 2);
  const hips = drape(trunkPoints, 0.74, 0.96, middle, y => 0.005 - 0.014 * smooth(0.885, 0.925, y), () => 0.4, 10), leg: Record<number, ReturnType<typeof drape>> = {}; yield;
  for (const side of [1, -1]) { leg[side] = drape(legPoints[side], 0.02, 0.84, line(side), y => 0.007 + 0.012 * smooth(0.42, 0.14, y), () => 0.11, 44); yield; }
  // A point almost on a line would leave a sliver there, so it counts as outside and its neighbours close the gap.
  for (const line of [tee, legs]) for (let v = 0; v < count; v += 1) if (line[v] > 0 && line[v] < 0.0035) line[v] = -1e-6;
  const source = { rest: base, indices, bones: fig.bones, weights: fig.weights, ao: fig.ao };

  const top = cutShell(source, pos, tee), pants = cutShell(source, pos, legs);
  yield;
  // Every edge point goes exactly on its line first, so a hem is straight and a cuff level.
  const seam = (v: number, by: number, way: readonly number[]) => { for (let k = 0; k < 3; k += 1) top.pos[v * 3 + k] += way[k] * by; }, along = (v: number) => axis.map((a, k) => (k || top.rest[v * 3] > 0 ? a : -a) / long);
  for (let v = 0; v < top.hem.length; v += 1) if (top.hem[v] < 1e-5) { const x = top.rest[v * 3], y = top.rest[v * 3 + 1], z = top.rest[v * 3 + 2]; if (share(top, v, isArm) > 0.5) seam(v, (SLEEVE - ((Math.abs(x) - shoulder[0]) * axis[0] + (y - shoulder[1]) * axis[1] + (z - shoulder[2]) * axis[2]) / long / long) * long, along(v)); else if (y < 1.1) seam(v, HEM - y, [0, 1, 0]); else seam(v, neckline(x, y, z), [0, 1, 0]); }
  const cutAt = top.pos.slice(); relax(top.pos, 3, top.indices, 46, loose(top)); yield; relax(pants.pos, 3, pants.indices, 30, loose(pants).map((k, v) => k * smooth(0.62, 0.76, pants.rest[v * 3 + 1]))); relax(top.ao, 1, top.indices, 12); relax(pants.ao, 1, pants.indices, 12);
  yield;
  // The tee: sleeves stand off the arm, the trunk hangs from chest and shoulder blades.
  // Near a hem, points may move out or in but not across it, or the edge would fray.
  for (let v = 0; v < top.hem.length; v += 1) { const o = v * 3, stay = 1 - smooth(0.008, 0.03, top.hem[v]); if (stay > 0) { const way = share(top, v, isArm) > 0.5 ? along(v) : [0, 1, 0], off = way.reduce((m, w, k) => m + w * (cutAt[o + k] - top.pos[o + k]), 0) * stay; for (let k = 0; k < 3; k += 1) top.pos[o + k] += way[k] * off; } }
  const teeUp = normals(top.pos, top.indices), n = joints.indexOf('pelvis'), thigh = joints.map(b => /^(fem|hipH)/.test(b));
  for (let v = 0; v < top.pos.length / 3; v += 1) {
    const o = v * 3, rx = top.rest[o], y = top.rest[o + 1], a = share(top, v, isArm), t = ((Math.abs(rx) - shoulder[0]) * axis[0] + (y - shoulder[1]) * axis[1] + (top.rest[o + 2] - shoulder[2]) * axis[2]) / long / long;
    const off = 0.008 + 0.008 * smooth(0.15, SLEEVE, t) * a; for (let k = 0; k < 3; k += 1) top.pos[o + k] += teeUp[o + k] * off;
    hang(top.pos, o, over, smooth(1.34, 1.24, y) * (1 - smooth(0.05, 0.6, a)));
    const rz = top.rest[o + 2], fold = crease(rx * 17 + y * 7 * Math.sign(rx), y * 5, rz * 17) * 0.0062 * smooth(1.3, 1, y) * (1 - a) + crease(rx * 14 + 3, y * 17 + Math.abs(rx) * 20, rz * 14) * 0.004 * smooth(1.42, 1.3, y);
    for (let k = 0; k < 3; k += 1) top.pos[o + k] += teeUp[o + k] * fold;
    // The hem goes with the hips, not with the thighs.
    const w = new Map<number, number>(); for (let k = 0; k < 4; k += 1) { const b = top.bones[v * 4 + k], x = top.weights[v * 4 + k]; if (thigh[b]) { w.set(b, (w.get(b) ?? 0) + x * 0.45); w.set(n, (w.get(n) ?? 0) + x * 0.55); } else w.set(b, (w.get(b) ?? 0) + x); } setWeights(top, v, w);
  }
  yield;
  const pantsUp = normals(pants.pos, pants.indices), shank: Record<number, number> = {}; joints.forEach((b, i) => { if (/^(foot|toe)/.test(b)) shank[i] = joints.indexOf('tib' + b.slice(-1)); });
  for (let o = 0; o < pants.pos.length; o += 1) pants.pos[o] += pantsUp[o] * 0.004;
  // The shin has edges that cloth does not follow, so its points gather there. Between fittings they spread out evenly again.
  // The cuffs reach the shoes: longer at the heel, resting on the instep in front.
  const reach = (o: number) => { const y = pants.rest[o + 1], cuff = 0.034 + 0.046 * smooth(-0.05, 0.02, pants.rest[o + 2]), t = pants.hem[o / 3] < 1e-5 ? 0 : (y - CUFF) / (KNEE - CUFF); if (y < KNEE) pants.pos[o + 1] = cuff + (KNEE - cuff) * Math.max(0, t); };
  const free = pants.hem.map((h, v) => smooth(0.001, 0.02, h) * smooth(CUFF, KNEE, pants.rest[v * 3 + 1]));
  for (let round = 0; round < 5; round += 1) {
    yield;
    if (round) relax(pants.pos, 3, pants.indices, 8, free);
    for (let o = 0; o < pants.pos.length; o += 3) {
      const y = pants.rest[o + 1], side = pants.rest[o] > 0 ? 1 : -1, high = smooth(0.75, 0.84, y), was = [pants.pos[o], pants.pos[o + 2]]; reach(o); hang(pants.pos, o, leg[side], 1); const lower = [pants.pos[o], pants.pos[o + 2]]; pants.pos[o] = was[0]; pants.pos[o + 2] = was[1]; hang(pants.pos, o, hips, 1);
      pants.pos[o] = lower[0] * (1 - high) + pants.pos[o] * high; pants.pos[o + 2] = lower[1] * (1 - high) + pants.pos[o + 2] * high;
      if (y < 0.8) pants.pos[o] = side * Math.max(0.003, pants.pos[o] * side);
    }
  }
  for (let v = 0; v < pants.pos.length / 3; v += 1) {
    const o = v * 3, x = pants.rest[o], y = pants.rest[o + 1], z = pants.rest[o + 2], side = x > 0 ? 1 : -1, high = smooth(0.75, 0.84, y);
    const fold = crease(x * 11 + 7, y * 17 + z * 12, z * 11) * (0.0015 + 0.005 * smooth(0.34, 0.14, y) + 0.004 * bump(y, 0.5, 0.08)) + crease(x * 15, y * 4 + 3, z * 15) * 0.005 * bump(y, 0.68, 0.14);
    const [ax, az] = leg[side].axis(y), out = Math.hypot(pants.pos[o] - ax * (1 - high), pants.pos[o + 2] - az) || 1; pants.pos[o] += (pants.pos[o] - ax * (1 - high)) / out * fold; pants.pos[o + 2] += (pants.pos[o + 2] - az) / out * fold;
    const w = new Map<number, number>(); for (let k = 0; k < 4; k += 1) { const b = shank[pants.bones[v * 4 + k]] ?? pants.bones[v * 4 + k]; w.set(b, (w.get(b) ?? 0) + pants.weights[v * 4 + k]); } setWeights(pants, v, w);
  }
  yield;
  relax(top.pos, 3, top.indices, 3); relax(pants.pos, 3, pants.indices, 3); relax(pants.pos, 3, pants.indices, 9, free);
  for (let v = 0; v < top.hem.length; v += 1) { const o = v * 3, stay = 1 - smooth(0.012, 0.035, top.hem[v]); if (stay > 0) { const way = share(top, v, isArm) > 0.5 ? along(v) : [0, 1, 0]; seam(v, way.reduce((m, w, k) => m + w * (cutAt[o + k] - top.pos[o + k]), 0) * stay, way); } }
  // The collar lies on the neck all the way round, so nobody looks hollow from above.
  for (let v = 0; v < top.hem.length; v += 1) { const o = v * 3, k = (1 - smooth(0.012, 0.05, top.hem[v])) * smooth(1.3, 1.36, top.rest[o + 1]) * (1 - share(top, v, isArm)); if (k > 0) for (let i = 0; i < 3; i += 1) top.pos[o + i] += (cutAt[o + i] + teeUp[o + i] * 0.0035 - top.pos[o + i]) * k; }
  for (let o = 0; o < pants.pos.length; o += 3) reach(o);
  even(top, 70); even(pants, 40);

  yield;
  // What clothes cover is left out, so nothing can poke through them.
  const hidden = (v: number) => tee[v] > 0.03 || (arm[v] < 0.5 && base[v * 3 + 1] < HEM + 0.03);
  const keep: number[] = []; for (let i = 0; i < indices.length; i += 3) if (!(hidden(indices[i]) && hidden(indices[i + 1]) && hidden(indices[i + 2]))) keep.push(indices[i], indices[i + 1], indices[i + 2]);
  const nor = normals(pos, indices), slot = new Map<number, number>(), order: number[] = [], skinIndex = keep.map(v => { let i = slot.get(v); if (i === undefined) { i = order.length; order.push(v); slot.set(v, i); } return i; });
  const skull: number[][] = []; if (build.bob) for (let v = 0; v < count; v += 1) if (head[v] > 0.6 && base[v * 3 + 1] > 1.5) skull.push([pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]]);
  yield;
  const bob = build.bob ? growBob(skull, a => hairAt(0.1 * Math.sin(a), 0, 0.02 + 0.1 * Math.cos(a), build.recede)) : null;
  const total = order.length + top.pos.length / 3 + pants.pos.length / 3 + feet.reduce((m, f) => m + f.toe.length, 0) + (bob ? bob.pos.length / 3 : 0);
  const out: Surface = { pos: new Float32Array(total * 3), nor: new Float32Array(total * 3), rest: new Float32Array(total * 3), extra: new Float32Array(total * 4), bones: new Uint8Array(total * 4), weights: new Uint8Array(total * 4), indices: new Uint32Array(skinIndex.length + top.indices.length + pants.indices.length + feet.reduce((m, f) => m + f.indices.length, 0) + (bob?.indices.length ?? 0)) };
  order.forEach((v, i) => {
    // Under cloth the skin lies a little deeper, so no bend pushes it through.
    const collar = smooth(1.34, 1.38, base[v * 3 + 1]) * (1 - arm[v]), under = 0.0075 * Math.max(smooth(0.002, 0.016, tee[v]) * (1 - collar), smooth(0.002, 0.016, legs[v])) + 0.012 * collar * smooth(0.012, 0.03, tee[v]);
    for (let k = 0; k < 3; k += 1) { out.pos[i * 3 + k] = pos[v * 3 + k] - nor[v * 3 + k] * under; out.nor[i * 3 + k] = nor[v * 3 + k]; out.rest[i * 3 + k] = base[v * 3 + k]; }
    // Skin turns darker where it goes in under a collar or a sleeve.
    out.extra.set([fig.ao[v] * (0.75 + 0.25 * smooth(0.004, -0.02, tee[v])), arm[v], head[v], MADE.skin], i * 4);
    out.bones.set(fig.bones.subarray(v * 4, v * 4 + 4), i * 4); out.weights.set(fig.weights.subarray(v * 4, v * 4 + 4), i * 4);
  });
  out.indices.set(skinIndex); let at = order.length, ix = skinIndex.length;
  for (const [s, made] of [[pants, MADE.trousers], [top, MADE.tee]] as const) {
    // Cloth is stretched wide over a fine mesh in places. Calm normals keep its triangles out of the light.
    const facing = normals(s.pos, s.indices); relax(facing, 3, s.indices, made === MADE.trousers ? 7 : 3);
    for (let o = 0; o < facing.length; o += 3) { const l = Math.hypot(facing[o], facing[o + 1], facing[o + 2]) || 1; for (let k = 0; k < 3; k += 1) facing[o + k] /= l; }
    out.pos.set(s.pos, at * 3); out.nor.set(facing, at * 3); out.rest.set(s.rest, at * 3); out.bones.set(s.bones, at * 4); out.weights.set(s.weights, at * 4);
    for (let v = 0; v < s.ao.length; v += 1) out.extra.set([0.35 + 0.65 * s.ao[v], share(s, v, isArm), s.hem[v], made], (at + v) * 4);
    for (let i = 0; i < s.indices.length; i += 1) out.indices[ix + i] = s.indices[i] + at;
    at += s.ao.length; ix += s.indices.length;
  }
  for (const s of feet) {
    out.pos.set(s.pos, at * 3); out.nor.set(s.nor, at * 3); out.rest.set(s.pos, at * 3);
    for (let v = 0; v < s.toe.length; v += 1) { const w = Math.round(s.toe[v] * 255); out.extra.set([0.75 + 0.25 * smooth(0.12, 0.05, s.pos[v * 3 + 1]), s.shape[v * 2], s.shape[v * 2 + 1], MADE.shoe], (at + v) * 4); out.bones.set([s.foot, s.front, 0, 0], (at + v) * 4); out.weights.set([255 - w, w, 0, 0], (at + v) * 4); }
    for (let i = 0; i < s.indices.length; i += 1) out.indices[ix + i] = s.indices[i] + at;
    at += s.toe.length; ix += s.indices.length;
  }
  if (bob) {
    out.pos.set(bob.pos, at * 3); out.nor.set(bob.nor, at * 3); out.rest.set(bob.strand, at * 3); const h = joints.indexOf('head');
    for (let v = 0; v < bob.pos.length / 3; v += 1) { out.extra.set([1, bob.swing[v * 2], bob.swing[v * 2 + 1], MADE.hair], (at + v) * 4); out.bones[(at + v) * 4] = h; out.weights[(at + v) * 4] = 255; }
    for (let i = 0; i < bob.indices.length; i += 1) out.indices[ix + i] = bob.indices[i] + at;
  }
  return out;
}

/** Folds as cloth makes them: broad soft valleys between narrower ridges. */
const crease = (x: number, y: number, z: number) => (1 - 2 * Math.abs(noise(x, y, z))) * 0.7 + noise(x * 1.9 + 5, y * 1.9, z * 1.9) * 0.3 - 0.2;
const loose = (s: Shell) => s.hem.map(h => 0.35 + 0.65 * smooth(0, 0.01, h));
function share(s: Shell, v: number, of: readonly boolean[]): number { let n = 0; for (let k = 0; k < 4; k += 1) if (of[s.bones[v * 4 + k]]) n += s.weights[v * 4 + k] / 255; return n; }
/** Moves a point of cloth out, or in, to where the garment hangs. */
function hang(pos: Float32Array, o: number, d: ReturnType<typeof drape>, k: number): void {
  if (k <= 0) return; const [ax, az] = d.axis(pos[o + 1]), x = pos[o] - ax, z = pos[o + 2] - az, r = Math.hypot(x, z) || 1e-6, to = r + (d.radius(Math.atan2(z, x), pos[o + 1]) - r) * k; pos[o] = ax + x / r * to; pos[o + 2] = az + z / r * to;
}
