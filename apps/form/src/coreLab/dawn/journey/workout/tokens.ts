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
  path: { sun: 40, sunSmall: 32, step: 12, stepNow: 16, rise: 9, height: 62, compact: 46, pitch: 22, tightPitch: 13 },
  stage: { least: 128, leastSmall: 112, cue: 30, overlap: 30 },
  tile: { width: 104, height: 56 },
  stepper: { side: 52, sideSmall: 46, value: 44 },
  rest: { least: 236, pill: 52, pillWide: 128, figure: 104, figureSmall: 82 },
  help: { art: 52, swap: 146, swapFigure: 108 },
  finish: { least: 188, tallest: 430, overlap: 18 },
  round: { chip: 20, tile: { borderTopLeftRadius: 18, borderTopRightRadius: 13, borderBottomLeftRadius: 13, borderBottomRightRadius: 20 } },
  /** The card of controls is cut unevenly, like a hill in front of the landscape. */
  hill: { borderTopLeftRadius: 38, borderTopRightRadius: 28 },
  tilt: '-1.2deg',
} as const;

/** The sun's fan is drawn in the same box as Dawn's studio, with the sun's centre at x, y. */
export const fan = { width: 400, height: 312, x: 200, y: 194, sun: 98, reach: 184 } as const;

/** Paper colours for the water at rest, from dusk to full day. Ink text reads on every one of them. */
export const sea = {
  dayHigh: light.sky, dayLow: light.butter, duskHigh: '#e9c3b4', duskLow: '#fbd9b4',
  far: '#a9d6d8', near: '#c4e6e6', deep: '#8fc6ca', duskWater: '#79a9b8',
  cloud: '#ffffff', cloudShade: '#dcebea', hill: '#f3b98f', hillFar: '#f8d2ae', sand: '#f8e9d2', glint: '#fff6d8',
  bird: '#24524c', boat: '#fffaf0', boatShade: '#ecd3b2', boatHull: light.coral,
} as const;

export const petals = [
  [light.ember, light.emberDeep], [light.gold, light.goldDeep], [light.sun, light.sunDeep], [light.horizon, light.emberDeep], [light.gold, light.horizon],
] as const;
export const flecks = [light.ember, light.gold, light.mat, light.sun, light.coral, light.water] as const;

export { d, light };
