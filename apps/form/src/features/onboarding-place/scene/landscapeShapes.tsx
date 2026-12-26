// The drawing hand behind the view: small pure helpers that turn a few chosen points into ridges, trees, paths and
// stones. Everything is worked out once when the file loads, so the scene only ever renders finished path strings.
export type Pt = readonly [number, number];

/** A repeatable random hand (0..1), so the view is the same on every phone. */
export function hand(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const r1 = (v: number) => Math.round(v * 10) / 10;
export const pt = (x: number, y: number) => `${r1(x)} ${r1(y)}`;

/** A soft curve through every point. */
export function curve(points: readonly Pt[], start = 'M'): string {
  let d = `${start}${pt(points[0][0], points[0][1])}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const a = points[Math.max(0, i - 1)];
    const b = points[i];
    const c = points[i + 1];
    const e = points[Math.min(points.length - 1, i + 2)];
    d += `C${pt(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6)} ${pt(c[0] - (e[0] - b[0]) / 6, c[1] - (e[1] - b[1]) / 6)} ${pt(c[0], c[1])}`;
  }
  return d;
}
/** The same curve as many short steps, for placing things along it. */
export function walk(points: readonly Pt[], per = 10): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < points.length - 1; i += 1) {
    const a = points[Math.max(0, i - 1)];
    const b = points[i];
    const c = points[i + 1];
    const e = points[Math.min(points.length - 1, i + 2)];
    for (let k = 0; k < per; k += 1) {
      const t = k / per;
      const f = (j: 0 | 1) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - e[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + e[j]) * t * t * t);
      out.push([f(0), f(1)]);
    }
  }
  out.push(points[points.length - 1]);
  return out;
}
export const land = (points: readonly Pt[], bottom: number) =>
  `${curve(points)}L${pt(points[points.length - 1][0], bottom)}L${pt(points[0][0], bottom)}Z`;

export function heightAt(line: readonly Pt[], x: number): number {
  for (let i = 0; i < line.length - 1; i += 1) {
    const [x0, y0] = line[i];
    const [x1, y1] = line[i + 1];
    if (x >= x0 && x <= x1) return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0 || 1);
  }
  return line[line.length - 1][1];
}

/* ---------------- mountains ---------------- */

/** Breaks a line of chosen peaks and saddles into a natural ridge. */
function weather(keys: readonly Pt[], rough: number, rand: () => number): Pt[] {
  const out: Pt[] = [];
  const split = (a: Pt, b: Pt, depth: number) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (depth === 0 || len < 3.6) { out.push(a); return; }
    const m: Pt = [(a[0] + b[0]) / 2 + (rand() - 0.5) * len * rough * 0.4, (a[1] + b[1]) / 2 + (rand() - 0.4) * len * rough];
    split(a, m, depth - 1);
    split(m, b, depth - 1);
  };
  for (let i = 0; i < keys.length - 1; i += 1) split(keys[i], keys[i + 1], 5);
  out.push(keys[keys.length - 1]);
  return out;
}
const poly = (points: readonly Pt[]) => `M${points.map(([x, y]) => pt(x, y)).join('L')}Z`;
/** A long thin wedge running downhill: it opens out quickly, wanders a little and dies away to nothing. */
export function wedge(x: number, y: number, dx: number, dy: number, wide: number, rand: () => number): string {
  const near: Pt[] = [];
  const far: Pt[] = [];
  for (let k = 1; k <= 4; k += 1) {
    const u = k / 5;
    const cx = x + dx * u + (rand() - 0.5) * wide * 1.4;
    const cy = y + dy * u;
    const w = wide * Math.sin(Math.min(1, u * 1.5) * Math.PI * 0.62) * (0.7 + rand() * 0.5);
    near.push([cx, cy]);
    far.unshift([cx + w, cy + (rand() - 0.5) * 2]);
  }
  return poly([[x, y], ...near, [x + dx, y + dy], ...far]);
}

export type Range = { body: string; west: string; east: string; snow: string; ribs: string; lit: string };
/** Peaks sit at the odd places in `keys`, saddles between them. Each peak has a face to the west and one to the east. */
export function range(keys: readonly Pt[], bottom: number, rough: number, seed: number): Range {
  const rand = hand(seed);
  const line = weather(keys, rough, rand);
  const out: Range = { body: poly([...line, [line[line.length - 1][0], bottom], [line[0][0], bottom]]), west: '', east: '', snow: '', ribs: '', lit: '' };
  for (let i = 1; i < keys.length - 1; i += 2) {
    const [px, py] = keys[i];
    const before = keys[i - 1];
    const after = keys[i + 1];
    const tall = bottom - py;
    // The main spur comes down toward us in uneven steps.
    const spine: Pt[] = [];
    let at = px;
    const lean = ((after[0] + before[0]) / 2 - px) / 9 + (rand() - 0.4) * 2;
    for (let k = 1; k <= 9; k += 1) {
      at += lean + (k % 2 ? 1 : -1) * (1.2 + (k / 9) * 5) * (0.35 + rand() * 0.9);
      spine.push([at, py + (tall * k) / 9 + (k < 9 ? (rand() - 0.5) * tall * 0.05 : 0)]);
    }
    const westLine = line.filter(([x]) => x > before[0] && x < px);
    const eastLine = line.filter(([x]) => x > px && x < after[0]);
    out.west += poly([before, ...westLine, [px, py], ...spine, [before[0], bottom]]);
    out.east += poly([[px, py], ...eastLine, after, [after[0], bottom], ...[...spine].reverse()]);
    // Smaller spurs and gullies fan out from the summit, some reaching the skyline and some starting lower.
    const count = tall > 100 ? 7 : 4;
    for (const side of [-1, 1]) {
      const wide = side < 0 ? px - before[0] : after[0] - px;
      for (let f = 0; f < count; f += 1) {
        const v = (f + 0.35 + rand() * 0.5) / count;
        const sx = px + side * wide * v * 0.86;
        const sy = heightAt(line, sx) + 1 + rand() * tall * 0.16;
        const long = (bottom - sy) * (0.3 + rand() * 0.36);
        const fan = side * long * (0.1 + v * 0.42);
        const w = 1.4 + rand() * 2.6 + tall * 0.012;
        out.ribs += wedge(sx, sy, fan, long, w * (side < 0 ? 1 : 0.9), rand);
        if (rand() < 0.75) out.lit += wedge(sx - w * 0.9, sy + 2, fan * 0.94, long * 0.82, -w * 0.62, rand);
      }
    }
    // Snow lies along the top and runs down the gullies in long thin tongues.
    if (tall > 84) {
      const cap = Math.min(40, tall * 0.27);
      const near = line.filter(([x, y]) => x > px - cap * 1.1 && x < px + cap * 1.1 && y < py + cap);
      const [x0] = near[0];
      const [x1] = near[near.length - 1];
      const torn: Pt[] = [];
      const steps = Math.round((x1 - x0) / 3);
      for (let k = 1; k < steps; k += 1) {
        const x = x1 + ((x0 - x1) * k) / steps;
        const middle = 1 - Math.abs(x - px) / (cap * 1.15);
        torn.push([x + (x - px) * 0.12, heightAt(line, x) + (k % 2 ? 2 + rand() ** 1.4 * cap * 0.95 * middle : 0.7 + rand() * 2.2)]);
      }
      out.snow += poly([...near, ...torn]);
      for (let k = 0; k < 4; k += 1) {
        const x = px + (rand() - 0.5) * cap * 2.2;
        out.snow += wedge(x, heightAt(line, x) + 4 + rand() * cap * 0.5, (x - px) * 0.35, 8 + rand() * cap * 0.6, 1 + rand() * 1.1, rand);
      }
    }
  }
  return out;
}
/** The same line, a little uneven, the way turf and stones make a real edge. */
export function uneven(points: readonly Pt[], by: number, seed: number, per = 5): Pt[] {
  const rand = hand(seed);
  return walk(points, per).map(([x, y], i, all) => (i === 0 || i === all.length - 1 ? [x, y] : [x, y + (rand() - 0.5) * by * 2]));
}
/** Bare rock breaking through the turf. */
export function outcrop(x: number, y: number, w: number, rand: () => number): { rock: string; shade: string } {
  const h = w * (0.2 + rand() * 0.16);
  const k = () => (rand() - 0.5) * w * 0.12;
  const top: Pt[] = [
    [x - w * 0.52, y], [x - w * 0.42 + k(), y - h * (0.4 + rand() * 0.3)], [x - w * 0.24 + k(), y - h * (0.7 + rand() * 0.2)], [x - w * 0.02 + k(), y - h * (0.62 + rand() * 0.5)],
    [x + w * 0.18 + k(), y - h * (0.7 + rand() * 0.3)], [x + w * 0.36 + k(), y - h * (0.3 + rand() * 0.3)], [x + w * 0.54, y + h * 0.06],
  ];
  return { rock: poly([...top, [x + w * 0.24, y + h * 0.24], [x - w * 0.2, y + h * 0.16]]), shade: poly([top[3], top[4], top[5], top[6], [x + w * 0.24, y + h * 0.24], [x + w * 0.06, y - h * 0.1]]) + poly([top[1], top[2], [x - w * 0.2, y + h * 0.16], [x - w * 0.34, y]]) };
}

/* ---------------- trees and grasses ---------------- */

const disc = (x: number, y: number, r: number) => `M${pt(x - r, y)}a${r1(r)} ${r1(r)} 0 1 1 ${r1(r * 2)} 0a${r1(r)} ${r1(r)} 0 1 1 ${r1(-r * 2)} 0Z`;
export const dot = disc;

/** A conifer: slim, with uneven boughs. Small ones far away are only a spire. */
export function pine(x: number, y: number, h: number, rand: () => number): string {
  const tiers = h > 26 ? 11 : h > 15 ? 7 : 3;
  const w = h * (0.13 + rand() * 0.055);
  const foot = y - h * (h > 15 ? 0.1 : 0.03);
  const top = y - h;
  const side = (dir: 1 | -1) => Array.from({ length: tiers }, (_, i) => {
    const u = (i + 1) / tiers;
    const step = (foot - top) / tiers;
    const half = w * u ** 0.82 * (0.68 + rand() * 0.5);
    return { tip: [x + dir * half, top + step * (i + 1) + (rand() - 0.3) * step * 0.4] as Pt, notch: [x + dir * half * (0.34 + rand() * 0.2), top + step * (i + 0.86)] as Pt };
  });
  const right = side(1);
  const left = side(-1);
  const down = right.flatMap((q, i) => (i < tiers - 1 ? [q.tip, q.notch] : [q.tip]));
  const up = left.flatMap((q, i) => (i < tiers - 1 ? [q.tip, q.notch] : [q.tip])).reverse();
  const stem = Math.max(0.35, h * 0.016);
  return poly([[x, top], ...down, [x + stem, foot], [x + stem, y + 1], [x - stem, y + 1], [x - stem, foot], ...up]);
}
/** A closed, uneven outline: leaves in the mass, never a circle. */
function mass(x: number, y: number, rx: number, ry: number, rand: () => number, n: number, rough: number): string {
  const points: Pt[] = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    const k = 1 + (rand() - 0.5) * 2 * rough;
    const s = Math.sin(a);
    return [x + Math.cos(a) * rx * k, y + s * ry * k * (s > 0 ? 0.78 : 1)];
  });
  const parts = curve([points[n - 1], ...points, points[0], points[1]]).split('C');
  return `M${pt(points[0][0], points[0][1])}C${parts.slice(2, n + 2).join('C')}Z`;
}
export type Crown = { dark: string; light: string };
/** A leafy tree in one of three habits: spreading, upright, or in two uneven masses. Far ones are a single mass. */
export function oak(x: number, y: number, h: number, rand: () => number): Crown {
  if (h < 15) {
    const w = h * (0.34 + rand() * 0.22);
    return { dark: mass(x, y - h * 0.5, w, h * 0.5, rand, 8, 0.14), light: mass(x - w * 0.24, y - h * 0.66, w * 0.5, h * 0.2, rand, 6, 0.24) };
  }
  const habit = rand();
  const lean = (rand() - 0.5) * h * 0.08;
  const stem = h * 0.022;
  const fork = y - h * (0.3 + rand() * 0.08);
  let dark = `M${pt(x - stem * 1.5, y + 1)}Q${pt(x - stem, fork + h * 0.1)} ${pt(x - stem + lean * 0.4, fork)}L${pt(x - h * 0.13 + lean, y - h * 0.56)}L${pt(x + lean * 0.5, fork - h * 0.06)}L${pt(x + h * 0.12 + lean, y - h * 0.6)}L${pt(x + stem + lean * 0.5, fork)}Q${pt(x + stem, fork + h * 0.1)} ${pt(x + stem * 1.9, y + 1)}Z`;
  let light = '';
  const lobes: readonly (readonly [number, number, number, number])[] = habit < 0.4
    ? [[0, 0.68, 0.3, 0.29], [-0.24, 0.52, 0.2, 0.17], [0.25, 0.56, 0.21, 0.18], [0.08, 0.44, 0.18, 0.12]]
    : habit < 0.72 ? [[0, 0.72, 0.2, 0.28], [-0.1, 0.5, 0.18, 0.2], [0.12, 0.46, 0.16, 0.18]]
      : [[-0.13, 0.72, 0.22, 0.25], [0.18, 0.6, 0.22, 0.2], [-0.02, 0.46, 0.24, 0.14]];
  for (const [dx, up, rx, ry] of lobes) {
    const cx = x + lean + dx * h;
    const cy = y - up * h;
    dark += mass(cx, cy, rx * h, ry * h, rand, 13, 0.13);
    light += mass(cx - rx * h * 0.3, cy - ry * h * 0.34, rx * h * 0.52, ry * h * 0.42, rand, 9, 0.26);
    light += mass(cx + rx * h * 0.3, cy - ry * h * 0.05, rx * h * 0.24, ry * h * 0.16, rand, 7, 0.3);
  }
  return { dark, light };
}
/** Low scrub, wider than it is tall, sitting in the grass. */
export function shrub(x: number, y: number, w: number, rand: () => number): Crown {
  const h = w * (0.42 + rand() * 0.16);
  return {
    dark: mass(x, y - h * 0.4, w * 0.5, h * 0.62, rand, 10, 0.15) + mass(x + w * 0.4, y - h * 0.22, w * 0.3, h * 0.4, rand, 8, 0.16),
    light: mass(x - w * 0.12, y - h * 0.64, w * 0.26, h * 0.24, rand, 7, 0.26),
  };
}
export const joinCrowns = (list: readonly Crown[]): Crown => ({ dark: list.map((t) => t.dark).join(''), light: list.map((t) => t.light).join('') });

export function tuft(x: number, y: number, h: number, blades: number, rand: () => number): string {
  let d = '';
  for (let i = 0; i < blades; i += 1) {
    const u = blades === 1 ? 0 : i / (blades - 1) - 0.5;
    const tall = h * (0.62 + rand() * 0.4) * (1 - Math.abs(u) * 0.35);
    const lean = u * h * 0.75 + (rand() - 0.5) * 2;
    const x0 = x + u * h * 0.28;
    const wide = Math.max(0.22, h * 0.026);
    d += `M${pt(x0 - wide, y)}Q${pt(x0 + lean * 0.2 - wide, y - tall * 0.6)} ${pt(x0 + lean, y - tall)}Q${pt(x0 + lean * 0.32 + wide, y - tall * 0.5)} ${pt(x0 + wide, y)}Z`;
  }
  return d;
}

/* ---------------- paths and stones ---------------- */

/** A path seen on the ground: wide near the viewer, narrow far away, flatter where it crosses the view. */
export function ribbon(points: readonly Pt[], near: number, far: number, flat = 0.5): string {
  const line = walk(points, 8);
  const a: Pt[] = [];
  const b: Pt[] = [];
  line.forEach(([x, y], i) => {
    const [x0, y0] = line[Math.max(0, i - 1)];
    const [x1, y1] = line[Math.min(line.length - 1, i + 1)];
    const len = Math.hypot(x1 - x0, y1 - y0) || 1;
    const w = (near + ((far - near) * i) / (line.length - 1)) / 2;
    const nx = (-(y1 - y0) / len) * w;
    const ny = ((x1 - x0) / len) * w * flat;
    a.push([x + nx, y + ny]);
    b.unshift([x - nx, y - ny]);
  });
  return `${curve(a)}${curve(b, 'L')}Z`;
}
/** A flat field stone lying at (x, y): a level bed and top, worn corners, no two alike. */
export function boulder(x: number, y: number, w: number, h: number, seed: number): { body: string; top: string; under: string } {
  const rand = hand(seed);
  const k = () => rand() - 0.5;
  const left = x - w / 2;
  const right = x + w / 2;
  const a: Pt = [left + w * (0.1 + rand() * 0.07), y - h * (0.88 + rand() * 0.1)];
  const b: Pt = [right - w * (0.12 + rand() * 0.1), y - h * (0.86 + rand() * 0.14)];
  const outline: Pt[] = [
    [left + w * 0.09, y - h * 0.05], [left, y - h * (0.42 + k() * 0.2)], a, [x + w * k() * 0.3, y - h * (0.98 + k() * 0.08)], b,
    [right, y - h * (0.5 + k() * 0.24)], [right - w * (0.07 + rand() * 0.05), y - h * 0.04], [x + w * k() * 0.3, y + h * 0.03],
  ];
  const n = outline.length;
  // Corners stay corners, only worn: each is cut short and turned in a small curve.
  let body = '';
  outline.forEach((c, i) => {
    const p = outline[(i + n - 1) % n];
    const q = outline[(i + 1) % n];
    body += `${i ? 'L' : 'M'}${pt(c[0] + (p[0] - c[0]) * 0.26, c[1] + (p[1] - c[1]) * 0.26)}Q${pt(c[0], c[1])} ${pt(c[0] + (q[0] - c[0]) * 0.26, c[1] + (q[1] - c[1]) * 0.26)}`;
  });
  const top = poly([[a[0] + w * 0.03, a[1] + h * 0.05], [x, y - h * 0.94], [b[0] - w * 0.03, b[1] + h * 0.06], [b[0] - w * 0.1, y - h * 0.68], [x - w * 0.06, y - h * 0.74], [a[0] + w * 0.08, y - h * 0.66]]);
  const under = poly([[left + w * 0.05, y - h * 0.2], [x - w * 0.1, y - h * 0.26], [right - w * 0.04, y - h * 0.34], [right - w * 0.1, y - h * 0.03], [left + w * 0.1, y - h * 0.03]]);
  return { body: `${body}Z`, top, under };
}
export type Band = readonly [number, number, number, number];
/** A drift of layered cloud: long, thin and flat, thickest a little off its middle. Each part is [x, y, half width, half height]. */
export function stratus(x: number, y: number, w: number, h: number, seed: number): Band[] {
  const rand = hand(seed);
  const count = Math.max(4, Math.round(h * 0.42));
  return Array.from({ length: count }, (_, i) => {
    const u = count === 1 ? 0 : i / (count - 1);
    const long = (w / 2) * (0.5 + Math.sin(u * Math.PI) * 0.42) * (0.75 + rand() * 0.4);
    return [r1(x + (rand() - 0.42) * w * 0.34), r1(y - h / 2 + u * h), r1(long), r1((h / count) * (1.2 + rand() * 0.9))];
  });
}
/** A thin lens of light lying on water. */
export const glint = (x: number, y: number, w: number, h: number) => `M${pt(x - w / 2, y)}Q${pt(x, y - h)} ${pt(x + w / 2, y)}Q${pt(x, y + h)} ${pt(x - w / 2, y)}Z`;
