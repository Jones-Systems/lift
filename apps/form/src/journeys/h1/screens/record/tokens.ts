// Steps only the record screens need: how charts are built, and the pictures and cards of the plan.
export const chart = {
  /** Room above the plot for the number, and below it for the dates. */ head: 30, foot: 26, /** Shortest and tallest plot. */ low: 96, high: 216,
  /** Widest bar, and air beside a bar, in months and in weeks. */ bar: 30, gap: 10, lean: 6, /** Seam between two parts of one bar. */ seam: 2, stroke: 3, dot: 14, ring: 3, grid: 1, /** Strip that shows parts of a whole. */ strip: 14,
} as const;
export const plan = { /** One day in the strip. */ day: 104, dayTall: 92, /** Marks that stand for sets. */ step: 9, stepLow: 12, stepHigh: 40, marks: 52, figure: 236, set: 96, choice: 168 } as const;
export const veil = { rest: 0.45, area: 0.16 } as const;
