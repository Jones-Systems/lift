// The first check's own movements: reaching up, lifting a knee, a knee to the wall, one leg, a push-up at a counter and a side hold.
// Each is posed once, for one side. The other side is its exact mirror, seen from the other side.
import type { Clip, Limb, Point, Pose } from './athlete/contract';
import { along, athlete, brace, direction, foot, offset, palm, palmHeight, planted, reach, shin, stance, thigh, toeHeight, trunk, upperArm, forearm } from './athlete/kinematics';
import { between, ease, legOf, liftLeg, mix, tall } from './poses';

const palmRise = 0.013, palmRun = Math.sqrt(palm ** 2 - palmRise ** 2);
const hanging = (side: -1 | 1, ahead: number, away: number): Point => { const a = ahead * Math.PI / 180, b = away * Math.PI / 180; return [Math.sin(a) * Math.cos(b), -Math.cos(a) * Math.cos(b), side * Math.sin(b)]; };
/** A kitchen counter: high enough to hold, deep enough not to tip. */
const COUNTER = 0.95;
const beside = { center: [0.14, COUNTER / 2, -0.7] as Point, size: [1, COUNTER, 0.5] as Point };

function shoulders(up: number): Pose {
  const wall = -0.16, pose = athlete([0, 0.926, 0], 0, (side, hip, shoulder) => ({
    ...stance(hip, side, 0.115, 0.03, 6), ...reach(shoulder, hanging(side, mix(4, 171, up), mix(9, 5, up)), hanging(side, mix(13, 177, up), mix(5, 1, up))),
  }), 0);
  pose.support = { center: [wall - 0.03, 1.13, 0], size: [0.06, 2.26, 1.1] };
  return pose;
}
/** One hand on the counter, the other knee up. `high` is how far the thigh comes up from hanging. */
const onOne = (high: number, touch: boolean) => (lift: number): Pose => {
  const pose = athlete([0, tall[1] - 0.004, -0.03 * lift], 1, (side, hip, shoulder) => {
    const down = stance(hip, side, 0.11, 0, 5), leg = side === 1 ? liftLeg(hip, down, direction(180 - high, 4), direction(180 + 0.06 * high), direction(98), lift) : down;
    if (side === 1) return { ...leg, ...reach(shoulder, hanging(1, 7, 10), hanging(1, 20, 2)) };
    const grip: Point = [0.17, COUNTER + palmHeight + (touch ? 0 : 0.07), -0.475];
    return { ...leg, ...brace(shoulder, offset(grip, -palmRun, palmRise), grip, [-1, -0.3, -0.5]) };
  }, 1);
  pose.support = beside; return pose;
};
function ankles(near: number): Pose {
  const wall = 0.345, pelvis: Point = [mix(-0.13, -0.005, near), mix(0.828, 0.752, near), 0];
  const pose = athlete(pelvis, mix(3, 5, near), (side, hip, shoulder) => {
    const grip: Point = [wall - palmHeight, 1.33, side * 0.2];
    const leg = side === 1 ? stance(hip, 1, 0.1, 0, 2) : planted(hip, [-0.5, 0.125, -0.11], [-0.5 + Math.sqrt(foot ** 2 - (0.125 - toeHeight) ** 2), toeHeight, -0.115], direction(90));
    return { ...leg, ...brace(shoulder, offset(grip, -palmRise, -palmRun), grip, [0, -1, side * 0.65]) };
  }, mix(3, 9, near));
  pose.support = { center: [wall + 0.03, 0.94, 0], size: [0.06, 1.88, 0.94] };
  return pose;
}
function counterPushUp(depth: number): Pose {
  const toe: Point = [-0.85, 0.025, 0], ankle = along(toe, direction(-30 + 10 * depth), foot), pitch = 37.6 + 12.4 * depth;
  const pelvis = along(ankle, direction(pitch), thigh + shin - 0.003), hands = 0.4;
  const pose = athlete(pelvis, pitch, (side, hip, shoulder) => {
    const grip: Point = [hands, COUNTER + palmHeight, side * 0.265];
    return { ...planted(hip, offset(ankle, 0, 0, side * 0.095), offset(toe, 0, 0, side * 0.095), [0.6, -1, 0]), ...brace(shoulder, offset(grip, -palmRun, palmRise), grip, [-1, -0.5, side * 0.8]) };
  }, pitch - 10);
  pose.support = { center: [hands + 0.21, COUNTER / 2, 0], size: [0.56, COUNTER, 1.1] };
  return pose;
}

/* Side holds are posed upright, then laid over onto one elbow. The numbers below are where that elbow and the knee (or shoe) meet the floor. */
const HIGH = 3, HAND_ON_HIP = (pelvis: Point, shoulder: Point): Pick<Limb, 'elbow' | 'wrist' | 'grip'> => {
  const wrist = offset(pelvis, -0.035, 0.135, 0.2), hand = between(wrist, offset(pelvis, 0.055, 0.075, 0.165)); return brace(shoulder, wrist, along(wrist, hand, palm), [-0.7, 0, 1]);
};
function sideHold(breath: number): Pose {
  const pelvis: Point = [0, HIGH, 0], pose = athlete(pelvis, 1, (side, hip, shoulder) => ({
    ...legOf(hip, direction(178), direction(-94), direction(-88)),
    ...(side === -1 ? reach(shoulder, [0, -0.03, -1], [1, 0, 0]) : HAND_ON_HIP(pelvis, shoulder)),
  }), 1);
  const knee: [number, number] = [-thigh, -0.095 - 0.062], elbow: [number, number] = [trunk, -0.19 - upperArm - 0.045];
  const slope = Math.atan2(knee[1] - elbow[1], elbow[0] - knee[0]) * 180 / Math.PI + 0.6 * breath;
  pose.lay = { roll: -(90 - slope), pivot: [0, HIGH + knee[0], knee[1]], to: [0, 0, 0.52] };
  return pose;
}
/** The same hold on your feet, leaning on a wall through one forearm. */
function sideLean(breath: number): Pose {
  const pelvis: Point = [0, HIGH, 0], pose = athlete(pelvis, 1, (side, hip, shoulder) => ({
    ...legOf(hip, direction(180, 0), direction(180), direction(105)),
    ...(side === -1 ? reach(shoulder, [0.05, -0.12, -1], [0.35, 1, -0.05]) : HAND_ON_HIP(pelvis, shoulder)),
  }), 1);
  const roll = -(13 + 0.5 * breath); pose.lay = { roll, pivot: [0, HIGH - thigh - shin - 0.078, -0.13], to: [0, 0, 0.3] };
  pose.support = { center: [0.05, 1, -0.64], size: [1, 2, 0.06] };
  return pose;
}

const flip = ([x, y, z]: Point): Point => [x, y, -z];
const other = (l: Limb): Limb => Object.fromEntries(Object.entries(l).map(([k, p]) => [k, flip(p)])) as Limb;
/** The same moment for the other side of the body. */
export function mirrored(pose: Pose): Pose {
  return {
    left: other(pose.right), right: other(pose.left), pelvis: flip(pose.pelvis), ribcage: flip(pose.ribcage), neck: flip(pose.neck), head: flip(pose.head), forward: flip(pose.forward), weights: [],
    ...(pose.support ? { support: { center: flip(pose.support.center), size: pose.support.size } } : null),
    ...(pose.lay ? { lay: { roll: -pose.lay.roll, pivot: flip(pose.lay.pivot), to: flip(pose.lay.to) } } : null),
  };
}
/** Out, a longer stay, and back, because most of these are held. */
const stay = (phase: number) => { const t = phase - Math.floor(phase); return t < 0.5 ? ease(t, 0.03, 0.3) : 1 - ease(t, 0.72, 0.97); };
const rep = (phase: number) => { const t = phase - Math.floor(phase); return t < 0.5 ? ease(t, 0.03, 0.47) : 1 - ease(t, 0.53, 0.9); };
const made = (durationMs: number, azimuth: number, span: number, target: Point, time: (phase: number) => number, pose: (effort: number) => Pose): Clip => ({ durationMs, azimuth, span, target, pose: (phase) => pose(time(phase)) });
const both = (id: string, one: -1 | 1, clip: Clip): Record<string, Clip> => {
  const turned: Clip = { ...clip, azimuth: 180 - clip.azimuth, target: flip(clip.target), pose: (phase) => mirrored(clip.pose(phase)) };
  return { [`${id}-${one === 1 ? 'right' : 'left'}`]: clip, [`${id}-${one === 1 ? 'left' : 'right'}`]: turned };
};
export const checkClips: Record<string, Clip> = {
  'check-shoulders': made(6000, 52, 2.5, [0.05, 1.08, 0], stay, shoulders),
  ...both('check-hips', 1, made(5600, 38, 2.02, [0.1, 0.88, -0.14], stay, onOne(96, true))),
  ...both('check-ankles', 1, made(5600, -16, 2.02, [-0.08, 0.86, 0], stay, ankles)),
  // Named for the leg that stays down.
  ...both('check-balance', -1, made(7000, 48, 2.02, [0.08, 0.88, -0.14], stay, onOne(44, false))),
  'check-pushup': made(3800, 16, 2.02, [-0.1, 0.8, 0], rep, counterPushUp),
  ...both('check-side', -1, made(6000, 74, 1.9, [0.1, 0.34, 0], stay, sideHold)),
  ...both('check-lean', -1, made(6000, 72, 2.1, [0, 0.9, -0.1], stay, sideLean)),
};
