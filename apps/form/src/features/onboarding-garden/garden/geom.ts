// Small path toolkit. Shapes are lists of absolute commands, so one shape can be turned, stretched and repeated
// round a circle in plain code and still end up as a single path string (fewer native nodes to draw).
export type Cmd = readonly [string, ...number[]];
export type Shape = readonly Cmd[];

type Move = Readonly<{ rot?: number; sx?: number; sy?: number; x?: number; y?: number }>;

/** Scale, then rotate (degrees), then move. */
export function place(shape: Shape, { rot = 0, sx = 1, sy = 1, x = 0, y = 0 }: Move): Shape {
  const a = (rot * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  return shape.map(([op, ...n]) => {
    const out: number[] = [];
    for (let i = 0; i < n.length; i += 2) {
      const px = n[i]! * sx, py = n[i + 1]! * sy;
      out.push(x + px * c - py * s, y + px * s + py * c);
    }
    return [op, ...out] as Cmd;
  });
}

const r2 = (n: number) => Math.round(n * 100) / 100;
export const str = (...shapes: readonly Shape[]): string => shapes.map(s => s.map(([op, ...n]) => op + n.map(r2).join(' ')).join('')).join('');

/** Repeat a shape round the origin, pushed out by `r0`. `wobble` gives each copy its own slight turn and length. */
export function ring(shape: Shape, n: number, { r0 = 0, start = 0, wobble = 0, from = 0, to = n }: { r0?: number; start?: number; wobble?: number; from?: number; to?: number } = {}): Shape[] {
  const out: Shape[] = [];
  for (let i = from; i < to; i += 1) {
    const w = wobble ? noise(i * 7 + n) * wobble : 0;
    out.push(place(place(shape, { y: -r0, sy: 1 + w * 0.012 }), { rot: start + (360 / n) * i + w }));
  }
  return out;
}

/** Repeatable -1..1 pseudo-random value. */
export function noise(i: number): number {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return (v - Math.floor(v)) * 2 - 1;
}

/** A petal or leaf growing up from the origin. `belly` 0..1 is where it is widest; `tip` 0 pointed .. 1 round. */
export function petal(len: number, w: number, belly = 0.6, tip = 0.3, base = 0.12): Shape {
  const h = w / 2, b = belly * len, rise = len - b, point = Math.max(0, 0.3 - tip);
  const up = -b - rise * (0.2 + tip * 0.52), cx = h * (tip + point * 0.7), cy = -len + rise * point * 0.9;
  return [
    ['M', -h * base, 0],
    ['C', -h * (0.55 + base), -b * 0.45, -h * 1.02, -b * 0.7, -h, -b],
    ['C', -h * 0.98, up, -cx, cy, 0, -len],
    ['C', cx, cy, h * 0.98, up, h, -b],
    ['C', h * 1.02, -b * 0.7, h * (0.55 + base), -b * 0.45, h * base, 0],
    ['Z'],
  ];
}
/** The left half of a petal(), for the lighter side of a fold. `back` is where its base sits. */
export const halfOf = (s: Shape, back = 0): Shape => [s[0]!, s[1]!, s[2]!, ['L', 0, back], ['Z']];

/** A broad papery petal with a ruffled edge. */
export const fan = (w: number, l: number): Shape => [
  ['M', 0, 0], ['C', -w * 0.3, -l * 0.06, -w * 0.62, -l * 0.5, -w * 0.52, -l * 0.84],
  ['Q', -w * 0.44, -l * 1.03, -w * 0.25, -l * 0.95], ['Q', -w * 0.1, -l * 1.08, w * 0.04, -l * 0.97],
  ['Q', w * 0.18, -l * 1.08, w * 0.3, -l * 0.95], ['Q', w * 0.47, -l * 1.0, w * 0.52, -l * 0.8],
  ['C', w * 0.62, -l * 0.48, w * 0.3, -l * 0.06, 0, 0], ['Z'],
];

export function blob(cx: number, cy: number, rx: number, ry: number): Shape {
  const k = 0.5523;
  return [
    ['M', cx - rx, cy],
    ['C', cx - rx, cy - ry * k, cx - rx * k, cy - ry, cx, cy - ry],
    ['C', cx + rx * k, cy - ry, cx + rx, cy - ry * k, cx + rx, cy],
    ['C', cx + rx, cy + ry * k, cx + rx * k, cy + ry, cx, cy + ry],
    ['C', cx - rx * k, cy + ry, cx - rx, cy + ry * k, cx - rx, cy],
    ['Z'],
  ];
}

type P = readonly [number, number];
/** A soft outline through points. */
export function smooth(points: readonly P[], closed = false): Shape {
  const n = points.length, at = (i: number) => (closed ? points[(i + n) % n]! : points[Math.max(0, Math.min(n - 1, i))]!), out: Cmd[] = [['M', ...points[0]!]];
  for (let i = 0; i < (closed ? n : n - 1); i += 1) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    out.push(['C', b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, c[0], c[1]]);
  }
  return closed ? [...out, ['Z']] : out;
}
/** Lets a shape that grows up from the origin lean over sideways, more towards its tip. */
export const bow = (shape: Shape, by: number, len: number): Shape => shape.map(([op, ...n]) => [op, ...n.map((v, i) => (i % 2 ? v : v + by * (n[i + 1]! / len) ** 2))] as Cmd);

/** One petal's place in a ring, each a little different from its neighbours, as they are on a real flower. */
export type Seat = Readonly<{ rot: number; long: number; wide: number; lean: number }>;
export const seats = (n: number, seed: number, start = 0, loose = 1): Seat[] => [...Array(n)].map((_, i) => ({
  rot: start + (360 / n) * i + noise(i * 7 + seed) * 4.2 * loose, long: 1 + noise(i * 5 + seed + 1) * 0.09 * loose, wide: 1 + noise(i * 3 + seed + 2) * 0.12 * loose, lean: noise(i * 11 + seed + 3) * 3.4 * loose,
}));
export const seated = (ring: readonly Seat[], r0: number, shape: Shape, len: number): Shape[] => ring.map(({ rot, long, wide, lean }) => place(place(bow(shape, lean, len), { sx: wide, sy: long, y: -r0 }), { rot }));

/** A tapering stem along a cubic with its foot at the origin: `a`, `b`, `tip` are the sideways offsets. */
export function taper(c: Readonly<{ a: number; b: number; tip: number }>, tall: number, foot: number, neck: number): Shape {
  const left: P[] = [], right: P[] = [], steps = 7;
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps, u = 1 - t, x = 3 * u * u * t * c.a + 3 * u * t * t * c.b + t * t * t * c.tip, y = -tall * (3 * u * u * t * 0.33 + 3 * u * t * t * 0.67 + t * t * t), w = (foot + (neck - foot) * t) / 2;
    left.push([x - w, y]); right.unshift([x + w, y]);
  }
  const [, ...down] = smooth(right);
  return [...smooth(left), ['L', ...right[0]!], ...down, ['Z']];
}
/** Small round dots drawn as one stroked path. */
export const dots = (points: readonly P[]): string => points.map(([x, y]) => `M${r2(x)} ${r2(y)}h0.01`).join('');
/** The outline of a tree crown or a shrub: lobed, never a plain oval. */
export const crown = (cx: number, cy: number, rx: number, ry: number, seed: number, n = 15, rough = 0.09): Shape => smooth([...Array(n)].map((_, i) => { const a = (i / n) * Math.PI * 2, k = 1 + (i % 2 ? rough : -rough) * 0.8 + noise(i * 3 + seed) * rough; return [cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k] as const; }), true);
