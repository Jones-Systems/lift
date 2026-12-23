// Turns the anatomical skin into friendlier bodies. A form changes the surface only: it is built around the same
// skeleton with the same weights, so every form performs every exercise with the same joints, grips and footing.
import type { Body } from '../../../apps/form/src/features/shared/figure3d/body';
import type { Skin } from './asset';

export type Shape = {
  /** Smoothing passes. More removes facial features, tendons and muscle edges while keeping overall girth. */
  smooth: number;
  /** Head size, 1 is life size. */
  head: number;
  /** 0 keeps the scanned head, 1 is a smooth egg. */
  round: number;
  /** Metres added to the surface. */
  puff: { torso: number; arm: number; leg: number; calf: number; hand: number; foot: number };
  /** What happens at the joints: nothing, pinched like a balloon, or a ball between two grooves. */
  joints?: 'pinch' | 'ball';
  /** Depth of a pinch at the knee, or of a groove, in metres. */
  depth?: number;
};
export type FormMesh = { pos: Float32Array; nor: Float32Array; /** Soft contact shade, distance to the nearest joint (0.5 is the edge of its ball), share of arm, share of head. */ extra: Float32Array; /** Middle of the head and its half width, for the face and hair. */ head: [number, number, number, number] };
type V3 = readonly number[];
const unit = (a: V3) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/** Averages a value with its neighbours. `hold` keeps a vertex in place, 0 is free and 1 is fixed. */
export function relax(skin: Skin, data: Float32Array, width: number, passes: number, hold?: Float32Array): Float32Array {
  let a: Float32Array = data.slice(), b: Float32Array = new Float32Array(a.length);
  for (let n = 0; n < passes; n += 1) {
    for (let v = 0; v < skin.count; v += 1) {
      const s = skin.start[v], e = skin.start[v + 1], k = e > s ? 0.6 * (1 - (hold ? hold[v] : 0)) : 0;
      for (let c = 0; c < width; c += 1) { let sum = 0; for (let i = s; i < e; i += 1) sum += a[skin.list[i] * width + c]; const o = v * width + c; b[o] = a[o] + (k ? (sum / (e - s) - a[o]) * k : 0); }
    }
    [a, b] = [b, a];
  }
  return a;
}
export function normals(skin: Skin, p: Float32Array): Float32Array {
  const n = new Float32Array(p.length), f = skin.indices;
  for (let i = 0; i < f.length; i += 3) {
    const a = f[i] * 3, b = f[i + 1] * 3, c = f[i + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    for (const o of [a, b, c]) { n[o] += x; n[o + 1] += y; n[o + 2] += z; }
  }
  for (let o = 0; o < n.length; o += 3) { const l = Math.hypot(n[o], n[o + 1], n[o + 2]) || 1; n[o] /= l; n[o + 1] /= l; n[o + 2] /= l; }
  return n;
}

const REGION = (n: string) => /^(head|neckB)/.test(n) ? 'head' : /^(hum|ulna|rad|elbH)/.test(n) ? 'arm' : /^(hand|th[ABC]|[imrl]\d)/.test(n) ? 'hand' : /^(fem|kneeH|pat)/.test(n) ? 'leg' : /^tib/.test(n) ? 'calf' : /^(foot|toe)/.test(n) ? 'foot' : 'torso';

export function buildForm(skin: Skin, body: Body, shape: Shape): FormMesh {
  const { count } = skin, kinds = ['head', 'arm', 'hand', 'leg', 'calf', 'foot', 'torso'], of = body.names.map((n) => kinds.indexOf(REGION(n)));
  let share: Float32Array = new Float32Array(count * 7);
  for (let v = 0; v < count; v += 1) for (let k = 0; k < 4; k += 1) share[v * 7 + of[skin.bones[v * 4 + k]]] += skin.weights[v * 4 + k] / 255;
  share = relax(skin, share, 7, 6);

  // Smooth away the detail, then push the surface back out by the broad part of what was lost, so limbs do not thin.
  const hold = new Float32Array(count); for (let v = 0; v < count; v += 1) hold[v] = Math.min(1, share[v * 7 + 2] * 0.93 + share[v * 7 + 5] * 0.1);
  let p = relax(skin, skin.rest, 3, shape.smooth, hold), n = normals(skin, p);
  // In a fold such as the armpit neighbouring directions disagree, and pushing along them would crumple the skin.
  const wide = relax(skin, n, 3, 8); for (let o = 0; o < wide.length; o += 3) { const l = Math.hypot(wide[o], wide[o + 1], wide[o + 2]); const k = l > 0.35 ? 1 / l : 1; for (let c = 0; c < 3; c += 1) n[o + c] = wide[o + c] * k; }
  let lost: Float32Array = new Float32Array(count); for (let v = 0; v < count; v += 1) { const o = v * 3; lost[v] = (skin.rest[o] - p[o]) * n[o] + (skin.rest[o + 1] - p[o + 1]) * n[o + 1] + (skin.rest[o + 2] - p[o + 2]) * n[o + 2]; }
  lost = relax(skin, lost, 1, Math.round(shape.smooth * 0.8));

  // The cut between arm and ribs has no roundness of its own to restore.
  for (let v = 0; v < count; v += 1) { const y = skin.rest[v * 3 + 1], x = Math.abs(skin.rest[v * 3]); const d = Math.hypot((x - 0.165) / 0.04, (y - 1.28) / 0.06, (skin.rest[v * 3 + 2] - 0.06) / 0.08); if (d < 1) lost[v] *= d * d; }

  let near: Float32Array = new Float32Array(count).fill(1);
  if (shape.joints) { for (let v = 0; v < count; v += 1) near[v] = joint(body, [p[v * 3], p[v * 3 + 1], p[v * 3 + 2]], share.subarray(v * 7, v * 7 + 7)); near = relax(skin, near, 1, 2); }

  const { puff } = shape, add = [shape.head > 1 ? 0.002 : 0, puff.arm, puff.hand, puff.leg, puff.calf, puff.foot, puff.torso];
  let out: Float32Array = new Float32Array(count);
  for (let v = 0; v < count; v += 1) {
    let a = 0; for (let k = 0; k < 7; k += 1) a += share[v * 7 + k] * add[k];
    const j = near[v], d = shape.depth ?? 0;
    if (shape.joints === 'pinch') { const t = Math.min(1, j / 0.8); a = a * Math.sqrt(t * (2 - t)) - d * (1 - t) * (1 - t) * (share[v * 7 + 6] * 0.5 + share[v * 7 + 1] * 0.55 + share[v * 7 + 2] * 0.3 + share[v * 7 + 3] + share[v * 7 + 4] * 0.9 + share[v * 7 + 5] * 0.5); }
    if (shape.joints === 'ball') { a += j < 0.5 ? Math.cos(j * Math.PI) * 0.004 : 0; a -= d * Math.exp(-(((j - 0.5) / 0.1) ** 2)); }
    out[v] = lost[v] + a;
  }
  if (shape.joints !== 'ball') out = relax(skin, out, 1, 3);
  const free = new Float32Array(count), egg = new Float32Array(count * 3);
  const EGG = [0.088, 0.112, 0.1], mid = [0, 1.603, 0.084], base = 1.5, ease = (t: number) => { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x); };
  for (let v = 0; v < count; v += 1) {
    const o = v * 3; for (let k = 0; k < 3; k += 1) p[o + k] += n[o + k] * out[v];
    const h = ease(share[v * 7] * 1.3) * ease((p[o + 1] - 1.47 + Math.max(0, p[o + 2] - 0.09) * 0.6) / 0.055);
    free[v] = 1 - h * shape.round;
    if (h > 0) {
      const d = [0, 1, 2].map((k) => (p[o + k] - mid[k]) / EGG[k]), l = Math.hypot(d[0], d[1], d[2]) || 1;
      for (let k = 0; k < 3; k += 1) { p[o + k] += (mid[k] + d[k] / l * EGG[k] - p[o + k]) * h * shape.round; egg[o + k] = d[k] / EGG[k]; }
      const g = 1 + (shape.head - 1) * h; p[o] *= g; p[o + 1] = base + (p[o + 1] - base) * g; p[o + 2] = mid[2] + (p[o + 2] - mid[2]) * g;
    }
    // Nothing goes through the floor, and a sole stays flat.
    p[o + 1] = Math.max(p[o + 1], 0);
  }
  p = relax(skin, p, 3, 8, free); n = normals(skin, p);
  // The scan's face has uneven triangles. An egg has an exact direction at every point, so the head uses that.
  for (let v = 0; v < count; v += 1) { const k = 1 - free[v]; if (k <= 0) continue; const e = unit([egg[v * 3], egg[v * 3 + 1], egg[v * 3 + 2]]), m = unit([0, 1, 2].map((c) => n[v * 3 + c] * (1 - k) + e[c] * k)); n.set(m, v * 3); }
  const ao = relax(skin, skin.ao, 1, Math.min(30, shape.smooth)), extra = new Float32Array(count * 4);
  for (let v = 0; v < count; v += 1) extra.set([ao[v], near[v], share[v * 7 + 1] + share[v * 7 + 2], share[v * 7]], v * 4);
  return { pos: p, nor: n, extra, head: [0, base + (mid[1] - base) * shape.head, mid[2], EGG[0] * shape.head] };
}

/** Distance to the nearest joint plane, as a share of twice that joint's radius. */
function joint(body: Body, p: V3, share: Float32Array): number {
  const s = p[0] > 0 ? 'L' : 'R', sign = p[0] > 0 ? 1 : -1, R = body.rest, arm = share[1] + share[2], leg = share[3] + share[4] + share[5];
  const to = (a: string, b: string) => unit([0, 1, 2].map((k) => R[b + s][k] - R[a + s][k]));
  const list: [V3, V3, number][] = [];
  if (p[1] > 1.42 && arm < 0.1) list.push([[0, 1.475, 0.075], [0, 0.96, -0.28], 0.018]);
  if (arm > 0.5) list.push([R['ulna' + s], to('hum', 'ulna'), 0.036], [R['hand' + s], to('rad', 'hand'), 0.019]);
  if (arm > 0.04) list.push([R['hum' + s], unit([sign, -0.62, 0]), 0.03]);
  if (leg > 0.5) list.push([R['tib' + s], to('fem', 'tib'), 0.05], [R['foot' + s], unit([0, -1, 0.1]), 0.024]);
  if (arm < 0.3 && leg < 0.3 && p[1] < 1.3) list.push([[0, 1.075, 0.08], [0, 1, 0], 0.034]);
  let best = 1; for (const [c, a, r] of list) best = Math.min(best, Math.abs((p[0] - c[0]) * a[0] + (p[1] - c[1]) * a[1] + (p[2] - c[2]) * a[2]) / (2 * r));
  return best;
}
