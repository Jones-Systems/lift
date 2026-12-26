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
    if (depth === 0 || len < 5) { out.push(a); return; }
    const m: Pt = [(a[0] + b[0]) / 2 + (rand() - 0.5) * len * rough * 0.5, (a[1] + b[1]) / 2 + (rand() - 0.42) * len * rough];
    split(a, m, depth - 1);
    split(m, b, depth - 1);
  };
  for (let i = 0; i < keys.length - 1; i += 1) split(keys[i], keys[i + 1], 4);
  out.push(keys[keys.length - 1]);
  return out;
}
const poly = (points: readonly Pt[]) => `M${points.map(([x, y]) => pt(x, y)).join('L')}Z`;

export type Range = { body: string; west: string; east: string; snow: string; folds: string };
/** Peaks sit at the odd places in `keys`, saddles between them. Each peak has a face to the west and one to the east. */
export function range(keys: readonly Pt[], bottom: number, rough: number, seed: number): Range {
  const rand = hand(seed);
  const line = weather(keys, rough, rand);
  const out: Range = { body: poly([...line, [line[line.length - 1][0], bottom], [line[0][0], bottom]]), west: '', east: '', snow: '', folds: '' };
  for (let i = 1; i < keys.length - 1; i += 2) {
    const [px, py] = keys[i];
    const before = keys[i - 1];
    const after = keys[i + 1];
    const tall = bottom - py;
    const spine: Pt[] = [];
    const lean = (after[0] - before[0]) * 0.05 * (rand() - 0.3);
    for (let k = 1; k <= 7; k += 1) {
      const u = k / 7;
      spine.push([px + lean * k + (k % 2 ? 1 : -1) * (2 + u * 9) * (0.5 + rand() * 0.6), py + tall * u]);
    }
    const westLine = line.filter(([x]) => x > before[0] && x < px);
    const eastLine = line.filter(([x]) => x > px && x < after[0]);
    out.west += poly([before, ...westLine, [px, py], ...spine, [before[0], bottom]]);
    out.east += poly([[px, py], ...eastLine, after, [after[0], bottom], ...[...spine].reverse()]);
    // A cap of old snow with a torn lower edge.
    const cap = Math.min(26, tall * 0.24);
    if (tall > 78) {
      const w = westLine.filter(([, y]) => y < py + cap);
      const e = eastLine.filter(([, y]) => y < py + cap * 0.9);
      const left = w[0] ?? [px - 4, py + 6];
      const right = e[e.length - 1] ?? [px + 4, py + 6];
      const torn: Pt[] = [];
      const steps = 7;
      for (let k = 1; k < steps; k += 1) {
        const u = k / steps;
        torn.push([right[0] + (left[0] - right[0]) * u, right[1] + (left[1] - right[1]) * u + (k % 2 ? 7 : -3) * (0.6 + rand() * 0.7)]);
      }
      out.snow += poly([left, ...w, [px, py], ...e, right, ...torn]);
    }
    // A few long folds running down the slopes.
    for (const side of [-1, 1]) {
      const reach = side < 0 ? px - before[0] : after[0] - px;
      for (let f = 0; f < 2; f += 1) {
        const sx = px + side * reach * (0.24 + f * 0.26);
        const sy = heightAt(line, sx) + 3;
        const long = (bottom - sy) * (0.45 + rand() * 0.25);
        const fan = side * (5 + rand() * 6);
        out.folds += poly([[sx, sy], [sx + fan * 0.5 + 2.4, sy + long * 0.45], [sx + fan, sy + long], [sx + fan * 0.35 - 1.6, sy + long * 0.5]]);
      }
    }
  }
  return out;
}

/* ---------------- trees and grasses ---------------- */

const disc = (x: number, y: number, r: number) => `M${pt(x - r, y)}a${r1(r)} ${r1(r)} 0 1 1 ${r1(r * 2)} 0a${r1(r)} ${r1(r)} 0 1 1 ${r1(-r * 2)} 0Z`;
export const dot = disc;

export function pine(x: number, y: number, h: number, rand: () => number): string {
  const tiers = h > 16 ? 5 : 4;
  const w = h * (0.19 + rand() * 0.05);
  const foot = y - h * 0.08;
  const row = Array.from({ length: tiers }, (_, i) => {
    const u = (i + 1) / tiers;
    return { y: y - h + (foot - y + h) * u, half: w * (0.2 + u * 0.8) * (0.92 + rand() * 0.16) };
  });
  const lift = h * 0.03;
  let d = `M${pt(x, y - h)}`;
  row.forEach((t, i) => {
    d += `Q${pt(x + t.half * 0.36, t.y - h * 0.1)} ${pt(x + t.half, t.y)}`;
    if (i < tiers - 1) d += `L${pt(x + t.half * 0.46, t.y - lift)}`;
  });
  d += `L${pt(x + h * 0.03, foot)}L${pt(x + h * 0.03, y + 1)}L${pt(x - h * 0.03, y + 1)}L${pt(x - h * 0.03, foot)}`;
  for (let i = tiers - 1; i >= 0; i -= 1) {
    const t = row[i];
    const above = row[i - 1];
    d += `L${pt(x - t.half, t.y)}Q${pt(x - t.half * 0.36, t.y - h * 0.1)} ${above ? pt(x - above.half * 0.46, above.y - lift) : pt(x, y - h)}`;
  }
  return `${d}Z`;
}
export type Crown = { dark: string; light: string };
/** A broad leafy tree: a dark crown and the leaves that catch the light. */
export function oak(x: number, y: number, h: number, rand: () => number): Crown {
  const r = h * 0.3;
  const top = y - h + r;
  let dark = `M${pt(x - h * 0.035, y + 1)}L${pt(x - h * 0.02, y - h * 0.5)}L${pt(x + h * 0.02, y - h * 0.5)}L${pt(x + h * 0.04, y + 1)}Z`;
  let light = '';
  const puffs: [number, number, number][] = [
    [0, 0, 1], [-0.82, 0.62, 0.78], [0.84, 0.56, 0.8], [-0.32, 0.86, 0.86], [0.38, 0.92, 0.82],
  ];
  for (const [dx, dy, s] of puffs) {
    const px = x + dx * r * (0.92 + rand() * 0.16);
    const py = top + dy * r * (0.92 + rand() * 0.16);
    dark += disc(px, py, r * s);
    light += disc(px - r * 0.2 * s, py - r * 0.26 * s, r * s * 0.6);
  }
  return { dark, light };
}
export const joinCrowns = (list: readonly Crown[]): Crown => ({ dark: list.map((t) => t.dark).join(''), light: list.map((t) => t.light).join('') });

export function tuft(x: number, y: number, h: number, blades: number, rand: () => number): string {
  let d = '';
  for (let i = 0; i < blades; i += 1) {
    const u = blades === 1 ? 0 : i / (blades - 1) - 0.5;
    const tall = h * (0.62 + rand() * 0.4) * (1 - Math.abs(u) * 0.35);
    const lean = u * h * 0.75 + (rand() - 0.5) * 2;
    const x0 = x + u * h * 0.28;
    const wide = Math.max(0.5, h * 0.055);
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
/** A worn, rounded stone resting at (x, y). */
export function boulder(x: number, y: number, w: number, h: number, seed: number): string {
  const rand = hand(seed);
  const points: Pt[] = [];
  const steps = 10;
  for (let i = 0; i < steps; i += 1) {
    const a = (i / steps) * Math.PI * 2 + Math.PI / 2;
    const k = 0.94 + rand() * 0.12;
    const c = Math.cos(a);
    const s = Math.sin(a);
    points.push([x + Math.sign(c) * Math.abs(c) ** 0.78 * (w / 2) * k, y - h / 2 + Math.sign(s) * Math.abs(s) ** 0.86 * (h / 2) * k]);
  }
  const loop = [...points, points[0], points[1], points[2]];
  const d = curve(loop);
  // Start one point in, so the join is as round as the rest.
  const parts = d.split('C');
  const startAt = parts[1].trim().split(' ').slice(-2).join(' ');
  return `M${startAt}C${parts.slice(2, steps + 2).join('C')}Z`;
}
/** A cloud with a flat floor and a few big, uneven heaps. */
export function cumulus(x: number, y: number, w: number, h: number, seed: number): string {
  const rand = hand(seed);
  const count = Math.max(4, Math.min(8, Math.round(w / (h * 0.95))));
  const widths = Array.from({ length: count }, (_, i) => (0.55 + rand() * 0.9) * (i === 0 || i === count - 1 ? 0.62 : 1));
  const sum = widths.reduce((a, b) => a + b, 0);
  const peak = 0.34 + rand() * 0.3;
  let at = 0;
  const top: Pt[] = [[x - w / 2, y]];
  widths.forEach((piece, i) => {
    at += piece / sum;
    const u = at < peak ? at / peak : (1 - at) / (1 - peak);
    top.push([x - w / 2 + w * at, i === count - 1 ? y : y - h * Math.max(0.12, u) ** 0.72 * (0.7 + rand() * 0.24)]);
  });
  let d = `M${pt(top[0][0], y)}`;
  for (let i = 0; i < top.length - 1; i += 1) {
    const r = Math.hypot(top[i + 1][0] - top[i][0], top[i + 1][1] - top[i][1]) * (0.53 + rand() * 0.07);
    d += `A${r1(r)} ${r1(r)} 0 0 1 ${pt(top[i + 1][0], top[i + 1][1])}`;
  }
  return `${d}Q${pt(x + w / 2 + h * 0.2, y + h * 0.16)} ${pt(x + w / 2 - h * 0.3, y + h * 0.16)}L${pt(x - w / 2 + h * 0.3, y + h * 0.16)}Q${pt(x - w / 2 - h * 0.2, y + h * 0.16)} ${pt(x - w / 2, y)}Z`;
}
/** A thin lens of light lying on water. */
export const glint = (x: number, y: number, w: number, h: number) => `M${pt(x - w / 2, y)}Q${pt(x, y - h)} ${pt(x + w / 2, y)}Q${pt(x, y + h)} ${pt(x - w / 2, y)}Z`;
