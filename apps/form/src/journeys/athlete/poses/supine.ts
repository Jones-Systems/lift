import type { Point, Pose } from '../contract';
import { along, athlete, direction, foot, pair, reach, shin, stance, thigh, trunk } from './kinematics';

// The back of the pelvis sits farther from its centre than the shoulder blades.
// Accounting for both offsets plants the whole back when lying down.
const restingPitch = -93;
const shoulders: Point = [-trunk, 0.128, 0];
const mat = along(shoulders, direction(restingPitch), -trunk);
const gaze = -100.5;

export function floorPress(lift: number): Pose {
  return pair(athlete(mat, restingPitch, (side, hip, shoulder) => {
    const upper = direction(105.3 - 97.3 * lift, side * 47);
    const lower = direction(-9 * Math.sin(lift * Math.PI), side * 47);
    return { ...stance(hip, side, 0.156, 0.49, 6, [0, 1, 0]), ...reach(shoulder, upper, lower) };
  }, gaze), [1, 0, 0]);
}

export function gluteBridge(lift: number): Pose {
  // Roll around the shoulder line. Keep the head, arms and feet on the mat.
  const pitch = restingPitch - 20.6 * lift;
  const pelvis = along(shoulders, direction(pitch), -trunk);
  return athlete(pelvis, pitch, (side, hip, shoulder) => ({
    ...stance(hip, side, 0.147, 0.391, 6, [0, 1, 0]),
    ...reach(shoulder, direction(105, side * 16), direction(91.7, side * 4), direction(100)),
  }), gaze);
}

export function deadBug(extension: number): Pose {
  // One contralateral rep. Mirroring in the player shows the other diagonal.
  return athlete(mat, restingPitch, (side, hip, shoulder) => {
    const arm = side === -1 ? extension : 0;
    const leg = side === 1 ? extension : 0;
    const knee = along(hip, direction(3 + 78 * leg), thigh);
    const ankle = along(knee, direction(90 + 6 * leg), shin);
    const toe = along(ankle, direction(7 + 28 * leg), foot);
    return {
      knee, ankle, toe,
      ...reach(shoulder, direction(-5 - 83 * arm), direction(3 - 85 * arm)),
    };
  }, gaze);
}
