// The brush behind every chart on the page: loaded where the stroke starts, dry where it ends, so the far edge breaks up
// into many fine bristles instead of an outline.
import { jitter, noise, smooth, type Point } from './kit';

export type DryStroke = {
  body: string;
  /** Pigment that gathered along the two long edges. Open at the dry end. */
  edges: string;
  /** Paper showing between the bristles near the dry end. */
  dry: string;
  /** Fine darker lines the hairs leave along the stroke. */
  hairs: string;
};

/** How far the bristles may run past the length asked for. */
export const BRISTLES = 5;

/**
 * One stroke `long` from its start to its dry end and `wide` across. `put` places a point given (along, across), so the
 * same brush paints bars upward and strokes sideways. `open` runs the start past zero by that much instead of rounding it.
 */
export function dryStroke(long: number, wide: number, seed: number, put: (along: number, across: number) => Point, open = 0): DryStroke {
  const count = Math.max(4, Math.round(wide / 3.3));
  const lean = jitter(seed, 77) * 1.6;
  // Hairs lift in loose clumps, and a little earlier at the two sides.
  const end = (t: number) => long + 1.6 + lean * (t - 0.5) - Math.abs(t - 0.5) ** 3 * 22 + Math.sin(t * 7 + seed) * 0.9;
  const tips = Array.from({ length: count }, (_, i): Point[] => {
    const at = (part: number) => ((i + part) / count) * wide;
    const reach = end((i + 0.5) / count) - noise(seed, i) ** 2 * 3.4;
    const tip = [put(reach - 0.7, at(0.18)), put(reach, at(0.5)), put(reach - 0.9, at(0.8))];
    return i === count - 1 ? tip : [...tip, put(reach - 1.6 - noise(seed, i + 40) * 2.6, at(1))];
  }).flat();
  const steps = Math.max(2, Math.round(long / 30));
  const side = (across: number, k: number, back: boolean) => Array.from({ length: steps }, (_, i): Point => {
    const t = (back ? i : steps - 1 - i) / steps;
    return put(t * (long - 7) + (t ? 0 : open ? -open : 3), across + jitter(seed + k, i) * 1.1);
  });
  const near = side(0, 23, true);
  const far = side(wide, 11, false);
  const start = open ? [] : [put(0.4, wide * 0.72), put(-0.2, wide * 0.44), put(0.6, wide * 0.2)];
  const line = (across: number, from: number, to: number, k: number) => {
    const wander = (s: number) => across + jitter(seed + k, s) * 0.8;
    return smooth([put(from, wander(1)), put(from + (to - from) * 0.5, wander(2)), put(to, wander(3))]);
  };
  const gaps = Math.max(2, Math.round(wide / 7));
  return {
    body: smooth([...near, put(long - 6, 0.4), ...tips, put(long - 6, wide - 0.4), ...far, ...start], true),
    edges: `${smooth([...near, put(long - 6, 0.4)])}${smooth([put(long - 6, wide - 0.4), ...far])}`,
    dry: Array.from({ length: gaps }, (_, i) => line(((i + 0.5 + jitter(seed, i + 60) * 0.34) / gaps) * wide, long + 3, long - Math.min(long * 0.8, 9 + noise(seed, i + 70) ** 1.6 * Math.min(74, long * 0.5)), i + 3)).join(''),
    hairs: Array.from({ length: gaps + 1 }, (_, i) => line(((i + 0.5 + jitter(seed, i + 90) * 0.4) / (gaps + 1)) * wide, open ? -open : 4, long * (0.5 + noise(seed, i + 80) * 0.46), i + 31)).join(''),
  };
}
