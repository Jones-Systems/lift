// Shapes the person: an ordinary adult build, a T-shirt, long straight trousers, plain shoes and short hair.
// Adapted from design/form-figure-engine/view/surface.ts.
import type { Figure } from './asset';

export type Surface = { pos: Float32Array; nor: Float32Array; /** Contact shade, metres past the hem (see `hemAt`), share of arm, share of head. */ extra: Float32Array };
/** The left eyeball. */
export const EYE = [0.0329, 1.5780, 0.1218], EYE_R = 0.0144;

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

/** Raises the skin. A sliver of a triangle that lies turned over would show as a black speck, so its corners slide to the middle of the points around them. */
function lift(fig: Figure, raise: Float32Array): Float32Array {
  const { base, indices: f } = fig, up = normals(base, f), pos = base.map((x, o) => x + up[o] * raise[(o / 3) | 0]);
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

/** Clothes and hair are placed on the body standing still. The shader paints with the same lines (see `dressGLSL`). */
export const SHOE_TOP = 0.088, TROUSER_HEM = 0.078, SHIRT_HEM = 0.872;
/** The upper arm of the body standing still, and how far down it the sleeve ends, as a share. */
const SHOULDER = [0.176, 1.338, -0.005], ELBOW = [0.292, 1.094, -0.003], SLEEVE = 0.56;
const ARM = ELBOW.map((e, k) => e - SHOULDER[k]), ARM_LENGTH = Math.hypot(...ARM), DOWN = ARM.map((a) => a / ARM_LENGTH);
const step01 = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Metres past the end of the sleeve, along the upper arm. */
const sleeveAt = (x: number, y: number, z: number): number => (Math.abs(x) - SHOULDER[0]) * DOWN[0] + (y - SHOULDER[1]) * DOWN[1] + (z - SHOULDER[2]) * DOWN[2] - SLEEVE * ARM_LENGTH;
/** Metres above the round neckline. */
const neckAt = (x: number, y: number, z: number): number => y - 1.408 + 0.42 * z - 0.3 * Math.max(0, Math.abs(x) - 0.05);
/** Below 0 inside the T-shirt. */
export function shirtAt(x: number, y: number, z: number, arm: number): number {
  return Math.max(neckAt(x, y, z), SHIRT_HEM - y, arm > 0.5 ? sleeveAt(x, y, z) : -1);
}
/**
 * Below 0 inside the hair: short, a little thin at the temples, clear of the ear. The line goes from the nape round the ear,
 * down a sideburn and up to the forehead, by how far forward a point lies.
 */
export function hairAt(x: number, y: number, z: number): number {
  let line = 1.512; for (const [to, a, b] of HAIRLINE) line += (to - line) * step01(a, b, z);
  return Math.max(line - y, Math.abs(x) > EAR[0] ? EAR[3] * (1 - Math.hypot((z - EAR[1]) / EAR[3], (y - EAR[2]) / EAR[4])) : -1);
}
const HAIRLINE = [[1.59, -0.022, 0.016], [1.566, 0.046, 0.055], [1.65, 0.06, 0.09], [1.644, 0.1, 0.122]], EAR = [0.0705, 0.035, 1.566, 0.022, 0.031];
const n4 = (x: number) => x.toFixed(4);
/** The same line for the shader. */
export const dressGLSL = `
float hairAt(vec3 p){ float h=1.512; ${HAIRLINE.map(([to, a, b]) => `h=mix(h,${n4(to)},smoothstep(${n4(a)},${n4(b)},p.z));`).join(' ')} return max(h-p.y,abs(p.x)>${n4(EAR[0])}?${n4(EAR[3])}*(1.-length((p.zy-vec2(${n4(EAR[1])},${n4(EAR[2])}))/vec2(${n4(EAR[3])},${n4(EAR[4])}))):-1.); }`;

/** The middle of the left leg by height, hip to knee to ankle. */
const LEG = [[0.862, 0.086, 0.018], [0.457, 0.137, -0.012], [0.076, 0.174, -0.044]];
/** Least half-width of a trouser leg by height: it hangs straight from the thigh instead of following knee and calf. */
const LEG_WIDTH: [number, number][] = [[0.06, 0.074], [0.2, 0.072], [0.34, 0.073], [0.46, 0.077], [0.6, 0.082], [0.72, 0.07], [0.8, 0]];
const along = (table: readonly (readonly number[])[], y: number, col: number): number => {
  const up = table[0][0] < table[table.length - 1][0] ? table : [...table].reverse();
  if (y <= up[0][0]) return up[0][col]; for (let i = 1; i < up.length; i += 1) if (y <= up[i][0]) { const t = (y - up[i - 1][0]) / (up[i][0] - up[i - 1][0]); return up[i - 1][col] + (up[i][col] - up[i - 1][col]) * t; }
  return up[up.length - 1][col];
};
/** Rounds two lengths into the larger one, so cloth leaves the body without a corner. */
const larger = (a: number, b: number, round: number): number => (a + b + Math.hypot(a - b, round)) / 2;

/** Smooth noise from 0 to 1, for folds that no two places share. */
function noise(x: number, y: number, z: number): number {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), u = step01(0, 1, x - X), v = step01(0, 1, y - Y), w = step01(0, 1, z - Z);
  const dot = (i: number, j: number, k: number) => { const s = Math.sin((X + i) * 127.1 + (Y + j) * 311.7 + (Z + k) * 74.7) * 43758.5453; return s - Math.floor(s); };
  const row = (j: number, k: number) => dot(0, j, k) + (dot(1, j, k) - dot(0, j, k)) * u, face = (k: number) => row(0, k) + (row(1, k) - row(0, k)) * v;
  return face(0) + (face(1) - face(0)) * w;
}
/** Folds in metres, out and in. Trousers crease at the knee and above the shoe; a T-shirt falls in soft upright folds to its hem. */
function fold(x: number, y: number, z: number, shirt: boolean, arm: boolean): number {
  if (arm) return 0.003 * (noise(x * 24, y * 30, z * 40) - 0.5);
  if (shirt) return 0.008 * step01(1.22, 0.92, y) * (noise(x * 26, y * 7 + x * 6, z * 26) - 0.5) + 0.004 * (noise(x * 13 + y * 16, y * 13 - Math.abs(x) * 18, z * 12) - 0.5);
  const knee = Math.exp(-(((y - 0.44) / 0.07) ** 2)), low = Math.exp(-(((y - 0.13) / 0.05) ** 2));
  return 0.005 * Math.max(knee, low) * (noise(x * 14, y * 44 + z * 22, z * 14) - 0.5) + 0.003 * (noise(x * 22, y * 7, z * 22) - 0.5);
}

/** Below 0 inside the T-shirt. Below the knee it is `LOW` more than the distance past the end of the trousers instead: one number serves both. */
export const LOW = 0.1;
function hemAt(x: number, y: number, z: number, arm: number, head: number): number {
  const near = (d: number) => Math.min(0.03, Math.max(-0.03, d));
  return head > 0.5 ? 0.03 : y < 0.5 && arm < 0.5 ? LOW + near(TROUSER_HEM - y) : near(shirtAt(x, y, z, arm));
}

/** Lays the clothes over the body: grooves between muscles vanish, the trouser legs hang straight, sleeves and hems stand off. */
async function cloth(fig: Figure, pos: Float32Array, extra: Float32Array, facing: Map<number, number[]>): Promise<void> {
  const { base, indices: f, count } = fig, own: number[] = [], line = new Float32Array(count), low = (v: number) => base[v * 3 + 1] < 0.5 && extra[v * 4 + 2] < 0.5;
  for (let v = 0; v < count; v += 1) { extra[v * 4 + 1] = hemAt(base[v * 3], base[v * 3 + 1], base[v * 3 + 2], extra[v * 4 + 2], extra[v * 4 + 3]); line[v] = extra[v * 4 + 1] - (low(v) ? LOW : 0); }
  // Where a hem runs between two points, the nearer one moves onto it, so the edge of the cloth is a clean line and not a row of triangle corners.
  const flat = normals(base, f), edge = new Set<number>();
  for (let i = 0; i < f.length; i += 3) for (let k = 0; k < 3; k += 1) { const a = f[i + k], b = f[i + (k + 1) % 3]; if (line[a] * line[b] < 0 && low(a) === low(b)) edge.add(Math.abs(line[a]) < Math.abs(line[b]) ? a : b); }
  const slide = (v: number, to: number) => {
    const o = v * 3, p = [base[o], base[o + 1], base[o + 2]], arm = extra[v * 4 + 2], at = (q: number[]) => low(v) ? TROUSER_HEM - q[1] : shirtAt(q[0], q[1], q[2], arm), here = at(p);
    const slope = [0, 1, 2].map((k) => { const q = [...p]; q[k] += 1e-4; return (at(q) - here) / 1e-4; }), out = slope.reduce((n, g, k) => n + g * flat[o + k], 0), skin = slope.map((g, k) => g - out * flat[o + k]), long = Math.max(0.2, skin.reduce((n, g) => n + g * g, 0));
    for (let k = 0; k < 3; k += 1) pos[o + k] -= skin[k] * (here - to) / long;
    line[v] = to; extra[v * 4 + 1] = (low(v) ? LOW : 0) + to;
  };
  edge.forEach((v) => slide(v, 0));
  // The next row outside comes up close under the hem, so the step down to the body is as narrow as cloth is thick.
  const under = new Set<number>();
  for (let i = 0; i < f.length; i += 3) for (let k = 0; k < 3; k += 1) for (const m of [1, 2]) { const a = f[i + k], b = f[i + (k + m) % 3]; if (edge.has(a) && !edge.has(b) && line[b] > 0 && line[b] < 0.009 && low(a) === low(b)) under.add(b); }
  under.forEach((v) => slide(v, 0.0012));
  for (let v = 0; v < count; v += 1) if (extra[v * 4 + 3] < 0.5 && (line[v] <= 0 || (extra[v * 4 + 2] < 0.5 && base[v * 3 + 1] < SHIRT_HEM && base[v * 3 + 1] > 0.5))) own.push(v);
  // Neighbours of every point under cloth in one flat list. Triangles go round a point one way, so the next corner of each is every neighbour once.
  const slot = new Int32Array(count).fill(-1), from = new Uint32Array(own.length + 1); own.forEach((v, i) => { slot[v] = i; });
  for (let i = 0; i < f.length; i += 1) { const at = slot[f[i]]; if (at >= 0) from[at + 1] += 1; }
  for (let i = 0; i < own.length; i += 1) from[i + 1] += from[i];
  const list = new Uint32Array(from[own.length]), fill = from.slice();
  for (let i = 0; i < f.length; i += 3) for (let k = 0; k < 3; k += 1) { const at = slot[f[i + k]]; if (at >= 0) { list[fill[at]] = f[i + (k + 1) % 3]; fill[at] += 1; } }
  // A thin limb would shrink to a string under as much smoothing as the trunk needs. Hems stay where they are.
  const share = (v: number) => step01(0.1, 0.9, extra[v * 4 + 2]), rounds = own.map((v) => (edge.has(v) || under.has(v) ? 0 : base[v * 3 + 1] < 0.7 ? 12 : 80 - 60 * share(v)));
  for (let pass = 0; pass < 80; pass += 1) {
    if (pass % 16 === 0) await breather();
    for (let i = 0; i < own.length; i += 1) {
      if (pass >= rounds[i]) continue;
      const v = own[i], a = from[i], b = from[i + 1], k = 1 / (b - a); let x = 0, y = 0, z = 0, ao = 0;
      for (let j = a; j < b; j += 1) { const n = list[j]; x += pos[n * 3]; y += pos[n * 3 + 1]; z += pos[n * 3 + 2]; ao += extra[n * 4]; }
      pos[v * 3] += (x * k - pos[v * 3]) * 0.9; pos[v * 3 + 1] += (y * k - pos[v * 3 + 1]) * 0.9; pos[v * 3 + 2] += (z * k - pos[v * 3 + 2]) * 0.9; extra[v * 4] += (ao * k - extra[v * 4]) * 0.9;
    }
  }
  const up = normals(pos, f);
  for (const v of own) {
    const o = v * 3, x = base[o], y = base[o + 1], z = base[o + 2], arm = extra[v * 4 + 2] > 0.5, shirt = !low(v) && line[v] <= 0;
    let off = 0.006;
    if (shirt) off = 0.0045 + 0.004 * step01(0, -0.03, neckAt(x, y, z)) + share(v) * 0.007 * step01(-0.15, -0.03, sleeveAt(x, y, z)) + (1 - share(v)) * 0.013 * step01(1.24, 1.05, y);
    off += fold(x, y, z, shirt, arm) * (shirt ? step01(0, -0.012, line[v]) : step01(TROUSER_HEM, TROUSER_HEM + 0.015, y));
    // At a hem the cloth stands straight off the limb, so its edge stays level all the way round.
    const n = [up[o], up[o + 1], up[o + 2]];
    if (shirt && neckAt(x, y, z) < -0.03) { const axis = arm ? [Math.sign(x) * DOWN[0], DOWN[1], DOWN[2]] : [0, 1, 0], slant = n.reduce((t, a, r) => t + a * axis[r], 0) * step01(-0.05, -0.005, line[v]); axis.forEach((a, r) => { n[r] -= a * slant; }); }
    for (let r = 0; r < 3; r += 1) pos[o + r] += n[r] * off;
    if (edge.has(v) || under.has(v)) facing.set(v, [...n, 1]);
    if (y < 0.8 && !arm) {
      const s = x > 0 ? 1 : -1, cx = s * along(LEG, y, 1), cz = along(LEG, y, 2), dx = pos[o] - cx, dz = pos[o + 2] - cz, r = Math.hypot(dx, dz) || 1e-4, wide = larger(r, along(LEG_WIDTH, y, 1) + fold(x, y, z, false, false), 0.012);
      pos[o] = cx + dx / r * wide; pos[o + 2] = cz + dz / r * wide;
    }
  }
  // A hem is one even line: every point on it takes the middle of its neighbours along the line.
  for (const ring of [edge, under]) {
    const beside = new Map<number, Set<number>>(); for (const v of ring) beside.set(v, new Set());
    for (let i = 0; i < f.length; i += 3) for (let k = 0; k < 3; k += 1) { const a = f[i + k], b = f[i + (k + 1) % 3]; if (ring.has(a) && ring.has(b)) { beside.get(a)!.add(b); beside.get(b)!.add(a); } }
    for (let pass = 0; pass < 8; pass += 1) beside.forEach((next, v) => { if (next.size > 1) for (let r = 0; r < 3; r += 1) { let t = 0; next.forEach((w) => { t += pos[w * 3 + r]; }); pos[v * 3 + r] += (t / next.size - pos[v * 3 + r]) * 0.5; } });
  }
}

/** The front of the left shoe by how far forward it lies: the middle, half the width, and the height. In metres. */
const TOE_BOX = [[0, 0.206, 0.054, 0.098], [0.02, 0.216, 0.055, 0.084], [0.04, 0.2235, 0.0535, 0.073], [0.06, 0.2265, 0.0525, 0.064], [0.08, 0.2275, 0.051, 0.057], [0.1, 0.227, 0.0465, 0.051], [0.12, 0.2255, 0.038, 0.045], [0.134, 0.2245, 0.0285, 0.038], [0.145, 0.224, 0.016, 0.029], [0.151, 0.224, 0.003, 0.014]];
/** A point on the front of the shoe: how far forward, and which way round from the inner side over the top. */
function toeBox(z: number, turn: number): number[] {
  const [mid, half, top] = [1, 2, 3].map((k) => along(TOE_BOX, z, k)), c = Math.cos(turn), v = Math.sin(turn), waist = top * 0.32, tall = v > 0 ? top - waist : waist, power = v > 0 ? 2.3 : 5;
  const r = (Math.abs(c / half) ** power + Math.abs(v / tall) ** power) ** (-1 / power); return [mid + c * r, waist + v * r, z];
}
/** Turns the feet into plain low shoes: heel and instep grow a little, and one smooth toe box takes the place of the toes. */
function shoes(fig: Figure, pos: Float32Array, extra: Float32Array, facing: Map<number, number[]>): void {
  const { base, indices, count } = fig, low = (v: number) => base[v * 3 + 1] < SHOE_TOP, f: number[] = [];
  for (let i = 0; i < indices.length; i += 3) if (low(indices[i]) || low(indices[i + 1]) || low(indices[i + 2])) f.push(indices[i], indices[i + 1], indices[i + 2]);
  const sum = new Float32Array(count * 3), n = new Float32Array(count), own = [...new Set(f)].filter(low);
  for (const v of f) n[v] += 2;
  for (let pass = 0; pass < 14; pass += 1) {
    for (const v of f) sum[v * 3] = sum[v * 3 + 1] = sum[v * 3 + 2] = 0;
    for (let i = 0; i < f.length; i += 3) for (let k = 0; k < 3; k += 1) { const v = f[i + k], a = f[i + (k + 1) % 3], b = f[i + (k + 2) % 3]; for (let r = 0; r < 3; r += 1) sum[v * 3 + r] += pos[a * 3 + r] + pos[b * 3 + r]; }
    for (const v of own) for (let r = 0; r < 3; r += 1) pos[v * 3 + r] += (sum[v * 3 + r] / n[v] - pos[v * 3 + r]) * 0.7;
  }
  const up = normals(pos, indices);
  for (const v of own) {
    const o = v * 3, s = base[o] > 0 ? 1 : -1, k = step01(SHOE_TOP, SHOE_TOP - 0.018, base[o + 1]) * 0.009 + 0.004, z = base[o + 2]; extra[v * 4] = 1;
    for (let r = 0; r < 3; r += 1) pos[o + r] += up[o + r] * k;
    const front = step01(0.0, 0.045, z); if (!front) continue;
    const far = z < 0.04 ? z : 0.04 + (z - 0.04) * 1.17, turn = Math.atan2(base[o + 1] - along(TOE_BOX, far, 3) * 0.32, base[o] * s - along(TOE_BOX, far, 1)), at = toeBox(far, turn);
    const [a, b, c, d] = [toeBox(far, turn + 0.05), toeBox(far, turn - 0.05), toeBox(Math.min(0.151, far + 0.002), turn), toeBox(far - 0.002, turn)], u = a.map((x, r) => x - b[r]), w = c.map((x, r) => x - d[r]);
    const out = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...out) || 1; facing.set(v, [s * out[0] / l, out[1] / l, out[2] / l, front]);
    pos[o] += (s * at[0] - pos[o]) * front; pos[o + 1] += (at[1] - pos[o + 1]) * front; pos[o + 2] += (at[2] - pos[o + 2]) * front;
  }
}

/** The sculpted face is a blank one. The corners of the mouth lift by three millimetres and the cheeks follow, so it looks at ease. */
function ease(fig: Figure, pos: Float32Array, extra: Float32Array): void {
  const near = (v: number, y: number, x: number, r: number) => Math.exp(-(((Math.abs(fig.base[v * 3]) - x) / r) ** 2) - ((fig.base[v * 3 + 1] - y) / (r * 0.8)) ** 2);
  for (let v = 0; v < fig.count; v += 1) {
    if (extra[v * 4 + 3] < 0.5 || fig.base[v * 3 + 2] < 0.07) continue;
    const corner = near(v, 1.5095, 0.026, 0.011), cheek = near(v, 1.538, 0.039, 0.017);
    pos[v * 3 + 1] += 0.0032 * corner + 0.001 * cheek; pos[v * 3 + 2] += 0.0016 * cheek - 0.0008 * corner;
  }
}

/** Lets taps and the page go first between two pieces of work. */
const breather = () => new Promise<void>((done) => { setTimeout(done); });

/** How far muscles show on bare skin: an ordinary adult who moves often. 1 is the sculpted definition. */
const DEFINITION = 0.38;

/** Dresses the figure. Runs once, in short pieces, while the still picture stands in. */
export async function buildSurface(fig: Figure, bones: readonly string[]): Promise<Surface> {
  const { count, base, height } = fig, raise = new Float32Array(count), extra = new Float32Array(count * 4);
  const isArm = bones.map((n) => /^(hum|ulna|rad|elbH|hand|th[ABC]|[imrl]\d)/.test(n)), isHead = bones.map((n) => n === 'head');
  for (let v = 0; v < count; v += 1) {
    let arm = 0, head = 0; for (let k = 0; k < 4; k += 1) { const w = fig.weights[v * 4 + k] / 255, b = fig.bones[v * 4 + k]; if (isArm[b]) arm += w; if (isHead[b]) head += w; }
    const hair = head > 0.5 ? step01(0, 0.026, -hairAt(base[v * 3], base[v * 3 + 1], base[v * 3 + 2])) : 0;
    raise[v] = height[v] * DEFINITION + hair * 0.01;
    extra[v * 4] = fig.ao[v]; extra[v * 4 + 2] = arm; extra[v * 4 + 3] = head;
  }
  await breather();
  // Which way some points face, where the triangles round them would say otherwise: toe boxes and hems. The last number is by how much.
  const pos = lift(fig, raise), facing = new Map<number, number[]>();
  await breather(); shoes(fig, pos, extra, facing);
  await breather(); await cloth(fig, pos, extra, facing);
  await breather();
  for (let v = 1; v < pos.length; v += 3) pos[v] = Math.max(0, pos[v]);
  ease(fig, pos, extra);
  const nor = normals(pos, fig.indices);
  facing.forEach(([x, y, z, k], v) => { const o = v * 3; [x, y, z].forEach((t, r) => { nor[o + r] += (t - nor[o + r]) * k; }); });
  return { pos, nor, extra };
}
