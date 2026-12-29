// Dresses the scanned body: a T-shirt and straight trousers as real layers of cloth round it, plain shoes and short hair.
// The cloth is its own surface that bridges the hollows of the body, so no muscle shows through it.
import type { Figure } from './asset';

/** The upper trapezius between neck and shoulder swells when the shoulder rises: where, how wide, by what share of the rise, and from what rise on. In metres. */
export const SWELL = { at: [0.138, 1.405, 0.0], size: [0.052, 0.06, 0.065], share: 0.26, from: 0.015 };
/** Which way and how far it swells now. `row` holds a turn and a place for every bone. */
export function swell(row: ArrayLike<number>, bind: readonly number[][], names: readonly string[], side: string): number[] {
  const t = names.indexOf('thorax') * 7, c = names.indexOf('clav' + side), s = names.indexOf('scap' + side), [x, y, z, w] = [row[t], row[t + 1], row[t + 2], row[t + 3]];
  const up = [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)], rise = up.reduce((n, u, k) => n + u * (row[s * 7 + 4 + k] - row[c * 7 + 4 + k]), 0) - (bind[s][1] - bind[c][1]);
  return up.map((u) => u * SWELL.share * Math.max(0, rise - SWELL.from));
}

export function normals(p: Float32Array, f: ArrayLike<number>): Float32Array {
  const n = new Float32Array(p.length);
  for (let i = 0; i < f.length; i += 3) {
    const a = f[i] * 3, b = f[i + 1] * 3, c = f[i + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    for (const o of [a, b, c]) { n[o] += x; n[o + 1] += y; n[o + 2] += z; }
  }
  for (let o = 0; o < n.length; o += 3) { const l = Math.hypot(n[o], n[o + 1], n[o + 2]) || 1; n[o] /= l; n[o + 1] /= l; n[o + 2] /= l; }
  return n;
}
const ramp = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Where the clothes end, on the body standing still, in metres. */
export const SHIRT_HEM = 0.885, TROUSER_HEM = 0.062, TROUSER_TOP = 1.0, SHOE_TOP = 0.072;
/** Shoulder and elbow of the left arm at rest; a sleeve ends this share of the way between them. */
const SH = [0.176, 1.338, -0.005], EL = [0.292, 1.094, -0.003], SLEEVE = 0.66;
const ARM = EL.map((e, k) => e - SH[k]), ARM_L = Math.hypot(...ARM);

/** Below 0 inside the T-shirt: how far a point lies past its neckline, sleeves or hem, in metres. */
export function shirtAt(x: number, y: number, z: number): number {
  const ax = Math.abs(x), neck = y - (1.438 - 0.52 * z + 0.9 * Math.max(0, ax - 0.085)), along = ((ax - SH[0]) * ARM[0] + (y - SH[1]) * ARM[1] + (z - SH[2]) * ARM[2]) / ARM_L;
  const out = Math.hypot(ax, z * 0.9) > 0.105 ? -1 : 1, sleeve = ax > 0.17 + 0.36 * Math.min(0.25, Math.max(0, 1.25 - y)) ? along - SLEEVE * ARM_L : -1;
  return Math.max(out > 0 ? neck : Math.min(neck, -0.03), sleeve, SHIRT_HEM - y);
}
/** Below 0 inside the trousers. */
export function trousersAt(x: number, y: number, z: number): number { return Math.max(y - TROUSER_TOP, TROUSER_HEM + 0.012 * ramp(-0.05, 0.04, z) - y); }
/** Below 0 inside the hair: short, with a natural line over the forehead, round the ear and at the neck. */
export function hairAt(x: number, y: number, z: number): number {
  return 1.512 + 0.08 * ramp(-0.04, 0.0, z) + 0.06 * ramp(0.042, 0.072, z) + 0.016 * ramp(0.028, 0.055, Math.abs(x)) * ramp(0.06, 0.085, z) - y;
}
/** The same lines for the shader. */
export const dressGLSL = `
float shirtAt(vec3 p){ float ax=abs(p.x), neck=p.y-(1.438-.52*p.z+.9*max(0.,ax-.085)), along=dot(vec3(ax,p.yz)-vec3(${SH.join()}),vec3(${ARM.map((a) => (a / ARM_L).toFixed(5)).join()}));
  float sleeve=ax>.17+.36*clamp(1.25-p.y,0.,.25)?along-${(SLEEVE * ARM_L).toFixed(5)}:-1.; return max(max(length(vec2(ax,p.z*.9))>.105?min(neck,-.03):neck,sleeve),${SHIRT_HEM.toFixed(4)}-p.y); }
float trousersAt(vec3 p){ return max(p.y-${TROUSER_TOP.toFixed(4)},${TROUSER_HEM.toFixed(4)}+.012*smoothstep(-.05,.04,p.z)-p.y); }
float hairAt(vec3 p){ return 1.512+.08*smoothstep(-.04,0.,p.z)+.06*smoothstep(.042,.072,p.z)+.016*smoothstep(.028,.055,abs(p.x))*smoothstep(.06,.085,p.z)-p.y; }`;

export type Dressed = {
  count: number; indices: Uint32Array; pos: Float32Array; nor: Float32Array; /** The body standing still, which the lines of the clothes are drawn on. */ rest: Float32Array;
  /** Contact shade, share of arm, share of head, and which layer: 0 body, 1 shirt, 2 trousers. */ extra: Float32Array; bones: Uint8Array; weights: Uint8Array; /** The point of the scan each point comes from. */ from: Uint32Array;
};

/** Evens out a surface over its neighbours. Points on its open edge stay with the edge. */
function smooth(pos: Float32Array, f: ArrayLike<number>, passes: number, keep?: (v: number) => number): void {
  const count = pos.length / 3, sum = new Float32Array(pos.length), n = new Float32Array(count);
  for (let i = 0; i < f.length; i += 1) n[f[i]] += 2;
  for (let pass = 0; pass < passes; pass += 1) {
    sum.fill(0);
    for (let i = 0; i < f.length; i += 3) { const a = f[i] * 3, b = f[i + 1] * 3, c = f[i + 2] * 3; for (let r = 0; r < 3; r += 1) { sum[a + r] += pos[b + r] + pos[c + r]; sum[b + r] += pos[a + r] + pos[c + r]; sum[c + r] += pos[a + r] + pos[b + r]; } }
    for (let v = 0; v < count; v += 1) { const k = 0.6 * (keep ? keep(v) : 1); if (n[v]) for (let r = 0; r < 3; r += 1) pos[v * 3 + r] += (sum[v * 3 + r] / n[v] - pos[v * 3 + r]) * k; }
  }
}

/** Millimetres taken off each muscle group, so the scanned athlete has the build of an ordinary adult. */
const SLIMMER: Record<string, number> = { pecs: 11, deltFront: 9, deltSide: 10, deltRear: 8, biceps: 5, triceps: 5, forearm: 2, lats: 9, trapUpper: 7, trapMid: 4, quads: 5, hams: 3, gluteMax: 2, calves: 4, neck: 2 };
async function slimmer(fig: Figure, rest: Rest): Promise<Float32Array> {
  const f = fig.indices, per = fig.labels.map((l) => (SLIMMER[l.group] ?? 0) / 1000), n = new Float32Array(fig.count); for (let i = 0; i < f.length; i += 1) n[f[i]] += 2;
  let g = Float32Array.from(fig.label, (l) => per[l]), next = new Float32Array(fig.count);
  for (let pass = 0; pass < 48; pass += 1) { if (pass % 6 === 5) await rest(); next.fill(0); for (let i = 0; i < f.length; i += 3) { const a = f[i], b = f[i + 1], c = f[i + 2]; next[a] += g[b] + g[c]; next[b] += g[a] + g[c]; next[c] += g[a] + g[b]; } for (let v = 0; v < fig.count; v += 1) next[v] /= n[v] || 1; [g, next] = [next, g]; }
  return g;
}

/** A plain low shoe round each foot, from sections across its length: [along, inner side, outer side, height], in metres from the heel. */
const LAST: [number, number, number, number][] = [
  [-0.03, -0.004, 0.0, 0.03], [-0.028, -0.022, 0.018, 0.05], [-0.02, -0.032, 0.028, 0.063], [0.0, -0.04, 0.035, 0.07], [0.03, -0.045, 0.038, 0.074], [0.06, -0.047, 0.04, 0.081], [0.085, -0.048, 0.043, 0.082], [0.11, -0.048, 0.047, 0.073], [0.135, -0.051, 0.051, 0.061], [0.16, -0.053, 0.052, 0.052],
  [0.185, -0.053, 0.048, 0.046], [0.205, -0.051, 0.039, 0.042], [0.22, -0.046, 0.028, 0.037], [0.231, -0.038, 0.015, 0.031], [0.238, -0.027, 0.0, 0.025], [0.24, -0.015, -0.012, 0.021],
];
const RING = 36;
type Part = { pos: Float32Array; from: number[]; f: ArrayLike<number>; id: number };
function shoe(fig: Figure, side: 1 | -1): Part & { toe: number[]; /** How near the very tip a point is: there the surface looks straight ahead, so both sides meet without a crease. */ nose: number[] } {
  const bind = (n: string) => fig.bind[fig.joints.indexOf(n)], ball = bind('toeL'), H = [0.17646, -0.088], d = [0.33806, 0.94112], along = (x: number, z: number) => (x - H[0]) * d[0] + (z - H[1]) * d[1], hinge = along(ball[0], ball[2]);
  // Sections are placed closely and evenly, read off a smooth line through the ones above.
  const at = (u: number, k: number) => { let i = 1; while (i < LAST.length - 1 && LAST[i][0] < u) i += 1; const a = LAST[i - 1], b = LAST[i], p0 = LAST[Math.max(0, i - 2)], p3 = LAST[Math.min(LAST.length - 1, i + 1)], h = b[0] - a[0], t = Math.min(1, Math.max(0, (u - a[0]) / h)), m1 = (b[k] - p0[k]) / (b[0] - p0[0]) * h, m2 = (p3[k] - a[k]) / (p3[0] - a[0]) * h, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * a[k] + (t3 - 2 * t2 + t) * m1 + (3 * t2 - 2 * t3) * b[k] + (t3 - t2) * m2; };
  const lo = LAST[0][0], hi = LAST[LAST.length - 1][0], rows = 56, pos: number[] = [], f: number[] = [], toe: number[] = [], bow = (c: number, p: number) => Math.sign(c) * Math.abs(c) ** p;
  for (let r = 0; r <= rows; r += 1) {
    const e = r / rows, u = lo + (hi - lo) * (0.5 - 0.5 * Math.cos(Math.PI * (0.12 + 0.76 * e))) / 1 , w = lo + (hi - lo) * ((u - lo) / (hi - lo) - 0.0351) / 0.9298, inn = at(w, 1), out = at(w, 2), high = at(w, 3), c = (inn + out) / 2, half = (out - inn) / 2;
    for (let k = 0; k < RING; k += 1) {
      const a = k / RING * Math.PI * 2, C = Math.cos(a), S = Math.sin(a), y = S >= 0 ? 0.02 + (high - 0.02) * bow(S, 0.85) : 0.02 * (1 - bow(-S, 0.45)), lift = 0.006 * ramp(hinge + 0.03, hi, w), s = c + half * bow(C, S >= 0 ? 0.8 : 0.55) * (y < 0.0205 ? 1.035 : 1 - 0.1 * ramp(0.02, high, y));
      pos.push(side * (H[0] + d[0] * w + d[1] * s), y + lift * (y < 0.03 ? 1 : 0.7), H[1] + d[1] * w - d[0] * s); toe.push(ramp(hinge - 0.022, hinge + 0.022, w));
      if (r < rows) { const o = r * RING, n = (k + 1) % RING, q = [o + k, o + n, o + k + RING, o + n, o + n + RING, o + k + RING]; f.push(...(side > 0 ? q : [q[0], q[2], q[1], q[3], q[5], q[4]])); }
    }
  }
  for (const r of [0, rows]) {
    const o = r * RING, mid = pos.length / 3, sum = [0, 0, 0]; for (let k = 0; k < RING; k += 1) for (let i = 0; i < 3; i += 1) sum[i] += pos[(o + k) * 3 + i] / RING; pos.push(...sum); toe.push(r ? 1 : 0);
    for (let k = 0; k < RING; k += 1) { const n = (k + 1) % RING; if ((r === 0) === (side > 0)) f.push(mid, o + n, o + k); else f.push(mid, o + k, o + n); }
  }
  return { pos: Float32Array.from(pos), from: Array.from({ length: pos.length / 3 }, () => 0), f, id: 3, toe, nose: Array.from({ length: pos.length / 3 }, (_, i) => i >= (rows + 1) * RING ? (i === (rows + 1) * RING ? 0 : 1) : ramp(rows - 7, rows, Math.floor(i / RING))) };
}

/** One layer of cloth over the part of the body where `at` is below a margin. The shader trims it along the true line. */
async function layer(fig: Figure, rest: Rest, body: Float32Array, at: (x: number, y: number, z: number) => number, own: (v: number) => boolean, shape: (p: number[], v: number) => void, ease: (v: number) => number, passes: number): Promise<{ pos: Float32Array; from: number[]; f: number[] }> {
  const { base, indices } = fig, within = new Uint8Array(fig.count);
  for (let v = 0; v < fig.count; v += 1) within[v] = own(v) && at(base[v * 3], base[v * 3 + 1], base[v * 3 + 2]) < 0.03 ? 1 : 0;
  const index = new Int32Array(fig.count).fill(-1), from: number[] = [], f: number[] = [];
  for (let i = 0; i < indices.length; i += 3) if (within[indices[i]] && within[indices[i + 1]] && within[indices[i + 2]]) for (let k = 0; k < 3; k += 1) { const v = indices[i + k]; if (index[v] < 0) { index[v] = from.length; from.push(v); } f.push(index[v]); }
  const skin = normals(body, indices), pos = new Float32Array(from.length * 3), away = new Float32Array(from.length * 3), room = from.map(ease);
  const p = [0, 0, 0];
  from.forEach((v, i) => { for (let r = 0; r < 3; r += 1) { p[r] = body[v * 3 + r]; away[i * 3 + r] = skin[v * 3 + r]; } for (let r = 0; r < 3; r += 1) p[r] += skin[v * 3 + r] * room[i]; shape(p, v); pos.set(p, i * 3); });
  smooth(away, f, 12);
  // Cloth is pulled tight, then pushed off the body where it would go through it, until both agree.
  for (let round = 0; round < 6; round += 1) {
    await rest();
    smooth(pos, f, passes);
    from.forEach((v, i) => { for (let r = 0; r < 3; r += 1) p[r] = pos[i * 3 + r]; shape(p, v); pos.set(p, i * 3); const l = Math.hypot(away[i * 3], away[i * 3 + 1], away[i * 3 + 2]) || 1; let gap = 0; for (let r = 0; r < 3; r += 1) gap += (pos[i * 3 + r] - body[v * 3 + r]) * away[i * 3 + r] / l; const lack = room[i] * 0.8 - gap; if (lack > 0) for (let r = 0; r < 3; r += 1) pos[i * 3 + r] += away[i * 3 + r] / l * lack; });
  }
  smooth(pos, f, 3);
  return { pos, from, f };
}

/** Lets the page breathe between two pieces of work, so nothing on it stalls while the body is dressed. */
export type Rest = () => Promise<void>;
export async function dress(fig: Figure, rest: Rest): Promise<Dressed> {
  const { count, base, height } = fig, bones = fig.joints, isArm = bones.map((n) => /^(hum|ulna|rad|elbH|hand|th[ABC]|[imrl]\d)/.test(n)), isHead = bones.map((n) => n === 'head');
  const arm = new Float32Array(count), head = new Float32Array(count), body = Float32Array.from(base);
  for (let v = 0; v < count; v += 1) for (let k = 0; k < 4; k += 1) { const w = fig.weights[v * 4 + k] / 255, b = fig.bones[v * 4 + k]; if (isArm[b]) arm[v] += w; if (isHead[b]) head[v] += w; }
  // A quarter of the scanned definition: an ordinary body, not a trained one. Hair is a short, even layer.
  const up = normals(base, fig.indices), less = await slimmer(fig, rest);
  for (let v = 0; v < count; v += 1) {
    const [x, y, z] = [base[v * 3], base[v * 3 + 1], base[v * 3 + 2]], hair = head[v] > 0.5 ? ramp(0, 0.03, -hairAt(x, y, z)) : 0, crown = hair * ramp(1.6, 1.68, y);
    const raise = height[v] * 0.25 - less[v] * (1 - Math.min(1, head[v])) + hair * 0.0075 + crown * 0.006; for (let r = 0; r < 3; r += 1) body[v * 3 + r] += up[v * 3 + r] * raise;
  }
  for (let v = 1; v < body.length; v += 3) body[v] = Math.max(0, body[v]);

  const shirt = await layer(fig, rest, body, shirtAt, (v) => head[v] < 0.2, (p, v) => {
    // Below the chest the cloth hangs straight down instead of following the waist.
    const y = base[v * 3 + 1]; if (arm[v] > 0.4 && Math.abs(base[v * 3]) > 0.19) return;
    const k = ramp(1.3, 1.16, y), rx = 0.176, rz = 0.137 + 0.012 * Math.exp(-(((y - 1.02) / 0.1) ** 2)), cz = 0.02 + 0.01 * Math.exp(-(((y - 1.02) / 0.1) ** 2)), n = Math.hypot(p[0] / rx, (p[2] - cz) / rz); if (n < 1 && k) { const s = 1 + (1 / Math.max(n, 0.5) - 1) * k; p[0] *= s; p[2] = cz + (p[2] - cz) * s; }
  }, (v) => { const y = base[v * 3 + 1], x = Math.abs(base[v * 3]); return arm[v] > 0.4 && x > 0.18 ? 0.0075 + 0.0045 * ramp(1.34, 1.18, y) : 0.0045 + 0.009 * ramp(1.32, 1.05, y); }, 10);
  const bind = (n: string) => fig.bind[bones.indexOf(n)], knee = bind('tibL'), ankle = bind('footL'), hip = bind('femL');
  const trousers = await layer(fig, rest, body, trousersAt, (v) => arm[v] < 0.3, (p, v) => {
    // A straight leg: from the thigh down the cloth keeps one width round the middle of the leg.
    const y = base[v * 3 + 1], side = base[v * 3] > 0 ? 1 : -1, low = y < knee[1], a = low ? knee : hip, b = low ? ankle : knee, t = Math.min(1.1, Math.max(0, (a[1] - y) / (a[1] - b[1]))), cx = side * (a[0] + (b[0] - a[0]) * t), cz = a[2] + (b[2] - a[2]) * t + (low ? 0.012 * t : 0);
    const k = ramp(0.76, 0.52, y); if (!k) return; const dx = p[0] - cx, dz = p[2] - cz, r = Math.hypot(dx, dz) || 1, want = 0.0785 - 0.0055 * ramp(0.5, 0.1, y), s = r < want ? 1 + (want / r - 1) * k : 1;
    p[0] = cx + dx * s; p[2] = cz + dz * s;
  }, (v) => 0.006 + 0.004 * ramp(0.8, 0.6, base[v * 3 + 1]), 8);

  const parts: (Part & { toe?: number[]; nose?: number[] })[] = [{ pos: body, from: Array.from({ length: count }, (_, v) => v), f: fig.indices, id: 0 }, { ...shirt, id: 1 }, { ...trousers, id: 2 }, shoe(fig, 1), shoe(fig, -1)];
  const total = parts.reduce((n, p) => n + p.from.length, 0), faces = parts.reduce((n, p) => n + p.f.length, 0);
  const out: Dressed = { count: total, indices: new Uint32Array(faces), pos: new Float32Array(total * 3), nor: new Float32Array(total * 3), rest: new Float32Array(total * 3), extra: new Float32Array(total * 4), bones: new Uint8Array(total * 4), weights: new Uint8Array(total * 4), from: new Uint32Array(total) };
  const at = (n: string) => bones.indexOf(n), pelvis = at('pelvis');
  let v0 = 0, i0 = 0;
  for (const part of parts) {
    await rest();
    const nor = normals(part.pos, part.f); if (part.nose) for (let i = 0; i < part.nose.length; i += 1) { const k = part.nose[i], o = i * 3, s = part.pos[0] > 0 ? 1 : -1, n = [nor[o] * (1 - k) + s * 0.338 * k, nor[o + 1] * (1 - k * 0.6), nor[o + 2] * (1 - k) + 0.941 * k], l = Math.hypot(...n) || 1; for (let r = 0; r < 3; r += 1) nor[o + r] = n[r] / l; }
    out.pos.set(part.pos, v0 * 3); out.nor.set(nor, v0 * 3); for (let i = 0; i < part.f.length; i += 1) out.indices[i0 + i] = part.f[i] + v0;
    const { toe } = part; if (toe) {
      const S = part.pos[0] > 0 ? 'L' : 'R', foot = at('foot' + S), ball = at('toe' + S);
      toe.forEach((k, i) => { const o = v0 + i; out.rest.set(part.pos.subarray(i * 3, i * 3 + 3), o * 3); out.extra.set([1, 0, 0, 3], o * 4); out.bones.set([foot, ball, foot, foot], o * 4); out.weights.set([Math.round((1 - k) * 255), Math.round(k * 255), 0, 0], o * 4); });
    } else part.from.forEach((v, i) => {
      const o = v0 + i, y = base[v * 3 + 1], S = base[v * 3] > 0 ? 'L' : 'R'; out.from[o] = v; out.rest.set([base[v * 3], y, base[v * 3 + 2]], o * 3); out.extra.set([part.id ? 0.35 + 0.65 * fig.ao[v] : fig.ao[v], arm[v], head[v], part.id], o * 4);
      let b = Array.from(fig.bones.subarray(v * 4, v * 4 + 4)), w = Array.from(fig.weights.subarray(v * 4, v * 4 + 4), (x) => x / 255);
      // The hem of the shirt hangs from the hips, not from the legs. The foot of a trouser leg goes with the shin.
      if (part.id === 1) b = b.map((j) => /^(fem|hipH)/.test(bones[j]) ? pelvis : j);
      if (part.id === 2) { const k = ramp(0.24, 0.13, y); if (k) { const tib = at('tib' + S), kept = b.map((j, n) => ({ j, w: w[n] * (j === tib ? 1 : 1 - k) })), rest = 1 - kept.reduce((n, q) => n + q.w, 0), own = kept.find((q) => q.j === tib) ?? kept.sort((p, q) => p.w - q.w)[0]; if (own.j !== tib) { own.j = tib; own.w = 0; } own.w += rest; b = kept.map((q) => q.j); w = kept.map((q) => q.w); const all = w.reduce((n, q) => n + q, 0); w = w.map((q) => q / all); } }
      out.bones.set(b, o * 4); out.weights.set(w.map((x) => Math.round(x * 255)), o * 4);
    });
    v0 += part.from.length; i0 += part.f.length;
  }
  return out;
}
