// Raises the muscles on the figure by as much as a build asks for, and fits the clothes, the shoes and the hair.
// Adapted from the shared figure study.
import type { Figure } from './asset';

export type Shape = { /** 1 is the baked definition. Less is softer, more is more athletic. */ definition: number; /** Adds or removes muscle size. 0 is the scanned man, 2 is a strength athlete. */ mass: number };
export type Surface = {
  pos: Float32Array; nor: Float32Array; bones: Uint8Array; weights: Uint8Array; indices: Uint32Array;
  /** Contact shade, how far inside the hairline or how far from the nearest hem in metres, share of arm, share of head. */ extra: Float32Array;
  /** What each point belongs to: see `PART`. */ part: Uint8Array;
};
/** The skin also carries the hair and the socks. The shirt, the trousers and the shoes are pieces of their own. */
export const PART = { skin: 0, shirt: 1, trousers: 2, shoe: 3 };
/** The middle of the left eyeball. */
export const EYE = [0.0329, 1.5780, 0.1218];

/** The upper trapezius between neck and shoulder swells when the shoulder rises: where, how wide, by what share of the rise, and from what rise on. In metres. */
export const SWELL = { at: [0.138, 1.405, 0.0], size: [0.052, 0.06, 0.065], share: 0.26, from: 0.015 };
/** Which way and how far it swells now. `row` holds a turn and a place for every bone. */
export function swell(row: ArrayLike<number>, bind: readonly number[][], names: readonly string[], side: string): number[] {
  const t = names.indexOf('thorax') * 7, c = names.indexOf('clav' + side), s = names.indexOf('scap' + side), [x, y, z, w] = [row[t], row[t + 1], row[t + 2], row[t + 3]];
  const up = [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)], rise = up.reduce((n, u, k) => n + u * (row[s * 7 + 4 + k] - row[c * 7 + 4 + k]), 0) - (bind[s][1] - bind[c][1]);
  return up.map((u) => u * SWELL.share * Math.max(0, rise - SWELL.from));
}
/** How much of the swell a point of the figure takes: 1 in the middle, fading to nothing. The shader works out the same. */
export const swellAt = (x: number, y: number, z: number): number => Math.exp(-[Math.abs(x), y, z].reduce((n, p, k) => n + ((p - SWELL.at[k]) / SWELL.size[k]) ** 2, 0));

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

/** How much each group grows, in millimetres, on the way from 0 to 1. */
const GROWTH: Record<string, number> = { pecs: 13, deltFront: 12, deltSide: 13, deltRear: 11, biceps: 11, triceps: 11, forearm: 6, lats: 13, cuff: 8, trapUpper: 12, trapMid: 9, trapLower: 7, erectors: 7, serratus: 4, abs: 2, obliques: 1, neck: 6, gluteMax: 7, gluteMed: 5, quads: 14, hams: 11, adductors: 5, sartorius: 9, calves: 9, shin: 4 };

/** Growth at every point, blended across borders so that a bigger body is still one smooth body. Where skin already lies against skin, as in the armpit, there is no room to grow. */
function growth(fig: Figure): Float32Array {
  const f = fig.indices, per = fig.labels.map((l) => (GROWTH[l.group] ?? 0) / 1000), n = new Float32Array(fig.count);
  for (let i = 0; i < f.length; i += 1) n[f[i]] += 2;
  let g: Float32Array = Float32Array.from(fig.label, (l) => per[l]), next = new Float32Array(fig.count);
  for (let pass = 0; pass < 18; pass += 1) {
    if (pass === 10) for (let v = 0; v < fig.count; v += 1) g[v] *= Math.min(1, Math.max(0, fig.ao[v] * 1.6 - 0.2));
    next.fill(0);
    for (let i = 0; i < f.length; i += 3) { const a = f[i], b = f[i + 1], c = f[i + 2]; next[a] += g[b] + g[c]; next[b] += g[a] + g[c]; next[c] += g[a] + g[b]; }
    for (let v = 0; v < fig.count; v += 1) next[v] /= n[v] || 1;
    [g, next] = [next, g as Float32Array<ArrayBuffer>];
  }
  return g;
}

/** Raises the skin. A sliver of a triangle that lies turned over would show as a black speck, so its corners slide to the middle of the points around them. */
function lift(fig: Figure, raise: Float32Array): Float32Array {
  const { base, indices: f } = fig, up = normals(base, f), pos = new Float32Array(base.length);
  for (let v = 0, o = 0; v < raise.length; v += 1, o += 3) { pos[o] = base[o] + up[o] * raise[v]; pos[o + 1] = base[o + 1] + up[o + 1] * raise[v]; pos[o + 2] = base[o + 2] + up[o + 2] * raise[v]; }
  const turned = (i: number) => { const a = f[i] * 3, b = f[i + 1] * 3, c = f[i + 2] * 3; let d = 0; for (let k = 0; k < 3; k += 1) { const m = (k + 1) % 3, n = (k + 2) % 3; d += ((pos[b + m] - pos[a + m]) * (pos[c + n] - pos[a + n]) - (pos[b + n] - pos[a + n]) * (pos[c + m] - pos[a + m])) * (up[a + k] + up[b + k] + up[c + k]); } return d <= 0; };
  for (let pass = 0; pass < 40; pass += 1) {
    const over = new Map<number, number[]>();
    for (let i = 0; i < f.length; i += 3) if (turned(i)) for (let k = 0; k < 3; k += 1) over.set(f[i + k], [0, 0, 0, 0]);
    if (!over.size) break;
    // Corners that will not settle go back towards the plain skin, where nothing is folded.
    if (pass >= 20) { for (const v of over.keys()) for (let k = 0; k < 3; k += 1) pos[v * 3 + k] = (pos[v * 3 + k] + base[v * 3 + k]) / 2; continue; }
    for (let i = 0; i < f.length; i += 1) { const sum = over.get(f[i]); if (sum) for (const j of [i - (i % 3) + ((i + 1) % 3), i - (i % 3) + ((i + 2) % 3)]) { for (let k = 0; k < 3; k += 1) sum[k] += pos[f[j] * 3 + k]; sum[3] += 1; } }
    for (const [v, sum] of over) for (let k = 0; k < 3; k += 1) pos[v * 3 + k] = sum[k] / sum[3];
  }
  return pos;
}

/** The triangles whose corners all pass. */
function among(f: Uint32Array, use: (v: number) => boolean): Uint32Array {
  const out: number[] = []; for (let i = 0; i < f.length; i += 3) if (use(f[i]) && use(f[i + 1]) && use(f[i + 2])) out.push(f[i], f[i + 1], f[i + 2]); return Uint32Array.from(out);
}
/** Lays flat what still lies turned over among these triangles, by the light that will fall on them: its corners slide to the middle of the points around them. */
function smooth(pos: Float32Array, f: Uint32Array): void {
  for (let pass = 0; pass < 60; pass += 1) {
    const n = normals(pos, f), over = new Map<number, number[]>();
    for (let i = 0; i < f.length; i += 3) {
      const a = f[i] * 3, b = f[i + 1] * 3, c = f[i + 2] * 3; let d = 0;
      for (let k = 0; k < 3; k += 1) { const m = (k + 1) % 3, l = (k + 2) % 3; d += ((pos[b + m] - pos[a + m]) * (pos[c + l] - pos[a + l]) - (pos[b + l] - pos[a + l]) * (pos[c + m] - pos[a + m])) * (n[a + k] + n[b + k] + n[c + k]); }
      if (d <= 0) for (let k = 0; k < 3; k += 1) over.set(f[i + k], [0, 0, 0, 0]);
    }
    if (!over.size) return;
    // One that stays gets room from the triangles around it.
    if (pass >= 3) { const stuck = new Set(over.keys()); for (let i = 0; i < f.length; i += 3) if (stuck.has(f[i]) || stuck.has(f[i + 1]) || stuck.has(f[i + 2])) for (let k = 0; k < 3; k += 1) if (!over.has(f[i + k])) over.set(f[i + k], [0, 0, 0, 0]); }
    for (let i = 0; i < f.length; i += 1) { const sum = over.get(f[i]); if (sum) for (const j of [i - (i % 3) + ((i + 1) % 3), i - (i % 3) + ((i + 2) % 3)]) { for (let k = 0; k < 3; k += 1) sum[k] += pos[f[j] * 3 + k]; sum[3] += 1; } }
    for (const [v, sum] of over) for (let k = 0; k < 3; k += 1) pos[v * 3 + k] += (sum[k] / sum[3] - pos[v * 3 + k]) * 0.7;
  }
}

/** Height of the sole of a shoe. */
export const SOLE = 0.021;
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const step01 = (a: number, b: number, x: number) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/** Where the clothes end on the body standing still, in metres above the floor, and how far down the upper arm a sleeve comes. */
const SHIRT_HEM = 0.862, SLEEVE = 0.66, TROUSER_WAIST = 0.908, TROUSER_HEM = 0.086, CROTCH = 0.755;
/** Below 0 under the T-shirt: metres to its neckline, hem or sleeve end. `down` is the way along the upper arm, from 0 at the shoulder to 1 at the elbow. */
const neckAt = (x: number, y: number, z: number) => 0.7 * (y - 1.443 + 0.049 * step01(-0.01, 0.07, z)) - 0.7 * (Math.hypot(x, z - 0.012) - 0.068);
function shirtAt(x: number, y: number, z: number, arm: number, down: number, reach: number): number {
  const neck = neckAt(x, y, z);
  return Math.max(neck, arm > 0.5 ? (down - SLEEVE) * reach : SHIRT_HEM - y);
}
const trousersAt = (y: number, arm: number) => arm > 0.5 ? 1 : Math.max(y - TROUSER_WAIST, TROUSER_HEM - y);
/** Metres inside the hairline, below 0 outside it: forehead, temple, sideburn, round the ear and down to the nape. */
function hairAt(x: number, y: number, z: number): number {
  const ax = Math.abs(x), front = 1.652 - 0.35 * Math.max(0, ax - 0.03) + 6 * Math.max(0, 0.03 - ax) ** 2;
  // Front to back the edge steps down: forehead, a sideburn before the ear, over the ear, then the nape.
  const temple = front - 0.075 * step01(0.086, 0.052, z), ear = 1.592, nape = 1.512;
  const low = temple + (ear - temple) * step01(0.052, 0.045, z), edge = low + (nape - low) * step01(0.022, -0.004, z);
  return y - edge;
}

type Piece = { n: number; pos: Float32Array; weights: Uint8Array; bones: Uint8Array; extra: Float32Array; tris: Uint32Array };
/** A plain low shoe for each foot: sections from heel to toe, as wide and as high as the foot inside them. */
function shoes(fig: Figure, bones: readonly string[], ao: number): Piece {
  const K = 30, HALF = 15, M = HALF * 2, P: number[] = [], B: number[] = [], W: number[] = [], T: number[] = [], { base, count } = fig;
  for (const side of [1, -1]) {
    const S = side > 0 ? 'L' : 'R', foot = bones.indexOf('foot' + S), toe = bones.indexOf('toe' + S), F = fig.bind[foot], O = fig.bind[toe], l = Math.hypot(O[0] - F[0], O[2] - F[2]), a = [(O[0] - F[0]) / l, (O[2] - F[2]) / l];
    const local = (v: number) => { const x = base[v * 3] - F[0], z = base[v * 3 + 2] - F[2]; return [x * a[0] + z * a[1], x * a[1] - z * a[0]]; };
    const mine: number[] = []; let s0 = 9, s1 = -9;
    for (let v = 0; v < count; v += 1) if (base[v * 3 + 1] < 0.085 && base[v * 3] * side > 0 && Math.abs(base[v * 3] - F[0]) < 0.14) { mine.push(v); const [s] = local(v); s0 = Math.min(s0, s); s1 = Math.max(s1, s); }
    s0 -= 0.006; s1 += 0.009;
    let lo = new Float32Array(K).fill(9), hi = new Float32Array(K).fill(-9), top = new Float32Array(K);
    for (const v of mine) { const [s, w] = local(v), k = Math.round((s - s0) / (s1 - s0) * (K - 1)); for (const i of [k - 1, k, k + 1]) if (i >= 0 && i < K) { lo[i] = Math.min(lo[i], w); hi[i] = Math.max(hi[i], w); top[i] = Math.max(top[i], base[v * 3 + 1]); } }
    // The ends are round whatever the toes do, and the lines run smoothly from heel to toe.
    const mid = Array.from({ length: K }, (_, i) => (lo[i] + hi[i]) / 2), half = Array.from({ length: K }, (_, i) => (hi[i] - lo[i]) / 2 + 0.0045);
    const even = (q: number[], rounds: number) => { for (let n = 0; n < rounds; n += 1) { const was = q.slice(); for (let i = 0; i < K; i += 1) q[i] = (was[Math.max(0, i - 1)] + 2 * was[i] + was[Math.min(K - 1, i + 1)]) / 4; } };
    const tall = Array.from(top, (y, i) => { const s = s0 + (s1 - s0) * i / (K - 1); return Math.max(0.047, Math.min(y + 0.006, 0.079 - 0.10 * Math.max(0, s - 0.04))); });
    even(mid, 5); even(half, 3); even(tall, 4);
    const v0 = P.length / 3;
    for (let i = 0; i < K; i += 1) {
      const u = i / (K - 1), s = s0 + (s1 - s0) * u, end = Math.pow(1 - Math.pow(Math.abs(2 * u - 1), 7), 0.42), wide = half[i] * (0.12 + 0.88 * end), rise = SOLE + (tall[i] - SOLE) * (0.25 + 0.75 * Math.pow(end, 0.8)), bend = step01(l - 0.03, l + 0.025, s), lift = 0.006 * step01(0.8, 1, u);
      for (let k = 0; k < M; k += 1) {
        // Down one side of the sole, under it, up the other side and over the top.
        const t = k / M * 2 * Math.PI, c = Math.cos(t), n = Math.sin(t); let w: number, y: number;
        if (n < -0.001) { w = Math.sign(c) * Math.pow(Math.abs(c), 0.28); y = SOLE * (1 - Math.pow(-n, 0.35)); } else { w = Math.sign(c) * Math.pow(Math.abs(c), 0.72) * 0.965; y = SOLE + (rise - SOLE) * Math.pow(n, 0.86); }
        const across = mid[i] + w * wide;
        P.push(F[0] + a[0] * s + a[1] * across, y + lift, F[2] + a[1] * s - a[0] * across); B.push(foot, toe, 0, 0); W.push(255 - Math.round(bend * 255), Math.round(bend * 255), 0, 0);
        if (i < K - 1) { const o = v0 + i * M, p = o + k, q = o + (k + 1) % M; T.push(p, q, p + M, q, q + M, p + M); }
      }
    }
    for (const i of [0, K - 1]) { const o = v0 + i * M, c = P.length / 3; for (let r = 0; r < 3; r += 1) { let m = 0; for (let k = 0; k < M; k += 1) m += P[(o + k) * 3 + r]; P.push(m / M); } for (let k = 0; k < 4; k += 1) { B.push(B[o * 4 + k]); W.push(W[o * 4 + k]); } for (let k = 0; k < M; k += 1) { const p = o + k, q = o + (k + 1) % M; if (i) T.push(c, p, q); else T.push(c, q, p); } }
  }
  const n = P.length / 3, extra = new Float32Array(n * 4); for (let v = 0; v < n; v += 1) extra[v * 4] = ao;
  return { n, pos: Float32Array.from(P), bones: Uint8Array.from(B), weights: Uint8Array.from(W), extra, tris: Uint32Array.from(T) };
}

/** A piece of cloth cut from the body's own surface, so it bends with the body. Its edges are cut clean along the hem. */
type Cloth = Piece & { /** Pairs of neighbours along the hems. */ rim: number[] };
function cut(fig: Figure, pos: Float32Array, extra: Float32Array, at: Float32Array, leave: (v: number) => boolean): Cloth {
  const f = fig.indices, room = fig.count, P = new Float32Array(room * 3), X = new Float32Array(room * 4), B = new Uint8Array(room * 4), W = new Uint8Array(room * 4), T = new Uint32Array(f.length), rim: number[] = [], own = new Int32Array(room).fill(-1), split = new Map<number, number>(); let n = 0, m = 0;
  const point = (v: number) => {
    if (own[v] < 0) {
      for (let k = 0; k < 3; k += 1) P[n * 3 + k] = pos[v * 3 + k];
      for (let k = 0; k < 4; k += 1) { B[n * 4 + k] = fig.bones[v * 4 + k]; W[n * 4 + k] = fig.weights[v * 4 + k]; }
      X[n * 4] = extra[v * 4]; X[n * 4 + 1] = at[v]; X[n * 4 + 2] = extra[v * 4 + 2]; own[v] = n; n += 1;
    }
    return own[v];
  };
  const between = (a: number, b: number) => {
    const key = a < b ? a * room + b : b * room + a, hit = split.get(key); if (hit !== undefined) return hit;
    const t = at[a] / (at[a] - at[b]), near = t < 0.5 ? a : b, id = n; split.set(key, id); n += 1;
    for (let k = 0; k < 3; k += 1) P[id * 3 + k] = pos[a * 3 + k] * (1 - t) + pos[b * 3 + k] * t;
    X[id * 4] = extra[a * 4] * (1 - t) + extra[b * 4] * t; X[id * 4 + 2] = extra[a * 4 + 2] * (1 - t) + extra[b * 4 + 2] * t;
    for (let k = 0; k < 4; k += 1) { B[id * 4 + k] = fig.bones[near * 4 + k]; W[id * 4 + k] = fig.weights[near * 4 + k]; }
    return id;
  };
  const face = (a: number, b: number, c: number) => { T[m] = a; T[m + 1] = b; T[m + 2] = c; m += 3; };
  for (let i = 0; i < f.length; i += 3) {
    const x = f[i], y = f[i + 1], z = f[i + 2], inside = (at[x] < 0 ? 1 : 0) + (at[y] < 0 ? 1 : 0) + (at[z] < 0 ? 1 : 0);
    if (!inside || (leave(x) && leave(y) && leave(z))) continue;
    if (inside === 3) { face(point(x), point(y), point(z)); continue; }
    // Turn the triangle so that its odd corner comes first, then keep the part that lies inside.
    const one = inside === 1, [a, b, c] = (at[x] < 0) === one ? [x, y, z] : (at[y] < 0) === one ? [y, z, x] : [z, x, y], p = between(a, b), q = between(a, c);
    if (one) face(point(a), p, q); else { const u = point(b), w = point(c); face(p, u, w); face(p, w, q); }
    rim.push(p, q);
  }
  return { n, pos: P.slice(0, n * 3), extra: X.slice(0, n * 4), bones: B.slice(0, n * 4), weights: W.slice(0, n * 4), tris: T.slice(0, m), rim };
}

/** How far cloth hangs from a line down the middle of the body or a limb. It keeps the width it has higher up, so it hangs instead of clinging, and is never wider than `loose` beyond the body. */
function hang(c: Cloth, axis: (y: number, side: number) => readonly [number, number, number], along: (v: number) => number, use: (v: number) => number, from: number, to: number, ease: number, narrow: number, loose: number, sides: boolean): void {
  const A = 48, R = 40, step = (to - from) / (R - 1), polar = (v: number, s: number) => { const [cx, cy, cz] = axis(s, c.pos[v * 3] > 0 ? 1 : -1); return [c.pos[v * 3] - cx, c.pos[v * 3 + 1] - cy, c.pos[v * 3 + 2] - cz]; };
  for (const side of sides ? [1, -1] : [0]) {
    let wide = new Float32Array(A * R);
    const mine = (v: number) => (side ? c.pos[v * 3] * side > 0 : true) && use(v) > 0;
    const place = (v: number) => { const s = along(v), [dx, , dz] = polar(v, s); return { s, r: Math.hypot(dx, dz), a: (Math.atan2(dz, dx) / (2 * Math.PI) + 1) * A, row: (s - from) / step }; };
    const list: number[] = []; for (let v = 0; v < c.n; v += 1) if (mine(v)) list.push(v);
    for (const v of list) { const { r, a, row } = place(v), i = Math.round(row); if (i < 0 || i >= R) continue; const o = i * A + Math.round(a) % A; wide[o] = Math.max(wide[o], r); }
    for (let i = 0; i < R; i += 1) for (let pass = 0; pass < 8; pass += 1) for (let a = 0; a < A; a += 1) if (!wide[i * A + a]) wide[i * A + a] = Math.max(wide[i * A + (a + 1) % A], wide[i * A + (a + A - 1) % A]) || (i ? wide[(i - 1) * A + a] : 0);
    const body = wide.slice();
    for (let i = 0; i < R; i += 1) for (let a = 0; a < A; a += 1) { const own = body[i * A + a]; wide[i * A + a] = Math.min(own + loose, Math.max(own + ease, i ? wide[(i - 1) * A + a] - narrow * Math.abs(step) : 0)); }
    for (let pass = 0; pass < 4; pass += 1) { const was = wide; wide = was.slice(); for (let i = 0; i < R; i += 1) for (let a = 0; a < A; a += 1) wide[i * A + a] = (was[i * A + a] * 2 + was[i * A + (a + 1) % A] + was[i * A + (a + A - 1) % A] + was[Math.max(0, i - 1) * A + a] + was[Math.min(R - 1, i + 1) * A + a]) / 6; }
    for (const v of list) {
      const { s, r, a, row } = place(v), i = Math.min(R - 1.001, Math.max(0, row)), y = Math.floor(i), fy = i - y, x = Math.floor(a), fx = a - x, get = (yy: number, xx: number) => wide[yy * A + xx % A];
      const goal = (get(y, x) * (1 - fx) + get(y, x + 1) * fx) * (1 - fy) + (get(y + 1, x) * (1 - fx) + get(y + 1, x + 1) * fx) * fy, k = use(v) * Math.max(0, goal / Math.max(0.02, r) - 1), [dx, , dz] = polar(v, s);
      c.pos[v * 3] += dx * k; c.pos[v * 3 + 2] += dz * k;
    }
  }
}

/** Every pair of neighbours once. A pair inside the cloth is met twice, once each way round; pairs along a hem are in `rim`. */
function pairs(c: Cloth): Uint32Array {
  const { tris } = c, out = new Uint32Array(tris.length * 2); let n = 0;
  for (let i = 0; i < tris.length; i += 3) for (let k = 0; k < 3; k += 1) { const a = tris[i + k], b = tris[i + (k + 1) % 3]; if (a < b) { out[n] = a; out[n + 1] = b; n += 2; } }
  return out.subarray(0, n);
}
/** Draws the cloth taut over hollows, such as between the shoulder blades, and keeps it clear of the skin. */
function settle(c: Cloth, near: Uint32Array, skin: Float32Array, up: Float32Array, clear: (v: number) => number, most: (v: number) => number, passes: number): void {
  const { n, pos, rim } = c, sum = new Float32Array(n * 3), count = new Float32Array(n), gap = new Float32Array(n), far = new Float32Array(n);
  for (const v of near) count[v] += 1;
  for (const v of rim) count[v] = 0;
  for (const v of rim) count[v] += 1;
  for (let v = 0; v < n; v += 1) { gap[v] = clear(v); far[v] = most(v); }
  for (let pass = 0; pass < passes; pass += 1) {
    sum.fill(0);
    for (let i = 0; i < near.length; i += 2) { const a = near[i] * 3, b = near[i + 1] * 3; sum[a] += pos[b]; sum[a + 1] += pos[b + 1]; sum[a + 2] += pos[b + 2]; sum[b] += pos[a]; sum[b + 1] += pos[a + 1]; sum[b + 2] += pos[a + 2]; }
    // A hem only follows itself, or it would creep up the body.
    for (let i = 0; i < rim.length; i += 1) { const o = rim[i] * 3; sum[o] = sum[o + 1] = sum[o + 2] = 0; }
    for (let i = 0; i < rim.length; i += 2) { const a = rim[i] * 3, b = rim[i + 1] * 3; for (let k = 0; k < 3; k += 1) { sum[a + k] += pos[b + k]; sum[b + k] += pos[a + k]; } }
    for (let v = 0, o = 0; v < n; v += 1, o += 3) {
      const m = count[v]; if (!m) continue;
      const x = pos[o] + (sum[o] / m - pos[o]) * 0.95, y = pos[o + 1] + (sum[o + 1] / m - pos[o + 1]) * 0.95, z = pos[o + 2] + (sum[o + 2] / m - pos[o + 2]) * 0.95, high = (x - skin[o]) * up[o] + (y - skin[o + 1]) * up[o + 1] + (z - skin[o + 2]) * up[o + 2], back = high < gap[v] ? gap[v] - high : high > far[v] ? far[v] - high : 0;
      pos[o] = x + up[o] * back; pos[o + 1] = y + up[o + 1] * back; pos[o + 2] = z + up[o + 2] * back;
    }
  }
}
/** Evens the cloth out where it is slack, so no crease stays there to open or fold over when it moves. */
function relax(c: Cloth, near: Uint32Array, slack: Float32Array, passes: number): void {
  const { n, pos } = c, sum = new Float32Array(n * 4), links = near.filter((_, i) => slack[near[i & ~1]] > 0 || slack[near[i | 1]] > 0);
  for (let pass = 0; pass < passes; pass += 1) {
    sum.fill(0);
    for (let i = 0; i < links.length; i += 2) { const a = links[i], b = links[i + 1]; for (let k = 0; k < 3; k += 1) { sum[a * 4 + k] += pos[b * 3 + k]; sum[b * 4 + k] += pos[a * 3 + k]; } sum[a * 4 + 3] += 1; sum[b * 4 + 3] += 1; }
    for (let v = 0; v < n; v += 1) if (slack[v] && sum[v * 4 + 3]) for (let k = 0; k < 3; k += 1) pos[v * 3 + k] += (sum[v * 4 + k] / sum[v * 4 + 3] - pos[v * 3 + k]) * slack[v] * 0.8;
  }
}
/** Under the arm a sleeve turns with the body and the arm in equal parts, so the cloth spreads there instead of creasing. */
function ease(c: Cloth, near: Uint32Array, use: (v: number) => number, bones: number, passes: number): void {
  const id = new Int32Array(c.n).fill(-1), own: number[] = [], links: number[] = [];
  for (let v = 0; v < c.n; v += 1) if (use(v) > 0) { id[v] = own.length; own.push(v); }
  for (let i = 0; i < near.length; i += 2) if (id[near[i]] >= 0 && id[near[i + 1]] >= 0) links.push(id[near[i]], id[near[i + 1]]);
  const seen = new Set<number>(); for (const v of own) for (let k = 0; k < 4; k += 1) if (c.weights[v * 4 + k]) seen.add(c.bones[v * 4 + k]);
  const list = [...seen], B = list.length, at = new Int32Array(bones); list.forEach((b, i) => { at[b] = i; });
  let w = new Float32Array(own.length * B), next = new Float32Array(own.length * B); const share = Float32Array.from(own, (v) => use(v)), count = new Float32Array(own.length); for (const v of links) count[v] += 1;
  own.forEach((v, i) => { for (let k = 0; k < 4; k += 1) w[i * B + at[c.bones[v * 4 + k]]] += c.weights[v * 4 + k] / 255; });
  for (let pass = 0; pass < passes; pass += 1) {
    next.fill(0);
    for (let i = 0; i < links.length; i += 2) { const a = links[i] * B, b = links[i + 1] * B; for (let k = 0; k < B; k += 1) { next[a + k] += w[b + k]; next[b + k] += w[a + k]; } }
    for (let v = 0; v < own.length; v += 1) for (let k = 0; k < B; k += 1) { const o = v * B + k; next[o] = count[v] ? w[o] + (next[o] / count[v] - w[o]) * share[v] : w[o]; }
    [w, next] = [next, w];
  }
  own.forEach((v, i) => {
    const best = [0, 0, 0, 0], who = [0, 0, 0, 0]; for (let k = 0; k < B; k += 1) { const x = w[i * B + k]; let p = 4; while (p > 0 && x > best[p - 1]) p -= 1; if (p < 4) { best.splice(p, 0, x); best.pop(); who.splice(p, 0, list[k]); who.pop(); } }
    const all = best[0] + best[1] + best[2] + best[3] || 1; let left = 255; for (let k = 3; k >= 0; k -= 1) { const x = k ? Math.round(best[k] / all * 255) : left; left -= x; c.bones[v * 4 + k] = who[k]; c.weights[v * 4 + k] = x; }
  });
}
/** Cloth does not press into the body where it is slack: gentle folds, a few millimetres deep. */
function fold(c: Cloth, depth: (v: number, x: number, y: number, z: number) => number): void {
  const up = normals(c.pos, c.tris); for (let v = 0; v < c.n; v += 1) { const o = v * 3, d = depth(v, c.pos[o], c.pos[o + 1], c.pos[o + 2]); for (let k = 0; k < 3; k += 1) c.pos[o + k] += up[o + k] * d; }
}

export function buildSurface(fig: Figure, bones: readonly string[], shape: Shape): Surface {
  const { count, base, height } = fig, raise = new Float32Array(count), extra = new Float32Array(count * 4), grow = shape.mass ? growth(fig) : null;
  const isArm = bones.map((n) => /^(hum|ulna|rad|elbH|hand|th[ABC]|[imrl]\d)/.test(n)), isHead = bones.map((n) => n === 'head');
  const at = (n: string) => fig.bind[bones.indexOf(n)].slice(0, 3), S = at('humL'), E = at('ulnaL'), upper = [E[0] - S[0], E[1] - S[1], E[2] - S[2]], reach = Math.hypot(...upper);
  const down = (x: number, y: number, z: number) => ((Math.abs(x) - S[0]) * upper[0] + (y - S[1]) * upper[1] + (z - S[2]) * upper[2]) / (reach * reach);
  const shirt = new Float32Array(count), trousers = new Float32Array(count);
  for (let v = 0; v < count; v += 1) {
    let arm = 0, head = 0; for (let k = 0; k < 4; k += 1) { const w = fig.weights[v * 4 + k] / 255, b = fig.bones[v * 4 + k]; if (isArm[b]) arm += w; if (isHead[b]) head += w; }
    const x = base[v * 3], y = base[v * 3 + 1], z = base[v * 3 + 2];
    shirt[v] = head > 0.5 ? 1 : shirtAt(x, y, z, arm, down(x, y, z), reach); trousers[v] = trousersAt(y, arm);
    const hair = head > 0.5 && !(Math.abs(x) > 0.0815 && y < 1.592) ? hairAt(x, y, z) : -0.05;
    // Short at the sides and the nape, a little longer on top.
    raise[v] = height[v] * shape.definition + (grow ? grow[v] * shape.mass : 0) + step01(-0.002, 0.02, hair) * (0.0035 + 0.0065 * step01(1.58, 1.67, y))
      // An adult's middle is a little softer than an athlete's.
      + 0.011 * step01(0, 0.09, z) * Math.exp(-(((y - 1.0) / 0.09) ** 2));
    extra[v * 4] = fig.ao[v]; extra[v * 4 + 1] = hair; extra[v * 4 + 2] = arm; extra[v * 4 + 3] = head;
  }
  const pos = lift(fig, raise);
  for (let v = 0; v < count; v += 1) {
    const o = v * 3; pos[o + 1] = Math.max(0, pos[o + 1]);
    // The sculpted lips stand apart; close them.
    const x = pos[o], y = pos[o + 1], k = extra[v * 4 + 3] > 0.5 && pos[o + 2] > 0.128 ? clamp01(1 - (x / 0.036) ** 2) * Math.exp(-(((y - 1.5066) / 0.0085) ** 2)) : 0;
    if (k) pos[o + 1] += (y > 1.5066 ? -1 : 1) * 0.0021 * k;
  }
  smooth(pos, among(fig.indices, (v) => base[v * 3 + 1] > 1.48 && base[v * 3 + 2] > 0.08));

  const under = 0.03, top = cut(fig, pos, extra, shirt, () => false), legs = cut(fig, pos, extra, trousers, (v) => shirt[v] < -under - 0.02);
  // The shirt hangs from the chest and the shoulder blades, its sleeves from the shoulders; the trousers hang from the thighs.
  const skinTop = top.pos.slice(), upTop = normals(skinTop, top.tris), arm = (v: number) => top.extra[v * 4 + 2], ySkin = (v: number) => skinTop[v * 3 + 1];
  const far = Float32Array.from({ length: top.n }, (_, v) => down(skinTop[v * 3], skinTop[v * 3 + 1], skinTop[v * 3 + 2]));
  const collar = (v: number) => arm(v) > 0.5 ? 1 : step01(0, 0.05, -neckAt(skinTop[v * 3], ySkin(v), skinTop[v * 3 + 2]));
  const clearTop = (v: number) => (0.003 + 0.0025 * collar(v) + 0.005 * step01(1.34, 1.2, ySkin(v)) + 0.004 * step01(0.93, 0.88, ySkin(v))) * step01(0.05, 0.5, top.extra[v * 4]), mostTop = (v: number) => 0.0045 + 0.05 * collar(v);
  const nearTop = pairs(top), nearLegs = pairs(legs);
  settle(top, nearTop, skinTop, upTop, clearTop, mostTop, 26);
  hang(top, (y) => [0, y, 0.018], ySkin, (v) => (1 - step01(0.2, 0.6, arm(v))) * step01(1.33, 1.24, ySkin(v)), 1.32, SHIRT_HEM - 0.005, 0.009, 0.16, 0.03, false);
  hang(top, (t, side) => [(S[0] + upper[0] * t) * side, S[1] + upper[1] * t, S[2] + upper[2] * t], (v) => far[v], (v) => step01(0.5, 0.9, arm(v)) * step01(0.08, 0.3, far[v]), 0.05, SLEEVE + 0.01, 0.008, 0.02, 0.012, true);
  settle(top, nearTop, skinTop, upTop, clearTop, mostTop, 5);
  const pitAt = (v: number) => Math.hypot(Math.abs(skinTop[v * 3]) - 0.187, ySkin(v) - 1.215);
  // Deep in the armpit the cloth stays with the skin. Drawn across the hollow, it would turn inside out when the arm goes up.
  for (let v = 0; v < top.n; v += 1) { const o = v * 3, pit = step01(0.05, 0.022, pitAt(v)) * step01(0.07, 0.03, Math.abs(skinTop[o + 2] + 0.01)) * (arm(v) > 0.5 ? step01(0.6, 0.45, far[v]) : 1); if (pit) for (let k = 0; k < 3; k += 1) top.pos[o + k] += (skinTop[o + k] + upTop[o + k] * 0.002 - top.pos[o + k]) * pit; }
  relax(top, nearTop, Float32Array.from({ length: top.n }, (_, v) => step01(0.085, 0.045, pitAt(v)) * (arm(v) > 0.5 ? step01(0.56, 0.4, far[v]) : 1)), 12);
  ease(top, nearTop, (v) => 0.8 * step01(0.12, 0.15, Math.abs(skinTop[v * 3])) * step01(1.12, 1.18, ySkin(v)) * step01(1.36, 1.3, ySkin(v)) * step01(0.75, 0.45, far[v]), bones.length, 14);
  fold(top, (v, x, y, z) => { const a = arm(v), low = step01(1.12, 0.92, y) * (1 - a), flank = (1 - a) * step01(0.05, 0.12, Math.abs(x)) * step01(1.3, 1.2, y), turn = Math.atan2(x, z - 0.018); return low * (0.0026 * Math.sin(turn * 6 + 7 * y + 1.3) + 0.0012 * Math.sin(turn * 11 - 12 * y)) + flank * step01(0.1, 0.02, z) * 0.0013 * Math.sin(34 * y + 22 * Math.abs(x) + 2 * x) + a * step01(0.15, 0.5, far[v]) * 0.0014 * Math.sin(far[v] * 17 + turn * 2); });
  smooth(top.pos, among(top.tris, (v) => pitAt(v) < 0.09));
  // Cloth spans the seat instead of following the cleft.
  const seat = new Float32Array(24), rung = (y: number) => Math.round((y - 0.75) / 0.01); for (let v = 0; v < legs.n; v += 1) { const x = Math.abs(legs.pos[v * 3]), k = rung(legs.pos[v * 3 + 1]); if (x > 0.035 && x < 0.075 && k >= 0 && k < 24) seat[k] = Math.min(seat[k], legs.pos[v * 3 + 2]); }
  for (let v = 0; v < legs.n; v += 1) { const o = v * 3, x = Math.abs(legs.pos[o]), y = legs.pos[o + 1], k = Math.min(23, Math.max(0, rung(y))), goal = seat[k] + 0.006; if (legs.pos[o + 2] < 0 && x < 0.06 && legs.pos[o + 2] > goal) legs.pos[o + 2] += (goal - legs.pos[o + 2]) * step01(0.06, 0.03, x) * step01(0.765, 0.81, y); }
  const skinLegs = legs.pos.slice(), upLegs = normals(skinLegs, legs.tris), joint = [at('femL'), at('tibL'), at('footL')], yLeg = (v: number) => skinLegs[v * 3 + 1];
  const limb = (y: number, side: number): readonly [number, number, number] => { const [a, b] = y > joint[1][1] ? [joint[0], joint[1]] : [joint[1], joint[2]], t = (y - a[1]) / (b[1] - a[1]); return [(a[0] + (b[0] - a[0]) * t) * side, y, a[2] + (b[2] - a[2]) * t]; };
  const clearLegs = (v: number) => (0.001 + 0.007 * step01(0.9, 0.8, yLeg(v))) * step01(0.05, 0.5, legs.extra[v * 4]), mostLegs = (v: number) => 0.002 + 0.06 * step01(0.9, 0.84, yLeg(v));
  settle(legs, nearLegs, skinLegs, upLegs, clearLegs, mostLegs, 28);
  hang(legs, limb, yLeg, (v) => step01(CROTCH + 0.01, CROTCH - 0.09, yLeg(v)), 0.75, TROUSER_HEM - 0.005, 0.009, 0.05, 0.03, true);
  settle(legs, nearLegs, skinLegs, upLegs, clearLegs, mostLegs, 5);
  fold(legs, (v, x, y, z) => { const c = limb(y, x > 0 ? 1 : -1), turn = Math.atan2(x - c[0], z - c[2]), knee = Math.exp(-(((y - 0.44) / 0.1) ** 2)), ankle = step01(0.3, 0.13, y); return step01(0.8, 0.7, y) * (0.0016 * Math.sin(turn * 3 + y * 21) + knee * 0.0016 * Math.sin(y * 70 + turn * 1.5) + ankle * step01(0.088, 0.12, y) * 0.0024 * Math.sin(y * 62 + turn * 1.2)); });
  for (let v = 0; v < legs.n; v += 1) if (yLeg(v) < CROTCH) { const x = skinLegs[v * 3] > 0 ? 1 : -1; legs.pos[v * 3] = x * Math.max(0.004, legs.pos[v * 3] * x); }

  // A shirt's hem hangs from the hips; it does not follow a thigh.
  const thigh = bones.map((n) => /^(fem|hipH)/.test(n)), hip = bones.indexOf('pelvis');
  for (let i = 0; i < top.bones.length; i += 1) if (thigh[top.bones[i]]) top.bones[i] = hip;

  const feet = shoes(fig, bones, 0.8), parts: { c: Piece; id: number }[] = [{ c: top, id: PART.shirt }, { c: legs, id: PART.trousers }, { c: feet, id: PART.shoe }];
  // Skin that no opening can show is left out: it saves work and can never come through the cloth.
  const keep: number[] = [], hidden = (v: number) => shirt[v] < (extra[v * 4 + 2] < 0.5 ? -under : Math.hypot(Math.abs(base[v * 3]) - 0.187, base[v * 3 + 1] - 1.215) < 0.08 ? -0.03 : -0.045) || trousers[v] < -under || base[v * 3 + 1] < 0.045 || (extra[v * 4 + 2] < 0.5 && base[v * 3 + 1] > 0.8 && base[v * 3 + 1] < 1.2), f = fig.indices;
  for (let i = 0; i < f.length; i += 3) if (!hidden(f[i]) || !hidden(f[i + 1]) || !hidden(f[i + 2])) keep.push(f[i], f[i + 1], f[i + 2]);
  const slot = new Int32Array(count).fill(-1), nor = normals(pos, f); let kept = 0; for (let i = 0; i < keep.length; i += 1) { const v = keep[i]; if (slot[v] < 0) { slot[v] = kept; kept += 1; } keep[i] = slot[v]; }
  const total = parts.reduce((n, { c }) => n + c.n, kept), all: Surface = { pos: new Float32Array(total * 3), nor: new Float32Array(total * 3), bones: new Uint8Array(total * 4), weights: new Uint8Array(total * 4), extra: new Float32Array(total * 4), part: new Uint8Array(total), indices: new Uint32Array(parts.reduce((n, { c }) => n + c.tris.length, keep.length)) };
  for (let v = 0; v < count; v += 1) { const o = slot[v]; if (o < 0) continue; for (let k = 0; k < 3; k += 1) { all.pos[o * 3 + k] = pos[v * 3 + k]; all.nor[o * 3 + k] = nor[v * 3 + k]; } for (let k = 0; k < 4; k += 1) { all.bones[o * 4 + k] = fig.bones[v * 4 + k]; all.weights[o * 4 + k] = fig.weights[v * 4 + k]; all.extra[o * 4 + k] = extra[v * 4 + k]; } }
  all.indices.set(keep);
  let v0 = kept, i0 = keep.length;
  for (const { c, id } of parts) {
    all.pos.set(c.pos, v0 * 3); all.nor.set(normals(c.pos, c.tris), v0 * 3); all.bones.set(c.bones, v0 * 4); all.weights.set(c.weights, v0 * 4); all.extra.set(c.extra, v0 * 4); all.part.fill(id, v0, v0 + c.n);
    for (let i = 0; i < c.tris.length; i += 1) all.indices[i0 + i] = c.tris[i] + v0;
    v0 += c.n; i0 += c.tris.length;
  }
  return all;
}

/** Soft, everyday muscle definition. */
export const EVERYDAY: Shape = { definition: 0.3, mass: -0.35 };
