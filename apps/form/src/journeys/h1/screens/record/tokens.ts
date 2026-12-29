// Steps only the record screens need: how charts are built, and the pictures and cards of the plan.
export const chart = {
  /** Room above the plot for the number, and below it for the dates. */ head: 30, foot: 26, /** Shortest and tallest plot, and what the rest of the first screen needs, with usual and with large text. */ low: 104, high: 216, rest: 600, restLarge: 660,
  /** Widest bar, and air beside a bar, in months and in weeks. */ bar: 30, gap: 10, lean: 6, /** Seam between two parts of one bar. */ seam: 2, stroke: 3, dot: 14, ring: 3, grid: 1, /** Strip that shows parts of a whole. */ strip: 14,
} as const;
export const plan = { /** One day in the strip. */ day: 104, dayTall: 92, /** Marks that stand for sets. */ step: 9, stepLow: 12, stepHigh: 40, marks: 52, figure: 236, figureShort: 176, /** The first exercise of a closed plan. */ lead: 104, leadTall: 116, /** An added exercise starts here. */ newRest: 90, newSets: [10, 10, 10], set: 96, choice: 168 } as const;
/** The big number where seven digits have to share a row with another one. */
export const count = { fontSize: 48, lineHeight: 52 } as const;
export const veil = { rest: 0.45, area: 0.16 } as const;
