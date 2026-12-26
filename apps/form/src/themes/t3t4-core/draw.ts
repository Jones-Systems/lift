// Small geometry helpers for hand-drawn shapes. Same input, same drawing: every "random" wobble is seeded.
export type P = readonly [number, number];
const f = (n: number) => Math.round(n * 100) / 100;

export function rng(seed: number): () => number {
  let value = (seed * 9301 + 49297) % 233280;
  return () => { value = (value * 9301 + 49297) % 233280; return value / 233280; };
}
/** A smooth curve through every point. `tension` 1 is round, 0 is straight cuts. */
export function smooth(points: readonly P[], closed: boolean, tension = 1): string {
  const n = points.length;
  if (n < 2) return '';
  const at = (i: number): P => (closed ? points[(i + n) % n] : points[Math.min(n - 1, Math.max(0, i))]);
  let d = `M${f(points[0][0])} ${f(points[0][1])}`;
  for (let i = 0; i < (closed ? n : n - 1); i += 1) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    // A handle never reaches past 40% of its own stretch, so a short corner beside a long edge cannot overshoot.
    const reach = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) * 0.4;
    const pull = (a: P, b: P): number => Math.min(tension / 6, reach / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1));
    const [k1, k2] = [pull(p0, p2), pull(p1, p3)];
    d += ` C${f(p1[0] + (p2[0] - p0[0]) * k1)} ${f(p1[1] + (p2[1] - p0[1]) * k1)} ${f(p2[0] - (p3[0] - p1[0]) * k2)} ${f(p2[1] - (p3[1] - p1[1]) * k2)} ${f(p2[0])} ${f(p2[1])}`;
  }
  return closed ? `${d} Z` : d;
}
/** Rough length of a smooth curve through `points`, for drawing it on with a dash. */
export function lengthOf(points: readonly P[]): number {
  let sum = 0;
  for (let i = 1; i < points.length; i += 1) sum += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
  return Math.ceil(sum * 1.12);
}
