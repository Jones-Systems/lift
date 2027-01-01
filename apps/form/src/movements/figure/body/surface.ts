// Dresses the measured body: softer muscles, a loose top, trousers or long shorts, plain shoes and short hair.
// One skin does it all, so clothes move with the body and nothing needs a second mesh. Adapted from the surface builder in
// the Open Mat 3D variation.
import type { Figure } from './asset';

export type Wear = {
  /** How far down the arm the sleeve goes: 0 at the shoulder, 1 at the wrist. */
  sleeve: number;
  /** Height of the trouser hem on the standing body, in metres. */
  hem: number;
  /** Extra width at the waist, over the muscles, and across the jaw, in metres or as a share. */
  waist: number; bulk: number; jaw: number;
  hair: 'cropped' | 'thin' | 'short' | 'full' | 'soft' | 'tied';
  /** How far the hair has drawn back from the brow and temples, 0 to 1. */
  back: number;
  /** How much the years show in the face, 0 to 1. */
  years: number;
  /** Weight round the jaw and neck, 0 to 1. */
  full: number;
  /** What makes the face someone's own, in millimetres: length and width of the nose, chin, cheeks and lips. */
  face: { nose: number; wide: number; chin: number; cheeks: number; lips: number; /** Width of the mouth, as a share of the usual. */ mouth: number };
};
export type Surface = {
  pos: Float32Array; nor: Float32Array;
  /** Signed distances to the edge of the top, the trousers, the hair and the shoes. Below 0 is inside. */
  wear: Float32Array;
  /** Shade where skin meets skin, share of arm, share of head, how much cloth covers this point. */
  extra: Float32Array;
  /** Which piece of cloth, and whether at its edge: points only merge in the light mesh when this agrees. */
  zone: Uint8Array;
};
/** What the distance to a hem jumps to on the skin right behind it. */
const EDGE = 0.012;
export const SHOE = 0.088, SOCK = 0.15;
const ease = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function normals(p: Float32Array, f: Uint32Array): Float32Array {
  const n = new Float32Array(p.length);
  for (let i = 0; i < f.length; i += 3) {
    const a = f[i] * 3, b = f[i + 1] * 3, c = f[i + 2] * 3;
    const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    n[a] += x; n[a + 1] += y; n[a + 2] += z; n[b] += x; n[b + 1] += y; n[b + 2] += z; n[c] += x; n[c + 1] += y; n[c + 2] += z;
  }
  for (let o = 0; o < n.length; o += 3) { const l = Math.hypot(n[o], n[o + 1], n[o + 2]) || 1; n[o] /= l; n[o + 1] /= l; n[o + 2] /= l; }
  return n;
}

const near = new WeakMap<Figure, Float32Array>();
/** Evens a value out over neighbouring points. */
function spread(fig: Figure, value: Float32Array, rounds: number, keep = 0): Float32Array {
  const f = fig.indices; let n = near.get(fig);
  if (!n) { n = new Float32Array(fig.count); for (let i = 0; i < f.length; i += 1) n[f[i]] += 2; near.set(fig, n); }
  let now = value; let next = new Float32Array(fig.count);
  for (let r = 0; r < rounds; r += 1) {
    next.fill(0);
    for (let i = 0; i < f.length; i += 3) { const a = f[i], b = f[i + 1], c = f[i + 2]; next[a] += now[b] + now[c]; next[b] += now[a] + now[c]; next[c] += now[a] + now[b]; }
    for (let v = 0; v < next.length; v += 1) next[v] = keep * now[v] + (1 - keep) * next[v] / (n[v] || 1);
    [now, next] = [next, r ? now as Float32Array<ArrayBuffer> : new Float32Array(fig.count)];
  }
  return now;
}

/** Points beside a hem: 1 next to the edge of the top, 2 next to the edge of the trousers. */
function rims(fig: Figure, cover: Uint8Array): Uint8Array {
  const f = fig.indices, rim = new Uint8Array(fig.count);
  for (let i = 0; i < f.length; i += 3) {
    const a = cover[f[i]], b = cover[f[i + 1]], c = cover[f[i + 2]];
    if (a === b && b === c) continue;
    const bit = (a === 1 || b === 1 || c === 1 ? 1 : 0) | (a !== 1 && b !== 1 && c !== 1 ? 2 : 0);
    rim[f[i]] |= bit; rim[f[i + 1]] |= bit; rim[f[i + 2]] |= bit;
  }
  return rim;
}
/** Evens a value out, but never across a hem. */
function within(fig: Figure, value: Float32Array, cover: Uint8Array, rounds: number): Float32Array {
  const f = fig.indices, n = new Float32Array(fig.count); let now = value, next = new Float32Array(fig.count);
  for (let r = 0; r < rounds; r += 1) {
    next.fill(0);
    for (let i = 0; i < f.length; i += 3) {
      const a = f[i], b = f[i + 1], c = f[i + 2], ab = cover[a] === cover[b], bc = cover[b] === cover[c], ca = cover[c] === cover[a];
      if (ab) { next[a] += now[b]; next[b] += now[a]; if (!r) { n[a] += 1; n[b] += 1; } }
      if (bc) { next[b] += now[c]; next[c] += now[b]; if (!r) { n[b] += 1; n[c] += 1; } }
      if (ca) { next[c] += now[a]; next[a] += now[c]; if (!r) { n[c] += 1; n[a] += 1; } }
    }
    for (let v = 0; v < next.length; v += 1) next[v] = n[v] ? 0.2 * now[v] + 0.8 * next[v] / n[v] : now[v];
    [now, next] = [next, r ? now as Float32Array<ArrayBuffer> : new Float32Array(fig.count)];
  }
  return now;
}

/** Evens out the direction of the surface, so a pinched crease never catches the light as a bright line. */
function soften(fig: Figure, nor: Float32Array, where: (v: number) => boolean): Float32Array {
  const parts = [0, 1, 2].map(k => spread(fig, Float32Array.from({ length: fig.count }, (_, v) => nor[v * 3 + k]), 3, 0.25));
  for (let v = 0; v < fig.count; v += 1) if (where(v)) {
    const l = Math.hypot(parts[0][v], parts[1][v], parts[2][v]) || 1;
    for (let k = 0; k < 3; k += 1) nor[v * 3 + k] = parts[k][v] / l;
  }
  return nor;
}

export const SHOULDER = [0.176, 1.338, -0.005], WRIST = [0.3754, 0.884, 0.0632];
/** Below 0 inside the hair, on the standing head: down to the nape, over the ears, short sideburns, back at the temples. */
export function hairline(x: number, y: number, z: number, back = 0): number {
  const ax = Math.abs(x);
  const nape = 1.487 + 0.008 * ease(0.02, 0.05, ax), ear = 1.604, burn = 1.568, brow = 1.645 + 0.007 * ease(0.03, 0.052, ax) - 0.004 * ease(0.012, 0, ax) + back * (0.007 + 0.017 * ease(0.012, 0.038, ax) * ease(0.066, 0.05, ax));
  const line = z < 0.03 ? nape + (ear - nape) * ease(-0.012, 0.014, z) : z < 0.066 ? ear + (burn - ear) * ease(0.05, 0.06, z) : burn + (brow - burn) * ease(0.068, 0.098, z);
  return line - y;
}

/** The shared parts of every outfit: worked out once. */
export type Tailor = { arm: Float32Array; head: Float32Array; along: Float32Array; skin: Float32Array; growth: Float32Array; lids: Map<number, number[]>; shoes: { pos: Float32Array; face: Float32Array; bones: Uint8Array; weights: Uint8Array } };
const GROWTH: Record<string, number> = { pecs: 13, deltFront: 12, deltSide: 13, deltRear: 11, biceps: 11, triceps: 11, forearm: 6, lats: 13, cuff: 8, trapUpper: 12, trapMid: 9, trapLower: 7, erectors: 7, serratus: 4, abs: 2, obliques: 1, neck: 6, gluteMax: 7, gluteMed: 5, quads: 14, hams: 11, adductors: 5, sartorius: 9, calves: 9, shin: 4 };

export function measure(fig: Figure, names: readonly string[]): Tailor {
  const { count, base } = fig, arm = new Float32Array(count), head = new Float32Array(count), along = new Float32Array(count);
  const isArm = names.map(n => /^(hum|ulna|rad|elbH|shoH|hand|th[ABC]|[imrl]\d)/.test(n)), isHead = names.map(n => n === 'head');
  const d = WRIST.map((w, k) => w - SHOULDER[k]), l2 = d[0] ** 2 + d[1] ** 2 + d[2] ** 2;
  for (let v = 0; v < count; v += 1) {
    for (let k = 0; k < 4; k += 1) { const w = fig.weights[v * 4 + k] / 255, b = fig.bones[v * 4 + k]; if (isArm[b]) arm[v] += w; if (isHead[b]) head[v] += w; }
    along[v] = ((Math.abs(base[v * 3]) - SHOULDER[0]) * d[0] + (base[v * 3 + 1] - SHOULDER[1]) * d[1] + (base[v * 3 + 2] - SHOULDER[2]) * d[2]) / l2;
  }
  const per = fig.labels.map(l => (GROWTH[l.group] ?? 0) / 1000);
  const growth = spread(fig, Float32Array.from(fig.label, l => per[l]), 30);
  for (let v = 0; v < count; v += 1) growth[v] *= Math.min(1, Math.max(0, fig.ao[v] * 1.6 - 0.2));
  return { arm, head, along, skin: normals(base, fig.indices), growth, lids: lids(fig), shoes: feet(fig, names) };
}

/** The sculpted lids are folds almost too fine for this mesh, so their edges are eased a little. The shader draws the lash line. */
function lids(fig: Figure): Map<number, number[]> {
  const { base, indices, count } = fig, pos = new Float32Array(base), move = new Map<number, number[]>(), near = new Map<number, Set<number>>();
  const share = (v: number) => { const x = Math.abs(base[v * 3]), y = base[v * 3 + 1]; return base[v * 3 + 2] < 0.04 ? 0 : ease(0.011, 0.018, x) * ease(0.06, 0.053, x) * ease(1.558, 1.566, y) * ease(1.6, 1.592, y); };
  const own = Array.from({ length: count }, (_, v) => v).filter(v => share(v) > 0), inside = new Set(own);
  for (let i = 0; i < indices.length; i += 3) for (let k = 0; k < 3; k += 1) { const v = indices[i + k]; if (inside.has(v)) { let s = near.get(v); if (!s) near.set(v, s = new Set()); s.add(indices[i + (k + 1) % 3]); s.add(indices[i + (k + 2) % 3]); } }
  for (let pass = 0; pass < 4; pass += 1) {
    const next = own.map(v => { const s = [0, 0, 0], around = near.get(v)!; for (const w of around) for (let k = 0; k < 3; k += 1) s[k] += pos[w * 3 + k] / around.size; return s; });
    own.forEach((v, i) => { const a = share(v) * 0.7; for (let k = 0; k < 3; k += 1) pos[v * 3 + k] += (next[i][k] - pos[v * 3 + k]) * a; });
  }
  for (const v of own) move.set(v, [0, 1, 2].map(k => pos[v * 3 + k] - base[v * 3 + k]));
  return move;
}

const YAW = 0.3445, HEEL = [0.17646, -0.088];
/**
 * Turns the feet into plain shoes. The heel and instep keep the foot's own shape, a little fuller; the front becomes one
 * rounded toe box, so no toes show. `face` holds the direction of each point of the toe box, and nothing elsewhere. A shoe
 * also bends in one straight line across the ball of the foot, not toe by toe, so its points follow the bones differently.
 */
function feet(fig: Figure, names: readonly string[]): Tailor['shoes'] {
  const bones = Uint8Array.from(fig.bones), weights = Uint8Array.from(fig.weights);
  const { base, indices, count } = fig, pos = new Float32Array(base), face = new Float32Array(count * 3), low = (v: number) => base[v * 3 + 1] < SHOE + 0.004, f: number[] = [];
  for (let i = 0; i < indices.length; i += 3) if (low(indices[i]) || low(indices[i + 1]) || low(indices[i + 2])) f.push(indices[i], indices[i + 1], indices[i + 2]);
  const sum = new Float32Array(count * 3), n = new Float32Array(count), own = [...new Set(f)].filter(low);
  for (const v of f) n[v] += 2;
  for (let pass = 0; pass < 16; pass += 1) {
    for (const v of own) sum[v * 3] = sum[v * 3 + 1] = sum[v * 3 + 2] = 0;
    for (let i = 0; i < f.length; i += 3) for (let k = 0; k < 3; k += 1) { const v = f[i + k], a = f[i + (k + 1) % 3], b = f[i + (k + 2) % 3]; for (let r = 0; r < 3; r += 1) sum[v * 3 + r] += pos[a * 3 + r] + pos[b * 3 + r]; }
    for (const v of own) for (let r = 0; r < 3; r += 1) pos[v * 3 + r] += (sum[v * 3 + r] / n[v] - pos[v * 3 + r]) * 0.7;
  }
  const up = normals(pos, indices), c = Math.cos(YAW), s = Math.sin(YAW), P = 2.7;
  for (const v of own) {
    const m = base[v * 3] > 0 ? 1 : -1, y0 = base[v * 3 + 1];
    const grow = 0.0035 + 0.004 * ease(SHOE, SHOE - 0.02, y0) + 0.0035 * ease(0.026, 0.021, y0);
    for (let r = 0; r < 3; r += 1) pos[v * 3 + r] += up[v * 3 + r] * grow;
    const dx = base[v * 3] * m - HEEL[0], dz = base[v * 3 + 2] - HEEL[1], u = dz * c + dx * s, w = dx * c - dz * s, k = ease(0.09, 0.135, u);
    if (u > 0.105) {
      const S = m > 0 ? 'L' : 'R', bend = Math.round(255 * ease(0.128, 0.17, u));
      bones.set([names.indexOf('foot' + S), names.indexOf('toe' + S), 0, 0], v * 4); weights.set([255 - bend, bend, 0, 0], v * 4);
    }
    if (!k) continue;
    const t = Math.min(1, Math.max(0, (u - 0.1) / 0.125)), end = t > 0.55 ? (t - 0.55) / 0.45 : 0, round = Math.sqrt(Math.max(0, 1 - end ** 2.4));
    const W = (0.0475 + 0.004 * Math.sin(Math.min(1, t / 0.6) * Math.PI)) * Math.max(round, 0.02), H = (0.078 - 0.028 * ease(0, 0.5, t) - 0.006 * t) * (0.5 + 0.5 * round), mid = -0.003 - 0.009 * t, C = H * 0.38, rise = 0.007 * end * end;
    const q = Math.atan2((y0 - C) / (y0 > C ? H - C : C), (w - mid) / W), cos = Math.cos(q), sin = Math.sin(q), r = (Math.abs(cos) ** P + Math.abs(sin) ** P) ** (-1 / P);
    const lip = 0.0028 * ease(0.026, 0.021, C + (sin > 0 ? H - C : C) * r * sin), nw = mid + (W + lip) * r * cos, ny = Math.max(0, C + (sin > 0 ? H - C : C) * r * sin + rise), nu = 0.1 + t * 0.151 + lip * end;
    const to = [(HEEL[0] + nu * s + nw * c) * m, ny, HEEL[1] + nu * c - nw * s];
    for (let o = 0; o < 3; o += 1) pos[v * 3 + o] += (to[o] - pos[v * 3 + o]) * k;
    const a = Math.sign(cos) * Math.abs(cos) ** (P - 1) * (1 - end * end), b = Math.sign(sin) * Math.abs(sin) ** (P - 1) * (0.55 + 0.45 * (1 - end)), g = end * end + 0.18 * (sin > 0 ? 1 : 0), l = Math.hypot(a, b, g) || 1;
    face[v * 3] = (a * c + g * s) / l * m * k; face[v * 3 + 1] = b / l * k; face[v * 3 + 2] = (g * c - a * s) / l * k;
  }
  return { pos, face, bones, weights };
}

/**
 * Cloth hangs. Round each limb and the trunk this finds the outline of the body, lets it fall from the widest point instead
 * of following every hollow, and returns how far out each point has to go.
 */
function hang(points: number[], along: (v: number) => number, across: (v: number) => [number, number], from: number, to: number, fall: number, rise: number, floor: (t: number) => number): Map<number, number> {
  const T = 44, A = 28, R = new Float32Array(T * A), out = new Map<number, number>(), step = (to - from) / (T - 1);
  const where = points.map(v => { const [x, y] = across(v); return { v, t: (along(v) - from) / step, a: (Math.atan2(y, x) / (2 * Math.PI) + 1) % 1 * A, r: Math.hypot(x, y) }; });
  for (const { t, a, r } of where) { const i = Math.round(t), j = Math.round(a) % A; if (i >= 0 && i < T) R[i * A + j] = Math.max(R[i * A + j], r); }
  for (let i = 0; i < T; i += 1) for (let j = 0; j < A; j += 1) if (!R[i * A + j]) R[i * A + j] = Math.max(R[i * A + (j + 1) % A], R[i * A + (j + A - 1) % A], i ? R[(i - 1) * A + j] : 0);
  for (let j = 0; j < A; j += 1) {
    for (let i = 1; i < T; i += 1) R[i * A + j] = Math.max(R[i * A + j], R[(i - 1) * A + j] - fall * step);
    for (let i = T - 2; i >= 0; i -= 1) R[i * A + j] = Math.max(R[i * A + j], R[(i + 1) * A + j] - rise * step);
    for (let i = 0; i < T; i += 1) R[i * A + j] = Math.max(R[i * A + j], floor(from + i * step));
  }
  for (let pass = 0; pass < 3; pass += 1) {
    const was = R.slice();
    for (let i = 0; i < T; i += 1) for (let j = 0; j < A; j += 1) { const u = Math.max(0, i - 1) * A, d = Math.min(T - 1, i + 1) * A; R[i * A + j] = (was[i * A + j] * 2 + was[u + j] + was[d + j] + was[i * A + (j + 1) % A] + was[i * A + (j + A - 1) % A]) / 6; }
  }
  for (const { v, t, a, r } of where) {
    const i = Math.min(T - 2, Math.max(0, Math.floor(t))), f = Math.min(1, Math.max(0, t - i)), j = Math.floor(a) % A, g = a - Math.floor(a), k = (j + 1) % A;
    const want = (R[i * A + j] * (1 - g) + R[i * A + k] * g) * (1 - f) + (R[(i + 1) * A + j] * (1 - g) + R[(i + 1) * A + k] * g) * f;
    out.set(v, Math.max(0, want - r));
  }
  return out;
}

export function dress(fig: Figure, tailor: Tailor, wear: Wear): Surface {
  const { count, base, height } = fig, { arm, head, along, skin, growth, shoes } = tailor;
  const pos = new Float32Array(count * 3), extra = new Float32Array(count * 4), dist = new Float32Array(count * 4), out = new Float32Array(count);
  const X = (v: number) => base[v * 3], Y = (v: number) => base[v * 3 + 1], Z = (v: number) => base[v * 3 + 2];

  // Which cloth covers a point, as a distance in metres to its edge.
  const HEM = 0.835, sleeveEnd = wear.sleeve, REACH = Math.hypot(...WRIST.map((w, k) => w - SHOULDER[k]));
  for (let v = 0; v < count; v += 1) {
    const x = X(v), y = Y(v), z = Z(v), ax = Math.abs(x);
    const neck = y - (1.426 - 0.36 * z);
    const isArm = arm[v] > 0.5;
    const top = isArm ? (along[v] - sleeveEnd) * REACH : Math.max(HEM - y, ax < 0.12 ? neck : -0.05);
    const legs = isArm ? 1 : Math.max(wear.hem - y, y - 0.99);
    dist[v * 4] = top;
    dist[v * 4 + 1] = legs;
    dist[v * 4 + 2] = isArm ? 1 : hairline(x, y, z, wear.back);
    dist[v * 4 + 3] = isArm ? 1 : y - SHOE - 0.01 * ease(0.0, -0.09, z) + 0.004 * ease(-0.09, -0.05, z);
  }

  // Trunk, sleeves and trouser legs each hang round their own middle.
  const trunk: number[] = [], sleeves: number[][] = [[], []], legs: number[][] = [[], []];
  for (let v = 0; v < count; v += 1) {
    const s = X(v) > 0 ? 0 : 1;
    if (arm[v] > 0.5) { if (along[v] > 0.12 && dist[v * 4] < 0.012) sleeves[s].push(v); }
    else if (head[v] < 0.5) { if (Y(v) > HEM - 0.02 && Y(v) < 1.3) trunk.push(v); if (Y(v) < 0.845 && Y(v) > wear.hem - 0.012) legs[s].push(v); }
  }
  const add = (extraOf: Map<number, number>, share: (v: number) => number) => { for (const [v, d] of extraOf) out[v] = Math.max(out[v], d * share(v)); };
  add(hang(trunk, v => -Y(v), v => [X(v), Z(v) - 0.005], -1.3, -HEM, 0.1, 0.35, () => 0), v => ease(1.29, 1.2, Y(v)));
  const U = WRIST.map((w, k) => (w - SHOULDER[k]) / REACH);
  for (const s of [0, 1]) {
    const m = s ? -1 : 1;
    add(hang(sleeves[s], v => along[v], v => {
      const p = [X(v) * m - SHOULDER[0], Y(v) - SHOULDER[1], Z(v) - SHOULDER[2]], t = p[0] * U[0] + p[1] * U[1] + p[2] * U[2];
      const q = p.map((c, k) => c - U[k] * t);
      return [q[0] * U[1] - q[1] * U[0], q[2]];
    }, 0.12, sleeveEnd, wear.sleeve > 0.7 ? 0.055 : 0.01, 0.1, t => wear.sleeve > 0.7 ? 0.05 - 0.012 * ease(0.5, 0.95, t) : 0.0475), v => ease(0.12, 0.3, along[v]));
    // The leg runs from hip to ankle, a little outward and back.
    const mid = (y: number): [number, number] => y > 0.457 ? [0.1375 - 0.0515 * (y - 0.457) / 0.405, -0.02 + 0.038 * (y - 0.457) / 0.405] : [0.1743 - 0.0368 * (y - 0.076) / 0.381, -0.05 + 0.03 * (y - 0.076) / 0.381];
    const long = wear.hem < 0.3;
    add(hang(legs[s], v => -Y(v), v => { const [cx, cz] = mid(Y(v)); return [X(v) * m - cx, Z(v) - cz]; }, -0.84, -wear.hem, long ? 0.075 : 0.03, 0.2, t => long ? 0.071 + 0.012 * ease(0.3, 0.6, -t) : 0.088), v => ease(0.845, 0.72, Y(v)));
  }

  // 1 under the top, 2 under the trousers, 0 bare.
  const cover = Uint8Array.from({ length: count }, (_, v) => dist[v * 4] < 0 ? 1 : dist[v * 4 + 1] < 0 ? 2 : 0), rim = rims(fig, cover);
  const lift = new Float32Array(count);
  for (let v = 0; v < count; v += 1) {
    const x = X(v), y = Y(v), z = Z(v), inTop = cover[v] === 1 ? 1 : 0, inLegs = cover[v] === 2 ? 1 : 0, cloth = Math.max(inTop, inLegs);
    const belly = arm[v] < 0.5 && head[v] < 0.5 ? wear.waist * Math.exp(-(((y - 1.02) / 0.13) ** 2)) * (0.55 + 0.45 * ease(-0.05, 0.1, z)) : 0;
    // With the years the upper back rounds a little.
    const round = arm[v] < 0.5 && head[v] < 0.5 ? wear.years * 0.013 * Math.exp(-(((y - 1.35) / 0.075) ** 2)) * ease(-0.01, -0.075, z) : 0;
    const throat = arm[v] < 0.5 ? wear.full * 0.007 * ease(1.405, 1.44, y) * ease(1.5, 1.465, y) * ease(-0.06, 0, z) : 0;
    // Folds: broad soft creases that lean across the cloth, deepest near the hems, the elbows and the knees.
    const a = Math.atan2(z, x - Math.sign(x) * (y < 0.84 ? 0.13 : 0)), wave = Math.sin(y * 34 + 3.1 * Math.sin(a + y * 5) + x * 9) + 0.6 * Math.sin(y * 57 - a * 4 + Math.sin(y * 21));
    const crease = inLegs * (0.25 + ease(0.36, 0.14, y) + 0.7 * Math.exp(-(((y - 0.47) / 0.07) ** 2))) + inTop * (0.35 + 0.8 * ease(1.08, 0.9, y) + (arm[v] > 0.5 ? 0.6 : 0));
    lift[v] = height[v] * 0.32 * (1 - cloth * 0.85) + growth[v] * (wear.bulk - 0.35) + belly + round + throat + inTop * 0.011 + inLegs * 0.006 + wave * crease * 0.0013 + out[v] * Math.max(cloth, 0);
  }
  // Cloth is thicker than skin, so its hem is a real edge. The row of points on each side of a hem moves onto it: one row on
  // the cloth, one on the skin behind it, tucked a little way in so the cloth has no visible underside. Everything else is evened out, each cloth on its own.
  const smooth = within(fig, lift, cover, 6), TUCK = 0.005, DOWN = [0, -1, 0], NECK = [0, 0.941, 0.339];
  /** Moves a point along the skin until it has gone back `far` in the given direction. */
  const slide = (v: number, way: number[], far: number) => {
    const o = v * 3, d = way[0] * skin[o] + way[1] * skin[o + 1] + way[2] * skin[o + 2], t = way.map((w, k) => w - d * skin[o + k]), l = Math.max(0.12, t[0] ** 2 + t[1] ** 2 + t[2] ** 2);
    for (let k = 0; k < 3; k += 1) pos[o + k] -= t[k] * far / l;
  };
  for (let v = 0; v < count; v += 1) {
    const x = X(v), y = Y(v), z = Z(v), m = x > 0 ? 1 : -1, dTop = dist[v * 4], dLegs = dist[v * 4 + 1], low = y < SHOE, cloth = cover[v] ? 1 : 0;
    const atTop = (rim[v] & 1) > 0 && Math.abs(dTop) < 0.016, atLegs = (rim[v] & 2) > 0 && Math.abs(dLegs) < 0.016 && y < 0.8;
    for (let k = 0; k < 3; k += 1) pos[v * 3 + k] = low && !cloth ? shoes.pos[v * 3 + k] : base[v * 3 + k] + skin[v * 3 + k] * smooth[v];
    if (atTop) slide(v, arm[v] > 0.5 ? [U[0] * m, U[1], U[2]] : y > 1.2 ? NECK : DOWN, (arm[v] < 0.5 && y > 1.2 ? dTop / 1.063 : dTop) + (dTop < 0 ? 0 : TUCK));
    if (atLegs) { const far = dLegs + (dLegs < 0 ? 0 : TUCK); slide(v, DOWN, far); dist[v * 4 + 3] += far; }
    dist[v * 4] = dTop < 0 ? (atTop ? 0 : dTop) : Math.max(dTop, EDGE);
    dist[v * 4 + 1] = dLegs < 0 ? (atLegs ? 0 : dLegs) : Math.max(dLegs, EDGE);
    // Trouser legs may not cross the middle.
    if (arm[v] < 0.5 && y < 0.8) pos[v * 3] = m * Math.max(pos[v * 3] * m, ease(0.8, 0.74, y) * 0.004);
    // The head comes a little forward with that back.
    if (arm[v] < 0.5) pos[v * 3 + 2] += forward(wear.years) * ease(1.36, 1.5, y);
    if (head[v] > 0.4) {
      const own = ease(0.4, 0.95, head[v]);
      pos[v * 3] *= 1 + wear.jaw * ease(1.565, 1.5, y) * ease(-0.02, 0.06, z) * own;
      if (z > 0.03 && y < 1.6) {
        const near = (cx: number, cy: number, rx: number, ry: number) => Math.exp(-(((Math.abs(x) - cx) / rx) ** 2) - (((y - cy) / ry) ** 2)) * own;
        pos[v * 3] *= 1 + (wear.face.mouth - 1) * near(0.018, 1.504, 0.022, 0.014) * ease(0.07, 0.1, z);
        const nose = near(0, 1.539, 0.012, 0.016) * ease(0.1, 0.125, z), cheek = near(0.05, 1.523, 0.022, 0.03), lip = near(0, 1.5045, 0.024, 0.009) * ease(0.09, 0.115, z);
        pos[v * 3] += Math.sign(x) * (wear.face.wide * near(0.013, 1.535, 0.009, 0.01) * ease(0.09, 0.115, z) + wear.face.cheeks * cheek) / 1000;
        pos[v * 3 + 1] -= wear.face.chin * ease(1.494, 1.476, y) * ease(0.03, 0.09, z) * own / 1000;
        // Softer below the jaw: a little weight beside the chin and under it, and flatter cheeks above.
        const jowl = near(0.043, 1.49, 0.015, 0.013), under = near(0, 1.472, 0.034, 0.013) * ease(0.02, 0.05, z), hollow = near(0.05, 1.512, 0.013, 0.012);
        pos[v * 3] += Math.sign(x) * ((1.4 * wear.years + 3.4 * wear.full) * jowl - 2.4 * wear.years * (1 - wear.full) * hollow) / 1000;
        pos[v * 3 + 1] -= ((1.6 * wear.years + 2.6 * wear.full) * jowl + (2 * wear.years + 6.5 * wear.full) * under) / 1000;
        pos[v * 3 + 2] += (wear.face.nose * nose + 0.4 * wear.face.cheeks * cheek + wear.face.lips * lip) / 1000;
      }
      const inside = -dist[v * 4 + 2], top = ease(1.6, 1.665, y), ax = Math.abs(x);
      const [side, crown] = { cropped: [0.003, 0.005], thin: [0.0045, 0.007], short: [0.006, 0.014], full: [0.009, 0.018], soft: [0.0105, 0.022], tied: [0.006, 0.011] }[wear.hair];
      // Combed to one side from a soft parting.
      const comb = wear.hair === 'cropped' ? 0 : (wear.hair === 'soft' ? 0.0019 * Math.sin((x * 0.5 + z) * 120 + y * 90 + 2.4 * Math.sin(y * 70 + x * 60)) : 0.0016 * Math.sin((x * 0.8 + z * 0.5) * 210 + 2 * Math.sin(z * 50 + x * 30))), part = wear.hair === 'full' || wear.hair === 'short' || wear.hair === 'soft' ? 0.004 * Math.exp(-(((x * (wear.hair === 'soft' ? -1 : 1) - 0.036) / 0.006) ** 2)) * ease(0.02, 0.07, z) * top : 0;
      const ear = ax > 0.0765 && y < 1.602 && z > 0.004 && z < 0.06 ? 0 : 1;
      const grow = own * ear * (ease(0, 0.026, inside) * (side + (crown - side) * top) + ease(0, 0.006, inside) * 0.0015 + ease(0.004, 0.02, inside) * comb - part * ease(0.004, 0.02, inside));
      for (let k = 0; k < 3; k += 1) pos[v * 3 + k] += skin[v * 3 + k] * grow;
    }
    pos[v * 3 + 1] = Math.max(0, pos[v * 3 + 1]);
    extra.set([fig.ao[v], arm[v], head[v], cloth], v * 4);
  }
  for (const [v, d] of tailor.lids) for (let k = 0; k < 3; k += 1) pos[v * 3 + k] += d[k];
  // Only the last few centimetres matter, and a value without big jumps draws without specks.
  for (let i = 0; i < dist.length; i += 1) dist[i] = Math.min(0.03, Math.max(-0.03, dist[i]));
  const nor = soften(fig, normals(pos, fig.indices), v => head[v] < 0.5 || Y(v) < 1.488 || (Z(v) > 0.05 && Y(v) > 1.558 && Y(v) < 1.604 && Math.abs(X(v)) > 0.014));
  // The rim of the hair lies close to the head and is lit like it, so it has no dark outline.
  for (let v = 0; v < count; v += 1) if (head[v] > 0.5) {
    const inside = -dist[v * 4 + 2], k = 0.97 * ease(-0.016, -0.004, inside) * ease(0.036, 0.018, inside), o = v * 3;
    if (k > 0) { for (let r = 0; r < 3; r += 1) nor[o + r] = nor[o + r] * (1 - k) + skin[o + r] * k; const l = Math.hypot(nor[o], nor[o + 1], nor[o + 2]) || 1; for (let r = 0; r < 3; r += 1) nor[o + r] /= l; }
  }
  for (let v = 0; v < count; v += 1) {
    const o = v * 3, k = Math.hypot(shoes.face[o], shoes.face[o + 1], shoes.face[o + 2]);
    if (k > 0 && !extra[v * 4 + 3]) { for (let r = 0; r < 3; r += 1) nor[o + r] = nor[o + r] * (1 - k) + shoes.face[o + r]; const l = Math.hypot(nor[o], nor[o + 1], nor[o + 2]) || 1; for (let r = 0; r < 3; r += 1) nor[o + r] /= l; }
  }
  return { pos, nor, wear: dist, extra, zone: cover.map((c, v) => c * 4 + rim[v]) };
}

/** How far forward the head sits, in metres. */
const forward = (years: number) => years * 0.013;
/** Hair tied back is a small knot of its own at the nape. It moves with the head. */
export function knot(wear: Wear): { pos: Float32Array; nor: Float32Array; index: Uint32Array } | null {
  if (wear.hair !== 'tied') return null;
  const A = 32, B = 18, p: number[] = [], index: number[] = [], ahead = forward(wear.years);
  for (let i = 0; i <= A; i += 1) for (let j = 0; j <= B; j += 1) {
    const a = i / A * Math.PI * 2, b = j / B * Math.PI, r = 1 + 0.05 * Math.sin(a * 3 + b * 5);
    p.push(Math.sin(b) * Math.cos(a) * 0.031 * r, 1.566 + Math.cos(b) * 0.027 * r, ahead - 0.072 + Math.sin(b) * Math.sin(a) * 0.026 * r);
  }
  for (let i = 0; i < A; i += 1) for (let j = 0; j < B; j += 1) { const o = i * (B + 1) + j; index.push(o, o + 1, o + B + 1, o + 1, o + B + 2, o + B + 1); }
  const pos = new Float32Array(p), idx = new Uint32Array(index), nor = normals(pos, idx);
  for (let v = 0; v < nor.length; v += 3) if (nor[v] * pos[v] + nor[v + 1] * (pos[v + 1] - 1.566) + nor[v + 2] * (pos[v + 2] - ahead + 0.072) < 0) for (let k = 0; k < 3; k += 1) nor[v + k] *= -1;
  return { pos, nor, index: idx };
}
