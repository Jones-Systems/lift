// Dresses the figure. The shirt and the trousers are cloth of their own that hangs off the body: each starts as the part of
// the skin it covers, cut along a clean hem, then lifted, draped and smoothed. All three share the body's bones, so nothing
// here can change a movement.
import type { Figure } from './asset';
import { clamp, smooth } from './matrix';

/** What a triangle is made of. The shader reads it from the last value of `extra`. */
export const SKIN = 0, SHIRT = 1, TROUSERS = 2, HAIR = 3;
export type Dressed = { count: number; pos: Float32Array; nor: Float32Array; bones: Uint8Array; weights: Uint8Array; /** Light, share of arm, share of head, material. */ extra: Float32Array; indices: Uint32Array };

/** Metres on the body standing still. The shader paints the shoes with the same lines. */
export const SHOE_TOP = 0.088, SOCK_TOP = 0.2;
const SHIRT_HEM = 0.872, WAIST = 0.955, SLEEVE = 0.74;
/** How far below a hem the skin goes on under the cloth before it is left out. */
const UNDER = 0.022;
/** How much of the sculpted muscle relief shows. A calm body, not an athlete's chart. */
const RELIEF = 0.3;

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

type Lines = { shirt: Float32Array; trousers: Float32Array; arm: Float32Array; head: Float32Array; /** Share of the way from shoulder to elbow. */ along: Float32Array };
/** For every point of the skin, how far past the edge of each garment it lies, in metres. Below 0 is inside. */
function lines(fig: Figure): Lines {
  const { count, base, bones, weights, joints, bind } = fig, make = () => new Float32Array(count), out: Lines = { shirt: make(), trousers: make(), arm: make(), head: make(), along: make() };
  const isArm = joints.map((n) => /^(hum|ulna|rad|elbH|shoH|hand|th[ABC]|[imrl]\d)/.test(n)), isHead = joints.map((n) => n === 'head');
  const S = bind[joints.indexOf('humL')], E = bind[joints.indexOf('ulnaL')], ax = [E[0] - S[0], E[1] - S[1], E[2] - S[2]], long = Math.hypot(ax[0], ax[1], ax[2]);
  for (let v = 0; v < count; v += 1) {
    let arm = 0, head = 0; for (let k = 0; k < 4; k += 1) { const w = weights[v * 4 + k] / 255, b = bones[v * 4 + k]; if (isArm[b]) arm += w; if (isHead[b]) head += w; }
    const x = Math.abs(base[v * 3]), y = base[v * 3 + 1], z = base[v * 3 + 2];
    const t = ((x - S[0]) * ax[0] + (y - S[1]) * ax[1] + (z - S[2]) * ax[2]) / (long * long), limb = arm > 0.5 && (y < 1.2 ? x > 0.2 : true);
    // A plain round neckline: a ring round the neck, lower in front.
    const ring = Math.min(0.081 - Math.hypot(x / 1.02, (z - 0.018) / 0.98), y - (1.402 - 0.42 * z));
    out.shirt[v] = head > 0.5 ? 1 : Math.max(ring, limb ? (t - SLEEVE) * long : SHIRT_HEM - y);
    out.trousers[v] = limb ? 1 : Math.max(y - WAIST, 0.07 + 0.22 * (z + 0.05) - y);
    out.arm[v] = arm; out.head[v] = head; out.along[v] = limb ? t : 0;
  }
  return out;
}

/** A piece of the skin cut out along a line, with new points exactly on that line, so its edge is clean. */
type Piece = { from: number[]; pos: number[]; bones: number[]; weights: number[]; extra: number[]; f: number[]; hem: Uint8Array };
function cut(fig: Figure, line: Float32Array, L: Lines, material: number): Piece {
  const { indices: idx, base } = fig, piece: Omit<Piece, 'hem'> = { from: [], pos: [], bones: [], weights: [], extra: [], f: [] }, own = new Map<number, number>(), between = new Map<number, number>(), edge: number[] = [];
  const keep = (v: number): number => {
    const hit = own.get(v); if (hit !== undefined) return hit;
    const n = piece.from.length; own.set(v, n); piece.from.push(v); for (let k = 0; k < 3; k += 1) piece.pos.push(base[v * 3 + k]);
    for (let k = 0; k < 4; k += 1) { piece.bones.push(fig.bones[v * 4 + k]); piece.weights.push(fig.weights[v * 4 + k]); }
    piece.extra.push(fig.ao[v], L.arm[v], L.head[v], material); return n;
  };
  const split = (a: number, b: number): number => {
    const [i, j] = a < b ? [a, b] : [b, a], key = i * fig.count + j, hit = between.get(key); if (hit !== undefined) return hit;
    const t = clamp(line[i] / (line[i] - line[j]), 0.02, 0.98), n = piece.from.length, mix = (u: Float32Array) => u[i] + (u[j] - u[i]) * t; between.set(key, n); piece.from.push(t < 0.5 ? i : j); edge.push(n);
    for (let k = 0; k < 3; k += 1) piece.pos.push(base[i * 3 + k] + (base[j * 3 + k] - base[i * 3 + k]) * t);
    const near = t < 0.5 ? i : j; for (let k = 0; k < 4; k += 1) { piece.bones.push(fig.bones[near * 4 + k]); piece.weights.push(fig.weights[near * 4 + k]); }
    piece.extra.push(mix(fig.ao), mix(L.arm), mix(L.head), material); return n;
  };
  for (let i = 0; i < idx.length; i += 3) {
    const t = [idx[i], idx[i + 1], idx[i + 2]], inside = t.map((v) => line[v] < 0), n = inside.filter(Boolean).length;
    if (n === 3) piece.f.push(keep(t[0]), keep(t[1]), keep(t[2]));
    else if (n === 1) { const k = inside.indexOf(true), a = t[k], b = t[(k + 1) % 3], c = t[(k + 2) % 3]; piece.f.push(keep(a), split(a, b), split(a, c)); }
    else if (n === 2) { const k = inside.indexOf(false), a = t[k], b = t[(k + 1) % 3], c = t[(k + 2) % 3], ab = split(a, b), ac = split(a, c), kb = keep(b), kc = keep(c); piece.f.push(ab, kb, kc, ab, kc, ac); }
  }
  const hem = new Uint8Array(piece.from.length); for (const v of edge) hem[v] = 1;
  return { ...piece, hem };
}

/** Evens a piece out. Points on a hem only follow their neighbours on the hem, so it stays a clean line. */
function relax(p: { pos: Float32Array; f: Uint32Array; hem: Uint8Array }, passes: number, by: (v: number) => number): void {
  const n = p.hem.length, sum = new Float32Array(n * 3), all = new Float32Array(n);
  for (let pass = 0; pass < passes; pass += 1) {
    sum.fill(0); all.fill(0);
    for (let i = 0; i < p.f.length; i += 3) for (let k = 0; k < 3; k += 1) {
      const a = p.f[i + k]; for (const b of [p.f[i + (k + 1) % 3], p.f[i + (k + 2) % 3]]) if (!p.hem[a] || p.hem[b]) { for (let r = 0; r < 3; r += 1) sum[a * 3 + r] += p.pos[b * 3 + r]; all[a] += 1; }
    }
    for (let v = 0; v < n; v += 1) if (all[v]) { const s = by(v); for (let r = 0; r < 3; r += 1) p.pos[v * 3 + r] += (sum[v * 3 + r] / all[v] - p.pos[v * 3 + r]) * s; }
  }
}

type Cloth = { pos: Float32Array; f: Uint32Array; hem: Uint8Array; piece: Piece };
const clothOf = (piece: Piece): Cloth => ({ pos: Float32Array.from(piece.pos), f: Uint32Array.from(piece.f), hem: piece.hem, piece });

/** Trousers hang straight from the hip, with room at the knee and an ankle hem that breaks over the shoe. */
function drapeTrousers(fig: Figure, c: Cloth): void {
  const { joints, bind } = fig, at = (n: string) => bind[joints.indexOf(n)], hip = at('femL'), knee = at('tibL'), foot = at('footL'), up = normals(c.pos, c.f), P = c.pos;
  const axis = (y: number): [number, number] => { const [a, b] = y > knee[1] ? [hip, knee] : [knee, foot], t = clamp((a[1] - y) / (a[1] - b[1]), 0, 1.05); return [a[0] + (b[0] - a[0]) * t, a[2] + (b[2] - a[2]) * t]; };
  // The calf stands behind the shin bone, so a straight leg is centred a little further back than the bones there.
  const back = (y: number) => -0.012 * smooth(0.45, 0.3, y) + 0.004 * smooth(0.2, 0.08, y);
  const least = (y: number) => 0.066 + 0.012 * smooth(0.1, 0.46, y) + 0.012 * smooth(0.46, 0.75, y);
  for (let v = 0; v < c.hem.length; v += 1) {
    const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2], side = x > 0 ? 1 : -1, [cx, cz0] = axis(y), cz = cz0 + back(y), dx = Math.abs(x) - cx, dz = z - cz, r = Math.hypot(dx, dz) || 1e-4;
    const ease = 0.007 + 0.004 * smooth(0.6, 0.45, y), want = Math.max(r + ease, 0.5 * (r + ease + least(y) + Math.hypot(r + ease - least(y), 0.012))), leg = smooth(0.8, 0.66, y);
    const low = [side * (cx + dx / r * want), z + dz / r * (want - r)], high = [x + up[v * 3] * 0.008, z + up[v * 3 + 2] * 0.008];
    P[v * 3] = high[0] + (low[0] - high[0]) * leg; P[v * 3 + 2] = high[1] + (low[1] - high[1]) * leg; P[v * 3 + 1] = y + up[v * 3 + 1] * 0.008 * (1 - leg);
  }
  relax(c, 26, () => 0.6);
}

const RAYS = 64, ROWS = 48, DRAPE_TOP = 1.31, DRAPE_LOW = SHIRT_HEM - 0.02, SHIRT_MIDDLE = 0.02;
/** The shirt hangs from the chest and the shoulder blades, so it falls past the waist instead of clinging to it. */
function drapeShirt(fig: Figure, L: Lines, c: Cloth): void {
  const { joints, bind } = fig, P = c.pos, up = normals(P, c.f), extra = c.piece.extra, reach = new Float32Array(RAYS * ROWS), step = (DRAPE_TOP - DRAPE_LOW) / (ROWS - 1);
  const ray = (x: number, z: number) => (Math.atan2(x, z - SHIRT_MIDDLE) / (2 * Math.PI) + 1) % 1 * RAYS;
  for (let v = 0; v < fig.count; v += 1) {
    const x = fig.base[v * 3], y = fig.base[v * 3 + 1], z = fig.base[v * 3 + 2]; if (L.arm[v] > 0.25 || y < DRAPE_LOW - step || y > DRAPE_TOP + step) continue;
    const i = Math.round(ray(x, z)) % RAYS, j = clamp(Math.round((y - DRAPE_LOW) / step), 0, ROWS - 1); reach[j * RAYS + i] = Math.max(reach[j * RAYS + i], Math.hypot(x, z - SHIRT_MIDDLE));
  }
  for (let j = 0; j < ROWS; j += 1) for (let i = 0; i < RAYS; i += 1) if (!reach[j * RAYS + i]) reach[j * RAYS + i] = Math.max(reach[j * RAYS + (i + 1) % RAYS], reach[j * RAYS + (i + RAYS - 1) % RAYS], reach[Math.max(0, j - 1) * RAYS + i]);
  for (let j = ROWS - 1; j >= 0; j -= 1) for (let i = 0; i < RAYS; i += 1) { const o = j * RAYS + i; reach[o] += 0.009; if (j < ROWS - 1) reach[o] = Math.max(reach[o], reach[o + RAYS] - step * 0.2); }
  for (let pass = 0; pass < 6; pass += 1) { const was = reach.slice(); for (let j = 0; j < ROWS; j += 1) for (let i = 0; i < RAYS; i += 1) reach[j * RAYS + i] = (2 * was[j * RAYS + i] + was[j * RAYS + (i + 1) % RAYS] + was[j * RAYS + (i + RAYS - 1) % RAYS] + was[Math.max(0, j - 1) * RAYS + i] + was[Math.min(ROWS - 1, j + 1) * RAYS + i]) / 6; }
  const read = (x: number, y: number, z: number) => { const a = ray(x, z), i = Math.floor(a), fx = a - i, b = clamp((y - DRAPE_LOW) / step, 0, ROWS - 1.001), j = Math.floor(b), fy = b - j, g = (n: number, m: number) => reach[m * RAYS + n % RAYS]; return (g(i, j) * (1 - fx) + g(i + 1, j) * fx) * (1 - fy) + (g(i, j + 1) * (1 - fx) + g(i + 1, j + 1) * fx) * fy; };
  const S = bind[joints.indexOf('humL')], E = bind[joints.indexOf('ulnaL')], ax = [E[0] - S[0], E[1] - S[1], E[2] - S[2]], long2 = ax[0] ** 2 + ax[1] ** 2 + ax[2] ** 2;
  for (let v = 0; v < c.hem.length; v += 1) {
    const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2], arm = extra[v * 4 + 1], n = [up[v * 3], up[v * 3 + 1], up[v * 3 + 2]], collar = smooth(1.3, 1.4, y) * (1 - arm);
    let to = [x + n[0] * (0.008 - 0.004 * collar), y + n[1] * (0.008 - 0.004 * collar), z + n[2] * (0.008 - 0.004 * collar)];
    // The sleeve is a short, wide tube round the upper arm.
    if (arm > 0.4) {
      const m = x > 0 ? 1 : -1, t = ((x * m - S[0]) * ax[0] + (y - S[1]) * ax[1] + (z - S[2]) * ax[2]) / long2, q = [(S[0] + ax[0] * t) * m, S[1] + ax[1] * t, S[2] + ax[2] * t], d = [x - q[0], y - q[1], z - q[2]], r = Math.hypot(d[0], d[1], d[2]) || 1e-4;
      const wide = Math.max(r + 0.008, 0.069), k = smooth(0.18, 0.6, t) * smooth(0.4, 0.8, arm); to = to.map((p, i) => p + (q[i] + d[i] / r * wide - p) * k);
    } else {
      const k = smooth(1.29, 1.2, y) * smooth(0.4, 0.1, arm), r = Math.hypot(x, z - SHIRT_MIDDLE) || 1e-4, want = Math.max(r + 0.007, read(x, y, z));
      to[0] += (x / r * want - to[0]) * k; to[2] += (SHIRT_MIDDLE + (z - SHIRT_MIDDLE) / r * want - to[2]) * k; to[1] += (y - to[1]) * k;
    }
    P[v * 3] = to[0]; P[v * 3 + 1] = to[1]; P[v * 3 + 2] = to[2];
  }
  relax(c, 14, () => 0.6);
}

/** Rounds the feet into shoes: the toes melt together, then the whole foot grows a little. */
function shoes(fig: Figure, pos: Float32Array): void {
  const { base, indices, count } = fig, low = (v: number) => base[v * 3 + 1] < SHOE_TOP, f: number[] = [];
  for (let i = 0; i < indices.length; i += 3) if (low(indices[i]) || low(indices[i + 1]) || low(indices[i + 2])) f.push(indices[i], indices[i + 1], indices[i + 2]);
  const sum = new Float32Array(count * 3), n = new Float32Array(count), own = [...new Set(f)].filter(low);
  for (const v of f) n[v] += 2;
  for (let pass = 0; pass < 220; pass += 1) {
    for (const v of f) sum[v * 3] = sum[v * 3 + 1] = sum[v * 3 + 2] = 0;
    for (let i = 0; i < f.length; i += 3) for (let k = 0; k < 3; k += 1) { const v = f[i + k], a = f[i + (k + 1) % 3], b = f[i + (k + 2) % 3]; for (let r = 0; r < 3; r += 1) sum[v * 3 + r] += pos[a * 3 + r] + pos[b * 3 + r]; }
    // Only the toes need all of it; the heel and instep keep their shape after a few rounds.
    for (const v of own) if (pass < 14 || base[v * 3 + 2] > 0.085) for (let r = 0; r < 3; r += 1) pos[v * 3 + r] += (sum[v * 3 + r] / n[v] - pos[v * 3 + r]) * 0.7;
  }
  const up = normals(pos, indices);
  for (const v of own) { const toe = smooth(0.06, 0.13, base[v * 3 + 2]), k = smooth(SHOE_TOP, SHOE_TOP - 0.018, base[v * 3 + 1]) * (0.012 + 0.012 * toe) + 0.004; for (let r = 0; r < 3; r += 1) pos[v * 3 + r] += up[v * 3 + r] * k; }
}

export function dress(fig: Figure): Dressed {
  const L = lines(fig), up = normals(fig.base, fig.indices), skin = Float32Array.from(fig.base, (x, o) => x + up[o] * fig.height[(o / 3) | 0] * RELIEF); shoes(fig, skin);
  for (let v = 1; v < skin.length; v += 3) skin[v] = Math.max(0, skin[v]);
  // Skin well inside a garment is never seen, so it is left out and cannot show through.
  const covered = (v: number) => L.shirt[v] < -UNDER || L.trousers[v] < -UNDER, f: number[] = [];
  for (let i = 0; i < fig.indices.length; i += 3) { const [a, b, c] = [fig.indices[i], fig.indices[i + 1], fig.indices[i + 2]]; if (!(covered(a) && covered(b) && covered(c))) f.push(a, b, c); }
  const extra = new Float32Array(fig.count * 4); for (let v = 0; v < fig.count; v += 1) extra.set([fig.ao[v], L.arm[v], L.head[v], SKIN], v * 4);
  const trousers = clothOf(cut(fig, L.trousers, L, TROUSERS)), shirt = clothOf(cut(fig, L.shirt, L, SHIRT)); drapeTrousers(fig, trousers); drapeShirt(fig, L, shirt);
  steady(fig, trousers.piece);
  const parts = [{ pos: skin, nor: normals(skin, fig.indices), bones: fig.bones, weights: fig.weights, extra, f: Uint32Array.from(f) }, ...[trousers, shirt].map((c) => ({ pos: c.pos, nor: normals(c.pos, c.f), bones: Uint8Array.from(c.piece.bones), weights: Uint8Array.from(c.piece.weights), extra: Float32Array.from(c.piece.extra), f: c.f }))];
  const count = parts.reduce((n, p) => n + p.pos.length / 3, 0), out: Dressed = { count, pos: new Float32Array(count * 3), nor: new Float32Array(count * 3), bones: new Uint8Array(count * 4), weights: new Uint8Array(count * 4), extra: new Float32Array(count * 4), indices: new Uint32Array(parts.reduce((n, p) => n + p.f.length, 0)) };
  let v = 0, i = 0;
  for (const p of parts) { out.pos.set(p.pos, v * 3); out.nor.set(p.nor, v * 3); out.bones.set(p.bones, v * 4); out.weights.set(p.weights, v * 4); out.extra.set(p.extra, v * 4); for (let k = 0; k < p.f.length; k += 1) out.indices[i + k] = p.f[k] + v; v += p.pos.length / 3; i += p.f.length; }
  return out;
}
/** A trouser leg follows the shin, not the foot, so the hem stays put while the ankle bends. */
function steady(fig: Figure, piece: Piece): void {
  const n = fig.joints; for (const S of ['L', 'R']) { const foot = [n.indexOf('foot' + S), n.indexOf('toe' + S)], shin = n.indexOf('tib' + S); piece.bones.forEach((b, i) => { if (foot.includes(b)) piece.bones[i] = shin; }); }
}
