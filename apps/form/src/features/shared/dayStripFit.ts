// How a row of day targets uses the width it is given. Seven 44 pt columns and six 7 pt gaps need 350 pt, which the
// 402 pt design frame has and a 390 pt phone does not: the gaps give way first, so the last day stays inside the
// gutter. Where even touching columns cannot fit (a 320 pt phone), or the scaled weekday label outgrows its column
// (an accessibility text size), the days are a list instead: a day is never drawn under its full target.
import { L, t } from './tokens';

const D = L.dayPicker;

/** The widest three-letter weekday in ems of the caption role ("Wed" at weight 600, with a little room). */
const DAY_LABEL_EMS = 2.3;

export type DayStripFit = Readonly<{ list: boolean; gap: number }>;

/** `captionSize` is the caption role's font size at the current text scale. */
export function dayStripFit(width: number, count: number, captionSize: number): DayStripFit {
  const column = Math.max(D.targetWidth, captionSize * DAY_LABEL_EMS + 2 * t.stroke.selection);
  const spare = width - count * column;
  if (!(spare >= 0)) return { list: true, gap: D.gap };
  return { list: false, gap: count > 1 ? Math.min(D.gap, spare / (count - 1)) : D.gap };
}
