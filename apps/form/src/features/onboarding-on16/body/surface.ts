// Dresses the sculpted body: narrower shoulders, a soft waist, a loose knitted top, straight trousers, plain shoes and
// short hair. Cloth hangs from what holds it up and bridges hollows, so no muscle shows through. `swell` and `normals` are
// adapted from design/form-figure-engine/view/surface.ts.
import type { AnatomyHeader } from '../../shared/figure3d/body';
import type { Figure } from './asset';
import type { Build } from './looks';

export type Surface = { pos: Float32Array; /** The bare body standing still, with its points slid to the hems. The shader paints by it. */ rest: Float32Array; nor: Float32Array; /** The bones each point follows, and how much, of 255. */ bones: Uint8Array; weights: Uint8Array; indices: Uint32Array; /** Openness to the light, how much of it returns when a limb is lifted, share of arm, share of head. */ extra: Float32Array };
/** The left eyeball. */
export const EYE = [0.0329, 1.5780, 0.1218], EYE_R = 0.0144;
/** Heights of the hems on the body standing still, in metres. */
export const TOP_HEM = 0.845, LEG_HEM = 0.082;
/** The left arm as it was sculpted: shoulder, elbow, wrist. */
const SHOULDER = [0.176, 1.338, -0.0045], ELBOW = [0.29246, 1.09357, -0.00313], WRIST = [0.37542, 0.88401, 0.06323];
const less = (a: readonly number[], b: readonly number[]) => a.map((x, i) => x - b[i]), size = (a: readonly number[]) => Math.hypot(...a), one = (a: readonly number[]) => a.map((x) => x / size(a));
const UP = one(less(ELBOW, SHOULDER)), FORE = one(less(WRIST, ELBOW));
export const ARM = { upper: size(less(ELBOW, SHOULDER)), fore: size(less(WRIST, ELBOW)) };

/** The upper trapezius between neck and shoulder swells when the shoulder rises: where, how wide, by what share of the rise, and from what rise on. In metres. */
export const SWELL = { at: [0.138, 1.405, 0.0], size: [0.052, 0.06, 0.065], share: 0.04, from: 0.015 };
/** Which way and how far it swells now. `row` holds a turn and a place for every bone. */
export function swell(row: ArrayLike<number>, bind: readonly number[][], names: readonly string[], side: string): number[] {
  const t = names.indexOf('thorax') * 7, c = names.indexOf('clav' + side), s = names.indexOf('scap' + side), [x, y, z, w] = [row[t], row[t + 1], row[t + 2], row[t + 3]];
  const up = [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)], rise = up.reduce((n, u, k) => n + u * (row[s * 7 + 4 + k] - row[c * 7 + 4 + k]), 0) - (bind[s][1] - bind[c][1]);
  return up.map((u) => u * SWELL.share * Math.max(0, rise - SWELL.from));
}

/** `off` marks the hems: the narrow ledge under a hem does not bend the light on the cloth above it or on what lies below. */
export function normals(p: Float32Array, f: Uint32Array, off?: Float32Array): Float32Array {
  const n = new Float32Array(p.length);
  for (let i = 0; i < f.length; i += 3) {
    if (off) { const u = off[f[i]], v = off[f[i + 1]], w = off[f[i + 2]]; if ((u === 0 || v === 0 || w === 0) && (u > 0 || v > 0 || w > 0)) continue; }
    const a = f[i] * 3, b = f[i + 1] * 3, c = f[i + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    for (const o of [a, b, c]) { n[o] += x; n[o + 1] += y; n[o + 2] += z; }
  }
  let whole: Float32Array | null = null;
  for (let o = 0; o < n.length; o += 3) if (off && !n[o] && !n[o + 1] && !n[o + 2]) { whole ??= normals(p, f); n.set(whole.subarray(o, o + 3), o); }
  for (let o = 0; o < n.length; o += 3) { const l = Math.hypot(n[o], n[o + 1], n[o + 2]) || 1; n[o] /= l; n[o + 1] /= l; n[o + 2] /= l; }
  return n;
}

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const step01 = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** How far a point moves toward the middle when the shoulders are narrower. Whole arms move as one. */
const inward = (x: number, y: number, arm: number): number => mix(step01(0.05, 0.17, Math.abs(x)) * step01(1.12, 1.3, y), 1, arm) * Math.sign(x);
const ARM_BONE = /^(hum|ulna|rad|elbH|shoH|hand|th[ABC]|[imrl]\d)/;
const boneMove = (name: string, x: number, y: number, by: number): number => by * inward(x, y, ARM_BONE.test(name) ? 1 : 0);
/** The bones of a body with narrower shoulders, as the renderer binds them. */
export const narrowed = (bind: readonly number[][], names: readonly string[], by: number): number[][] => bind.map((b, i) => [b[0] - boneMove(names[i], b[0], b[1], by), ...b.slice(1)]);
/** The same narrowing for the solver. */
export function narrowAnatomy(h: AnatomyHeader, by: number): AnatomyHeader {
  return {
    ...h, joints: h.joints.map((j) => ({ ...j, c: [j.c[0] - boneMove(j.n, j.c[0], j.c[1], by), j.c[1], j.c[2]] })),
    landmarks: Object.fromEntries(Object.entries(h.landmarks).map(([k, v]) => [k, k.startsWith('ulnaHead') ? [v[0] - Math.sign(v[0]) * by, v[1], v[2]] : v])),
  };
}

/** How far down the arm a point lies, in metres from the shoulder joint. */
function down(x: number, y: number, z: number): number {
  const p = [Math.abs(x), y, z], a = less(p, SHOULDER), b = less(p, ELBOW), dot = (u: number[], v: number[]) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
  return Math.min(dot(a, UP), ARM.upper) + Math.max(0, dot(b, FORE));
}
/** Below 0 inside the top: how far a point lies past its neckline, hem or cuff, in metres. */
export function topAt(x: number, y: number, z: number, arm: number, cut: number): number {
  return arm > 0.5 ? down(x, y, z) - cut : Math.max((y - 1.426 - 1.1 * (Math.hypot(x, z) - 0.068) + 0.28 * z) * 0.7, TOP_HEM - y);
}
/** Where hair starts: the height of its edge by the way a point faces, from the forehead round the ear to the nape. */
const EDGE: readonly (readonly [number, number])[] = [[0, 1.6545], [0.36, 1.657], [0.62, 1.661], [0.86, 1.653], [1.06, 1.628], [1.24, 1.594], [1.36, 1.5665], [1.5, 1.566], [1.62, 1.591], [1.86, 1.596], [2.04, 1.576], [2.24, 1.536], [2.5, 1.51], [3.15, 1.5]];
/** Below 0 inside the hair. */
export function hairAt(x: number, y: number, z: number, low: number): number {
  const a = Math.atan2(Math.abs(x), z - 0.045); let i = 0; while (i < EDGE.length - 2 && a > EDGE[i + 1][0]) i += 1;
  const [p, q] = [EDGE[i], EDGE[i + 1]]; return p[1] + (q[1] - p[1]) * step01(0, 1, (a - p[0]) / (q[0] - p[0])) - low - y;
}
const f = (x: number) => x.toFixed(5), v3 = (v: readonly number[]) => `vec3(${v.map(f).join()})`;
/** The same lines for the shader. */
export const dressGLSL = `
float down(vec3 p){ p.x=abs(p.x); return min(dot(p-${v3(SHOULDER)},${v3(UP)}),${f(ARM.upper)})+max(0.,dot(p-${v3(ELBOW)},${v3(FORE)})); }
float topAt(vec3 p, float arm, float cut){ return arm>.5?down(p)-cut:max((p.y-1.426-1.1*(length(p.xz)-.068)+.28*p.z)*.7,${f(TOP_HEM)}-p.y); }
const vec2 EDGE[${EDGE.length}]=vec2[](${EDGE.map(([a, b]) => `vec2(${f(a)},${f(b)})`).join()});
float hairAt(vec3 p, float low){ float a=atan(abs(p.x),p.z-.045), y=EDGE[0].y; for(int i=0;i<${EDGE.length - 1};i++) y=mix(y,EDGE[i+1].y,smoothstep(EDGE[i].x,EDGE[i+1].x,a)); return y-low-p.y; }`;

/** A tube of cloth: how far it stands off an axis, by height along it and by direction round it. */
class Tube {
  readonly r: Float32Array;
  constructor(readonly from: number, readonly step: number, readonly rows: number, readonly round: number) { this.r = new Float32Array(rows * round); }
  put(s: number, a: number, r: number): void { const i = Math.round((s - this.from) / this.step), k = ((Math.round(a / (2 * Math.PI) * this.round) % this.round) + this.round) % this.round; if (i >= 0 && i < this.rows) this.r[i * this.round + k] = Math.max(this.r[i * this.round + k], r); }
  /** Gaps take the mean of what is round them. */
  fill(): void {
    const { r, rows, round } = this;
    for (let pass = 0; pass < 24; pass += 1) { let left = 0; const was = r.slice();
      for (let i = 0; i < rows; i += 1) for (let k = 0; k < round; k += 1) if (!was[i * round + k]) { let n = 0, sum = 0; for (const [a, b] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { const j = i + a; if (j < 0 || j >= rows) continue; const x = was[j * round + (k + b + round) % round]; if (x) { sum += x; n += 1; } } if (n) r[i * round + k] = sum / n; else left += 1; }
      if (!left) break; }
  }
  blur(passes: number, along = 1): void {
    const { r, rows, round } = this;
    for (let pass = 0; pass < passes; pass += 1) { const was = r.slice(); for (let i = 0; i < rows; i += 1) for (let k = 0; k < round; k += 1) { const at = (a: number, b: number) => was[Math.min(rows - 1, Math.max(0, i + a)) * round + (k + b + round) % round]; r[i * round + k] = (2 * at(0, 0) + at(0, 1) + at(0, -1) + along * (at(1, 0) + at(-1, 0))) / (4 + 2 * along); } }
  }
  each(fn: (s: number, a: number, r: number, i: number, k: number) => number): void { for (let i = 0; i < this.rows; i += 1) for (let k = 0; k < this.round; k += 1) this.r[i * this.round + k] = fn(this.from + i * this.step, k / this.round * 2 * Math.PI, this.r[i * this.round + k], i, k); }
  at(s: number, a: number): number {
    const { r, rows, round } = this, y = clamp((s - this.from) / this.step, 0, rows - 1.001), i = Math.floor(y), u = y - i, x = ((a / (2 * Math.PI) * round) % round + round) % round, k = Math.floor(x), w = x - k, n = (k + 1) % round;
    return mix(mix(r[i * round + k], r[i * round + n], w), mix(r[(i + 1) * round + k], r[(i + 1) * round + n], w), u);
  }
}
/** The larger of two lengths, rounded where they cross. */
const larger = (a: number, b: number, round = 0.012) => (a + b + Math.hypot(a - b, round)) / 2;
/** A profile through a few points, straight between them. */
const line = (points: readonly (readonly [number, number])[], x: number): number => { let i = 0; while (i < points.length - 2 && x > points[i + 1][0]) i += 1; const [a, b] = [points[i], points[i + 1]]; return mix(a[1], b[1], clamp((x - a[0]) / (b[0] - a[0]))); };

/** The middle of the left leg by height, and how wide a straight trouser leg is there. */
const LEG_X = [[0.05, 0.176], [0.46, 0.136], [0.62, 0.115], [0.86, 0.09]] as const, LEG_Z = [[0.05, -0.05], [0.28, -0.045], [0.46, -0.016], [0.62, 0.012], [0.86, 0.018]] as const;
const LEG_R = [[0.05, 0.066], [0.3, 0.069], [0.46, 0.075], [0.62, 0.085], [0.86, 0.093]] as const;
const SLEEVE_R = [[0, 0.064], [0.1, 0.059], [0.27, 0.052], [0.4, 0.043]] as const;
const TRUNK_Z = 0.018;

/** Evens a garment out over neighbouring points, without mixing it with the garment or skin next to it. */
function settle(f: Uint32Array, pos: Float32Array, wear: Uint8Array, how: Float32Array, passes: number): void {
  const own: number[] = []; for (let i = 0; i < f.length; i += 3) { const w = wear[f[i]]; if (w && w === wear[f[i + 1]] && w === wear[f[i + 2]]) own.push(f[i], f[i + 1], f[i + 2]); }
  const n = new Float32Array(wear.length), sum = new Float32Array(pos.length), list = [...new Set(own)]; for (const v of own) n[v] += 2;
  for (let pass = 0; pass < passes; pass += 1) {
    sum.fill(0);
    for (let i = 0; i < own.length; i += 3) { const a = own[i] * 3, b = own[i + 1] * 3, c = own[i + 2] * 3; for (let r = 0; r < 3; r += 1) { const x = pos[a + r], y = pos[b + r], z = pos[c + r]; sum[a + r] += y + z; sum[b + r] += x + z; sum[c + r] += x + y; } }
    for (const v of list) { const k = how[v]; if (k > 0) for (let r = 0; r < 3; r += 1) pos[v * 3 + r] += (sum[v * 3 + r] / n[v] - pos[v * 3 + r]) * k; }
  }
}

/**
 * Slides points along the body until every hem runs along whole edges of the mesh, so cloth ends in a clean line and not
 * in a row of teeth. An edge that crosses a hem always has one end nearer to it, and that end moves.
 */
function alongHems(f: Uint32Array, base: Float32Array, off: Float32Array): Float32Array {
  const out = base.slice(), best = new Float32Array(off.length).fill(9), to = new Int32Array(off.length).fill(-1), was = off.slice();
  for (let i = 0; i < f.length; i += 1) {
    const a = f[i], b = f[i - (i % 3) + (i + 1) % 3], p = was[a], q = was[b]; if (!(p < 0 && q > 0 || p > 0 && q < 0) || Math.abs(p) > 0.05 || Math.abs(q) > 0.05) continue;
    const t = p / (p - q), v = t < 0.5 ? a : b, n = t < 0.5 ? b : a, k = Math.min(t, 1 - t); if (k < best[v]) { best[v] = k; to[v] = n; }
  }
  for (let v = 0; v < off.length; v += 1) if (to[v] >= 0) { for (let r = 0; r < 3; r += 1) out[v * 3 + r] += (base[to[v] * 3 + r] - base[v * 3 + r]) * best[v]; off[v] = 0; }
  // The first points past a hem close up behind it, so the cloth ends in an edge with a little dark under it.
  const sum = new Float32Array(off.length * 3), n = new Float32Array(off.length);
  for (let i = 0; i < f.length; i += 1) for (const step of [1, 2]) { const a = f[i], b = f[i - (i % 3) + (i + step) % 3]; if (off[a] > 0 && off[b] === 0) { for (let r = 0; r < 3; r += 1) sum[a * 3 + r] += out[b * 3 + r]; n[a] += 1; } }
  for (let v = 0; v < off.length; v += 1) if (n[v]) { for (let r = 0; r < 3; r += 1) out[v * 3 + r] += (sum[v * 3 + r] / n[v] - out[v * 3 + r]) * 0.93; off[v] *= 0.07; }
  return out;
}

export function buildSurface(fig: Figure, bones: readonly string[], build: Build): Surface {
  const { count, indices } = fig, extra = new Float32Array(count * 4), arms = new Float32Array(count), heads = new Float32Array(count);
  const isArm = bones.map((n) => /^(hum|ulna|rad|elbH|hand|th[ABC]|[imrl]\d)/.test(n)), isHead = bones.map((n) => n === 'head'), cut = ARM.upper + build.sleeve;
  /** 0 skin, 1 top, 2 trousers, 3 shoes, 4 hair. */
  const wear = new Uint8Array(count), ao = Float32Array.from(fig.ao);
  const trunk = new Tube(0.74, 0.008, 92, 72), leg = new Tube(0.05, 0.01, 84, 40), sleeve = new Tube(0, 0.01, 46, 28);
  const legAt = (y: number) => [line(LEG_X, y), line(LEG_Z, y)];
  /** Where a point sits round its arm: distance along, angle, radius and the way outward. */
  const round = (x: number, y: number, z: number) => {
    const p = [Math.abs(x), y, z], s = down(x, y, z), k = step01(ARM.upper - 0.04, ARM.upper + 0.04, s), axis = one(UP.map((u, i) => mix(u, FORE[i], k)));
    const c = s < ARM.upper ? SHOULDER.map((q, i) => q + UP[i] * s) : ELBOW.map((q, i) => q + FORE[i] * (s - ARM.upper)), d = less(p, c), along = d[0] * axis[0] + d[1] * axis[1] + d[2] * axis[2], out = d.map((q, i) => q - along * axis[i]), r = size(out) || 1e-6;
    return { s, a: Math.atan2(out[2], out[0] * 0.9 + out[1] * 0.43), r, out: out.map((q) => q / r) };
  };
  const off = new Float32Array(count);
  for (let v = 0; v < count; v += 1) {
    let arm = 0, head = 0; for (let k = 0; k < 4; k += 1) { const w = fig.weights[v * 4 + k] / 255, b = fig.bones[v * 4 + k]; if (isArm[b]) arm += w; if (isHead[b]) head += w; }
    arms[v] = arm; heads[v] = head; const x = fig.base[v * 3], y = fig.base[v * 3 + 1], z = fig.base[v * 3 + 2];
    off[v] = head > 0.5 ? 1 : arm < 0.5 && y < 0.4 ? LEG_HEM - y : topAt(x, y, z, arm, cut); 
  }
  const base = alongHems(indices, fig.base, off), pos = base.slice();
  for (let v = 0; v < count; v += 1) {
    const arm = arms[v], head = heads[v], x = base[v * 3], y = base[v * 3 + 1], z = base[v * 3 + 2];
    wear[v] = head > 0.5 ? (hairAt(x, y, z, build.low) < 0 ? 4 : 0) : arm < 0.5 && y < 0.4 ? (off[v] <= 0 ? 2 : 3) : off[v] <= 0 ? 1 : arm > 0.5 || y > 1.1 ? 0 : 2;
    if (arm < 0.3 && y > 0.73) trunk.put(y, Math.atan2(z - TRUNK_Z, x), Math.hypot(x, z - TRUNK_Z));
    if (y < 0.88 && arm < 0.3) { const [cx, cz] = legAt(y); leg.put(y, Math.atan2(z - cz, Math.abs(x) - cx), Math.hypot(Math.abs(x) - cx, z - cz)); }
    if (arm > 0.4) { const o = round(x, y, z); if (o.s < 0.45) sleeve.put(o.s, o.a, o.r); }
  }
  // The top hangs from the chest and the shoulder blades, and falls almost straight over the waist.
  trunk.fill();
  trunk.each((y, a, r) => r + build.waist * Math.exp(-(((y - 1.0) / 0.1) ** 2)) * (0.75 + 0.35 * Math.sin(a)));
  const hips = new Tube(trunk.from, trunk.step, trunk.rows, trunk.round); hips.r.set(trunk.r); hips.blur(3); hips.each((_, __, r) => r + 0.007);
  trunk.each((_, __, r) => r + 0.009);
  for (let i = trunk.rows - 2; i >= 0; i -= 1) for (let k = 0; k < trunk.round; k += 1) { const o = i * trunk.round + k, y = trunk.from + i * trunk.step; if (y < 1.31) trunk.r[o] = larger(trunk.r[o], trunk.r[o + trunk.round] - (y < 0.96 ? 0.16 : 0.34) * trunk.step, 0.003); }
  trunk.blur(5);
  // A knitted top keeps a few long, shallow folds between the chest and the hem.
  trunk.each((y, a, r) => r + step01(1.16, 0.92, y) * (0.0026 * Math.sin(a * 7 + 1.3 + (y - 1) * 5) + 0.0016 * Math.sin(a * 12 + 4 - (y - 1) * 9)));
  leg.fill(); leg.blur(2);
  leg.each((y, _, r) => larger(r + 0.008, line(LEG_R, y), 0.016)); leg.blur(3);
  // Straight trousers fall in two soft lines down the front and back, and rest a little on the shoe.
  leg.each((y, a, r) => r + step01(0.7, 0.5, y) * 0.0028 * Math.sin(a * 3 + 0.6 + (y - 0.4) * 3) + step01(0.26, 0.1, y) * 0.0034 * Math.sin(y * 95 + Math.sin(a * 2 + 0.7) * 1.8) + 0.0026 * Math.exp(-(((y - 0.47) / 0.07) ** 2)) * Math.sin(y * 120 + Math.cos(a) * 2));
  sleeve.fill(); sleeve.blur(3); sleeve.each((s, a, r) => larger(r + 0.007, line(SLEEVE_R, s), 0.012) + step01(0.1, 0.2, s) * 0.002 * Math.sin(s * 75 + Math.sin(a + 0.5) * 2.2)); sleeve.blur(1);

  const up = normals(base, indices), how = new Float32Array(count);
  for (let v = 0; v < count; v += 1) {
    const o = v * 3, x = base[o], y = base[o + 1], z = base[o + 2], w = wear[v], push = (by: number) => { for (let r = 0; r < 3; r += 1) pos[o + r] += up[o + r] * by; };
    if (w === 1) {
      if (arms[v] > 0.5) {
        const q = round(x, y, z), k = step01(0.03, 0.11, q.s), to = sleeve.at(q.s, q.a); push(0.007 * (1 - k));
        for (let r = 0; r < 3; r += 1) pos[o + r] += q.out[r] * (r === 0 ? Math.sign(x) : 1) * (to - q.r) * k;
      } else {
        const a = Math.atan2(z - TRUNK_Z, x), r = Math.hypot(x, z - TRUNK_Z), k = step01(1.385, 1.3, y) * (1 - step01(0.1, 0.5, arms[v])), to = mix(r, trunk.at(y, a), k); push((1 - k) * 0.006);
        pos[o] += Math.cos(a) * (to - r); pos[o + 2] += Math.sin(a) * (to - r);
      }
      how[v] = off[v] === 0 ? 0 : arms[v] > 0.05 && arms[v] < 0.95 ? 0.8 : arms[v] > 0.5 ? 0.3 : 0.6; ao[v] = mix(ao[v], 1, 0.35);
    } else if (w === 2) {
      const s = Math.sign(x) || 1, [cx, cz] = legAt(y), ax = Math.abs(x), a = Math.atan2(z - cz, ax - cx), r = Math.hypot(ax - cx, z - cz), b = Math.atan2(z - TRUNK_Z, x), k = step01(0.82, 0.68, y), h = Math.hypot(x, z - TRUNK_Z), hip = hips.at(y, b);
      const lx = Math.max(0.003, cx + Math.cos(a) * leg.at(y, a)) * s, lz = cz + Math.sin(a) * leg.at(y, a), open = step01(0.01, 0.05, h);
      const tx = mix(x, Math.cos(b) * hip, open), tz = mix(z, TRUNK_Z + Math.sin(b) * hip, open);
      pos[o] = mix(tx, lx, k); pos[o + 2] = mix(tz, lz, k);
      how[v] = Math.abs(off[v]) < 0.003 && (off[v] === 0 || y > 0.4) ? 0 : 0.24 * step01(LEG_HEM, LEG_HEM + 0.07, y); ao[v] = mix(ao[v], 1, 0.25) * mix(1, 0.62, step01(TOP_HEM - 0.05, TOP_HEM, y));
    }
  }
  settle(indices, pos, wear, how, 22);
  // The head was sculpted with its lips apart. They close on a thin line. Then the jaw and nose become this adult's own.
  for (let v = 0; v < count; v += 1) if (heads[v] > 0.5) {
    const x = base[v * 3], y = base[v * 3 + 1], mid = 1.5066 - 0.9 * x * x, far = Math.abs(y - mid); if (Math.abs(x) < 0.034 && far < 0.016 && base[v * 3 + 2] > 0.1) pos[v * 3 + 1] += Math.sign(mid - y) * 0.00195 * (1 - (x / 0.034) ** 4) * (1 - step01(0.002, 0.016, far));
    const z = base[v * 3 + 2]; pos[v * 3 + 1] += 0.0015 * Math.exp(-(((Math.abs(x) - 0.031) / 0.008) ** 2) - ((y - 1.5055) / 0.012) ** 2) * step01(0.1, 0.12, z); pos[v * 3] *= 1 + (build.jaw - 1) * step01(1.575, 1.51, y) * step01(0.035, 0.085, z) + (build.nose - 1) * Math.exp(-((x / 0.02) ** 2) - ((y - 1.543) / 0.02) ** 2) * step01(0.125, 0.145, z);
  }
  hair(base, pos, up, wear, build);
  for (let v = 0; v < count; v += 1) { pos[v * 3] -= build.narrow * inward(base[v * 3], base[v * 3 + 1], arms[v]); pos[v * 3 + 1] = Math.max(0, pos[v * 3 + 1]); extra.set([ao[v], wear[v] === 1 ? 0.45 : 1, arms[v], heads[v]], v * 4); }
  const nor = normals(pos, indices, off);
  const cloth = hung(fig, bones, base, (v) => arms[v] < 0.5 && (wear[v] === 1 || wear[v] === 2 && off[v] > 0 && off[v] < 0.004));
  // The bare feet go, and shoes take their place. The first ring under a trouser hem stays as the inside of the cloth.
  const bare = (v: number) => wear[v] === 3 && off[v] > 0.005, kept: number[] = []; for (let i = 0; i < indices.length; i += 3) if (!bare(indices[i]) && !bare(indices[i + 1]) && !bare(indices[i + 2])) kept.push(indices[i], indices[i + 1], indices[i + 2]);
  const pair = [shoe(1, bones, fig.bind), shoe(-1, bones, fig.bind)]; let from = count; for (const s of pair) { for (const i of s.indices) kept.push(i + from); from += s.pos.length / 3; }
  const all = (own: Float32Array, more: (s: Shoe) => Float32Array) => { const out = new Float32Array(own.length + more(pair[0]).length * 2); out.set(own); out.set(more(pair[0]), own.length); out.set(more(pair[1]), own.length + more(pair[0]).length); return out; };
  const bytes = (own: Uint8Array, more: (s: Shoe) => Uint8Array) => { const out = new Uint8Array(own.length + more(pair[0]).length * 2); out.set(own); out.set(more(pair[0]), own.length); out.set(more(pair[1]), own.length + more(pair[0]).length); return out; };
  return { pos: all(pos, (s) => s.pos), rest: all(base, (s) => s.rest), nor: all(nor, (s) => s.nor), extra: all(extra, (s) => s.extra), bones: bytes(cloth.bones, (s) => s.bones), weights: bytes(cloth.weights, (s) => s.weights), indices: Uint32Array.from(kept) };
}

/**
 * The top hangs from the trunk. In front it stays with the pelvis when a thigh comes up, so the lap covers it instead of
 * creasing it; toward the back it follows the hip half way. One runs softly into the other.
 */
function hung(fig: Figure, bones: readonly string[], base: Float32Array, isTop: (v: number) => boolean): { bones: Uint8Array; weights: Uint8Array } {
  const out = { bones: fig.bones.slice(), weights: fig.weights.slice() }, at = (n: string) => bones.indexOf(n), pelvis = at('pelvis'), half = { L: at('hipHL'), R: at('hipHR') }, low = new Map([[at('femL'), half.L], [half.L, half.L], [at('femR'), half.R], [half.R, half.R]]);
  for (let v = 0; v < fig.count; v += 1) if (isTop(v)) {
    const sum = new Map<number, number>(), ahead = step01(-0.08, 0.06, base[v * 3 + 2]); let any = false;
    for (let k = 0; k < 4; k += 1) { const b = fig.bones[v * 4 + k], w = fig.weights[v * 4 + k], to = low.get(b); if (to === undefined || !w) { if (w) sum.set(b, (sum.get(b) ?? 0) + w); continue; } any = true; sum.set(pelvis, (sum.get(pelvis) ?? 0) + w * ahead); sum.set(to, (sum.get(to) ?? 0) + w * (1 - ahead)); }
    if (!any) continue;
    const top = [...sum].sort((p, q) => q[1] - p[1]).slice(0, 4), whole = top.reduce((n, [, w]) => n + w, 0); let left = 255;
    for (let k = 0; k < 4; k += 1) { const w = k < top.length ? Math.min(left, Math.round(top[k][1] / whole * 255)) : 0; out.bones[v * 4 + k] = k < top.length ? top[k][0] : pelvis; out.weights[v * 4 + k] = w; left -= w; }
    out.weights[v * 4] += left;
  }
  return out;
}

type Shoe = { pos: Float32Array; rest: Float32Array; nor: Float32Array; extra: Float32Array; bones: Uint8Array; weights: Uint8Array; indices: number[] };
/** Where the left shoe lies as the body was sculpted: the middle of its heel and the way it points, on the floor. */
const HEEL = [0.1665, -0.106], AHEAD = one([0.0435, 0.136]), LENGTH = 0.274;
/** Half its width toward the big toe and toward the little toe, from heel (0) to toe (1). */
const INNER = [[0, 0.029], [0.18, 0.0325], [0.42, 0.031], [0.7, 0.0425], [0.86, 0.0415], [1, 0.034]] as const, OUTER = [[0, 0.029], [0.18, 0.0335], [0.42, 0.038], [0.66, 0.0475], [0.84, 0.0425], [1, 0.031]] as const;
/** How far forward the upper reaches at a height, and how far in from the heel. */
const FRONT = [[0.018, 0.9975], [0.026, 0.9935], [0.034, 0.98], [0.041, 0.953], [0.047, 0.905], [0.053, 0.835], [0.06, 0.755], [0.068, 0.675], [0.077, 0.607], [0.088, 0.55], [0.102, 0.51]] as const, BACK = [[0.018, 0.008], [0.04, 0.0], [0.07, 0.018], [0.102, 0.052]] as const;
/** Smoother than straight lines between points. */
const curve = (points: readonly (readonly [number, number])[], x: number): number => { let sum = 0, n = 0; const e = (points[points.length - 1][0] - points[0][0]) * 0.055; for (let k = -2; k <= 2; k += 1) { const w = 3 - Math.abs(k); sum += line(points, x + k * e) * w; n += w; } return sum / n; };
/** A plain low shoe: a thin pale sole and a soft upper that rises to the ankle inside the trouser leg. */
function shoe(side: number, bones: readonly string[], bind: readonly number[][]): Shoe {
  const pos: number[] = [], rest: number[] = [], extra: number[] = [], indices: number[] = [], ROUND = 56, S = side > 0 ? 'L' : 'R', toe = bones.indexOf('toe' + S), foot = bones.indexOf('foot' + S);
  const bones4: number[] = [], weights: number[] = [], hinge = (Math.abs(bind[toe][0]) - HEEL[0]) * AHEAD[0] + (bind[toe][2] - HEEL[1]) * AHEAD[1];
  // Rings from under the sole, round its edge, over the welt and up the upper: height, how far out from the outline, and the outline's height.
  const rings: [number, number, number][] = [[0.0006, -0.03, 0.018], [0.0006, -0.006, 0.018], [0.0012, -0.0022, 0.018], [0.0035, 0.0006, 0.018], [0.008, 0.0016, 0.018], [0.0125, 0.0014, 0.018], [0.0152, 0.0004, 0.018], [0.0166, -0.0012, 0.018], [0.0176, -0.0014, 0.018]];
  for (let k = 1; k <= 26; k += 1) { const y = 0.018 + 0.084 * (k / 26) ** 1.12; rings.push([y, -0.0008, y]); }
  for (const [y, grow, h] of rings) {
    const front = curve(FRONT, h), back = curve(BACK, h), narrow = 1 - 0.1 * step01(0.03, 0.055, h) - 0.1 * step01(0.05, 0.1, h);
    for (let k = 0; k < ROUND; k += 1) {
      const a = k / ROUND * 2 * Math.PI, c = Math.cos(a), sn = Math.sin(a), q = c > 0 ? 2.35 : 2.2, m = (Math.abs(c) ** q + Math.abs(sn) ** q) ** (-1 / q), u = c * m, w = sn * m;
      const t = (back + front) / 2 + (front - back) / 2 * u, along = t * LENGTH + grow * u, half = (sn > 0 ? curve(OUTER, clamp(t)) : curve(INNER, clamp(t))) * narrow, aside = w * half * (Math.min(1, 0.8 + 0.2 * (front - back) / 0.6)) + grow * w + 0.004 * Math.sin(t * 3.1);
      // The little toe lies outward: to the left of a left foot that points ahead.
      const x = HEEL[0] + AHEAD[0] * along + AHEAD[1] * aside, z = HEEL[1] + AHEAD[1] * along - AHEAD[0] * aside, spring = 0.006 * step01(0.78, 1, t);
      pos.push(x * side, y + spring, z); rest.push(x * side, Math.min(y, LEG_HEM - 0.0012), z); extra.push(mix(0.55, 1, step01(0, 0.02, y)), 1, 0, 0);
      const bend = Math.round(255 * step01(hinge - 0.035, hinge + 0.03, along)); bones4.push(foot, toe, foot, foot); weights.push(255 - bend, bend, 0, 0);
    }
  }
  for (let r = 0; r + 1 < rings.length; r += 1) for (let k = 0; k < ROUND; k += 1) { const n = (k + 1) % ROUND, a = r * ROUND + k, b = r * ROUND + n, c = a + ROUND, d = b + ROUND; if (side > 0) indices.push(a, c, b, b, c, d); else indices.push(a, b, c, b, d, c); }
  const p = Float32Array.from(pos); let nor = normals(p, Uint32Array.from(indices));
  // Whichever way the rings were wound, light falls on the outside.
  const o = (12 * ROUND) * 3; if (nor[o] * (pos[o] - pos[o + (ROUND / 2) * 3]) + nor[o + 2] * (pos[o + 2] - pos[o + (ROUND / 2) * 3 + 2]) < 0) { nor = nor.map((x) => -x); }
  return { pos: p, rest: Float32Array.from(rest), nor, extra: Float32Array.from(extra), bones: Uint8Array.from(bones4), weights: Uint8Array.from(weights), indices };
}

/** Short hair: a close cap that is fuller on top than at the nape and starts from nothing at its edge. */
function hair(base: Float32Array, pos: Float32Array, up: Float32Array, wear: Uint8Array, build: Build): void {
  for (let v = 0; v < wear.length; v += 1) if (wear[v] === 4) {
    const x = base[v * 3], y = base[v * 3 + 1], z = base[v * 3 + 2], inside = -hairAt(x, y, z, build.low), by = step01(0, 0.034, inside) * build.hair * (0.4 + 0.6 * step01(1.57, 1.665, y)) * (1 + 0.12 * Math.sin(x * 70 + 1) * Math.sin(z * 55));
    for (let r = 0; r < 3; r += 1) pos[v * 3 + r] += up[v * 3 + r] * by;
  }
}
