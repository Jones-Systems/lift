// Measurements and paints of the score. Everything it draws is a dot or a round-ended stem.
import { C } from './tokens';

export type ScoreSize = 'large' | 'small';
export const SCORE = {
  large: { dot: 16, pitch: 24, stem: 3, now: 22, column: 60, labelGap: 8, lineGap: 20 },
  small: { dot: 9, pitch: 14, stem: 2, now: 13, column: 24, labelGap: 4, lineGap: 12 },
  /** About how wide one letter of a label is, for working out how many exercises fit on a line. */
  letter: 7.9, labelRoom: 10, spread: 1.35,
  /** A set still to do is small and pale next to one that is done, so size says it as well as colour. */
  todo: 0.58, stemGrow: 520,
} as const;
export const SCORE_PAINT = {
  white: { done: C.ink, todo: '#94948C', stem: C.haze, now: C.red, name: C.ink, quiet: C.quiet },
  red: { done: C.white, todo: '#FFB4AB', stem: '#E65A50', now: C.ink, name: C.white, quiet: C.onRedQuiet },
} as const;
