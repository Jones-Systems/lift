// Dresses the figure: a loose T-shirt, shorts to just above the knee, short hair and plain shoes, all shaped from the
// skin of the body standing still. The shader colours them along the same lines (see `dressGLSL`).
import type { Figure } from './asset';

/** Where the lips meet, and the left eyeball with its radius. */
const LIPS = 1.5063;
export const EYE = [0.0329, 1.578, 0.1218], EYE_R = 0.0144;
export type Surface = { /** The bare body standing still, by which the shader tells cloth from skin. */ rest: Float32Array; pos: Float32Array; nor: Float32Array; /** Contact shade, share of arm, share of head. */ extra: Float32Array };
/** How much of the muscle relief shows on bare skin. 1 is a carved athlete; this is somebody who simply trains. */
const RELIEF = 0.38;

/** The upper trapezius between neck and shoulder swells when the shoulder rises: where, how wide, by what share of the rise, and from what rise on. In metres. */
export const SWELL = { at: [0.138, 1.405, 0.0], size: [0.052, 0.06, 0.065], share: 0.26, from: 0.015 };
/** Which way and how far it swells now. `row` holds a turn and a place for every bone. */
export function swell(row: ArrayLike<number>, bind: readonly number[][], names: readonly string[], side: string): number[] {
  const t = names.indexOf('thorax') * 7, c = names.indexOf('clav' + side), s = names.indexOf('scap' + side), [x, y, z, w] = [row[t], row[t + 1], row[t + 2], row[t + 3]];
  const up = [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)], rise = up.reduce((n, u, k) => n + u * (row[s * 7 + 4 + k] - row[c * 7 + 4 + k]), 0) - (bind[s][1] - bind[c][1]);
  return up.map((u) => u * SWELL.share * Math.max(0, rise - SWELL.from));
}

function normals(p: Float32Array, f: Uint32Array): Float32Array {
  const n = new Float32Array(p.length);
  for (let i = 0; i < f.length; i += 3) {
    const a = f[i] * 3, b = f[i + 1] * 3, c = f[i + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    n[a] += x; n[a + 1] += y; n[a + 2] += z; n[b] += x; n[b + 1] += y; n[b + 2] += z; n[c] += x; n[c + 1] += y; n[c + 2] += z;
  }
  for (let o = 0; o < n.length; o += 3) { const l = Math.hypot(n[o], n[o + 1], n[o + 2]) || 1; n[o] /= l; n[o + 1] /= l; n[o + 2] /= l; }
  return n;
}

// Where the clothes end, in metres on the body standing still.
const SHIRT_HEM = 0.875, WAIST = 0.965, SHORTS_HEM = 0.575, SHOE_TOP = 0.088, SOCK_TOP = 0.15, SHOULDER = [0.176, 1.338, -0.0045], ELBOW = [0.2925, 1.0936, -0.0031], SLEEVE = 0.63;
const UPPER = ELBOW.map((e, k) => e - SHOULDER[k]), UPPER_SQ = UPPER.reduce((n, u) => n + u * u, 0), UPPER_LONG = Math.sqrt(UPPER_SQ);
const step01 = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** 0 at the shoulder, 1 at the elbow. */
const alongArm = (x: number, y: number, z: number) => ((Math.abs(x) - SHOULDER[0]) * UPPER[0] + (y - SHOULDER[1]) * UPPER[1] + (z - SHOULDER[2]) * UPPER[2]) / UPPER_SQ;
/** Each of these is below 0 inside the garment, or the hair, and says how far a point lies from its edge. */
const shirtAt = (x: number, y: number, z: number, arm: number) => arm > 0.5 ? (alongArm(x, y, z) - SLEEVE) * UPPER_LONG : Math.max(y - (1.436 - 0.5 * z), SHIRT_HEM - y);
const shortsAt = (y: number, arm: number) => arm > 0.5 ? 1 : Math.max(SHORTS_HEM - y, y - WAIST);
/** The hairline by the way round the head, 0 at the forehead: a little back at the temples, a short sideburn, over the ear and down to the nape. */
const hairAt = (x: number, y: number, z: number) => { const a = Math.atan2(Math.abs(x), z - 0.045); return 1.64 + 0.009 * step01(0.25, 0.6, a) - 0.084 * step01(0.75, 1.3, a) + 0.03 * step01(1.35, 1.52, a) - 0.1 * step01(1.75, 2.5, a) - y; };

const v3 = (v: readonly number[]) => `vec3(${v.map((x) => x.toFixed(4))})`;
/** The same lines for the shader. */
export const dressGLSL = `
float shirtAt(vec3 p, float arm){ vec3 a=vec3(abs(p.x),p.yz)-${v3(SHOULDER)}; return arm>.5?(dot(a,${v3(UPPER)})/${UPPER_SQ.toFixed(5)}-${SLEEVE.toFixed(3)})*${UPPER_LONG.toFixed(4)}:max(p.y-(1.436-.5*p.z),${SHIRT_HEM.toFixed(3)}-p.y); }
float shortsAt(vec3 p, float arm){ return arm>.5?1.:max(${SHORTS_HEM.toFixed(3)}-p.y,p.y-${WAIST.toFixed(3)}); }
float hairAt(vec3 p){ float a=atan(abs(p.x),p.z-.045); return 1.64+.009*smoothstep(.25,.6,a)-.084*smoothstep(.75,1.3,a)+.03*smoothstep(1.35,1.52,a)-.1*smoothstep(1.75,2.5,a)-p.y; }
const float SHOE=${SHOE_TOP.toFixed(3)}, SOCK=${SOCK_TOP.toFixed(3)};`;

/** Raises the skin by the muscle relief. A triangle that lies turned over would show as a black speck, so its corners slide to the middle of the points around them. */
function relief(fig: Figure, raise: Float32Array): Float32Array {
  const { base, indices: f } = fig, up = normals(base, f), pos = base.map((x, o) => x + up[o] * raise[(o / 3) | 0]);
  const turned = (i: number) => { const a = f[i] * 3, b = f[i + 1] * 3, c = f[i + 2] * 3; let d = 0; for (let k = 0; k < 3; k += 1) { const m = (k + 1) % 3, n = (k + 2) % 3; d += ((pos[b + m] - pos[a + m]) * (pos[c + n] - pos[a + n]) - (pos[b + n] - pos[a + n]) * (pos[c + m] - pos[a + m])) * (up[a + k] + up[b + k] + up[c + k]); } return d <= 0; };
  for (let pass = 0; pass < 24; pass += 1) {
    const over = new Map<number, number[]>();
    for (let i = 0; i < f.length; i += 3) if (turned(i)) for (let k = 0; k < 3; k += 1) over.set(f[i + k], [0, 0, 0, 0]);
    if (!over.size) break;
    // Corners that will not settle go back towards the plain skin, where nothing is folded.
    if (pass >= 14) { for (const v of over.keys()) for (let k = 0; k < 3; k += 1) pos[v * 3 + k] = (pos[v * 3 + k] + base[v * 3 + k]) / 2; continue; }
    for (let i = 0; i < f.length; i += 1) { const sum = over.get(f[i]); if (sum) for (const j of [i - (i % 3) + ((i + 1) % 3), i - (i % 3) + ((i + 2) % 3)]) { for (let k = 0; k < 3; k += 1) sum[k] += pos[f[j] * 3 + k]; sum[3] += 1; } }
    for (const [v, sum] of over) for (let k = 0; k < 3; k += 1) pos[v * 3 + k] = sum[k] / sum[3];
  }
  return pos;
}

/** Moves the points in `own` towards the middle of their neighbours, `passes` times over, each by its own share. */
function smooth(fig: Figure, pos: Float32Array, own: readonly number[], share: (v: number, pass: number) => number, passes: number): void {
  const { indices, count } = fig, mine = new Uint8Array(count), f: number[] = [], sum = new Float32Array(count * 3), n = new Float32Array(count);
  for (const v of own) mine[v] = 1;
  for (let i = 0; i < indices.length; i += 3) if (mine[indices[i]] || mine[indices[i + 1]] || mine[indices[i + 2]]) f.push(indices[i], indices[i + 1], indices[i + 2]);
  for (const v of f) n[v] += 2;
  for (let pass = 0; pass < passes; pass += 1) {
    sum.fill(0);
    for (let i = 0; i < f.length; i += 3) { const a = f[i] * 3, b = f[i + 1] * 3, c = f[i + 2] * 3; for (let r = 0; r < 3; r += 1) { const x = pos[a + r], y = pos[b + r], z = pos[c + r]; sum[a + r] += y + z; sum[b + r] += x + z; sum[c + r] += x + y; } }
    for (const v of own) { const k = share(v, pass); if (k) for (let r = 0; r < 3; r += 1) pos[v * 3 + r] += (sum[v * 3 + r] / n[v] - pos[v * 3 + r]) * k; }
  }
}

/** Points close to where a garment ends slide onto its edge, so a hem is one clean line and not a row of triangle corners. */
function trim(at: Float32Array, o: number, arm: number): void {
  const near = 0.0042, [x, y, z] = [at[o], at[o + 1], at[o + 2]], line = (d: number) => Math.abs(d) < near;
  if (arm > 0.5) { const d = (alongArm(x, y, z) - SLEEVE) * UPPER_LONG; if (line(d)) for (let k = 0; k < 3; k += 1) at[o + k] -= d * UPPER[k] / UPPER_LONG * (k || x > 0 ? 1 : -1); return; }
  const collar = y - (1.436 - 0.5 * z), hem = [SHIRT_HEM, SHORTS_HEM, SHOE_TOP].find((h) => line(y - h));
  if (hem) at[o + 1] = hem; else if (line(collar)) at[o + 1] = y - collar;
}

export function buildSurface(plain: Figure): Surface {
  const fig = { ...plain, base: plain.base.slice() }, { count, base, height, indices } = fig, raise = new Float32Array(count), extra = new Float32Array(count * 3), cloth = new Float32Array(count), out = new Float32Array(count), cover: number[] = [], feet: number[] = [], scalp: number[] = [];
  const isArm = fig.joints.map((n) => /^(hum|ulna|rad|elbH|hand|th[ABC]|[imrl]\d)/.test(n)), isHead = fig.joints.map((n) => n === 'head');
  for (let v = 0; v < count; v += 1) {
    let arm = 0, head = 0; for (let k = 0; k < 4; k += 1) { const w = fig.weights[v * 4 + k] / 255, b = fig.bones[v * 4 + k]; if (isArm[b]) arm += w; if (isHead[b]) head += w; }
    trim(base, v * 3, arm);
    const x = base[v * 3], y = base[v * 3 + 1], z = base[v * 3 + 2], inside = (d: number) => step01(0.001, -0.013, d), shirt = inside(shirtAt(x, y, z, arm)), shorts = inside(shortsAt(y, arm)), wear = Math.max(shirt, shorts);
    // Hair is short at the sides and fuller on top.
    const hair = head > 0.5 ? step01(-0.002, 0.026, -hairAt(x, y, z)) * (0.0035 + 0.0085 * step01(1.6, 1.668, y)) * (1 + 0.16 * Math.sin(x * 130 + z * 40) * Math.sin(z * 110 + 2)) : 0;
    raise[v] = height[v] * RELIEF * (1 - wear) + hair;
    // Cloth hangs further from the body towards each hem, in a few long folds.
    const round = Math.atan2(x, z - 0.02), low = step01(1.25, SHIRT_HEM, y), end = step01(0.1, SLEEVE, alongArm(x, y, z)), leg = step01(0.85, SHORTS_HEM, y);
    const belly = 0.016 * Math.exp(-(((y - 1.02) / 0.11) ** 2) - (x / 0.12) ** 2) * step01(0.02, 0.09, z);
    const shirtOut = arm > 0.5 ? 0.006 + 0.008 * end : 0.006 + belly + 0.012 * low + 0.0028 * low * Math.sin(round * 9 + y * 16) + 0.0016 * low * Math.sin(round * 5 - y * 31);
    const shortsOut = 0.006 + 0.013 * leg + 0.0024 * leg * Math.sin(Math.atan2(Math.abs(x) - 0.11, z - 0.01) * 5 + y * 20);
    out[v] = Math.max(shirt * shirtOut, shorts * shortsOut); cloth[v] = wear;
    if (wear > 0) cover.push(v); if (y < SHOE_TOP) feet.push(v); if (hair > 0.001) scalp.push(v);
    extra.set([fig.ao[v], arm, head], v * 3);
  }
  const pos = relief(fig, raise);
  smooth(fig, pos, scalp, () => 0.5, 8);
  // The scan has its mouth a little open. Closed lips look calmer, and no daylight shows between them.
  for (let v = 0; v < count; v += 1) { const x = base[v * 3], y = base[v * 3 + 1] - LIPS; if (base[v * 3 + 2] > 0.13 && Math.abs(y) < 0.016 && Math.abs(x) < 0.03) pos[v * 3 + 1] -= Math.sign(y) * 0.0024 * Math.exp(-(((Math.abs(y) - 0.002) / 0.006) ** 2)) * step01(0.029, 0.016, Math.abs(x)); }
  // Cloth bridges the grooves of the body instead of following them.
  smooth(fig, pos, cover, (v) => 0.6 * cloth[v], 46);
  const lift = normals(pos, indices);
  for (const v of cover) for (let k = 0; k < 3; k += 1) pos[v * 3 + k] += lift[v * 3 + k] * out[v];
  // Shoes: the toes melt together, then the whole foot grows a little. The heel and instep keep their shape after a few rounds.
  smooth(fig, pos, feet, (v, pass) => pass < 14 || base[v * 3 + 2] > 0.085 ? 0.7 : 0, 200);
  const up = normals(pos, indices);
  for (const v of feet) { const toe = step01(0.06, 0.13, base[v * 3 + 2]), k = step01(SHOE_TOP, SHOE_TOP - 0.014, base[v * 3 + 1]) * (0.009 + 0.01 * toe) + 0.004; for (let r = 0; r < 3; r += 1) pos[v * 3 + r] += up[v * 3 + r] * k; }
  for (let v = 1; v < pos.length; v += 3) pos[v] = Math.max(0, pos[v]);
  return { rest: base, pos, nor: normals(pos, indices), extra };
}
