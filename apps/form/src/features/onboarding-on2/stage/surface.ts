// Raises the muscles on the figure by as much as a build asks for, and dresses it: shorts, a loose T-shirt and short hair,
// all as height above the same skin. Adapted from the figure study's surface code, which has the shorts only.
import type { Figure } from './asset';

export type Shape = { /** 1 is the baked definition. Less is softer, more is more athletic. */ definition: number; /** Adds or removes muscle size. 0 is the scanned man, 2 is a strength athlete. */ mass: number };
export type Surface = { pos: Float32Array; nor: Float32Array; /** Contact shade, distance to the muscle's edge, share of arm, share of head. */ extra: Float32Array };
export const HEM = 0.60, WAIST = 0.968;
/** The T-shirt: where it ends below, how far a sleeve goes down the upper arm (0 shoulder, 1 elbow), and the round neck. */
export const SHIRT = { hem: 0.885, sleeve: 0.5, neck: [0, 1.452, 0.018], round: 0.094 } as const;
/** The upper arm at rest, left side. */
const SHOULDER = [0.176, 1.338, -0.005], ELBOW = [0.292, 1.094, -0.003];
/** How far down the upper arm a point of the resting figure lies. */
export const alongArm = (x: number, y: number, z: number): number => {
  const a = [ELBOW[0] - SHOULDER[0], ELBOW[1] - SHOULDER[1], ELBOW[2] - SHOULDER[2]];
  return ((Math.abs(x) - SHOULDER[0]) * a[0] + (y - SHOULDER[1]) * a[1] + (z - SHOULDER[2]) * a[2]) / (a[0] ** 2 + a[1] ** 2 + a[2] ** 2);
};
/** Height of the hairline at a place on the resting head: high over the brow, round the ears, down to the nape. Never quite even. */
export const hairline = (x: number, z: number): number => {
  const k = Math.min(1, Math.max(0, (0.120 - z) / 0.17)), side = Math.min(1, Math.abs(x) / 0.075);
  return 1.640 - 0.014 * side * side - 0.110 * k * k * (3 - 2 * k) + 0.020 * side * side * Math.max(0, 1 - Math.abs(z - 0.045) / 0.05) + 0.0022 * Math.sin(x * 260 + z * 90);
};
/** Short hair, brushed to one side from a parting: fuller over the brow and crown, close at the sides, in soft locks. */
const hairRise = (x: number, y: number, z: number): number => {
  const over = y - hairline(x, z), grown = Math.min(1, Math.max(0, over / 0.026)), top = Math.min(1, Math.max(0, (y - 1.618) / 0.05)), front = Math.min(1, Math.max(0, (z - 0.01) / 0.1));
  const lock = Math.sin((x * 0.9 + z * 0.45) * 210 + Math.sin(z * 70) * 1.4), part = Math.exp(-(((x - 0.030) / 0.007) ** 2)) * top;
  return over <= 0 ? 0 : grown * (0.0055 + top * (0.013 + 0.012 * front * (0.7 - x * 6)) + (0.0022 + 0.0016 * top) * lock - 0.007 * part);
};
/** A friendlier face than the sculpture's: the corners of the mouth lift and the cheeks with them. */
function smile(pos: Float32Array): void {
  for (let v = 0; v < pos.length; v += 3) {
    const x = Math.abs(pos[v]), y = pos[v + 1], z = pos[v + 2]; if (y < 1.46 || y > 1.6 || z < 0.06) continue;
    const s = pos[v] > 0 ? 1 : -1, corner = Math.exp(-(((x - 0.026) / 0.011) ** 2) - ((y - 1.507) / 0.010) ** 2), cheek = Math.exp(-(((x - 0.040) / 0.016) ** 2) - ((y - 1.532) / 0.016) ** 2), brow = Math.exp(-(((x - 0.030) / 0.02) ** 2) - ((y - 1.602) / 0.010) ** 2);
    pos[v] += s * (0.0045 * corner + 0.0015 * cheek); pos[v + 1] += 0.0062 * corner + 0.0028 * cheek + 0.0020 * brow; pos[v + 2] += -0.0022 * corner + 0.0030 * cheek - 0.0012 * brow;
  }
}
/** The left eyeball. */
export const EYE = [0.0329, 1.5780, 0.1218], EYE_R = 0.0144;

/** The upper trapezius between neck and shoulder swells when the shoulder rises: where, how wide, by what share of the rise, and from what rise on. In metres. */
export const SWELL = { at: [0.138, 1.405, 0.0], size: [0.052, 0.06, 0.065], share: 0.26, from: 0.015 };
/** Which way and how far it swells now. `row` holds a turn and a place for every bone. */
export function swell(row: ArrayLike<number>, bind: readonly number[][], names: readonly string[], side: string): number[] {
  const t = names.indexOf('thorax') * 7, c = names.indexOf('clav' + side), s = names.indexOf('scap' + side), [x, y, z, w] = [row[t], row[t + 1], row[t + 2], row[t + 3]];
  const up = [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)], rise = up.reduce((n, u, k) => n + u * (row[s * 7 + 4 + k] - row[c * 7 + 4 + k]), 0) - (bind[s][1] - bind[c][1]);
  return up.map((u) => u * SWELL.share * Math.max(0, rise - SWELL.from));
}
/** How much of the swell a point of the figure takes: 1 in the middle, fading to nothing. The shader works out the same. */
export const swellAt = (x: number, y: number, z: number): number => Math.exp(-[Math.abs(x), y, z].reduce((n, p, k) => n + ((p - SWELL.at[k]) / SWELL.size[k]) ** 2, 0));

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
  for (let pass = 0; pass < 20; pass += 1) {
    const over = new Map<number, number[]>();
    for (let i = 0; i < f.length; i += 3) if (turned(i)) for (let k = 0; k < 3; k += 1) over.set(f[i + k], [0, 0, 0, 0]);
    if (!over.size) break;
    for (let i = 0; i < f.length; i += 1) { const sum = over.get(f[i]); if (sum) for (const j of [i - (i % 3) + ((i + 1) % 3), i - (i % 3) + ((i + 2) % 3)]) { for (let k = 0; k < 3; k += 1) sum[k] += pos[f[j] * 3 + k]; sum[3] += 1; } }
    for (const [v, sum] of over) for (let k = 0; k < 3; k += 1) pos[v * 3 + k] = sum[k] / sum[3];
  }
  return pos;
}

export function buildSurface(fig: Figure, bones: readonly string[], shape: Shape): Surface {
  const { count, base, height } = fig, raise = new Float32Array(count), extra = new Float32Array(count * 4), grow = shape.mass ? growth(fig) : null;
  const isArm = bones.map((n) => /^(hum|ulna|rad|elbH|hand|th[ABC]|[imrl]\d)/.test(n)), isHead = bones.map((n) => n === 'head');
  for (let v = 0; v < count; v += 1) {
    let arm = 0, head = 0; for (let k = 0; k < 4; k += 1) { const w = fig.weights[v * 4 + k] / 255, b = fig.bones[v * 4 + k]; if (isArm[b]) arm += w; if (isHead[b]) head += w; }
    // Clothes lie over the muscles: they show the shape beneath but not the grooves, and stand off a little more toward a hem.
    const x = base[v * 3], y = base[v * 3 + 1], z = base[v * 3 + 2], on = (d: number) => Math.min(1, Math.max(0, d / 0.006 + 0.5));
    const shorts = arm < 0.5 ? Math.min(on(y - HEM), on(WAIST - y)) : 0, legs = shorts * Math.min(1, Math.max(0, (0.84 - y) / 0.22));
    const down = alongArm(x, y, z), neck = Math.hypot(x, (y - SHIRT.neck[1]), z - SHIRT.neck[2]) - SHIRT.round;
    const shirt = head > 0.5 ? 0 : Math.min(on(neck), arm < 0.5 ? on(y - SHIRT.hem) : on((SHIRT.sleeve - down) * 0.27));
    const loose = arm < 0.5 ? Math.min(1, Math.max(0, (1.12 - y) / 0.2)) : Math.min(1, Math.max(0, down / SHIRT.sleeve));
    const cloth = Math.max(shorts, shirt), hair = head > 0.6 ? hairRise(x, y, z) : 0;
    raise[v] = height[v] * shape.definition * (1 - cloth * 0.85) + shorts * (0.0045 + 0.008 * legs) + shirt * (0.007 + 0.006 * loose)
      + hair + (grow ? grow[v] * shape.mass : 0);
    extra.set([fig.ao[v], fig.edge[v], arm, head], v * 4);
  }
  const pos = lift(fig, raise); smile(pos);
  for (let v = 1; v < pos.length; v += 3) pos[v] = Math.max(0, pos[v]);
  return { pos, nor: normals(pos, fig.indices), extra };
}
