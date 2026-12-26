// The stripe on the first questions: goals, experience, week, place and kit.
import { DAY_KEYS } from '../../shared/controls/model';
import type { Answers, Step } from '../model';
import { goalColors, line, type BandShape } from './shape';

/** Height of the picture area at regular text size on a tall phone. */
export const questionsHero: Partial<Record<Step, number>> = { want: 150, before: 210, week: 230, kit: 180 };

export function questionsShape(step: Step, a: Answers): BandShape | null {
  switch (step) {
    case 'want':
      return { colors: goalColors(a), thick: a.goals.length ? 24 : 16, points: line(-0.1, 0.7, 0.05, 0.76, 0.2, 0.5, 0.36, 0.3, 0.52, 0.5, 0.66, 0.74, 0.8, 0.5, 0.94, 0.3, 1.1, 0.42) };
    case 'before': {
      const lift = a.start === 'regular' ? 0.62 : a.start === 'returning' ? 0.38 : a.start === 'new' ? 0.18 : 0.06;
      return { colors: goalColors(a), thick: 20, points: line(-0.1, 0.8, 0.05, 0.8, 0.18, 0.8 - lift * 0.4, 0.34, 0.8 - lift * 0.4, 0.5, 0.8 - lift * 0.75, 0.66, 0.8 - lift * 0.75, 0.82, 0.8 - lift, 0.95, 0.8 - lift, 1.1, 0.8 - lift) };
    }
    case 'week': {
      const height = { 10: 0.3, 20: 0.42, 30: 0.54, 45: 0.66 }[a.minutes];
      const y = (i: number) => (a.days.includes(DAY_KEYS[i]) ? 0.84 - height : 0.84);
      return { colors: goalColors(a), thick: 14, points: line(-0.06, 0.84, ...DAY_KEYS.flatMap((_, i) => [(i + 0.5) / 7, y(i)]), 1.06, 0.84) };
    }
    case 'kit':
      return { colors: goalColors(a), thick: 22, points: line(-0.1, 0.3, 0.1, 0.62, 0.28, 0.74, 0.44, 0.62, 0.56, 0.4, 0.7, 0.26, 0.86, 0.36, 0.96, 0.62, 1.1, 0.8) };
    default: return null;
  }
}
