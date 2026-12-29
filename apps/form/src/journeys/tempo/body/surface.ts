// Raises the muscles on the figure by as much as a build asks for, and fits the clothes, the shoes and the hair.
// Adapted from Open Mat 3D.
import type { Figure } from './asset';

export type Shape = { /** 1 is the baked definition. Less is softer, more is more athletic. */ definition: number; /** Adds or removes muscle size. 0 is the scanned man, 2 is a strength athlete. */ mass: number };
export type Surface = { pos: Float32Array; nor: Float32Array; /** Contact shade, distance to the muscle's edge, share of arm, share of head. */ extra: Float32Array };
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

/** Clothes and hair are placed on the body standing still, arms a little out. The shader paints with the same lines (see `dressGLSL`). */
export const TEE_HEM = 0.885, SHOE_TOP = 0.088, SOCK_TOP = 0.118;
const SLEEVE = 0.17, CUT = 0.012;
const step01 = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** How far down the upper arm a point lies, from the shoulder, in metres. */
const downArm = (ax: number, y: number): number => (ax - 0.176) * 0.43 - (y - 1.338) * 0.903;
/** Below 0 inside the tee: how far a point lies past its neckline, hem or the end of a sleeve, in metres. */
export function teeAt(x: number, y: number, z: number, arm: number): number {
  const ax = Math.abs(x), neck = y - ((z > 0 ? 1.368 : 1.405) + 0.07 * (ax / 0.07) ** 4);
  return Math.max(neck, arm > 0.5 ? downArm(ax, y) - SLEEVE : TEE_HEM - y, y - 1.47);
}
/** Below 0 inside the hair. */
export function hairAt(x: number, y: number, z: number): number {
  return 1.5 + 0.126 * step01(0, 0.088, z) + 1.2 * x * x * step01(0.02, 0.07, z) - y;
}
/** The same two lines for the shader. */
export const dressGLSL = `
float teeAt(vec3 p, float arm){ float ax=abs(p.x), neck=p.y-((p.z>0.?1.368:1.405)+.07*pow(ax/.07,4.)); return max(max(neck,arm>.5?(ax-.176)*.43-(p.y-1.338)*.903-${SLEEVE}:${TEE_HEM.toFixed(3)}-p.y),p.y-1.47); }
float hairAt(vec3 p){ return 1.5+.126*smoothstep(0.,.088,p.z)+1.2*p.x*p.x*smoothstep(.02,.07,p.z)-p.y; }`;

/** Rounds the feet into shoes: the toes melt together, then the whole foot grows a little. */
function shoes(fig: Figure, pos: Float32Array): void {
  const { base, indices, count } = fig, low = (v: number) => base[v * 3 + 1] < SHOE_TOP, f: number[] = [];
  for (let i = 0; i < indices.length; i += 3) if (low(indices[i]) || low(indices[i + 1]) || low(indices[i + 2])) f.push(indices[i], indices[i + 1], indices[i + 2]);
  const sum = new Float32Array(count * 3), n = new Float32Array(count), own = [...new Set(f)].filter(low);
  for (const v of f) n[v] += 2;
  for (let pass = 0; pass < 220; pass += 1) {
    for (const v of f) sum[v * 3] = sum[v * 3 + 1] = sum[v * 3 + 2] = 0;
    for (let i = 0; i < f.length; i += 3) for (let k = 0; k < 3; k += 1) { const v = f[i + k], a = f[i + (k + 1) % 3], b = f[i + (k + 2) % 3]; for (let r = 0; r < 3; r += 1) sum[v * 3 + r] += pos[a * 3 + r] + pos[b * 3 + r]; }
    // Only the toes need all of it; the heel and instep keep their shape after a few rounds.
    for (const v of own) if (pass < 14 || base[v * 3 + 2] > 0.085) for (let r = 0; r < 3; r += 1) pos[v * 3 + r] += (sum[v * 3 + r] / n[v] - pos[v * 3 + r]) * 0.7;
  }
  const up = normals(pos, indices);
  for (const v of own) { const toe = step01(0.06, 0.13, base[v * 3 + 2]), k = step01(SHOE_TOP, SHOE_TOP - 0.018, base[v * 3 + 1]) * (0.012 + 0.012 * toe) + 0.004; for (let r = 0; r < 3; r += 1) pos[v * 3 + r] += up[v * 3 + r] * k; }
}

export function buildSurface(fig: Figure, bones: readonly string[], shape: Shape): Surface {
  const { count, base, height } = fig, raise = new Float32Array(count), extra = new Float32Array(count * 4), grow = shape.mass ? growth(fig) : null;
  const isArm = bones.map((n) => /^(hum|ulna|rad|elbH|hand|th[ABC]|[imrl]\d)/.test(n)), isHead = bones.map((n) => n === 'head');
  for (let v = 0; v < count; v += 1) {
    let arm = 0, head = 0; for (let k = 0; k < 4; k += 1) { const w = fig.weights[v * 4 + k] / 255, b = fig.bones[v * 4 + k]; if (isArm[b]) arm += w; if (isHead[b]) head += w; }
    // Loose cloth hangs a little off the body and shows its shape, not its grooves.
    const x = base[v * 3], y = base[v * 3 + 1], z = base[v * 3 + 2], ax = Math.abs(x), off = (d: number) => Math.min(1, Math.max(0, -d / CUT));
    const tee = off(teeAt(x, y, z, arm)), leg = arm < 0.5 ? off(Math.max(SOCK_TOP - 0.004 - y, y - 0.94)) : 0, wear = Math.max(leg, tee);
    // Room in the cloth: most below the knee and round the waist, least where a joint folds.
    const slack = Math.max(tee * (arm > 0.5 ? 0.007 + 0.004 * step01(0.05, SLEEVE, downArm(ax, y)) : 0.006 + 0.012 * step01(1.24, 1.0, y)), leg * (0.009 + 0.019 * step01(0.44, 0.2, y)));
    // Short hair: next to nothing at its edge, fuller toward the crown, so it never ends in a step.
    const hair = head > 0.5 ? step01(0, 0.075, -hairAt(x, y, z)) : 0;
    raise[v] = height[v] * shape.definition * (1 - wear * 0.85) + slack + (grow ? grow[v] * shape.mass : 0) + hair * 0.011;
    extra.set([fig.ao[v], fig.edge[v], arm, head], v * 4);
  }
  const pos = lift(fig, raise);
  shoes(fig, pos);
  for (let v = 1; v < pos.length; v += 3) pos[v] = Math.max(0, pos[v]);
  return { pos, nor: normals(pos, fig.indices), extra };
}

/** An ordinary fit adult: muscles that are there without being carved. */
export const ADULT: Shape = { definition: 0.34, mass: 0 };
