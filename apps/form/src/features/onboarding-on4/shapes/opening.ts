// The stripe on the full-bleed screens: hello, the minute, the win and the first workout. Here y runs from the top
// of the picture (0, just under the words) to the crest of the hill (1); below 1 the hill covers it.
import type { Answers, Step } from '../model';
import { EARNED, goalColors, goalWidths, line, type BandShape, type Frame, type StripeColor } from './shape';

/** Height of the picture area at regular text size on a tall phone. */
export { EARNED } from './shape';
export const openingHero: Partial<Record<Step, number>> = {};

/** One broad band, others half as wide and fine ones to set them off: a colour has the same weight on all these screens. */
const WEIGHT: Partial<Record<StripeColor, number>> = { cream: 0.4, gold: 0.4, ember: 1.7, apricot: 0.95, denim: 0.34, pine: 0.8, lagoon: 0.4 };
const weigh = (colors: readonly StripeColor[]) => colors.map((c) => WEIGHT[c] ?? 1);
export const HELLO: readonly StripeColor[] = ['cream', 'ember', 'apricot', 'denim'];
/** On the pale easier-to-see background the cream guide would vanish, so it turns gold. */
const seen = (colors: readonly StripeColor[], a: Answers): readonly StripeColor[] => (a.look === 'easy' ? colors.map((c) => (c === 'cream' ? 'gold' : c)) : colors);
/** A broad ribbon: in low from the left, up behind the person and away over the top edge. */
const HELLO_REST = line(-0.16, 0.8, 0.02, 0.83, 0.2, 0.83, 0.4, 0.78, 0.61, 0.65, 0.81, 0.42, 0.96, 0.1, 1.04, -0.32, 1.07, -0.8, 1.07, -1.5);
const HELLO_UP = line(-0.16, 0.86, -0.02, 0.8, 0.12, 0.64, 0.27, 0.46, 0.45, 0.33, 0.65, 0.24, 0.84, 0.11, 0.99, -0.13, 1.06, -0.6, 1.07, -1.5);
export const MINUTE_REST = line(-0.16, 0.84, 0.02, 0.87, 0.2, 0.87, 0.38, 0.83, 0.56, 0.75, 0.74, 0.65, 0.92, 0.55, 1.14, 0.44);
export const MINUTE_UP = line(-0.16, 0.88, -0.02, 0.8, 0.12, 0.6, 0.28, 0.4, 0.48, 0.27, 0.7, 0.2, 0.92, 0.14, 1.14, 0.06);

/** The win: along the ground, once round behind the person, and on to the right. The way in and the way out share the
 *  ground, so the bands never cross each other. `open` is how wide it swings. */
function loop(frame: Frame, open: number): number[] {
  // About how tall the picture is once the words and the question have their room.
  const picture = frame.large ? 210 : Math.max(136, frame.height - frame.safe - 451);
  const ry = 0.415 * open, rx = Math.min(0.4, (0.43 * picture) / frame.width) * open;
  const low = 0.93, cx = 0.43, cy = low - ry;
  const around = Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return [cx + Math.sin(a) * rx, cy + Math.cos(a) * ry]; }).flat();
  return [-0.16, 0.72, 0.02, 0.86, 0.22, 0.92, ...around, 0.64, 0.92, 0.84, 0.86, 1, 0.74, 1.16, 0.56];
}
/** Below the hill, out of sight: where the stripe waits before it comes round. */
const BELOW = line(-0.16, 1.5, 0.5, 1.5, 1.16, 1.5);

/** The guide and the bands that were really made. */
export function wonColors(reps: number): readonly StripeColor[] {
  return ['cream', ...EARNED.slice(0, reps)];
}

export function openingShape(step: Step, a: Answers, reps: number, frame: Frame): BandShape | null {
  switch (step) {
    case 'hello': return { colors: seen(HELLO, a), widths: weigh(HELLO), thick: 34, points: HELLO_REST, lifted: HELLO_UP };
    case 'minute': {
      const colors: readonly StripeColor[] = ['cream', ...EARNED.slice(0, reps)];
      // The guide begins as a full band and makes room as the others arrive.
      return { colors: seen(colors, a), widths: weigh(colors).map((w, i) => (i ? w : Math.max(w, 1 - reps * 0.3))), thick: 34, points: MINUTE_REST, lifted: MINUTE_UP };
    }
    case 'done': {
      const colors = wonColors(a.reps);
      // Nothing was earned, so there is nothing to show off: the guide simply lies along the ground.
      if (a.reps < 1) return { colors: seen(colors, a), thick: 26, points: MINUTE_REST, lifted: MINUTE_REST };
      // It answers how the minute felt: a wider, lighter swing after an easy one, a closer and fuller one after hard work.
      const open = a.feel === 'easy' ? 1.08 : a.feel === 'hard' ? 0.86 : 1;
      return { colors: seen(colors, a), widths: weigh(colors), thick: a.feel === 'easy' ? 9 : a.feel === 'hard' ? 14 : 11.5, points: BELOW, lifted: loop(frame, open) };
    }
    case 'first': {
      const colors = goalColors(a);
      return { colors, widths: goalWidths(a), thick: 72 / Math.max(2, colors.length), points: HELLO_REST, lifted: HELLO_UP };
    }
    default: return null;
  }
}
