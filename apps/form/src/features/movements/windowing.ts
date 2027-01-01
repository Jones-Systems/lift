// Pure geometry for the movement lists and the detail figure. No imports: the screens own measurement and timing, this
// file only decides which rows to draw and whether a measured figure is out of view.

/** The rows to draw (`start` inclusive, `end` exclusive) and the space that stands in for the rows not drawn. */
export type WindowRange = { start: number; end: number; padTop: number; padBottom: number };

export const EMPTY_RANGE: WindowRange = { start: 0, end: 0, padTop: 0, padBottom: 0 };

/**
 * Which rows of a list intersect the viewport, widened by `overscan` above and below. Offsets are in the scroll
 * content's coordinates: `listTop` is where the first row starts and the viewport runs from `viewportTop` for
 * `viewportHeight`. A row's height is its measured height when known, else the estimate `heightOf` returns. At least
 * one row is drawn whenever the list has any, so a list scrolled past still keeps a measurable row.
 */
export function windowRange(input: {
  count: number; heightOf: (index: number) => number; listTop: number;
  viewportTop: number; viewportHeight: number; overscan: number;
}): WindowRange {
  const { count, heightOf, listTop } = input;
  if (count <= 0) return EMPTY_RANGE;
  const from = input.viewportTop - input.overscan - listTop;
  const to = input.viewportTop + input.viewportHeight + input.overscan - listTop;
  let offset = 0;
  let start = -1;
  let end = count;
  let padTop = 0;
  for (let i = 0; i < count; i += 1) {
    const height = Math.max(0, heightOf(i));
    const bottom = offset + height;
    if (start < 0 && bottom > from) { start = i; padTop = offset; }
    if (start >= 0 && offset >= to) { end = i; break; }
    offset = bottom;
  }
  if (start < 0) {
    // Scrolled past the end: keep the last row.
    start = count - 1;
    end = count;
    padTop = offset - Math.max(0, heightOf(count - 1));
    return { start, end, padTop, padBottom: 0 };
  }
  if (end <= start) end = start + 1;
  let padBottom = 0;
  for (let i = end; i < count; i += 1) padBottom += Math.max(0, heightOf(i));
  return { start, end, padTop, padBottom };
}

/** Same rows drawn with the same spacers (to the nearest point, so sub-point layout noise never re-renders). */
export function sameRange(a: WindowRange, b: WindowRange): boolean {
  return a.start === b.start && a.end === b.end
    && Math.round(a.padTop) === Math.round(b.padTop) && Math.round(a.padBottom) === Math.round(b.padBottom);
}

/**
 * A figure is out of view when no more than `slack` points of it remain inside the viewport, above or below. An
 * unmeasured or collapsed figure (no height) is never out of view, so nothing is ever suspended on a guess.
 */
export function isOffscreen(rect: { y: number; height: number }, viewport: { top: number; bottom: number }, slack: number): boolean {
  if (!(rect.height > 0) || !Number.isFinite(rect.y)) return false;
  return rect.y + rect.height - slack <= viewport.top || rect.y + slack >= viewport.bottom;
}
