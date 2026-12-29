// How much room each exercise needs, so any box shows the person as large as it can. Measured from the poses, all the way
// round, by the script that draws the stills; `box` is where the person stands in the still, as shares of the picture.
import type { MoveId } from './moves';

/** In metres: half the width all the way round, how far up from the floor line and how far down, and the middle front to back. */
export type Frame = { half: number; up: number; down: number; middle: number; box: readonly [left: number, top: number, right: number, bottom: number] };
export const FRAMES: Record<MoveId, Frame> = {
  squat: { half: 0.567, up: 1.735, down: 0.081, middle: 0.34, box: [0.209, 0.319, 0.778, 0.959] },
  goblet: { half: 0.348, up: 1.709, down: 0.072, middle: 0.117, box: [0.336, 0.284, 0.688, 0.98] },
  wallpush: { half: 0.639, up: 1.876, down: 0.112, middle: 0.402, box: [0.277, 0.166, 0.714, 0.959] },
  press: { half: 0.772, up: 0.777, down: 0.126, middle: 0.352, box: [0.116, 0.631, 0.895, 0.98] },
  row: { half: 0.502, up: 1.394, down: 0.092, middle: 0.093, box: [0.216, 0.066, 0.808, 0.944] },
  bridge: { half: 0.79, up: 0.572, down: 0.17, middle: 0.334, box: [0.097, 0.603, 0.895, 0.961] },
  calf: { half: 0.491, up: 1.764, down: 0.11, middle: 0.212, box: [0.358, 0.017, 0.723, 0.972] },
  deadbug: { half: 1.071, up: 0.846, down: 0.097, middle: 0.258, box: [0.097, 0.623, 0.936, 0.97] },
  hinge: { half: 0.467, up: 1.715, down: 0.06, middle: 0.151, box: [0.264, 0.277, 0.744, 0.975] },
  curl: { half: 0.405, up: 1.723, down: 0.068, middle: 0.231, box: [0.33, 0.027, 0.666, 0.963] },
  push: { half: 0.938, up: 0.794, down: 0.145, middle: 0.9, box: [0.148, 0.773, 0.922, 0.984] },
  split: { half: 0.485, up: 1.607, down: 0.104, middle: 0.076, box: [0.228, 0.2, 0.795, 0.955] },
  overhead: { half: 0.514, up: 2.096, down: 0.065, middle: 0.106, box: [0.339, 0.022, 0.627, 0.978] },
  plank: { half: 0.92, up: 0.561, down: 0.16, middle: 1.01, box: [0.075, 0.72, 0.928, 0.959] },
  breathe: { half: 0.486, up: 1.714, down: 0.073, middle: 0.022, box: [0.275, 0.025, 0.645, 0.983] },
  cheer: { half: 0.545, up: 1.721, down: 0.066, middle: 0.063, box: [0.273, 0.02, 0.773, 0.98] },
  stand: { half: 0.322, up: 1.715, down: 0.068, middle: 0.053, box: [0.356, 0.022, 0.623, 0.98] },
};
/** The camera looks down on the floor by this many radians. */
export const PITCH = 0.13;
/** Pixels to a metre, and how far down the box the floor line lies. */
export function fit(f: Frame, width: number, height: number): { metre: number; floor: number } {
  // A person lying down is as wide as the box, so there the sides keep a margin.
  const metre = Math.min(width * (f.up < 1 ? 0.89 : 0.97) / (2 * f.half), height * 0.98 / (f.up + f.down));
  return { metre, floor: height * 0.99 - f.down * metre };
}
