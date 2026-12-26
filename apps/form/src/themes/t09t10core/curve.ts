// Smooth curves through points, with their measured length and any point along them. Used for threads, trails and charts.
export type Point = readonly [x: number, y: number];
export type Curve = { d: string; length: number; at: (share: number) => [number, number]; samples: readonly [number, number][] };

const PER_PIECE = 16;
/** A curve through every point. `tension` 0 is straight lines, 0.5 is soft. `flat` keeps a chart line from overshooting. */
export function smooth(points: readonly Point[], tension = 0.5, flat = false): Curve {
  if (points.length < 2) {
    const [x, y] = points[0] ?? [0, 0];
    return { d: `M${x} ${y}`, length: 0, at: () => [x, y], samples: [[x, y]] };
  }
  const samples: [number, number][] = [[points[0][0], points[0][1]]];
  let d = `M${points[0][0].toFixed(1)} ${points[0][1].toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[Math.max(0, i - 1)]; const p1 = points[i]; const p2 = points[i + 1]; const p3 = points[Math.min(points.length - 1, i + 2)];
    const k = tension / 3;
    let c1: Point = [p1[0] + (p2[0] - p0[0]) * k, p1[1] + (p2[1] - p0[1]) * k];
    let c2: Point = [p2[0] - (p3[0] - p1[0]) * k, p2[1] - (p3[1] - p1[1]) * k];
    if (flat) {
      const low = Math.min(p1[1], p2[1]); const high = Math.max(p1[1], p2[1]);
      c1 = [c1[0], Math.min(high, Math.max(low, c1[1]))];
      c2 = [c2[0], Math.min(high, Math.max(low, c2[1]))];
    }
    d += ` C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
    for (let s = 1; s <= PER_PIECE; s += 1) {
      const u = s / PER_PIECE; const v = 1 - u;
      samples.push([0, 1].map((axis) => v * v * v * p1[axis] + 3 * v * v * u * c1[axis] + 3 * v * u * u * c2[axis] + u * u * u * p2[axis]) as [number, number]);
    }
  }
  const lengths = [0];
  for (let i = 1; i < samples.length; i += 1) lengths.push(lengths[i - 1] + Math.hypot(samples[i][0] - samples[i - 1][0], samples[i][1] - samples[i - 1][1]));
  const length = lengths[lengths.length - 1];
  const at = (share: number): [number, number] => {
    const target = Math.min(1, Math.max(0, share)) * length;
    let i = 1;
    while (i < lengths.length - 1 && lengths[i] < target) i += 1;
    const span = lengths[i] - lengths[i - 1] || 1;
    const u = Math.min(1, Math.max(0, (target - lengths[i - 1]) / span));
    return [samples[i - 1][0] + (samples[i][0] - samples[i - 1][0]) * u, samples[i - 1][1] + (samples[i][1] - samples[i - 1][1]) * u];
  };
  return { d, length, at, samples };
}
