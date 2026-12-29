// Raises and fills out the muscles on the figure by as much as a build asks for, and fits the shorts.
import type { Figure } from './asset';

export type Shape = { /** 1 is the baked definition. Less is softer, more is more athletic. */ definition: number; /** Adds or removes muscle size. 0 is the scanned body, 2 is a strength athlete. */ mass: number; /** Wears a loose T-shirt, joggers, trainers and cropped hair, so the body reads as clothed and not as painted. */ clothes?: boolean };
export type Surface = { pos: Float32Array; nor: Float32Array; /** Contact shade, distance to the muscle's edge, share of arm, share of head. */ extra: Float32Array };
export const HEM = 0.672, WAIST = 0.968;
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

const step = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const along = (table: readonly (readonly [number, number])[], x: number): number => { if (x <= table[0][0]) return table[0][1]; for (let i = 1; i < table.length; i += 1) if (x <= table[i][0]) { const [a, b] = [table[i - 1], table[i]]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); } return table[table.length - 1][1]; };
/** Where the clothes end on the resting body, in metres. The shader in renderer.ts draws the same lines. */
export const SHIRT = 0.862, CUFF = 0.118, SHOE = 0.082;
export const neckline = (x: number, z: number) => 1.424 + 0.042 * step(0.02, 0.095, x) - 0.03 * step(0, 0.07, z), sleeve = (x: number) => 1.185 - 0.32 * (x - 0.2);
/** The edge of the hair by depth: nape, behind the ear, over the ear, sideburn, temple, forehead. */
export const hairline = (x: number, z: number) => 1.500 + 0.092 * step(-0.045, 0.0, z) - 0.022 * step(0.03, 0.044, z) + 0.074 * step(0.05, 0.1, z) - 0.006 * step(0.02, 0.05, x) * step(0.1, 0.12, z);
/** A trainer, seen as half its width along its length and its height along the same line. The left foot points outward by TOE. */
const TOE = 0.2, HEEL = [0.176, -0.108], WIDE: [number, number][] = [[-0.014, 0], [-0.011, 0.016], [-0.004, 0.026], [0.012, 0.035], [0.05, 0.0385], [0.1, 0.0395], [0.14, 0.046], [0.175, 0.0515], [0.205, 0.05], [0.23, 0.043], [0.25, 0.0315], [0.26, 0.019], [0.265, 0]];
const TALL: [number, number][] = [[0, 0.16], [0.08, 0.13], [0.105, 0.1], [0.13, 0.088], [0.15, 0.081], [0.175, 0.068], [0.205, 0.056], [0.24, 0.047], [0.265, 0.038]];
const inShoe = (u: number, v: number, y: number): number => { const h = along(TALL, u), t = Math.max(0, (y - 0.02) / (h - 0.02)); return y < 0 || t >= 1 ? -1 : along(WIDE, u) * (1 - t ** 2.7) ** (1 / 2.7) - Math.abs(v - 0.013 * Math.exp(-(((u - 0.165) / 0.055) ** 2))); };
/** Dresses the resting body: softens what lies under cloth, lets the cloth stand off the skin, and closes each foot in a shoe. */
function dressed(fig: Figure, pos: Float32Array, arm: Float32Array, head: Float32Array): (nor: Float32Array) => void {
  const { indices: f, count, base, ao } = fig, ease = new Float32Array(count), off = new Float32Array(count), foot: number[] = [];
  for (let v = 0; v < count; v += 1) {
    const x = Math.abs(base[v * 3]), y = base[v * 3 + 1], z = base[v * 3 + 2], open = Math.min(1, Math.max(0.1, ao[v] * 1.5 - 0.15));
    if (head[v] > 0.5) { const over = y - hairline(x, z), ear = x > 0.077 && y < 1.602 && z > -0.03 && z < 0.045; if (over > 0 && !ear) { off[v] = step(0, 0.045, over) * (0.013 + 0.006 * step(1.62, 1.69, y) + 0.0025 * Math.sin(x * 190 + z * 60) * Math.sin(z * 140 + y * 90)); ease[v] = step(0, 0.03, over); } continue; }
    if (x < 0.3 && y < SHOE) { foot.push(v); continue; }
    if (arm[v] > 0.5) { const up = y - sleeve(x); if (up > -0.004) { off[v] = step(-0.004, 0.004, up) * (0.008 + 0.003 * step(0.09, 0, up)) * open; ease[v] = step(0, 0.02, up); } continue; }
    if (y > SHIRT) { const under = neckline(x, z) - y; if (under > 0) { off[v] = Math.max(0.0035, step(0, 0.006, under) * (0.004 + 0.004 * step(0, 0.06, under) + 0.006 * step(1.2, 1.0, y)) * step(SHIRT - 0.004, SHIRT + 0.007, y)) * open; ease[v] = step(0, 0.02, under); } continue; }
    // Joggers hang a little loose on the leg and gather at the ankle.
    off[v] = (0.0035 + 0.0065 * step(0.13, 0.22, y) * step(SHIRT, 0.8, y)) * open * step(CUFF - 0.022, CUFF - 0.014, y); ease[v] = 1;
  }
  // Cloth spans hollows and lies flat over what is round, most of all over the seat and the front of the hips.
  const relax = (how: Float32Array, passes: number) => {
    const tri: number[] = []; for (let i = 0; i < f.length; i += 3) if (how[f[i]] + how[f[i + 1]] + how[f[i + 2]] > 0) tri.push(f[i], f[i + 1], f[i + 2]);
    const sum = new Float32Array(count * 3), n = new Float32Array(count), own: number[] = []; for (const v of tri) n[v] += 2; for (let v = 0; v < count; v += 1) if (how[v] && n[v]) own.push(v);
    for (let pass = 0; pass < passes; pass += 1) {
      sum.fill(0);
      for (let i = 0; i < tri.length; i += 3) { const a = tri[i] * 3, b = tri[i + 1] * 3, c = tri[i + 2] * 3; for (let k = 0; k < 3; k += 1) { const [p, q, r] = [pos[a + k], pos[b + k], pos[c + k]]; sum[a + k] += q + r; sum[b + k] += p + r; sum[c + k] += p + q; } }
      for (const v of own) for (let k = 0; k < 3; k += 1) pos[v * 3 + k] += how[v] * 0.7 * (sum[v * 3 + k] / n[v] - pos[v * 3 + k]);
    }
  };
  relax(ease, 36);
  relax(ease.map((e, v) => { const y = base[v * 3 + 1]; return arm[v] > 0.5 ? 0 : e * step(0.68, 0.8, y) * step(1.02, 0.94, y); }), 70);
  const up = normals(pos, f); for (let v = 0; v < count; v += 1) if (off[v]) for (let k = 0; k < 3; k += 1) pos[v * 3 + k] += up[v * 3 + k] * off[v];
  // Every point of the foot goes straight out from the middle of the shoe to its surface, so toes disappear.
  const s = Math.sin(TOE), c = Math.cos(TOE), at = new Map<number, number[]>();
  for (const v of foot) {
    const side = base[v * 3] > 0 ? 1 : -1, dx = Math.abs(base[v * 3]) - HEEL[0], dz = base[v * 3 + 2] - HEEL[1], p = [dx * s + dz * c, dx * c - dz * s, base[v * 3 + 1]], u = Math.min(0.16, Math.max(0.045, p[0])), m = [u, 0.013 * Math.exp(-(((u - 0.165) / 0.055) ** 2)), 0.02 + (u < 0.1 ? Math.max(0, p[2] - 0.03) : 0)], d = p.map((x, k) => x - m[k]), l = Math.hypot(d[0], d[1], d[2]) || 1;
    let lo = 0, hi = 0.2; for (let k = 0; k < 16; k += 1) { const t = (lo + hi) / 2, q = m.map((x, j) => x + d[j] / l * t); if (inShoe(q[0], q[1], q[2]) > 0) lo = t; else hi = t; }
    const near = step(SHOE, SHOE - 0.03, p[2]), q = m.map((x, j) => (x + d[j] / l * lo) * near + (p[j] + (j < 2 ? d[j] / l * 0.003 : 0)) * (1 - near)); at.set(v, [...q, near]); pos[v * 3] = side * (HEEL[0] + q[0] * s + q[1] * c); pos[v * 3 + 1] = q[2]; pos[v * 3 + 2] = HEEL[1] + q[0] * c - q[1] * s;
  }
  return (nor) => {
    // Cloth is lit as it lies, not by the small step at its hem, which would show as a torn dark fringe.
    for (let v = 0; v < count; v += 1) if (head[v] <= 0.5) for (let k = 0; k < 3; k += 1) nor[v * 3 + k] = up[v * 3 + k];
    const e = 0.0025;
    for (const [v, q] of at) {
      const g = [0, 1, 2].map((k) => { const a = q.slice(0, 3), b = q.slice(0, 3); a[k] += e; b[k] -= e; a[2] = Math.max(a[2], 0.0001); b[2] = Math.max(b[2], 0.0001); return inShoe(b[0], b[1], b[2]) - inShoe(a[0], a[1], a[2]); });
      if (q[2] < 0.004) g[2] = Math.min(g[2], 0) - 0.3 * Math.hypot(g[0], g[1]);
      const side = base[v * 3] > 0 ? 1 : -1, n = [side * (g[0] * s + g[1] * c), g[2], g[0] * c - g[1] * s], l = Math.hypot(n[0], n[1], n[2]) || 1; for (let k = 0; k < 3; k += 1) nor[v * 3 + k] = n[k] / l * q[3] + up[v * 3 + k] * (1 - q[3]);
    }
  };
}

export function buildSurface(fig: Figure, bones: readonly string[], shape: Shape): Surface {
  const { count, base, height } = fig, raise = new Float32Array(count), extra = new Float32Array(count * 4), arms = new Float32Array(count), heads = new Float32Array(count), grow = shape.mass ? growth(fig) : null;
  const isArm = bones.map((n) => /^(hum|ulna|rad|elbH|hand|th[ABC]|[imrl]\d)/.test(n)), isHead = bones.map((n) => n === 'head');
  for (let v = 0; v < count; v += 1) {
    let arm = 0, head = 0; for (let k = 0; k < 4; k += 1) { const w = fig.weights[v * 4 + k] / 255, b = fig.bones[v * 4 + k]; if (isArm[b]) arm += w; if (isHead[b]) head += w; }
    // Shorts lie over the muscles: they show the shape beneath but not the grooves.
    arms[v] = arm; heads[v] = head;
    const y = base[v * 3 + 1], cloth = !shape.clothes && arm < 0.5 ? Math.min(1, Math.max(0, Math.min(y - HEM, WAIST - y) / 0.006 + 0.5)) : 0;
    raise[v] = height[v] * shape.definition * (1 - cloth * 0.75) + cloth * 0.0035 + (grow ? grow[v] * shape.mass : 0);
    extra.set([fig.ao[v], fig.edge[v], arm, head], v * 4);
  }
  const pos = lift(fig, raise), finish = shape.clothes ? dressed(fig, pos, arms, heads) : null;
  for (let v = 1; v < pos.length; v += 3) pos[v] = Math.max(0, pos[v]);
  const nor = normals(pos, fig.indices); finish?.(nor);
  return { pos, nor, extra };
}
