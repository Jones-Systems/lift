// Fits plain clothes, shoes and short hair to the scanned body: a loose T-shirt, long trousers. From Form's figure engine study.
import type { Figure } from './asset';

export type Shape = { /** 1 is the baked definition. Less is softer, more is more athletic. */ definition: number; /** Adds or removes muscle size. 0 is the scanned man, 2 is a strength athlete. */ mass: number };
export type Surface = { pos: Float32Array; nor: Float32Array; /** Contact shade, distance to the muscle's edge, share of arm, share of head. */ extra: Float32Array };
export const TROUSER_HEM = 0.118, WAIST = 0.985;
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
  const up = normals(fig.base, fig.indices); return untangle(fig, fig.base.map((x, o) => x + up[o] * raise[(o / 3) | 0]), up);
}
function untangle(fig: Figure, pos: Float32Array, up: Float32Array): Float32Array {
  const { base, indices } = fig, f = indices.filter((_, i) => { const k = i - (i % 3); return Math.min(base[indices[k] * 3 + 1], base[indices[k + 1] * 3 + 1], base[indices[k + 2] * 3 + 1]) >= SHOE_TOP; });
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

/** Clothes and hair are placed on the body standing still. The shader paints with the same lines (see `dressGLSL`). */
export const SHIRT_HEM = 0.925, SHOE_TOP = 0.092;
const SHOULDER = [0.176, 1.338, -0.0045], ALONG = [0.4295, -0.9031, 0.0052], SLEEVE = 0.17;
const step01 = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Below 0 inside the T-shirt: how far a point lies past its neckline, hem or sleeve, in metres. */
export function shirtAt(x: number, y: number, z: number, arm: number): number {
  const ax = Math.abs(x), neck = y - ((z > 0 ? 1.392 : 1.43) + 0.05 * (ax / 0.07) ** 4), sleeve = (ax - SHOULDER[0]) * ALONG[0] + (y - SHOULDER[1]) * ALONG[1] + (z - SHOULDER[2]) * ALONG[2] - SLEEVE;
  return arm > 0.5 ? sleeve : Math.max(neck, SHIRT_HEM - y, y - 1.5);
}
/** Below 0 inside the hair. */
export function hairAt(x: number, y: number, z: number): number {
  return 1.5 + 0.126 * step01(-0.045, 0.07, z) + 2.2 * x * x * step01(0.02, 0.07, z) - y;
}
/** The same two lines for the shader. */
export const dressGLSL = `
float shirtAt(vec3 p, float arm){ float ax=abs(p.x), neck=p.y-((p.z>0.?1.392:1.43)+.05*pow(ax/.07,4.)), sleeve=dot(vec3(ax,p.yz)-vec3(${SHOULDER.map((v) => v.toFixed(4))}),vec3(${ALONG.map((v) => v.toFixed(4))}))-${SLEEVE.toFixed(3)}; return arm>.5?sleeve:max(max(neck,${SHIRT_HEM.toFixed(3)}-p.y),p.y-1.5); }
float hairAt(vec3 p){ return 1.5+.126*smoothstep(-.045,.07,p.z)+2.2*p.x*p.x*smoothstep(.02,.07,p.z)-p.y; }`;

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

/** Lets the shirt and the trousers fall over the body instead of following it: the cloth is evened out, then stands off a little. */
function drape(fig: Figure, pos: Float32Array, loose: Float32Array, off: Float32Array): void {
  const { indices, count } = fig, f: number[] = [];
  for (let i = 0; i < indices.length; i += 3) if (loose[indices[i]] || loose[indices[i + 1]] || loose[indices[i + 2]]) f.push(indices[i], indices[i + 1], indices[i + 2]);
  const sum = new Float32Array(count * 3), n = new Float32Array(count), own = [...new Set(f)].filter((v) => loose[v] > 0);
  for (const v of f) n[v] += 2;
  for (let pass = 0; pass < 150; pass += 1) {
    for (const v of f) sum[v * 3] = sum[v * 3 + 1] = sum[v * 3 + 2] = 0;
    for (let i = 0; i < f.length; i += 3) for (let k = 0; k < 3; k += 1) { const v = f[i + k], a = f[i + (k + 1) % 3], b = f[i + (k + 2) % 3]; for (let r = 0; r < 3; r += 1) sum[v * 3 + r] += pos[a * 3 + r] + pos[b * 3 + r]; }
    const step = 0.72; for (const v of own) for (let r = 0; r < 3; r += 1) pos[v * 3 + r] += (sum[v * 3 + r] / n[v] - pos[v * 3 + r]) * step * loose[v];
  }
  const up = normals(pos, indices);
  for (const v of own) for (let r = 0; r < 3; r += 1) pos[v * 3 + r] += up[v * 3 + r] * off[v];
}

/** The sculpt's mouth is set hard. Its corners come up by about two millimetres, both lips together. */
const MOUTH = { x: 0.025, y: 1.5085, wide: 0.013, high: 0.022, up: 0.0018 };
function warm(fig: Figure, pos: Float32Array): void {
  for (let v = 0; v < fig.count; v += 1) { const x = Math.abs(fig.base[v * 3]), y = fig.base[v * 3 + 1]; if (fig.base[v * 3 + 2] > 0.06 && y > 1.45 && y < 1.57) pos[v * 3 + 1] += MOUTH.up * Math.exp(-(((x - MOUTH.x) / MOUTH.wide) ** 2) - ((y - MOUTH.y) / MOUTH.high) ** 2); }
}

/**
 * The clothed body, point by point. Working it out takes about a second, so the result is saved with the app
 * (`assets/figure/everyday.bin`, see `saveShape`) and this runs only when that file is missing or does not match.
 */
export function buildSurface(fig: Figure, bones: readonly string[], shape: Shape, saved: Float32Array | null = null): Surface {
  const { count, base, height } = fig, raise = new Float32Array(count), loose = new Float32Array(count), cloth = new Float32Array(count), extra = new Float32Array(count * 4), grow = shape.mass && !saved ? growth(fig) : null;
  const isArm = bones.map((n) => /^(hum|ulna|rad|elbH|hand|th[ABC]|[imrl]\d)/.test(n)), isHead = bones.map((n) => n === 'head');
  for (let v = 0; v < count; v += 1) {
    let arm = 0, head = 0; for (let k = 0; k < 4; k += 1) { const w = fig.weights[v * 4 + k] / 255, b = fig.bones[v * 4 + k]; if (isArm[b]) arm += w; if (isHead[b]) head += w; }
    // Cloth hides the muscles beneath it and hangs a little away from them, most at the hem of the shirt and the trouser legs.
    const x = base[v * 3], y = base[v * 3 + 1], z = base[v * 3 + 2], legs = arm < 0.5 ? step01(TROUSER_HEM - 0.004, TROUSER_HEM + 0.01, y) * step01(SHIRT_HEM + 0.03, SHIRT_HEM - 0.01, y) : 0;
    const inside = -shirtAt(x, y, z, arm), top = step01(0, 0.035, inside), hair = head > 0.5 ? step01(-0.002, 0.03, -hairAt(x, y, z)) : 0;
    loose[v] = Math.max(step01(-0.03, 0.02, inside), arm < 0.5 ? step01(TROUSER_HEM, TROUSER_HEM + 0.05, y) * step01(WAIST + 0.02, WAIST - 0.02, y) : 0);
    const hang = legs * (0.010 + 0.019 * step01(0.66, 0.24, y)) + top * (arm > 0.5 ? 0.012 : 0.013 + 0.014 * step01(1.22, 1.0, y));
    raise[v] = height[v] * shape.definition * (1 - Math.max(legs, top) * 0.95) + (grow ? grow[v] * shape.mass : 0) + hair * 0.011;
    cloth[v] = hang; extra.set([fig.ao[v], fig.edge[v], arm, head], v * 4);
  }
  if (saved) return { pos: saved, nor: normals(saved, fig.indices), extra };
  const pos = lift(fig, raise);
  drape(fig, pos, loose, cloth);
  untangle(fig, pos, normals(fig.base, fig.indices));
  shoes(fig, pos); warm(fig, pos);
  for (let v = 1; v < pos.length; v += 3) pos[v] = Math.max(0, pos[v]);
  return { pos, nor: normals(pos, fig.indices), extra };
}

/** A grown-up in ordinary shape, not an athlete. */
export const EVERYDAY: Shape = { definition: 0.1, mass: -0.85 };

/** The clothed body as a file: two bytes for each coordinate over this span, which is finer than a twentieth of a millimetre. */
const SPAN = { from: [-0.5, 0, -0.2], size: [1, 1.8, 0.5] };
export const saveShape = (pos: Float32Array): Uint16Array => Uint16Array.from(pos, (x, i) => Math.round(((x - SPAN.from[i % 3]) / SPAN.size[i % 3]) * 65535));
export function readShape(bin: ArrayBuffer, fig: Figure): Float32Array | null {
  return bin.byteLength === fig.count * 6 ? Float32Array.from(new Uint16Array(bin), (x, i) => SPAN.from[i % 3] + (x / 65535) * SPAN.size[i % 3]) : null;
}
