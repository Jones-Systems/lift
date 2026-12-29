/** Measures for the end of a workout: the light that comes up, the figures and the line for each exercise. */
export const r = {
  /** The light after a finished workout, from the top of the screen to the bottom, and how far below it starts. */
  rise: { color: '#eda95c', high: 0.72, quiet: 0.34, from: 0.55, time: 3200 },
  /** The minutes are the largest thing on the page. Two smaller figures stand under them. */
  figure: { size: 116, short: 92, small: 38, cell: 0.6, tuck: 0.045 },
  roll: { time: 1500, step: 260, wait: 200 },
  line: { thumb: 56, high: 6, gap: 4, wait: 700, reps: 30 },
  /** The person beside the numbers: the height of the space as a share of the screen, and where they stand in it. */
  scene: { share: 0.32, least: 214, most: 330, person: 0.88, stand: 0.79 },
} as const;
