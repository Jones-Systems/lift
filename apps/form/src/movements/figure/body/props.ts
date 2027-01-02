// The few things people hold, sit on or lean on, in body units. Edges are rounded, so they catch the same soft light.
import { chairs, counters, walls } from './setup';
import type { Box } from './track';

export type Shape = { v: number[]; i: number[] };
/** Position, normal and colour number for every point. */
const put = (s: Shape, p: number[], n: number[], paint: number) => { s.v.push(p[0], p[1], p[2], n[0], n[1], n[2], paint); return s.v.length / 7 - 1; };

/** A box with rounded edges. */
export function block(s: Shape, c: number[], size: number[], r: number, paint: number) {
  const N = 6, half = size.map(x => x / 2), R = Math.min(r, ...half);
  for (let axis = 0; axis < 3; axis += 1) for (const side of [-1, 1]) {
    const u = (axis + 1) % 3, w = (axis + 2) % 3, start = s.v.length / 7;
    // Rows sit close together near the edges, where the surface turns.
    const steps = (h: number) => [...Array.from({ length: N }, (_, k) => -h + R * k / (N - 1)), ...Array.from({ length: N }, (_, k) => h - R + R * k / (N - 1))];
    const a = steps(half[u]), b = steps(half[w]);
    for (const x of a) for (const y of b) {
      const p = [0, 0, 0]; p[axis] = side * half[axis]; p[u] = x; p[w] = y;
      const inner = p.map((q, k) => Math.max(-half[k] + R, Math.min(half[k] - R, q))), d = p.map((q, k) => q - inner[k]), l = Math.hypot(...d) || 1;
      const n = d.map(q => q / l);
      put(s, inner.map((q, k) => c[k] + q + n[k] * R), n, paint);
    }
    for (let i = 0; i + 1 < a.length; i += 1) for (let j = 0; j + 1 < b.length; j += 1) { const o = start + i * b.length + j; s.i.push(o, o + 1, o + b.length, o + 1, o + b.length + 1, o + b.length); }
  }
}
/** A round shape along x, from its outline: distance along, then radius. */
export function turned(s: Shape, outline: number[][], paint: number, sides = 28) {
  const rows: number[] = [];
  for (let k = 0; k + 1 < outline.length; k += 1) {
    const [x0, r0] = outline[k], [x1, r1] = outline[k + 1], l = Math.hypot(x1 - x0, r1 - r0) || 1, nx = -(r1 - r0) / l, nr = (x1 - x0) / l;
    for (const [x, r] of [[x0, r0], [x1, r1]]) { rows.push(s.v.length / 7); for (let a = 0; a <= sides; a += 1) { const t = a / sides * Math.PI * 2; put(s, [x, Math.cos(t) * r, Math.sin(t) * r], [nx, Math.cos(t) * nr, Math.sin(t) * nr], paint); } }
    const [p, q] = rows.slice(-2);
    for (let a = 0; a < sides; a += 1) s.i.push(p + a, q + a, p + a + 1, p + a + 1, q + a, q + a + 1);
  }
}
export const PAINT = { steel: 0, rubber: 1, pad: 2, frame: 3, wood: 4, wall: 5 } as const;

export function dumbbell(big: boolean): Shape {
  const s: Shape = { v: [], i: [] }, r = big ? 0.066 : 0.053, w = big ? 0.056 : 0.044, from = 0.058;
  turned(s, [[-from, 0.0125], [-from + 0.012, 0.0145], [-0.02, 0.0158], [0.02, 0.0158], [from - 0.012, 0.0145], [from, 0.0125]], PAINT.steel, 20);
  for (const m of [-1, 1]) {
    const side = [[from, 0.012], [from, r * 0.72], [from + 0.007, r * 0.93], [from + 0.012, r], [from + w - 0.012, r], [from + w - 0.005, r * 0.93], [from + w, r * 0.74], [from + w - 0.003, r * 0.66], [from + w - 0.003, 0.0001]];
    turned(s, m > 0 ? side : side.map(([x, q]) => [-x, q]).reverse(), PAINT.rubber);
  }
  return s;
}

/** A bench, a chair, a step or a wall, from the plain box the movement is planned round. */
export function furniture(id: string, box: Box): Shape {
  const s: Shape = { v: [], i: [] }, [cx, cy, cz] = box.center, [w, h, d] = box.size, top = cy + h / 2, floor = cy - h / 2;
  if (walls.has(id)) { block(s, box.center, box.size, 0.012, PAINT.wall); return s; }
  // A kitchen counter: a wooden top on a plain cupboard.
  if (/^check-(hips|balance|pushup)/.test(id)) {
    block(s, [cx, top - 0.018, cz], [w, 0.036, d], 0.012, PAINT.wood);
    block(s, [cx, (top - 0.036 + floor) / 2, cz], [w - 0.05, top - 0.036 - floor, d - 0.05], 0.008, PAINT.wall);
    return s;
  }
  if (id === 'step-up') {
    block(s, [cx, top - 0.02, cz], [w, 0.04, d], 0.012, PAINT.pad);
    block(s, [cx, (top - 0.04 + floor) / 2, cz], [w - 0.03, top - 0.04 - floor, d - 0.03], 0.01, PAINT.frame);
    return s;
  }
  if (counters.has(id)) {
    block(s, [cx, top - 0.02, cz], [w + 0.03, 0.04, d + 0.03], 0.012, PAINT.wood);
    block(s, [cx, (top - 0.04 + floor + 0.06) / 2, cz], [w - 0.02, top - 0.1 - floor, d - 0.02], 0.008, PAINT.wall);
    block(s, [cx, floor + 0.03, cz], [w - 0.08, 0.06, d - 0.08], 0.004, PAINT.frame);
    return s;
  }
  if (chairs.has(id)) {
    const x = w / 2 - 0.025, z = d / 2 - 0.025, high = top + 0.4;
    block(s, [cx, top - 0.02, cz + 0.01], [w, 0.04, d], 0.016, PAINT.wood);
    for (const a of [-1, 1]) {
      block(s, [cx + a * x, (top - 0.03 + floor) / 2, cz + z], [0.034, top - 0.03 - floor, 0.034], 0.008, PAINT.wood);
      block(s, [cx + a * x, (high + floor) / 2, cz - z], [0.034, high - floor, 0.034], 0.01, PAINT.wood);
    }
    for (const y of [high - 0.05, high - 0.17]) block(s, [cx, y, cz - z], [w - 0.03, 0.075, 0.022], 0.01, PAINT.wood);
    return s;
  }
  // A padded bench on two feet.
  const long = d > w ? 2 : 0, l = box.size[long];
  block(s, [cx, top - 0.032, cz], [w, 0.064, d], 0.026, PAINT.pad);
  const beam = [0.05, 0.036, 0.05]; beam[long] = l - 0.1;
  block(s, [cx, top - 0.08, cz], beam, 0.008, PAINT.frame);
  for (const e of [-1, 1]) {
    const at = [cx, 0, cz]; at[long] += e * (l / 2 - 0.16);
    block(s, [at[0], (top - 0.08 + floor) / 2, at[2]], [0.045, top - 0.08 - floor, 0.045], 0.008, PAINT.frame);
    const base = [0.05, 0.03, 0.05]; base[long === 2 ? 0 : 2] = Math.max(0.3, (long === 2 ? w : d) + 0.04) * (long === 2 ? 1 : 0.8);
    block(s, [at[0], floor + 0.015, at[2]], base, 0.01, PAINT.frame);
  }
  return s;
}
