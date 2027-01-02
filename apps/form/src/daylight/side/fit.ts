// How a movement fits beside the words. Someone standing gets a tall field on the left; someone lying down gets a wide, low one
// across the foot. Whichever shows them larger wins, and someone wide is turned a little toward you first.
import type { Clip } from '../../movements/figure/athlete/contract';
import { camera, project } from '../../movements/figure/athlete/space';
import { clipFor, turnLimits } from '../../movements/figure/clips';
import { k } from './tokens';

export type Box = { left: number; right: number; top: number; bottom: number };
export type Spot = { scale: number; x: number; y: number };
export type Rect = { x: number; y: number; w: number; h: number; r: number };
export type Fit = { /** Stands beside the words, or lies under them. */ way: 'stand' | 'lie'; field: Rect; spot: Spot; /** Turned this far from the movement's own view. */ angle: number; /** Where the person really is. */ top: number };
type Point = Parameters<typeof project>[1];

const made = new Map<string, Box>();
/** The room a whole rep takes in a picture of `w` by `h`, seen from `angle`. */
export function boundsOf(id: string, w: number, h: number, angle = 0): Box {
  const key = `${id}|${Math.round(w)}|${Math.round(h)}|${angle}`, kept = made.get(key); if (kept) return kept;
  const clip: Clip = clipFor(id), view = camera(clip, w / h, angle), metre = (Math.hypot(view[1], view[5], view[9]) * h) / 2, box: Box = { left: w, right: 0, top: h, bottom: 0 };
  const take = (p: Point, r: number) => { const [x, y] = project(view, p), px = ((x + 1) / 2) * w, py = ((1 - y) / 2) * h, far = r * metre; box.left = Math.min(box.left, px - far); box.right = Math.max(box.right, px + far); box.top = Math.min(box.top, py - far); box.bottom = Math.max(box.bottom, py + far); };
  for (const phase of [0, 0.125, 0.25, 0.375, 0.5]) {
    const pose = clip.pose(phase); take(pose.head, 0.15); /* The hair. */ take([pose.head[0], pose.head[1] + 0.09, pose.head[2]], 0.13); take(pose.pelvis, 0.21);
    for (const limb of [pose.left, pose.right]) { take(limb.shoulder, 0.1); take(limb.elbow, 0.07); take(limb.grip, 0.1); take(limb.knee, 0.08); take(limb.ankle, 0.09); take(limb.toe, 0.06); }
    for (const weight of pose.weights) take(weight.center, 0.15);
    if (pose.support) { const { center, size } = pose.support; for (const a of [-1, 1]) for (const b of [-1, 1]) for (const d of [-1, 1]) take([center[0] + (size[0] * a) / 2, center[1] + (size[1] * b) / 2, center[2] + (size[2] * d) / 2], 0.02); }
  }
  made.set(key, box); return box;
}
type Room = { left: number; right: number; ceiling: number; floor: number };
/** Stands the person on `floor`, in the middle of the room, as large as it allows. */
function standIn(box: Box, w: number, h: number, room: Room): Spot {
  const scale = Math.max(0.05, Math.min(k.most, (room.right - room.left) / (box.right - box.left), (room.floor - room.ceiling) / (box.bottom - box.top)));
  return { scale, x: (room.left + room.right) / 2 - (w / 2 + ((box.left + box.right) / 2 - w / 2) * scale), y: room.floor - (h / 2 + (box.bottom - h / 2) * scale) };
}
/** The same person in the middle of the small square. */
export function centerIn(box: Box, w: number, h: number, at: Rect): Spot {
  const scale = Math.min(at.w / (box.right - box.left), at.h / (box.bottom - box.top)) * 0.88, cx = (box.left + box.right) / 2, cy = (box.top + box.bottom) / 2;
  return { scale, x: at.x + at.w / 2 - (w / 2 + (cx - w / 2) * scale), y: at.y + at.h / 2 - (h / 2 + (cy - h / 2) * scale) };
}
/** The best way to show this movement in a stage of `w` by `h` whose words begin at `seam`. */
export function fitIn(id: string, w: number, h: number, seam: number, { only, top = 0, band = Math.round(Math.max(k.bandLeast, Math.min(k.bandMost, h * k.band))) }: { only?: 'stand'; /** Words stand in the field, this far down. */ top?: number; /** How high the low field may be. */ band?: number } = {}): Fit {
  const column: Room = { left: k.side, right: seam - k.side, ceiling: k.head + top, floor: h - Math.min(k.feet, h * k.feetShare) }, [least, most] = turnLimits[id] ?? [-k.turn, k.turn];
  let angle = 0, spot = standIn(boundsOf(id, w, h), w, h, column), best = spot.scale;
  const plain = boundsOf(id, w, h), bent = (plain.bottom - plain.top) * spot.scale < h * k.hollow;
  // Bent over, they turn further toward you and reach a little past the edge, so they stay as large as someone standing.
  if (bent) { column.left = k.side / 2; column.right = seam + k.side * 2; spot = standIn(plain, w, h, column); best = spot.scale; }
  for (let a = k.turnStep; a <= (bent ? k.turnBent : k.turn); a += k.turnStep) for (const way of [a, -a]) { if (way < least || way > most) continue; const next = standIn(boundsOf(id, w, h, way), w, h, column), worth = next.scale * (1 - a / 240); if (worth > best * 1.01) { best = worth; spot = next; angle = way; } }
  const low = standIn(boundsOf(id, w, h), w, h, { left: k.inset + k.side, right: w - k.inset * 2 - k.side, ceiling: h - band - k.poke, floor: h - k.feet });
  const own = boundsOf(id, w, h, angle), hollow = (own.bottom - own.top) * spot.scale < h * k.hollow;
  // Someone bent over or sitting would leave a tall field half empty, so they get the low one too, unless it shrinks them.
  if (!only && low.scale > spot.scale * (hollow ? k.spare : k.wide)) { const box = boundsOf(id, w, h); return { way: 'lie', field: { x: 0, y: h - band, w: w - k.inset, h: band, r: k.round }, spot: low, angle: 0, top: low.y + h / 2 + (box.top - h / 2) * low.scale }; }
  // Still shorter than the field: they stand nearer its middle than its foot.
  const free = h - k.feet - k.head - top - (own.bottom - own.top) * spot.scale; if (bent && free > 0) spot = { ...spot, y: spot.y - free * k.lift };
  return { way: 'stand', field: { x: 0, y: 0, w: seam, h, r: k.round }, spot, angle, top: spot.y + h / 2 + (own.top - h / 2) * spot.scale };
}
/** The same fit on the other side: the person on the right, the words on the left. */
export function turnOver(fit: Fit, w: number, on: boolean): Fit {
  if (!on) return fit; const by = w - fit.field.w; return { ...fit, field: { ...fit.field, x: by }, spot: { ...fit.spot, x: fit.spot.x + by } };
}
