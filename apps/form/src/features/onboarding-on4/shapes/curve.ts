// The stripe's line as numbers: any number of control points becomes the same count of evenly spread nodes, so every
// shape can morph into every other one, and each band is drawn through its nodes as smooth curves. Pure worklets.
import { ReduceMotion } from 'react-native-reanimated';

export const NODES = 33;
/** The one spring every stripe change uses. Things that stand on the stripe use it too, so they ride together. */
export const STRIPE_SPRING = { stiffness: 90, damping: 13, mass: 1, reduceMotion: ReduceMotion.Never } as const;

/** Point at 0–1 along a Catmull-Rom line through the control points, as [x, y]. */
export function pointAt(points: readonly number[], at: number): [number, number] {
  'worklet';
  const n = points.length / 2;
  const u = Math.max(0, Math.min(n - 1.0001, at * (n - 1)));
  const k = Math.floor(u), f = u - k, f2 = f * f, f3 = f2 * f;
  const a = Math.max(0, k - 1) * 2, b = k * 2, c = Math.min(n - 1, k + 1) * 2, e = Math.min(n - 1, k + 2) * 2;
  const w0 = -0.5 * f3 + f2 - 0.5 * f, w1 = 1.5 * f3 - 2.5 * f2 + 1, w2 = -1.5 * f3 + 2 * f2 + 0.5 * f, w3 = 0.5 * f3 - 0.5 * f2;
  return [points[a] * w0 + points[b] * w1 + points[c] * w2 + points[e] * w3, points[a + 1] * w0 + points[b + 1] * w1 + points[c + 1] * w2 + points[e + 1] * w3];
}

/** Any control points → NODES evenly spread ones. A shape that already has NODES points is used as it is. */
export function nodes(points: readonly number[]): number[] {
  if (points.length === NODES * 2) return [...points];
  return Array.from({ length: NODES }, (_, i) => pointAt(points, i / (NODES - 1))).flat();
}

/** One band: the nodes moved sideways by `offset` and joined with smooth curves, drawn as far as `reveal` (0–1). */
export function bandPath(line: readonly number[], w: number, h: number, offset: number, reveal: number, start = 0): string {
  'worklet';
  const n = line.length / 2;
  const q: number[] = [];
  for (let i = 0; i < n; i += 1) {
    const a = Math.max(0, i - 1) * 2, b = Math.min(n - 1, i + 1) * 2;
    const tx = (line[b] - line[a]) * w, ty = (line[b + 1] - line[a + 1]) * h;
    const len = Math.sqrt(tx * tx + ty * ty) || 1;
    q.push(line[i * 2] * w - (ty / len) * offset, line[i * 2 + 1] * h + (tx / len) * offset);
  }
  const first = Math.max(0, Math.min(n - 2, Math.floor(start * (n - 1))));
  const last = Math.max(first + 1, Math.min(n - 1, Math.ceil(reveal * (n - 1))));
  let d = `M${q[first * 2].toFixed(1)} ${q[first * 2 + 1].toFixed(1)}`;
  for (let i = first; i < last; i += 1) {
    const p = Math.max(0, i - 1) * 2, a = i * 2, b = (i + 1) * 2, e = Math.min(n - 1, i + 2) * 2;
    d += `C${(q[a] + (q[b] - q[p]) / 6).toFixed(1)} ${(q[a + 1] + (q[b + 1] - q[p + 1]) / 6).toFixed(1)} ${(q[b] - (q[e] - q[a]) / 6).toFixed(1)} ${(q[b + 1] - (q[e + 1] - q[a + 1]) / 6).toFixed(1)} ${q[b].toFixed(1)} ${q[b + 1].toFixed(1)}`;
  }
  return d;
}
