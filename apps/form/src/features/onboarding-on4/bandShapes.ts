// Where the stripe goes on each screen, from the answers alone. Pure: a changed answer gives a visibly different stripe.
import type { Answers, Step } from './model';
import { laterHero, laterShape } from './shapes/later';
import { openingShape } from './shapes/opening';
import { questionsHero, questionsShape } from './shapes/questions';
import { goalColors, goalWidths, PHONE, type BandShape, type Frame, type HeroHeight } from './shapes/shape';

export { bandsAcross, goalColors, pickedColors, type BandShape, type HeroBox, type HeroSize, type StripeColor } from './shapes/shape';
export const HERO: Partial<Record<Step, HeroHeight>> = { ...questionsHero, ...laterHero };

/** `reps` widens the bundle during the minute: each repetition adds a band. */
export function bandsFor(step: Step, a: Answers, reps = 0, frame: Frame = PHONE): BandShape {
  const shape = openingShape(step, a, reps, frame) ?? questionsShape(step, a, frame) ?? laterShape(step, a, frame);
  if (!shape) throw new Error(`No stripe for ${step}`);
  // The person's own stripe wears its widths everywhere; other bundles keep their own.
  return shape.widths || shape.colors.join() !== goalColors(a).join() ? shape : { ...shape, widths: goalWidths(a) };
}
