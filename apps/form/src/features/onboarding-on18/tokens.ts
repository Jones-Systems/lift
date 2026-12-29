// The working body: one place for its colours, lettering, sizes and pace. Two looks share every screen: `gallery`, a
// deep quiet wall with a lit figure, and `clear`, a paper wall with larger words, stronger edges and bigger targets.
import type { StageLook, StageWall } from './figure/stageProps';

/** Lettering in one setting. Swap `voice` to `composed` (Bricolage) and every heading follows; nothing else changes. */
export const lettering = {
  literata: { title: 'On18Literata', titleTracking: -0.3 },
  composed: { title: 'Bricolage700', titleTracking: -0.4 },
} as const;
export const voice: keyof typeof lettering = 'literata';
export const face = {
  title: lettering[voice].title, body: 'AtkinsonNext400', strong: 'AtkinsonNext600', bold: 'AtkinsonNext700',
} as const;

export type Palette = Readonly<{
  wall: string; wallClear: string; ink: string; soft: string; action: string; onAction: string; quiet: string; quietOn: string; edge: string;
  lit: string; litText: string; onLit: string; help: string; onHelp: string; sheet: string; sheetSoft: string; veil: string; track: string; pressed: string; focus: string;
}>;
export const palette: Record<StageLook, Palette> = {
  gallery: {
    wall: '#17342f', wallClear: 'rgba(23,52,47,0)', ink: '#fcf8ee', soft: '#cfddd6', action: '#fcf8ee', onAction: '#14302b', quiet: 'rgba(221,243,245,0.09)', quietOn: 'rgba(255,243,214,0.17)', edge: 'rgba(221,243,245,0.52)',
    lit: '#eda850', litText: '#ffcf8c', onLit: '#1d2a20', help: '#ddf3f5', onHelp: '#17342f', sheet: '#0f2723', sheetSoft: '#1b3a35', veil: 'rgba(6,18,16,0.58)', track: 'rgba(221,243,245,0.22)', pressed: 'rgba(221,243,245,0.16)', focus: '#fff3d6',
  },
  clear: {
    wall: '#fcfbf7', wallClear: 'rgba(252,251,247,0)', ink: '#12302b', soft: '#39544e', action: '#0b6957', onAction: '#ffffff', quiet: '#f1efe6', quietOn: '#fff3d6', edge: '#5f7a73',
    lit: '#b4571a', litText: '#8f420f', onLit: '#ffffff', help: '#2c7384', onHelp: '#ffffff', sheet: '#ffffff', sheetSoft: '#f1efe6', veil: 'rgba(18,48,43,0.46)', track: '#c9d3cc', pressed: '#e6e3d6', focus: '#0b6957',
  },
};

/** The dark look follows the light on the wall: sheets and fills take the tone of the chapter they open in. */
export const chapter: Record<StageWall, Partial<Palette>> = {
  green: {},
  sea: { wall: '#16333d', sheet: '#0e252d', sheetSoft: '#1a3843', veil: 'rgba(6,16,20,0.58)' },
  dusk: { wall: '#3a2920', sheet: '#271a15', sheetSoft: '#3d2b23', veil: 'rgba(20,12,9,0.58)', soft: '#e3d8c8', quiet: 'rgba(255,243,226,0.09)', edge: 'rgba(255,243,226,0.52)', track: 'rgba(255,243,226,0.22)', pressed: 'rgba(255,243,226,0.16)' },
};

type Role = Readonly<{ size: number; line: number; font: keyof typeof face; /** Largest growth, so a heading never fills a phone. */ cap: number }>;
export const type = {
  hero: { size: 38, line: 43, font: 'title', cap: 1.35 },
  title: { size: 28, line: 34, font: 'title', cap: 1.4 },
  heading: { size: 21, line: 27, font: 'title', cap: 1.6 },
  option: { size: 18, line: 23, font: 'strong', cap: 2 },
  body: { size: 17, line: 24, font: 'body', cap: 2 },
  strong: { size: 17, line: 24, font: 'strong', cap: 2 },
  small: { size: 15, line: 21, font: 'body', cap: 2 },
  smallStrong: { size: 15, line: 21, font: 'strong', cap: 2 },
  figure: { size: 32, line: 36, font: 'title', cap: 1.5 },
} as const satisfies Record<string, Role>;
export type TypeRole = keyof typeof type;
/** How much larger every word is in the look that is easier to see. */
export const clearScale = 1.14;

export const space = { none: 0, hair: 2, xs: 4, s: 8, m: 12, l: 16, xl: 20, xxl: 28, huge: 40 } as const;
export const size = {
  target: 48, option: 52, action: 56, help: 26, mark: 22, markInner: 10, day: 44, radius: 18, pill: 30, sheetRadius: 28, line: 1, edge: 2, progress: 3,
  header: 56, glyph: 20, glyphSmall: 16, set: 76, stop: 18, fade: 28, full: '100%', half: '50%', chart: 12, chartMark: 22, knob: 26, grip: 40, gripLine: 4, titleBox: 84,
} as const;
export const see = { off: 0, dim: 0.55, disabled: 0.45, from: 0.25, on: 1 } as const;

/** The pace. Words travel with the camera: it goes round the body, they come from the side it is heading for. */
export const pace = { turn: 420, light: 300, reply: 220, sheet: 300, finish: 850, repeat: 110, calm: 120, travel: 34, rise: 10 } as const;

/** How words that go on below the edge fade. */
export const fadeOut = 'linear-gradient(to bottom, #000 calc(100% - 24px), transparent)';

/** Share of the screen the words may use under the figure, and the smallest height the body keeps. */
export const layout = { side: 0.56, words: 0.56, wordsLarge: 0.76, bodyMin: 176, footer: 88, reply: 92, smallWidth: 340, sheetMax: 0.86, sheetLarge: 0.96, tall: 760, short: 700 } as const;
