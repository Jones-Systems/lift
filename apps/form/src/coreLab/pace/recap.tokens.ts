import { p } from './pace.tokens';

/** Measures for the end of a workout: the light that comes up, the figures and the line for each exercise. */
export const r = {
  /** The light after a finished workout, from the top of the screen to the bottom, and how far below it starts. */
  rise: { color: '#eda95c', high: 0.72, from: 0.55, time: 3200 },
  /** The minutes are the largest thing on the page. Two smaller figures stand under them. `tuck` brings the edge of the first figure, or of a narrow 1, to the words below. */
  figure: { size: 116, short: 92, small: 38, cell: 0.6, tuck: 0.045, tuckOne: 0.115 },
  /** Counting up: the share it starts from, how long it takes, how much longer each next number takes, and how often it changes. */
  count: { from: 0.4, time: 1100, step: 250, tick: 45 },
  /** The exercise colours for thin lines on a light page. Each stands out from the warmest light at three to one. */
  marks: { ...p.color, ochre: '#8a5d10', clay: '#99492a', teal: '#2c6972', moss: '#566930', slate: '#525d84' },
  line: { thumb: 56, thumbRoomy: 112, high: 6, gap: 4, wait: 250, reps: 30 },
  /** The person beside the numbers: the height of the space as a share of the screen, and where they stand in it. */
  scene: { share: 0.32, least: 214, most: 330, shareRoomy: 0.41, mostRoomy: 420, person: 0.88, stand: 0.79 },
} as const;
