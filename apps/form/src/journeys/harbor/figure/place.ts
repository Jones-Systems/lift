/** Where the person stands inside the stage, in points: the middle of the space, and its size. */
export type Place = { x: number; y: number; w: number; h: number };
/** How long the person takes to move between the large and the small view. */
export const MOVE_MS = 620;
export const ease = (t: number) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** Sizes change by the same share each moment, so the person grows and shrinks at a steady pace. */
const scale = (a: number, b: number, k: number) => a * Math.pow(b / a, k);
export function between(a: Place, b: Place, t: number): Place {
  const k = ease(Math.min(1, Math.max(0, t)));
  return { x: mix(a.x, b.x, k), y: mix(a.y, b.y, k), w: scale(a.w, b.w, k), h: scale(a.h, b.h, k) };
}
