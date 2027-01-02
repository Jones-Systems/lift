// Places on the standing person, to point at and to mark. They follow the person as they turn, because each is a real point on
// the body, seen through the same camera that draws it.
import type { Muscle } from '../../movements/contract';
import { muscles } from '../../movements/data/muscles';
import type { Point } from '../../movements/figure/athlete/contract';
import { camera, project } from '../../movements/figure/athlete/space';
import { clipFor } from '../../movements/figure/clips';
import { sided, type Place, type Side } from '../../whole/core/care';
import { turnTo } from './tokens';

export const STANDS = 'calf-raise';
export type Facing = 'front' | 'back';
export type Where = { place: Place; side?: Side };
type Joint = Where & { at: Point; faces: Facing | 'both' };
const clip = clipFor(STANDS), pose = clip.pose(0), between = (a: Point, b: Point, k: number): Point => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k], up = ([x, y, z]: Point, by: number): Point => [x, y + by, z];
const joints: readonly Joint[] = (() => {
  const top = between(pose.left.shoulder, pose.right.shoulder, 0.5), one = (place: Place, at: Point, faces: Joint['faces']): Joint => ({ place, at, faces });
  const pair = (place: Place, at: (limb: typeof pose.left) => Point, faces: Joint['faces']): Joint[] => [{ place, side: 'left', at: at(pose.left), faces }, { place, side: 'right', at: at(pose.right), faces }];
  return [
    one('head', up(pose.head, 0.05), 'both'), one('neck', up(pose.neck, -0.01), 'both'), one('chest', up(top, -0.1), 'front'), one('upper-back', up(top, -0.12), 'back'), one('middle', up(pose.pelvis, 0.2), 'front'), one('lower-back', up(pose.pelvis, 0.15), 'back'),
    ...pair('shoulders', (l) => up(l.shoulder, 0.01), 'both'), ...pair('front-arms', (l) => between(l.shoulder, l.elbow, 0.55), 'front'), ...pair('back-arms', (l) => between(l.shoulder, l.elbow, 0.55), 'back'), ...pair('elbow', (l) => l.elbow, 'both'), ...pair('forearms', (l) => between(l.elbow, l.wrist, 0.5), 'both'), ...pair('wrist', (l) => between(l.wrist, l.grip, 0.3), 'both'),
    ...pair('hip', (l) => up(l.hip, 0.03), 'front'), ...pair('glutes', (l) => up(l.hip, -0.02), 'back'), ...pair('front-thighs', (l) => between(l.hip, l.knee, 0.5), 'front'), ...pair('back-thighs', (l) => between(l.hip, l.knee, 0.55), 'back'), ...pair('knee', (l) => l.knee, 'both'),
    ...pair('shin', (l) => between(l.knee, l.ankle, 0.5), 'front'), ...pair('calves', (l) => between(l.knee, l.ankle, 0.35), 'back'), ...pair('ankle', (l) => l.ankle, 'both'),
  ];
})();
/** Without a side, both sides are meant. */
export const sameSpot = (a: Where, b: Where) => a.place === b.place && (!sided(a.place) || !a.side || !b.side || a.side === b.side);
/** Which side of the body faces us after this much of a turn. */
export const facingAt = (degrees: number): Facing => { const off = (((degrees - turnTo.front) % 360) + 360) % 360; return off < 90 || off > 270 ? 'front' : 'back'; };
/** The side of the body that shows a place. Front when both do. */
export const facingOf = (x?: Where | null): Facing => (x && joints.find((j) => sameSpot(j, x))?.faces === 'back' ? 'back' : 'front');
export type Seen = Where & { x: number; y: number };
/** Where each place stands in a picture of `w` by `h`, from the side that faces us. */
export function seenAt(w: number, h: number, degrees: number, only?: readonly Where[]): Seen[] {
  const view = camera(clip, w / h, degrees), facing = facingAt(degrees);
  return joints.filter((j) => (j.faces === 'both' || j.faces === facing) && (!only || only.some((o) => sameSpot(j, o)))).map(({ place, side, at }) => { const [x, y] = project(view, at); return { place, side, x: ((x + 1) / 2) * w, y: ((1 - y) / 2) * h }; });
}
const isMuscle = (x: Place): x is Muscle => x in muscles;
/** What a finger means: a joint right under it, then the muscle that was drawn there, then whatever is nearest. */
export function pointed(list: readonly Seen[], x: number, y: number, h: number, muscle: Muscle | null): Where | null {
  const near = list.map((s) => ({ s, off: Math.hypot(s.x - x, s.y - y) })).sort((a, b) => a.off - b.off), joint = near.find((n) => !isMuscle(n.s.place) && n.off < h * 0.034), best = joint ?? (muscle ? near.find((n) => n.s.place === muscle) : undefined) ?? near.find((n) => n.off < h * 0.09);
  return best ? { place: best.s.place, side: best.s.side } : null;
}
