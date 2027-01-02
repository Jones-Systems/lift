// The standing person of the map, and where each of the seven places is on them. Every place is a real point on the body, seen through
// the camera that draws it, so it stays put when the person turns.
import { movementById } from '../../movements/data/movements';
import type { Point } from '../../movements/figure/athlete/contract';
import { camera, project } from '../../movements/figure/athlete/space';
import { clips } from '../../movements/figure/clips';
import { stills } from '../../movements/figure/body/stills';
import type { CheckId, Side } from '../checks';
import { k } from './tokens';

export const STANDS = 'check-stands', CHAIR = 'check-chair', ARMS_OUT = 'check-arms-out', still = 0.03;
/** One and the same person stands on the map and shows every check. Standing works no muscle, so none is colored in. Runs once, before anything is drawn. */
export function stand() {
  for (const [id, from, picture] of [[STANDS, 'calf-raise', 'hip-hinge'], [CHAIR, 'sit-to-stand', 'sit-to-stand']] as const) {
    clips[id] = clips[from]; movementById[id] = { ...movementById[from], id, name: id === STANDS ? 'Standing' : 'Up from a chair', ...(id === STANDS ? { main: [], also: [], steady: [] } : null) };
    if (stills[picture]) stills[id] = id === STANDS ? [stills[picture][1], stills[picture][1]] : stills[picture];
  }
  reach();
}
/** The standing person with both arms straight out, seen by the same camera, for the two lengths. */
export function reach() { const out = clips['side-raise'].pose(0.37); clips[ARMS_OUT] = { ...clips[STANDS], pose: () => ({ ...out, weights: [] }) }; movementById[ARMS_OUT] = { ...movementById[STANDS], id: ARMS_OUT, name: 'Standing, arms out' }; }
/** The same movement, shown by the map's own person. */
export const ours = (figure: string) => (figure === 'sit-to-stand' ? CHAIR : figure);

const clip = clips['calf-raise'], pose = clip.pose(0), up = ([x, y, z]: Point, by: number, out = 0): Point => [x, y + by, z + out], half = (a: Point, b: Point, n: number): Point => [a[0] + (b[0] - a[0]) * n, a[1] + (b[1] - a[1]) * n, a[2] + (b[2] - a[2]) * n];
const both = (at: (limb: typeof pose.left, out: -1 | 1) => Point) => ({ left: at(pose.left, pose.left.hip[2] < 0 ? -1 : 1), right: at(pose.right, pose.right.hip[2] < 0 ? -1 : 1) });
const points: Record<CheckId, Record<Side, Point>> = {
  shoulders: both((l) => up(l.shoulder, 0.01)), pushup: both((l) => half(l.shoulder, l.elbow, 0.62)), side: both((_, out) => up(pose.pelvis, 0.19, out * 0.115)), hips: both((l, out) => up(l.hip, 0.02, out * 0.035)),
  chair: both((l) => half(l.hip, l.knee, 0.55)), ankles: both((l) => up(l.ankle, 0.02)), balance: both((l) => half(l.ankle, l.toe, 0.75)),
};
export type Spot = Record<Side, [x: number, y: number]>;
/** Whether their own left is on the left of the screen: true only once they have turned away. */
export const turnedAway = (degrees: number) => Math.cos((degrees - k.front) * Math.PI / 180) < 0;
export function spotsAt(w: number, h: number, degrees: number): Record<CheckId, Spot> {
  const view = camera(clip, w / h, degrees), see = (p: Point): [number, number] => { const [x, y] = project(view, p); return [((x + 1) / 2) * w, ((1 - y) / 2) * h]; };
  return Object.fromEntries(Object.entries(points).map(([id, p]) => [id, { left: see(p.left), right: see(p.right) }])) as Record<CheckId, Spot>;
}
/** Where a length on the body starts and ends, for the two lines of a scan. */
export function scanAt(w: number, h: number, degrees: number) {
  const view = camera(clip, w / h, degrees), see = (p: Point): [number, number] => { const [x, y] = project(view, p); return [((x + 1) / 2) * w, ((1 - y) / 2) * h]; }, metre = Math.abs(see([0, 1, 0])[1] - see([0, 0, 0])[1]);
  return { hip: see(up(pose.left.hip, 0.03)), ankle: see(pose.left.ankle), top: see(up(pose.head, 0.2)), middle: see(pose.pelvis)[0], span: metre * 1.81 };
}
/** Spreads the words down the side so none of them touch, each as near its place as it can be. */
export function spread(want: readonly number[], least: number, top: number, bottom: number): number[] {
  const at = want.map((y) => Math.max(top, y)); for (let i = 1; i < at.length; i += 1) at[i] = Math.max(at[i], at[i - 1] + least);
  at[at.length - 1] = Math.min(at[at.length - 1], bottom); for (let i = at.length - 2; i >= 0; i -= 1) at[i] = Math.min(at[i], at[i + 1] - least); return at;
}
