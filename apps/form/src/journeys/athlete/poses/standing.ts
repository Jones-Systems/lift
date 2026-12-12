import type { Point, Pose } from '../contract';
import {
  along, athlete, direction, foot, hold, offset, pair, planted, reach, stance, toeHeight,
} from './kinematics';

const upright: Point = [0, 0.927, 0];

export function squat(depth: number, goblet: boolean): Pose {
  const pelvis: Point = [-0.205 * depth, upright[1] - 0.49 * depth, 0];
  const pose = athlete(pelvis, 2 + (goblet ? 24 : 31) * depth, (side, hip, shoulder) => {
    const legs = stance(hip, side, 0.195, 0, 17);
    if (goblet) {
      const grip = offset(shoulder, 0.246, -0.065, -side * 0.12);
      return { ...legs, ...hold(shoulder, grip, [-0.22, -1, side * 0.19]) };
    }
    const swing = 161 - 63 * Math.sin(depth * Math.PI / 2);
    return { ...legs, ...reach(shoulder, direction(swing, 10 * side), direction(swing - 12, -12 * side)) };
  }, 2 + 10 * depth);
  if (goblet) {
    // The palms cup opposite sides of the top bell. The shaft stays vertical.
    pose.weights = [{ center: offset(pose.right.grip, 0, -0.097, -pose.right.grip[2]), axis: [0, 1, 0] }];
  }
  return pose;
}

export function splitSquat(depth: number): Pose {
  const pelvis: Point = [0.015 + depth * 0.048, 0.856 - 0.364 * depth, 0];
  return athlete(pelvis, 5 + depth * 8, (side, hip, shoulder) => {
    const toe: Point = [-0.341, 0.016, -0.14];
    const leg = side === 1
      ? stance(hip, side, 0.14, 0.32, 3)
      : planted(hip, along(toe, direction(-30), foot), toe, [1, 0, 0]);
    const grip = offset(shoulder, 0.213, -0.095, -side * 0.12);
    return { ...leg, ...hold(shoulder, grip, [-0.2, -1, side * 0.2]) };
  }, 3);
}

export function hinge(depth: number): Pose {
  // Send the pelvis back before dropping it. Keep the weights beside the shins.
  const pelvis: Point = [-0.231 * depth, upright[1] - 0.111 * depth ** 2, 0];
  return pair(athlete(pelvis, 2 + 68 * depth, (side, hip, shoulder) => ({
    ...stance(hip, side, 0.137),
    ...reach(shoulder, direction(161, side * (72 + 42 * depth)), direction(175 + 12 * depth)),
  }), 2 + 61 * depth), [1, 0, 0]);
}

export function calfRaise(lift: number): Pose {
  const toe: Point = [0.187, toeHeight, 0];
  const flat = Math.acos((0.078 - toeHeight) / foot) * 180 / Math.PI;
  const ankle = along(toe, direction(-flat + 39 * lift), foot);
  const pelvis = offset(ankle, 0.058 * lift, upright[1] - 0.078 - lift * 0.002);
  return athlete(pelvis, 2 + lift * 2, (side, hip, shoulder) => ({
    ...planted(hip, offset(ankle, 0, 0, side * 0.12), offset(toe, 0, 0, side * 0.12), [1, 0, 0]),
    ...reach(shoulder, direction(171, side * 80), direction(172)),
  }));
}

export function curl(lift: number): Pose {
  // Supinated throughout, elbows beside the ribs, wrists in line with the forearms.
  return pair(athlete(upright, 0, (side, hip, shoulder) => ({
    ...stance(hip, side, 0.146),
    ...reach(shoulder, direction(166, side * 62), direction(148 - 124 * lift)),
  })), [0, 0, 1]);
}

export function overheadPress(lift: number): Pose {
  return pair(athlete(upright, 0, (side, hip, shoulder) => {
    const raise = 142 - 136 * lift;
    const upper = direction(raise, side * 66);
    const lower = direction(-20 * Math.sin(Math.PI * lift) - 5 * lift, side * 66);
    return { ...stance(hip, side, 0.155), ...reach(shoulder, upper, lower) };
  }), [1, 0, 0]);
}
