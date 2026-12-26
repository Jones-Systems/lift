// Sizes and colours that only the workout, rest and finish screens use. Everything else comes from ../tokens.
import { d, light } from '../tokens';

export const w = {
  type: {
    /** Movement names step down on a small phone so a long name keeps its set number beside it. */
    name: { fontSize: 28, lineHeight: 32, letterSpacing: -0.9 },
    nameSmall: { fontSize: 24, lineHeight: 28, letterSpacing: -0.6 },
    value: { fontSize: 34, lineHeight: 40, letterSpacing: -1 },
    valueSmall: { fontSize: 24, lineHeight: 34, letterSpacing: -0.6 },
    stat: { fontSize: 27, lineHeight: 32, letterSpacing: -0.9 },
  },
  /** With more than `open` exercises only the current one shows its set steps, so nothing touches or is cut off. */
  path: { sun: 40, sunSmall: 32, step: 12, stepNow: 16, rise: 9, tightPitch: 14, open: 3 },
  stage: { least: 128, leastSmall: 112, leastLarge: 228, cue: 30, overlap: 30 },
  tile: { width: 104, height: 56 },
  stepper: { side: 52, sideSmall: 46, value: 44 },
  rest: { least: 236, leastLarge: 128, pill: 52, pillWide: 128, figure: 104, figureSmall: 82 },
  help: { art: 52, swap: 146, swapLarge: 212, swapFigure: 108 },
  finish: { least: 188, leastLarge: 132, tallest: 430, overlap: 18 },
  /** The least room the words of a note keep before its button drops to a line of its own. */
  noteWords: 148,
  round: { tile: { borderTopLeftRadius: 18, borderTopRightRadius: 13, borderBottomLeftRadius: 13, borderBottomRightRadius: 20 } },
  /** The card of controls is cut unevenly, like a hill in front of the landscape. */
  hill: { borderTopLeftRadius: 38, borderTopRightRadius: 28 },
} as const;

/** The sun's fan is drawn in the same box as Dawn's studio, with the sun's centre at x, y. */
export const fan = { width: 400, height: 312, x: 200, y: 194, sun: 98, reach: 184 } as const;

/** Paper colours for the water at rest, from dusk to full day. Ink text reads on every one of them. */
export const sea = {
  dayHigh: light.sky, dayLow: light.butter, duskHigh: '#e9c3b4', duskLow: '#fbd9b4',
  far: '#a9d6d8', near: '#c4e6e6', deep: '#8fc6ca', duskWater: '#79a9b8',
  cloud: '#ffffff', cloudShade: '#dcebea', hill: '#f3b98f', hillFar: '#f8d2ae', sand: '#f8e9d2', glint: '#fff6d8',
  bird: '#4f7f7c', sail: '#fffaf0', sailShade: '#e6d6bd',
} as const;

export const rays = [
  [light.ember, light.emberDeep], [light.gold, light.goldDeep], [light.sun, light.sunDeep], [light.horizon, light.emberDeep], [light.gold, light.horizon],
] as const;

export { d, light };
