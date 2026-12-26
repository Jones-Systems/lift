// Shared types and helpers for the stripe's shapes. Points are fractions of the stripe's area: x of the width, y of
// the picture area (or of the whole screen on full-bleed screens), so one shape fits any phone.
import { GOALS, type Answers } from '../model';
import type { stripe } from '../tokens';

export type StripeColor = keyof typeof stripe;
export const POINTS = 9;
export type BandShape = Readonly<{ points: readonly number[]; lifted?: readonly number[]; thick: number; colors: readonly StripeColor[] }>;

export const START_COLORS: readonly StripeColor[] = ['ember', 'cream', 'pine', 'denim'];
/** After the goal question, the stripe wears the goals the person picked. */
export function goalColors(a: Answers): StripeColor[] {
  const picked = GOALS.filter((g) => a.goals.includes(g.id)).map((g) => g.tint);
  return picked.length ? picked : ['ember', 'apricot'];
}
export const line = (...p: number[]) => p;
