// The easier ways, sitting down, for the same person: a foot that slides back, a knee that straightens, a foot that presses, growing
// taller, and the knee to the wall on one side and then the other.
import { athlete, direction, reach, stance } from '../../movements/figure/athlete/kinematics';
import type { Limb, Point, Pose } from '../../movements/figure/athlete/contract';
import { ease, liftLeg, mix, type Side } from '../../movements/figure/poses';
import { kneeToWall, mirror } from '../figure/poses';

type Leg = Pick<Limb, 'knee' | 'ankle' | 'toe'>;
const onChair = (leg: (side: Side, hip: Point) => Leg, lean = 3, gaze = 3, over = 0): Pose => {
  const pose = athlete([-0.385, 0.585, over], lean, (side, hip, shoulder) => ({ ...leg(side, hip), ...reach(shoulder, direction(164, side * 7), direction(110, side * 2)) }), gaze);
  pose.support = { center: [-0.4, 0.225, 0], size: [0.44, 0.45, 0.48] }; return pose;
};
/** One heel stays down while that foot slides back under the body. */
export const footBack = (t: number, side: Side) => onChair((s, hip) => stance(hip, s, 0.15, s === side ? mix(0.05, -0.15, t) : 0.05, 8));
export const kneeStraight = (t: number, side: Side) => onChair((s, hip) => { const down = stance(hip, s, 0.13, 0.02, 6); return s === side ? liftLeg(hip, down, direction(93, s * 3), direction(99, s * 3), direction(14, s * 3), t) : down; });
export const footPress = (t: number, side: Side) => onChair((s, hip) => stance(hip, s, 0.15, 0, 8), 3 + 4 * t, 3, side * 0.03 * t);
export const sitTaller = (t: number) => onChair((s, hip) => stance(hip, s, 0.15, 0, 8), mix(15, 1, t), mix(22, 2, t));

const point = (a: Point, b: Point, t: number): Point => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
/** From one pose to another. The feet step over one after the other, and the body follows. */
export function between(a: Pose, b: Pose, t: number): Pose {
  const body = ease(t, 0.06, 0.94), arms = ease(t, 0, 0.88);
  const limb = (x: Limb, y: Limb, from: number, to: number): Limb => {
    const foot = ease(t, from, to), far = Math.hypot(y.ankle[0] - x.ankle[0], y.ankle[2] - x.ankle[2]), up = Math.sin(Math.PI * foot) * Math.min(0.07, far * 0.45), step = (p: Point, q: Point): Point => { const [u, v, w] = point(p, q, foot); return [u, v + up, w]; };
    return { shoulder: point(x.shoulder, y.shoulder, body), elbow: point(x.elbow, y.elbow, arms), wrist: point(x.wrist, y.wrist, arms), grip: point(x.grip, y.grip, arms), hip: point(x.hip, y.hip, body), knee: step(x.knee, y.knee), ankle: step(x.ankle, y.ankle), toe: step(x.toe, y.toe) };
  };
  const [u, v, w] = point(a.forward, b.forward, body), long = Math.hypot(u, v, w) || 1;
  return { pelvis: point(a.pelvis, b.pelvis, body), ribcage: point(a.ribcage, b.ribcage, body), neck: point(a.neck, b.neck, body), head: point(a.head, b.head, body), forward: [u / long, v / long, w / long], weights: [], right: limb(a.right, b.right, 0, 0.64), left: limb(a.left, b.left, 0.34, 1) };
}
/** The right knee to the wall, a step over, then the left. */
export function wallBoth(amount: (phase: number) => number): (phase: number) => Pose {
  const right = (t: number) => kneeToWall(t), left = (t: number) => mirror(kneeToWall(t)), MOVES = 0.84;
  return (phase) => { const p = (phase - Math.floor(phase)) * 2, u = p % 1, [now, then] = p < 1 ? [right, left] : [left, right]; if (u < MOVES) return now(amount(u / MOVES)); const pose = between(now(0), then(0), (u - MOVES) / (1 - MOVES)); pose.support = now(0).support; return pose; };
}
