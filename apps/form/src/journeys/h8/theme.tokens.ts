import type { LetteringName } from './lettering.tokens';

export type Look = 'composed' | 'friendly';

/** Every colour has a job, so a screen can be drawn in either version without knowing which it is. */
export type Palette = {
  /** Page background, a lifted surface on it, and a recessed one. */
  page: string; raised: string; sunk: string; edge: string;
  ink: string; soft: string;
  /** The main button, and text on it. */
  action: string; actionPressed: string; onAction: string;
  /** The one accent. `accent` is for shapes; `accentInk` is safe for text on page/raised/sunk. */
  accent: string; accentInk: string; accentWash: string;
  /** The deep panel (a cloth-bound cover in Composed) and text on it. */
  deep: string; deepHi: string; deepLo: string; onDeep: string; onDeepSoft: string; onDeepAccent: string;
  /** The rest colour, a second deep field. */
  rest: string; restHi: string; restLo: string;
  /** Chart inks, dark to light. All are at least 3:1 on page. */
  chart: string; chart2: string; chart3: string; chartFaint: string;
  /** Exercise figure. */
  skin: string; skinFar: string; hair: string; shirt: string; shirtFar: string; trousers: string; trousersFar: string; shoe: string; metal: string; mat: string;
  scrim: string;
};

export const palettes: Record<Look, Palette> = {
  composed: {
    page: '#F3E5D0', raised: '#FBF2E3', sunk: '#E8D3B6', edge: '#CCAE86',
    ink: '#2B1D13', soft: '#5D4634',
    action: '#4C3122', actionPressed: '#372216', onAction: '#FCF3E2',
    accent: '#B8862F', accentInk: '#65420A', accentWash: '#EBD39C',
    deep: '#4A3022', deepHi: '#6A4833', deepLo: '#2F1D13', onDeep: '#FBF1E0', onDeepSoft: '#E3CFAE', onDeepAccent: '#E2B75F',
    rest: '#454A2F', restHi: '#676C46', restLo: '#2C301D',
    chart: '#4A3022', chart2: '#9A6B1F', chart3: '#636841', chartFaint: '#D3BB92',
    skin: '#A9714A', skinFar: '#8E5C3A', hair: '#2F1D13', shirt: '#F2DDB2', shirtFar: '#D9BE8B', trousers: '#5B603D', trousersFar: '#454A2F', shoe: '#2F1D13', metal: '#3A2A1F', mat: '#C9AC7C',
    scrim: '#1E130BA6',
  },
  friendly: {
    page: '#FCFBF7', raised: '#FFFFFF', sunk: '#F1F4EE', edge: '#CFE0DA',
    ink: '#193D38', soft: '#48655F',
    action: '#0B6957', actionPressed: '#084F42', onAction: '#FFFFFF',
    accent: '#F6C96B', accentInk: '#0B6957', accentWash: '#FFF3D6',
    deep: '#DDF3F5', deepHi: '#EAF8F8', deepLo: '#C9E9EC', onDeep: '#193D38', onDeepSoft: '#355650', onDeepAccent: '#0B6957',
    rest: '#DDF3F5', restHi: '#FFF3D6', restLo: '#C5E8EC',
    chart: '#0B6957', chart2: '#C18413', chart3: '#3F7F96', chartFaint: '#BFDCD3',
    skin: '#DA8C72', skinFar: '#C67A61', hair: '#193D38', shirt: '#F6C96B', shirtFar: '#E3B24D', trousers: '#345E78', trousersFar: '#274B62', shoe: '#193D38', metal: '#193D38', mat: '#BFE3E6',
    scrim: '#0B2A2699',
  },
};

export type Theme = {
  look: Look; composed: boolean; c: Palette; lettering: LetteringName;
  /** Corner radii in CSS order: the spine side is tighter than the open side in Composed. */
  shape: { page: Corners; panel: Corners; small: Corners; button: number; chip: number };
  space: { gutter: number; section: number; block: number; tight: number };
  /** Movement. Composed turns, inks and settles; Friendly springs. Durations in ms. */
  motion: { turn: number; ink: number; settle: number; press: number; stagger: number; curve: readonly [number, number, number, number]; pressScale: number };
  shadow: { raised: string; deep: string; float: string };
};
export type Corners = { borderTopLeftRadius: number; borderTopRightRadius: number; borderBottomRightRadius: number; borderBottomLeftRadius: number };
const corners = (spine: number, open: number): Corners => ({
  borderTopLeftRadius: spine, borderBottomLeftRadius: spine, borderTopRightRadius: open, borderBottomRightRadius: open,
});

export const themes: Record<Look, Omit<Theme, 'lettering'>> = {
  composed: {
    look: 'composed', composed: true, c: palettes.composed,
    shape: { page: corners(4, 30), panel: corners(8, 30), small: corners(6, 18), button: 16, chip: 14 },
    space: { gutter: 24, section: 34, block: 18, tight: 8 },
    motion: { turn: 640, ink: 1100, settle: 520, press: 140, stagger: 90, curve: [0.42, 0.03, 0.18, 1], pressScale: 0.985 },
    shadow: {
      raised: '0 1px 0 #FFF9EC inset, 0 1px 2px #5A3A1A1F, 0 8px 22px #5A3A1A1C',
      deep: '0 1px 0 #FFFFFF1F inset, 0 2px 3px #2B1D1333, 0 14px 30px #2B1D1338',
      float: '0 2px 4px #2B1D1322, 0 12px 34px #2B1D1333',
    },
  },
  friendly: {
    look: 'friendly', composed: false, c: palettes.friendly,
    shape: { page: corners(0, 0), panel: corners(28, 28), small: corners(20, 20), button: 30, chip: 22 },
    space: { gutter: 20, section: 26, block: 14, tight: 6 },
    motion: { turn: 420, ink: 700, settle: 380, press: 110, stagger: 55, curve: [0.2, 0.8, 0.2, 1], pressScale: 0.96 },
    shadow: {
      raised: '0 0 0 1px #193D380D, 0 2px 4px #193D380D, 0 10px 28px #193D3817',
      deep: '0 0 0 1px #193D380D, 0 8px 22px #193D3814',
      float: '0 0 0 1px #193D380F, 0 12px 32px #193D3824',
    },
  },
};

/** Smallest comfortable target, and the tab bar and header heights. */
export const target = 52;
export const bar = { header: 60, tabs: 74, footer: 96 };

/** Styles for the shared parts. Screens keep their own `*.tokens.ts` beside them. */
export const base = {
  fill: { flex: 1 }, row: { flexDirection: 'row', alignItems: 'center' }, between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  center: { alignItems: 'center', justifyContent: 'center' }, shrink: { flexShrink: 1 }, grow: { flexGrow: 1, flexShrink: 1, flexBasis: 0 }, wrap: { flexWrap: 'wrap' },
  cover: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }, clip: { overflow: 'hidden' }, middle: { textAlign: 'center' },
} as const;
export const part = {
  header: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 6, zIndex: 3 },
  brand: { fontSize: 27, lineHeight: 32 },
  round: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  flip: { minHeight: 44, paddingLeft: 12, paddingRight: 15, borderRadius: 22, flexDirection: 'row', alignItems: 'center', gap: 8 },
  button: { minHeight: 58, paddingHorizontal: 22, paddingVertical: 13, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  quiet: { minHeight: 52, paddingHorizontal: 16, paddingVertical: 10 },
  tabs: { flexDirection: 'row', paddingTop: 7, paddingHorizontal: 10, zIndex: 6 },
  tab: { flex: 1, minHeight: 58, alignItems: 'center', justifyContent: 'center', gap: 2, paddingHorizontal: 2 },
  tabMark: { position: 'absolute', top: -7, height: 4, width: 34, borderBottomLeftRadius: 4, borderBottomRightRadius: 4 },
  footer: { paddingTop: 12, paddingBottom: 14, gap: 8 },
  sheetWrap: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, justifyContent: 'flex-end', zIndex: 20 },
  sheet: { borderTopLeftRadius: 30, borderTopRightRadius: 30, paddingTop: 10, paddingBottom: 26, maxHeight: '90%' },
  grip: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, marginBottom: 8 },
  switchTrack: { width: 58, height: 34, borderRadius: 17, padding: 3 }, switchKnob: { width: 28, height: 28, borderRadius: 14 },
  spine: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 26, zIndex: 2 },
  veil: { position: 'absolute', left: 0, right: 0, top: 0, height: 22, zIndex: 2 },
  off: { opacity: 0.45 },
  phone: { maxWidth: 440, maxHeight: 956 },
} as const;
