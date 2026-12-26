// Shared types and helpers for the stripe's shapes. Points are fractions of the stripe's area: x of the width, y of
// the picture area (or of the whole screen on full-bleed screens), so one shape fits any phone.
import { GOALS, type Answers } from '../model';
import { phone, type stripe } from '../tokens';

export type StripeColor = keyof typeof stripe;
/** What a shape may need to know about the screen it is drawn on. */
export type Frame = Readonly<{ width: number; height: number; safe: number; large: boolean; short: boolean; scale: number }>;
export const PHONE: Frame = phone;
/** A picture area's height: points on a tall phone, or worked out from the screen it is on. */
export type HeroHeight = number | ((frame: Frame) => number);
export type HeroBox = Frame;
export type HeroSize = HeroHeight;
/** `points` may hold any number of control points; the stripe spreads them evenly by itself. */
export type BandShape = Readonly<{ points: readonly number[]; lifted?: readonly number[]; thick: number; colors: readonly StripeColor[];
  /** Relative width of each colour, in order; 1 when left out. */
  widths?: readonly number[] }>;

export const START_COLORS: readonly StripeColor[] = ['ember', 'cream', 'pine', 'denim'];
/** After the goal question, the stripe wears the goals the person picked, the first pick on top. */
export function goalColors(a: Answers): StripeColor[] {
  const picked = a.goals.flatMap((id) => GOALS.filter((g) => g.id === id)).map((g) => g.tint);
  return picked.length ? picked : ['ember', 'apricot'];
}
export const line = (...p: number[]) => p;
