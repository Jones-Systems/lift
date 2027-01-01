/** Sizes and the second series color for the progress and history screens. */
export const g = {
  chart: {
    /** Room for the number above a bar, and for the two lines of words under the baseline. */
    number: 28, ticks: 48, ticksOne: 26, least: 112, most: 224,
    /** What everything else on the first screen takes. */
    others: 526, barMost: 28, barShare: 0.56, barLeast: 10, column: 36,
    /** Words along the axes grow with the text size up to here. The line below the chart repeats them in full. */
    words: 1.15,
    /** The number above a bar grows a little further, and always fits over its column. */
    top: 1.25,
    /** The width of a digit, the narrow digit 1, a mark and a letter beside the size they are written in. */
    digit: 0.62, one: 0.42, sign: 0.5, letter: 0.72, corner: 4, gap: 2, stub: 3, drag: 6,
  },
  /** Bars that are not the chosen one step back. Solid, so no grid line shows through them. */
  quiet: { main: '#86aea2', snack: '#a9c0ca' },
  time: { grow: 620, step: 34, move: 360, renew: 320 },
  /** How far, and from what strength, changed words come in. */
  renew: { rise: 10, from: 0.35 },
  /** Workouts wear the ground's own mark. Snacks wear this one, told apart by color, order and a written legend. */
  snack: '#6a93a4',
  swatch: 14,
  bar: 10,
  spark: { width: 84, height: 34, dot: 4, line: 2 },
  still: 52,
  day: 60,
  /** One day in the month, tall enough to tap with ease. */
  cell: 48,
  mark: { snack: 6 },
} as const;
