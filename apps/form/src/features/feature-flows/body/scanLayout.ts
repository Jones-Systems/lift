// Where the camera room puts everything, from the size of the screen alone: stepping into view, filming and the finish
// all use the same numbers, so the figure, the floor, the count and the sun stay exactly where they were from step to
// step. The words have a box of their own at the top and nothing drawn may enter it.
import { ANKLE } from './scanModel';
import { scan } from './scan.tokens';
import { REVIEW_FLOOR_Y } from './reviewModel';

const R = scan.room;

export type RoomLayout = Readonly<{
  width: number; height: number; gutter: number; tall: boolean; size: 'tall' | 'short';
  /** Points per rig unit, and where rig (0, 0) lands on the screen. */
  k: number; ox: number; oy: number;
  feetY: number; horizonY: number;
  /** The words start here and end above `wordsEnd` at every text size. */
  wordsTop: number; wordsEnd: number;
  controlsBottom: number; stripTop: number; stripHeight: number;
  /** The count's fixed place: its left edge, top edge and diameter. */
  counter: Readonly<{ x: number; y: number; size: number }>;
  sun: Readonly<{ x: number; lowY: number; highY: number; r: number }>;
}>;

export function roomLayout(width: number, height: number, insets: { top: number; bottom: number }, gutter: number, large: boolean): RoomLayout {
  const tall = height - insets.top - insets.bottom >= R.shortBelow;
  const size = tall ? 'tall' : 'short';
  const feetY = height - insets.bottom - R.floorUp[size];
  const wordsTop = insets.top + R.topInset + R.topRow + R.wordsGap;
  const wordsEnd = wordsTop + (large ? scan.caption.boxLarge : scan.caption.box)[size];
  const counter = { x: gutter, y: wordsEnd + R.clearance, size: scan.counter.size[size] };
  // The figure stands to the right of the count: as large as the height under the words and the width beside it allow.
  const outlineTop = wordsEnd + scan.marks.size[size] + R.clearance * 2;
  const beside = counter.x + counter.size;
  const k = Math.min((feetY - outlineTop) / R.outlineUpU, (width - beside - R.clearance) / (R.rightU - R.leftU));
  const ox = (beside + width - R.edge) / 2 - ((R.leftU + R.rightU) / 2) * k;
  const horizonY = feetY - R.floorBackU * k;
  const controlsBottom = insets.bottom + R.controls.bottom;
  const stripHeight = R.strip.height[size];
  return {
    width, height, gutter, tall, size, k, ox, oy: feetY - REVIEW_FLOOR_Y * k, feetY, horizonY, wordsTop, wordsEnd, controlsBottom, stripHeight, counter,
    stripTop: height - controlsBottom - R.controls.height - R.strip.gap - stripHeight,
    sun: { x: width * R.sun.at, lowY: horizonY - R.sun.lowU * k, highY: horizonY - R.sun.riseU * k, r: R.sun.r[size] },
  };
}

/** The rig's own spot under the bar, on the screen. */
export const spotX = (layout: RoomLayout) => layout.ox + ANKLE[0] * layout.k;
