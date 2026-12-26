// Turns spots into points. People first show less of their bodies, then get smaller together, so every face stays
// whole between the title or header above and the page's edge below.
import { geo } from '../tokens';
import type { PersonId } from './castArt';
import { box, crown, foldLine, stageFit, type Spot } from './cast.tokens';
import type { Cast } from './stagePlaces';

export type Frame = { ground: number; width: number; top: number; clear?: number };
/** Where a person's fold line sits (rise is from the page's highest point), their scale, lean and dip. */
export type Mark = { x: number; rise: number; k: number; turn: number; dip: number };

type Fit = { line: number; dip: number; need: number };
/** Units of the person to show when `room` points are free at scale k. */
function crop(spot: Spot, id: PersonId, room: number, k: number): Fit {
  const want = room / k;
  if (spot.pose === 'lean') {
    const dip = spot.dip ?? 0;
    const over = Math.max(0, foldLine - crown[id] - dip - want);
    const sink = Math.min(over, Math.max(0, stageFit.dipMost - dip));
    const line = foldLine - Math.min(over - sink, stageFit.foldCrop);
    return { dip: dip + sink, line, need: line - crown[id] - dip - sink };
  }
  const head = spot.pose === 'cheer' || spot.high ? Math.min(stageFit.handsTop, crown[id]) : crown[id];
  const line = spot.line ?? stageFit.lineRest;
  const shown = Math.max(head + stageFit.least, Math.min(line, head + want));
  return { dip: 0, line: shown, need: shown - head };
}

export function layout(cast: Cast, { ground, width, top, clear }: Frame): Partial<Record<PersonId, Mark>> {
  const unit = stageFit.full * (width / stageFit.designWidth);
  const ids = Object.keys(cast) as PersonId[];
  const most = stageFit.grow[ids.length > 2 ? 2 : ids.length === 2 ? 1 : 0];
  const ceiling = clear ?? top + stageFit.header;
  let grow = 1;
  let marks: Partial<Record<PersonId, Mark>> = {};
  // Where the edge is depends a little on the scale, so settle it in three rounds.
  for (let round = 0; round < 3; round += 1) {
    const together = Math.min(1, grow * (clear === undefined ? 1 : stageFit.wide));
    let next: number = most;
    marks = {};
    for (const id of ids) {
      const spot = cast[id]!;
      const share = 0.5 + (spot.x - 0.5) * together;
      const across = 2 * share - 1;
      const edge = geo.bow * across * across + stageFit.press;
      const room = ground + edge - ceiling;
      const { line, dip, need } = crop(spot, id, room, spot.size * unit);
      next = Math.min(next, room / (need * spot.size * unit));
      const k = spot.size * unit * grow;
      const slope = Math.atan((4 * geo.bow * across) / width) * (180 / Math.PI);
      marks[id] = { x: share * width, rise: edge + (foldLine - line) * k, k, turn: slope * stageFit.slope, dip };
    }
    grow = Math.max(stageFit.smallest, next);
  }
  return marks;
}

export const personHeight = (width: number) => box.h * stageFit.widest * (width / stageFit.designWidth);
