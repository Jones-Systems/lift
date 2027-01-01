// Design values for "Show your sources". One rule runs through all of it: paper is the reader's side (questions,
// answers, plan); pale sage is the research underneath. `FONT_SET` is the single place to swap the lettering.

export type FontSet = Readonly<{ display: string; displayText: string; text: string; strong: string }>;

export const FONT_SETS = {
  /** Newsreader for headings, Atkinson Hyperlegible Next for everything read at small size. */
  journal: { display: 'SourcesNewsreader500', displayText: 'SourcesNewsreader400', text: 'AtkinsonNext400', strong: 'AtkinsonNext600' },
  /** The lettering the rest of the app uses. */
  form: { display: 'Bricolage700', displayText: 'AtkinsonNext400', text: 'AtkinsonNext400', strong: 'AtkinsonNext600' },
} as const satisfies Record<string, FontSet>;

/** Change this one word to change the lettering everywhere in this design. */
export const FONT_SET: FontSet = FONT_SETS.journal;

export type Palette = Readonly<{
  page: string; wash: string; raised: string; pressed: string; ink: string; soft: string; line: string; ring: string;
  accent: string; onAccent: string; accentPressed: string; pick: string; onPick: string; onPickSoft: string; pickPressed: string;
  mark: string; markQuiet: string; ghost: string; notice: string; onNotice: string;
}>;

/** The reader's side. */
export const PAPER: Palette = {
  page: '#FCFBF7', wash: '#EAF3F0', raised: '#F1F0E8', pressed: '#E6E7DD', ink: '#193D38', soft: '#4B655F', line: '#D9DDD3', ring: '#7A918B',
  accent: '#0B6957', onAccent: '#FFFFFF', accentPressed: '#085244', pick: '#163F38', onPick: '#FCFBF7', onPickSoft: '#C6DAD4', pickPressed: '#10332D',
  mark: '#0B6957', markQuiet: '#A9C6BD', ghost: '#DCE4DD', notice: '#FFF3D6', onNotice: '#4A3A12',
};
/** The research side: the same daylight on a pale sage. What has been chosen or logged turns to paper. */
export const DEEP: Palette = {
  page: '#E0ECE6', wash: '#F3F8F4', raised: '#CFE0D8', pressed: '#C5D9CF', ink: '#193D38', soft: '#3C5A53', line: '#B0C8BD', ring: '#5A7A70',
  accent: '#0B6957', onAccent: '#FFFFFF', accentPressed: '#085244', pick: '#FEFDFA', onPick: '#193D38', onPickSoft: '#4B655F', pickPressed: '#E1ECE6',
  mark: '#0B6957', markQuiet: '#4F8576', ghost: '#BBD1C7', notice: '#FFF3D6', onNotice: '#4A3A12',
};
/** One step further down: the page a study is laid out on. */
export const STUDY: Palette = { ...DEEP, page: '#D2E3DA', wash: '#E4EFE9', raised: '#C7DAD0', pressed: '#BAD0C5', line: '#9DB9AD99', ghost: '#AEC8BC' };
/** What falls on a page while another one moves over it. */
export const SHADOW = '#0B2925';

/** "Easier to see" keeps the same family and pushes every quiet tone further from its ground. */
export const EASY: { paper: Partial<Palette>; deep: Partial<Palette> } = {
  paper: { page: '#FFFFFF', ink: '#0C2622', soft: '#2B453F', line: '#9FB0A9', ring: '#3E5A53', accent: '#075042', markQuiet: '#7FA89C', ghost: '#CBD6CF' },
  deep: { page: '#EBF4F0', ink: '#0C2622', soft: '#213F38', line: '#6E8F84', ring: '#3E5A53', accent: '#075042', mark: '#075042', markQuiet: '#3F7466' },
};
export const EASY_SCALE = 1.2;

export type TypeRole = 'hero' | 'title' | 'heading' | 'lead' | 'body' | 'strong' | 'meta' | 'metaStrong' | 'small' | 'tick' | 'mark' | 'figure' | 'figureSmall';
export const TYPE: Record<TypeRole, { size: number; line: number; face: keyof FontSet; track: number; cap: number }> = {
  hero: { size: 40, line: 43, face: 'display', track: -0.7, cap: 1.45 },
  title: { size: 31, line: 35, face: 'display', track: -0.4, cap: 1.5 },
  heading: { size: 23, line: 28, face: 'display', track: -0.2, cap: 1.6 },
  lead: { size: 20, line: 28, face: 'displayText', track: 0, cap: 1.8 },
  body: { size: 17, line: 25, face: 'text', track: 0, cap: 2 },
  strong: { size: 18, line: 24, face: 'strong', track: 0, cap: 2 },
  meta: { size: 16, line: 22, face: 'text', track: 0, cap: 2 },
  metaStrong: { size: 16, line: 22, face: 'strong', track: 0, cap: 2 },
  small: { size: 15, line: 20, face: 'text', track: 0, cap: 2 },
  tick: { size: 17, line: 20, face: 'displayText', track: 0, cap: 1.6 },
  mark: { size: 16, line: 22, face: 'strong', track: 0, cap: 1 },
  figure: { size: 60, line: 62, face: 'display', track: -1.4, cap: 1.3 },
  figureSmall: { size: 34, line: 38, face: 'display', track: -0.6, cap: 1.4 },
};

export const S = { hair: 1, s2: 2, s4: 4, s6: 6, s8: 8, s10: 10, s12: 12, s14: 14, s16: 16, s20: 20, s24: 24, s28: 28, s32: 32, s40: 40, s48: 48, s56: 56, s64: 64, s80: 80 } as const;
export const R = { small: 10, field: 18, block: 24, sheet: 32, full: 999 } as const;
export const SIZE = {
  target: 48, button: 58, gutter: 24, helpDot: 24, radio: 24, radioDot: 10, strip: 60, progress: 3, day: 60, chart: 180, chartShort: 92, bar: 16, bandBar: 44,
  footerFade: 28, shadow: 28, shadowOpacity: 0.28, stroke: 2, setCard: 164, maxWidth: 560, mark: 12, dayNow: 44, art: 300, artSmall: 216, peek: 92, peekSlim: 56, peekLarge: 76, peekFrom: 740, short: 640, moverTall: 104, dayTall: 92, marker: 3, stackGap: 0.9, stackGapSmall: 0.55, pageTilt: 34, perspective: 620, climb: 108, dayBar: 76, sessionRow: 44, level: 116, pause: 150, dimmed: 0.45, touched: 0.8, narrow: 360, peekFigure: 168,
} as const;
/** Milliseconds. `lift` is the signature move: the page rises like a cover and shows the research under it. */
export const TIME = { lift: 480, turn: 360, grow: 1100, open: 280, calm: 160, light: 2200 } as const;
/** The edge a page casts on what lies beneath it while it moves. Gone the moment it is still. */
export const EDGE = { boxShadow: '0px 6px 28px rgba(5, 24, 21, 0.2)' } as const;
/** Where two like results end on a study chart. */
export const LEVEL_AT = '86%' as const;
export const SHADE = 0.16;
