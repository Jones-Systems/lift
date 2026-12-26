// The stripe on the full-bleed screens: hello, the minute, the win and the first workout. Here y runs from the top
// of the picture (0, just under the words) to the crest of the hill (1); below 1 the hill covers it.
import type { Answers, Step } from '../model';
import { goalColors, line, type BandShape, type Frame, type StripeColor } from './shape';

/** Height of the picture area at regular text size on a tall phone. */
export const openingHero: Partial<Record<Step, number>> = {};

/** One cream guide to begin with; every repetition adds a colour, in the order the person's top wears them. */
export const EARNED: readonly StripeColor[] = ['ember', 'apricot', 'denim', 'pine', 'lagoon'];
/** Hello keeps its bands clear of the pine chair and the white hair. */
export const HELLO: readonly StripeColor[] = ['ember', 'cream', 'lagoon', 'denim'];
/** On the pale easier-to-see background the cream guide would vanish, so it turns gold. */
const seen = (colors: readonly StripeColor[], a: Answers): readonly StripeColor[] => (a.look === 'easy' ? colors.map((c) => (c === 'cream' ? 'gold' : c)) : colors);
const THICK = [56, 40, 34, 30, 27, 24];
export const MINUTE_REST = line(-0.12, 0.9, 0.04, 0.8, 0.2, 0.71, 0.36, 0.65, 0.52, 0.63, 0.68, 0.65, 0.84, 0.71, 0.98, 0.8, 1.12, 0.9);
export const MINUTE_UP = line(-0.13, 1.3, -0.01, 0.8, 0.11, 0.44, 0.3, 0.24, 0.52, 0.18, 0.74, 0.24, 0.91, 0.44, 1.01, 0.8, 1.13, 1.3);

/** In from the left, once around the person, and out to the right. `grow` opens the loop. */
function loop(frame: Frame, grow: number): number[] {
  // About how tall the picture is once the words and the question have their room.
  const picture = frame.large ? 210 : Math.max(136, frame.height - frame.safe - 451);
  const ry = 0.355 * grow, rx = Math.min(0.36, (0.355 * picture) / frame.width) * grow;
  const low = 0.93, cy = low - ry;
  const around = Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return [0.5 + Math.sin(a) * rx, cy + Math.cos(a) * ry]; }).flat();
  return [-0.14, 0.66, 0.04, 0.83, 0.26, 0.91, ...around, 0.74, 0.91, 0.96, 0.83, 1.14, 0.66];
}

/** The bands that were really made. The cream guide stays until the fifth, so a short try is a full bundle too. */
export function wonColors(reps: number): readonly StripeColor[] {
  return reps < 1 ? HELLO : reps < 5 ? ['cream', ...EARNED.slice(0, reps)] : EARNED;
}

export function openingShape(step: Step, a: Answers, reps: number, frame: Frame): BandShape | null {
  switch (step) {
    case 'hello':
      return { colors: seen(HELLO, a), thick: 27, points: line(-0.14, 1.3, 0.02, 0.98, 0.15, 0.68, 0.33, 0.46, 0.56, 0.37, 0.78, 0.43, 0.93, 0.64, 0.99, 0.92, 0.96, 1.3),
        lifted: line(-0.14, 1.3, 0, 0.84, 0.12, 0.47, 0.32, 0.25, 0.56, 0.17, 0.8, 0.23, 0.97, 0.46, 1.03, 0.82, 1, 1.3) };
    case 'minute':
      return { colors: seen(['cream', ...EARNED.slice(0, reps)], a), thick: THICK[Math.min(5, reps)], points: MINUTE_REST, lifted: MINUTE_UP };
    case 'done':
      return { colors: seen(wonColors(a.reps), a), thick: a.reps >= 4 ? 15 : 19, points: loop(frame, 0.3), lifted: loop(frame, 1) };
    case 'first':
      return { ...openingShape('hello', a, reps, frame)!, colors: goalColors(a) };
    default: return null;
  }
}
