// How much room each exercise needs, so any box shows the person as large as it can. Measured from the poses, all the way
// round, by the script that draws the stills; `box` is where the person stands in the still, as shares of the picture.
import type { MoveId } from './moves';

/** In metres: half the width all the way round, how far up from the floor line and how far down, and the middle front to back. */
export type Frame = { half: number; up: number; down: number; middle: number; box: readonly [left: number, top: number, right: number, bottom: number] };
export const FRAMES: Record<MoveId, Frame> = {
  squat: { half: 0.565, up: 1.708, down: 0.08, middle: 0.34, box: [0.205, 0.309, 0.783, 0.959] },
  goblet: { half: 0.345, up: 1.707, down: 0.063, middle: 0.117, box: [0.334, 0.284, 0.689, 0.984] },
  wallpush: { half: 0.686, up: 1.853, down: 0.178, middle: 0.434, box: [0.275, 0.019, 0.811, 0.945] },
  press: { half: 0.762, up: 0.767, down: 0.173, middle: 0.352, box: [0.105, 0.598, 0.902, 0.953] },
  row: { half: 0.786, up: 1.324, down: 0.213, middle: 0.187, box: [0.156, 0.064, 0.947, 0.892] },
  bridge: { half: 0.772, up: 0.574, down: 0.19, middle: 0.334, box: [0.092, 0.581, 0.905, 0.934] },
  calf: { half: 0.471, up: 1.762, down: 0.123, middle: 0.212, box: [0.358, 0.017, 0.722, 0.966] },
  deadbug: { half: 1.114, up: 0.827, down: 0.133, middle: 0.258, box: [0.113, 0.625, 0.92, 0.952] },
  hinge: { half: 0.471, up: 1.708, down: 0.04, middle: 0.151, box: [0.259, 0.277, 0.748, 0.986] },
  curl: { half: 0.406, up: 1.705, down: 0.055, middle: 0.231, box: [0.327, 0.016, 0.669, 0.97] },
  push: { half: 0.927, up: 0.782, down: 0.215, middle: 0.9, box: [0.144, 0.738, 0.93, 0.95] },
  split: { half: 0.519, up: 1.595, down: 0.127, middle: 0.076, box: [0.231, 0.184, 0.794, 0.938] },
  overhead: { half: 0.52, up: 2.088, down: 0.05, middle: 0.106, box: [0.338, 0.019, 0.628, 0.986] },
  plank: { half: 0.947, up: 0.571, down: 0.247, middle: 1.01, box: [0.087, 0.688, 0.914, 0.919] },
  breathe: { half: 0.49, up: 1.707, down: 0.064, middle: 0.022, box: [0.273, 0.022, 0.647, 0.988] },
  cheer: { half: 0.601, up: 1.707, down: 0.048, middle: 0.157, box: [0.223, 0.014, 0.802, 0.972] },
  stand: { half: 0.324, up: 1.709, down: 0.054, middle: 0.053, box: [0.355, 0.019, 0.625, 0.988] },
  chair: { half: 0.705, up: 1.706, down: 0.187, middle: 0.02, box: [0.159, 0.231, 0.705, 0.923] },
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
