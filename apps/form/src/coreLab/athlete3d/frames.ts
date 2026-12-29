// How much room each exercise needs, so any box shows the person as large as it can. Measured from the poses, all the way
// round, by the script that draws the stills; `box` is where the person stands in the still, as shares of the picture.
import type { MoveId } from './moves';

/** In metres: half the width all the way round, how far up from the floor line and how far down, and the middle front to back. */
export type Frame = { half: number; up: number; down: number; middle: number; box: readonly [left: number, top: number, right: number, bottom: number] };
export const FRAMES: Record<MoveId, Frame> = {
  squat: { half: 0.567, up: 1.735, down: 0.081, middle: 0.34, box: [0.209, 0.319, 0.778, 0.959] },
  goblet: { half: 0.348, up: 1.709, down: 0.072, middle: 0.117, box: [0.336, 0.284, 0.688, 0.98] },
  wallpush: { half: 0.6, up: 1.871, down: 0.107, middle: 0.402, box: [0.283, 0.028, 0.813, 0.977] },
  press: { half: 0.772, up: 0.777, down: 0.126, middle: 0.352, box: [0.111, 0.63, 0.895, 0.98] },
  row: { half: 0.808, up: 1.356, down: 0.133, middle: 0.163, box: [0.177, 0.138, 0.948, 0.945] },
  bridge: { half: 0.782, up: 0.572, down: 0.128, middle: 0.334, box: [0.097, 0.622, 0.9, 0.97] },
  calf: { half: 0.491, up: 1.764, down: 0.11, middle: 0.212, box: [0.358, 0.017, 0.723, 0.972] },
  deadbug: { half: 1.071, up: 0.846, down: 0.097, middle: 0.258, box: [0.097, 0.625, 0.936, 0.966] },
  hinge: { half: 0.467, up: 1.715, down: 0.06, middle: 0.151, box: [0.264, 0.277, 0.744, 0.975] },
  curl: { half: 0.405, up: 1.723, down: 0.068, middle: 0.231, box: [0.33, 0.027, 0.666, 0.963] },
  push: { half: 0.938, up: 0.794, down: 0.145, middle: 0.9, box: [0.148, 0.773, 0.923, 0.984] },
  split: { half: 0.485, up: 1.607, down: 0.104, middle: 0.076, box: [0.228, 0.192, 0.795, 0.95] },
  overhead: { half: 0.514, up: 2.096, down: 0.065, middle: 0.106, box: [0.339, 0.022, 0.627, 0.978] },
  plank: { half: 0.92, up: 0.561, down: 0.16, middle: 1.01, box: [0.075, 0.72, 0.927, 0.959] },
  breathe: { half: 0.486, up: 1.714, down: 0.073, middle: 0.022, box: [0.275, 0.025, 0.645, 0.983] },
  cheer: { half: 0.481, up: 1.712, down: 0.072, middle: 0.026, box: [0.348, 0.019, 0.652, 0.981] },
  stand: { half: 0.322, up: 1.715, down: 0.068, middle: 0.053, box: [0.356, 0.022, 0.623, 0.98] },
  chair: { half: 0.701, up: 1.704, down: 0.12, middle: 0.02, box: [0.147, 0.239, 0.713, 0.958] },
};
/** The camera looks down on the floor by this many radians. */
export const PITCH = 0.13;
/** How far down the box the lowest point comes. */
const FOOT = 0.99;
/** How many metres fill the box from side to side and from top to bottom. A person lying down is as wide as the box, so there the sides keep a margin. */
const span = (f: Frame) => ({ wide: 2 * f.half / (f.up < 1 ? 0.89 : 0.97), high: (f.up + f.down) / 0.98 });
/** Pixels to a metre, and how far down the box the floor line lies. */
export function fit(f: Frame, width: number, height: number): { metre: number; floor: number } {
  const { wide, high } = span(f), metre = Math.min(width / wide, height / high);
  return { metre, floor: height * FOOT - f.down * metre };
}
/** The same for a square still, as shares of the box: it may be this wide and this high, whichever is smaller, with `foot` of what is left above it. */
export function roomFor(f: Frame): { across: number; down: number; foot: number } {
  const { wide, high } = span(f), most = Math.max(wide, high);
  return { across: most / wide, down: most / high, foot: FOOT };
}
