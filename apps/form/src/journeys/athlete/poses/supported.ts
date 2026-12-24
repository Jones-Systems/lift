import type { Point, Pose } from '../contract';
import {
  along, athlete, brace, direction, foot, forearm, joint, offset, palm, palmHeight,
  planted, reach, shin, stance, thigh, trunk, upperArm,
} from './kinematics';

const longLeg = thigh + shin - 0.003;
const palmRise = 0.013;
const palmRun = Math.sqrt(palm ** 2 - palmRise ** 2);

function handDown(shoulder: Point, grip: Point, bend: Point) {
  return brace(shoulder, offset(grip, -palmRun, palmRise), grip, bend);
}

export function pushUp(depth: number): Pose {
  const toe: Point = [-0.935, 0.025, 0];
  const ankle = along(toe, direction(25 + 9 * depth), foot);
  const pitch = 75.1 + 13.4 * depth;
  const pelvis = along(ankle, direction(pitch), longLeg);
  return athlete(pelvis, pitch, (side, hip, shoulder) => ({
    ...planted(hip, offset(ankle, 0, 0, side * 0.095), offset(toe, 0, 0, side * 0.095), [0, -1, 0]),
    ...handDown(shoulder, [0.44, palmHeight, side * 0.288], [-1, 0, side * 0.64]),
  }), pitch - 5);
}

export function wallPushUp(depth: number): Pose {
  const wall = 0.82;
  const pitch = 11.6 + 12.4 * depth;
  const pelvis = along([0, 0.078, 0], direction(pitch), longLeg);
  const pose = athlete(pelvis, pitch, (side, hip, shoulder) => {
    const grip: Point = [wall - palmHeight, 1.335, side * 0.286];
    const wrist = offset(grip, -palmRise, -palmRun);
    return {
      ...stance(hip, side, 0.13),
      ...brace(shoulder, wrist, grip, [0, -1, side * 0.65]),
    };
  });
  pose.support = { center: [wall + 0.03, 0.94, 0], size: [0.06, 1.88, 0.94] };
  return pose;
}

export function plank(breath: number): Pose {
  // A small rock on the toes while holding a long trunk. Solve the shoulder
  // against the fixed elbow so neither forearm lifts or drags on the floor.
  const toe: Point = [-0.952, 0.023, 0];
  const ankle = along(toe, direction(22 + 5 * breath), foot);
  const elbowLine: Point = [0.49, 0.05, 0];
  const shoulders = joint(ankle, elbowLine, longLeg + trunk, upperArm, [0, 1, 0]);
  const pitch = Math.atan2(shoulders[0] - ankle[0], shoulders[1] - ankle[1]) * 180 / Math.PI;
  const pelvis = along(ankle, direction(pitch), longLeg);
  return athlete(pelvis, pitch, (side, hip) => {
    const elbow = offset(elbowLine, 0, 0, side * 0.19);
    const wrist = along(elbow, direction(92), forearm);
    const grip = along(wrist, direction(99.5), palm);
    return {
      ...planted(hip, offset(ankle, 0, 0, side * 0.095), offset(toe, 0, 0, side * 0.095), [0, -1, 0]),
      elbow, wrist, grip,
    };
  }, pitch - 3);
}

export function row(pull: number): Pose {
  const bench = 0.45;
  const pelvis: Point = [-0.22, 0.89, 0];
  const pose = athlete(pelvis, 73, (side, hip, shoulder) => {
    if (side === 1) {
      const upper = direction(178 + 106 * pull, -16);
      const lower = direction(176 - 9 * pull, 10);
      return { ...stance(hip, side, 0.276, -0.369), ...reach(shoulder, upper, lower) };
    }
    const kneeHeight = bench + 0.058;
    const kneeX = hip[0] + Math.sqrt(thigh ** 2 - (hip[1] - kneeHeight) ** 2 - 0.09 ** 2);
    const knee: Point = [kneeX, kneeHeight, -0.185];
    const ankle = along(knee, direction(-87), shin);
    const toeY = bench + 0.031;
    const toe: Point = [ankle[0] - Math.sqrt(foot ** 2 - (ankle[1] - toeY) ** 2), toeY, ankle[2]];
    return {
      knee, ankle, toe,
      ...handDown(shoulder, [0.397, bench + palmHeight, -0.185], [-1, 0, -0.5]),
    };
  }, 69);
  pose.support = { center: [-0.06, bench / 2, -0.185], size: [1.3, bench, 0.31] };
  pose.weights = [{ center: pose.right.grip, axis: [1, 0, 0] }];
  return pose;
}
