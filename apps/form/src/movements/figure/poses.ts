// New movements for the library, standing ones first. The shared trainer's measurements and joint
// solver do the hard part; each function here says where the body is for one amount of effort, 0 to 1.
import type { Limb, Point, Pose } from './athlete/contract';
import {
  along, athlete, brace, direction, foot, hold, offset, palm, planted, reach, shin, stance, thigh, toeHeight,
} from './athlete/kinematics';

export type Side = -1 | 1;
type Leg = Pick<Limb, 'knee' | 'ankle' | 'toe'>;
type Arm = Pick<Limb, 'elbow' | 'wrist' | 'grip'>;

export const tall: Point = [0, 0.927, 0];
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export function ease(t: number, from: number, to: number) {
  const x = Math.min(1, Math.max(0, (t - from) / (to - from)));
  return x * x * (3 - 2 * x);
}
/** A direction in the plane across the body: 0 hangs down, 90 points straight out to that side. */
export const outward = (side: Side, degrees: number): Point => {
  const a = degrees * Math.PI / 180;
  return [0, -Math.cos(a), side * Math.sin(a)];
};
/** A hanging arm or leg, swung some degrees ahead (or behind, below 0) and held a little away from the body. */
const hanging = (side: Side, ahead: number, away: number): Point => {
  const a = ahead * Math.PI / 180, b = away * Math.PI / 180;
  return [Math.sin(a) * Math.cos(b), -Math.cos(a) * Math.cos(b), side * Math.sin(b)];
};
/** Turn one direction toward another at an even rate. */
export function blend(a: Point, b: Point, t: number): Point {
  const angle = Math.acos(Math.min(1, Math.max(-1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])));
  if (angle < 1e-4) return a;
  const from = Math.sin((1 - t) * angle) / Math.sin(angle), to = Math.sin(t * angle) / Math.sin(angle);
  return [a[0] * from + b[0] * to, a[1] * from + b[1] * to, a[2] * from + b[2] * to];
}
export const between = (a: Point, b: Point): Point => {
  const d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  return [(b[0] - a[0]) / d, (b[1] - a[1]) / d, (b[2] - a[2]) / d];
};
/** A leg in the air, from the directions its three parts point. */
export function legOf(hip: Point, upper: Point, lower: Point, sole: Point): Leg {
  const knee = along(hip, upper, thigh);
  const ankle = along(knee, lower, shin);
  return { knee, ankle, toe: along(ankle, sole, foot) };
}
/** Leave a planted leg for one in the air without a jump: every part turns from where it stood. */
export function liftLeg(hip: Point, from: Leg, upper: Point, lower: Point, sole: Point, t: number, soleT = t): Leg {
  return legOf(hip, blend(between(hip, from.knee), upper, t), blend(between(from.knee, from.ankle), lower, t),
    blend(between(from.ankle, from.toe), sole, soleT));
}
export function liftArm(shoulder: Point, from: Arm, upper: Point, lower: Point, hand: Point, t: number): Arm {
  return reach(shoulder, blend(between(shoulder, from.elbow), upper, t), blend(between(from.elbow, from.wrist), lower, t),
    blend(between(from.wrist, from.grip), hand, t));
}

/** Hands rest on the hip bones and follow the trunk when it tips. */
function onHips(pelvis: Point, pitch: number, side: Side, shoulder: Point): Arm {
  const up = direction(pitch), front = direction(pitch + 90);
  const place = (rise: number, ahead: number, out: number): Point =>
    offset(along(along(pelvis, up, rise), front, ahead), 0, 0, side * out);
  const wrist = place(0.135, -0.035, 0.2);
  const hand = between(wrist, place(0.075, 0.055, 0.165));
  return brace(shoulder, wrist, along(wrist, hand, palm), [front[0] * -0.7, front[1] * -0.7, side]);
}

/**
 * Thumbs lead on a neutral grip, so each hand holds the handle by its own end.
 * The handle stays square to the forearm.
 */
export function neutral(pose: Pose, forearmPitch: number): Pose {
  const [x, y] = direction(forearmPitch - 90);
  pose.weights = [
    { center: pose.left.grip, axis: [x, y, 0] },
    { center: pose.right.grip, axis: [-x, -y, 0] },
  ];
  return pose;
}

// ------------------------------------------------------------------ legs

export function sitToStand(rise: number): Pose {
  // Nose over toes first, then up. On the way down the same path brings the hips back to the seat.
  const up = ease(rise, 0.24, 1);
  const lean = ease(rise, 0, 0.5) * (1 - ease(rise, 0.42, 1));
  const pelvis: Point = [-0.385 * (1 - up), mix(0.585, tall[1], up), 0];
  const pitch = 3 + 45 * lean;
  const pose = athlete(pelvis, pitch, (side, hip, shoulder) => ({
    ...stance(hip, side, 0.15, 0, 8),
    ...reach(shoulder,
      hanging(side, mix(16, 5, up) + 36 * lean, 7), hanging(side, mix(70, 16, up) + 12 * lean, 1)),
  }), 2 + 17 * lean);
  const seat = 0.45;
  pose.support = { center: [-0.4, seat / 2, 0], size: [0.44, seat, 0.48] };
  return pose;
}

/** One leg does it all, and the other stays long in front. */
const oneLeg = (side: Side, hip: Point, height: number, down: () => Leg): Leg =>
  side === 1 ? down() : legOf(hip, direction(mix(152, 86, height)), direction(mix(146, 87, height)), direction(mix(62, 8, height)));
export function singleLegSit(rise: number): Pose {
  const up = ease(rise, 0.24, 1), lean = ease(rise, 0, 0.5) * (1 - ease(rise, 0.42, 1));
  const pelvis: Point = [-0.385 * (1 - up), mix(0.585, tall[1] - 0.006, up), 0.02], pitch = 4 + 45 * lean;
  const pose = athlete(pelvis, pitch, (side, hip, shoulder) => ({
    ...oneLeg(side, hip, 1 - 0.95 * up, () => stance(hip, 1, 0.075, 0, 4)),
    ...reach(shoulder, hanging(side, mix(66, 40, up) + 10 * lean, 9), hanging(side, mix(80, 62, up) + 6 * lean, -2)),
  }), 2 + 17 * lean);
  const seat = 0.45;
  pose.support = { center: [-0.4, seat / 2, 0], size: [0.44, seat, 0.48] };
  return pose;
}
export function singleLegSquat(depth: number): Pose {
  // Heel down, hips far back, and the long leg and both arms reach ahead to balance them.
  const pelvis: Point = [-0.235 * depth, tall[1] - 0.006 - 0.553 * depth, 0.03], pitch = 3 + 47 * depth;
  return athlete(pelvis, pitch, (side, hip, shoulder) => ({
    ...oneLeg(side, hip, depth, () => stance(hip, 1, 0.07, 0, 4)),
    ...reach(shoulder, hanging(side, 46 + 42 * depth, 8), hanging(side, 62 + 30 * depth, -2)),
  }), 2 + 14 * depth);
}

const lungeFront = 0.2;
export function reverseLunge(depth: number): Pose {
  // The back foot lands before the knees do most of their bending, and leaves only after they rise.
  const step = ease(depth, 0, 0.56);
  const sink = ease(depth, 0.1, 1);
  const pelvis: Point = [lungeFront - 0.1 * step - 0.157 * sink, tall[1] - 0.045 * step - 0.385 * sink, 0];
  return athlete(pelvis, 2 + 3 * step + 6 * sink, (side, hip, shoulder) => {
    const flat = Math.acos((0.078 - toeHeight) / foot) * 180 / Math.PI;
    const toe: Point = [lungeFront + foot * Math.sin(flat * Math.PI / 180) - 0.868 * step,
      mix(toeHeight, 0.016, step) + 0.07 * Math.sin(Math.PI * step), -0.12];
    const leg = side === 1
      ? stance(hip, side, 0.12, lungeFront, 3)
      : planted(hip, along(toe, direction(-mix(flat, 30, ease(step, 0, 0.7))), foot), toe, [1, 0, 0]);
    return { ...leg, ...onHips(pelvis, 2 + 3 * step + 6 * sink, side, shoulder) };
  }, 2);
}

export function stepUp(rise: number): Pose {
  const step = 0.2, spot = 0.2;
  // One foot stays on the step the whole time. The other follows it up, then goes back first.
  const up = ease(rise, 0.12, 1);
  const lean = Math.sin(Math.PI * ease(rise, 0, 0.85));
  const pelvis: Point = [mix(-0.09, spot, ease(rise, 0, 0.8)), mix(0.898, step + tall[1], up), 0];
  const pitch = 4 + 17 * lean;
  const pose = athlete(pelvis, pitch, (side, hip, shoulder) => {
    const swing = -side * 22 * (1 - ease(rise, 0.15, 0.95));
    const arms = reach(shoulder, hanging(side, 4 + swing, 6), hanging(side, 24 + swing * 1.3, 0));
    if (side === 1) {
      const floor = stance(offset(hip, 0, -step), side, 0.115, spot, 4);
      const lift = (p: Point) => offset(p, 0, step);
      return { knee: lift(floor.knee), ankle: lift(floor.ankle), toe: lift(floor.toe), ...arms };
    }
    const clear = ease(rise, 0.22, 0.6);
    const forward = ease(rise, 0.4, 0.98);
    const ankle: Point = [mix(-0.21, spot, forward), 0.078 + step * clear + 0.07 * Math.sin(Math.PI * ease(rise, 0.22, 1)), -0.115];
    const heel = 26 * ease(rise, 0.12, 0.42) * (1 - ease(rise, 0.45, 0.9));
    const toe = along(ankle, direction(105.55 + heel), foot);
    // Roll up through the toes before the foot leaves the floor.
    const roll = foot * (Math.cos((74.45 - heel) * Math.PI / 180) - Math.cos(74.45 * Math.PI / 180));
    return { ...planted(hip, offset(ankle, 0, roll), offset(toe, 0, roll), [1, 0, 0]), ...arms };
  }, 3 + 6 * lean);
  pose.support = { center: [spot + 0.055, step / 2, 0], size: [0.38, step, 0.62] };
  return pose;
}

export function singleLegCalfRaise(lift: number): Pose {
  const toe: Point = [0.187, toeHeight, 0.075];
  const flat = Math.acos((0.078 - toeHeight) / foot) * 180 / Math.PI;
  const ankle = along(toe, direction(-flat + 36 * lift), foot);
  const pelvis = offset(ankle, 0.055 * lift, tall[1] - 0.078 - lift * 0.002, -0.02);
  return athlete(pelvis, 2 + lift * 2, (side, hip, shoulder) => ({
    ...(side === 1
      ? planted(hip, ankle, toe, [1, 0, 0])
      : legOf(hip, direction(164), direction(-112), direction(-158))),
    ...reach(shoulder, direction(168, side * 82), direction(166, side * 60)),
  }));
}

export function wallSit(slide: number): Pose {
  // Shoulder blades and hips keep the same distance from the wall all the way down.
  const wall = -0.5;
  const pelvis: Point = [wall + 0.152, mix(0.815, 0.575, slide), 0];
  const pitch = -3;
  const pose = athlete(pelvis, pitch, (side, hip, shoulder) => {
    const leg = stance(hip, side, 0.125, 0.07, 5);
    const rest = along(hip, between(hip, leg.knee), mix(0.17, 0.24, slide));
    const grip = offset(rest, 0.045 * (1 - slide) + 0.02, mix(0.045, 0.098, slide), side * 0.022);
    return { ...leg, ...hold(shoulder, grip, [-0.55, -0.4, side]) };
  }, 0);
  pose.support = { center: [wall - 0.03, 0.88, 0], size: [0.06, 1.76, 0.94] };
  return pose;
}

// ------------------------------------------------------------------ hips

export function hipHinge(depth: number): Pose {
  const pelvis: Point = [-0.215 * depth, tall[1] - 0.085 * depth ** 2, 0];
  const pitch = 2 + 62 * depth;
  return athlete(pelvis, pitch, (side, hip, shoulder) => ({
    ...stance(hip, side, 0.137), ...onHips(pelvis, pitch, side, shoulder),
  }), 2 + 55 * depth);
}

export function singleLegDeadlift(tip: number): Pose {
  // A seesaw over the standing hip: as the chest goes down the free leg comes up by the same amount.
  const pelvis: Point = [-0.075 * tip, tall[1] - 0.012 - 0.034 * tip, 0.03];
  const pitch = 2 + 74 * tip;
  return athlete(pelvis, pitch, (side, hip, shoulder) => ({
    ...(side === 1
      ? stance(hip, side, 0.09, 0, 4)
      : legOf(hip, direction(172 + 91 * tip), direction(214 + 53 * tip), direction(112 + 72 * tip))),
    ...reach(shoulder, direction(174 - 4 * tip, side * mix(70, 25, tip)), direction(168 - 4 * tip)),
  }), 2 + 66 * tip);
}

export function sideLegLift(lift: number): Pose {
  const pelvis: Point = [0, 0.925, -0.055];
  const pitch = 1;
  return athlete(pelvis, pitch, (side, hip, shoulder) => {
    const angle = mix(9.5, 36, lift);
    const line = outward(1, angle);
    const free = legOf(hip, line, line, [0, 0, 0]);
    const leg = side === 1
      ? { ...free, toe: offset(free.ankle, Math.sqrt(foot ** 2 - 0.052 ** 2), -0.052) }
      : stance(hip, side, 0.095, 0, 4);
    return { ...leg, ...onHips(pelvis, pitch, side, shoulder) };
  });
}

// ------------------------------------------------------------------ balance and carrying

function onTheSpot(lift: number, side: Side, height: number, arms: (s: Side, shoulder: Point) => Arm): Pose {
  // Lean the hips over the foot that stays down, the way anyone does without thinking.
  const pelvis: Point = [0, tall[1] - 0.004, -side * 0.034 * lift];
  return athlete(pelvis, 1, (s, hip, shoulder) => {
    const down = stance(hip, s, 0.115, 0, 5);
    const leg = s === side
      ? liftLeg(hip, down, direction(180 - height, s * 4), direction(180 + 0.06 * height), direction(98), lift)
      : down;
    return { ...leg, ...arms(s, shoulder) };
  });
}

export function march(lift: number, side: Side): Pose {
  return onTheSpot(lift, side, 82, (s, shoulder) => {
    // The opposite arm comes forward.
    const swing = s === side ? -26 * lift : 30 * lift;
    return reach(shoulder, hanging(s, swing, 11), hanging(s, 62 + swing * 0.8, -3));
  });
}

export function carry(lift: number, side: Side): Pose {
  const pose = onTheSpot(lift, side, 52, (s, shoulder) => {
    if (s === 1) return reach(shoulder, direction(172, 78), direction(177, 60));
    const swing = s === side ? -12 * lift : 14 * lift;
    return reach(shoulder, hanging(s, 3 + swing, 8), hanging(s, 20 + swing * 1.3, 2));
  });
  pose.weights = [{ center: pose.right.grip, axis: [-1, 0, 0] }];
  return pose;
}

// ------------------------------------------------------------------ shoulders and arms

export function hammerCurl(lift: number): Pose {
  const lower = 160 - 132 * lift;
  return neutral(athlete(tall, 0, (side, hip, shoulder) => ({
    ...stance(hip, side, 0.146), ...reach(shoulder, direction(167, side * 62), direction(lower)),
  })), lower);
}

export function sideRaise(lift: number): Pose {
  return neutral(athlete(tall, 1, (side, hip, shoulder) => {
    const angle = mix(11, 85, lift);
    return { ...stance(hip, side, 0.146), ...reach(shoulder, outward(side, angle), outward(side, angle - 9)) };
  }), 180);
}

const tipped: Point = [-0.19, 0.862, 0];
function tippedForward(pitch: number, arms: (side: Side, shoulder: Point) => Arm): Pose {
  return athlete(tipped, pitch, (side, hip, shoulder) => ({
    ...stance(hip, side, 0.14), ...arms(side, shoulder),
  }), pitch - 6);
}

export function tricepsKickback(extension: number): Pose {
  // Upper arms rest along the ribs and only the forearms travel.
  const lower = 176 + 72 * extension;
  return neutral(tippedForward(56, (side, shoulder) =>
    reach(shoulder, direction(246, side * -8), direction(lower, side * -3))), lower);
}

export function overheadTriceps(press: number): Pose {
  const pose = athlete(tall, 1, (side, hip, shoulder) => {
    const elbow = offset(shoulder, 0.045, 0.285);
    const arc = along(elbow, direction(mix(-124, -5, press)), mix(0.29, 0.315, press));
    const grip: Point = [arc[0], arc[1], side * 0.062];
    return { ...stance(hip, side, 0.146), ...hold(shoulder, grip, [0.55, 1, side * 0.5]) };
  }, 0);
  // Both palms sit under the top end and the weight hangs straight down from them.
  pose.weights = [{ center: offset(pose.right.grip, 0, -0.097, -pose.right.grip[2]), axis: [0, 1, 0] }];
  return pose;
}

// ------------------------------------------------------------------ back

export function bentOverRow(pull: number): Pose {
  return neutral(tippedForward(60, (side, shoulder) =>
    reach(shoulder, direction(176 + 92 * pull, side * -15), direction(177 - 7 * pull, side * 8))), 180);
}

export function reverseFly(open: number): Pose {
  return neutral(tippedForward(62, (side, shoulder) => {
    const angle = mix(5, 82, open);
    return reach(shoulder, outward(side, angle), outward(side, angle - mix(-2, 13, open)));
  }), 180);
}
