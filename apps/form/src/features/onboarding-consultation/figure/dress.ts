// Dresses the bare model. Clothes are their own surfaces: a piece of the body is cut out along a clean line, pulled taut
// like cloth over the shape beneath, given room to hang, and moved by the same bones. Skin hidden by cloth is left out.
import type { Figure } from './asset';

/** A surface ready to draw. `base` is where each point lies on the bare body, which is what the shader paints by. */
export type Skin = { count: number; pos: Float32Array; nor: Float32Array; base: Float32Array; /** Shade, share of arm, share of head (or, for clothes, metres to the nearest edge), hair. */ extra: Float32Array; bones: Uint8Array; weights: Uint8Array; indices: Uint32Array };
export type Cut = {
  /** How far down the arm the sleeve goes: 0 shoulder, 1 elbow, 2 wrist. */ sleeve: number;
  /** Height of the shirt's lower edge and of the trouser leg's, on the standing body. */ hem: number; leg: number;
  /** Thickness of the arms and shoulders against the sculpted man's, who trains more than most. */ arms: number;
  /** Extra room round the middle, in metres. A softer build needs more. */ middle: number;
  /** How thick the hair stands on top and at the sides, and how high the hairline sits at the front, in metres. */ hair: { top: number; side: number; line: number; /** Longer hair that falls to here: the height of its lower edge at the sides and back, on the standing body. */ falls?: number };
  /** Width of jaw, nose and neck against the sculpted man's, and metres the shoulders sit further in. */ face: number; narrow: number;
};
export type Dressed = { body: Skin; shirt: Skin; trousers: Skin; shoes: Skin; locks: Skin | null };

const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Skin and sock below this lie inside the shoe. */
const IN_SHOE = 0.058;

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

/** Everything the cutting lines need to know about one point of the bare body. */
type Place = { arm: number; head: number; /** Way down the arm: 0 shoulder, 1 elbow, 2 wrist. */ down: number };
function places(fig: Figure): Place[] {
  const at = (n: string) => fig.bind[fig.joints.indexOf(n)], isArm = fig.joints.map((n) => /^(hum|ulna|rad|elbH|hand|shoH|th[ABC]|[imrl]\d)/.test(n)), isHead = fig.joints.indexOf('head');
  const line = (p: number[], a: number[], b: number[]) => { let u = 0, l = 0; for (let k = 0; k < 3; k += 1) { u += (p[k] - a[k]) * (b[k] - a[k]); l += (b[k] - a[k]) ** 2; } return u / l; };
  return Array.from({ length: fig.count }, (_, v) => {
    let arm = 0, head = 0; for (let k = 0; k < 4; k += 1) { const w = fig.weights[v * 4 + k] / 255, b = fig.bones[v * 4 + k]; if (isArm[b]) arm += w; if (b === isHead) head += w; }
    const p = [Math.abs(fig.base[v * 3]), fig.base[v * 3 + 1], fig.base[v * 3 + 2]], s = 'L', high = line(p, at('hum' + s), at('ulna' + s)), low = line(p, at('ulna' + s), at('hand' + s));
    return { arm, head, down: high < 1 ? high : 1 + Math.max(0, low) };
  });
}

/** Below 0 inside the piece of clothing. Zero is the seam, in metres or close to it. */
type Seam = (x: number, y: number, z: number, p: Place) => number;
const shirtSeam = (cut: Cut): Seam => (x, y, z, p) => {
  if (p.arm > 0.5 && y < 1.3) return (p.down - cut.sleeve) * 0.27;
  return Math.max(y - (1.424 - 0.42 * z) - 0.25 * Math.max(0, Math.abs(x) - 0.05), cut.hem - y);
};
const WAIST = 0.985;
const trouserSeam = (cut: Cut): Seam => (_x, y, _z, p) => p.arm > 0.5 ? 1 : Math.max(y - WAIST, cut.leg - y);

type Piece = { count: number; /** Metres to the nearest edge. */ edge: Float32Array; base: Float32Array; ao: Float32Array; arm: Float32Array; down: Float32Array; from: Uint32Array; indices: Uint32Array };
/** Cuts a piece out of the body along its seam. Triangles that cross it are split, so an edge is a clean line. */
function cutOut(fig: Figure, at: Place[], seam: Seam): Piece {
  const { base, indices: f, count } = fig, d = new Float32Array(count); for (let v = 0; v < count; v += 1) d[v] = seam(base[v * 3], base[v * 3 + 1], base[v * 3 + 2], at[v]);
  const own = new Map<number, number>(), split = new Map<number, number>(), pos: number[] = [], ao: number[] = [], arm: number[] = [], down: number[] = [], from: number[] = [], out: number[] = [], edges: number[] = [];
  const put = (a: number, b: number, t: number) => { for (let k = 0; k < 3; k += 1) pos.push(base[a * 3 + k] + (base[b * 3 + k] - base[a * 3 + k]) * t); ao.push(fig.ao[a] + (fig.ao[b] - fig.ao[a]) * t); arm.push(at[a].arm + (at[b].arm - at[a].arm) * t); down.push(at[a].down); from.push(t < 0.5 ? a : b); edges.push(a === b ? -d[a] : 0); return from.length - 1; };
  const keep = (v: number) => { let i = own.get(v); if (i === undefined) { i = put(v, v, 0); own.set(v, i); } return i; };
  const edge = (a: number, b: number) => { const [p, q] = a < b ? [a, b] : [b, a], key = p * 65536 + q; let i = split.get(key); if (i === undefined) { i = put(p, q, d[p] / (d[p] - d[q])); split.set(key, i); } return i; };
  for (let i = 0; i < f.length; i += 3) {
    const v = [f[i], f[i + 1], f[i + 2]], ring: number[] = [];
    for (let k = 0; k < 3; k += 1) { const a = v[k], b = v[(k + 1) % 3]; if (d[a] < 0) ring.push(keep(a)); if (d[a] < 0 !== d[b] < 0 && Math.abs(d[a] - d[b]) < 0.2) ring.push(edge(a, b)); }
    for (let k = 1; k + 1 < ring.length; k += 1) out.push(ring[0], ring[k], ring[k + 1]);
  }
  return { count: from.length, edge: Float32Array.from(edges), base: Float32Array.from(pos), ao: Float32Array.from(ao), arm: Float32Array.from(arm), down: Float32Array.from(down), from: Uint32Array.from(from), indices: Uint32Array.from(out) };
}

/** Neighbours of every point; a point on an open edge only has the two along that edge, so hems stay even. */
function web(count: number, f: Uint32Array): { start: Uint32Array; next: Uint32Array; rim: Uint8Array } {
  const seen = new Map<number, number>(), key = (a: number, b: number) => (a < b ? a * 131072 + b : b * 131072 + a);
  for (let i = 0; i < f.length; i += 3) for (let k = 0; k < 3; k += 1) { const q = key(f[i + k], f[i + (k + 1) % 3]); seen.set(q, (seen.get(q) ?? 0) + 1); }
  const rim = new Uint8Array(count), start = new Uint32Array(count + 1), ends: [number, number, boolean][] = [];
  for (const [q, n] of seen) { const a = Math.floor(q / 131072), b = q % 131072; if (n === 1) { rim[a] = 1; rim[b] = 1; } ends.push([a, b, n === 1]); }
  const use = (v: number, open: boolean) => !rim[v] || open;
  for (const [a, b, o] of ends) { if (use(a, o)) start[a + 1] += 1; if (use(b, o)) start[b + 1] += 1; }
  for (let v = 0; v < count; v += 1) start[v + 1] += start[v];
  const next = new Uint32Array(start[count]), fill = start.slice();
  for (const [a, b, o] of ends) { if (use(a, o)) next[fill[a]++] = b; if (use(b, o)) next[fill[b]++] = a; }
  return { start, next, rim };
}
type Web = ReturnType<typeof web>;
function even(x: Float32Array, w: Web, wide: number, passes: number, pull: number): Float32Array {
  const n = w.start.length - 1, sum = new Float64Array(wide), { start, next } = w; let a: Float32Array = x, b: Float32Array = new Float32Array(x.length);
  for (let pass = 0; pass < passes; pass += 1) {
    for (let v = 0; v < n; v += 1) {
      const s = start[v], e = start[v + 1], o = v * wide; sum.fill(0);
      for (let i = s; i < e; i += 1) { const q = next[i] * wide; for (let k = 0; k < wide; k += 1) sum[k] += a[q + k]; }
      if (e > s) { const share = pull / (e - s); for (let k = 0; k < wide; k += 1) b[o + k] = a[o + k] * (1 - pull) + sum[k] * share; } else for (let k = 0; k < wide; k += 1) b[o + k] = a[o + k];
    }
    [a, b] = [b, a];
  }
  return a;
}

/**
 * Pulls a cut piece taut over the body with at least `room` metres between the two, then lets it fall into shallow folds.
 * What it returns still moves with the body's own bones, only more evenly.
 */
function sew(fig: Figure, piece: Piece, room: (x: number, y: number, z: number, v: number, n: number[]) => number, fold: (x: number, y: number, z: number, v: number) => number, rename?: (joint: string) => string): Skin {
  const { count, base, indices } = piece, w = web(count, indices);
  let out = even(normals(base, indices), w, 3, 12, 0.8);
  for (let o = 0; o < out.length; o += 3) { const l = Math.hypot(out[o], out[o + 1], out[o + 2]) || 1; out[o] /= l; out[o + 1] /= l; out[o + 2] /= l; }
  const want = Float32Array.from({ length: count }, (_, v) => room(base[v * 3], base[v * 3 + 1], base[v * 3 + 2], v, [out[v * 3], out[v * 3 + 1], out[v * 3 + 2]]));
  let pos: Float32Array = base.slice();
  const clear = () => { for (let v = 0; v < count; v += 1) { const o = v * 3, d = (pos[o] - base[o]) * out[o] + (pos[o + 1] - base[o + 1]) * out[o + 1] + (pos[o + 2] - base[o + 2]) * out[o + 2], more = want[v] - d; if (more > 0) for (let k = 0; k < 3; k += 1) pos[o + k] += out[o + k] * more; } };
  clear(); for (let pass = 0; pass < 80; pass += 1) { pos = even(pos, w, 3, 1, 0.85).slice(); clear(); }
  pos = even(pos, w, 3, 3, 0.6).slice();
  const across = normals(pos, indices);
  for (let v = 0; v < count; v += 1) { const o = v * 3, d = fold(pos[o], pos[o + 1], pos[o + 2], v); for (let k = 0; k < 3; k += 1) pos[o + k] += across[o + k] * d; }
  // Cloth bridges the creases that skin folds into, so its share of each bone changes more slowly than the skin's.
  const joints = fig.joints.length, map = fig.joints.map((n) => fig.joints.indexOf(rename?.(n) ?? n)), used = [...new Set(Array.from(piece.from).flatMap((v) => [0, 1, 2, 3].filter((k) => fig.weights[v * 4 + k]).map((k) => map[fig.bones[v * 4 + k]])))], slot = new Int16Array(joints).fill(-1); used.forEach((b, i) => { slot[b] = i; });
  let share: Float32Array = new Float32Array(count * used.length);
  for (let v = 0; v < count; v += 1) for (let k = 0; k < 4; k += 1) { const w4 = fig.weights[piece.from[v] * 4 + k]; if (w4) share[v * used.length + slot[map[fig.bones[piece.from[v] * 4 + k]]]] += w4 / 255; }
  share = even(share, w, used.length, 9, 0.8);
  const bones = new Uint8Array(count * 4), weights = new Uint8Array(count * 4);
  for (let v = 0; v < count; v += 1) {
    const best = [-1, -1, -1, -1], much = [0, 0, 0, 0];
    for (let i = 0; i < used.length; i += 1) { const s = share[v * used.length + i]; if (s <= much[3]) continue; let k = 3; while (k > 0 && s > much[k - 1]) { much[k] = much[k - 1]; best[k] = best[k - 1]; k -= 1; } much[k] = s; best[k] = i; }
    const all = much[0] + much[1] + much[2] + much[3]; let left = 255;
    for (let k = 3; k >= 0; k -= 1) { const q = k ? Math.round(much[k] / all * 255) : left; weights[v * 4 + k] = q; left -= q; bones[v * 4 + k] = best[k] < 0 ? used[best[0]] : used[best[k]]; }
  }
  const ao = even(piece.ao.slice(), w, 1, 14, 0.8), edge = even(piece.edge.slice(), w, 1, 5, 0.8), extra = new Float32Array(count * 4); for (let v = 0; v < count; v += 1) extra.set([ao[v], piece.arm[v], edge[v], 0], v * 4);
  return { count, pos, nor: normals(pos, indices), base, extra, bones, weights, indices };
}

/** A plain low shoe, by distance forward of the ankle: its inner and outer side, and its height. The left one, in metres. */
const LAST: readonly (readonly [number, number, number, number])[] = [
  [-0.064, -0.029, 0.046, 0.082], [-0.045, -0.031, 0.047, 0.087], [-0.02, -0.035, 0.051, 0.089], [0.015, -0.037, 0.053, 0.086], [0.05, -0.038, 0.055, 0.089], [0.075, -0.041, 0.059, 0.083],
  [0.1, -0.045, 0.063, 0.071], [0.125, -0.047, 0.064, 0.061], [0.15, -0.047, 0.06, 0.055], [0.175, -0.046, 0.05, 0.051], [0.212, -0.044, 0.026, 0.046],
];
/** How far the foot points outward at rest. */
const TOE_OUT = 22 * Math.PI / 180, SOLE = 0.022;
function shoes(fig: Figure): Skin {
  const at = (n: string) => fig.joints.indexOf(n), ankle = fig.bind[at('footL')], [s, c] = [Math.sin(TOE_OUT), Math.cos(TOE_OUT)], ROWS = 34, DOME = 22, ring = DOME + 7, pos: number[] = [], extra: number[] = [], bones: number[] = [], weights: number[] = [], f: number[] = [];
  const last = (x: number, k: 1 | 2 | 3) => { let i = 0; while (i < LAST.length - 2 && x > LAST[i + 1][0]) i += 1; const p = LAST[Math.max(0, i - 1)], q = LAST[i], r = LAST[i + 1], z = LAST[Math.min(LAST.length - 1, i + 2)], h = r[0] - q[0], t = Math.min(1, Math.max(0, (x - q[0]) / h)), m0 = (r[k] - p[k]) / (r[0] - p[0]) * h, m1 = (z[k] - q[k]) / (z[0] - q[0]) * h; return (2 * t ** 3 - 3 * t * t + 1) * q[k] + (t ** 3 - 2 * t * t + t) * m0 + (3 * t * t - 2 * t ** 3) * r[k] + (t ** 3 - t * t) * m1; };
  for (const side of ['L', 'R']) {
    const k = side === 'L' ? 1 : -1, first = pos.length / 3, ends: number[] = [], foot = at('foot' + side), toe = at('toe' + side);
    for (let i = 0; i <= ROWS; i += 1) {
      const x = -0.064 + 0.276 * (0.5 - 0.5 * Math.cos(Math.PI * i / ROWS)), inner = last(x, 1), outer = last(x, 2), nose = Math.sqrt(Math.max(0, 1 - Math.max(0, (x - 0.158) / 0.0545, (-0.04 - x) / 0.0245) ** 2.2)), top = 0.03 + (last(x, 3) - 0.03) * nose ** (x > 0 ? 0.8 : 0.35), mid = (inner + outer) / 2, half = Math.max(0.002, (outer - inner) / 2 * nose), tilt = 0.004 * smooth(0.13, 0.21, x), row: [number, number][] = [[mid, 0], [mid + half - 0.001, 0], [mid + half + 0.0025, SOLE * 0.5], [mid + half + 0.0025, SOLE]];
      for (let j = 0; j <= DOME - 1; j += 1) { const a = Math.PI * j / (DOME - 1), u = Math.cos(a), v = Math.sin(a); row.push([mid + half * Math.sign(u) * Math.abs(u) ** 0.72, SOLE + 0.001 + (top - SOLE) * v ** 0.8]); }
      row.push([mid - half - 0.0025, SOLE], [mid - half - 0.0025, SOLE * 0.5], [mid - half + 0.001, 0]);
      const w = Math.round(255 * smooth(0.095, 0.135, x));
      row.forEach(([t, y]) => { const n = x + (y > 0.03 ? 0.004 * smooth(0.02, -0.06, x) : 0); pos.push(k * (ankle[0] + n * s + t * c), y + tilt, ankle[2] + n * c - t * s); extra.push(0.55 + 0.45 * smooth(0, 0.05, y), 0, x, t - mid); bones.push(foot, toe, foot, foot); weights.push(255 - w, w, 0, 0); });
      if (i === 0 || i === ROWS) { const c = pos.length / 3, from = c - ring; for (let r = 0; r < 3; r += 1) { let sum = 0; for (let j = 0; j < ring; j += 1) sum += pos[(from + j) * 3 + r]; ends.push(sum / ring); } }
      if (i) for (let j = 0; j < ring; j += 1) { const a = first + i * ring + j, b = first + i * ring + (j + 1) % ring, d = a - ring, e = b - ring; if (k > 0) f.push(a, d, b, b, d, e); else f.push(a, b, d, b, e, d); }
    }
    // The heel and the toe are closed with a point in the middle.
    [0, ROWS].forEach((i, n) => { const c = pos.length / 3, from = first + i * ring, x = n ? 0.212 : -0.064; pos.push(ends[n * 3], ends[n * 3 + 1], ends[n * 3 + 2]); extra.push(0.8, 0, x, 0); bones.push(foot, toe, foot, foot); weights.push(n ? 0 : 255, n ? 255 : 0, 0, 0); for (let j = 0; j < ring; j += 1) { const a = from + j, b = from + (j + 1) % ring; if ((k > 0) === (n === 1)) f.push(c, a, b); else f.push(c, b, a); } });
  }
  const p = Float32Array.from(pos), indices = Uint32Array.from(f), nor = normals(p, indices);
  return { count: p.length / 3, pos: p, nor, base: p, extra: Float32Array.from(extra), bones: Uint8Array.from(bones), weights: Uint8Array.from(weights), indices };
}

/**
 * Hair that falls straight to the jaw or the collar. It follows the skull with some body to it, then hangs, and opens at the
 * forehead. Made as its own surface, all of it carried by the head.
 */
function locks(fig: Figure, at: Place[], cut: Cut): Skin | null {
  const falls = cut.hair.falls; if (!falls) return null;
  const C = [0, 1.605, 0.03], AZ = 120, EL = 30, skull = new Float32Array((AZ + 1) * (EL + 1)), head = fig.joints.indexOf('head');
  for (let v = 0; v < fig.count; v += 1) {
    if (at[v].head < 0.6) continue; const x = fig.base[v * 3] - C[0], y = fig.base[v * 3 + 1] - C[1], z = fig.base[v * 3 + 2] - C[2], flat = Math.hypot(x, z), r = Math.hypot(flat, y), el = Math.atan2(y, flat); if (el < -0.12) continue;
    const a = Math.round((Math.atan2(x, z) / Math.PI * 0.5 + 0.5) * AZ), e = Math.round(Math.max(0, el) / (Math.PI / 2) * EL);
    for (let i = -2; i <= 2; i += 1) for (let j = -1; j <= 1; j += 1) { const q = Math.min(EL, Math.max(0, e + j)) * (AZ + 1) + ((a + i + AZ) % AZ); skull[q] = Math.max(skull[q], r); }
  }
  for (let e = 0; e <= EL; e += 1) { for (let a = 0; a < AZ; a += 1) if (!skull[e * (AZ + 1) + a]) skull[e * (AZ + 1) + a] = 0.085; }
  for (let pass = 0; pass < 14; pass += 1) { const was = skull.slice(); for (let e = 0; e <= EL; e += 1) for (let a = 0; a < AZ; a += 1) { const g = (i: number, j: number) => was[Math.min(EL, Math.max(0, e + j)) * (AZ + 1) + ((a + i + AZ) % AZ)]; skull[e * (AZ + 1) + a] = (2 * g(0, 0) + g(1, 0) + g(-1, 0) + g(0, 1) + g(0, -1)) / 6; } }
  const top = Array.from({ length: AZ }, (_, a) => skull[EL * (AZ + 1) + a]).reduce((n, r) => n + r, 0) / AZ;
  const radius = (a: number, el: number) => { const f = Math.min(EL - 0.001, Math.max(0, el / (Math.PI / 2) * EL)), i = Math.floor(f), t = f - i, r = (e: number) => (e === EL ? top : skull[e * (AZ + 1) + (a % AZ)]); return r(i) * (1 - t) + r(i + 1) * t; };
  const ROWS = 44, pos: number[] = [], base: number[] = [], extra: number[] = [], f: number[] = [];
  for (let a = 0; a <= AZ; a += 1) {
    // Counted from the middle of the forehead. The parting lies a little to one side.
    const az = (a % AZ / AZ - 0.5) * 2 * Math.PI, off = Math.abs(az), open = 1 - smooth(0.85, 1.5, off), brow = 1.66 + cut.hair.line - 0.075 * Math.min(1.35, Math.abs((az - 0.42) / 1.05) ** 1.5), end = falls + (brow - falls) * open - 0.012 * smooth(1.6, 3.1, off);
    const full = cut.hair.side * smooth(0.4, 1.2, off) + 0.007, elEnd = end > C[1] ? Math.asin(Math.min(0.99, (end - C[1]) / 0.118)) : 0, drop = Math.max(0, C[1] - end), arc = (Math.PI / 2 - elEnd) * 0.1, whole = arc + drop;
    for (let r = 0; r <= ROWS; r += 1) {
      const s = r / ROWS * whole, el = s < arc ? Math.PI / 2 - s / 0.1 : 0, hang = Math.max(0, s - arc), k = drop ? hang / drop : 0, edge = smooth(whole, whole - 0.02, s);
      const lock = 0.0016 * Math.sin(17 * az + 2 * Math.sin(6 * az)) * smooth(0.02, 0.09, s) + 0.0009 * Math.sin(40 * az), body = (cut.hair.top * smooth(0.2, 1.3, el) + full * (1 - smooth(0.5, 1.4, el)) + lock) * (0.35 + 0.65 * edge) + 0.005 * open * smooth(1.35, 0.8, el);
      const part = 0.0035 * Math.exp(-(((Math.sin(az) * Math.cos(el) * 0.1 - 0.026) / 0.004) ** 2)) * smooth(0.5, 0.9, el) * smooth(1.42, 1.2, el) * (Math.cos(az) > -0.3 ? 1 : 0), R = radius(a, el) + body - part, flat = R * Math.cos(el) * (1 + 0.05 * Math.sin(Math.PI * Math.min(1, k * 1.1))) - 0.016 * k * k;
      pos.push(C[0] + Math.sin(az) * flat, C[1] + R * Math.sin(el) - hang, C[2] + Math.cos(az) * flat); base.push(az * 0.1, s, 0); extra.push(0.62 + 0.38 * smooth(1, 0.4, k), 0, whole - s, 1 - smooth(0, 0.25, open));
      if (a && r) { const p = a * (ROWS + 1) + r, q = p - ROWS - 1; f.push(p, q - 1, q, p, p - 1, q - 1); }
    }
  }
  const count = pos.length / 3, p = Float32Array.from(pos), indices = Uint32Array.from(f), nor = normals(p, indices);
  // Both ends of each ring are the same place, and the crown is one point.
  for (let r = 0; r <= ROWS; r += 1) { const i = r * 3, j = (AZ * (ROWS + 1) + r) * 3; for (let k = 0; k < 3; k += 1) nor[i + k] = nor[j + k] = nor[i + k] + nor[j + k]; }
  for (let a = 0; a <= AZ; a += 1) nor.set([0, 1, 0], a * (ROWS + 1) * 3);
  const bones = new Uint8Array(count * 4).fill(head), weights = new Uint8Array(count * 4); for (let v = 0; v < count; v += 1) weights[v * 4] = 255;
  return { count, pos: p, nor, base: Float32Array.from(base), extra: Float32Array.from(extra), bones, weights, indices };
}

/**
 * Below 0 inside the hair, in metres: low at the nape, over the ear, a short sideburn, then up to a forehead that is a
 * little higher at the temples. The shader draws the same line.
 */
export const hairline = (line: number) => (x: number, y: number, z: number): number => {
  const side = (z - 0.037) / 0.008, corner = (Math.abs(x) - 0.047) / 0.017;
  return 1.503 + 0.1 * smooth(-0.045, -0.012, z) - 0.028 * Math.exp(-side * side) + (0.046 + line) * smooth(0.043, 0.085, z) + (0.012 + line) * Math.exp(-corner * corner) * smooth(0.05, 0.085, z) - y;
};
export const HAIR_GLSL = 'float hairAt(vec3 p){ float s=(p.z-.037)/.008, c=(abs(p.x)-.047)/.017; return 1.503+.1*ramp(-.045,-.012,p.z)-.028*exp(-s*s)+(.046+uLine)*ramp(.043,.085,p.z)+(.012+uLine)*exp(-c*c)*ramp(.05,.085,p.z)-p.y; }';

/** An everyday build: slimmer arms and shoulders about the same bones, and lips that meet. */
function everyday(raw: Figure, cut: Cut): Figure {
  const base = raw.base.slice(), at = places(raw), [a, b, c] = ['humL', 'ulnaL', 'handL'].map((n) => raw.bind[raw.joints.indexOf(n)]);
  for (let v = 0; v < raw.count; v += 1) {
    const o = v * 3, x = Math.abs(base[o]), y = base[o + 1], z = base[o + 2], d = at[v].down, share = smooth(0.25, 0.85, at[v].arm) * smooth(1.92, 1.7, d);
    if (share > 0) { const [p, q] = d < 1 ? [a, b] : [b, c], t = Math.max(0, d < 1 ? d : d - 1), k = 1 + (cut.arms - 1) * share, m = [0, 1, 2].map((i) => p[i] + (q[i] - p[i]) * t); base[o] = Math.sign(base[o]) * (m[0] + (x - m[0]) * k); base[o + 1] = m[1] + (y - m[1]) * k; base[o + 2] = m[2] + (z - m[2]) * k; }
    if (y > 1.38 && at[v].arm < 0.3) {
      // A finer jaw, nose and neck, each fading out before it meets what is left as it was.
      const thin = 1 - cut.face, jaw = smooth(1.575, 1.53, y) * smooth(1.45, 1.49, y) * smooth(0.0, 0.06, z), nose = smooth(0.026, 0.012, x) * smooth(0.135, 0.15, z) * smooth(1.52, 1.535, y) * smooth(1.6, 1.57, y), neck = smooth(1.5, 1.47, y) * smooth(1.385, 1.43, y);
      base[o] *= 1 - thin * Math.max(jaw, 1.2 * nose, 1.25 * neck); base[o + 2] = z - (z - 0.02) * thin * neck * 0.8 - thin * 0.05 * jaw * smooth(0.12, 0.16, z);
    }
    if (cut.narrow && x > 0.08 && y > 1.1 && d < 1) base[o] -= Math.sign(base[o]) * cut.narrow * smooth(0.08, 0.17, x) * smooth(1.18, 1.3, y) * smooth(0.95, 0.35, at[v].arm > 0.5 ? d : 0);
    if (z > 0.115 && x < 0.028) { const lip = y - 1.5052, near = Math.exp(-((lip / 0.008) ** 2)) * smooth(0.028, 0.018, x); base[o + 1] -= Math.sign(lip) * Math.min(Math.abs(lip), 0.0016) * near; }
    // At rest the corners of the mouth are level with its middle, or a little above.
    if (z > 0.08 && y > 1.47 && y < 1.54) base[o + 1] += 0.0014 * Math.exp(-(((x - 0.026) / 0.008) ** 2) - ((y - 1.504) / 0.01) ** 2);
  }
  return { ...raw, base };
}

/** Lets a tap or a scroll through between two pieces of work. */
const breathe = () => new Promise<void>((go) => { setTimeout(go, 0); });
export async function dress(raw: Figure, cut: Cut): Promise<Dressed> {
  const fig = everyday(raw, cut);
  const at = places(fig), { base, count, indices } = fig, shirtAt = shirtSeam(cut), trousersAt = trouserSeam(cut);
  // The hem of the trousers goes with the shin and not with the foot.
  const rename = (n: string) => n.replace(/^(foot|toe)/, 'tib').replace(/^(th[ABC]|[imrl]\d)(?=[LR]$)/, 'hand');
  await breathe();
  const drape = (x: number, y: number, z: number) => Math.sin(x * 78 + 3 * Math.sin(y * 8)) * Math.cos(z * 66 + 3 * Math.sin(y * 7 + 1));
  const body = cutOut(fig, at, shirtAt), shirt = sew(fig, body, (x, y, z, v, n) => {
    // Close at the collar, so no gap shows beside the neck.
    const collar = smooth(0, 0.05, 1.424 - 0.42 * z + 0.25 * Math.max(0, Math.abs(x) - 0.05) - y);
    if (body.arm[v] > 0.5) { const cuff = smooth(0.09, 0, body.edge[v]), long = cut.sleeve > 1; return 0.004 + 0.007 * collar + (long ? 0.006 * smooth(0.3, 0.9, body.down[v]) - 0.006 * cuff * smooth(1.6, 1.8, body.down[v]) : 0.012 * smooth(0.1, cut.sleeve, body.down[v])); }
    // Cloth hangs from the chest and the shoulder blades, so there is more room below them than on them.
    const low = smooth(1.24, 1.02, y), front = Math.max(0, n[2]), back = Math.max(0, -n[2]);
    return 0.003 + 0.006 * collar + low * (0.012 + 0.012 * front + 0.018 * back) + 0.006 * smooth(0.98, 0.86, y) + cut.middle * (0.45 + 0.75 * front) * smooth(1.22, 1.02, y) * smooth(0.8, 0.98, y);
  }, (x, y, z) => 0.0016 * smooth(1.15, 0.9, y) * drape(x, y, z), rename);
  await breathe();
  // A straight leg: cloth falls from the thigh and the calf rather than following them.
  const [hip, knee, ankle] = ['femL', 'tibL', 'footL'].map((n) => fig.bind[fig.joints.indexOf(n)]);
  const middle = (y: number): [number, number] => { const [a, b] = y > knee[1] ? [hip, knee] : [knee, ankle], t = Math.min(1.1, Math.max(0, (a[1] - y) / (a[1] - b[1]))); return [a[0] + (b[0] - a[0]) * t, a[2] + (b[2] - a[2]) * t]; };
  const legs = cutOut(fig, at, trousersAt), trousers = sew(fig, legs, (x, y, z, _v, n) => {
    const [mx, mz] = middle(y), r = Math.hypot(Math.abs(x) - mx, z - mz), tube = 0.066 + 0.024 * smooth(0.12, 0.72, y), shin = smooth(0.74, 0.55, y);
    return Math.max(0.007 + 0.005 * smooth(0.98, 0.8, y) + 0.004 * shin, Math.min(0.036, (tube - r) * shin)) + 0.5 * cut.middle * smooth(0.84, 0.95, y) * Math.max(0, n[2]);
  }, (x, y, z) => 0.0011 * drape(x, y, z) + 0.0016 * smooth(0.24, 0.1, y) * Math.sin(y * 120 + 2 * Math.sin(z * 24 + x * 9)), rename);
  await breathe();
  // The body: hair, and skin wherever no cloth lies well over it.
  const up = normals(base, indices), pos = base.slice(), extra = new Float32Array(count * 4), inHair = hairline(cut.hair.line);
  for (let v = 0; v < count; v += 1) {
    const o = v * 3, x = base[o], y = base[o + 1], z = base[o + 2], deep = -inHair(x, y, z), hair = at[v].head > 0.5 ? smooth(-0.003, 0.03, deep) : 0;
    const thick = cut.hair.falls ? 0.001 : cut.hair.side + (cut.hair.top - cut.hair.side) * smooth(1.615, 1.67, y), lock = Math.sin(x * 96 + 2 * Math.sin(z * 40)) * Math.sin(z * 58 + y * 30);
    const raise = fig.height[v] * 0.35 + hair * thick * (1 + 0.1 * lock);
    for (let k = 0; k < 3; k += 1) pos[o + k] += up[o + k] * raise;
    extra.set([fig.ao[v], at[v].arm, at[v].head, hair], v * 4);
  }
  const under = new Uint8Array(count), kept: number[] = [];
  for (let v = 0; v < count; v += 1) { const x = base[v * 3], y = base[v * 3 + 1], z = base[v * 3 + 2]; under[v] = shirtAt(x, y, z, at[v]) < (at[v].arm > 0.3 && cut.sleeve < 1 ? -0.055 : -0.024) || trousersAt(x, y, z, at[v]) < -0.045 || (at[v].arm < 0.5 && y < IN_SHOE) ? 1 : 0; }
  for (let i = 0; i < indices.length; i += 3) if (!(under[indices[i]] && under[indices[i + 1]] && under[indices[i + 2]])) kept.push(indices[i], indices[i + 1], indices[i + 2]);
  await breathe();
  return { body: { count, pos, nor: normals(pos, indices), base, extra, bones: fig.bones, weights: fig.weights, indices: Uint32Array.from(kept) }, shirt, trousers, shoes: shoes(fig), locks: locks(fig, at, cut) };
}
