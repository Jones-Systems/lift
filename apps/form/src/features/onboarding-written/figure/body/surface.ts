// Shapes the scanned body for the page: quiet muscles, a loose T-shirt, long shorts, shoes and short hair.
// Adapted from the motion engine's reference view. Clothes lie on the body standing still, so they stay put as it moves;
// the shader paints with the same lines (see `dressGLSL`).
import { cutAlong, type Figure } from './asset';

export type Surface = { /** The mesh with its hems cut in. */ figure: Figure; pos: Float32Array; nor: Float32Array; /** Where each point lies on the bare resting body, for painting. */ rest: Float32Array; /** Contact shade, how far cloth hangs off the body, share of arm, share of head. */ extra: Float32Array };

/** Heights on the resting body, in metres: the hems of the shorts and the T-shirt, the edge of the shoe and the sock. */
export const SHORTS_HEM = 0.535, TEE_HEM = 0.875, SHOE_TOP = 0.088, SOCK_TOP = 0.15;
/** The sleeve ends this far down the upper arm, 0 at the shoulder and 1 at the elbow. */
export const SLEEVE = 0.62;
const SHOULDER = [0.176, 1.338, -0.0045], ELBOW = [0.29246, 1.09357, -0.00313];
const UPPER = ELBOW.map((e, k) => e - SHOULDER[k]), UPPER_LONG = Math.hypot(...UPPER);
/** The left eyeball. */
export const EYE = [0.0329, 1.578, 0.1218], EYE_R = 0.0144;
/** Where the left heel stands, and which way the foot points. */
const HEEL = [0.17646, -0.088], ALONG = [0.34026, 0.94033];
const vec3 = (v: readonly number[]) => `vec3(${v.map((x) => x.toFixed(5))})`;

/** The upper trapezius between neck and shoulder swells when the shoulder rises: where, how wide, by what share of the rise, and from what rise on. In metres. */
export const SWELL = { at: [0.138, 1.405, 0.0], size: [0.052, 0.06, 0.065], share: 0.26, from: 0.015 };
/** Which way and how far it swells now. `row` holds a turn and a place for every bone. */
export function swell(row: ArrayLike<number>, bind: readonly number[][], names: readonly string[], side: string): number[] {
  const t = names.indexOf('thorax') * 7, c = names.indexOf('clav' + side), s = names.indexOf('scap' + side), [x, y, z, w] = [row[t], row[t + 1], row[t + 2], row[t + 3]];
  const up = [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)], rise = up.reduce((n, u, k) => n + u * (row[s * 7 + 4 + k] - row[c * 7 + 4 + k]), 0) - (bind[s][1] - bind[c][1]);
  return up.map((u) => u * SWELL.share * Math.max(0, rise - SWELL.from));
}
/** How much of the swell a point of the figure takes: 1 in the middle, fading to nothing. The shader works out the same. */
export const swellAt = (x: number, y: number, z: number): number => Math.exp(-[Math.abs(x), y, z].reduce((n, p, r) => n + ((p - SWELL.at[r]) / SWELL.size[r]) ** 2, 0));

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

const step01 = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Metres past the edge of the T-shirt: below 0 inside it, above 0 on bare skin. */
export function teeAt(x: number, y: number, z: number, arm: number, head: number): number {
  if (head > 0.5) return 1;
  const ax = Math.abs(x);
  if (arm > 0.5) return ((ax - SHOULDER[0]) * UPPER[0] + (y - SHOULDER[1]) * UPPER[1] + (z - SHOULDER[2]) * UPPER[2]) / UPPER_LONG - SLEEVE * UPPER_LONG;
  // A round neck: a shallow curve under the collar bones, higher at the back.
  const front = step01(-0.03, 0.045, z); return Math.max(y - (1.432 - 0.064 * front + (4 + 8 * front) * x * x), TEE_HEM - y);
}
/** Metres past the hair line. Below 0 inside the hair. */
export function hairAt(x: number, y: number, z: number): number {
  const temple = Math.max(0, Math.abs(x) - 0.018), front = step01(0.045, 0.085, z);
  return 1.5 + 0.13 * step01(-0.05, 0.062, z) + front * (0.004 + 0.55 * temple * step01(0.075, 0.04, Math.abs(x))) - y;
}
/** The same lines for the shader. */
export const dressGLSL = `
float teeAt(vec3 p, float arm, float head){ if(head>.5) return 1.; vec3 q=vec3(abs(p.x),p.yz);
  if(arm>.5){ vec3 d=ELBOW-SHOULDER; return (dot(q-SHOULDER,d)/dot(d,d)-SLEEVE)*length(d); }
  float front=smoothstep(-.03,.045,p.z); return max(p.y-(1.432-.064*front+(4.+8.*front)*p.x*p.x),TEEHEM-p.y); }
/** Along the shoe from the heel, and across it. */
vec2 onShoe(vec3 p){ vec2 q=vec2(abs(p.x),p.z)-vec2(HEEL); return vec2(dot(q,vec2(ALONG)),q.x*vec2(ALONG).y-q.y*vec2(ALONG).x); }
float hairAt(vec3 p){ float ax=abs(p.x); return 1.5+.13*smoothstep(-.05,.062,p.z)+smoothstep(.045,.085,p.z)*(.004+.55*max(0.,ax-.018)*(1.-smoothstep(.04,.075,ax)))-p.y; }`
  .replaceAll('ELBOW', vec3(ELBOW)).replaceAll('SHOULDER', vec3(SHOULDER)).replace('SLEEVE', SLEEVE.toFixed(3)).replace('TEEHEM', TEE_HEM.toFixed(3)).replaceAll('HEEL', HEEL.join()).replaceAll('ALONG', ALONG.join());

/** The corners that share a triangle with each point, one list after another. */
type Around = { from: Uint32Array; list: Uint32Array };
function around(f: Uint32Array, count: number): Around {
  const from = new Uint32Array(count + 1), list = new Uint32Array(f.length * 2); for (const v of f) from[v + 1] += 2; for (let v = 0; v < count; v += 1) from[v + 1] += from[v];
  const next = from.slice(); for (let i = 0; i < f.length; i += 3) { const [a, b, c] = [f[i], f[i + 1], f[i + 2]]; list[next[a]++] = b; list[next[a]++] = c; list[next[b]++] = c; list[next[b]++] = a; list[next[c]++] = a; list[next[c]++] = b; }
  return { from, list };
}
/** Moves points toward the middle of their neighbours, `passes` times. `own` says how much each one gives way. */
function relax(pos: Float32Array, near: Around, own: ArrayLike<number>, passes: number): void {
  const moving: number[] = []; for (let v = 0; v < own.length; v += 1) if (own[v] > 0 && near.from[v + 1] > near.from[v]) moving.push(v);
  const now = new Float32Array(moving.length * 3), { from, list } = near;
  for (let pass = 0; pass < passes; pass += 1) {
    for (let m = 0; m < moving.length; m += 1) {
      const v = moving[m], a = from[v], b = from[v + 1], k = 0.7 * own[v]; let x = 0, y = 0, z = 0; for (let i = a; i < b; i += 1) { const o = list[i] * 3; x += pos[o]; y += pos[o + 1]; z += pos[o + 2]; }
      const n = b - a, o = v * 3; now[m * 3] = pos[o] + (x / n - pos[o]) * k; now[m * 3 + 1] = pos[o + 1] + (y / n - pos[o + 1]) * k; now[m * 3 + 2] = pos[o + 2] + (z / n - pos[o + 2]) * k;
    }
    for (let m = 0; m < moving.length; m += 1) { const o = moving[m] * 3; pos[o] = now[m * 3]; pos[o + 1] = now[m * 3 + 1]; pos[o + 2] = now[m * 3 + 2]; }
  }
}
/** A shoe, measured along the left foot from the heel and across it: [along, inner edge, outer edge, height of the upper], in metres. */
const LAST: readonly (readonly [number, number, number, number])[] = [
  [-0.034, -0.006, 0.0, 0.05], [-0.028, -0.022, 0.017, 0.085], [-0.014, -0.036, 0.03, 0.12], [0.01, -0.045, 0.036, 0.12], [0.05, -0.05, 0.039, 0.12], [0.09, -0.05, 0.044, 0.1], [0.12, -0.052, 0.052, 0.082],
  [0.145, -0.055, 0.0545, 0.0675], [0.165, -0.0565, 0.0535, 0.0585],
];
const MIDDLE_Y = 0.02;
function lastAt(s: number): number[] {
  const n = LAST.length - 1, x = Math.min(LAST[n][0], Math.max(LAST[0][0], s)); let i = 0; while (i < n - 1 && x > LAST[i + 1][0]) i += 1;
  const [a, b] = [LAST[i], LAST[i + 1]], t = (x - a[0]) / (b[0] - a[0]); return [1, 2, 3].map((k) => a[k] + (b[k] - a[k]) * t);
}
/** From here on the shoe is one rounded toe box, leaning in toward the big toe. */
const TOE = { from: 0.165, long: 0.087, lean: 0.021 };
/** Below 1 inside the shoe, 1 on its surface: a rounded upper over a flat sole. */
function shoeAt(s: number, c: number, y: number): number {
  const [inner, outer, top] = lastAt(Math.min(s, TOE.from)), ahead = Math.max(0, s - TOE.from) / TOE.long, mid = (inner + outer) / 2 - TOE.lean * ahead * ahead, half = (outer - inner) / 2, up = y > MIDDLE_Y;
  return Math.abs((c - mid) / half) ** 2.4 + Math.abs((y - MIDDLE_Y) / (up ? top - MIDDLE_Y : MIDDLE_Y)) ** (up ? 2.3 : 5) + ahead ** 2.4;
}
/** Goes straight out from the middle of the foot to the skin of the shoe. */
function toShoe(s: number, c: number, y: number): number[] {
  const [inner, outer] = lastAt(Math.min(s, TOE.from)), middle = [Math.min(s, TOE.from), (inner + outer) / 2, MIDDLE_Y], way = [s - middle[0], c - middle[1], y - middle[2]], l = Math.hypot(...way) || 1; let lo = 0, hi = 0.14;
  for (let i = 0; i < 18; i += 1) { const m = (lo + hi) / 2; if (shoeAt(middle[0] + way[0] / l * m, middle[1] + way[1] / l * m, middle[2] + way[2] / l * m) < 1) lo = m; else hi = m; }
  return middle.map((x, i) => x + way[i] / l * lo);
}
/** Fits the bare feet into shoes. Every point goes straight out from the middle of the foot to the shoe; the ankle keeps its own shape. */
function shoes(fig: Figure, pos: Float32Array, rest: Float32Array): (nor: Float32Array) => void {
  const { base, count } = fig, own: [number, number, number[]][] = [];
  for (let v = 0; v < count; v += 1) {
    const y = base[v * 3 + 1]; if (y > SHOE_TOP + 1e-4) continue;
    const side = base[v * 3] < 0 ? -1 : 1, x = Math.abs(base[v * 3]) - HEEL[0], z = base[v * 3 + 2] - HEEL[1], s0 = x * ALONG[0] + z * ALONG[1], c = x * ALONG[1] - z * ALONG[0];
    const s = s0 < 0.02 ? 0.02 + (s0 - 0.02) * 1.3 : s0, k = Math.max(step01(0.075, 0.13, s), step01(0.07, 0.04, y)), to = toShoe(s, c, y);
    const at = [side * (HEEL[0] + to[0] * ALONG[0] + to[1] * ALONG[1]), Math.max(0, to[2]), HEEL[1] + to[0] * ALONG[1] - to[1] * ALONG[0]], grow = 0.006 + 0.003 * step01(SHOE_TOP, SHOE_TOP - 0.015, y);
    const n = [0, 1, 2].map((j) => { const q = [...to]; q[j] += 0.001; const w = [...to]; w[j] -= 0.001; return shoeAt(q[0], q[1], q[2]) - shoeAt(w[0], w[1], w[2]); });
    const up = [side * (n[0] * ALONG[0] + n[1] * ALONG[1]), n[2], n[0] * ALONG[1] - n[1] * ALONG[0]], l = Math.hypot(...up) || 1; own.push([v, k, up.map((d) => d / l)]);
    for (let j = 0; j < 3; j += 1) { const bare = pos[v * 3 + j] + up[j] / l * grow; pos[v * 3 + j] = bare + (at[j] - bare) * k; if (k > 0) rest[v * 3 + j] += (at[j] - rest[v * 3 + j]) * k; }
  }
  // Toes lie folded inside the shoe, so the light on it comes from the shoe's own shape.
  return (nor) => { for (const [v, k, up] of own) { const n = up.map((d, j) => nor[v * 3 + j] * (1 - k) + d * k), l = Math.hypot(...n) || 1; for (let j = 0; j < 3; j += 1) nor[v * 3 + j] = n[j] / l; } };
}

/** Metres past the nearest hem that a point belongs to. */
const hemAt = (x: number, y: number, z: number, arm: number, head: number): number => (arm < 0.5 && y < TEE_HEM - 0.1 ? SHORTS_HEM - y : teeAt(x, y, z, arm, head));

/** How much of the baked muscle shape shows on bare arms and legs. */
const DEFINITION = 0.34;
/** Cloth ends in a small ledge, this far below its hem. */
export const LEDGE = 0.007;

/** Where shaping has turned a small triangle over, its points move toward their neighbours until it lies flat again. */
function unfold(fig: Figure, pos: Float32Array, up: Float32Array, near: ReturnType<typeof around>): void {
  const f = fig.indices, base = fig.base;
  for (let pass = 0; pass < 24; pass += 1) {
    const hold = new Float32Array(fig.count); let turned = 0;
    for (let i = 0; i < f.length; i += 3) {
      const a = f[i] * 3, b = f[i + 1] * 3, c = f[i + 2] * 3; if (Math.min(base[a + 1], base[b + 1], base[c + 1]) < SHOE_TOP) continue;
      const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], wx = pos[c] - pos[a], wy = pos[c + 1] - pos[a + 1], wz = pos[c + 2] - pos[a + 2];
      const facing = (uy * wz - uz * wy) * (up[a] + up[b] + up[c]) + (uz * wx - ux * wz) * (up[a + 1] + up[b + 1] + up[c + 1]) + (ux * wy - uy * wx) * (up[a + 2] + up[b + 2] + up[c + 2]);
      if (facing < 0) { turned += 1; hold[f[i]] = 1; hold[f[i + 1]] = 1; hold[f[i + 2]] = 1; }
    }
    if (!turned) return;
    relax(pos, near, hold, 2);
  }
}

/** Takes a few hundred milliseconds of work on a phone, so it stops for breath between steps and a tap is never kept waiting. */
export async function buildSurface(scan: Figure, bones: readonly string[]): Promise<Surface> {
  const breath = () => new Promise<void>((done) => { setTimeout(done, 0); });
  const isArm = bones.map((n) => /^(hum|ulna|rad|elbH|hand|th[ABC]|[imrl]\d)/.test(n)), isHead = bones.map((n) => n === 'head');
  const share = (f: Figure, v: number): [arm: number, head: number] => { let arm = 0, head = 0; for (let k = 0; k < 4; k += 1) { const w = f.weights[v * 4 + k] / 255, b = f.bones[v * 4 + k]; if (isArm[b]) arm += w; if (isHead[b]) head += w; } return [arm, head]; };
  const hem = (v: number, f: Figure) => { const [arm, head] = share(f, v); return hemAt(f.base[v * 3], f.base[v * 3 + 1], f.base[v * 3 + 2], arm, head); };
  let fig = cutAlong(scan, hem, 0); await breath(); fig = cutAlong(cutAlong(fig, hem, LEDGE), (v, f) => f.base[v * 3 + 1], SHOE_TOP); await breath();
  const { count, base, height } = fig, extra = new Float32Array(count * 4), up = normals(base, fig.indices);
  const pos = Float32Array.from(base), from = Float32Array.from(base), shares = new Float32Array(count * 2), loose = new Float32Array(count), flat = new Float32Array(count), hair = new Float32Array(count);
  for (let v = 0; v < count; v += 1) shares.set(share(fig, v), v * 2);
  for (let v = 0; v < count; v += 1) {
    const arm = shares[v * 2], head = shares[v * 2 + 1], x = from[v * 3], y = from[v * 3 + 1], z = from[v * 3 + 2], room = Math.min(1, Math.max(0, fig.ao[v] * 1.7 - 0.25));
    const tee = teeAt(x, y, z, arm, head), inTee = 1 - step01(0, LEDGE, tee), inShorts = arm < 0.5 && head < 0.5 && y < TEE_HEM + 0.06 ? step01(SHORTS_HEM - LEDGE, SHORTS_HEM, y) : 0;
    // Cloth hangs from the shoulders and the waist, so it stands off the body most at its hems.
    const sleeve = step01(0.25, 0.8, arm), hang = 0.0165 * step01(1.25, TEE_HEM, y) * (1 - sleeve) + 0.0145 * (arm > 0.5 ? step01(-0.12, 0, tee) : 0) * sleeve;
    const belly = arm < 0.5 ? Math.exp(-(((y - 1.03) / 0.09) ** 2) - (x / 0.12) ** 2) * step01(0, 0.06, z) * 0.018 + Math.exp(-(((y - 1.05) / 0.07) ** 2)) * step01(0.07, 0.13, Math.abs(x)) * 0.007 : 0;
    const thick = Math.max(inTee * (0.0045 + hang), inShorts * (0.007 + 0.019 * step01(0.82, SHORTS_HEM, y))) * (0.3 + 0.7 * room);
    flat[v] = Math.max(inTee, inShorts); hair[v] = head > 0.5 ? step01(0, 0.016, -hairAt(x, y, z)) : 0;
    // Short at the sides, a little longer on top.
    loose[v] = thick + belly + hair[v] * (0.005 + 0.011 * step01(1.6, 1.665, y));
    const muscle = height[v] * DEFINITION * (1 - flat[v]); for (let r = 0; r < 3; r += 1) pos[v * 3 + r] += up[v * 3 + r] * muscle;
    extra.set([fig.ao[v], flat[v], arm, head], v * 4);
  }
  await breath();
  // Hems hold still while the cloth between them is smoothed, so they stay straight.
  const inner = flat.map((w, v) => { const y = from[v * 3 + 1], tee = teeAt(from[v * 3], y, from[v * 3 + 2], shares[v * 2], shares[v * 2 + 1]); return w * step01(0.003, 0.022, Math.min(Math.abs(tee), Math.abs(y - SHORTS_HEM))); });
  const near = around(fig.indices, count); await breath(); relax(pos, near, inner, 60); await breath(); relax(pos, near, inner.map((w, v) => (from[v * 3 + 1] < TEE_HEM + 0.02 && shares[v * 2] < 0.5 ? w : 0)), 90); relax(pos, near, hair, 12);
  // Cloth stands off along an evened-out direction: near a hem the triangles are too small to point one way.
  const out = Float32Array.from(up); relax(out, near, flat.map((w) => (w > 0 ? 1 : 0)), 24); for (let v = 0; v < count; v += 1) { const l = Math.hypot(out[v * 3], out[v * 3 + 1], out[v * 3 + 2]) || 1; for (let r = 0; r < 3; r += 1) out[v * 3 + r] /= l; }
  for (let v = 0; v < count; v += 1) {
    if (!loose[v]) continue;
    // Beside a hem it stands off square to the edge, or the edge would come out ragged.
    if (flat[v] > 0) {
      const p = [from[v * 3], from[v * 3 + 1], from[v * 3 + 2]], edge = (q: number[]) => hemAt(q[0], q[1], q[2], shares[v * 2], shares[v * 2 + 1]), d = edge(p), close = 1 - step01(LEDGE * 1.7, 0.035, Math.abs(d));
      if (close) { const g = [0, 1, 2].map((r) => edge(p.map((c, k) => (k === r ? c + 0.001 : c))) - d), l2 = g.reduce((n, c) => n + c * c, 0) || 1, along = g.reduce((n, c, r) => n + c * out[v * 3 + r], 0) / l2 * close, m = [0, 1, 2].map((r) => out[v * 3 + r] - g[r] * along), l = Math.hypot(...m) || 1; for (let r = 0; r < 3; r += 1) out[v * 3 + r] = m[r] / l; }
    }
    for (let r = 0; r < 3; r += 1) pos[v * 3 + r] += out[v * 3 + r] * loose[v];
  }
  await breath();
  const polish = shoes(fig, pos, from);
  for (let v = 1; v < pos.length; v += 3) pos[v] = Math.max(0, pos[v]);
  await breath();
  unfold(fig, pos, up, near);
  await breath();
  // Along a hem the light follows the cloth above it, not the fold beneath, or the edge would look nibbled.
  const edge = Float32Array.from({ length: count }, (_, v) => hemAt(base[v * 3], base[v * 3 + 1], base[v * 3 + 2], shares[v * 2], shares[v * 2 + 1])), above: number[] = [], f = fig.indices;
  for (let i = 0; i < f.length; i += 3) if (Math.max(edge[f[i]], edge[f[i + 1]], edge[f[i + 2]]) < 0.0008) above.push(f[i], f[i + 1], f[i + 2]);
  const nor = normals(pos, f), cloth = normals(pos, Uint32Array.from(above)); for (let v = 0; v < count; v += 1) if (Math.abs(edge[v]) < 0.0008) for (let r = 0; r < 3; r += 1) nor[v * 3 + r] = cloth[v * 3 + r];
  polish(nor);
  return { figure: fig, pos, nor, rest: from, extra };
}
