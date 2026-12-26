// Poses for the ON4 person: hips, lean, hands and feet as points; elbows and knees are solved, so limbs keep
// their length however poses are blended. Original, hand-authored; no motion capture or third-party data.
import type { FigureMove } from './model';

export const BOX = { w: 300, h: 330, ground: 304 } as const;
export const BONES = { thigh: 62, shin: 62, torso: 86, upper: 42, fore: 42 } as const;

/** [hipX, hipY, lean°, headTilt°, nearHandX, nearHandY, farHandX, farHandY, nearFootX, nearFootLift, farFootX, farFootLift, heelLift°] — hands are relative to the shoulder. */
export type Pose = readonly number[];
const seated: Pose = [112, 230, 3, 0, 44, 70, 50, 68, 172, 0, 176, 0, 0];
const tall: Pose = [160, 172, 2, 0, 8, 80, -4, 80, 162, 0, 156, 0, 0];

export type Clip = Readonly<{ start: Pose; middle: Pose; end: Pose; prop?: 'chair' | 'wall' | 'band'; cycleMs: number }>;
export const CLIPS: Record<FigureMove, Clip> = {
  stand: { start: seated, middle: [132, 212, 36, -14, 74, 26, 78, 22, 172, 0, 176, 0, 0], end: [168, 172, 2, 0, 10, 80, -2, 80, 172, 0, 168, 0, 0], prop: 'chair', cycleMs: 5200 },
  reach: { start: seated, middle: [112, 230, 1, -4, 80, -4, 82, -10, 172, 0, 176, 0, 0], end: [112, 229, -3, -12, 14, -81, 30, -77, 172, 0, 176, 0, 0], prop: 'chair', cycleMs: 5600 },
  hinge: { start: tall, middle: [148, 174, 28, -12, 22, 78, 16, 78, 162, 0, 156, 0, 0], end: [136, 180, 62, -30, 6, 82, 0, 82, 162, 0, 156, 0, 0], cycleMs: 4800 },
  push: { start: [126, 176, 14, -4, 80, 6, 82, 2, 98, 0, 88, 0, 14], middle: [134, 178, 16, -6, 62, 18, 64, 14, 98, 0, 88, 0, 18], end: [144, 180, 18, -8, 45, 26, 47, 22, 98, 0, 88, 0, 24], prop: 'wall', cycleMs: 4600 },
  row: { start: [140, 184, 48, -22, 22, 78, 22, 78, 166, 0, 146, 0, 0], middle: [140, 184, 47, -22, 14, 58, 18, 76, 166, 0, 146, 0, 0], end: [140, 184, 45, -22, -10, 34, 14, 76, 166, 0, 146, 0, 0], cycleMs: 3800 },
  calf: { start: [160, 172, 1, 0, 66, 34, 6, 80, 162, 0, 156, 0, 0], middle: [162, 164, 1, 0, 66, 40, 6, 80, 162, 0, 156, 0, 16], end: [164, 154, 1, -3, 66, 48, 6, 80, 162, 0, 156, 0, 32], cycleMs: 3600 },
  march: { start: tall, middle: [160, 172, 0, 0, -14, 74, 30, 66, 184, 26, 156, 0, 0], end: [160, 172, -1, 0, -30, 62, 54, 42, 196, 60, 156, 0, 0], cycleMs: 3200 },
};

/** Pose at 0–1 through a clip: start → middle → end on one smooth curve. */
export function poseAt(clip: Clip, t: number): number[] {
  'worklet';
  const out: number[] = [];
  const u = t * 2;
  for (let i = 0; i < clip.start.length; i += 1) {
    // Quadratic through all three keys, so the lean comes and goes without a stop in the middle.
    const a = clip.start[i], m = clip.middle[i], b = clip.end[i];
    const c = 2 * m - (a + b) / 2;
    const k = u / 2;
    out.push((1 - k) * (1 - k) * a + 2 * (1 - k) * k * c + k * k * b);
  }
  return out;
}

/** The joint between two points, bending to `side`; the far point is pulled in when it is out of reach. */
export function joint(ax: number, ay: number, bx: number, by: number, l1: number, l2: number, side: 1 | -1): [number, number, number, number] {
  'worklet';
  let dx = bx - ax, dy = by - ay;
  let d = Math.sqrt(dx * dx + dy * dy) || 0.001;
  const max = l1 + l2 - 0.5;
  if (d > max) { dx *= max / d; dy *= max / d; d = max; }
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a)) * side;
  return [ax + (dx * a) / d - (dy * h) / d, ay + (dy * a) / d + (dx * h) / d, ax + dx, ay + dy];
}
