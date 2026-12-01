// Plane geometry on pose frames. Points are converted to frame-height units (x × aspect ratio, y),
// so lengths and angles are not stretched by the image shape. Pure functions only.
import { JOINT_CONFIDENCE_GATE } from './thresholds';
import type { Joint, Landmark, PoseFrame } from './types';

export type Point = { x: number; y: number };

const degreesPerRadian = 180 / Math.PI;

export function point(frame: PoseFrame, landmark: Landmark): Point {
  return { x: landmark.x * frame.aspectRatio, y: landmark.y };
}

/** The joint as a point when it is seen at the gate or more; otherwise null. */
export function seen(frame: PoseFrame, joint: Joint, gate = JOINT_CONFIDENCE_GATE): Point | null {
  const landmark = frame.joints[joint];
  if (!landmark || !(landmark.confidence >= gate) || !Number.isFinite(landmark.x) || !Number.isFinite(landmark.y)) return null;
  return point(frame, landmark);
}

export function confidenceOf(frame: PoseFrame, joint: Joint): number {
  const value = frame.joints[joint]?.confidence;
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0;
}

/** Lowest confidence across the joints; 0 when any is missing. */
export function weakest(frame: PoseFrame, joints: readonly Joint[]): number {
  return joints.reduce((low, joint) => Math.min(low, confidenceOf(frame, joint)), 1);
}

export function allSeen(frame: PoseFrame, joints: readonly Joint[], gate = JOINT_CONFIDENCE_GATE): boolean {
  return joints.every(joint => seen(frame, joint, gate) !== null);
}

/** Share of frames in which every joint is seen. */
export function coverage(frames: readonly PoseFrame[], joints: readonly Joint[], gate = JOINT_CONFIDENCE_GATE): number {
  if (frames.length === 0) return 0;
  return frames.filter(frame => allSeen(frame, joints, gate)).length / frames.length;
}

export function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function midpoint(a: Point, b: Point): Point {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

/** Interior angle at b, in degrees (180 is a straight line). */
export function angleAt(a: Point, b: Point, c: Point): number {
  const ab = { x: a.x - b.x, y: a.y - b.y };
  const cb = { x: c.x - b.x, y: c.y - b.y };
  const norm = Math.hypot(ab.x, ab.y) * Math.hypot(cb.x, cb.y);
  if (norm === 0) return Number.NaN;
  const cos = Math.max(-1, Math.min(1, (ab.x * cb.x + ab.y * cb.y) / norm));
  return Math.acos(cos) * degreesPerRadian;
}

/** Angle of the line from `from` up to `to` away from vertical, in degrees, 0 to 180. */
export function angleFromVertical(from: Point, to: Point): number {
  const dx = to.x - from.x;
  const up = from.y - to.y; // image y grows downward
  return Math.atan2(Math.abs(dx), up) * degreesPerRadian;
}

/** Degrees the line from `from` to `to` rises above level (negative when it falls). */
export function angleAboveLevel(from: Point, to: Point): number {
  return Math.atan2(from.y - to.y, Math.abs(to.x - from.x)) * degreesPerRadian;
}

/** Centred moving average; the window shrinks at the ends. */
export function smooth(values: readonly number[], window: number): number[] {
  const half = Math.max(0, Math.floor(window / 2));
  return values.map((_, index) => {
    let sum = 0; let count = 0;
    for (let k = Math.max(0, index - half); k <= Math.min(values.length - 1, index + half); k += 1) {
      if (Number.isFinite(values[k]!)) { sum += values[k]!; count += 1; }
    }
    return count ? sum / count : Number.NaN;
  });
}

/** Fills gaps (NaN) by linear interpolation between the nearest known values; ends hold the nearest value. */
export function fillGaps(values: readonly number[]): number[] {
  const known = values.map((v, i) => (Number.isFinite(v) ? i : -1)).filter(i => i >= 0);
  if (known.length === 0) return values.map(() => Number.NaN);
  return values.map((value, index) => {
    if (Number.isFinite(value)) return value;
    const before = [...known].reverse().find(k => k < index);
    const after = known.find(k => k > index);
    if (before === undefined) return values[after!]!;
    if (after === undefined) return values[before]!;
    const share = (index - before) / (after - before);
    return values[before]! + (values[after]! - values[before]!) * share;
  });
}

export function median(values: readonly number[]): number {
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (sorted.length === 0) return Number.NaN;
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}
