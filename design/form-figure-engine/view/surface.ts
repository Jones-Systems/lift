// Raises and fills out the muscles on the figure by as much as a build asks for, and fits the shorts.
import type { Figure } from './asset';

export type Shape = { /** 1 is the baked definition. Less is softer, more is more athletic. */ definition: number; /** Adds or removes muscle size. 0 is the scanned man, 2 is a strength athlete. */ mass: number };
export type Surface = { pos: Float32Array; nor: Float32Array; /** Contact shade, distance to the muscle's edge, share of arm, share of head. */ extra: Float32Array };
export const HEM = 0.672, WAIST = 0.968;
/** The left eyeball. */
export const EYE = [0.0329, 1.5780, 0.1218], EYE_R = 0.0144;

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

/** Growth at every point, blended across borders so that a bigger body is still one smooth body. */
function growth(fig: Figure): Float32Array {
  const f = fig.indices, per = fig.labels.map((l) => (GROWTH[l.group] ?? 0) / 1000), n = new Float32Array(fig.count);
  for (let i = 0; i < f.length; i += 1) n[f[i]] += 2;
  let g: Float32Array = Float32Array.from(fig.label, (l) => per[l]), next = new Float32Array(fig.count);
  for (let pass = 0; pass < 18; pass += 1) {
    next.fill(0);
    for (let i = 0; i < f.length; i += 3) { const a = f[i], b = f[i + 1], c = f[i + 2]; next[a] += g[b] + g[c]; next[b] += g[a] + g[c]; next[c] += g[a] + g[b]; }
    for (let v = 0; v < fig.count; v += 1) next[v] /= n[v] || 1;
    [g, next] = [next, g as Float32Array<ArrayBuffer>];
  }
  return g;
}

export function buildSurface(fig: Figure, bones: readonly string[], shape: Shape): Surface {
  const { count, base, height } = fig, flat = normals(base, fig.indices), pos = new Float32Array(count * 3), extra = new Float32Array(count * 4), grow = shape.mass ? growth(fig) : null;
  const isArm = bones.map((n) => /^(hum|ulna|rad|elbH|hand|th[ABC]|[imrl]\d)/.test(n)), isHead = bones.map((n) => n === 'head');
  for (let v = 0; v < count; v += 1) {
    let arm = 0, head = 0; for (let k = 0; k < 4; k += 1) { const w = fig.weights[v * 4 + k] / 255, b = fig.bones[v * 4 + k]; if (isArm[b]) arm += w; if (isHead[b]) head += w; }
    // Shorts lie over the muscles: they show the shape beneath but not the grooves.
    const o = v * 3, y = base[o + 1], cloth = arm < 0.5 ? Math.min(1, Math.max(0, Math.min(y - HEM, WAIST - y) / 0.006 + 0.5)) : 0;
    const h = height[v] * shape.definition * (1 - cloth * 0.75) + cloth * 0.0035 + (grow ? grow[v] * shape.mass : 0);
    for (let k = 0; k < 3; k += 1) pos[o + k] = base[o + k] + flat[o + k] * h;
    pos[o + 1] = Math.max(0, pos[o + 1]);
    extra.set([fig.ao[v], fig.edge[v], arm, head], v * 4);
  }
  return { pos, nor: normals(pos, fig.indices), extra };
}
