// The stripe on the later screens: care, body details, look, plan and saving.
import type { Answers, Step } from '../model';
import { goalColors, line, type BandShape } from './shape';

/** Height of the picture area at regular text size on a tall phone. */
export const laterHero: Partial<Record<Step, number>> = { care: 250, 'care-check': 150, 'care-pause': 150, body: 230, look: 120, plan: 230, save: 220 };

export function laterShape(step: Step, a: Answers): BandShape | null {
  switch (step) {
    case 'care': case 'care-check': case 'care-pause':
      return { colors: goalColors(a), thick: 16, points: line(-0.1, 0.52, 0.06, 0.44, 0.2, 0.5, 0.34, 0.62, 0.5, 0.66, 0.66, 0.62, 0.8, 0.5, 0.94, 0.44, 1.1, 0.52) };
    case 'body':
      return { colors: goalColors(a), thick: 18, points: line(-0.1, 0.4, 0.08, 0.68, 0.26, 0.8, 0.42, 0.72, 0.56, 0.76, 0.72, 0.84, 0.86, 0.72, 0.97, 0.5, 1.1, 0.3) };
    case 'look':
      return { colors: goalColors(a), thick: 20, points: line(-0.1, 0.2, 0.08, 0.3, 0.24, 0.6, 0.4, 0.74, 0.56, 0.6, 0.7, 0.36, 0.84, 0.3, 0.96, 0.44, 1.1, 0.7) };
    case 'plan':
      return { colors: goalColors(a), thick: 18, points: line(-0.1, 0.86, 0.1, 0.84, 0.28, 0.62, 0.42, 0.34, 0.58, 0.3, 0.7, 0.5, 0.82, 0.66, 0.96, 0.56, 1.1, 0.24) };
    case 'save':
      return { colors: goalColors(a), thick: 24, points: line(-0.1, 0.8, 0.14, 0.74, 0.36, 0.5, 0.56, 0.24, 0.72, 0.3, 0.68, 0.56, 0.5, 0.56, 0.6, 0.26, 1.1, 0.06) };
    default: return null;
  }
}
