// Sizes and times used only by the plan and the workout. Colors, lettering and spacing come from ./tokens.
export const P = {
  /** The figure beside the first exercise, and the stage of an open row. */
  leadHeight: 196, leadFigure: 156, leadFigureSmall: 126, stage: 292, stageSmall: 236, /** What the cues and their gap take under a figure. */ noFigure: 78, /** Name and figure of an open row. */ rowTop: 390,
  day: 48, dayMark: 40, editRow: 70, editRowTall: 124, stepCell: 46, stepCellWide: 58, noteDot: 6,
  /** The words above the figure, the controls under it, and the rest clock, so the figure keeps its place. */ words: 68, panel: 126, timer: 92,
  cover: 1, faint: 0.55, dim: 0.75,
} as const;

export const W = {
  marks: 48, markBig: 16, markSmall: 7, stage: 0.38, stageLarge: 0.26, unitMax: 11, /** One row of exercises has the whole height to itself. */ unitAlone: 18, unitMin: 6, columnMax: 40, strokeThin: 3, strokeThick: 5, strokeMost: 8, /** The figure uses the air above its head and under its feet. */ stageUp: 44, stageDown: 14,
  tide: 0.62, tideRest: 0.34, hintIcon: 18,
} as const;

/** Milliseconds, unless it says seconds. */
export const TIME = { arrive: 900, roll: 260, /** No scrolling for this long means the page rests. */ scrollRest: 140, grow: 380, settle: 520, column: 520, columnStep: 70, count: 1400, breathIn: 4200, breathOut: 5800, rest: 60, restStep: 15 } as const;
