// One body for the whole course. Every movement a lesson needs is played by the same person through the same camera, and there is a
// way from any moment of one to any other, so a lesson is one person who carries on and never a new picture.
import type { MovementItem, Muscle } from '../../movements/contract';
import type { Clip, Point, Pose } from '../../movements/figure/athlete/contract';
import { clips, stillPhase, turnLimits } from '../../movements/figure/clips';
import { chairs, counters, handsOn, walls } from '../../movements/figure/body/setup';
import { ease } from '../../movements/figure/poses';
import { clipIdOf, clipOf, itemOf, keepTeachClips, showsBoth, type Show } from '../figure/clips';
import { hipTurn, sideWall } from '../figure/poses';
import { armLift, between, footBack, footPress, kneeStraight, sitFold, sitTaller, wallBoth } from './seats';

keepTeachClips();
export type Move = Show | 'wall-both' | 'foot-back' | 'small-swing' | 'knee-straight' | 'foot-press' | 'sit-taller' | 'sit-fold' | 'arm-lift' | 'push-less' | 'side-less';
type Prop = 'wall' | 'chair' | 'counter' | 'bench';
type Made = { clip: Clip; /** The moments that matter: one, or the right side and then the left. */ holds: readonly number[]; prop?: Prop; hands?: 'wall' | 'floor'; main: Muscle[]; also?: Muscle[]; /** The angle the movement is best seen from. */ view: number; limits?: [number, number] };

/** The camera every movement shares. 0 is from the person's right side, 90 from the front. */
export const BASE = 14;
const SPAN = 2.12, AT: Point = [0.06, 0.87, 0];
const filmed = (durationMs: number, pose: (phase: number) => Pose): Clip => ({ durationMs, azimuth: BASE, span: SPAN, target: AT, pose });
const amount = (phase: number) => { const t = phase - Math.floor(phase); return t < 0.5 ? ease(t, 0.03, 0.47) : 1 - ease(t, 0.53, 0.97); };
const sides = (ms: number, sample: (t: number, side: 1 | -1) => Pose) => filmed(ms, (phase) => { const t = (phase - Math.floor(phase)) * 2; return sample(amount(t), t < 1 ? 1 : -1); });
const RIGHT_LEFT = [0.25, 0.75], ONCE = [0.47], FRONT_WALL: [number, number] = [-160, 22];

const own: Partial<Record<Move, Made>> = {
  'wall-both': { clip: filmed(11_000, wallBoth(amount)), holds: [0.21, 0.71], prop: 'wall', hands: 'wall', main: ['calves'], view: 6, limits: FRONT_WALL },
  'foot-back': { clip: sides(7600, footBack), holds: RIGHT_LEFT, prop: 'chair', main: ['calves'], view: 26 },
  'small-swing': { clip: sides(7200, (t, side) => hipTurn(t, side, 0.5)), holds: RIGHT_LEFT, prop: 'chair', main: ['glutes'], view: 76 },
  'knee-straight': { clip: sides(7800, kneeStraight), holds: RIGHT_LEFT, prop: 'chair', main: ['front-thighs'], view: 40 },
  'foot-press': { clip: sides(7200, footPress), holds: RIGHT_LEFT, prop: 'chair', main: ['glutes'], view: 62 },
  'sit-taller': { clip: filmed(5200, (p) => sitTaller(amount(p))), holds: ONCE, prop: 'chair', main: ['middle'], view: 24 },
  'sit-fold': { clip: filmed(5200, (p) => sitFold(amount(p))), holds: ONCE, prop: 'chair', main: ['glutes'], view: 24 },
  'arm-lift': { clip: sides(7600, armLift), holds: RIGHT_LEFT, prop: 'chair', main: ['shoulders'], view: 40 },
  // The same two at the wall, with less bend and less lean.
  'push-less': { clip: filmed(4600, (p) => clipOf('wall-push-up').pose(0.25 * amount(p))), holds: ONCE, prop: 'wall', hands: 'wall', main: ['chest'], view: clipOf('wall-push-up').azimuth },
  'side-less': { clip: filmed(6400, (p) => sideWall(0.12 * amount(p))), holds: ONCE, prop: 'wall', main: ['middle'], view: 84, limits: [14, 154] },
};
const kept = new Map<Move, Made>();
function made(move: Move): Made {
  const was = own[move] ?? kept.get(move); if (was) return was;
  const show = move as Show, source = clipOf(show), id = clipIdOf(show), prop: Prop | undefined = walls.has(id) ? 'wall' : chairs.has(id) ? 'chair' : counters.has(id) ? 'counter' : source.pose(0).support ? 'bench' : undefined, limit = turnLimits[id];
  const known = itemOf(show), one: Made = { clip: filmed(source.durationMs, (p) => { const pose = source.pose(p); return pose.weights.length ? { ...pose, weights: [] } : pose; }), holds: showsBoth(show) ? RIGHT_LEFT : ONCE, prop, hands: handsOn.get(id) ?? (/push-up/.test(show) ? (show === 'wall-push-up' ? 'wall' : 'floor') : undefined), main: known.main, also: known.also, view: source.azimuth, limits: limit && [limit[0] + source.azimuth, limit[1] + source.azimuth] };
  kept.set(move, one); return one;
}
export const propOf = (move: Move) => made(move).prop;
export const holdsOf = (move: Move) => made(move).holds;
export const viewOf = (move: Move) => made(move).view;
export const msOf = (move: Move) => made(move).clip.durationMs;
export const isBoth = (move: Move) => made(move).holds.length > 1;
export const poseOf = (move: Move, phase: number): Pose => made(move).clip.pose(phase);

const items = new Map<string, MovementItem>();
function keep(name: string, clip: Clip, { main, also = [] }: Pick<Made, 'main' | 'also'>, prop?: Prop, hands?: 'wall' | 'floor', limits?: [number, number]): MovementItem {
  const was = items.get(name); if (was) return was;
  const id = `path-${name}`; clips[id] = clip; stillPhase[id] = 0.47;
  if (prop === 'wall') walls.add(id); if (prop === 'chair') chairs.add(id); if (prop === 'counter') counters.add(id);
  if (hands && prop) handsOn.set(id, hands); else if (hands === 'floor') handsOn.set(id, hands); if (limits) turnLimits[id] = [limits[0] - BASE, limits[1] - BASE];
  const item: MovementItem = { id, name, family: 'legs', everyday: '', level: 1, gear: [], main, also, steady: [], steps: [], cues: [], care: '', loadLabel: '', start: { sets: 1 }, words: [] };
  items.set(name, item); return item;
}
/** The movement itself, as the shared person plays it. */
export const itemFor = (move: Move) => { const m = made(move); return keep(move, m.clip, m, m.prop, m.hands, m.limits); };

/** The last drawn part of a way over. The shared person blends the very end of a loop back into its start. */
const END = 0.94;
const spot = (p: number) => Math.round(p * 60) / 60;
export type Way = { /** The person, and what stands beside them before and after. */ from: MovementItem; bare: MovementItem; to: MovementItem; /** The same thing stands there all along. */ same: boolean; had: boolean; has: boolean; pose: (t: number) => Pose; at: (t: number) => number };
/** From one moment of a movement to a moment of another. */
export function wayTo(a: Move, p: number, b: Move, q: number): Way {
  const A = made(a), B = made(b), from = A.clip.pose(spot(p)), to = B.clip.pose(spot(q)), name = `${a}@${spot(p).toFixed(3)}>${b}@${spot(q).toFixed(3)}`, pose = (t: number) => between(from, to, t);
  const same = A.prop === B.prop && (!from.support || Math.hypot(...[0, 1, 2].map((i) => from.support!.center[i] - to.support!.center[i])) < 0.05);
  const clip = (end?: Pose) => filmed(900, (phase) => { const now = pose(Math.min(1, phase / END)); if (end?.support) now.support = end.support; return now; });
  const withIts = (M: Made, end: Pose, tag: string) => keep(`${name}${tag}`, clip(end), M, M.prop, same && A.hands === B.hands ? M.hands : undefined), first = withIts(A, from, '<');
  return { from: first, bare: same ? first : keep(name, clip(), B), to: same ? first : withIts(B, to, '>'), same, had: !!A.prop, has: !!B.prop, pose, at: (t) => Math.min(1, Math.max(0, t)) * END };
}
/** A camera for marks: it looks through the same lens as the one that draws the person. */
export const seen = (pose: Pose): Clip => filmed(900, () => pose);
