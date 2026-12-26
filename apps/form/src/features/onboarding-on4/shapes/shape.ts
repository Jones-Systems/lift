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
/** One band for each repetition of the minute, in the order they arrive. Each is also the colour of one goal. */
export const EARNED: readonly StripeColor[] = ['ember', 'apricot', 'denim', 'pine', 'lagoon'];
/** The colours of the goals the person picked, the first pick first. For small things that wear the stripe. */
export function pickedColors(a: Answers): StripeColor[] {
  const picked = a.goals.flatMap((id) => GOALS.filter((g) => g.id === id)).map((g) => g.tint);
  return picked.length ? picked : ['ember', 'apricot'];
}
/** The person's own stripe: the bands they made in the minute stay to the end, and each goal they pick is in it. The
 *  order never changes, so a pick widens its own band instead of shuffling the others. */
export function goalColors(a: Answers): StripeColor[] {
  const tints = GOALS.filter((g) => a.goals.includes(g.id)).map((g) => g.tint);
  const all = EARNED.filter((c, i) => i < a.reps || tints.includes(c as (typeof tints)[number]));
  return all.length ? all : ['ember', 'apricot'];
}
/** How wide each of those bands is: the goals broad, the leading one broadest, the rest a fine line. Averages 1. */
export function goalWidths(a: Answers): number[] {
  const colors = goalColors(a);
  if (!a.goals.length) return colors.map(() => 1);
  const lead = GOALS.find((g) => g.id === a.goals[0])?.tint;
  const raw = colors.map((c) => (c === lead ? 1.3 : GOALS.some((g) => g.tint === c && a.goals.includes(g.id)) ? 1 : 0.36));
  const all = raw.reduce((x, y) => x + y, 0);
  return raw.map((w) => (w * raw.length) / all);
}
/** Where each band lies across the stripe and how wide it is, for screens that draw a piece of it themselves. */
export function bandsAcross(a: Answers, thick: number): readonly { color: StripeColor; at: number; wide: number }[] {
  const colors = goalColors(a), widths = goalWidths(a);
  let before = 0;
  return colors.map((color, i) => { const at = (before + widths[i] / 2 - colors.length / 2) * thick * 0.97; before += widths[i]; return { color, at, wide: widths[i] * thick }; });
}
export const line = (...p: number[]) => p;
