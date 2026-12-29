// How much room each exercise needs, so any box shows the person as large as it can. Measured from the poses, all the way
// round, by the script that draws the stills; `box` is where the person stands in the still, as shares of the picture.
import type { MoveId } from './moves';

/** In metres: half the width all the way round, how far up from the floor line and how far down, and the middle front to back. */
export type Frame = { half: number; up: number; down: number; middle: number; box: readonly [left: number, top: number, right: number, bottom: number] };
export const FRAMES: Record<MoveId, Frame> = {
  squat: { half: 0.568, up: 1.735, down: 0.039, middle: 0.341, box: [0.2, 0.327, 0.789, 0.981] },
  goblet: { half: 0.348, up: 1.709, down: 0.03, middle: 0.117, box: [0.333, 0.292, 0.691, 1] },
  wallpush: { half: 0.639, up: 1.876, down: 0.087, middle: 0.402, box: [0.281, 0.169, 0.717, 0.97] },
  press: { half: 0.772, up: 0.777, down: 0.083, middle: 0.352, box: [0.081, 0.627, 0.919, 1] },
  row: { half: 0.502, up: 1.394, down: 0.05, middle: 0.093, box: [0.214, 0.067, 0.82, 0.972] },
  bridge: { half: 0.79, up: 0.572, down: 0.112, middle: 0.334, box: [0.061, 0.605, 0.919, 0.994] },
  calf: { half: 0.491, up: 1.764, down: 0.075, middle: 0.212, box: [0.355, 0.019, 0.727, 0.991] },
  deadbug: { half: 1.073, up: 0.849, down: 0.039, middle: 0.256, box: [0.058, 0.616, 0.977, 0.992] },
  hinge: { half: 0.467, up: 1.715, down: 0.018, middle: 0.151, box: [0.258, 0.284, 0.75, 1] },
  curl: { half: 0.405, up: 1.723, down: 0.025, middle: 0.231, box: [0.322, 0.027, 0.669, 0.986] },
  push: { half: 0.938, up: 0.794, down: 0.103, middle: 0.9, box: [0.116, 0.775, 0.959, 1] },
  split: { half: 0.485, up: 1.607, down: 0.062, middle: 0.076, box: [0.228, 0.205, 0.792, 0.975] },
  overhead: { half: 0.51, up: 2.068, down: 0.023, middle: 0.109, box: [0.35, 0.02, 0.625, 0.997] },
  plank: { half: 0.92, up: 0.561, down: 0.117, middle: 1.01, box: [0.039, 0.72, 0.967, 0.98] },
  breathe: { half: 0.488, up: 1.692, down: 0.031, middle: 0.018, box: [0.266, 0.027, 0.652, 1] },
  cheer: { half: 0.574, up: 1.701, down: 0.025, middle: 0.051, box: [0.25, 0.022, 0.8, 1] },
  stand: { half: 0.325, up: 1.695, down: 0.025, middle: 0.05, box: [0.347, 0.023, 0.636, 1] },
};
/** The camera looks down on the floor by this many radians. */
export const PITCH = 0.13;
/** Pixels to a metre, and how far down the box the floor line lies. */
export function fit(f: Frame, width: number, height: number): { metre: number; floor: number } {
  const metre = Math.min(width * 0.97 / (2 * f.half), height * 0.98 / (f.up + f.down));
  return { metre, floor: height * 0.99 - f.down * metre };
}
