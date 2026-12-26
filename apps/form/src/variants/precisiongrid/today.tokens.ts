// Measurements for Today and for the week line that Today and Plan share.
import { C } from './tokens';

export const WEEK_LINE = {
  /** Dot size is how much that day held: a workout, a snack, or a day off. */
  band: 34, workout: 30, snack: 17, planned: 24, today: 30, rest: 8, here: 14, pitch: 52, edge: 24, gap: 4,
  open: C.ink, off: C.planned, travel: 28,
} as const;
/** Rows of the dot floor, far to near: dots grow and spread as they come toward you. */
export const FLOOR = {
  rows: [{ size: 3, gap: 19 }, { size: 4.5, gap: 25 }, { size: 6, gap: 32 }, { size: 8, gap: 41 }],
  rise: 13, crest: 2, period: 8200, waves: 5, step: 0.42, calm: C.planned, high: C.ink,
} as const;
export const TODAY = {
  start: 124, startCompact: 112, startGrow: 1.45, halo: 108, haloLarge: 0.86, stage: 214, stageCompact: 150, floorTall: 50, figureShare: 0.6, largeFigure: 150,
  captionLift: 10, feet: 9,
  group: { columns: 10, size: 22, small: 0.42, dent: 0.34 },
  snack: { width: 132, height: 128 }, note: 28,
} as const;
