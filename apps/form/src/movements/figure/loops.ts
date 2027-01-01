// The small moving pictures of the library. Each movement has one sheet of little drawings, made ahead of time by the same
// stage that draws the large person. A list slides the sheet behind a window, so no 3D runs for it. One half of a rep is
// drawn and played forward and back. Movements that change sides have one half-rep for each side.
import { clipFor, swaps, travelOf } from './clips';

export const COLUMNS = 6, ROWS = 4, FRAMES = COLUMNS * ROWS;
/** Share of the loop each drawing is held for, in order: `[which drawing, when it appears]`. */
export type Beat = readonly [frame: number, at: number];

const made = new Map<string, readonly Beat[]>();
/** When each drawing of a movement is on show, over one loop from 0 to 1. */
export function beatsOf(id: string): readonly Beat[] {
  const known = made.get(id);
  if (known) return known;
  const sides = swaps.has(id) ? 2 : 1, each = FRAMES / sides, { out, home } = travelOf(id), beats: Beat[] = [[0, 0]];
  for (let side = 0; side < sides; side += 1) {
    const from = side * each;
    for (let i = 0; i < each; i += 1) beats.push([from + i, (side + 0.03 + out * (i + 0.5) / each) / sides]);
    for (let i = each - 2; i >= 0; i -= 1) beats.push([from + i, (side + 0.53 + home * (each - 1 - i - 0.5) / each) / sides]);
  }
  made.set(id, beats);
  return beats;
}
/** The moment of the loop that drawing `frame` shows. */
export function phaseOf(id: string, frame: number): number {
  const sides = swaps.has(id) ? 2 : 1, each = FRAMES / sides, side = Math.floor(frame / each);
  return (side + 0.03 + travelOf(id).out * (frame % each) / (each - 1)) / sides;
}
/** The drawing that says the most on its own: the far end, or partway where an end is only standing up or lying down. */
export function clearestOf(id: string): number {
  const at = partway[id];
  return at ? Math.round((at - 0.03) / travelOf(id).out * (FRAMES - 1)) : FRAMES / (swaps.has(id) ? 2 : 1) - 1;
}
const partway: Record<string, number> = { 'sit-to-stand': 0.2, 'single-leg-sit': 0.18, 'step-up': 0.18, 'bicep-curl': 0.3, 'hammer-curl': 0.28, 'overhead-triceps': 0.19 };
export const loopMs = (id: string) => clipFor(id).durationMs;
