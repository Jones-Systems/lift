// Poses for the ON4 person: hips, lean, hands and feet as points; elbows and knees are solved, so limbs keep
// their length however poses are blended. Original, hand-authored; no motion capture or third-party data.
import type { FigureMove } from './plan';

/** What the figure can do. `cheer` belongs to the win, not to a workout. */
export type PersonMove = FigureMove | 'cheer';
export const BOX = { w: 300, h: 330, ground: 304, ankle: 14 } as const;
export const BONES = { thigh: 62, shin: 62, torso: 86, upper: 42, fore: 42 } as const;

/** [hipX, hipY, lean°, headTilt°, nearHandX, nearHandY, farHandX, farHandY, nearFootX, nearFootLift, farFootX, farFootLift, heelLift°] — hands are relative to the shoulder. */
export type Pose = readonly number[];
const seated: Pose = [112, 230, 3, 0, 44, 70, 50, 68, 172, 0, 176, 0, 0];
const tall: Pose = [160, 168, 2, 0, 9, 80, -4, 80, 162, 0, 156, 0, 0];

const rad = (deg: number) => (deg * Math.PI) / 180;
/** One long line from ankle to shoulder with both palms staying on the same spot of the wall. */
function plank(lean: number, heel: number): Pose {
  const ax = 98, ay = BOX.ground - BOX.ankle - 15 * Math.sin(rad(heel));
  const leg = BONES.thigh + BONES.shin - 0.1;
  const hx = ax + Math.sin(rad(lean)) * leg, hy = ay - Math.cos(rad(lean)) * leg;
  const sx = hx + Math.sin(rad(lean)) * BONES.torso, sy = hy - Math.cos(rad(lean)) * BONES.torso;
  return [hx, hy, lean, -2, 211 - sx, 106 - sy, 212 - sx, 99 - sy, 98, 0, 90, 0, heel];
}
/** Up on the toes, fingertips staying on the back of a chair. */
function rise(up: number): Pose {
  const hx = 160 + up * 7, hy = 168 - up * 16;
  return [hx, hy, 1, 0 - up * 3, 219 - (hx + 1.5), 118 - (hy - BONES.torso), 5, 80, 162, 0, 156, 0, up * 32];
}

type Script = Readonly<{ keys: readonly Pose[]; prop?: 'chair' | 'wall' | 'rail'; cycleMs: number; palms?: boolean }>;
export type Clip = Script & Readonly<{ start: Pose; end: Pose }>;
const SCRIPTS: Record<PersonMove, Script> = {
  // Nose over toes first, then the push, then tall: the order the cues ask for.
  stand: { keys: [seated, [115, 229, 32, -15, 72, 32, 77, 26, 172, 0, 176, 0, 0], [138, 211, 37, -17, 76, 26, 80, 20, 172, 0, 175, 0, 0], [160, 185, 17, -7, 46, 62, 42, 64, 172, 0, 172, 0, 0], [168, 168, 2, 0, 10, 80, -3, 80, 172, 0, 168, 0, 0]], prop: 'chair', cycleMs: 5200 },
  reach: { keys: [seated, [112, 230, 1, -5, 78, 2, 81, -6, 172, 0, 176, 0, 0], [112, 229, -4, -13, 54, -62, 70, -45, 172, 0, 176, 0, 0]], prop: 'chair', cycleMs: 5600 },
  cheer: { keys: [[168, 168, 2, 0, 10, 80, -3, 80, 172, 0, 168, 0, 0], [158, 190, 18, 6, -8, 78, -34, 70, 172, 0, 168, 0, 0], [166, 172, 5, -4, 66, 4, 60, 22, 172, 0, 168, 0, 6], [172, 156, -5, -10, 57, -59, 73, -38, 172, 0, 168, 0, 22]], prop: 'chair', cycleMs: 2600 },
  hinge: { keys: [tall, [148, 175, 31, -11, -5, 81, -9, 81, 162, 0, 156, 0, 0], [135, 182, 62, -28, -14, 80, -18, 80, 162, 0, 156, 0, 0]], cycleMs: 4800 },
  push: { keys: [plank(9.5, 0), plank(15, 2), plank(20, 6)], prop: 'wall', cycleMs: 4600, palms: true },
  row: { keys: [[138, 185, 46, -20, 4, 82, 0, 82, 168, 0, 150, 0, 0], [138, 185, 45, -20, -14, 64, -16, 66, 168, 0, 150, 0, 0], [138, 185, 43, -20, -34, 45, -34, 48, 168, 0, 150, 0, 0]], cycleMs: 3800 },
  calf: { keys: [rise(0), rise(0.5), rise(1)], prop: 'rail', cycleMs: 3600 },
  march: { keys: [tall, [160, 172, 0, 0, -14, 76, 30, 68, 182, 28, 156, 0, 0], [161, 171, -2, 0, -28, 66, 52, 44, 196, 60, 156, 0, 0]], cycleMs: 3200 },
};
export const CLIPS = Object.fromEntries(Object.entries(SCRIPTS).map(([move, x]) => [move, { ...x, start: x.keys[0], end: x.keys[x.keys.length - 1] }])) as Record<PersonMove, Clip>;

/** Pose at 0–1 through a clip: one smooth curve through every key, with no stops on the way. */
export function poseAt(clip: Clip, t: number): number[] {
  'worklet';
  const last = clip.keys.length - 1;
  const u = Math.max(-0.06, Math.min(1.06, t)) * last;
  const k = Math.max(0, Math.min(last - 1, Math.floor(u)));
  const f = u - k, f2 = f * f, f3 = f2 * f;
  const a = clip.keys[Math.max(0, k - 1)], b = clip.keys[k], c = clip.keys[k + 1], d = clip.keys[Math.min(last, k + 2)];
  const out: number[] = [];
  for (let i = 0; i < b.length; i += 1) {
    out.push(0.5 * (2 * b[i] + (c[i] - a[i]) * f + (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * f2 + (3 * b[i] - a[i] - 3 * c[i] + d[i]) * f3));
  }
  return out;
}

/** The joint between two points, bending to `side`; the far point is pulled in when it is out of reach. */
export function joint(ax: number, ay: number, bx: number, by: number, l1: number, l2: number, side: 1 | -1): [number, number, number, number] {
  'worklet';
  let dx = bx - ax, dy = by - ay;
  let d = Math.sqrt(dx * dx + dy * dy) || 0.001;
  const max = l1 + l2 - 0.1;
  if (d > max) { dx *= max / d; dy *= max / d; d = max; }
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a)) * side;
  return [ax + (dx * a) / d - (dy * h) / d, ay + (dy * a) / d + (dx * h) / d, ax + dx, ay + dy];
}
