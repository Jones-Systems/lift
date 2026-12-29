// Turns the anatomical model into an ordinary adult in ordinary clothes: less muscle, a T-shirt that hangs from the chest,
// straight trousers, plain shoes and short hair. Worked out once per person; the renderer then only moves the result.
import type { Figure } from './asset';
import type { Age } from './tokens';

/** `definition`: how much of the modelled muscle shows on bare skin. `mass`: 0 is the scanned man, below 0 is slighter. `waist`: metres added round the middle. */
export type Shape = { definition: number; mass: number; waist: number };
export const SHAPES: Record<Age, Shape> = { younger: { definition: 0.3, mass: -0.75, waist: 0.006 }, older: { definition: 0.22, mass: -0.7, waist: 0.032 } };
export type Surface = {
  pos: Float32Array; nor: Float32Array; /** The bare body the clothes were cut on, with its points moved onto the hems. */ base: Float32Array;
  /** How open to the light, inside of a hem, share of arm, share of head. */ extra: Float32Array;
  bones: Uint8Array; weights: Uint8Array; indices: Uint32Array;
};
/** The left eyeball. */
export const EYE = [0.0329, 1.5780, 0.1218];

/** The upper trapezius between neck and shoulder swells when the shoulder rises: where, how wide, by what share of the rise, and from what rise on. In metres. */
export const SWELL = { at: [0.138, 1.405, 0.0], size: [0.052, 0.06, 0.065], share: 0.26, from: 0.015 };
/** Which way and how far it swells now. `row` holds a turn and a place for every bone. */
export function swell(row: ArrayLike<number>, bind: readonly number[][], names: readonly string[], side: string): number[] {
  const t = names.indexOf('thorax') * 7, c = names.indexOf('clav' + side), s = names.indexOf('scap' + side), [x, y, z, w] = [row[t], row[t + 1], row[t + 2], row[t + 3]];
  const up = [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)], rise = up.reduce((n, u, k) => n + u * (row[s * 7 + 4 + k] - row[c * 7 + 4 + k]), 0) - (bind[s][1] - bind[c][1]);
  return up.map((u) => u * SWELL.share * Math.max(0, rise - SWELL.from));
}
export function normals(p: Float32Array, f: Uint32Array): Float32Array {
  const n = new Float32Array(p.length);
  for (let i = 0; i < f.length; i += 3) {
    const a = f[i] * 3, b = f[i + 1] * 3, c = f[i + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    for (const o of [a, b, c]) { n[o] += x; n[o + 1] += y; n[o + 2] += z; }
  }
  for (let o = 0; o < n.length; o += 3) { const l = Math.hypot(n[o], n[o + 1], n[o + 2]) || 1; n[o] /= l; n[o + 1] /= l; n[o + 2] /= l; }
  return n;
}

/** How much each group grows, in millimetres, on the way from 0 to 1. */
const GROWTH: Record<string, number> = { pecs: 13, deltFront: 12, deltSide: 13, deltRear: 11, biceps: 11, triceps: 11, forearm: 6, lats: 13, cuff: 8, trapUpper: 12, trapMid: 9, trapLower: 7, erectors: 7, serratus: 4, abs: 2, obliques: 1, neck: 6, gluteMax: 7, gluteMed: 5, quads: 14, hams: 11, adductors: 5, sartorius: 9, calves: 9, shin: 4 };

/** Growth at every point, blended across borders so that a bigger body is still one smooth body. Where skin already lies against skin, as in the armpit, there is no room to grow. */
function growth(fig: Figure): Float32Array {
  const f = fig.indices, per = fig.labels.map((l) => (GROWTH[l.group] ?? 0) / 1000), n = new Float32Array(fig.count);
  for (let i = 0; i < f.length; i += 1) n[f[i]] += 2;
  let g: Float32Array = Float32Array.from(fig.label, (l) => per[l]), next = new Float32Array(fig.count);
  for (let pass = 0; pass < 32; pass += 1) {
    if (pass === 18) for (let v = 0; v < fig.count; v += 1) g[v] *= Math.min(1, Math.max(0, fig.ao[v] * 1.6 - 0.2));
    next.fill(0);
    for (let i = 0; i < f.length; i += 3) { const a = f[i], b = f[i + 1], c = f[i + 2]; next[a] += g[b] + g[c]; next[b] += g[a] + g[c]; next[c] += g[a] + g[b]; }
    for (let v = 0; v < fig.count; v += 1) next[v] /= n[v] || 1;
    [g, next] = [next, g as Float32Array<ArrayBuffer>];
  }
  return g;
}

/** Raises the skin. A sliver of a triangle that lies turned over would show as a black speck, so its corners slide to the middle of the points around them. */
function lift(fig: Figure, raise: Float32Array): Float32Array {
  const { base, indices: f } = fig, up = normals(base, f), pos = base.map((x, o) => x + up[o] * raise[(o / 3) | 0]);
  const turned = (i: number) => { const a = f[i] * 3, b = f[i + 1] * 3, c = f[i + 2] * 3; let d = 0; for (let k = 0; k < 3; k += 1) { const m = (k + 1) % 3, n = (k + 2) % 3; d += ((pos[b + m] - pos[a + m]) * (pos[c + n] - pos[a + n]) - (pos[b + n] - pos[a + n]) * (pos[c + m] - pos[a + m])) * (up[a + k] + up[b + k] + up[c + k]); } return d <= 0; };
  for (let pass = 0; pass < 40; pass += 1) {
    const over = new Map<number, number[]>();
    for (let i = 0; i < f.length; i += 3) if (turned(i)) for (let k = 0; k < 3; k += 1) over.set(f[i + k], [0, 0, 0, 0]);
    if (!over.size) break;
    // Corners that will not settle go back towards the plain skin, where nothing is folded.
    if (pass >= 20) { for (const v of over.keys()) for (let k = 0; k < 3; k += 1) pos[v * 3 + k] = (pos[v * 3 + k] + base[v * 3 + k]) / 2; continue; }
    for (let i = 0; i < f.length; i += 1) { const sum = over.get(f[i]); if (sum) for (const j of [i - (i % 3) + ((i + 1) % 3), i - (i % 3) + ((i + 2) % 3)]) { for (let k = 0; k < 3; k += 1) sum[k] += pos[f[j] * 3 + k]; sum[3] += 1; } }
    for (const [v, sum] of over) for (let k = 0; k < 3; k += 1) pos[v * 3 + k] = sum[k] / sum[3];
  }
  return pos;
}

const step01 = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Clothes are placed on the bare body standing still. The shader paints with the same lines (see `dressGLSL`), so colour and cloth agree. */
const SHIRT_HEM = 0.85, SLEEVE = 0.66, CUFF = 0.1, SHOULDER = [0.176, 1.338, -0.005], ELBOW = [0.292, 1.094, -0.003];
const ARM = Math.hypot(ELBOW[0] - SHOULDER[0], ELBOW[1] - SHOULDER[1], ELBOW[2] - SHOULDER[2]), ALONG = [0, 1, 2].map((k) => (ELBOW[k] - SHOULDER[k]) / ARM);
/** How far down the upper arm a point lies: 0 at the shoulder, 1 at the elbow. */
const downArm = (x: number, y: number, z: number) => ((Math.abs(x) - SHOULDER[0]) * ALONG[0] + (y - SHOULDER[1]) * ALONG[1] + (z - SHOULDER[2]) * ALONG[2]) / ARM;
/** Metres outside the crew-neck T-shirt; below 0 inside it. */
export function shirtAt(x: number, y: number, z: number, arm: number): number {
  const neck = y - (1.386 - 0.55 * (z - 0.05) + 2.5 * x * x + 1700 * x ** 4);
  return Math.max(neck, SHIRT_HEM - y, arm > 0.5 ? (downArm(x, y, z) - SLEEVE) * ARM : -1);
}
/** The same for the trousers, which go on under the shirt. */
export const trousersAt = (y: number, arm: number): number => Math.max(y - 0.94, CUFF - y, arm > 0.5 ? 1 : -1);
/** The height of the hairline round the head, for each person: across the forehead, down the temple, over the ear and down to the nape. */
const HAIR = { younger: { brow: 1.627, burn: 1.556, ear: 1.565, nape: 1.493, thick: 0.019 }, older: { brow: 1.634, burn: 1.566, ear: 1.58, nape: 1.504, thick: 0.013 } } as const;
export function hairAt(age: Age, x: number, y: number, z: number): number {
  const h = HAIR[age], side = h.nape + (h.ear - h.nape) * step01(-0.022, 0.016, z) + (h.burn - h.ear) * step01(0.05, 0.056, z);
  return side + (h.brow + 2.2 * x * x - h.burn) * step01(0.062, 0.088, z) - y + 0.05 * step01(0.0785, 0.0805, Math.abs(x)) * step01(1.612, 1.6, y);
}
export const hairGLSL = (age: Age): string => { const h = HAIR[age], n = (x: number) => x.toFixed(4); return `
float hairAt(vec3 p){ float side=${n(h.nape)}+${n(h.ear - h.nape)}*smoothstep(-.022,.016,p.z)+${n(h.burn - h.ear)}*smoothstep(.05,.056,p.z); return side+(${n(h.brow - h.burn)}+2.2*p.x*p.x)*smoothstep(.062,.088,p.z)-p.y+.05*smoothstep(.0785,.0805,abs(p.x))*smoothstep(1.612,1.6,p.y); }`; };
export const dressGLSL = `
float neckAt(vec3 p){ float x=p.x*p.x; return p.y-(1.386-.55*(p.z-.05)+2.5*x+1700.*x*x); }
float shirtAt(vec3 p, float arm){ float neck=neckAt(p), t=dot(vec3(abs(p.x),p.yz)-vec3(${SHOULDER.map((v) => v.toFixed(4))}),vec3(${ALONG.map((v) => v.toFixed(5))})); return max(max(neck,${SHIRT_HEM.toFixed(3)}-p.y),arm>.5?t-${(SLEEVE * ARM).toFixed(5)}:-1.); }
float trousersAt(vec3 p, float arm){ return max(max(p.y-.94,${CUFF.toFixed(3)}-p.y),arm>.5?1.:-1.); }
float shoeAt(vec3 p){ return p.y-${CUFF.toFixed(3)}; }`;

/** Moves the points nearest a hem onto it, so the edge of the cloth is a clean line and not a row of triangle corners. */
function cut(base: Float32Array, pos: Float32Array, f: Uint32Array, at: (v: number) => number): void {
  const done = new Set<number>(), d = new Float32Array(base.length / 3); for (let v = 0; v < d.length; v += 1) d[v] = at(v);
  const near: [number, number, number][] = [];
  for (let i = 0; i < f.length; i += 3) for (let k = 0; k < 3; k += 1) { const a = f[i + k], b = f[i + (k + 1) % 3]; if (a < b && d[a] * d[b] < 0 && Math.abs(d[a] - d[b]) < 0.05) { const t = d[a] / (d[a] - d[b]); near.push(t < 0.5 ? [t, a, b] : [1 - t, b, a]); } }
  near.sort((p, q) => p[0] - q[0]);
  for (const [t, a, b] of near) if (!done.has(a) && !done.has(b)) { for (const p of [base, pos]) for (let r = 0; r < 3; r += 1) p[a * 3 + r] += (p[b * 3 + r] - p[a * 3 + r]) * t; done.add(a); }
}

/** Evens out the marked points over their neighbours, so cloth has no muscles printed on it. */
function iron(pos: Float32Array, f: readonly number[], share: Float32Array, passes: number): void {
  const n = new Float32Array(share.length), sum = new Float32Array(pos.length), own = [...new Set(f)];
  for (const v of f) n[v] += 2;
  for (let pass = 0; pass < passes; pass += 1) {
    for (const v of own) sum[v * 3] = sum[v * 3 + 1] = sum[v * 3 + 2] = 0;
    for (let i = 0; i < f.length; i += 3) for (let k = 0; k < 3; k += 1) { const v = f[i + k] * 3, a = f[i + (k + 1) % 3] * 3, b = f[i + (k + 2) % 3] * 3; for (let r = 0; r < 3; r += 1) sum[v + r] += pos[a + r] + pos[b + r]; }
    for (const v of own) if (share[v]) for (let r = 0; r < 3; r += 1) pos[v * 3 + r] += (sum[v * 3 + r] / n[v] - pos[v * 3 + r]) * share[v] * 0.7;
  }
}

/** One tube of cloth: a middle line and two directions across it, from its top (0) to its end (1). */
type Tube = {
  members: number[]; /** Whether a point holds the cloth up. Points beside the tube, as in the armpit, only follow. */ holds: (v: number) => boolean; long: number; /** Place along the tube, then across it. */ local: (x: number, y: number, z: number) => [number, number, number];
  /** Room between body and cloth. */ ease: (s: number) => number; /** How much narrower it may get for each metre further down. */ taper: number;
  /** How far a point takes part. */ share: (v: number, s: number) => number; /** Writes a point back from its place across the tube. */ put: (v: number, dx: number, dz: number) => void;
};
const ROUND = 56, ROWS = 44;
/**
 * Hangs cloth on a part of the body. Cloth bridges hollows and falls from the widest place above, so each ring of the tube is
 * the outline a string pulled tight round the body would take, never tighter than the ring above it allows.
 */
function hang(pos: Float32Array, tube: Tube): void {
  const reach = new Float32Array(ROWS * ROUND).fill(-1), turn = (k: number) => k / ROUND * Math.PI * 2;
  const places = tube.members.map((v) => { const [s, a, b] = tube.local(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]); return { v, s, a, b }; });
  for (const { v, s, a, b } of places) {
    if (s < 0 || s > 1.02 || !tube.holds(v)) continue; const row = Math.min(ROWS - 1, Math.floor(s * ROWS));
    for (let k = 0; k < ROUND; k += 1) { const d = a * Math.cos(turn(k)) + b * Math.sin(turn(k)), at = row * ROUND + k; if (d > reach[at]) reach[at] = d; }
  }
  const step = tube.long / ROWS;
  // A ring that touches nothing is like the nearest one that does.
  for (let row = 1; row < ROWS; row += 1) for (let k = 0; k < ROUND; k += 1) if (reach[row * ROUND + k] < 0) reach[row * ROUND + k] = reach[(row - 1) * ROUND + k];
  for (let row = ROWS - 2; row >= 0; row -= 1) for (let k = 0; k < ROUND; k += 1) if (reach[row * ROUND + k] < 0) reach[row * ROUND + k] = reach[(row + 1) * ROUND + k];
  // Points move away from the middle of the body's own outline, wherever that lies inside the cloth.
  const middle = Array.from({ length: ROWS }, (_, row) => [0, ROUND / 4].map((k) => (reach[row * ROUND + k] - reach[row * ROUND + k + ROUND / 2]) / 2));
  for (let pass = 0; pass < 6; pass += 1) for (let row = 1; row < ROWS - 1; row += 1) for (const k of [0, 1]) middle[row][k] = (middle[row - 1][k] + 2 * middle[row][k] + middle[row + 1][k]) / 4;
  for (let row = 0; row < ROWS; row += 1) for (let k = 0; k < ROUND; k += 1) reach[row * ROUND + k] += tube.ease((row + 0.5) / ROWS);
  for (let row = 1; row < ROWS; row += 1) for (let k = 0; k < ROUND; k += 1) { const at = row * ROUND + k; reach[at] = Math.max(reach[at], reach[at - ROUND] - tube.taper * step); }
  for (let pass = 0; pass < 8; pass += 1) {
    for (let row = ROWS - 2; row > 0; row -= 1) for (let k = 0; k < ROUND; k += 1) { const at = row * ROUND + k; reach[at] = (reach[at - ROUND] + 2 * reach[at] + reach[at + ROUND]) / 4; }
    // Cloth does not turn corners as sharply as a shin does.
    for (let row = 0; row < ROWS; row += 1) { const ring = reach.slice(row * ROUND, (row + 1) * ROUND); for (let k = 0; k < ROUND; k += 1) reach[row * ROUND + k] = (ring[(k + ROUND - 1) % ROUND] + 2 * ring[k] + ring[(k + 1) % ROUND]) / 4; }
  }
  for (let row = 0; row < ROWS; row += 1) for (let k = 0; k < ROUND; k += 1) reach[row * ROUND + k] -= middle[row][0] * Math.cos(turn(k)) + middle[row][1] * Math.sin(turn(k));
  const radius = (row: number, angle: number) => { let r = 9; for (let k = 0; k < ROUND; k += 1) { const c = Math.cos(turn(k) - angle); if (c > 0.2) r = Math.min(r, reach[row * ROUND + k] / c); } return r; };
  for (const { v, s, a, b } of places) {
    const share = tube.share(v, s); if (share <= 0) continue;
    // Three rings share each point, so no ring shows as a line in the cloth.
    const at = Math.min(ROWS - 2, Math.max(1, s * ROWS - 0.5)), row = Math.round(at), t = at - row, rows = [[Math.max(0, row - 1), 0.5 * (0.5 - t) ** 2], [row, 0.75 - t * t], [Math.min(ROWS - 1, row + 1), 0.5 * (0.5 + t) ** 2]];
    const mid = [0, 1].map((k) => rows.reduce((sum, [n, w]) => sum + middle[n][k] * w, 0)), x = a - mid[0], z = b - mid[1], angle = Math.atan2(z, x), r = Math.hypot(x, z);
    const k = share * (rows.reduce((sum, [n, w]) => sum + radius(n, angle) * w, 0) / r - 1); tube.put(v, x * k, z * k);
  }
}

/** Turns the feet into shoes: a string pulled round each foot at every height, so toes and ankle bones disappear. */
function shoes(fig: Figure, pos: Float32Array): void {
  const { base, indices, count } = fig, low = (v: number) => base[v * 3 + 1] < CUFF, f: number[] = [], share = new Float32Array(count);
  for (let i = 0; i < indices.length; i += 3) if (low(indices[i]) || low(indices[i + 1]) || low(indices[i + 2])) f.push(indices[i], indices[i + 1], indices[i + 2]);
  const own = [...new Set(f)].filter(low); for (const v of own) share[v] = 1;
  iron(pos, f, share, 16);
  // Toes need far more of it than the heel to become one.
  for (const v of own) share[v] = step01(0.05, 0.075, base[v * 3 + 2]); iron(pos, f, share, 220);
  for (const side of [1, -1]) {
    // Along the foot, from heel to toe, as seen from above.
    const c = [0.2 * side, 0.012], d = Math.hypot(0.045, 0.15), fwd = [0.045 * side / d, 0.15 / d], out = [fwd[1], -fwd[0]];
    hang(pos, { members: own.filter((v) => base[v * 3] * side > 0), holds: () => true, long: CUFF, local: (x, y, z) => [1 - y / CUFF, (x - c[0]) * out[0] + (z - c[1]) * out[1], (x - c[0]) * fwd[0] + (z - c[1]) * fwd[1]], ease: (s) => 0.003 + 0.005 * s, taper: 0, share: (v) => step01(0.075, 0.045, base[v * 3 + 1]), put: (v, a, b) => { pos[v * 3] += out[0] * a + fwd[0] * b; pos[v * 3 + 2] += out[1] * a + fwd[1] * b; } });
  }
  for (const v of own) share[v] = Math.max(0.3, share[v]); iron(pos, f, share, 40);
  const up = normals(pos, indices);
  for (const v of own) for (let r = 0; r < 3; r += 1) pos[v * 3 + r] += up[v * 3 + r] * 0.006;
}

/** The middle of the leg from the hip down: height, how far out, how far forward. */
const LEG = [[0.83, 0.088, 0.014], [0.7, 0.104, 0.026], [0.58, 0.118, 0.01], [0.5, 0.126, -0.002], [0.42, 0.146, -0.03], [0.34, 0.156, -0.051], [0.22, 0.165, -0.06], [0.1, 0.174, -0.049]];
function legAt(y: number): [number, number] {
  let i = 0; while (i < LEG.length - 2 && y < LEG[i + 1][0]) i += 1;
  const [a, b] = [LEG[i], LEG[i + 1]], t = (a[0] - y) / (a[0] - b[0]); return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

/** Soft creases, as worn cotton has: a few long ones that fall from the chest and hips, and short ones that gather above the hems. Given as a push out from the body's middle. */
function crease(x: number, y: number, z: number, arm: number): [number, number] {
  if (arm > 0.5) return [0, 0];
  const leg = y < SHIRT_HEM, [cx, cz] = leg ? legAt(y) : [0, 0.02], dx = x - (x > 0 ? cx : -cx), dz = z - cz, l = Math.hypot(dx, dz) || 1, turn = Math.atan2(dz, Math.abs(dx) * (leg ? Math.sign(dx * x) : 1)), side = x > 0 ? 1 : 1.35;
  const low = leg ? step01(0.32, 0.12, y) : step01(1.15, 0.9, y), knee = leg ? Math.exp(-(((y - 0.46) / 0.07) ** 2)) : 0;
  const wave = leg
    ? 0.0022 * (low + knee) * Math.sin(y * 92 + turn * 2.2 * side + 1.4 * Math.sin(turn * 2 + y * 20)) + 0.0012 * Math.sin(turn * 5 * side + y * 9)
    : 0.0027 * low * Math.sin(turn * 7 + x * 12 + y * 14 + 1.2 * Math.sin(y * 24 + turn)) + 0.0011 * step01(1.3, 1.1, y) * Math.sin(y * 58 - Math.hypot(x, 0.05) * 46 + x * 9 + z * 20);
  return [dx / l * wave, dz / l * wave];
}

/** Calms the corners of the sculpted mouth, which would catch the light, and lets them rest a touch higher. */
function mouth(base: Float32Array, indices: Uint32Array, pos: Float32Array): void {
  const at = (v: number, wide: number) => { const y = base[v * 3 + 1]; return Math.abs(y - 1.504) > 0.03 || base[v * 3 + 2] < 0.08 ? 0 : Math.exp(-(((Math.abs(base[v * 3]) - 0.0255) / wide) ** 2) - ((y - 1.504) / wide) ** 2); };
  const share = new Float32Array(base.length / 3), f: number[] = []; for (let v = 0; v < share.length; v += 1) { share[v] = at(v, 0.006); pos[v * 3 + 1] += 0.0014 * at(v, 0.01); }
  for (let i = 0; i < indices.length; i += 3) if (share[indices[i]] > 0.02) f.push(indices[i], indices[i + 1], indices[i + 2]);
  for (const v of new Set(f)) if (share[v] <= 0.02) share[v] = 0;
  iron(pos, f, share, 12);
}

export function buildSurface(fig: Figure, bones: readonly string[], age: Age): Surface {
  const shape = SHAPES[age], { count, height, indices } = fig, base = fig.base.slice(), raise = new Float32Array(count), extra = new Float32Array(count * 4), grow = growth(fig);
  const isArm = bones.map((n) => /^(hum|ulna|rad|elbH|hand|th[ABC]|[imrl]\d)/.test(n)), isHead = bones.map((n) => n === 'head'), isShoulder = bones.map((n) => /^shoH/.test(n));
  const arm = new Float32Array(count), /** The arm with the shoulder muscle that swings half-way with it. */ limb = new Float32Array(count), cloth = new Float32Array(count), shirt = (v: number) => shirtAt(base[v * 3], base[v * 3 + 1], base[v * 3 + 2], arm[v]), legs = (v: number) => trousersAt(base[v * 3 + 1], arm[v]);
  for (let v = 0; v < count; v += 1) for (let k = 0; k < 4; k += 1) { const b = fig.bones[v * 4 + k], w = fig.weights[v * 4 + k] / 255; if (isArm[b]) arm[v] += w; if (isArm[b] || isShoulder[b]) limb[v] += w; }
  const wear = () => { for (let v = 0; v < count; v += 1) cloth[v] = Math.min(shirt(v), legs(v)) < 0.0004 ? 1 : 0; };
  wear();
  for (let v = 0; v < count; v += 1) {
    let head = 0; for (let k = 0; k < 4; k += 1) if (isHead[fig.bones[v * 4 + k]]) head += fig.weights[v * 4 + k] / 255;
    const x = base[v * 3], y = base[v * 3 + 1], z = base[v * 3 + 2];
    // Hair is thin where it starts and fuller on top, with a few loose waves, so it never looks like a cap.
    const deep = head > 0.5 ? -hairAt(age, x, y, z) : -1, hair = deep > 0 ? (0.003 + HAIR[age].thick * step01(0, 0.075, deep) * (1 - 0.45 * step01(0.035, 0.075, Math.abs(x)))) * (1 + 0.08 * Math.sin(x * 60 + z * 31 + 1) * Math.sin(z * 64 - x * 22) + 0.06 * Math.sin(x * 160 - z * 90)) : 0;
    const middle = arm[v] < 0.5 ? Math.exp(-(((y - 1.0) / 0.1) ** 2)) * (0.7 + 0.5 * step01(-0.02, 0.1, z)) : 0;
    raise[v] = height[v] * shape.definition * (1 - cloth[v]) + grow[v] * shape.mass + shape.waist * middle + hair;
    extra.set([fig.ao[v], 0, arm[v], head], v * 4);
  }
  const pos = lift(fig, raise), f: number[] = [];
  mouth(base, indices, pos);
  cut(base, pos, indices, shirt); cut(base, pos, indices, (v) => (base[v * 3 + 1] < 0.5 ? legs(v) : -1)); wear();
  for (let v = 0; v < count; v += 1) if (cloth[v]) extra[v * 4] = 0.4 * fig.ao[v] + 0.6;
  for (let i = 0; i < indices.length; i += 3) if (cloth[indices[i]] || cloth[indices[i + 1]] || cloth[indices[i + 2]]) f.push(indices[i], indices[i + 1], indices[i + 2]);
  // Ironing leaves the hems where they were cut.
  const inside = cloth.map((on, v) => { const d = shirt(v); return on * step01(0, 0.03, d < 0.0004 ? -d : base[v * 3 + 1] - CUFF); });
  iron(pos, f, inside, 30);
  const covered = [...new Set(f)].filter((v) => cloth[v] > 0), move = (axes: number[][]) => (v: number, a: number, b: number) => { for (let r = 0; r < 3; r += 1) pos[v * 3 + r] += axes[0][r] * a + axes[1][r] * b; };
  const flat = move([[1, 0, 0], [0, 0, 1]]), TOP = 1.25;
  hang(pos, { members: covered.filter((v) => arm[v] < 0.5 && base[v * 3 + 1] > SHIRT_HEM), holds: (v) => arm[v] < 0.03 && Math.abs(base[v * 3]) < 0.165, long: TOP - SHIRT_HEM, local: (x, y, z) => [(TOP - y) / (TOP - SHIRT_HEM), x, z - 0.02], ease: (s) => 0.004 + 0.008 * s, taper: 0.13, share: (v, s) => cloth[v] * step01(0, 0.25, s) * step01(0.5, 0.2, arm[v]), put: flat });
  for (const side of [1, -1]) {
    hang(pos, { members: covered.filter((v) => arm[v] < 0.5 && base[v * 3 + 1] < 0.83 && base[v * 3] * side > 0), holds: () => true, long: 0.83 - CUFF, local: (x, y, z) => { const [cx, cz] = legAt(y); return [(0.83 - y) / (0.83 - CUFF), x - cx * side, z - cz]; }, ease: (s) => 0.005 + 0.006 * s, taper: 0.075, share: (v, s) => cloth[v] * step01(0.02, 0.2, s), put: flat });
    const u = [ALONG[0] * side, ALONG[1], ALONG[2]], e1 = [-u[1] * side, u[0] * side, 0], l = Math.hypot(e1[0], e1[1]); e1[0] /= l; e1[1] /= l; const e2 = [u[1] * e1[2] - u[2] * e1[1], u[2] * e1[0] - u[0] * e1[2], u[0] * e1[1] - u[1] * e1[0]];
    const across = (e: number[], x: number, y: number, z: number) => (x - SHOULDER[0] * side) * e[0] + (y - SHOULDER[1]) * e[1] + (z - SHOULDER[2]) * e[2];
    hang(pos, { members: covered.filter((v) => limb[v] > 0.5 && base[v * 3] * side > 0), holds: (v) => limb[v] > 0.93, long: SLEEVE * ARM, local: (x, y, z) => [across(u, x, y, z) / (SLEEVE * ARM), across(e1, x, y, z), across(e2, x, y, z)], ease: (s) => 0.003 + 0.004 * s, taper: 0.25, share: (v, s) => cloth[v] * step01(0.05, 0.5, s) * step01(0.5, 0.9, limb[v]), put: move([e1, e2]) });
  }
  iron(pos, f, inside, 16);
  // Cuffs fall onto the shoe.
  for (const v of covered) pos[v * 3 + 1] -= 0.02 * step01(0.2, CUFF, base[v * 3 + 1]);
  for (const v of covered) { const [a, b] = crease(base[v * 3], base[v * 3 + 1], base[v * 3 + 2], arm[v]); pos[v * 3] += a * inside[v]; pos[v * 3 + 2] += b * inside[v]; }
  const up = normals(base, indices); for (const v of covered) for (let r = 0; r < 3; r += 1) pos[v * 3 + r] += up[v * 3 + r] * 0.0035;
  shoes({ ...fig, base }, pos);
  for (let v = 1; v < pos.length; v += 3) pos[v] = Math.max(0, pos[v]);
  return hem(fig, { pos, base, extra }, (v) => (shirt(v) < 0.0004 ? 2 : cloth[v]));
}

/** Parts the cloth from what lies under it: the edge of a hem gets points of its own for its inside, so it is sharp and dark within. */
function hem(fig: Figure, made: Pick<Surface, 'pos' | 'base' | 'extra'>, layer: (v: number) => number): Surface {
  const indices = fig.indices.slice(), twin = new Map<number, number>();
  for (let i = 0; i < indices.length; i += 3) {
    const own = [0, 1, 2].map((k) => layer(indices[i + k])), top = Math.max(...own); if (Math.min(...own) === top) continue;
    for (let k = 0; k < 3; k += 1) if (own[k] === top) { const v = indices[i + k]; if (!twin.has(v)) twin.set(v, fig.count + twin.size); indices[i + k] = twin.get(v)!; }
  }
  const more = <T extends Float32Array | Uint8Array>(from: T, n: number): T => { const to = new (from.constructor as new (length: number) => T)(from.length + twin.size * n); to.set(from); for (const [v, w] of twin) for (let k = 0; k < n; k += 1) to[w * n + k] = from[v * n + k]; return to; };
  const pos = more(made.pos, 3), extra = more(made.extra, 4); for (const w of twin.values()) extra[w * 4 + 1] = 1;
  return { pos, base: more(made.base, 3), extra, bones: more(fig.bones, 4), weights: more(fig.weights, 4), indices, nor: normals(pos, indices) };
}
