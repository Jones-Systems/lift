// Where the tape goes on the paper figure. Pure geometry: a pose for each part (arms out of the way), the place on the
// body card that the tape wraps, and the band and its loose end as shapes. `MeasureFigure` only draws what this returns.
import { clampAngles, contactPoint, solveRig } from '../../shared/figure/rig';
import { poseFrom } from '../../shared/figure/clip';
import type { MeasureKind } from './measureModel';
import { measure } from './measure.tokens';
import type { Pt } from './motion';

const S = measure.scene;
/** Down the body from the arm, so that the tape passes every part between two choices. */
const ROUTE: readonly MeasureKind[] = ['upper_arm', 'chest', 'waist', 'hips', 'thigh'];
export const routeIndex = (kind: MeasureKind) => ROUTE.indexOf(kind);

/** Feet stay planted at the rig's origin; the scene places and scales the whole figure. */
const FEET: readonly [number, number] = [0, 92];
const pose = (angles: Parameters<typeof poseFrom>[0]) => solveRig(clampAngles(poseFrom(angles)), 'nearAnkle', FEET);

/** One standing pose per part: the arms lift out of the tape's way. */
export const PART_POSE: Record<MeasureKind, readonly number[]> = {
  waist: pose({ neck: 13, shoulderNear: 40, elbowNear: 74, shoulderFar: 30, elbowFar: 86, hipFar: -5, kneeFar: 3 }),
  hips: pose({ neck: 17, shoulderNear: 34, elbowNear: 44, shoulderFar: 26, elbowFar: 52, hipFar: -3, kneeFar: 2 }),
  chest: pose({ neck: 6, shoulderNear: 92, elbowNear: 62, shoulderFar: 82, elbowFar: 74, hipFar: -5, kneeFar: 3 }),
  thigh: pose({ neck: 22, shoulderNear: -16, elbowNear: 20, shoulderFar: 14, elbowFar: 24, hipNear: 15, kneeNear: 12, hipFar: -7, kneeFar: 3 }),
  upper_arm: pose({ neck: 14, shoulderNear: 46, elbowNear: 12, shoulderFar: -8, elbowFar: 8, hipFar: -5, kneeFar: 3 }),
};

/** The card each part belongs to, the point on it (relative to its pivot) and half the body's width there. */
const PLACE: Record<MeasureKind, { part: number; at: readonly [number, number]; half: number }> = {
  waist: { part: 1, at: [0, -9], half: 12.4 },
  hips: { part: 0, at: [-0.4, 3], half: 13.4 },
  chest: { part: 1, at: [0.2, -36], half: 13.6 },
  thigh: { part: 9, at: [0, 15], half: 9.4 },
  upper_arm: { part: 3, at: [0.2, 18], half: 6.3 },
};

export type Band = Readonly<{ x: number; y: number; turn: number; half: number }>;

export function bandAt(kind: MeasureKind, solved: readonly number[]): Band {
  const place = PLACE[kind];
  const [x, y] = contactPoint(solved, place.part, place.at);
  return { x, y, turn: solved[place.part * 3 + 2], half: place.half + S.bandClearU };
}

/** The band part-way along the body. `along` counts parts on the route (0 is the upper arm, 4 the thigh). */
export function bandAlong(along: number, solved: readonly number[]): Band {
  const low = Math.max(0, Math.min(ROUTE.length - 1, Math.floor(along)));
  const high = Math.min(ROUTE.length - 1, low + 1);
  const u = along - low;
  const a = bandAt(ROUTE[low], solved);
  const b = bandAt(ROUTE[high], solved);
  const mix = (from: number, to: number) => from + (to - from) * u;
  return { x: mix(a.x, b.x), y: mix(a.y, b.y), turn: mix(a.turn, b.turn), half: mix(a.half, b.half) };
}

/** Opens as it sets off and draws snug on arrival, with one small squeeze. */
export function looseness(u: number): number {
  if (u <= 0 || u >= 1) return 0;
  if (u < 0.22) return Math.sin((u / 0.22) * (Math.PI / 2));
  if (u < 0.62) return 1;
  const v = (u - 0.62) / 0.38;
  return Math.cos(v * Math.PI * 0.62) * (1 - v) - 0.16 * Math.sin(v * Math.PI) * v;
}

const n = (value: number) => Math.round(value * 100) / 100;

export type BandShape = Readonly<{ front: string; back: string; ticks: string; shine: string }>;

/** The tape round a body part, seen from slightly above: the front dips, the back rises behind the body. */
export function bandShape(half: number): BandShape {
  const dip = half * S.bandTilt;
  const h = S.bandU / 2;
  // An ellipse's half, as one cubic a side.
  const k = 0.5523;
  const arc = (y: number, sign: 1 | -1, back: boolean) => {
    const d = dip * sign;
    return back
      ? `C ${n(half)} ${n(y + d * k)} ${n(half * k)} ${n(y + d)} 0 ${n(y + d)} C ${n(-half * k)} ${n(y + d)} ${n(-half)} ${n(y + d * k)} ${n(-half)} ${n(y)}`
      : `C ${n(-half)} ${n(y + d * k)} ${n(-half * k)} ${n(y + d)} 0 ${n(y + d)} C ${n(half * k)} ${n(y + d)} ${n(half)} ${n(y + d * k)} ${n(half)} ${n(y)}`;
  };
  const ring = (sign: 1 | -1) => `M ${n(-half)} ${n(-h)} ${arc(-h, sign, false)} L ${n(half)} ${n(h)} ${arc(h, sign, true)} Z`;
  let ticks = '';
  for (let i = 1; i < 12; i += 1) {
    const a = Math.PI * (i / 12);
    const x = -half * Math.cos(a);
    const y = -h + dip * Math.sin(a);
    ticks += `M ${n(x)} ${n(y + 0.5)} V ${n(y + (i % 3 === 0 ? S.tickU * 1.5 : S.tickU))} `;
  }
  return { front: ring(1), back: ring(-1), ticks, shine: `M ${n(-half)} ${n(-h)} ${arc(-h, 1, false)}` };
}

/* ---------------- the loose end ---------------- */

const lerp = (a: number, b: number, u: number) => a + (b - a) * u;

/**
 * The tape's loose end: it leaves the back of the body, swings out and comes round to be the big tape in front. It
 * widens as it nears you. `from` and `to` are its ends with the direction it travels in (unit vectors).
 */
export function tailShape(from: { at: Pt; way: Pt; width: number }, to: { at: Pt; way: Pt; width: number }): { edge: string; ticks: string } {
  const reach = Math.hypot(to.at[0] - from.at[0], to.at[1] - from.at[1]);
  const c1: Pt = [from.at[0] + from.way[0] * reach * 0.5, from.at[1] + from.way[1] * reach * 0.5];
  const c2: Pt = [to.at[0] - to.way[0] * reach * 0.62, to.at[1] - to.way[1] * reach * 0.62];
  const left: Pt[] = [];
  const right: Pt[] = [];
  let ticks = '';
  let run = 0;
  let last: Pt | null = null;
  for (let i = 0; i <= S.tailSamples; i += 1) {
    const u = i / S.tailSamples;
    const v = 1 - u;
    const x = v * v * v * from.at[0] + 3 * v * v * u * c1[0] + 3 * v * u * u * c2[0] + u * u * u * to.at[0];
    const y = v * v * v * from.at[1] + 3 * v * v * u * c1[1] + 3 * v * u * u * c2[1] + u * u * u * to.at[1];
    const dx = 3 * v * v * (c1[0] - from.at[0]) + 6 * v * u * (c2[0] - c1[0]) + 3 * u * u * (to.at[0] - c2[0]);
    const dy = 3 * v * v * (c1[1] - from.at[1]) + 6 * v * u * (c2[1] - c1[1]) + 3 * u * u * (to.at[1] - c2[1]);
    const len = Math.hypot(dx, dy) || 1;
    const w = lerp(from.width, to.width, u * u * (3 - 2 * u)) / 2;
    // `inner` is the ticked edge: it becomes the big tape's top edge.
    const nx = dy / len;
    const ny = -dx / len;
    left.push([x + nx * w, y + ny * w]);
    right.push([x - nx * w, y - ny * w]);
    if (last) run += Math.hypot(x - last[0], y - last[1]);
    last = [x, y];
    if (run > S.tailTick * (0.6 + u) && u < 0.97) {
      run = 0;
      ticks += `M ${n(x + nx * w)} ${n(y + ny * w)} L ${n(x + nx * w * 0.25)} ${n(y + ny * w * 0.25)} `;
    }
  }
  const trace = (points: readonly Pt[]) => points.map(([x, y]) => `${n(x)} ${n(y)}`).join(' L ');
  return { edge: `M ${trace(left)} L ${trace([...right].reverse())} Z`, ticks };
}
