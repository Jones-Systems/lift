// The few real things a movement needs, in real sizes: something to sit on, something steady to touch, and a dumbbell.
// Every edge is round. Built once, in metres, in the place the movement expects it.

/** Eight numbers a point: place, normal, material, openness to the light. */
export type Solid = { v: number[]; i: number[] };
/** Something to sit on. `Arms` has armrests for the hands. */
export type SeatId = 'chair' | 'chairArms' | 'cushion' | 'cushionArms' | 'bed' | 'box';
/** Something steady, beside the person on their left or in front of them. */
export type SupportId = 'counterSide' | 'counterFront' | 'wallSide' | 'wallFront' | 'railSide' | 'railFront' | 'table';
export type FurnitureId = SeatId | SupportId;
/** Materials, in the order the renderer lists their colours. */
const WOOD = 0, LINEN = 1, STONE = 2, FRONT = 3, IRON = 4, GRIP = 5, PLASTER = 6, CUSHION = 7, PAD = 8, COVER = 9;
type P = [number, number, number];
const norm = (a: P): P => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const cross = (a: P, b: P): P => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

function join(parts: Solid[]): Solid { const out: Solid = { v: [], i: [] }; for (const p of parts) { const o = out.v.length / 8; out.v.push(...p.v); for (const i of p.i) out.i.push(i + o); } return out; }
/** A surface from a grid of points, with normals worked out from its neighbours. */
function grid(rows: number, cols: number, at: (i: number, j: number) => P, mat: number, open: (p: P) => number = () => 1, wrap = false): Solid {
  const v: number[] = [], i: number[] = [];
  for (let a = 0; a <= rows; a += 1) for (let b = 0; b <= cols; b += 1) {
    const p = at(a, b), e = 1e-3, slope = (r: number): P => { const da = at(r + e, b), db = at(r - e, b), dc = at(r, wrap ? b + e : Math.min(cols, b + e)), dd = at(r, wrap ? b - e : Math.max(0, b - e)); return cross([dc[0] - dd[0], dc[1] - dd[1], dc[2] - dd[2]], [da[0] - db[0], da[1] - db[1], da[2] - db[2]]); };
    // At the tip of a round end every point of a ring is the same one, so the slope is taken a little way in.
    let m = slope(a); if (Math.hypot(...m) < 1e-13) m = slope(a < rows / 2 ? a + 0.3 : a - 0.3); v.push(...p, ...norm(m), mat, open(p));
  }
  const w = cols + 1; for (let a = 0; a < rows; a += 1) for (let b = 0; b < cols; b += 1) { const o = a * w + b; i.push(o, o + 1, o + w, o + 1, o + w + 1, o + w); }
  return { v, i };
}
/** A block whose edges are round by `r`; `bend` moves its points afterwards. */
function block(c: P, h: P, r: number, mat: number, bend: (p: P) => P = (p) => p, open: (p: P) => number = () => 1, n = 5, flat = 3): Solid {
  const parts: Solid[] = [];
  // Points close together at the round edges, a few across the flat.
  const ticks = (half: number) => { const t: number[] = []; for (let k = 0; k <= n; k += 1) t.push(-half + r * (1 - Math.cos(k / n * Math.PI / 2))); const inner = half - r; for (let k = 1; k <= flat; k += 1) t.push(-inner + 2 * inner * k / (flat + 1)); for (let k = n; k >= 0; k -= 1) t.push(half - r * (1 - Math.cos(k / n * Math.PI / 2))); return t; };
  for (let axis = 0; axis < 3; axis += 1) for (const s of [-1, 1]) {
    const u = (axis + 1) % 3, w = (axis + 2) % 3, tu = ticks(h[u]), tw = ticks(h[w]), v: number[] = [], i: number[] = [];
    const spot = (a: number, b: number): [P, P] => {
      const q: P = [0, 0, 0]; q[axis] = s * h[axis]; q[u] = a; q[w] = b;
      const core = q.map((x, k) => Math.min(h[k] - r, Math.max(-(h[k] - r), x))) as P, d = norm([q[0] - core[0], q[1] - core[1], q[2] - core[2]]);
      return [[core[0] + d[0] * r, core[1] + d[1] * r, core[2] + d[2] * r], d];
    };
    for (const a of tu) for (const b of tw) {
      const [p] = spot(a, b), e = 5e-4, put = (x: number, y: number) => { const m = spot(x, y)[0]; return bend([m[0] + c[0], m[1] + c[1], m[2] + c[2]]); }, clampU = (x: number) => Math.max(-h[u], Math.min(h[u], x)), clampW = (x: number) => Math.max(-h[w], Math.min(h[w], x));
      const pu = put(clampU(a + e), b), mu = put(clampU(a - e), b), pw = put(a, clampW(b + e)), mw = put(a, clampW(b - e)); let m = cross([pu[0] - mu[0], pu[1] - mu[1], pu[2] - mu[2]], [pw[0] - mw[0], pw[1] - mw[1], pw[2] - mw[2]]); m = norm(m.map((x) => x * s) as P);
      const at = bend([p[0] + c[0], p[1] + c[1], p[2] + c[2]]); v.push(...at, ...m, mat, open(at));
    }
    const k = tw.length; for (let a = 0; a + 1 < tu.length; a += 1) for (let b = 0; b + 1 < k; b += 1) { const o = a * k + b; i.push(o, o + 1, o + k, o + 1, o + k + 1, o + k); }
    parts.push({ v, i });
  }
  return join(parts);
}
/** A round rod through a few points, its radius going from one end to the other, with round ends. */
function rod(path: P[], r0: number, r1: number, mat: number, open: (p: P) => number = () => 1, squash = 1): Solid {
  const n = path.length - 1, SEG = 14, spline = (t: number): P => { const x = Math.min(n - 1e-6, Math.max(0, t * n)), i = Math.floor(x), f = x - i, a = path[Math.max(0, i - 1)], b = path[i], c = path[i + 1], d = path[Math.min(n, i + 2)]; return [0, 1, 2].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f ** 3)) as P; };
  const rows = n > 1 ? 28 : 12, cap = 4, total = rows + cap * 2;
  return grid(total, SEG, (i, j) => {
    const inA = i < cap, inB = i > cap + rows, t = inA ? 0 : inB ? 1 : (i - cap) / rows, p = spline(t), q0 = spline(Math.max(0, t - 0.01)), q1 = spline(Math.min(1, t + 0.01)), T = norm([q1[0] - q0[0], q1[1] - q0[1], q1[2] - q0[2]]);
    const side = norm(cross(T, Math.abs(T[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0])), upv = cross(side, T), R = r0 + (r1 - r0) * t, k = inA ? Math.max(-0.2, i) / cap : inB ? Math.max(-0.2, total - i) / cap : 1, ring = Math.sin(k * Math.PI / 2);
    const slide = inA ? -R * Math.cos(k * Math.PI / 2) * 0.6 : inB ? R * Math.cos(k * Math.PI / 2) * 0.6 : 0, a = -j / SEG * 2 * Math.PI, c = Math.cos(a) * R * ring, s = Math.sin(a) * R * ring * squash;
    return [p[0] + side[0] * c + upv[0] * s + T[0] * slide, p[1] + side[1] * c + upv[1] * s + T[1] * slide, p[2] + side[2] * c + upv[2] * s + T[2] * slide];
  }, mat, open, true);
}

/** Top of the seat where someone sits, and of the armrests. */
export const SEAT = 0.45, ARMREST = 0.655;
/** The chair stands behind the feet. The seat reaches from `front` back to `back`. */
export const CHAIR = { front: -0.02, back: -0.45, half: 0.225, arm: 0.262 };
const LEGS: [number, number][] = [[0.195, CHAIR.front - 0.035], [-0.195, CHAIR.front - 0.035], [0.185, CHAIR.back - 0.02], [-0.185, CHAIR.back - 0.02]];
export const CHAIR_FEET = LEGS.map(([x, z]): [number, number] => [x * 1.1, z + (z < -0.4 ? -0.055 : 0.012)]);
function chair(arms: boolean): Solid {
  const mid = (CHAIR.front + CHAIR.back) / 2, deep = (CHAIR.front - CHAIR.back) / 2, parts: Solid[] = [];
  const seat = (p: P): P => { const x = p[0] / CHAIR.half, z = (p[2] - mid) / deep, taper = 1 - 0.05 * (1 - z) / 2; return [p[0] * taper, p[1] - (p[1] > SEAT - 0.04 ? 0.012 * Math.exp(-(x * x + z * z) * 1.4) : 0) - 0.008 * Math.max(0, z) ** 3, p[2]]; };
  parts.push(block([0, SEAT - 0.034, mid], [CHAIR.half, 0.034, deep], 0.03, LINEN, seat, (p) => p[1] < SEAT - 0.05 ? 0.6 : 1, 5, 7));
  parts.push(block([0, SEAT - 0.082, mid], [CHAIR.half - 0.018, 0.019, deep - 0.018], 0.014, WOOD, undefined, () => 0.7));
  const rake = (y: number) => CHAIR.back + 0.012 - 0.17 * (y - SEAT) - 0.06 * Math.max(0, y - SEAT) ** 2;
  for (const s of [1, -1]) {
    parts.push(rod([[s * 0.195, SEAT - 0.09, CHAIR.front - 0.035], [s * CHAIR_FEET[0][0], 0.004, CHAIR_FEET[0][1]]], 0.0185, 0.012, WOOD));
    parts.push(rod([[s * CHAIR_FEET[2][0], 0.004, CHAIR_FEET[2][1]], [s * 0.19, 0.24, CHAIR.back - 0.028], [s * 0.188, SEAT, rake(SEAT)], [s * 0.192, 0.66, rake(0.66)], [s * 0.196, 0.845, rake(0.845)]], 0.0125, 0.0145, WOOD));
  }
  // A padded back between two posts, hollowed to the shape of a back.
  const back = (p: P): P => [p[0], p[1], p[2] + rake(p[1]) - 0.028 * (1 - (p[0] / 0.21) ** 2)];
  parts.push(block([0, 0.735, 0.008], [0.2, 0.108, 0.017], 0.0165, LINEN, back, undefined, 4, 9));
  if (arms) for (const s of [1, -1]) parts.push(rod([[s * CHAIR.arm * 0.985, SEAT - 0.09, CHAIR.front - 0.075], [s * CHAIR.arm, 0.55, CHAIR.front - 0.07], [s * CHAIR.arm, ARMREST - 0.024, CHAIR.front - 0.085]], 0.014, 0.0135, WOOD), rod([[s * CHAIR.arm, ARMREST - 0.02, CHAIR.front - 0.03], [s * CHAIR.arm, ARMREST - 0.0155, CHAIR.front - 0.12], [s * (CHAIR.arm - 0.004), ARMREST - 0.0155, CHAIR.front - 0.26], [s * (CHAIR.arm - 0.05), ARMREST - 0.004, rake(0.65) + 0.01]], 0.0215, 0.016, WOOD, undefined, 0.72), rod([[s * 0.19, SEAT - 0.082, CHAIR.front - 0.075], [s * CHAIR.arm * 0.99, SEAT - 0.082, CHAIR.front - 0.075]], 0.0135, 0.0135, WOOD));
  return join(parts);
}

/** A firm cushion that fills the seat of the chair, a little lower where someone sits. */
function cushion(): Solid {
  const mid = (CHAIR.front + CHAIR.back) / 2 + 0.004, high = 0.042;
  return block([0, SEAT + high - 0.008, mid], [0.208, high, 0.2], 0.028, CUSHION, (p) => { const x = p[0] / 0.208, z = (p[2] - mid) / 0.2, up = Math.min(1, Math.max(0, (p[1] - SEAT) / 0.07)); return [p[0], p[1] + up * up * (0.008 * (1 - Math.max(x * x, z * z)) - 0.018 * Math.exp(-(x * x + z * z) * 1.3)), p[2]]; }, (p) => p[1] < SEAT + 0.02 ? 0.55 : 1, 6, 7);
}
/** The end of a low bed: a wooden base, a mattress and a plain cover that hangs a little over it. It runs out softly behind. */
function bed(): Solid {
  const front = CHAIR.front, mid = front - 0.6, sink = (p: P): P => [p[0], p[1] - (p[1] > 0.4 ? 0.02 * Math.exp(-((p[0] / 0.3) ** 2) - ((p[2] - front + 0.16) / 0.24) ** 2) : 0), p[2]], leg = (x: number): Solid => block([x, 0.075, front - 0.1], [0.028, 0.075, 0.028], 0.008, WOOD);
  return join([
    leg(0.4), leg(-0.4), block([0, 0.19, mid], [0.452, 0.045, 0.58], 0.01, WOOD, undefined, () => 0.75, 4, 3),
    block([0, 0.35, mid], [0.462, 0.125, 0.59], 0.045, LINEN, sink, (p) => 0.55 + 0.45 * Math.min(1, Math.max(0, p[1] - 0.225) / 0.09), 6, 11),
    block([0, 0.397, mid], [0.474, 0.108, 0.6], 0.055, COVER, sink, (p) => 0.6 + 0.4 * Math.min(1, Math.max(0, p[1] - 0.29) / 0.06), 7, 15),
  ]);
}
/** A plain box with a firm padded top, as in a gym. */
function box(): Solid {
  const mid = CHAIR.front - 0.2; return join([
    block([0, 0.196, mid + 0.004], [0.318, 0.196, 0.182], 0.006, WOOD, undefined, (p) => 0.5 + 0.5 * Math.min(1, p[1] / 0.2), 3, 3),
    block([0, 0.425, mid], [0.33, 0.036, 0.2], 0.022, PAD, (p) => [p[0], p[1] - (p[1] > 0.44 ? 0.01 * Math.exp(-((p[0] / 0.2) ** 2) - ((p[2] - mid) / 0.16) ** 2) : 0), p[2]], (p) => p[1] < 0.4 ? 0.6 : 1, 5, 7),
  ]);
}
/** Where a body rests on each seat: its height under the person, how far it reaches forward, back and to each side, and where it stands on the floor. */
export type Seat = { level: number; front: number; back: number; half: number; feet: readonly (readonly [number, number])[] };
const CHAIR_SEAT: Seat = { level: SEAT, front: CHAIR.front, back: CHAIR.back, half: CHAIR.half, feet: CHAIR_FEET }, CUSHIONED: Seat = { ...CHAIR_SEAT, level: SEAT + 0.066 };
export const SEATS: Record<SeatId, Seat> = {
  chair: CHAIR_SEAT, chairArms: CHAIR_SEAT, cushion: CUSHIONED, cushionArms: CUSHIONED,
  bed: { level: 0.485, front: CHAIR.front, back: -1.1, half: 0.474, feet: [[0.4, CHAIR.front - 0.1], [-0.4, CHAIR.front - 0.1]] },
  box: { level: 0.453, front: CHAIR.front, back: CHAIR.front - 0.4, half: 0.33, feet: [] },
};
export const seatOf = (id: FurnitureId | null): Seat | null => id && id in SEATS ? SEATS[id as SeatId] : null;

/** Height of the work surface. */
export const COUNTER = 0.9;
/** Where its near edge runs: beside the person on their left, or in front of them. */
export const COUNTER_SIDE = 0.4, COUNTER_FRONT = 0.4;
/** The face of the wall in front of the person, and beside them. */
export const WALL = 0.4, WALL_SIDE = 0.45;
/** Top of the rail, half its thickness, and how far beyond the counter's edge its middle runs. */
export const RAIL = 0.9, RAIL_R = 0.019, RAIL_IN = 0.045;
/** Top of the table. */
export const TABLE = 0.74;
/** An upright block with its corners rounded off by `R` as seen from above, and by `r` along its top and bottom. */
function pillar(c: [number, number], h: [number, number], R: number, y0: number, y1: number, r: number, mat: number, open: (y: number) => number = () => 1): Solid {
  const ring: [number, number, number, number][] = [], v: number[] = [], i: number[] = [], N = 9;
  for (const [sx, sz, a0] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let k = 0; k <= N; k += 1) { const a = (a0 + k / N) * Math.PI / 2; ring.push([sx * (h[0] - R), sz * (h[1] - R), Math.cos(a), Math.sin(a)]); }
  const rows: [number, number, number][] = [[y0, 9, -1]]; for (let k = 0; k <= 5; k += 1) { const a = k / 5 * Math.PI / 2; rows.push([y0 + r * (1 - Math.sin(a)), r * (1 - Math.cos(a)), -Math.sin(a)]); }
  for (let k = 1; k <= 5; k += 1) rows.push([y0 + r + (y1 - y0 - 2 * r) * k / 6, 0, 0]); for (let k = 0; k <= 5; k += 1) { const a = k / 5 * Math.PI / 2; rows.push([y1 - r * (1 - Math.sin(a)), r * (1 - Math.cos(a)), Math.sin(a)]); } rows.push([y1, 9, 1]);
  // The rounding below runs from the flat underside out to the side, so its rows are turned round.
  rows.splice(1, 6, ...rows.slice(1, 7).reverse());
  for (const [y, inset, up] of rows) for (const [x, z, a, b] of ring) { const k = inset > 1 ? 0 : 1, n = Math.sqrt(1 - up * up); v.push(c[0] + (x + a * (R - Math.min(inset, R))) * k, y, c[1] + (z + b * (R - Math.min(inset, R))) * k, a * n, up, b * n, mat, open(y)); }
  const m = ring.length; for (let a = 0; a + 1 < rows.length; a += 1) for (let b = 0; b < m; b += 1) { const n = (b + 1) % m, o = a * m; i.push(o + b, o + n, o + m + b, o + n, o + m + n, o + m + b); }
  return { v, i };
}
/** The end of a kitchen counter: a thin stone top that reaches a little over a plain front, a shadow gap under it and a set-back foot. */
function counter(c: [number, number], h: [number, number]): Solid {
  const top = COUNTER - 0.026, line = (x: number, z: number, w: number, d: number): Solid => block([x, (top + 0.09) / 2, z], [w, (top - 0.13) / 2, d], 0.001, FRONT, undefined, () => 0.12, 1, 1), parts = [
    pillar(c, h, 0.055, top, COUNTER, 0.008, STONE),
    pillar(c, [h[0] - 0.036, h[1] - 0.036], 0.03, top - 0.018, top, 0.002, FRONT, () => 0.12),
    pillar(c, [h[0] - 0.022, h[1] - 0.022], 0.045, 0.085, top - 0.016, 0.006, FRONT, (y) => 0.72 + 0.28 * Math.min(1, (y - 0.085) / 0.5)),
    pillar(c, [h[0] - 0.07, h[1] - 0.07], 0.03, 0, 0.09, 0.004, FRONT, () => 0.1),
  ];
  // Where one door ends and the next begins.
  if (h[1] > h[0]) parts.push(line(c[0] - h[0] + 0.0216, c[1], 0.001, 0.0014)); else parts.push(line(c[0], c[1] - h[1] + 0.0216, 0.0014, 0.001));
  return join(parts);
}

/** A round wooden bar at hip height on two slim uprights. */
function rail(): Solid {
  const z = COUNTER_FRONT + RAIL_IN, y = RAIL - RAIL_R, parts = [rod([[-0.64, y, z], [0.64, y, z]], RAIL_R, RAIL_R, WOOD)];
  for (const x of [-0.52, 0.52]) parts.push(rod([[x, 0.004, z], [x, y - 0.008, z]], 0.0125, 0.0125, IRON), pillar([x, z], [0.055, 0.055], 0.0545, 0, 0.012, 0.004, IRON));
  return join(parts);
}
/** The near side of a plain, sturdy table. */
function table(): Solid {
  const z = COUNTER_FRONT, w = 0.62, parts = [block([0, TABLE - 0.02, z + 0.36], [w, 0.02, 0.36], 0.007, WOOD, undefined, undefined, 4, 7), block([0, TABLE - 0.085, z + 0.36], [w - 0.07, 0.045, 0.29], 0.004, WOOD, undefined, () => 0.62, 2, 5)];
  for (const x of [-1, 1]) for (const at of [0.085, 0.635]) parts.push(block([x * (w - 0.075), (TABLE - 0.04) / 2, z + at], [0.034, (TABLE - 0.04) / 2, 0.034], 0.007, WOOD, undefined, (p) => 0.9 - 0.3 * Math.max(0, p[1] - 0.5) / 0.2, 3, 3));
  return join(parts);
}

/** A shape turned on a lathe along x: how far along, how far out, and which way the surface faces there. */
function turned(shape: readonly (readonly [number, number, number, number])[], mat: number, round = 30): Solid {
  const v: number[] = [], i: number[] = []; for (const [x, r, nx, nr] of shape) for (let k = 0; k <= round; k += 1) { const a = k / round * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a); v.push(x, c * r, s * r, nx, c * nr, s * nr, mat, 1); }
  const w = round + 1; for (let a = 0; a + 1 < shape.length; a += 1) for (let b = 0; b < round; b += 1) { const o = a * w + b; i.push(o, o + 1, o + w, o + 1, o + w + 1, o + w); } return { v, i };
}
/** A dumbbell. It lies along x round its own middle: a handle in the hand and a soft round weight on each end. */
function bell(): Solid {
  const parts: Solid[] = [turned([[-0.07, 0.0145, 0, 1], [0.07, 0.0145, 0, 1]], GRIP, 18)];
  for (const s of [-1, 1]) { const R = 0.047, half = 0.032, r = 0.014, shape: [number, number, number, number][] = [[-half, 0, -1, 0]]; for (const e of [-1, 1]) for (let k = 0; k <= 6; k += 1) { const a = (e < 0 ? k : 6 - k) / 6 * Math.PI / 2; shape.push([e * (half - r + r * Math.cos(a)), R - r + r * Math.sin(a), e * Math.cos(a), Math.sin(a)]); } shape.push([half, 0, 1, 0]); parts.push(turned(shape.map(([x, y, a, b]) => [s * 0.1 + x, y, a, b]), IRON)); }
  return join(parts);
}

/** What is built once. Something beside the person is the same thing as in front of them, turned a quarter. */
export const FURNITURE = {
  chair: () => chair(false), chairArms: () => chair(true), cushion: () => join([chair(false), cushion()]), cushionArms: () => join([chair(true), cushion()]), bed, box,
  counterSide: () => counter([COUNTER_SIDE + 0.3, 0.12], [0.3, 0.44]),
  counterFront: () => counter([0, COUNTER_FRONT + 0.3], [0.5, 0.3]),
  // Only the part of a wall round the hands; the renderer lets it run out softly.
  wallFront: () => block([0, 1.05, WALL + 0.05], [1.1, 1.05, 0.05], 0.004, PLASTER, undefined, (p) => 0.55 + 0.45 * Math.min(1, p[1] / 0.4), 2, 14),
  railFront: rail, table, bell,
} satisfies Record<string, () => Solid>;
export type SolidId = keyof typeof FURNITURE;
/** Which built thing stands for a piece of furniture, and how far it is moved after the quarter turn. */
export const BESIDE: Partial<Record<FurnitureId, { of: SolidId; x: number; z: number }>> = {
  wallSide: { of: 'wallFront', x: WALL_SIDE - WALL, z: 0.12 }, railSide: { of: 'railFront', x: COUNTER_SIDE - COUNTER_FRONT, z: 0.14 },
};
