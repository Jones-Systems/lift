// Hand-drawn geometry. Every edge is uneven, and every edge is the same each time: the wobble comes from a seed.
export type Point = readonly [number, number];

/** 0..1, the same for the same pair of whole numbers. */
export function noise(seed: number, index: number): number {
  const x = Math.sin(seed * 127.1 + index * 311.7 + 74.7) * 43758.5453;
  return x - Math.floor(x);
}
/** -1..1. */
export const jitter = (seed: number, index: number) => noise(seed, index) * 2 - 1;
const n = (value: number) => Math.round(value * 100) / 100;

/** A soft curve through every point; closed shapes join up with no corner at the start. */
export function smooth(points: readonly Point[], closed = false): string {
  const count = points.length;
  if (count < 2) return '';
  const at = (i: number) => (closed ? points[(i + count) % count] : points[Math.min(count - 1, Math.max(0, i))]);
  let d = `M${n(points[0][0])} ${n(points[0][1])}`;
  for (let i = 0; i < (closed ? count : count - 1); i += 1) {
    const [a, b, e, f] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    d += `C${n(b[0] + (e[0] - a[0]) / 6)} ${n(b[1] + (e[1] - a[1]) / 6)} ${n(e[0] - (f[0] - b[0]) / 6)} ${n(e[1] - (f[1] - b[1]) / 6)} ${n(e[0])} ${n(e[1])}`;
  }
  return closed ? `${d}Z` : d;
}

/** A hand-cut rectangle: straight-ish sides that wander by about `rough`, corners a little off. */
export function wobbleRect(w: number, h: number, seed = 1, rough = 1.6): string {
  if (w <= 0 || h <= 0) return '';
  const side = (length: number) => Math.max(2, Math.min(9, Math.round(length / 46)));
  const across = side(w);
  const down = side(h);
  const points: Point[] = [];
  let i = 0;
  const j = () => jitter(seed, (i += 1)) * rough;
  for (let k = 0; k < across; k += 1) points.push([(w * k) / across + (k ? j() * 3 : j()), j()]);
  for (let k = 0; k < down; k += 1) points.push([w + j(), (h * k) / down + (k ? j() * 3 : j())]);
  for (let k = 0; k < across; k += 1) points.push([w - (w * k) / across + (k ? j() * 3 : j()), h + j()]);
  for (let k = 0; k < down; k += 1) points.push([j(), h - (h * k) / down + (k ? j() * 3 : j())]);
  const corners = new Set([0, across, across + down, across * 2 + down]);
  // Sides bow between cuts; corners stay corners, only slightly blunt.
  let d = '';
  points.forEach((p, k) => {
    const next = points[(k + 1) % points.length];
    if (!k) d = `M${n(p[0])} ${n(p[1])}`;
    const mid: Point = [(p[0] + next[0]) / 2 + j() * 0.6, (p[1] + next[1]) / 2 + j() * 0.6];
    d += corners.has(k) || corners.has((k + 1) % points.length) ? `L${n(next[0])} ${n(next[1])}` : `Q${n(mid[0])} ${n(mid[1])} ${n(next[0])} ${n(next[1])}`;
  });
  return `${d}Z`;
}

/** A pencil line across `w`, sagging and lifting by about `rough`, centred on y = 0 unless `y` is given. */
export function wobbleLine(w: number, seed = 1, rough = 1.4, y = 0): string {
  const count = Math.max(3, Math.round(w / 36));
  return smooth(Array.from({ length: count + 1 }, (_, i) => [(w * i) / count, y + jitter(seed, i) * rough] as const));
}

/** A pencilled ring round a `w` × `h` space, overshooting where the pencil comes back to its start. */
export function wobbleCircle(w: number, h: number, seed = 1, turns = 1.12): string {
  const steps = Math.round(14 * turns);
  const start = -2.2 + jitter(seed, 0) * 0.3;
  return smooth(Array.from({ length: steps + 1 }, (_, i) => {
    const angle = start + (i / 14) * Math.PI * 2;
    const grow = 1 + (i / steps) * 0.07 - 0.035 + jitter(seed, i + 1) * 0.022;
    return [w / 2 + Math.cos(angle) * (w / 2) * grow, h / 2 + Math.sin(angle) * (h / 2) * grow] as const;
  }));
}

/** A puddle of paint filling a `w` × `h` space: a few slow swells with a small ripple. `rough` 0..1 sets how far its edge wanders. */
export function blot(w: number, h: number, seed = 1, rough = 0.12, points = 20): string {
  const [one, two, three] = [1, 2, 3].map((i) => noise(seed, i) * Math.PI * 2);
  return smooth(Array.from({ length: points }, (_, i) => {
    const angle = (i / points) * Math.PI * 2;
    const swell = Math.sin(angle * 2 + one) * 0.5 + Math.sin(angle * 3 + two) * 0.34 + Math.sin(angle * 5 + three) * 0.16;
    const reach = 1 - rough + swell * rough + jitter(seed, i + 40) * rough * 0.16;
    return [w / 2 + Math.cos(angle) * (w / 2) * reach, h / 2 + Math.sin(angle) * (h / 2) * reach] as const;
  }), true);
}

/** One loaded brush pulled left to right: a rounded start, wandering edges and a dry end where the bristles lift one by one. */
export function brushStroke(w: number, h: number, seed = 1): string {
  if (w <= 0 || h <= 0) return '';
  const steps = Math.max(4, Math.round(w / 48));
  const inner = w - 30;
  const top: Point[] = [];
  const bottom: Point[] = [];
  for (let i = 0; i <= steps; i += 1) {
    top.push([8 + (inner * i) / steps, 2.6 + jitter(seed, i) * 1.7 - (i / steps) * 1.4]);
    bottom.push([8 + inner - (inner * i) / steps, h - 2.6 + jitter(seed, i + 30) * 1.7 + (i / steps) * 1.4 - 1.4]);
  }
  // Bristles leave together near the middle of the stroke and straggle at its edges.
  const hairs = Math.max(3, Math.round(h / 13));
  const tips: Point[] = [];
  for (let i = 0; i < hairs; i += 1) {
    const from = 2 + ((h - 4) * i) / hairs;
    const tall = (h - 4) / hairs;
    const middle = 1 - Math.abs((i + 0.5) / hairs - 0.45) * 1.5;
    const reach = w - 13 + middle * 11 - noise(seed, i + 60) * 7;
    tips.push([reach - 3, from + tall * 0.2], [reach, from + tall * 0.48], [reach - 5 - noise(seed, i + 70) * 3, from + tall * 0.82]);
    if (i < hairs - 1) tips.push([reach - 13 - noise(seed, i + 80) * 8, from + tall * 0.97]);
  }
  const start: Point[] = [[2.6 + jitter(seed, 90), h * 0.78], [0.8, h * 0.52 + jitter(seed, 91) * 3], [3 + jitter(seed, 92), h * 0.2]];
  return smooth([...top, ...tips, ...bottom, ...start], true);
}

/** Length of a path made of absolute M, L, C, Q and Z commands, close enough to draw it stroke by stroke. */
export function pathLength(d: string): number {
  let total = 0;
  let at: Point = [0, 0];
  let from: Point = [0, 0];
  const step = (to: Point) => { total += Math.hypot(to[0] - at[0], to[1] - at[1]); at = to; };
  for (const [, command, rest] of d.matchAll(/([MLCQZ])([^MLCQZ]*)/g)) {
    const v = (rest.match(/-?\d*\.?\d+/g) ?? []).map(Number);
    if (command === 'M') { at = [v[0], v[1]]; from = at; }
    if (command === 'L') for (let i = 0; i + 1 < v.length; i += 2) step([v[i], v[i + 1]]);
    if (command === 'Z') step(from);
    const size = command === 'C' ? 6 : command === 'Q' ? 4 : 0;
    for (let i = 0; size && i + size <= v.length; i += size) {
      const p0 = at;
      for (let s = 1; s <= 6; s += 1) {
        const u = s / 6;
        const m = 1 - u;
        const [a, b, e] = size === 6
          ? [[v[i], v[i + 1]], [v[i + 2], v[i + 3]], [v[i + 4], v[i + 5]]]
          : [[p0[0] + (2 / 3) * (v[i] - p0[0]), p0[1] + (2 / 3) * (v[i + 1] - p0[1])], [v[i + 2] + (2 / 3) * (v[i] - v[i + 2]), v[i + 3] + (2 / 3) * (v[i + 1] - v[i + 3])], [v[i + 2], v[i + 3]]];
        step([0, 1].map((k) => m * m * m * p0[k] + 3 * m * m * u * a[k] + 3 * m * u * u * b[k] + u * u * u * e[k]) as unknown as Point);
      }
    }
  }
  return total;
}
