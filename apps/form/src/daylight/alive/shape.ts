// How much room a person takes in each movement, so they can be drawn as large as the space allows with their feet on the line.
import { camera, project } from '../../movements/figure/athlete/space';
import type { Point } from '../../movements/figure/athlete/contract';
import { clipFor } from '../../movements/figure/clips';
import { k } from './tokens';

export type Reach = { left: number; right: number; top: number; bottom: number };
/** The part of a box of this size that the person fills over a whole repetition. */
export function reachOf(id: string, w: number, h: number): Reach {
  const clip = clipFor(id), view = camera(clip, w / h), out: Reach = { left: w, right: 0, top: h, bottom: 0 };
  const put = (p: Point, r: number) => { const [x, y] = project(view, p), wide = (r * Math.hypot(view[1], view[5], view[9]) * h) / 2, px = ((x + 1) / 2) * w, py = ((1 - y) / 2) * h; out.left = Math.min(out.left, px - wide); out.right = Math.max(out.right, px + wide); out.top = Math.min(out.top, py - wide); out.bottom = Math.max(out.bottom, py + wide); };
  for (const phase of [0, 0.25, 0.5]) {
    const pose = clip.pose(phase); put(pose.head, 0.14); put(pose.pelvis, 0.16);
    for (const limb of [pose.left, pose.right]) { put(limb.shoulder, 0.1); put(limb.elbow, 0.06); put(limb.grip, 0.08); put(limb.knee, 0.08); put(limb.ankle, 0.09); put(limb.toe, 0.06); }
    for (const x of pose.weights) put(x.center, 0.14);
    if (pose.support) { const { center: [x, y, z], size: [a, b, d] } = pose.support; for (const i of [-1, 1]) for (const j of [-1, 1]) for (const n of [-1, 1]) put([x + (a * i) / 2, y + (b * j) / 2, z + (d * n) / 2], 0.02); }
  }
  return out;
}
const known = new Map<string, number>();
/** Wider than tall is more than 1. */
export function shapeOf(id: string): number { let x = known.get(id); if (!x) { const r = reachOf(id, 400, 400); x = (r.right - r.left) / (r.bottom - r.top); known.set(id, x); } return x; }
/** Lying down, on hands and knees, or spread out: they need the whole width. */
export const isWide = (id: string) => shapeOf(id) > k.wide;
