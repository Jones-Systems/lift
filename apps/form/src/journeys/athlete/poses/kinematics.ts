import type { Limb, Point, Pose } from '../contract';

// One illustrative adult in metres. These proportions and ranges are animation
// choices, not measurements, clinical limits or targets for an individual.
export const thigh = 0.435;
export const shin = 0.422;
export const foot = 0.194;
export const trunk = 0.518;
export const upperArm = 0.305;
export const forearm = 0.256;
export const palm = 0.085;
export const toeHeight = 0.026;
export const palmHeight = 0.023;

type Side = -1 | 1;
type Arm = Pick<Limb, 'elbow' | 'wrist' | 'grip'>;
type Leg = Pick<Limb, 'knee' | 'ankle' | 'toe'>;
type Articulate = (side: Side, hip: Point, shoulder: Point) => Leg & Arm;

const radians = (degrees: number) => degrees * Math.PI / 180;
export const offset = ([x, y, z]: Point, dx: number, dy: number, dz = 0): Point => [x + dx, y + dy, z + dz];
export const along = (from: Point, [x, y, z]: Point, length: number) =>
  offset(from, x * length, y * length, z * length);

// Pitch from upright toward +X, with optional azimuth toward the right side.
export function direction(pitch: number, azimuth = 0): Point {
  const a = radians(pitch);
  const b = radians(azimuth);
  return [Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)];
}

function unit([x, y, z]: Point): Point {
  const length = Math.hypot(x, y, z);
  return [x / length, y / length, z / length];
}

// Intersect spheres around the two fixed ends. Project the bend hint onto
// that circle's plane to choose the same elbow/knee branch throughout a rep.
export function joint(start: Point, end: Point, near: number, far: number, bend: Point): Point {
  const delta = along(end, start, -1);
  const distance = Math.hypot(...delta);
  if (distance <= Math.abs(near - far) || distance > near + far) {
    throw new RangeError('Unreachable joint target');
  }
  const axis = unit(delta);
  const projection = bend[0] * axis[0] + bend[1] * axis[1] + bend[2] * axis[2];
  const outward = unit(along(bend, axis, -projection));
  const reach = (near ** 2 - far ** 2 + distance ** 2) / (2 * distance);
  return along(along(start, axis, reach), outward, Math.sqrt(Math.max(0, near ** 2 - reach ** 2)));
}

export function athlete(pelvis: Point, pitch: number, articulate: Articulate, gaze = pitch): Pose {
  const spine = direction(pitch);
  const shoulders = along(pelvis, spine, trunk);
  const forward = direction(gaze + 90);
  const headAxis = direction(gaze);
  const neck = along(shoulders, headAxis, 0.056);
  const head = along(along(neck, headAxis, 0.14), forward, 0.023);
  function limb(side: Side): Limb {
    const hip = offset(pelvis, 0, 0, side * 0.095);
    const shoulder = offset(shoulders, 0, 0, side * 0.19);
    return { hip, shoulder, ...articulate(side, hip, shoulder) };
  }
  return {
    pelvis, ribcage: along(pelvis, spine, 0.345), neck, head, forward,
    left: limb(-1), right: limb(1), weights: [],
  };
}

export function planted(hip: Point, ankle: Point, toe: Point, bend: Point): Leg {
  return { ankle, toe, knee: joint(hip, ankle, thigh, shin, bend) };
}

export function stance(
  hip: Point, side: Side, halfWidth: number, x = 0, turn = 6, bend = direction(90, turn * side),
): Leg {
  const ankle: Point = [x, 0.078, side * halfWidth];
  const toe = along(ankle, direction(90, turn * side), Math.sqrt(foot ** 2 - (ankle[1] - toeHeight) ** 2));
  return planted(hip, ankle, [toe[0], toeHeight, toe[2]], bend);
}

export function reach(shoulder: Point, upper: Point, lower: Point, hand = lower): Arm {
  const elbow = along(shoulder, upper, upperArm);
  const wrist = along(elbow, lower, forearm);
  return { elbow, wrist, grip: along(wrist, hand, palm) };
}

export function brace(shoulder: Point, wrist: Point, grip: Point, bend: Point): Arm {
  return { grip, wrist, elbow: joint(shoulder, wrist, upperArm, forearm, bend) };
}

export function hold(shoulder: Point, grip: Point, bend: Point): Arm {
  const elbow = joint(shoulder, grip, upperArm, forearm + palm, bend);
  const wrist = along(elbow, unit(along(grip, elbow, -1)), forearm);
  return { elbow, wrist, grip };
}

export function pair(pose: Pose, axis: Point): Pose {
  pose.weights = [{ center: pose.left.grip, axis }, { center: pose.right.grip, axis }];
  return pose;
}
