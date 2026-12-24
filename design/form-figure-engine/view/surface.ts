// Raises the muscles on the figure by as much as a look asks for, and fits the shorts.
import type { Figure } from './asset';

export type Shape = { /** 1 is the baked definition. Less is softer, more is more athletic. */ definition: number };
export type Surface = { pos: Float32Array; nor: Float32Array; /** Contact shade, distance to the muscle's edge, share of arm, share of head. */ extra: Float32Array };
export const HEM = 0.755, WAIST = 0.975;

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

export function buildSurface(fig: Figure, bones: readonly string[], shape: Shape): Surface {
  const { count, base, height } = fig, flat = normals(base, fig.indices), pos = new Float32Array(count * 3), extra = new Float32Array(count * 4);
  const isArm = bones.map((n) => /^(hum|ulna|rad|elbH|hand|th[ABC]|[imrl]\d)/.test(n)), isHead = bones.map((n) => n === 'head');
  for (let v = 0; v < count; v += 1) {
    let arm = 0, head = 0; for (let k = 0; k < 4; k += 1) { const w = fig.weights[v * 4 + k] / 255, b = fig.bones[v * 4 + k]; if (isArm[b]) arm += w; if (isHead[b]) head += w; }
    // Shorts lie over the muscles: they show the shape beneath but not the grooves.
    const o = v * 3, y = base[o + 1], cloth = arm < 0.5 ? Math.min(1, Math.max(0, Math.min(y - HEM, WAIST - y) / 0.006 + 0.5)) : 0;
    const h = height[v] * shape.definition * (1 - cloth * 0.55) + cloth * 0.0035;
    for (let k = 0; k < 3; k += 1) pos[o + k] = base[o + k] + flat[o + k] * h;
    pos[o + 1] = Math.max(0, pos[o + 1]);
    extra.set([fig.ao[v], fig.edge[v], arm, head], v * 4);
  }
  return { pos, nor: normals(pos, fig.indices), extra };
}
