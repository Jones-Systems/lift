// A whole rep, solved once and then only blended, so drawing a frame costs the same for every movement.
import type { Clip } from '../athlete/contract';
import type { Body } from '../../../features/shared/figure3d/body';
import { add, inv, len, mix, mul, rotate, slerp, sub, type Quat, type Vec } from '../../../features/shared/figure3d/math';
import { heading, point, SCALE, type Solver } from './pose';

/** Numbers for one bone: its turn, then where its joint is. */
export const STRIDE = 7;
export type Box = { center: number[]; size: number[] };
export type Track = {
  samples: number; row: number; bones: number; bells: number; data: Float32Array; prop: Box | null;
  /** Corners of the space the whole rep takes up. */
  lo: number[]; hi: number[];
};

export function compile(body: Body, clip: Clip, solve: Solver): Track {
  const samples = Math.min(120, Math.max(40, Math.round(clip.durationMs / 60))), bones = body.names.length;
  const first = clip.pose(0), bells = solve(first).bells.length, row = bones * STRIDE + bells * 6;
  const data = new Float32Array(samples * row), lo = [9, 0, 9], hi = [-9, 0, -9];
  for (let i = 0; i < samples; i += 1) {
    const solved = solve(clip.pose(i / samples)), o = i * row;
    body.names.forEach((name, b) => {
      const { r, p } = solved.bones[name], q = o + b * STRIDE;
      // Keep every turn on the same side as the one before, so blending takes the short way round.
      let sign = 1;
      if (i) { const w = q - row; sign = data[w] * r[0] + data[w + 1] * r[1] + data[w + 2] * r[2] + data[w + 3] * r[3] < 0 ? -1 : 1; }
      for (let k = 0; k < 4; k += 1) data[q + k] = r[k] * sign;
      for (let k = 0; k < 3; k += 1) { data[q + 4 + k] = p[k]; lo[k] = Math.min(lo[k], p[k]); hi[k] = Math.max(hi[k], p[k]); }
    });
    solved.bells.forEach(({ at, dir }, b) => { data.set(at, o + bones * STRIDE + b * 6); data.set(dir, o + bones * STRIDE + b * 6 + 3); });
  }
  let prop: Box | null = null;
  if (first.support) {
    const { center, size } = first.support;
    prop = { center: point(center), size: heading(size).map(v => Math.abs(v) / SCALE) };
    for (let k = 0; k < 3; k += 1) { lo[k] = Math.min(lo[k], prop.center[k] - prop.size[k] / 2); hi[k] = Math.max(hi[k], prop.center[k] + prop.size[k] / 2); }
  }
  // Joints sit inside the body.
  for (let k = 0; k < 3; k += 1) { lo[k] -= k === 1 ? 0 : 0.16; hi[k] += 0.17; }
  return { samples, row, bones, bells, data, prop, lo, hi };
}

const kept = new WeakMap<Track, Map<string, number>>();
/**
 * How much smaller the picture has to be so that nobody touches its edge at any moment of the rep. The clip's own camera is
 * planned for narrower heads and hands. `view` is that camera, straight on.
 */
export function fit(track: Track, names: readonly string[], view: Float32Array, aspect: number): number {
  let known = kept.get(track); if (!known) kept.set(track, known = new Map());
  const key = aspect.toFixed(2), was = known.get(key); if (was) return was;
  let most = 0;
  const see = (p: ArrayLike<number>, o: number, y: number, r: number) => {
    const c = [p[o + 2] * SCALE, (p[o + 1] + y) * SCALE, -p[o] * SCALE];
    for (const row of [0, 1]) { const at = view[row] * c[0] + view[4 + row] * c[1] + view[8 + row] * c[2] + view[12 + row]; most = Math.max(most, Math.abs(at) + r * SCALE * Math.hypot(view[row], view[4 + row], view[8 + row])); }
  };
  const parts = names.flatMap((name, b) => name === 'head' ? [[b, 0.2]] : /^m3/.test(name) ? [[b, 0.035]] : /^toe/.test(name) ? [[b, 0.085]] : []);
  for (let i = 0; i < track.samples; i += 4) {
    const o = i * track.row;
    for (const [b, r] of parts) see(track.data, o + b * STRIDE + 4, 0, r);
    for (let b = 0; b < track.bells; b += 1) see(track.data, o + track.bones * STRIDE + b * 6, 0, 0.1);
  }
  const k = Math.min(1, 0.965 / most); known.set(key, k); return k;
}

/** The pose at one moment of the loop, blended between the two nearest solved ones. */
export function sample(track: Track, phase: number, out: Float32Array): void {
  const t = (phase - Math.floor(phase)) * track.samples, i = Math.floor(t) % track.samples, f = t - Math.floor(t);
  const a = i * track.row, b = ((i + 1) % track.samples) * track.row, { data } = track;
  // The last pose may sit on the other side of the first one.
  for (let n = 0; n < track.bones; n += 1) {
    const o = n * STRIDE; let s = 0, l = 0;
    for (let k = 0; k < 4; k += 1) s += data[a + o + k] * data[b + o + k];
    s = s < 0 ? -1 : 1;
    for (let k = 0; k < 4; k += 1) { const v = data[a + o + k] * (1 - f) + data[b + o + k] * f * s; out[o + k] = v; l += v * v; }
    l = Math.sqrt(l);
    for (let k = 0; k < 4; k += 1) out[o + k] /= l;
    for (let k = 4; k < 7; k += 1) out[o + k] = data[a + o + k] * (1 - f) + data[b + o + k] * f;
  }
  for (let o = track.bones * STRIDE; o < track.row; o += 1) out[o] = data[a + o] * (1 - f) + data[b + o] * f;
}

/** How high each of these joints is when it rests on the floor. */
const LOW: readonly [name: RegExp, high: number][] = [[/^foot[LR]$/, 0.076], [/^toe[LR]$/, 0.018], [/^hand[LR]$/, 0.04], [/^(tib|tibia)[LR]$/, 0.06], [/^(pelvis|thorax|head)$/, 0.12]];
const turned = (row: Float32Array, o: number): Quat => [row[o], row[o + 1], row[o + 2], row[o + 3]], placed = (row: Float32Array, o: number): Vec => [row[o + 4], row[o + 5], row[o + 6]];
/**
 * Moves a person from one pose to another: `row` holds the pose to reach and becomes the one in between. Every bone turns in its
 * own joint, so arms and legs keep their length, and the lowest part of the body stays on the floor. Weights go along with the
 * hand that holds them. Returns where the weights of the first pose are now.
 */
export function blend(row: Float32Array, was: Float32Array, t: number, body: Body, bells: number): Float32Array {
  const { names, parent } = body, n = names.length, goal = row.slice(), at = n * STRIDE, hands = ['handL', 'handR'].map(x => names.indexOf(x) * STRIDE);
  const low = (of: Float32Array) => { let y = 9; names.forEach((name, b) => { const hit = LOW.find(([x]) => x.test(name)); if (hit) y = Math.min(y, of[b * STRIDE + 5] - hit[1]); }); return y; };
  const order = names.map((_, b) => b), deep = (b: number): number => (parent[b] >= 0 ? 1 + deep(parent[b]) : 0); order.sort((a, b) => deep(a) - deep(b));
  for (const b of order) {
    const o = b * STRIDE, p = parent[b] * STRIDE, qa = turned(was, o), qb = turned(goal, o);
    let q: Quat, where: Vec;
    if (parent[b] < 0) { q = slerp(qa, qb, t); where = mix(placed(was, o), placed(goal, o), t); } else {
      // The turn and the place of a bone as its own parent sees them, in each pose.
      const pa = turned(was, p), pb = turned(goal, p), now = turned(row, p);
      q = mul(now, slerp(mul(inv(pa), qa), mul(inv(pb), qb), t));
      where = add(placed(row, p), rotate(now, mix(rotate(inv(pa), sub(placed(was, o), placed(was, p))), rotate(inv(pb), sub(placed(goal, o), placed(goal, p))), t)));
    }
    row.set(q, o); row.set(where, o + 4);
  }
  const lift = low(was) + (low(goal) - low(was)) * t - low(row); for (let b = 0; b < n; b += 1) row[b * STRIDE + 5] += lift;
  const carry = (from: Float32Array, b: number, out: Float32Array, to: number) => {
    const spot: Vec = [from[at + b * 6], from[at + b * 6 + 1], from[at + b * 6 + 2]], h = hands.reduce((a, x) => (len(sub(spot, placed(from, x))) < len(sub(spot, placed(from, a))) ? x : a)), r = mul(turned(row, h), inv(turned(from, h)));
    out.set(add(placed(row, h), rotate(r, sub(spot, placed(from, h)))), to); out.set(rotate(r, [from[at + b * 6 + 3], from[at + b * 6 + 4], from[at + b * 6 + 5]]), to + 3);
  };
  for (let b = 0; b < bells; b += 1) carry(goal, b, row, at + b * 6);
  const old = new Float32Array(was.length - at); for (let b = 0; b < old.length / 6; b += 1) carry(was, b, old, b * 6);
  return old;
}
