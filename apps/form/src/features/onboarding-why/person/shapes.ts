// The few solid shapes that equipment and furniture are made of. Six numbers a point: place, then direction it faces.
export type Shape = { v: number[]; i: number[] };

/** Turned on a lathe round the x axis. The profile lists [x, radius]; `n` sides, flat faces when there are few of them. */
function lathe(profile: readonly (readonly [number, number])[], n: number, flat: boolean): Shape {
  const v: number[] = [], i: number[] = [];
  for (let s = 0; s + 1 < profile.length; s += 1) {
    const [x0, r0] = profile[s], [x1, r1] = profile[s + 1], l = Math.hypot(x1 - x0, r1 - r0) || 1, nx = -(r1 - r0) / l, nr = (x1 - x0) / l;
    for (let k = 0; k < n; k += 1) {
      const a = k / n * Math.PI * 2, b = (k + 1) / n * Math.PI * 2, m = (a + b) / 2, o = v.length / 6;
      for (const [x, r, t] of [[x0, r0, a], [x1, r1, a], [x1, r1, b], [x0, r0, b]]) { const f = flat ? m : t; v.push(x, r * Math.cos(t), r * Math.sin(t), nx, nr * Math.cos(f), nr * Math.sin(f)); }
      i.push(o, o + 1, o + 2, o, o + 2, o + 3);
    }
  }
  return { v, i };
}
export const rodMesh = (): Shape => lathe([[-1, 0], [-1, 1], [1, 1], [1, 0]], 24, false);
/** A ball, for the body of a kettlebell. */
export const ballMesh = (): Shape => lathe(Array.from({ length: 13 }, (_, i): [number, number] => [-Math.cos(i / 12 * Math.PI), Math.sin(i / 12 * Math.PI)]), 24, false);
/** One end of a rubber dumbbell: six sides with a softened edge. */
export const bellMesh = (): Shape => lathe([[-1, 0], [-1, 0.8], [-0.8, 0.96], [-0.62, 1], [0.62, 1], [0.8, 0.96], [1, 0.78], [1, 0.42], [0.93, 0.38], [0.93, 0]], 6, true);
/** A box whose edges are slightly rounded, from -1 to 1. The rounding is stretched with the box, so it stays small. */
export function boxMesh(): Shape {
  const v: number[] = [], i: number[] = [], N = 6, R = 0.12;
  const bend = (t: number) => { const a = Math.max(0, Math.abs(t) - (1 - R)) / R; return Math.sign(t) * a; };
  const steps = [-1, -1 + R / 2, -1 + R, 1 - R, 1 - R / 2, 1];
  for (let a = 0; a < 3; a += 1) for (const s of [-1, 1]) {
    const o = v.length / 6;
    for (const p of steps) for (const q of steps) {
      const n = [0, 0, 0], c = [0, 0, 0], u = bend(p), w = bend(q), l = Math.hypot(1, u, w); n[a] = s / l; n[(a + 1) % 3] = u / l; n[(a + 2) % 3] = w / l;
      c[a] = s * (1 - R + R * (1 / l)); c[(a + 1) % 3] = Math.sign(p) * Math.min(Math.abs(p), 1 - R) + R * u / l; c[(a + 2) % 3] = Math.sign(q) * Math.min(Math.abs(q), 1 - R) + R * w / l; v.push(...c, ...n);
    }
    for (let p = 0; p + 1 < N; p += 1) for (let q = 0; q + 1 < N; q += 1) { const k = o + p * N + q; i.push(k, k + 1, k + N, k + 1, k + N + 1, k + N); }
  }
  return { v, i };
}
