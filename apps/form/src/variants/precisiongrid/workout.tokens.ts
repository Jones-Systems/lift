// Measurements, colours and movement of the workout itself: the track, the dials, rest, pause and the red that grows
// from one dot to the whole phone and back.
import { C, M } from './tokens';

export const W = {
  /** Above this text size, side-by-side things stack and pictures give way. */
  bigText: 1.35,
  bar: 48, round: 48, gutterSmall: 16,
  track: {
    height: 54, mark: 28, markNow: 38, dot: 7, dotNow: 12, here: 18, markSmall: 26, markNowSmall: 34, dotSmall: 6, dotNowSmall: 10, hereSmall: 15,
    /** Room between things, as shares of what is left over: after a mark, between sets, before the next mark. */
    afterMark: 1, betweenSets: 0.9, beforeMark: 1.9, gapMin: 3, gapMax: 15,
  },
  stem: { column: 78, pitch: 64, line: 3, smallest: 30, largest: 46, red: 46 },
  stage: { least: 128, leastBigText: 170, floorPitch: 17, floorRows: 2, floorRowGap: 12, floorDot: 5, floorSwell: 1.5, floorReach: 15 },
  dial: {
    slots: 20, sweep: 214, dot: 10, rest: 0.46, lead: 1.45, gap: 14, step: 18, number: { fontSize: 66, lineHeight: 66, letterSpacing: -3 },
    numberSmall: { fontSize: 50, lineHeight: 52, letterSpacing: -2 }, numberDrop: 0.3, button: 52, buttonSmall: 48, buttonDrop: 0.86, tick: 9, repeat: 95, hold: 380,
  },
  log: 66, footer: 58,
  ready: { start: 128, startSmall: 104, figure: 214, figureSmall: 132, upright: 312, uprightSmall: 176, uprightWide: 216 },
  rest: {
    columns: 10, most: 90, dotShare: 0.8, spent: 0.17, shallow: 0.6, lag: 0.16, step: 16, shrink: 420,
    number: { fontSize: 148, lineHeight: 128, letterSpacing: -8 }, numberSmall: { fontSize: 96, lineHeight: 84, letterSpacing: -5 },
    quarter: 60, quarterSmall: 52, peek: 124, peekSmall: 84, peekWide: 1.2, leastField: 120,
  },
  pause: { figure: 290, figureSmall: 150, figureHelp: 176, figureWide: 0.78, figureOff: 0.1, words: 232, bullet: 10 },
  flood: 460, gather: 560,
} as const;

/** The same parts on white and on red. */
export const TONE = {
  white: {
    ink: C.ink, quiet: C.quiet, fill: C.mist, onFill: C.ink, here: C.red, onHere: C.white, done: C.ink, onDone: C.white, todo: C.haze, onTodo: C.quiet, step: C.planned, stem: C.haze,
  },
  red: {
    ink: C.white, quiet: C.onRedQuiet, fill: C.redDeep, onFill: C.white, here: C.ink, onHere: C.white, done: C.white, onDone: C.redDeep, todo: C.redDeep, onTodo: C.white, step: '#F2857B', stem: C.redDeep,
  },
} as const;
export type Tone = keyof typeof TONE;
export const BREATH = M.breath;
