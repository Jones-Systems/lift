// Dawn's own scale. Every size, curve and colour the updated Dawn screens use comes from here
// or from the shared edition tokens, so a screen file never carries a loose number.
import { tokens as v3 } from '../../../features/shared/editions.tokens';

export const d = {
  gap: { hair: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28, page: 20, pageNarrow: 16, wide: 40 },
  type: {
    /** Only for a licence line that must stand beside a picture. */
    credit: { fontSize: 13, lineHeight: 17 },
    small: { fontSize: 15, lineHeight: 20 },
    body: { fontSize: 17, lineHeight: 24 },
    strong: { fontSize: 17, lineHeight: 24 },
    lead: { fontSize: 19, lineHeight: 27 },
    title: { fontSize: 21, lineHeight: 27, letterSpacing: -0.2 },
    big: { fontSize: 29, lineHeight: 34, letterSpacing: -0.6 },
    huge: { fontSize: 40, lineHeight: 44, letterSpacing: -1.1 },
    clock: { fontSize: 72, lineHeight: 78, letterSpacing: -2.6 },
  },
  touch: 48,
  round: { xs: 3, sm: 10, md: 16, lg: 20, xl: 28, full: 999 },
  /** Legacy name from the first round. Every panel now shares one calm corner. */
  cut: {
    a: { borderRadius: 20 }, b: { borderRadius: 20 }, c: { borderRadius: 20 },
  },
  tabs: { lift: 1, height: 64, pill: 56, pillTall: 32 },
  /** Exercises as numbered marks, with their sets as short bars between them. */
  track: { mark: 32, markSmall: 28, bar: 6, barLeast: 9, barMost: 30, tall: 48, open: 5 },
  icon: { button: 23, inline: 20, row: 22 },
  welcome: { person: 0.4, small: 0.28 },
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

/**
 * The color behind the app follows the day's training. It starts as a deep, cool teal and warms with every set that is
 * logged, through moss to bronze. Each stop is one full-screen tone, a little lighter where the light comes from.
 */
export const field = {
  cool: { light: '#2a5257', mid: '#1f4046', deep: '#17333a' },
  half: { light: '#4a5336', mid: '#3d462c', deep: '#313a26' },
  warm: { light: '#6b4b2a', mid: '#583d24', deep: '#432e1c' },
} as const;

export type Ground = {
  name: 'deep' | 'leaf';
  ink: string; muted: string; line: string;
  /** A quiet surface that groups things, and one step stronger for whatever is chosen or current. */
  panel: string; panelOn: string;
  action: string; onAction: string; soft: string; onSoft: string;
  /** Words that need a second color, and the same color as a filled mark. */
  accent: string; mark: string; onMark: string;
  /** The empty part of a bar or a ring. */
  track: string;
};
export const grounds: Record<Ground['name'], Ground> = {
  /** On the full-screen color. */
  deep: {
    name: 'deep', ink: '#f7f3ea', muted: '#d3d8ce', line: 'rgba(247, 243, 234, 0.18)', panel: 'rgba(247, 243, 234, 0.09)', panelOn: 'rgba(247, 243, 234, 0.17)',
    action: '#f3dcb3', onAction: '#1c2c2d', soft: 'rgba(247, 243, 234, 0.15)', onSoft: '#f7f3ea', accent: '#f0c98a', mark: '#e6b468', onMark: '#1c2c2d', track: 'rgba(247, 243, 234, 0.24)',
  },
  /** On the light surface that holds lists, charts and forms. */
  leaf: {
    name: 'leaf', ink: '#1c2c2d', muted: '#515f5d', line: '#d8dcd4', panel: '#ffffff', panelOn: '#dfe8e4',
    action: '#1f4a50', onAction: '#ffffff', soft: '#e1e7e1', onSoft: '#1f4a50', accent: '#84571b', mark: '#bd8434', onMark: '#ffffff', track: '#d9ded6',
  },
};
export const leaf = { back: '#f1f2ee' } as const;
/** The same colors for screens this design shares with others. */
export const shared = {
  paper: leaf.back, card: grounds.leaf.panel, ink: grounds.leaf.ink, muted: grounds.leaf.muted, line: grounds.leaf.line, action: grounds.leaf.action,
  onAction: grounds.leaf.onAction, soft: grounds.leaf.soft, accent: grounds.leaf.accent, radius: 20,
  display: 'SchibstedGrotesk_600SemiBold', body: 'SchibstedGrotesk_400Regular', bold: 'SchibstedGrotesk_600SemiBold',
} as const;
export const face = { regular: 'SchibstedGrotesk_400Regular', medium: 'SchibstedGrotesk_500Medium', strong: 'SchibstedGrotesk_600SemiBold' } as const;
export const shade = { soft: 'rgba(24, 38, 38, 0.10)', scrim: 'rgba(14, 26, 28, 0.62)' } as const;

/** Legacy colors from the first round. Nothing new may use them. */
export const light = {
  ...v3.dawnArt,
  cream: '#fff8e6', butter: '#ffefc4', peach: '#ffe3cd', blush: '#fbd0b4', coral: '#e2764f',
  sky: '#dff1f0', foam: '#eef8f6', leaf: '#cfe6dc', dusk: '#f6e2d6', night: '#1f4a52', nightDeep: '#143a43',
  shadow: 'rgba(120, 82, 34, 0.14)',
} as const;
