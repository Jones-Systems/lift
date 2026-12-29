// Sizes and times used only by the plan and the workout. Colors, lettering and spacing come from ./tokens.
export const P = {
  /** The figure beside the first exercise, and the stage of an open row. */
  leadHeight: 196, leadFigure: 156, stage: 300, stageSmall: 236,
  day: 46, dayMark: 40, editRow: 64, stepCell: 46, stepCellWide: 58, noteDot: 6, back: 0.44,
  cover: 1, faint: 0.55, dim: 0.75,
} as const;

export const W = {
  marks: 48, markBig: 16, markSmall: 7, stage: 0.38, unitMax: 11, unitMin: 5, columnMax: 44, columnMin: 14, columnRadius: 7, coach: 104,
  tide: 0.62, tideRest: 0.34, hintIcon: 18,
} as const;

/** Milliseconds, unless it says seconds. */
export const TIME = { roll: 260, grow: 380, settle: 520, column: 520, columnStep: 70, count: 1400, breathIn: 4200, breathOut: 5800, rest: 60, restStep: 15 } as const;
