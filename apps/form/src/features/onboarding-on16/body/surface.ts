// Dresses the sculpted body: narrower shoulders, a soft waist, a loose knitted top, straight trousers, plain shoes and
// short hair. Cloth hangs from what holds it up and bridges hollows, so no muscle shows through. `swell` and `normals` are
// adapted from design/form-figure-engine/view/surface.ts.
import type { AnatomyHeader } from '../../shared/figure3d/body';
import type { Figure } from './asset';
import type { Build } from './looks';

export type Surface = { pos: Float32Array; nor: Float32Array; /** Openness to the light, free, share of arm, share of head. */ extra: Float32Array };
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
export const SWELL = { at: [0.138, 1.405, 0.0], size: [0.052, 0.06, 0.065], share: 0.2, from: 0.015 };
/** Which way and how far it swells now. `row` holds a turn and a place for every bone. */
export function swell(row: ArrayLike<number>, bind: readonly number[][], names: readonly string[], side: string): number[] {
  const t = names.indexOf('thorax') * 7, c = names.indexOf('clav' + side), s = names.indexOf('scap' + side), [x, y, z, w] = [row[t], row[t + 1], row[t + 2], row[t + 3]];
  const up = [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)], rise = up.reduce((n, u, k) => n + u * (row[s * 7 + 4 + k] - row[c * 7 + 4 + k]), 0) - (bind[s][1] - bind[c][1]);
  return up.map((u) => u * SWELL.share * Math.max(0, rise - SWELL.from));
}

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
  return arm > 0.5 ? down(x, y, z) - cut : Math.max(y - 1.432 + 0.32 * z, TOP_HEM - y);
}
/** Below 0 inside the hair: a line over the forehead, back at the temples, round the ear and down to the nape. */
export function hairAt(x: number, y: number, z: number, low: number): number {
  const ax = Math.abs(x), front = 1.648 + 1.6 * Math.max(0, ax - 0.03) * step01(0.05, 0.09, z), side = 1.612, nape = 1.503;
  const line = z > 0.045 ? mix(side, front, step01(0.045, 0.085, z)) : mix(nape, side, step01(-0.028, -0.006, z));
  return line - low - y;
}
const f = (x: number) => x.toFixed(5), v3 = (v: readonly number[]) => `vec3(${v.map(f).join()})`;
/** The same lines for the shader. */
export const dressGLSL = `
float down(vec3 p){ p.x=abs(p.x); return min(dot(p-${v3(SHOULDER)},${v3(UP)}),${f(ARM.upper)})+max(0.,dot(p-${v3(ELBOW)},${v3(FORE)})); }
float topAt(vec3 p, float arm, float cut){ return arm>.5?down(p)-cut:max(p.y-1.432+.32*p.z,${f(TOP_HEM)}-p.y); }
float hairAt(vec3 p, float low){ float ax=abs(p.x), front=1.648+1.6*max(0.,ax-.03)*smoothstep(.05,.09,p.z), line=p.z>.045?mix(1.612,front,smoothstep(.045,.085,p.z)):mix(1.503,1.612,smoothstep(-.028,-.006,p.z)); return line-low-p.y; }`;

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
const LEG_R = [[0.05, 0.071], [0.3, 0.073], [0.46, 0.077], [0.62, 0.086], [0.86, 0.094]] as const;
const SLEEVE_R = [[0, 0.066], [0.1, 0.062], [0.27, 0.056], [0.4, 0.05]] as const;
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

export function buildSurface(fig: Figure, bones: readonly string[], build: Build): Surface {
  const { count, base, indices } = fig, extra = new Float32Array(count * 4), pos = base.slice(), arms = new Float32Array(count), heads = new Float32Array(count);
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
  for (let v = 0; v < count; v += 1) {
    let arm = 0, head = 0; for (let k = 0; k < 4; k += 1) { const w = fig.weights[v * 4 + k] / 255, b = fig.bones[v * 4 + k]; if (isArm[b]) arm += w; if (isHead[b]) head += w; }
    arms[v] = arm; heads[v] = head; const x = base[v * 3], y = base[v * 3 + 1], z = base[v * 3 + 2];
    wear[v] = head > 0.5 ? (hairAt(x, y, z, build.low) < 0 ? 4 : 0) : topAt(x, y, z, arm, cut) < 0 ? 1 : arm > 0.5 || y > 1.1 ? 0 : y > LEG_HEM ? 2 : 3;
    if (arm < 0.3 && y > 0.73) trunk.put(y, Math.atan2(z - TRUNK_Z, x), Math.hypot(x, z - TRUNK_Z));
    if (y < 0.88 && arm < 0.3) { const [cx, cz] = legAt(y); leg.put(y, Math.atan2(z - cz, Math.abs(x) - cx), Math.hypot(Math.abs(x) - cx, z - cz)); }
    if (arm > 0.4) { const o = round(x, y, z); if (o.s < 0.45) sleeve.put(o.s, o.a, o.r); }
  }
  // The top hangs from the chest and the shoulder blades, and falls almost straight over the waist.
  trunk.fill();
  trunk.each((y, a, r) => r + build.waist * Math.exp(-(((y - 1.0) / 0.1) ** 2)) * (0.75 + 0.35 * Math.sin(a)));
  const hips = new Tube(trunk.from, trunk.step, trunk.rows, trunk.round); hips.r.set(trunk.r); hips.blur(3); hips.each((_, __, r) => r + 0.007);
  trunk.each((_, __, r) => r + 0.011);
  for (let i = trunk.rows - 2; i >= 0; i -= 1) for (let k = 0; k < trunk.round; k += 1) { const o = i * trunk.round + k, y = trunk.from + i * trunk.step; if (y < 1.31) trunk.r[o] = larger(trunk.r[o], trunk.r[o + trunk.round] - (y < 1 ? 0.05 : 0.16) * trunk.step, 0.003); }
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
        const q = round(x, y, z), k = step01(0.05, 0.13, q.s), to = sleeve.at(q.s, q.a); push(0.007 * (1 - k));
        for (let r = 0; r < 3; r += 1) pos[o + r] += q.out[r] * (r === 0 ? Math.sign(x) : 1) * (to - q.r) * k;
      } else {
        const a = Math.atan2(z - TRUNK_Z, x), r = Math.hypot(x, z - TRUNK_Z), k = step01(1.36, 1.27, y) * (1 - step01(0.1, 0.5, arms[v])), to = mix(r, trunk.at(y, a), k); push((1 - k) * 0.006);
        pos[o] += Math.cos(a) * (to - r); pos[o + 2] += Math.sin(a) * (to - r);
      }
      how[v] = 0.5; ao[v] = mix(ao[v], 1, 0.35);
    } else if (w === 2) {
      const s = Math.sign(x) || 1, [cx, cz] = legAt(y), ax = Math.abs(x), a = Math.atan2(z - cz, ax - cx), r = Math.hypot(ax - cx, z - cz), b = Math.atan2(z - TRUNK_Z, x), k = step01(0.82, 0.68, y), h = Math.hypot(x, z - TRUNK_Z), hip = hips.at(y, b);
      const lx = Math.max(0.003, cx + Math.cos(a) * leg.at(y, a)) * s, lz = cz + Math.sin(a) * leg.at(y, a), open = step01(0.01, 0.05, h);
      const tx = mix(x, Math.cos(b) * hip, open), tz = mix(z, TRUNK_Z + Math.sin(b) * hip, open);
      pos[o] = mix(tx, lx, k); pos[o + 2] = mix(tz, lz, k);
      how[v] = 0.5; ao[v] = mix(ao[v], 1, 0.25) * mix(1, 0.62, step01(TOP_HEM - 0.05, TOP_HEM, y));
    }
  }
  shoes(fig, pos, wear);
  settle(indices, pos, wear, how, 10);
  hair(fig, pos, up, wear, build);
  for (let v = 0; v < count; v += 1) { pos[v * 3] -= build.narrow * inward(base[v * 3], base[v * 3 + 1], arms[v]); pos[v * 3 + 1] = Math.max(0, pos[v * 3 + 1]); extra.set([ao[v], 0, arms[v], heads[v]], v * 4); }
  return { pos, nor: normals(pos, indices), extra };
}

/** Rounds the feet into shoes: the toes melt together, then the whole foot grows a little and stands on a sole. */
function shoes(fig: Figure, pos: Float32Array, wear: Uint8Array): void {
  const { base, indices, count } = fig, low = (v: number) => wear[v] === 3, f: number[] = [];
  for (let i = 0; i < indices.length; i += 3) if (low(indices[i]) || low(indices[i + 1]) || low(indices[i + 2])) f.push(indices[i], indices[i + 1], indices[i + 2]);
  const sum = new Float32Array(count * 3), n = new Float32Array(count), own = [...new Set(f)].filter(low);
  for (const v of f) n[v] += 2;
  for (let pass = 0; pass < 160; pass += 1) {
    for (const v of f) sum[v * 3] = sum[v * 3 + 1] = sum[v * 3 + 2] = 0;
    for (let i = 0; i < f.length; i += 3) for (let k = 0; k < 3; k += 1) { const v = f[i + k], a = f[i + (k + 1) % 3], b = f[i + (k + 2) % 3]; for (let r = 0; r < 3; r += 1) sum[v * 3 + r] += pos[a * 3 + r] + pos[b * 3 + r]; }
    // Only the toes need all of it; the heel and instep keep their shape after a few rounds.
    for (const v of own) if (pass < 14 || base[v * 3 + 2] > 0.085) for (let r = 0; r < 3; r += 1) pos[v * 3 + r] += (sum[v * 3 + r] / n[v] - pos[v * 3 + r]) * 0.7;
  }
  const up = normals(pos, indices);
  for (const v of own) { const toe = step01(0.05, 0.13, base[v * 3 + 2]), k = step01(LEG_HEM, LEG_HEM - 0.02, base[v * 3 + 1]) * (0.009 + 0.012 * toe) + 0.002; for (let r = 0; r < 3; r += 1) pos[v * 3 + r] += up[v * 3 + r] * k; }
}

/** Short hair: a close cap that is fuller on top than at the nape, with a soft edge and no hard step at the forehead. */
function hair(fig: Figure, pos: Float32Array, up: Float32Array, wear: Uint8Array, build: Build): void {
  const { base, count } = fig;
  for (let v = 0; v < count; v += 1) if (wear[v] === 4) {
    const x = base[v * 3], y = base[v * 3 + 1], z = base[v * 3 + 2], inside = -hairAt(x, y, z, build.low), full = step01(0, 0.03, inside) * build.hair * (0.45 + 0.55 * step01(1.56, 1.66, y));
    const strand = 0.0016 * Math.sin(x * 260 + Math.sin(z * 60) * 3) * Math.sin(z * 90 + y * 70);
    for (let r = 0; r < 3; r += 1) pos[v * 3 + r] += up[v * 3 + r] * (0.0015 + full + strand * step01(0, 0.02, inside));
  }
}
