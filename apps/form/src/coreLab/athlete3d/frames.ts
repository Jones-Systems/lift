// How much room each exercise needs, so any box shows the person as large as it can. Measured from the poses, all the way
// round, by the script that draws the stills; `box` is where the person stands in the still, as shares of the picture.
import type { MoveId } from './moves';

/** In metres: half the width all the way round, how far up from the floor line and how far down, and the middle front to back. */
export type Frame = { half: number; up: number; down: number; middle: number; box: readonly [left: number, top: number, right: number, bottom: number] };
export const FRAMES: Record<MoveId, Frame> = {
  squat: { half: 0.568, up: 1.735, down: 0.081, middle: 0.341, box: [0.208, 0.319, 0.783, 0.959] },
  goblet: { half: 0.348, up: 1.709, down: 0.072, middle: 0.117, box: [0.336, 0.284, 0.691, 0.98] },
  wallpush: { half: 0.639, up: 1.876, down: 0.112, middle: 0.402, box: [0.28, 0.166, 0.714, 0.959] },
  press: { half: 0.772, up: 0.777, down: 0.126, middle: 0.352, box: [0.081, 0.594, 0.931, 0.98] },
  row: { half: 0.502, up: 1.394, down: 0.092, middle: 0.093, box: [0.22, 0.066, 0.808, 0.944] },
  bridge: { half: 0.79, up: 0.572, down: 0.17, middle: 0.334, box: [0.061, 0.564, 0.931, 0.958] },
  calf: { half: 0.491, up: 1.764, down: 0.11, middle: 0.212, box: [0.358, 0.017, 0.723, 0.972] },
  deadbug: { half: 1.073, up: 0.849, down: 0.096, middle: 0.256, box: [0.058, 0.589, 0.977, 0.969] },
  hinge: { half: 0.467, up: 1.715, down: 0.06, middle: 0.151, box: [0.263, 0.277, 0.744, 0.975] },
  curl: { half: 0.405, up: 1.723, down: 0.068, middle: 0.231, box: [0.328, 0.027, 0.666, 0.963] },
  push: { half: 0.938, up: 0.794, down: 0.145, middle: 0.9, box: [0.116, 0.753, 0.959, 0.984] },
  split: { half: 0.485, up: 1.607, down: 0.104, middle: 0.076, box: [0.228, 0.2, 0.795, 0.958] },
  overhead: { half: 0.51, up: 2.068, down: 0.065, middle: 0.109, box: [0.353, 0.02, 0.623, 0.978] },
  plank: { half: 0.92, up: 0.561, down: 0.16, middle: 1.01, box: [0.036, 0.695, 0.967, 0.956] },
  breathe: { half: 0.488, up: 1.692, down: 0.073, middle: 0.018, box: [0.272, 0.025, 0.648, 0.983] },
  cheer: { half: 0.574, up: 1.701, down: 0.067, middle: 0.051, box: [0.256, 0.02, 0.792, 0.98] },
  stand: { half: 0.325, up: 1.695, down: 0.068, middle: 0.05, box: [0.353, 0.023, 0.633, 0.98] },
};
/** The camera looks down on the floor by this many radians. */
export const PITCH = 0.13;
/** Pixels to a metre, and how far down the box the floor line lies. */
export function fit(f: Frame, width: number, height: number): { metre: number; floor: number } {
  const metre = Math.min(width * 0.97 / (2 * f.half), height * 0.98 / (f.up + f.down));
  return { metre, floor: height * 0.99 - f.down * metre };
}
