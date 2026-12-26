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
/** A broad ribbon: in low from the left, up behind the person and out to the right. It keeps below the words. */
const HELLO_REST = line(-0.16, 0.78, 0.02, 0.82, 0.2, 0.83, 0.4, 0.78, 0.6, 0.66, 0.8, 0.48, 0.98, 0.3, 1.16, 0.1);
const HELLO_UP = line(-0.16, 0.9, -0.02, 0.82, 0.12, 0.66, 0.28, 0.49, 0.46, 0.38, 0.65, 0.32, 0.84, 0.28, 1.0, 0.25, 1.16, 0.2);
export const MINUTE_REST = line(-0.16, 0.84, 0.02, 0.86, 0.2, 0.86, 0.38, 0.82, 0.56, 0.75, 0.74, 0.66, 0.92, 0.56, 1.14, 0.44);
export const MINUTE_UP = line(-0.16, 0.92, -0.02, 0.83, 0.12, 0.65, 0.28, 0.47, 0.48, 0.35, 0.7, 0.29, 0.92, 0.26, 1.14, 0.22);
/** The whole ribbon never gets wider than this, so it stays under the words however many bands it holds. */
const WHOLE = 112;
const slim = (widths: readonly number[], most: number) => Math.min(most, WHOLE / widths.reduce((a, b) => a + b, 0));

/** The win: along the ground, once round behind the person, and on to the right. The way in and the way out share the
 *  ground, so the bands never cross each other. `open` is how wide it swings. */
function loop(frame: Frame, open: number): number[] {
  // About how tall the picture is once the words and the question have their room.
  const picture = frame.large ? 210 : Math.max(136, frame.height - frame.safe - 451);
  const ry = 0.415 * open, rx = Math.min(0.37, (0.42 * picture) / frame.width) * open;
  const low = 0.93, cx = 0.47, cy = low - ry;
  const around = Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return [cx + Math.sin(a) * rx, cy + Math.cos(a) * ry]; }).flat();
  return [-0.16, 0.72, 0.02, 0.86, 0.22, 0.92, ...around, 0.68, 0.915, 0.86, 0.85, 1, 0.74, 1.16, 0.56];
}
/** Below the hill, out of sight: where the stripe waits before it comes round. */
const BELOW = line(-0.16, 1.5, 0.5, 1.5, 1.16, 1.5);

/** The guide and the bands that were really made. */
export function wonColors(reps: number): readonly StripeColor[] {
  return ['cream', ...EARNED.slice(0, reps)];
}

export function openingShape(step: Step, a: Answers, reps: number, frame: Frame): BandShape | null {
  switch (step) {
    case 'hello': return { colors: seen(HELLO, a), widths: weigh(HELLO), thick: slim(weigh(HELLO), 34), points: HELLO_REST, lifted: HELLO_UP };
    case 'minute': {
      const colors: readonly StripeColor[] = ['cream', ...EARNED.slice(0, reps)];
      // The guide begins as a full band and makes room as the others arrive.
      const widths = weigh(colors).map((w, i) => (i ? w : Math.max(w, 1 - reps * 0.3)));
      return { colors: seen(colors, a), widths, thick: slim(widths, 32), points: MINUTE_REST, lifted: MINUTE_UP };
    }
    case 'done': {
      const colors = wonColors(a.reps);
      // Nothing was earned, so there is nothing to show off: the guide simply lies along the ground.
      if (a.reps < 1) return { colors: seen(colors, a), thick: 26, points: MINUTE_REST, lifted: MINUTE_REST };
      // It answers how the minute felt: a wider, lighter swing after an easy one, a closer and fuller one after hard work.
      const open = a.feel === 'easy' ? 1.05 : a.feel === 'hard' ? 0.86 : 1;
      return { colors: seen(colors, a), widths: weigh(colors), thick: a.feel === 'easy' ? 8.5 : a.feel === 'hard' ? 13.5 : 11, points: BELOW, lifted: loop(frame, open) };
    }
    case 'first': {
      const colors = goalColors(a);
      return { colors, widths: goalWidths(a), thick: 72 / Math.max(2, colors.length), points: HELLO_REST, lifted: HELLO_UP };
    }
    default: return null;
  }
}
