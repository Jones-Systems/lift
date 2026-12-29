// Every visual value of this set. One product in three small shifts: standard is the Form app as it is, refined is calmer
// with a serif for titles, clinical is cooler and shows more at once.
import type { TextStyle } from 'react-native';

const shape = { radius: 24, control: 27, small: 16, gutter: 22 } as const;
export const LOOKS = {
  standard: {
    ...shape, id: 'standard', title: 'Bricolage700', titleTrack: -0.4, titleScale: 1,
    paper: '#fcfbf7', panel: '#ffffff', mist: '#e4ecee', faint: '#f1f4f2', ink: '#193d38', soft: '#48625d', accent: '#0b6957', pale: '#dbe9e3', onAccent: '#ffffff', line: '#cfdad8', sand: '#f3ecdd', gone: '#5c6c69',
  },
  refined: {
    ...shape, gutter: 26, id: 'refined', title: 'Newsreader500', titleTrack: -0.3, titleScale: 1.08,
    paper: '#faf8f2', panel: '#fffdf8', mist: '#eeebe1', faint: '#f4f1e8', ink: '#28382f', soft: '#5a665e', accent: '#23493f', pale: '#e2e8dd', onAccent: '#fffdf8', line: '#d8d3c5', sand: '#f2e9d7', gone: '#646b65',
  },
  clinical: {
    ...shape, radius: 20, control: 16, small: 12, gutter: 18, id: 'clinical', title: 'AtkinsonNext700', titleTrack: -0.5, titleScale: 0.94,
    paper: '#f5f8fa', panel: '#ffffff', mist: '#e3ebf0', faint: '#edf2f5', ink: '#1b2f3e', soft: '#4b6172', accent: '#1d5c86', pale: '#d6e6f1', onAccent: '#ffffff', line: '#c6d3dc', sand: '#f2eee2', gone: '#5b6b76',
  },
} as const;
export type LookId = keyof typeof LOOKS;
export type Look = (typeof LOOKS)[LookId];
export type Ink = 'ink' | 'soft' | 'accent' | 'onAccent' | 'gone';

const regular = 'AtkinsonNext400', strong = 'AtkinsonNext600', bold = 'AtkinsonNext700';
export type Role = 'tab' | 'title' | 'head' | 'lead' | 'body' | 'strong' | 'small' | 'smallStrong' | 'number' | 'figure' | 'mark' | 'say';
/** `cap` is how far a role grows with larger text. Marks sit seven or more abreast, so they grow least; the same words stand full size elsewhere. */
export const TYPE: Record<Role, { style: TextStyle & { fontSize: number; lineHeight: number }; cap: number; display?: boolean }> = {
  title: { style: { fontSize: 32, lineHeight: 37 }, cap: 1.35, display: true },
  head: { style: { fontSize: 24, lineHeight: 29 }, cap: 1.4, display: true },
  say: { style: { fontSize: 31, lineHeight: 45 }, cap: 1.3, display: true },
  lead: { style: { fontFamily: strong, fontSize: 19, lineHeight: 25 }, cap: 1.7 },
  body: { style: { fontFamily: regular, fontSize: 17, lineHeight: 24 }, cap: 2.2 },
  strong: { style: { fontFamily: strong, fontSize: 17, lineHeight: 23 }, cap: 1.7 },
  small: { style: { fontFamily: regular, fontSize: 16, lineHeight: 21 }, cap: 2.2 },
  smallStrong: { style: { fontFamily: strong, fontSize: 16, lineHeight: 21 }, cap: 1.7 },
  number: { style: { fontFamily: bold, fontSize: 44, lineHeight: 48, letterSpacing: -1, fontVariant: ['tabular-nums'] }, cap: 1.25 },
  figure: { style: { fontFamily: strong, fontSize: 22, lineHeight: 27, fontVariant: ['tabular-nums'] }, cap: 1.4 },
  tab: { style: { fontFamily: strong, fontSize: 16, lineHeight: 20 }, cap: 1.06 },
  mark: { style: { fontFamily: strong, fontSize: 16, lineHeight: 20 }, cap: 1.15 },
};

export const S = {
  listGap: 12, totalGap: 8, laneName: 54, lane: 48, shortLane: 40,
  top: 59, bottom: 26, topSmall: 20, bottomSmall: 10, tall: 780, maxWidth: 440, target: 44, button: 54, row: 56, tab: 54, icon: 20, iconTab: 23, iconStroke: 2, hair: 1, moveMs: 360, inMs: 260, rise: 10, pressed: 0.62, big: 1.35, track: 14,
} as const;
export const clear = '#ffffff00';

/** Styles that are not a plain box: a page's soft shadow, lanes and marks, rows that scroll sideways. */
export const css = {
  faded: { opacity: 0.35 }, dayMin: { minWidth: 46 },
  leaf: { shadowOpacity: 0.07, shadowRadius: 14, shadowOffset: { width: 0, height: 5 } },
  lane: { position: 'absolute', left: 0, right: 0, height: 2 }, column: { position: 'absolute', top: 3, bottom: 3 }, onLane: { paddingHorizontal: 4 }, mark: { borderRadius: 7 },
  card: { padding: 18, gap: 10 }, cards: { gap: 12 }, side: { gap: 8 }, over: { position: 'absolute', left: 0, right: 0 },
} as const;
