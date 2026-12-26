/** Where things stand along a trail of exercises. */
export type Trail = {
  /** One for each exercise, then the end. */ marks: number[];
  /** Where the marker stands after 0, 1, 2… logged sets. */ stops: number[];
};

/**
 * Lays out a trail `width` long. Each exercise gets room for its mark plus a share that grows with its sets, and its sets
 * divide the way to the next mark evenly: after one set of three, the marker has gone a third of the way.
 */
export function layTrail(sets: readonly number[], width: number, mark: number): Trail {
  const total = Math.max(1, sets.reduce((sum, n) => sum + n, 0));
  const along = Math.max(0, width - mark);
  const least = Math.min(mark * 1.3, along / Math.max(1, sets.length));
  const spare = along - least * sets.length;
  const marks = [mark / 2], stops = [mark / 2];
  sets.forEach(n => {
    const from = marks[marks.length - 1], length = least + spare * n / total;
    for (let i = 1; i <= n; i++) stops.push(from + length * i / n);
    marks.push(from + length);
  });
  return { marks, stops };
}
