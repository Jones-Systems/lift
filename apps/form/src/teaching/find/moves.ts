// The left knee at the wall, and the easier ways sitting down. Each side is the other's mirror picture, seen from its own side, so both get
// the same view and the same care.
import type { Clip, Limb, Point, Pose } from '../../movements/figure/athlete/contract';
import { along, athlete, direction, foot, hold, offset, planted, reach, toeHeight } from '../../movements/figure/athlete/kinematics';
import { chairs, handsOn, walls } from '../../movements/figure/body/setup';
import { clips, stillPhase, turnLimits } from '../../movements/figure/clips';
import { ease, liftLeg, mix } from '../../movements/figure/poses';
import { clipOf, keepTeachClips, phaseAt, showsBoth, type Show } from '../figure/clips';
import { mirror } from '../figure/poses';
import type { Side } from '../figure/Teacher';

const SEAT = 0.5, run = Math.sqrt(foot ** 2 - (0.078 - toeHeight) ** 2);
type Leg = Pick<Limb, 'knee' | 'ankle' | 'toe'>;
/** A foot flat on the floor this far in front of the hip. */
const flat = (hip: Point, ahead = 0.42): Leg => { const ankle: Point = [hip[0] + ahead, 0.078, hip[2]]; return planted(hip, ankle, [ankle[0] + run, toeHeight, ankle[2]], [1, 0, 0]); };
function seated(right: (hip: Point) => Leg, lean = 2, gaze = lean, over = 0, arm?: (shoulder: Point) => Pick<Limb, 'elbow' | 'wrist' | 'grip'>, along0 = 0.25): Pose {
  const pose = athlete([-0.3, SEAT + 0.135, over], lean, (side, hip, shoulder) => ({ ...(side === 1 ? right(hip) : flat(hip)), ...(side === 1 && arm ? arm(shoulder) : hold(shoulder, offset(along(hip, direction(95), along0), 0, 0.085, side * 0.01), [-0.6, -0.4, side])) }), gaze);
  pose.support = { center: [-0.34, SEAT / 2, 0], size: [0.46, SEAT, 0.5] }; return pose;
}
/** The same way out and back as every lesson movement, so `phaseAt` can stop it anywhere. */
const amount = (phase: number) => { const t = phase - Math.floor(phase); return t < 0.5 ? ease(t, 0.03, 0.47) : 1 - ease(t, 0.53, 0.97); };
/** The shared cast goes by the length of a name it doesn't know, so a name is made to fit: 5 is the person of the ankle lessons. */
const named = (name: string, who: number) => { let id = `find-${name}`; while (id.length % 6 !== who) id += '_'; return id; };
type Made = { who: number; azimuth: number; span: number; target: Point; sample: (t: number) => Pose };
const sitting = { span: 2.12, target: [-0.05, 0.69, 0] as Point };
const made = {
  'ankle-sit': { who: 5, azimuth: 16, ...sitting, sample: (t) => seated((hip) => flat(hip, mix(0.42, 0.24, t))) },
  'knee-out': { who: 4, azimuth: 34, ...sitting, sample: (t) => seated((hip) => liftLeg(hip, flat(hip), direction(92), direction(mix(180, 106, t)), direction(mix(97, 22, t)), ease(t, 0, 0.35))) },
  press: { who: 4, azimuth: 62, ...sitting, sample: (t) => seated((hip) => flat(hip), 2, 2, 0.02 * t) },
  'sit-fold': { who: 2, azimuth: 16, ...sitting, sample: (t) => seated((hip) => flat(hip), mix(3, 34, t), mix(3, 24, t), 0, undefined, mix(0.25, 0.38, t)) },
  'arm-up': { who: 0, azimuth: 40, ...sitting, span: 2.3, target: [-0.05, 0.8, 0] as Point, sample: (t) => seated((hip) => flat(hip), 2, 2, 0, (shoulder) => reach(shoulder, direction(mix(168, 62, t), 4), direction(mix(128, 58, t), 2))) },
  'sit-tall': { who: 1, azimuth: 24, ...sitting, sample: (t) => seated((hip) => flat(hip), mix(10, 0, t), mix(20, 1, t)) },
} satisfies Record<string, Made>;
/** Lesson movements that show one side only. Here the other side gets its mirror picture. */
const others = { 'ankle-wall': { shows: 'right', who: 5, limits: [-15, 160] }, 'side-wall': { shows: 'left', who: 1, limits: [-70, 70] } } as const;
type Other = keyof typeof others;
export type OwnMove = keyof typeof made | Other;
const isOther = (move: OwnMove): move is Other => move in others;
const nameFor = (move: OwnMove, side: Side) => (isOther(move) ? (others[move].shows === side ? move : named(`${move}-${side}`, others[move].who)) : named(`${move}-${side}`, made[move].who)) as Show;

let ready = false;
/** Runs once, with the other lesson movements. */
export function keepOwnMoves() {
  if (ready) return; ready = true; keepTeachClips();
  const put = (id: string, clip: Clip) => { clips[id] = clip; stillPhase[id] = 0.47; }, left = (clip: Clip): Clip => ({ ...clip, azimuth: 180 - clip.azimuth, pose: (p) => mirror(clip.pose(p)) });
  for (const [move, m] of Object.entries(made) as [keyof typeof made, Made][]) {
    const right: Clip = { durationMs: 5000, azimuth: m.azimuth, span: m.span, target: m.target, pose: (p) => m.sample(amount(p)) }; put(nameFor(move, 'right'), right); put(nameFor(move, 'left'), left(right)); chairs.add(nameFor(move, 'right')); chairs.add(nameFor(move, 'left'));
  }
  for (const move of Object.keys(others) as Other[]) { const id = nameFor(move, others[move].shows === 'right' ? 'left' : 'right'); put(id, left(clipOf(move))); walls.add(id); turnLimits[id] = [...others[move].limits]; if (move === 'ankle-wall') handsOn.set(id, 'wall'); }
}
export const ownMove = nameFor;
const LIBRARY = ['push-up', 'wall-push-up', 'incline-push-up', 'knee-push-up', 'goblet-squat', 'overhead-press', 'calf-raise', 'dumbbell-hinge'];
/** Where a movement is when this much of it is done, on one side when it does both. */
export const phaseFor = (show: Show, share: number, side: Side | null) => (showsBoth(show) ? phaseAt(share) / 2 + (side === 'left' ? 0.5 : 0) : LIBRARY.includes(show) ? share * 0.47 : phaseAt(share));
