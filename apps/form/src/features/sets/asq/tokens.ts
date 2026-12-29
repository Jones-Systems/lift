// Every visual value of the health-questions set, in three styles. Screens name these; they never carry raw values.

export type StyleId = 'standard' | 'refined' | 'clinical';
/** The only spaces and sizes a screen may use, in points. A type keeps them to this list. */
export type Step = 0 | 1 | 2 | 3 | 4 | 6 | 8 | 10 | 12 | 14 | 16 | 18 | 20 | 22 | 24 | 26 | 28 | 32 | 36 | 40 | 44 | 48 | 52 | 54 | 56 | 58 | 60 | 64 | 72 | 80 | 88 | 96 | 104 | 120 | 132 | 148 | 160 | 180 | 200 | 220 | 240 | 260 | 280 | 300 | 340 | 380 | 420 | 999;

export type ColorName = 'paper' | 'panel' | 'tint' | 'tintDeep' | 'ink' | 'soft' | 'line' | 'accent' | 'onAccent' | 'accentSoft' | /** One calm, light full-screen color for a single moment. */ 'wash' | 'care' | 'careSoft' | 'clear' | 'stop' | 'onStop' | 'stopWash';
export type Kind = 'display' | 'title' | 'head' | 'lead' | 'body' | 'strong' | 'button' | 'small' | 'smallStrong' | 'tab' | 'num';
type Face = { family: string; size: number; line: number; track: number; /** How far this kind grows with the reader's text size. */ most: number };
export type Look = { id: StyleId; color: Record<ColorName, string>; type: Record<Kind, Face>; radius: { button: Step; panel: Step; chip: Step }; button: Step };

/** The emergency page looks the same in all ten versions, on purpose. */
const STOP = { stop: '#8f2a17', onStop: '#ffffff', stopWash: '#fbeee8' } as const;
const face = (family: string, size: number, line: number, most: number, track = 0): Face => ({ family, size, line, track, most });
const text = (body: number, line: number) => ({
  lead: face('AtkinsonNext400', body + 3, line + 4, 2),
  body: face('AtkinsonNext400', body, line, 2.35),
  strong: face('AtkinsonNext600', body, line, 2.35),
  button: face('AtkinsonNext600', body + 1, line, 1.8),
  small: face('AtkinsonNext400', 16, 22, 2.35),
  smallStrong: face('AtkinsonNext600', 16, 22, 2.35),
  tab: face('AtkinsonNext600', 13, 16, 1.3),
});

export const LOOKS: Record<StyleId, Look> = {
  standard: {
    id: 'standard',
    color: {
      paper: '#fcfbf7', panel: '#ffffff', tint: '#e4ecee', tintDeep: '#d3dfe1', ink: '#193d38', soft: '#4c6661', line: '#d9e1df',
      accent: '#0b6957', onAccent: '#ffffff', accentSoft: '#dcebe5', wash: '#dfeae7',
      care: '#8a4a12', careSoft: '#f6ebdc', clear: '#ffffff00', ...STOP,
    },
    type: {
      display: face('Bricolage700', 40, 44, 1.35, -0.6), title: face('Bricolage700', 32, 36, 1.45, -0.4), head: face('AtkinsonNext700', 20, 26, 1.8), num: face('Bricolage700', 34, 38, 1.35, -0.4),
      ...text(17, 24),
    },
    radius: { button: 28, panel: 24, chip: 22 }, button: 56,
  },
  refined: {
    id: 'refined',
    color: {
      paper: '#fbf8f1', panel: '#fffefb', tint: '#ede9df', tintDeep: '#e0dacb', ink: '#24363a', soft: '#5a6766', line: '#e3ddd0',
      accent: '#21505a', onAccent: '#ffffff', accentSoft: '#e0e8e6', wash: '#ebe6da',
      care: '#83480f', careSoft: '#f6ead9', clear: '#ffffff00', ...STOP,
    },
    type: {
      display: face('Newsreader500', 42, 46, 1.35, -0.7), title: face('Newsreader500', 34, 40, 1.45, -0.4), head: face('Newsreader500', 24, 31, 1.7, -0.1), num: face('Newsreader500', 38, 42, 1.35, -0.4),
      ...text(18, 27),
    },
    radius: { button: 28, panel: 24, chip: 22 }, button: 58,
  },
  clinical: {
    id: 'clinical',
    color: {
      paper: '#f4f7fa', panel: '#ffffff', tint: '#e2eaf1', tintDeep: '#cddae5', ink: '#22344a', soft: '#51647a', line: '#d5dfe8',
      accent: '#2b6593', onAccent: '#ffffff', accentSoft: '#dbe8f2', wash: '#dde8f1',
      care: '#8a4b10', careSoft: '#f5ebde', clear: '#ffffff00', ...STOP,
    },
    type: {
      display: face('SchibstedGrotesk_700Bold', 38, 42, 1.35, -1), title: face('SchibstedGrotesk_700Bold', 27, 32, 1.45, -0.6), head: face('SchibstedGrotesk_600SemiBold', 19, 25, 1.8, -0.2), num: face('SchibstedGrotesk_600SemiBold', 32, 36, 1.35, -0.8),
      ...text(16, 23),
    },
    radius: { button: 26, panel: 22, chip: 20 }, button: 54,
  },
};

/** The serif only the refined style uses. */
export const SERIF = 'Newsreader500', SERIF_ITALIC = 'Newsreader400Italic', SERIF_TEXT = 'Newsreader400';

export const frame = { width: 402, height: 874, most: 440, tallest: 956, /** Below this height the phone has no notch. */ notch: 740 } as const;
export const inset = { top: 58, bottom: 26, topShort: 22, bottomShort: 12 } as const;
/** Fixed places inside a screen. */
export const place = { compactFigure: 200, compactGap: 8, screenBottom: 24, screenTop: 12, underBar: 4, flag: 2, stop: 10, bubble: '88%', /** Lines a header's icons up with the text under them. */ backEdge: -10, barEdge: 8 } as const;
export const motion = { enter: 260, rise: 12, calm: 90 } as const;
export const press = { pressed: 0.72, off: 0.45 } as const;

/** The 3D person: calm clothes in the clinical blues, no equipment. */
export const personLook = {
  sky: ['#dfe9f1', '#eef4f8'], disc: '#e9f1f7', mat: '#c9d8e4', matEdge: '#b4c7d6',
  main: ['#8fb4d2', '#5b8fb8', '#2b6593'], help: ['#c3d6e5', '#a3c0d6', '#7ea5c4'], halo: ['#2b6593', '#7ea5c4'],
  skin: '#c89a7d', blush: '#c0866c', hair: '#4b4643', face: '#2b2729',
  top: '#5f7d97', trim: '#7d97ac', shorts: '#2c4258', sock: '#e8eef3', shoe: '#4a5f73', sole: '#dfe7ee',
  shadeTint: '#8b93a6', shadow: '#22344a', shade: 0.22, steel: '#c9d6e0', plate: '#2c4258', plateInner: '#5f7d97', bench: '#2c4258',
} as const;
export const personCss = {
  canvas: { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block' },
} as const;
