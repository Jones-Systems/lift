export type Pt = readonly [number, number];

/** SVG path data for a line through `points`. */
export function threadPath(points: readonly Pt[]): string {
  return points.map(([x, y], index) => `${index ? 'L' : 'M'} ${Math.round(x * 100) / 100} ${Math.round(y * 100) / 100}`).join(' ');
}
