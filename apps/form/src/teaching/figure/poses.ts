// Movements the lessons need and the library doesn't have: an ankle bending toward a wall, a calf stretch, hips turning, one side
// then the other. Each says where the body is for one amount, 0 to 1. They show an idea. They are not measurements or targets.
import type { Limb, Point, Pose } from '../../movements/figure/athlete/contract';
import {
  along, athlete, brace, direction, foot, hold, joint, offset, palm, palmHeight, planted, reach, shin, stance, thigh, toeHeight, upperArm, forearm,
} from '../../movements/figure/athlete/kinematics';
import { sub } from '../../movements/figure/athlete/space';
import { ease, legOf, mix, tall, type Side } from '../../movements/figure/poses';

const RAD = Math.PI / 180;
/** How far the foot leans from straight up when it is flat on the floor, toes to ankle. */
const FLAT = Math.acos((0.078 - toeHeight) / foot) / RAD;
/** The ankle of a foot that stays on its toes while the heel comes up by some degrees. */
const heelUp = (toe: Point, degrees: number): Point => along(toe, direction(-FLAT + degrees), foot);
const flatOn = (x: number, z: number): { ankle: Point; toe: Point } => ({ ankle: [x, 0.078, z], toe: [x + Math.sqrt(foot ** 2 - (0.078 - toeHeight) ** 2), toeHeight, z] });
const palmRise = 0.013, palmRun = Math.sqrt(palm ** 2 - palmRise ** 2);
/** A flat hand on a wall in front. */
const onWall = (shoulder: Point, wall: number, y: number, side: Side, wide = 0.22) => { const grip: Point = [wall - palmHeight, y, side * wide]; return brace(shoulder, offset(grip, -palmRise, -palmRun), grip, [-0.3, -1, side * 0.65]); };
const wallAt = (x: number) => ({ center: [x + 0.03, 0.94, 0] as Point, size: [0.06, 1.88, 0.94] as Point });

/** The same pose with left and right swapped. */
export function mirror(pose: Pose): Pose {
  const flip = ([x, y, z]: Point): Point => [x, y, -z], limb = (l: Limb) => Object.fromEntries(Object.entries(l).map(([k, p]) => [k, flip(p as Point)])) as Limb;
  return { ...pose, pelvis: flip(pose.pelvis), ribcage: flip(pose.ribcage), neck: flip(pose.neck), head: flip(pose.head), forward: flip(pose.forward), left: limb(pose.right), right: limb(pose.left), weights: pose.weights.map(({ center, axis }) => ({ center: flip(center), axis: flip(axis) })), support: pose.support && { ...pose.support, center: flip(pose.support.center) } };
}

/* ---------------- ankles ---------------- */

/** Standing in front of a wall, the front knee travels toward it. `most` is how far the shin can tip before the heel has to leave the floor. */
export function kneeToWall(t: number, most = 40): Pose {
  const wall = 0.335, z = 0.1, want = mix(5, 40, t), tip = Math.min(want, most), up = Math.max(0, want - most) * 1.25, { toe } = flatOn(0, z), ankle = up ? heelUp(toe, up) : ([0, 0.078, z] as Point);
  const knee = along(ankle, direction(tip + up * 0.35), shin), high = along(knee, direction(-mix(5, 47, t)), thigh), pelvis: Point = [high[0], high[1], 0];
  const pose = athlete(pelvis, mix(2, 7, t), (side, hip, shoulder) => {
    const back: Point = [-0.215, 0.018, -z], leg = side === 1 ? planted(hip, ankle, toe, [1, 0, 0]) : planted(hip, along(back, direction(-mix(40, 26, t)), foot), back, [1, 0, 0]);
    return { ...leg, ...onWall(shoulder, wall, 1.24, side) };
  }, mix(6, 14, t));
  pose.support = wallAt(wall); return pose;
}
/** The back leg long and its heel down, leaning in until the calf pulls. */
export function calfStretch(t: number): Pose {
  const wall = 0.4, z = 0.1, lean = mix(15, 29, t), back: Point = [-0.4, 0.078, z], long = thigh + shin - 0.004, high = along(back, direction(lean), long), pelvis: Point = [high[0], high[1], 0];
  const pose = athlete(pelvis, mix(8, 15, t), (side, hip, shoulder) => {
    const near = flatOn(side === 1 ? -0.4 : 0.03, side * z); return { ...planted(hip, near.ankle, near.toe, [1, 0, 0]), ...onWall(shoulder, wall, 1.26, side) };
  }, mix(8, 13, t));
  pose.support = wallAt(wall); return pose;
}

/* ---------------- squats, three ways ---------------- */

type Squat = { /** Heels come up, and the chest tips to make up for it. */ tight?: boolean; /** Knees drift toward each other. */ inward?: boolean; wide?: boolean };
export function squatting(depth: number, { tight, inward, wide }: Squat = {}): Pose {
  const pelvis: Point = [(tight ? -0.17 : wide ? -0.17 : -0.205) * depth, tall[1] - (tight ? 0.41 : 0.47) * depth - (wide ? 0.02 : 0), 0], lift = tight ? 19 * ease(depth, 0.45, 1) : 0, out = wide ? 26 : 15, half = wide ? 0.27 : 0.185;
  return athlete(pelvis, 2 + (tight ? 44 : wide ? 27 : 31) * depth, (side, hip, shoulder) => {
    const bend = direction(90, (inward ? mix(out, -12, ease(depth, 0.2, 1)) : out) * side), flat = stance(hip, side, half, 0, out, bend);
    const leg = lift ? planted(hip, along(flat.toe, [Math.sin((-FLAT + lift) * RAD) * Math.cos(out * RAD), Math.cos((-FLAT + lift) * RAD), side * Math.sin((-FLAT + lift) * RAD) * Math.sin(out * RAD)], foot), flat.toe, bend) : flat;
    const swing = 161 - 63 * Math.sin(depth * Math.PI / 2); return { ...leg, ...reach(shoulder, direction(swing, 10 * side), direction(swing - 12, -12 * side)) };
  }, 2 + 10 * depth);
}

/** A counter in front that both hands can rest on. */
const LEDGE = 1.0, ledge = (x = 0.6) => ({ center: [x, LEDGE / 2, 0] as Point, size: [0.34, LEDGE, 0.95] as Point });
const onLedge = (shoulder: Point, side: Side, x = 0.47) => hold(shoulder, [x, LEDGE + 0.024, side * 0.2], [-0.35, -1, side * 0.4]);
/** A small squat with both hands on a counter. */
export function squatHeld(depth: number): Pose {
  const pelvis: Point = [-0.14 * depth, tall[1] - 0.3 * depth, 0];
  const pose = athlete(pelvis, 3 + 21 * depth, (side, hip, shoulder) => ({ ...stance(hip, side, 0.17, 0, 12), ...onLedge(shoulder, side, 0.44) }), 4 + 6 * depth);
  pose.support = ledge(0.57); return pose;
}
/** Both hands on a counter, one foot comes a little way off the floor. */
export function footLift(t: number, side: Side): Pose {
  const pelvis: Point = [0, tall[1] - 0.004, -side * 0.05 * t];
  const pose = athlete(pelvis, 3, (s, hip, shoulder) => ({ ...(s === side ? legOf(hip, direction(mix(178, 150, t), s * 2), direction(mix(182, 196, t)), direction(mix(105, 116, t))) : stance(hip, s, 0.11, 0, 6)), ...onLedge(shoulder, s) }), 4);
  pose.support = ledge(); return pose;
}
/** Both hands on a counter, the weight goes over one foot. Both feet stay down. */
export function weightOver(t: number, side: Side): Pose {
  const pose = athlete([0, tall[1] - 0.012, side * 0.085 * t], 3, (s, hip, shoulder) => ({ ...stance(hip, s, 0.14, 0, 6), ...onLedge(shoulder, s) }), 4);
  pose.support = ledge(); return pose;
}
/** From an easy slump to standing as tall as is comfortable. */
export function growTall(t: number, held = false): Pose {
  const pose = athlete([mix(0.03, 0, t), tall[1] - mix(0.008, 0.002, t), 0], mix(9, 0, t), (side, hip, shoulder) => ({ ...stance(hip, side, 0.13, 0, 7), ...(held ? onLedge(shoulder, side) : reach(shoulder, direction(mix(170, 177, t), side * 6), direction(mix(160, 170, t), side * 3))) }), mix(20, 1, t));
  if (held) pose.support = ledge(); return pose;
}

/* ---------------- hips ---------------- */

const SEAT = 0.5;
/** Sitting tall, one lower leg swings out while the thigh stays where it is. That is the hip turning. Below 0 it swings in. */
export function hipTurn(t: number, side: Side, range = 1): Pose {
  const pelvis: Point = [-0.3, SEAT + 0.135, 0];
  const pose = athlete(pelvis, 2, (s, hip, shoulder) => {
    const swing = s === side ? 34 * t * range * RAD : 0, upper = direction(95), lower: Point = [0.03, -Math.cos(swing), s * Math.sin(swing)];
    const d = Math.hypot(...lower), leg = legOf(hip, upper, [lower[0] / d, lower[1] / d, lower[2] / d], direction(97));
    const grip = offset(along(hip, direction(95), 0.25), 0, 0.085, s * 0.01); return { ...leg, ...hold(shoulder, grip, [-0.6, -0.4, s]) };
  }, 2);
  pose.support = { center: [-0.34, SEAT / 2, 0], size: [0.46, SEAT, 0.5] }; return pose;
}
const COUNTER = 0.93;
/** One knee comes up beside a counter that a hand rests on. */
export function kneeLift(t: number, side: Side, height = 88): Pose {
  const pelvis: Point = [0, tall[1] - 0.004, -side * 0.032 * t];
  const pose = athlete(pelvis, 1, (s, hip, shoulder) => {
    const down = stance(hip, s, 0.115, 0, 5), up = s === side ? height * t : 0;
    const leg = s === side ? legOf(hip, direction(mix(178, 180 - height, ease(t, 0, 1)), s * 3), direction(180 + 0.05 * up), direction(mix(105, 98, t))) : down;
    const arm = s === -1 ? hold(shoulder, [0.13, COUNTER + 0.024, -0.44], [-0.8, -0.3, -0.5]) : reach(shoulder, direction(172, 78), direction(166, 40));
    return { ...leg, ...arm };
  });
  pose.support = { center: [0.1, COUNTER / 2, -0.56], size: [0.9, COUNTER, 0.34] }; return pose;
}

/* ---------------- one side, then the other ---------------- */

/** Up on the toes of one foot, both hands on a counter in front. */
export function heelRaise(t: number, side: Side, range = 1): Pose {
  const toe: Point = [0.187, toeHeight, 0.07], ankle = heelUp(toe, 34 * t * range), pelvis = offset(ankle, 0.05 * t, tall[1] - 0.081, -0.024), top = 1.0;
  const pose = athlete(pelvis, 3, (s, hip, shoulder) => ({
    ...(s === 1 ? planted(hip, ankle, toe, [1, 0, 0]) : legOf(hip, direction(162), direction(-118), direction(-160))),
    ...hold(shoulder, [0.47, top + 0.024, s * 0.2], [-0.35, -1, s * 0.4]),
  }), 4);
  pose.support = { center: [0.6, top / 2, 0], size: [0.34, top, 0.95] }; return side === 1 ? pose : mirror(pose);
}
/** Getting up from a chair with more weight going through one leg. Zero means even. */
export function standShifted(rise: number, shift = 0): Pose {
  const up = ease(rise, 0.24, 1), lean = ease(rise, 0, 0.5) * (1 - ease(rise, 0.42, 1)), over = shift * Math.sin(Math.PI * ease(rise, 0.04, 0.98)), pelvis: Point = [-0.385 * (1 - up), mix(0.585, tall[1] - 0.006, up), over];
  const pose = athlete(pelvis, 3 + 45 * lean, (side, hip, shoulder) => ({ ...stance(hip, side, 0.15, 0, 8), ...reach(shoulder, direction(180 - mix(16, 5, up) - 36 * lean, side * 7), direction(180 - mix(70, 16, up) - 12 * lean, side * 2)) }), 2 + 17 * lean);
  pose.support = { center: [-0.4, 0.225, 0], size: [0.44, 0.45, 0.48] }; return pose;
}

/* ---------------- shoulders and side ---------------- */

/** Back to a wall, both arms float forward and up. */
export function armsUp(t: number, left = 1): Pose {
  const pose = athlete([0, tall[1] - 0.002, 0], 0, (side, hip, shoulder) => { const to = mix(172, mix(172, 5, side === -1 ? left : 1), t); return { ...stance(hip, side, 0.13, 0.05, 6), ...reach(shoulder, direction(to, side * mix(40, 8, Math.min(1, t * 2))), direction(to - 3, side * 3)) }; }, 0);
  pose.support = { center: [-0.19, 0.96, 0], size: [0.06, 1.92, 0.94] }; return pose;
}

/** Facing a wall with both forearms on it, palms toward each other. They slide up and down. */
export function wallSlide(t: number): Pose {
  const wall = 0.3, face = wall - 0.05;
  const pose = athlete([0, tall[1] - 0.004, 0], 2, (side, hip, shoulder) => {
    const ahead = face - shoulder[0], up = mix(-0.17, 0.19, t), out = Math.sqrt(Math.max(0, upperArm ** 2 - ahead ** 2 - up ** 2)), elbow = offset(shoulder, ahead, up, side * out), fore = direction(4, side * 90);
    const wrist = along(elbow, fore, forearm); return { ...stance(hip, side, 0.13, -0.02, 6), elbow, wrist, grip: along(wrist, fore, palm) };
  }, mix(0, -5, t));
  pose.support = wallAt(wall); return pose;
}
/** Side-on to a wall with one forearm on it, the body in one slanted line. It leans in, then holds. */
export function sideWall(t: number): Pose {
  const tilt = mix(7, 13, ease(t, 0, 0.5)) * RAD, lie = ([x, y, z]: Point): Point => [x, y * Math.cos(tilt) + z * Math.sin(tilt) - 0.03, z * Math.cos(tilt) - y * Math.sin(tilt)], wall = -0.69, face = wall + 0.05;
  const up = athlete(tall, 0, (side, hip, shoulder) => ({ ...stance(hip, side, 0.085, 0, 4), ...reach(shoulder, direction(178, side * 20), direction(172, side * 4)) }), 0);
  const limb = (l: Limb, side: Side): Limb => { const turned = Object.fromEntries(Object.entries(l).map(([k, p]) => [k, lie(p as Point)])) as Limb, { ankle, toe } = flatOn(0, side * 0.085); return { ...turned, ankle, toe, knee: joint(turned.hip, ankle, thigh, shin + 0.004, [1, 0, 0]) }; };
  const left = limb(up.left, -1), across = face - left.shoulder[2], drop = -0.05, ahead = Math.sqrt(Math.max(0, upperArm ** 2 - across ** 2 - drop ** 2)), elbow = offset(left.shoulder, ahead, drop, across), wrist = along(elbow, direction(8), forearm);
  return { ...up, pelvis: lie(up.pelvis), ribcage: lie(up.ribcage), neck: lie(up.neck), head: lie(up.head), right: limb(up.right, 1), left: { ...left, elbow, wrist, grip: along(wrist, direction(8), palm) }, support: { center: [0.05, 0.94, wall - 0.03], size: [0.94, 1.88, 0.06] } };
}
/** Hips go back with both hands staying on a counter. */
export function hingeHeld(t: number): Pose {
  const pelvis: Point = [mix(-0.06, -0.24, t), tall[1] - mix(0.004, 0.05, t), 0];
  const pose = athlete(pelvis, mix(4, 38, t), (side, hip, shoulder) => ({ ...stance(hip, side, 0.13, -0.06, 6), ...onLedge(shoulder, side, 0.42) }), mix(4, 26, t));
  pose.support = ledge(0.55); return pose;
}
