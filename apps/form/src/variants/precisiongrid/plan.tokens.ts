// Measurements for Plan, its editor and the swap and add sheets.
import { C } from './tokens';

/** Above this text size, side-by-side things stack and pictures give way. */
export const ROOMY = 1.35;
export const SETS = {
  /** A dot grows with the weight it stands for; without weight it follows the reps, and stays small. */
  base: 9, perKg: 1.45, bare: 9, perRep: 0.45, most: 52, gap: 9, spread: 86, band: 56, closed: 40, here: 12, stem: 3, reach: 100, add: 48,
  ink: C.ink, stemColor: C.haze, wash: C.mist,
} as const;
export const PLAN = {
  mark: 10, markLeft: 7, figure: 208, figureCompact: 150, figureShare: 0.6, floorRows: 3, floorTall: 40, feet: 9, dialGap: 18, rowGap: 26, footer: 84, slide: 32,
  restFigure: 270, snackFigure: 210, monday: 7, upcoming: 190, upcomingDot: 7, upcomingStem: 96, upcomingTall: 176, upcomingGrow: 1.7, offPitch: 22, risePast: 0.42, markDrop: 7, besideLeast: 130,
  restAcross: 0.86, restFloor: 52, compactShare: 0.72,
} as const;
export const PICK = { figure: 132, figureTall: 118, tile: 116, sheetShare: 0.44 } as const;
