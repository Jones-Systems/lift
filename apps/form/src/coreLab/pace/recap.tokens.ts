import { p } from './pace.tokens';

/** Measures for the finish line, its lap and its numbers. */
export const r = {
  lap: {
    /** Share of the screen height, and the least and most the drawing takes. */
    share: 0.335, least: 196, most: 300,
    /** The widest a lane may be, how much of the bend all lanes may fill, and the paper between two lanes. */
    pitch: 25, fill: 0.62, edge: 12, split: 4,
  },
  athlete: { share: 0.82, finish: 0.75, line: 0.58, start: -80 },
  /** The quiet version: one lane and one sun. `least` and `most` keep the athlete clear of the edges. */
  calm: { lane: 20, figure: 0.98, wide: 0.62, sun: 0.78, setting: 0.9, least: 0.3, most: 0.7, feet: 0.94, share: 0.29, low: 168, high: 256 },
  post: { width: 6, tall: 0.44, slant: 20, knob: 14 },
  ribbon: { width: 9 },
  sun: { share: 0.3, top: 0.36 },
  count: { size: 46, small: 36 },
  /** The largest figure, and the width of one character as a share of its size. */
  figure: { size: 48, cell: 0.67, least: 30 },
  disc: 58,
  time: { run: 1500, walk: 2100, lane: 900, lanes: 260, beat: 95 },
  color: { shadow: '#193d381f', post: p.color.denim },
} as const;
