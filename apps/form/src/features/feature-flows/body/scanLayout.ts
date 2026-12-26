// Where the camera room puts everything, from the size of the screen alone: stepping into view, filming and the finish
// all use the same numbers, so the figure, the floor and the sun stay exactly where they were from step to step.
import { ANKLE } from './scanModel';
import { scan } from './scan.tokens';
import { REVIEW_FLOOR_Y } from './reviewModel';

const R = scan.room;

export type RoomLayout = Readonly<{
  width: number; height: number; tall: boolean;
  /** Points per rig unit, and where rig (0, 0) lands on the screen. */
  k: number; ox: number; oy: number;
  feetY: number; horizonY: number;
  wordsTop: number; controlsBottom: number; stripTop: number; stripHeight: number;
  sun: Readonly<{ x: number; startY: number; topY: number; fromR: number; toR: number; doneX: number; doneY: number; doneR: number }>;
}>;

export function roomLayout(width: number, height: number, insets: { top: number; bottom: number }): RoomLayout {
  const tall = height - insets.top - insets.bottom >= R.shortBelow;
  const size = tall ? 'tall' : 'short';
  const feetY = height - insets.bottom - R.floorUp[size];
  const wordsTop = insets.top + R.topInset + R.topRow + R.wordsGap;
  const k = Math.min(width / R.acrossU, (feetY - insets.top - R.wordsRoom[size]) / R.headU);
  const ox = width * R.standAt - ANKLE[0] * k;
  const oy = feetY - REVIEW_FLOOR_Y * k;
  const horizonY = feetY - R.floorBackU * k;
  const controlsBottom = insets.bottom + R.controls.bottom;
  const stripHeight = R.strip.height[size];
  return {
    width, height, tall, k, ox, oy, feetY, horizonY, wordsTop, controlsBottom, stripHeight,
    stripTop: height - controlsBottom - R.controls.height - R.strip.gap - stripHeight,
    sun: {
      x: width * R.sun.at, startY: horizonY - R.sun.from[size] * 0.2, topY: insets.top + R.sun.topY[size],
      fromR: R.sun.from[size], toR: R.sun.to[size],
      doneX: ox + (ANKLE[0] + 4) * k, doneY: oy + 92 * k, doneR: R.sun.done[size],
    },
  };
}
