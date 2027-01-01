// New movements for the library that meet the floor or a bench.
import type { Point, Pose } from './athlete/contract';
import {
  along, athlete, brace, direction, foot, forearm, joint, offset, palm, palmHeight, planted, reach, shin, stance,
  thigh, trunk, upperArm,
} from './athlete/kinematics';
import { ease, legOf, liftArm, liftLeg, mix, type Side } from './poses';

const longLeg = thigh + shin - 0.003;
const palmRise = 0.013;
const palmRun = Math.sqrt(palm ** 2 - palmRise ** 2);
const flatHand = (shoulder: Point, grip: Point, bend: Point) =>
  brace(shoulder, offset(grip, -palmRun, palmRise), grip, bend);

/** Height of a knee's centre when it rests on something. */
const kneeHeight = 0.058;
/** Shin along the floor, laces down. */
const kneeling = (knee: Point) => {
  const ankle = along(knee, direction(-87), shin);
  const toe: Point = [ankle[0] - Math.sqrt(foot ** 2 - (ankle[1] - 0.031) ** 2), 0.031, ankle[2]];
  return { knee, ankle, toe };
};

// ------------------------------------------------------------------ hips

const restingPitch = -93;
const blades: Point = [-trunk, 0.128, 0];
export function singleLegBridge(lift: number): Pose {
  const pitch = restingPitch - 19 * lift;
  const pelvis = along(blades, direction(pitch), -trunk);
  return athlete(pelvis, pitch, (side, hip, shoulder) => {
    const down = stance(hip, 1, 0.12, 0.391, 4, [0, 1, 0]);
    // The free thigh stays level with the working one, with a little softness left in that knee.
    const rise = Math.atan2(down.knee[0] - hip[0], down.knee[1] - hip[1]) * 180 / Math.PI;
    return {
      ...(side === 1 ? down : legOf(hip, direction(rise), direction(rise + mix(12, 5, lift)), direction(22))),
      ...reach(shoulder, direction(105, side * 16), direction(91.7, side * 4), direction(100)),
    };
  }, -100.5);
}

export function bridgeMarch(lift: number, side: Side): Pose {
  // The hips stay up the whole time. Only the feet take turns.
  const pitch = restingPitch - 19;
  const pelvis = along(blades, direction(pitch), -trunk);
  return athlete(pelvis, pitch, (s, hip, shoulder) => {
    const down = stance(hip, s, 0.12, 0.391, 4, [0, 1, 0]);
    return {
      ...(s === side ? liftLeg(hip, down, direction(6), direction(104), direction(24), lift) : down),
      ...reach(shoulder, direction(105, s * 16), direction(91.7, s * 4), direction(100)),
    };
  }, -100.5);
}

// ------------------------------------------------------------------ chest

export function inclinePushUp(depth: number): Pose {
  const bench = 0.45;
  const toe: Point = [-1, 0.025, 0];
  const ankle = along(toe, direction(12 + 8 * depth), foot);
  const pitch = 56 + 14 * depth;
  const pelvis = along(ankle, direction(pitch), longLeg);
  const hands = 0.5;
  const pose = athlete(pelvis, pitch, (side, hip, shoulder) => ({
    ...planted(hip, offset(ankle, 0, 0, side * 0.095), offset(toe, 0, 0, side * 0.095), [0, -1, 0]),
    ...flatHand(shoulder, [hands, bench + palmHeight, side * 0.265], [-1, -0.2, side * 0.8]),
  }), pitch - 4);
  pose.support = { center: [hands + 0.06, bench / 2, 0], size: [0.38, bench, 0.94] };
  return pose;
}

export function kneePushUp(depth: number): Pose {
  const pivot: Point = [-0.52, kneeHeight, 0];
  const pitch = 58.6 + 21.4 * depth;
  const pelvis = along(pivot, direction(pitch), thigh);
  return athlete(pelvis, pitch, (side, _hip, shoulder) => ({
    ...kneeling(offset(pivot, 0, 0, side * 0.095)),
    ...flatHand(shoulder, [pivot[0] + 0.89, palmHeight, side * 0.288], [-1, 0, side * 0.64]),
  }), pitch - 5);
}

export function oneArmPushUp(depth: number): Pose {
  // Feet wide, one hand under the chest, the other resting on the lower back.
  const toe: Point = [-0.935, 0.025, 0];
  const ankle = along(toe, direction(25 + 9 * depth), foot);
  const pitch = 75.1 + 12.6 * depth;
  const pelvis = along(ankle, direction(pitch), 0.838);
  return athlete(pelvis, pitch, (side, hip, shoulder) => {
    const legs = planted(hip, offset(ankle, 0, 0, side * 0.25), offset(toe, 0, 0, side * 0.25), [0, -1, 0]);
    if (side === 1) return { ...legs, ...flatHand(shoulder, [0.44, palmHeight, 0.15], [-1, 0, 0.42]) };
    const up = direction(pitch - 90), wrist = offset(along(along(pelvis, direction(pitch), 0.13), up, 0.145), 0, 0, -0.1);
    return { ...legs, ...brace(shoulder, wrist, offset(along(wrist, direction(pitch), -0.03), 0, 0, 0.0795), [0, 0.7, -1]) };
  }, pitch - 5);
}

// ------------------------------------------------------------------ back

export function backLift(lift: number): Pose {
  const pelvis: Point = [0.02, 0.126, 0];
  const pitch = 88.5 - 15.5 * lift;
  return athlete(pelvis, pitch, (side, hip, shoulder) => ({
    ...legOf(hip, direction(-97.5, side * -3), direction(-90), direction(-103)),
    ...reach(shoulder, direction(-98 + 12 * lift, side * -13), direction(-97 + 11 * lift, side * -4)),
  }), 82 - 6 * lift);
}

export function longArmBackLift(lift: number): Pose {
  const pelvis: Point = [0.02, 0.126, 0];
  const pitch = 88.5 - 13.5 * lift;
  return athlete(pelvis, pitch, (side, hip, shoulder) => ({
    ...legOf(hip, direction(-97.5, side * -3), direction(-90), direction(-103)),
    ...reach(shoulder, direction(99 - 16 * lift, side * 7), direction(95 - 12 * lift, side * -2)),
  }), 82 - 5 * lift);
}

// ------------------------------------------------------------------ middle

export function toeTap(lower: number, side: Side): Pose {
  // The knee keeps its bend. The whole leg tips from the hip until the toes touch.
  const pelvis = along(blades, direction(restingPitch), -trunk);
  return athlete(pelvis, restingPitch, (s, hip, shoulder) => {
    const t = s === side ? lower : 0;
    return {
      ...legOf(hip, direction(3 + 45 * t), direction(90 + 45 * t), direction(14 + 94 * t)),
      ...reach(shoulder, direction(105, s * 16), direction(91.7, s * 4), direction(100)),
    };
  }, -100.5);
}

const hipsOverKnees: Point = [-0.27, kneeHeight + thigh, 0];
export function birdDog(reached: number, side: Side): Pose {
  // The named side's leg goes back and the other arm goes forward.
  const pitch = 80;
  const shoulders = along(hipsOverKnees, direction(pitch), trunk);
  return athlete(hipsOverKnees, pitch, (s, hip, shoulder) => {
    const down = flatHand(shoulder, [shoulders[0] + 0.095, palmHeight, s * 0.2], [-1, 0, s * 0.5]);
    const kneel = kneeling(offset(hip, 0, -thigh));
    const arm = s === -side
      ? liftArm(shoulder, down, direction(82, s * 3), direction(80, s * -2), direction(84), reached) : down;
    const leg = s === side
      ? liftLeg(hip, kneel, direction(-93), direction(-91), direction(-155), reached,
        ease(reached, 0.3, 1)) : kneel;
    return { ...arm, ...leg };
  }, 77);
}

export function kneePlank(breath: number): Pose {
  // Knees and elbows stay where they are. Each breath lifts the ribs a little and settles them again.
  const knees: Point = [-0.62, kneeHeight, 0];
  const elbows: Point = [0.25, 0.05, 0];
  const rise = mix(0.008, 0.034, breath);
  const length = Math.sqrt(thigh ** 2 - rise ** 2) + Math.sqrt(trunk ** 2 - rise ** 2);
  const shoulders = joint(knees, elbows, length, upperArm, [0, 1, 0]);
  const pelvis = joint(knees, shoulders, thigh, trunk, [0, 1, 0]);
  const pitch = Math.atan2(shoulders[0] - pelvis[0], shoulders[1] - pelvis[1]) * 180 / Math.PI;
  return athlete(pelvis, pitch, side => {
    const elbow = offset(elbows, 0, 0, side * 0.19);
    const wrist = along(elbow, direction(92), forearm);
    return { ...kneeling(offset(knees, 0, 0, side * 0.095)), elbow, wrist, grip: along(wrist, direction(99.5), palm) };
  }, pitch - 3);
}

export function plankLegLift(lift: number, side: Side): Pose {
  const toe: Point = [-0.952, 0.023, 0];
  const ankle = along(toe, direction(24), foot), elbows: Point = [0.49, 0.05, 0];
  const shoulders = joint(ankle, elbows, longLeg + trunk, upperArm, [0, 1, 0]);
  const pitch = Math.atan2(shoulders[0] - ankle[0], shoulders[1] - ankle[1]) * 180 / Math.PI;
  const pelvis = along(ankle, direction(pitch), longLeg);
  return athlete(pelvis, pitch, (s, hip) => {
    const down = planted(hip, offset(ankle, 0, 0, s * 0.095), offset(toe, 0, 0, s * 0.095), [0, -1, 0]);
    const elbow = offset(elbows, 0, 0, s * 0.19), wrist = along(elbow, direction(92), forearm);
    const line = pitch - 180;
    return {
      ...(s === side ? liftLeg(hip, down, direction(line + 15), direction(line + 13), direction(-150), lift) : down),
      elbow, wrist, grip: along(wrist, direction(99.5), palm),
    };
  }, pitch - 3);
}
