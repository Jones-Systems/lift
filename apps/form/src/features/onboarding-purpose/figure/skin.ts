// The bare skin: a calm body, not an athlete's chart, with its mouth closed. The engine's own tests load this file by itself,
// so it brings in nothing but types.
import type { Figure } from './asset';

/** How much of the sculpted muscle relief shows. */
const RELIEF = 0.3;
const smooth = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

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

/** The sculpted mouth is a little open. This closes it, and lets its corners rest a touch higher, as in a calm face. */
function closeMouth(pos: Float32Array): void {
  for (let v = 0; v < pos.length; v += 3) {
    const x = Math.abs(pos[v]), y = pos[v + 1]; if (pos[v + 2] < 0.08 || x > 0.045 || y < 1.48 || y > 1.535) continue;
    const off = y - 1.5066, near = smooth(0.031, 0.026, x), pull = -Math.sign(off) * 0.0022 * near * smooth(0.0175, 0.002, Math.abs(off));
    pos[v + 1] = y + pull + 0.0016 * smooth(0.008, 0.026, x) * smooth(0.045, 0.03, x) * smooth(0.02, 0.004, Math.abs(off));
  }
}
/** A sliver of a triangle that lies turned over shows as a dark speck, so its corners slide to the middle of the points around them. */
function unfold(pos: Float32Array, f: Uint32Array, up: Float32Array): void {
  const turned = (i: number) => { const a = f[i] * 3, b = f[i + 1] * 3, c = f[i + 2] * 3; let d = 0; for (let k = 0; k < 3; k += 1) { const m = (k + 1) % 3, n = (k + 2) % 3; d += ((pos[b + m] - pos[a + m]) * (pos[c + n] - pos[a + n]) - (pos[b + n] - pos[a + n]) * (pos[c + m] - pos[a + m])) * (up[a + k] + up[b + k] + up[c + k]); } return d <= 0; };
  for (let pass = 0; pass < 12; pass += 1) {
    const over = new Map<number, number[]>(); for (let i = 0; i < f.length; i += 3) if (turned(i)) for (let k = 0; k < 3; k += 1) over.set(f[i + k], [0, 0, 0, 0]);
    if (!over.size) break;
    for (let i = 0; i < f.length; i += 1) { const sum = over.get(f[i]); if (sum) for (const j of [i - (i % 3) + ((i + 1) % 3), i - (i % 3) + ((i + 2) % 3)]) { for (let k = 0; k < 3; k += 1) sum[k] += pos[f[j] * 3 + k]; sum[3] += 1; } }
    for (const [v, sum] of over) for (let k = 0; k < 3; k += 1) pos[v * 3 + k] = sum[k] / sum[3];
  }
}

/** The skin with its soft relief. `head` is each point's share of the head, which keeps its own sculpt. */
export function bareSkin(fig: Figure, head: ArrayLike<number>): Float32Array {
  const up = normals(fig.base, fig.indices), pos = Float32Array.from(fig.base, (x, o) => { const v = (o / 3) | 0; return x + up[o] * fig.height[v] * RELIEF * (1 - head[v]); });
  closeMouth(pos); unfold(pos, fig.indices, up); return pos;
}
