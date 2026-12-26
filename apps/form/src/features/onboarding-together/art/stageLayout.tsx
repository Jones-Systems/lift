// Turns spots into points. People first show less of their bodies, then get smaller together, so every face stays
// whole between the title or header above and the woven band on the page's edge below.
import { geo } from '../tokens';
import type { PersonId } from './castArt';
import { box, crown, foldLine, joints, stageFit, type Spot } from './cast.tokens';
import type { Cast } from './stagePlaces';

/** Free stretch of the header row, in points, where people may stand tall beside the progress text. */
export type Beside = Readonly<{ left: number; right: number }>;
export type Frame = { ground: number; width: number; top: number; clear?: number; beside?: Beside; tallHeader?: boolean };
/** Where a person's fold line sits (rise is from the page's highest point), their scale, lean and dip. */
export type Mark = { x: number; rise: number; k: number; turn: number; dip: number };

type Fit = { line: number; dip: number; need: number };
/** What to show of a person when `room` points are free at scale k; `face` units always stay in view. */
function crop(spot: Spot, id: PersonId, room: number, k: number, face: number): Fit {
  const want = room / k;
  if (spot.pose === 'lean') {
    const dip = spot.dip ?? 0;
    const over = Math.max(0, foldLine - crown[id] - dip - want);
    const sink = Math.min(over, Math.max(0, stageFit.dipMost - dip));
    const line = foldLine - Math.min(over - sink, stageFit.foldCrop, Math.max(0, foldLine - crown[id] - dip - sink - face));
    return { dip: dip + sink, line, need: line - crown[id] - dip - sink };
  }
  const hand = joints[id].y - stageFit.armLength * joints[id].arm;
  const head = spot.pose === 'cheer' || spot.pose === 'wave' ? Math.min(hand, crown[id]) : crown[id];
  const line = Math.max(crown[id] + face, Math.min(spot.line ?? stageFit.lineRest, head + want));
  return { dip: 0, line, need: line - head };
}

export function layout(cast: Cast, { ground, width, top, clear, beside, tallHeader }: Frame): Partial<Record<PersonId, Mark>> {
  const unit = stageFit.full * (width / stageFit.designWidth);
  const ids = Object.keys(cast) as PersonId[];
  const size = ids.length > 2 ? 2 : ids.length === 2 ? 1 : 0;
  const middle = beside ? (beside.left + beside.right) / 2 / width : 0.5;
  const raised = ids.some((id) => cast[id]?.pose === 'wave' || cast[id]?.pose === 'cheer');
  const most = beside ? (beside.right - beside.left) / width / (stageFit.span[size] + (raised ? stageFit.raised : 0)) : stageFit.grow[size];
  let grow = 1;
  let marks: Partial<Record<PersonId, Mark>> = {};
  // The edge's height and the size of a face depend on the scale, so settle it in a few rounds.
  for (let round = 0; round < stageFit.rounds; round += 1) {
    const together = Math.min(1, grow * (clear === undefined ? 1 : stageFit.wide));
    let next: number = Math.min(most, stageFit.grow[size]);
    marks = {};
    for (const id of ids) {
      const spot = cast[id]!;
      const share = middle + (spot.x - 0.5) * together;
      const across = 2 * share - 1;
      const edge = geo.bow * across * across + stageFit.press;
      const k = spot.size * unit * grow;
      // Beside the round buttons a face starts lower than under the pill in the middle.
      const side = Math.min(share, 1 - share) * width - stageFit.half * k;
      const ceiling = clear !== undefined ? clear + stageFit.margin : top + (beside ? stageFit.margin : tallHeader || side < stageFit.button ? stageFit.header : stageFit.pill);
      const room = ground + edge - ceiling;
      const { line, dip, need } = crop(spot, id, room, spot.size * unit, stageFit.face + stageFit.band / k);
      next = Math.min(next, room / (need * spot.size * unit));
      const slope = Math.atan((4 * geo.bow * across) / width) * (180 / Math.PI);
      marks[id] = { x: share * width, rise: edge + (foldLine - line) * k, k, turn: slope * stageFit.slope, dip };
    }
    grow = Math.max(stageFit.smallest, next);
  }
  return marks;
}

export const personHeight = (width: number) => box.h * stageFit.widest * (width / stageFit.designWidth);
