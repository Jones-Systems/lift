// Where a movement really sits inside its picture, so the person can stand on the panel's edge and never reach the words above.
import { clipFor } from '../../movements/figure/clips';
import { camera, project } from '../../movements/figure/athlete/space';
import type { Clip } from '../../movements/figure/athlete/contract';

export type Box = { left: number; right: number; top: number; bottom: number };
type Point = Parameters<typeof project>[1];
const made = new Map<string, Box>();
/** The room a movement takes over a whole rep, in points, in a picture of `w` by `h`. */
export function boundsOf(id: string, w: number, h: number): Box {
  const key = `${id}|${Math.round(w)}|${Math.round(h)}`, kept = made.get(key); if (kept) return kept;
  const clip: Clip = clipFor(id), view = camera(clip, w / h), metre = (Math.hypot(view[1], view[5], view[9]) * h) / 2, box: Box = { left: w, right: 0, top: h, bottom: 0 };
  const take = (p: Point, r: number) => {
    const [x, y] = project(view, p), px = ((x + 1) / 2) * w, py = ((1 - y) / 2) * h, far = r * metre;
    box.left = Math.min(box.left, px - far); box.right = Math.max(box.right, px + far); box.top = Math.min(box.top, py - far); box.bottom = Math.max(box.bottom, py + far);
  };
  for (const phase of [0, 0.25, 0.5]) {
    const pose = clip.pose(phase); take(pose.head, 0.15); take(pose.pelvis, 0.16);
    for (const limb of [pose.left, pose.right]) { take(limb.shoulder, 0.1); take(limb.elbow, 0.07); take(limb.grip, 0.1); take(limb.knee, 0.08); take(limb.ankle, 0.09); take(limb.toe, 0.06); }
    for (const weight of pose.weights) take(weight.center, 0.15);
    if (pose.support) { const { center, size } = pose.support; for (const a of [-1, 1]) for (const b of [-1, 1]) for (const c of [-1, 1]) take([center[0] + (size[0] * a) / 2, center[1] + (size[1] * b) / 2, center[2] + (size[2] * c) / 2], 0.02); }
  }
  const clean: Box = { left: Math.max(0, box.left), right: Math.min(w, box.right), top: Math.max(0, box.top), bottom: Math.min(h, box.bottom) };
  made.set(key, clean); return clean;
}
export type Spot = { scale: number; x: number; y: number };
/** How to move and size the picture so the movement stands on `floor`, in the middle of `left` to `right`, and stays under `ceiling`. */
export function standIn(box: Box, w: number, h: number, room: { left: number; right: number; ceiling: number; floor: number }, most = 1.3): Spot {
  const scale = Math.max(0.05, Math.min(most, (room.right - room.left) / (box.right - box.left), (room.floor - room.ceiling) / (box.bottom - box.top)));
  return { scale, x: (room.left + room.right) / 2 - (w / 2 + ((box.left + box.right) / 2 - w / 2) * scale), y: room.floor - (h / 2 + (box.bottom - h / 2) * scale) };
}
/** The same in the middle of the small square. */
export function centerIn(box: Box, w: number, h: number, square: { left: number; top: number; side: number }): Spot {
  const scale = Math.min(square.side / (box.right - box.left), square.side / (box.bottom - box.top)) * 0.9, cx = (box.left + box.right) / 2, cy = (box.top + box.bottom) / 2;
  return { scale, x: square.left + square.side / 2 - (w / 2 + (cx - w / 2) * scale), y: square.top + square.side / 2 - (h / 2 + (cy - h / 2) * scale) };
}
/** Brings one point of the picture to `to`, this much larger. */
export const closeTo = (aim: { x: number; y: number }, w: number, h: number, to: { x: number; y: number }, scale: number): Spot => ({ scale, x: to.x - (w / 2 + (aim.x - w / 2) * scale), y: to.y - (h / 2 + (aim.y - h / 2) * scale) });
