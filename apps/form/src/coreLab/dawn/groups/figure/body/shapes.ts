// The plain solids that bars, weights and the bench are made of: positions and normals in one list, triangles in the other.
import type { V3 } from './matrix';

export type Solid = { v: number[]; i: number[] };

/** Unit cylinder along x, from -1 to 1, with slightly rounded rims so an edge catches the light instead of cutting it. */
export function cylinder(sides: number): Solid {
  const v: number[] = [], i: number[] = [], rows: [x: number, r: number, nx: number][] = [[-1, 0, -1], [-1, 0.94, -1], [-0.8, 1, -0.4], [-0.6, 1, 0], [0.6, 1, 0], [0.8, 1, 0.4], [1, 0.94, 1], [1, 0, 1]];
  for (const [x, r, nx] of rows) for (let k = 0; k <= sides; k += 1) {
    const a = k / sides * Math.PI * 2, out = Math.sqrt(1 - nx * nx); v.push(x, Math.cos(a) * r, Math.sin(a) * r, nx, Math.cos(a) * out, Math.sin(a) * out);
  }
  const n = sides + 1; for (let r = 0; r + 1 < rows.length; r += 1) for (let k = 0; k < sides; k += 1) { const o = r * n + k; i.push(o, o + 1, o + n, o + 1, o + n + 1, o + n); }
  return { v, i };
}
/** A cushion: a unit cube whose corners are rounded by `soft`, a share of each half side. */
export function cushion(soft: V3, steps = 6): Solid {
  const v: number[] = [], i: number[] = [], n = (steps + 1) * 2;
  // Points gather at both rounded ends; the straight run between them needs none.
  const at = (k: number, axis: number) => k <= steps ? -1 + soft[axis] * (k / steps) : 1 - soft[axis] * ((n - 1 - k) / steps);
  for (let a = 0; a < 3; a += 1) for (const s of [-1, 1]) {
    const o = v.length / 6;
    for (let p = 0; p < n; p += 1) for (let q = 0; q < n; q += 1) {
      const c = [0, 0, 0]; c[a] = s; c[(a + 1) % 3] = at(p, (a + 1) % 3); c[(a + 2) % 3] = at(q, (a + 2) % 3);
      const core = c.map((x, k) => Math.max(-1 + soft[k], Math.min(1 - soft[k], x))), d = c.map((x, k) => (x - core[k]) / soft[k]), l = Math.hypot(d[0], d[1], d[2]) || 1;
      v.push(...core.map((x, k) => x + d[k] / l * soft[k]), ...d.map((x) => x / l));
    }
    for (let p = 0; p + 1 < n; p += 1) for (let q = 0; q + 1 < n; q += 1) { const k = o + p * n + q; i.push(k, k + 1, k + n, k + 1, k + n + 1, k + n); }
  }
  return { v, i };
}
/** The floor. */
export const plane = (): Solid => ({ v: [-1, 0, -1, 0, 1, 0, 1, 0, -1, 0, 1, 0, 1, 0, 1, 0, 1, 0, -1, 0, 1, 0, 1, 0], i: [0, 1, 2, 0, 2, 3] });
