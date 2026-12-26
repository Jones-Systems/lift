// Dawn's own scale. Every size, curve and colour the updated Dawn screens use comes from here
// or from the shared edition tokens, so a screen file never carries a loose number.
import { tokens as v3 } from '../../../features/shared/editions.tokens';

export const d = {
  gap: { hair: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28, page: 20, pageNarrow: 16 },
  type: {
    /** Only for a licence line that must stand beside a picture. */
    credit: { fontSize: 11, lineHeight: 14 },
    small: { fontSize: 15, lineHeight: 20 },
    body: { fontSize: 17, lineHeight: 23 },
    strong: { fontSize: 17, lineHeight: 23 },
    lead: { fontSize: 19, lineHeight: 26 },
    title: { fontSize: 22, lineHeight: 27, letterSpacing: -0.5 },
    big: { fontSize: 32, lineHeight: 36, letterSpacing: -1.1 },
    huge: { fontSize: 44, lineHeight: 48, letterSpacing: -1.6 },
    clock: { fontSize: 58, lineHeight: 64, letterSpacing: -2 },
  },
  touch: 48,
  round: { sm: 12, md: 18, lg: 26, xl: 34, full: 999 },
  /** Uneven paper corners. Dawn cards are cut by hand, so no two neighbours share one outline. */
  cut: {
    a: { borderTopLeftRadius: 30, borderTopRightRadius: 22, borderBottomLeftRadius: 22, borderBottomRightRadius: 34 },
    b: { borderTopLeftRadius: 22, borderTopRightRadius: 34, borderBottomLeftRadius: 30, borderBottomRightRadius: 22 },
    c: { borderTopLeftRadius: 34, borderTopRightRadius: 26, borderBottomLeftRadius: 26, borderBottomRightRadius: 22 },
  },
  tabs: { height: 66, sun: 58, rise: 15 },
  sheet: { tallest: '96%' },
  today: {
    name: { fontSize: 38, lineHeight: 42, letterSpacing: -1.4 },
    /** One day of the week strip, and how far its ends dip below its middle. */
    short: 640, day: 42, dayLetter: 20, arc: 20, badge: 17, snack: 11,
    /** The hero gives its height back to whatever must stay above the tab bar. */
    hero: { least: 132, large: 184, largeShare: 0.3, rest: 500, restSmall: 302, wide: 0.73 },
    /** Narrower than this, a greeting in large words would push Start off the first screen. */
    greeting: 480,
    figure: 70, hill: 78, chip: 104, face: 32, card: 222, cardArt: 104, porthole: 88, bleed: 36, sheetArt: 190, sheetArtSmall: 136,
  },
  schedule: { sky: 196, sun: 46, step: 16, dip: 24, peek: 31, lift: 18, words: 62, length: 86, lengths: { 10: 44, 20: 62, 35: 82 }, day: 40, row: 50 },
  /** The next seven days under one arc, and the choices below it. */
  move: { sky: 172, crest: 42, dip: 18, sun: 48, other: 12, hill: 76, mark: 26, quarter: 68, half: 130, time: 104 },
  snack: { sun: 0.9, figure: 0.92, least: 96, tall: 700, clock: { fontSize: 76, lineHeight: 82, letterSpacing: -3 } },
  solid: 1,
  settings: { sun: 32, day: 32, tile: 104, badge: 40 },
  progress: {
    /** The bar chart: room for the number above a bar, the two lines under the horizon, and its spare height below the water. */
    number: 24, ticks: 44, shore: 30, plotLeast: 118, plotTight: 96, plotMost: 232, plotShare: 0.34, plotBase: 64, barLeast: 9, barShare: 0.62, barMost: 46, column: 40,
    sun: 66, pebble: 9, figure: 44, pill: 54, swatch: 18, values: 78, ridge: 214, ridgeFoot: 82, dot: 15, crest: 30, ridgeLabel: 84,
    /** This week above the water, last week mirrored below it. */
    glint: 50, news: 296, newsArt: 96, waiting: 236,
  },
  history: { sunrise: { width: 128, narrow: 104, large: 180 }, figure: 52, figureNarrow: 40, bite: 32, set: 64, biteLeast: 148 },
  coach: { figure: 176, art: 150, artShort: 104, wide: '88%' },
  plan: {
    hero: 236, heroShort: 214, horizon: 58, sun: 214, sunNarrow: 156, counts: 180, woman: 0.75, name: '60%',
    spot: 66, spotSmall: 52, stage: 184, step: 26, controls: 114, window: { width: 100, height: 122, sun: 104 }, day: 172, dayFigure: 48, dayGround: 58,
    pick: 92, pickSmall: 60, ready: 296, readyLeast: 76, listFigure: 58, listSmall: 46, shore: 40, gone: 96, dock: 132, short: 620, fade: 28, off: 0.35,
    /** How far a leaf of paper is folded away, in degrees, and the distance it is seen from. */
    fold: 90, far: 1500, turn: 78,
  },
} as const;

/** Warm light, cool water. Text always uses the theme's ink, muted or action on top of these. */
export const light = {
  ...v3.dawnArt,
  cream: '#fff8e6', butter: '#ffefc4', peach: '#ffe3cd', blush: '#fbd0b4', coral: '#e2764f',
  sky: '#dff1f0', foam: '#eef8f6', leaf: '#cfe6dc', dusk: '#f6e2d6', night: '#1f4a52', nightDeep: '#143a43',
  shadow: 'rgba(120, 82, 34, 0.14)',
} as const;
