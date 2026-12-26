import { p } from './pace.tokens';

/** Measures for the finish line, its lap and its numbers. */
export const r = {
  lap: {
    /** Share of the screen height, and the least and most the drawing takes. */
    share: 0.335, least: 196, most: 300,
    /** The widest a lane may be, the part of it that is track, and how much of the bend all lanes may fill. */
    pitch: 13, track: 0.8, fill: 0.6, edge: 12, split: 3,
  },
  athlete: { share: 0.82, finish: 0.75, line: 0.58, start: -80, waitAt: 0.66, waitLine: 0.9 },
  post: { width: 6, tall: 0.44, slant: 20, knob: 14 },
  ribbon: { width: 9 },
  sun: { share: 0.3, top: 0.36 },
  piece: { pill: [15, 6], dot: [8, 8], step: [7, 11] },
  count: { size: 46, small: 36 },
  disc: { sizes: [118, 108, 124], rise: [6, 0, 10], lap: -7, figure: 34 },
  step: { width: 104, height: 66, rise: 5 },
  row: { height: 60, bead: 12 },
  time: { run: 1500, lane: 720, lanes: 620, burst: 1900, first: 820, next: 110, beat: 95 },
  color: { shadow: '#193d381f', post: p.color.denim, discs: [p.color.coralBed, p.color.skyBed, p.color.lilacBed] },
} as const;
