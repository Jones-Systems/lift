/** Sizes and the second series color for the progress and history screens. */
export const g = {
  chart: {
    /** Room for the number above a bar, and for the two lines of words under the baseline. */
    number: 28, ticks: 48, ticksOne: 26, least: 112, most: 224, /** What everything else on the first screen takes. */ others: 526, barMost: 28, barShare: 0.56, barLeast: 10, column: 40,
    axis: 50, corner: 4, gap: 2, stub: 3, drag: 6, below: 28,
  },
  /** Bars that are not the chosen one stay readable and step back. */
  quiet: 0.74,
  time: { grow: 620, step: 34, move: 360 },
  /** Workouts wear the ground's own mark. Snacks wear this one, told apart by color, order and a written legend. */
  snack: { deep: '#62b6c4', leaf: '#3d8794' },
  swatch: 14,
  bar: 10,
  spark: { width: 84, height: 34, dot: 4, line: 2 },
  still: 52,
  day: 60,
  cell: 44,
  mark: { snack: 6 },
  calendar: { least: 38 },
} as const;
