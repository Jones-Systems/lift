// Makes two films of the same set read the same. Every line, angle and check in the recorded review is taken
// from the frames returned here, so they all share one set of points: single-frame jumps are dropped, short
// gaps are bridged, and each joint is the middle of its sightings over a short moment instead of one frame.
// The camera's roll is taken out first when the phone measured it; it is never guessed from the picture.
// This makes readings repeatable. It can't correct a detector that is wrong in the same way every time.
import { median, type Point } from './geometry';
import {
  LIFT_JOINT_GATE, STEADY_JUMP_SHARE_OF_BODY, STEADY_JUMP_WINDOW_S, STEADY_LIMB_RANGE, STEADY_MAX_BRIDGE_S, STEADY_WINDOW_S,
} from './thresholds';
import type { Joint, Landmark, PoseFrame } from './types';

type Sighting = Point & { confidence: number; source?: Landmark['source'] };
type Track = (Sighting | null)[];

const LIMBS: readonly (readonly [Joint, Joint])[] = (['left', 'right'] as const).flatMap(side => [
  [`${side}Shoulder`, `${side}Hip`], [`${side}Hip`, `${side}Knee`], [`${side}Knee`, `${side}Ankle`],
  [`${side}Shoulder`, `${side}Elbow`], [`${side}Elbow`, `${side}Wrist`],
] as [Joint, Joint][]);

const gap = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/** Middle position of the sightings within `half` seconds of frame i, or null when there are none. */
function middle(track: Track, t: readonly number[], i: number, half: number): Point | null {
  const near: Sighting[] = [];
  for (let k = i; k >= 0 && t[i]! - t[k]! <= half; k -= 1) if (track[k]) near.push(track[k]!);
  for (let k = i + 1; k < track.length && t[k]! - t[i]! <= half; k += 1) if (track[k]) near.push(track[k]!);
  return near.length ? { x: median(near.map(p => p.x)), y: median(near.map(p => p.y)) } : null;
}

/** Undo the camera's roll about the picture's centre. Positive roll means the scene looks turned clockwise. */
export function levelled(point: Point, aspectRatio: number, rollDeg: number): Point {
  const a = (-rollDeg * Math.PI) / 180; const x = point.x - aspectRatio / 2; const y = point.y - 0.5;
  return { x: x * Math.cos(a) - y * Math.sin(a) + aspectRatio / 2, y: x * Math.sin(a) + y * Math.cos(a) + 0.5 };
}

/**
 * The same frames with steadied joints. Points below the review's gate are left out, never raised. A bridged
 * point is marked 'interpolated' and keeps the weaker confidence of its two ends.
 */
export function steadyFrames(frames: readonly PoseFrame[], rollDeg: number | null = null): PoseFrame[] {
  const t = frames.map(f => f.t);
  const names = [...new Set(frames.flatMap(f => Object.keys(f.joints) as Joint[]))];
  const tracks = new Map<Joint, Track>(names.map(name => [name, frames.map(f => {
    const l = f.joints[name];
    if (!l || !(l.confidence >= LIFT_JOINT_GATE) || !Number.isFinite(l.x) || !Number.isFinite(l.y)) return null;
    const p = { x: l.x * f.aspectRatio, y: l.y };
    return { ...(rollDeg ? levelled(p, f.aspectRatio, rollDeg) : p), confidence: l.confidence, ...(l.source ? { source: l.source } : {}) };
  })]));

  const limbs = LIMBS.flatMap(([a, b]) => {
    const from = tracks.get(a); const to = tracks.get(b);
    if (!from || !to) return [];
    const usual = median(from.map((p, i) => (p && to[i] ? gap(p, to[i]!) : Number.NaN)));
    return usual > 0 ? [{ a, b, from, to, usual }] : [];
  });
  // Body size on screen: shoulder to ankle along the better-seen side.
  const body = Math.max(...(['left', 'right'] as const).map(side => limbs.filter(l => l.a.startsWith(side) && !/Elbow|Wrist/.test(l.a + l.b))
    .reduce((sum, l) => sum + l.usual, 0)), 0);

  if (body > 0) {
    for (const [name, track] of tracks) {
      const centre = track.map((p, i) => (p ? middle(track, t, i, STEADY_JUMP_WINDOW_S) : null));
      tracks.set(name, track.map((p, i) => (p && gap(p, centre[i]!) <= STEADY_JUMP_SHARE_OF_BODY * body ? p : null)));
    }
    // A limb can't change length. When one does, the weaker of its two joints is on the wrong spot.
    for (const { a, b, usual } of limbs) {
      const from = tracks.get(a)!; const to = tracks.get(b)!;
      from.forEach((p, i) => {
        const q = to[i];
        if (!p || !q) return;
        const share = gap(p, q) / usual;
        if (share >= STEADY_LIMB_RANGE[0] && share <= STEADY_LIMB_RANGE[1]) return;
        if (p.confidence < q.confidence) from[i] = null; else to[i] = null;
      });
    }
  }

  const steadied = new Map(names.map(name => {
    const track = tracks.get(name)!;
    const out: (Landmark | null)[] = track.map((p, i) => (p ? { ...p, ...middle(track, t, i, STEADY_WINDOW_S)! } : null));
    let last = -1;
    out.forEach((p, i) => {
      if (!p || track[i] === null) return;
      if (last >= 0 && i - last > 1 && t[i]! - t[last]! <= STEADY_MAX_BRIDGE_S) {
        const a = out[last]!;
        for (let k = last + 1; k < i; k += 1) {
          const share = (t[k]! - t[last]!) / (t[i]! - t[last]!);
          out[k] = { x: a.x + (p.x - a.x) * share, y: a.y + (p.y - a.y) * share, confidence: Math.min(a.confidence, p.confidence), source: 'interpolated' };
        }
      }
      last = i;
    });
    return [name, out] as const;
  }));
  return frames.map((f, i) => ({ ...f, joints: Object.fromEntries(names.flatMap(name => {
    const p = steadied.get(name)![i];
    return p ? [[name, { ...p, x: p.x / f.aspectRatio }]] : [];
  })) }));
}
