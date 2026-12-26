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

/** The far leg a little behind, both feet flat on the floor (an ankle takes up what the hip and knee have turned). */
const STANCE = { hipFar: -5, kneeFar: 3, ankleFar: 8 } as const;

/** One quiet standing pose per part. The arms lift only as far as the tape needs; for the chest they hang over it. */
export const PART_POSE: Record<MeasureKind, readonly number[]> = {
  waist: pose({ ...STANCE, neck: 13, shoulderNear: 34, elbowNear: 74, shoulderFar: 29, elbowFar: 76 }),
  hips: pose({ ...STANCE, hipFar: -3, kneeFar: 2, ankleFar: 5, neck: 15, shoulderNear: 32, elbowNear: 58, shoulderFar: 27, elbowFar: 60 }),
  chest: pose({ ...STANCE, neck: 6, shoulderNear: -12, elbowNear: 8, shoulderFar: -4, elbowFar: 8 }),
  thigh: pose({ hipNear: 10, kneeNear: 6, ankleNear: -4, hipFar: -8, kneeFar: 4, ankleFar: 12, neck: 16, shoulderNear: -22, elbowNear: 12, shoulderFar: -4, elbowFar: 10 }),
  upper_arm: pose({ ...STANCE, neck: 14, shoulderNear: 8, elbowNear: 4, shoulderFar: -8, elbowFar: 8 }),
};

/** The card each part belongs to, the point on it (relative to its pivot) and half the body's width there. */
const PLACE: Record<MeasureKind, { part: number; at: readonly [number, number]; half: number }> = {
  waist: { part: 1, at: [0, -9], half: 12.4 },
  hips: { part: 0, at: [-0.4, 3], half: 13.4 },
  chest: { part: 1, at: [0.2, -31], half: 13.4 },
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

/** Opens as it sets off and draws snug on arrival. */
export function looseness(u: number): number {
  if (u <= 0 || u >= 1) return 0;
  if (u < 0.22) return Math.sin((u / 0.22) * (Math.PI / 2));
  if (u < 0.62) return 1;
  const v = (u - 0.62) / 0.38;
  return (1 - v) ** 2 * (1 + 2 * v);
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

/** A line of stitches across a part, following the same dip as the tape. */
export function stitchPath(half: number): string {
  const dip = half * S.bandTilt;
  return `M ${n(-half)} ${n(-dip / 2)} Q 0 ${n(dip * 1.5)} ${n(half)} ${n(-dip / 2)}`;
}

/* ---------------- the loose end ---------------- */

const lerp = (a: number, b: number, u: number) => a + (b - a) * u;

export type TapeEnd = Readonly<{ at: Pt; way: Pt; width: number }>;
export type TailShape = Readonly<{
  fill: string;
  /** Its two long edges, open at both ends so that the joins do not show. */
  edges: string;
  /** The line its ticks are drawn along, just inside the ticked edge. */
  ticks: string;
  /** The fine line printed along its plain edge. */
  rule: string;
}>;

/**
 * The tape's loose end: it leaves the back of the body, swings out towards the edge of the screen and comes round to be
 * the big tape in front, widening as it nears you. Each end has a middle, the way the tape runs there, and its width.
 */
export function tailShape(from: TapeEnd, to: TapeEnd): TailShape {
  // How far each end keeps going its own way before it turns: enough to swing out close to the screen's edge.
  const out = Math.max(S.tailPull * 2, from.at[0] - S.tailPull);
  const back = Math.max(S.tailPull, to.at[0] - S.tailFoot);
  const c1: Pt = [from.at[0] + from.way[0] * out, from.at[1] + from.way[1] * out];
  const c2: Pt = [to.at[0] - to.way[0] * back, to.at[1] - to.way[1] * back];
  const inner: Pt[] = [];
  const outer: Pt[] = [];
  const ticks: Pt[] = [];
  const rule: Pt[] = [];
  for (let i = 0; i <= S.tailSamples; i += 1) {
    const u = i / S.tailSamples;
    const v = 1 - u;
    const x = v * v * v * from.at[0] + 3 * v * v * u * c1[0] + 3 * v * u * u * c2[0] + u * u * u * to.at[0];
    const y = v * v * v * from.at[1] + 3 * v * v * u * c1[1] + 3 * v * u * u * c2[1] + u * u * u * to.at[1];
    const dx = 3 * v * v * (c1[0] - from.at[0]) + 6 * v * u * (c2[0] - c1[0]) + 3 * u * u * (to.at[0] - c2[0]);
    const dy = 3 * v * v * (c1[1] - from.at[1]) + 6 * v * u * (c2[1] - c1[1]) + 3 * u * u * (to.at[1] - c2[1]);
    const len = Math.hypot(dx, dy) || 1;
    const w = lerp(from.width, to.width, u * u * (3 - 2 * u)) / 2;
    const nx = dy / len;
    const ny = -dx / len;
    inner.push([x + nx * w, y + ny * w]);
    outer.push([x - nx * w, y - ny * w]);
    const plain = w * (1 - 2 * measure.tape.ruleInset);
    rule.push([x - nx * plain, y - ny * plain]);
    const inset = w - S.tailInset - S.tailTick / 2;
    ticks.push([x + nx * inset, y + ny * inset]);
  }
  const trace = (points: readonly Pt[]) => points.map(([x, y]) => `${n(x)} ${n(y)}`).join(' L ');
  return { fill: `M ${trace(inner)} L ${trace([...outer].reverse())} Z`, edges: `M ${trace(inner)} M ${trace(outer)}`, ticks: `M ${trace(ticks)}`, rule: `M ${trace(rule)}` };
}
