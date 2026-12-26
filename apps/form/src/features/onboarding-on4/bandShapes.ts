// Where the stripe goes on each screen, from the answers alone. Points are fractions of the stripe's area, so the
// same shape fits any phone. Pure: a changed answer always gives a visibly different stripe.
import { DAY_KEYS } from '../shared/controls/model';
import { GOALS, type Answers, type Step } from './model';
import type { stripe } from './tokens';

export type StripeColor = keyof typeof stripe;
export const POINTS = 9;
export type BandShape = Readonly<{ points: readonly number[]; lifted?: readonly number[]; thick: number; colors: readonly StripeColor[] }>;

const START_COLORS: readonly StripeColor[] = ['tomato', 'pink', 'violet', 'teal'];
/** After the goal question, the stripe wears the goals the person picked. */
export function goalColors(a: Answers): StripeColor[] {
  const picked = GOALS.filter((g) => a.goals.includes(g.id)).map((g) => g.tint);
  return picked.length ? picked : ['tomato', 'pink'];
}
const line = (...p: number[]) => p;

/** `reps` widens the bundle during the minute: each repetition adds a band. */
export function bandsFor(step: Step, a: Answers, reps = 0): BandShape {
  switch (step) {
    case 'hello':
      return { colors: START_COLORS, thick: 26, points: line(-0.1, 0.98, 0.1, 0.8, 0.32, 0.56, 0.56, 0.42, 0.8, 0.4, 0.98, 0.5, 0.98, 0.68, 0.8, 0.86, 0.5, 1.1),
        lifted: line(-0.1, 0.94, 0.1, 0.74, 0.32, 0.48, 0.56, 0.33, 0.8, 0.31, 0.99, 0.42, 1, 0.64, 0.82, 0.86, 0.5, 1.1) };
    case 'minute': {
      const colors = (['tomato', 'pink', 'violet', 'teal', 'blue'] as const).slice(0, Math.max(1, Math.min(5, reps + 1)));
      return { colors, thick: 24, points: line(-0.12, 0.74, 0.06, 0.66, 0.24, 0.62, 0.4, 0.6, 0.54, 0.6, 0.68, 0.6, 0.82, 0.62, 0.96, 0.66, 1.12, 0.74),
        lifted: line(-0.12, 0.74, 0.02, 0.56, 0.16, 0.4, 0.32, 0.28, 0.52, 0.24, 0.72, 0.28, 0.87, 0.4, 0.99, 0.56, 1.12, 0.74) };
    }
    case 'done':
      return { colors: START_COLORS, thick: 22, points: line(-0.1, 0.62, 0.2, 0.42, 0.52, 0.5, 0.66, 0.3, 0.46, 0.14, 0.28, 0.28, 0.46, 0.46, 0.8, 0.4, 1.1, 0.16) };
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
    case 'first':
      return { ...bandsFor('hello', a), colors: goalColors(a) };
  }
}
