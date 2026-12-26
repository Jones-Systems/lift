// The stripe on the full-bleed screens: hello, the minute, the win and the first workout.
import type { Answers, Step } from '../model';
import { START_COLORS, goalColors, line, type BandShape } from './shape';

/** Height of the picture area at regular text size on a tall phone. */
export const openingHero: Partial<Record<Step, number>> = {};

export function openingShape(step: Step, a: Answers, reps: number): BandShape | null {
  switch (step) {
    case 'hello':
      return { colors: START_COLORS, thick: 26, points: line(-0.1, 0.98, 0.1, 0.8, 0.32, 0.56, 0.56, 0.42, 0.8, 0.4, 0.98, 0.5, 0.98, 0.68, 0.8, 0.86, 0.5, 1.1),
        lifted: line(-0.1, 0.94, 0.1, 0.74, 0.32, 0.48, 0.56, 0.33, 0.8, 0.31, 0.99, 0.42, 1, 0.64, 0.82, 0.86, 0.5, 1.1) };
    case 'minute': {
      const colors = (['ember', 'apricot', 'denim', 'pine', 'lagoon'] as const).slice(0, Math.max(1, Math.min(5, reps + 1)));
      return { colors, thick: 24, points: line(-0.12, 0.74, 0.06, 0.66, 0.24, 0.62, 0.4, 0.6, 0.54, 0.6, 0.68, 0.6, 0.82, 0.62, 0.96, 0.66, 1.12, 0.74),
        lifted: line(-0.12, 0.74, 0.02, 0.56, 0.16, 0.4, 0.32, 0.28, 0.52, 0.24, 0.72, 0.28, 0.87, 0.4, 0.99, 0.56, 1.12, 0.74) };
    }
    case 'done':
      return { colors: START_COLORS, thick: 22, points: line(-0.1, 0.62, 0.2, 0.42, 0.52, 0.5, 0.66, 0.3, 0.46, 0.14, 0.28, 0.28, 0.46, 0.46, 0.8, 0.4, 1.1, 0.16) };
    case 'first':
      return { ...openingShape('hello', a, reps)!, colors: goalColors(a) };
    default: return null;
  }
}
