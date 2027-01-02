// Raises and fills out the muscles on the figure by as much as a build asks for, and fits the shorts.
import type { Figure } from './asset';

export type Shape = { /** 1 is the baked definition. Less is softer, more is more athletic. */ definition: number; /** Adds or removes muscle size. 0 is the scanned body, 2 is a strength athlete. */ mass: number; /** 0 to 1: how much of the settled, middle-aged outline there is: narrower shoulders, a fuller waist and hips. */ settled: number };
export type Surface = { pos: Float32Array; nor: Float32Array; /** Contact shade, distance to the muscle's edge, share of arm, share of head. */ extra: Float32Array };
const step01 = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const HEM = 0.612, WAIST = 0.968;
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

/** A body of about sixty: a little less across the shoulders, a little more round the waist and hips. In metres, for one point. */
function settle(x: number, y: number, z: number, arm: number): [number, number, number] {
  const ax = Math.abs(x), side = Math.sign(x), bell = (at: number, wide: number) => Math.exp(-(((y - at) / wide) ** 2)), trunk = 1 - arm;
  const narrow = 0.017 * step01(0.1, 0.19, ax) * bell(1.385, 0.075), waist = trunk * bell(1.09, 0.1) * step01(0.02, 0.12, ax), hips = trunk * bell(0.9, 0.085) * step01(0.04, 0.15, ax);
  return [side * (waist * 0.016 + hips * 0.008 - narrow), 0, trunk * step01(0.0, 0.07, z) * bell(1.075, 0.1) * 0.017 * (1 - step01(0.08, 0.17, ax)) - trunk * step01(0.02, 0.09, z) * bell(1.27, 0.06) * 0.007];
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

/** The hem of the sleeveless top. The shorts begin above it, so no skin shows between them. */
const TOP_HEM = 0.95;
/** Metres outside the sleeveless top, below 0 inside it: a round neck, wide shoulders, close under the arm. */
export function topAt(x: number, y: number, z: number): number {
  const ax = Math.abs(x), neck = y - ((z > 0 ? 1.35 : 1.4) + 0.085 * (ax / 0.062) ** 4), hole = ax - (0.215 - 0.1 * step01(1.22, 1.37, y));
  return Math.max(neck, hole, TOP_HEM - y, y - 1.47);
}
/** Metres outside the close-cropped hair, below 0 inside it. */
export function hairAt(x: number, y: number, z: number): number {
  return 1.502 + 0.128 * step01(-0.045, 0.07, z) + 2.2 * x * x * step01(0.02, 0.07, z) - y;
}
/** The same two lines for the shader, and where the legs of the shorts meet. */
export const dressGLSL = `
float topAt(vec3 p){ float ax=abs(p.x), neck=p.y-((p.z>0.?1.35:1.4)+.085*pow(ax/.062,4.)), hole=ax-(.215-.1*smoothstep(1.22,1.37,p.y)); return max(max(max(neck,hole),${TOP_HEM.toFixed(3)}-p.y),p.y-1.47); }
float gusset(vec3 p){ vec3 q=(p-vec3(0.,.785,-.005))/vec3(.075,.095,.12); q*=q; q*=q; return exp(-q.x-q.y-q.z); }
float hairAt(vec3 p){ return 1.502+.128*smoothstep(-.045,.07,p.z)+2.2*p.x*p.x*smoothstep(.02,.07,p.z)-p.y; }`;

/** Above this height the skin of the shoulder belongs to the arm as well as to the top, in metres. */
export const ARM_TOP = 1.285;

/** Where the legs of the shorts meet: 1 in the middle, 0 a hand's breadth away. Plain cloth spans it from front to back. */
const gusset = (x: number, y: number, z: number): number => Math.exp(-((x / 0.062) ** 4) - ((y - 0.768) / 0.075) ** 4 - ((z + 0.005) / 0.105) ** 4);

/** Lets the cloth hang a little: it follows the body but bridges its grooves, as knitted cotton does. */
function drape(fig: Figure, pos: Float32Array, cloth: Float32Array): void {
  const f: number[] = []; for (let i = 0; i < fig.indices.length; i += 3) { const [a, b, c] = [fig.indices[i], fig.indices[i + 1], fig.indices[i + 2]]; if (cloth[a] || cloth[b] || cloth[c]) f.push(a, b, c); }
  const n = new Float32Array(fig.count), sum = new Float32Array(fig.count * 3), own = [...new Set(f)].filter((v) => cloth[v] > 0); for (const v of f) n[v] += 2;
  // Front and back of the hips are bridged the most, so the shorts fall as one plain panel. The chest is softened as a shirt softens it.
  const loose = new Float32Array(fig.count); for (const v of own) {
    const x = fig.base[v * 3], y = fig.base[v * 3 + 1], z = fig.base[v * 3 + 2], panel = Math.exp(-((x / 0.085) ** 4) - ((y - 0.83) / 0.115) ** 4) * step01(-0.01, 0.04, z), seat = Math.exp(-((x / 0.095) ** 4) - ((y - 0.845) / 0.12) ** 4) * step01(-0.01, 0.04, -z), chest = Math.exp(-(((y - 1.24) / 0.11) ** 2)) * step01(0.02, 0.08, z);
    loose[v] = cloth[v] * Math.max(0.36, 0.36 + 0.58 * Math.max(panel, seat, gusset(x, y, z) * 1.08) + 0.3 * chest);
    if (cloth[v]) pos[v * 3 + 1] -= 0.03 * Math.exp(-((x / 0.04) ** 2) - ((y - 0.76) / 0.04) ** 2 - (z / 0.07) ** 2);
  }
  for (let pass = 0; pass < 72; pass += 1) {
    for (const v of f) sum[v * 3] = sum[v * 3 + 1] = sum[v * 3 + 2] = 0;
    for (let i = 0; i < f.length; i += 3) for (let k = 0; k < 3; k += 1) { const v = f[i + k] * 3, a = f[i + (k + 1) % 3] * 3, b = f[i + (k + 2) % 3] * 3; for (let r = 0; r < 3; r += 1) sum[v + r] += pos[a + r] + pos[b + r]; }
    for (const v of own) for (let r = 0; r < 3; r += 1) pos[v * 3 + r] += (sum[v * 3 + r] / n[v] - pos[v * 3 + r]) * loose[v];
  }
}

export function buildSurface(fig: Figure, bones: readonly string[], shape: Shape): Surface {
  const { count, base, height } = fig, raise = new Float32Array(count), extra = new Float32Array(count * 4), dressed = new Float32Array(count), moved = new Float32Array(count * 3), grow = shape.mass ? growth(fig) : null;
  const isArm = bones.map((n) => /^(hum|ulna|rad|elbH|hand|th[ABC]|[imrl]\d)/.test(n)), isHead = bones.map((n) => n === 'head');
  for (let v = 0; v < count; v += 1) {
    let arm = 0, head = 0; for (let k = 0; k < 4; k += 1) { const w = fig.weights[v * 4 + k] / 255, b = fig.bones[v * 4 + k]; if (isArm[b]) arm += w; if (isHead[b]) head += w; }
    // Clothes lie over the muscles: they show the shape beneath but only a hint of the grooves.
    const x = base[v * 3], y = base[v * 3 + 1], z = base[v * 3 + 2], shorts = arm < 0.5 ? Math.min(1, Math.max(0, Math.min(y - HEM, WAIST - y) / 0.006 + 0.5)) : 0;
    const top = (arm < 0.5 ? 1 : step01(ARM_TOP, ARM_TOP + 0.02, y)) * Math.min(1, Math.max(0, -topAt(x, y, z) / 0.006)), cloth = dressed[v] = Math.max(shorts, top);
    // Short hair, modelled as a sculptor would: a low, even mass with a shallow grain.
    const hair = head > 0.5 ? step01(-0.004, 0.03, -hairAt(x, y, z)) : 0, grain = (Math.sin(x * 131 + z * 71 + y * 23) + Math.sin(y * 117 - x * 53 + 1) + Math.sin(z * 139 + y * 61 - x * 29 + 2) + Math.sin(x * 211 - z * 173 + y * 97)) / 4;
    raise[v] = height[v] * shape.definition * (1 - cloth * 0.8) + cloth * 0.004 + shorts * 0.007 * step01(0.78, HEM + 0.01, y) + (grow ? grow[v] * shape.mass : 0) + hair * (0.01 + 0.0035 * grain);
    // Where cloth bridges a groove there is no groove to be dark.
    const flat = shorts * Math.exp(-((x / 0.1) ** 4) - ((y - 0.83) / 0.13) ** 4), settled = settle(x, y, z, arm); moved.set(settled.map((d) => d * shape.settled), v * 3);
    extra.set([fig.ao[v] + (1 - fig.ao[v]) * Math.max(flat, cloth * 0.45, shorts * gusset(x, y, z)), fig.edge[v], arm, head], v * 4);
  }
  const pos = lift(fig, raise); for (let o = 0; o < pos.length; o += 1) pos[o] += moved[o]; drape(fig, pos, dressed);
  for (let v = 1; v < pos.length; v += 3) pos[v] = Math.max(0, pos[v]);
  // The front of the shorts is lit as the plain panel it is.
  const nor = normals(pos, fig.indices); for (let v = 0; v < count; v += 1) { const x = base[v * 3], y = base[v * 3 + 1], z = base[v * 3 + 2], k = dressed[v] * 0.85 * Math.exp(-((x / 0.075) ** 4) - ((y - 0.835) / 0.1) ** 4) * step01(0.03, 0.07, Math.abs(z)); if (k < 0.01) continue; const to = [x * 3, 0.1, Math.sign(z)], n = [0, 1, 2].map((r) => nor[v * 3 + r] * (1 - k) + to[r] * k), l = Math.hypot(...n) || 1; nor.set(n.map((c) => c / l), v * 3); }
  // Between the legs the light turns over slowly, as on one piece of cloth, so there is neither a hole nor a crease.
  const own: number[] = []; for (let v = 0; v < count; v += 1) if (dressed[v] > 0 && gusset(base[v * 3], base[v * 3 + 1], base[v * 3 + 2]) > 0.02) own.push(v);
  const at = new Map(own.map((v, i) => [v, i])), near = new Float32Array(own.length * 4);
  for (let pass = 0; pass < 26; pass += 1) {
    near.fill(0); for (let i = 0; i < fig.indices.length; i += 3) for (let k = 0; k < 3; k += 1) { const o = at.get(fig.indices[i + k]); if (o === undefined) continue; for (const j of [1, 2]) { const u = fig.indices[i + (k + j) % 3] * 3; for (let r = 0; r < 3; r += 1) near[o * 4 + r] += nor[u + r]; near[o * 4 + 3] += 1; } }
    own.forEach((v, i) => { const k = Math.min(1, gusset(base[v * 3], base[v * 3 + 1], base[v * 3 + 2]) * 1.4), n = [0, 1, 2].map((r) => nor[v * 3 + r] * (1 - k) + near[i * 4 + r] / near[i * 4 + 3] * k), l = Math.hypot(...n) || 1; nor.set(n.map((c) => c / l), v * 3); });
  }
  return { pos, nor, extra };
}

/**
 * For every point of the body, its share of each of the given groups, 0 to 255, evened out over a few neighbouring points so that
 * the edge of a lit muscle is a soft line and not a row of triangle corners. Worked out once; lighting a muscle is then only
 * a matter of one number per group, so any mix of muscles can brighten and fade at the same moment.
 */
export function groupShares(fig: Figure, groups: readonly string[]): Uint8Array[] {
  const { count, indices: f, label, other } = fig, own = fig.labels.map((l) => groups.indexOf(l.group)), of = Int8Array.from(label, (l) => own[l]), beside = Int8Array.from(other, (l) => own[l]);
  // Neighbours of every point as one list, so a pass only visits the points near a border.
  const start = new Uint32Array(count + 1); for (let i = 0; i < f.length; i += 1) start[f[i] + 1] += 2; for (let v = 0; v < count; v += 1) start[v + 1] += start[v];
  const next = new Uint32Array(start[count]), fill = start.slice();
  for (let i = 0; i < f.length; i += 3) for (let k = 0; k < 3; k += 1) { const v = f[i + k]; next[fill[v]++] = f[i + (k + 1) % 3]; next[fill[v]++] = f[i + (k + 2) % 3]; }
  const out = Array.from({ length: Math.ceil(groups.length / 4) }, () => new Uint8Array(count * 4)), near = new Uint8Array(count), now = new Float32Array(count), then = new Float32Array(count);
  for (let g = 0; g < groups.length; g += 1) {
    const share = (v: number) => ((of[v] === g ? 1 : 0) + (beside[v] === g ? 1 : 0)) / 2; near.fill(0); let ring: number[] = [];
    for (let v = 0; v < count; v += 1) { const s = now[v] = share(v); if (s <= 0) continue; for (let i = start[v]; i < start[v + 1]; i += 1) if (s < 1 || share(next[i]) < 1) { near[v] = 1; ring.push(v); break; } }
    const band = ring.slice();
    for (let r = 0; r < 7; r += 1) { const wide: number[] = []; for (const v of ring) for (let i = start[v]; i < start[v + 1]; i += 1) { const n = next[i]; if (!near[n]) { near[n] = 1; wide.push(n); band.push(n); } } ring = wide; }
    for (let pass = 0; pass < 14; pass += 1) {
      for (const v of band) { let sum = 0; for (let i = start[v]; i < start[v + 1]; i += 1) sum += now[next[i]]; then[v] = 0.4 * now[v] + 0.6 * sum / Math.max(1, start[v + 1] - start[v]); }
      for (const v of band) now[v] = then[v];
    }
    const into = out[g >> 2], at = g & 3; for (let v = 0; v < count; v += 1) into[v * 4 + at] = Math.round(now[v] * 255);
  }
  return out;
}
