// Line shapes for the Progress charts. Curves are monotone cubics: they pass through every point and never bulge above
// or below the values either side, so a smooth line still tells the truth.
export type Point = { x: number; y: number };
const f = (value: number) => Number(value.toFixed(2));

export function smoothPath(points: readonly Point[]): string {
  if (!points.length) return '';
  if (points.length === 1) return `M${f(points[0].x)} ${f(points[0].y)}`;
  const slopes = points.slice(1).map((point, index) => (point.y - points[index].y) / Math.max(point.x - points[index].x, 1e-6));
  const tangents = points.map((_, index) => {
    if (index === 0) return slopes[0];
    if (index === points.length - 1) return slopes[slopes.length - 1];
    const [before, after] = [slopes[index - 1], slopes[index]];
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
  });
  let path = `M${f(points[0].x)} ${f(points[0].y)}`;
  for (let index = 1; index < points.length; index += 1) {
    const [from, to] = [points[index - 1], points[index]];
    const third = (to.x - from.x) / 3;
    path += ` C${f(from.x + third)} ${f(from.y + tangents[index - 1] * third)} ${f(to.x - third)} ${f(to.y - tangents[index] * third)} ${f(to.x)} ${f(to.y)}`;
  }
  return path;
}

/** Closes a line down to a floor, for a fill under it. */
export function under(points: readonly Point[], floor: number): string {
  if (!points.length) return '';
  return `${smoothPath(points)} L${f(points[points.length - 1].x)} ${f(floor)} L${f(points[0].x)} ${f(floor)} Z`;
}

/** A mat seen side on: flat along the top, with its right end curling up. */
export function matPath(width: number, height: number, tip: number): string {
  const r = height / 2;
  return `M${r} 0 H${f(width - tip * 2)} C${f(width - tip)} 0 ${f(width - tip / 2)} ${-tip / 2} ${f(width - 2)} ${-tip} C${f(width + 1)} ${f(r - tip)} ${f(width - tip)} ${height} ${f(width - tip * 3)} ${height} H${r} C${f(-r / 3)} ${height} ${f(-r / 3)} 0 ${r} 0 Z`;
}
