import { p } from './pace.tokens';

/** Measures for the end of a workout: the light that comes up, the figures and the line for each exercise. */
export const r = {
  /** The light after a finished workout, from the top of the screen to the bottom, and how far below it starts. */
  rise: { color: '#eda95c', high: 0.72, quiet: 0.34, from: 0.55, time: 3200 },
  /** The minutes are the largest thing on the page. Two smaller figures stand beside them. */
  figure: { size: 116, short: 92, small: 38, cell: 0.6, tuck: 0.045 },
  roll: { time: 1500, step: 260, wait: 200 },
  line: { thumb: 56, high: 6, gap: 4, wait: 500, reps: 34, least: 260 },
  // The lap of the older finish, still read by SetTrack, recapCalm and recapStrider.
  lap: { share: 0.335, least: 196, most: 300, pitch: 25, fill: 0.62, edge: 12, split: 4 },
  calm: { lane: 20, figure: 0.98, wide: 0.62, sun: 0.78, setting: 0.9, least: 0.3, most: 0.7, feet: 0.94, share: 0.29, low: 168, high: 256 },
  time: { run: 1500, walk: 2100, lane: 900, lanes: 260, beat: 95 },
  color: { shadow: '#193d381f', post: p.color.denim },
} as const;
