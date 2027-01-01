// Every visual value of the "Written for you" onboarding. Change FACE to swap the lettering everywhere; the preview also
// takes `&type=form` to compare the two sets without a rebuild.
import { Platform } from 'react-native';

export type FaceSet = Readonly<{ display: string; text: string; strong: string; answer: string; ui: string; uiStrong: string }>;

export const FACES = {
  /** A book face for the document, a highly legible sans for the controls. */
  book: { display: 'WrittenDisplay', text: 'WrittenText', strong: 'WrittenTextMedium', answer: 'WrittenItalic', ui: 'AtkinsonNext400', uiStrong: 'AtkinsonNext600' },
  /** Form's usual pair. */
  form: { display: 'Bricolage700', text: 'AtkinsonNext400', strong: 'AtkinsonNext600', answer: 'Bricolage700', ui: 'AtkinsonNext400', uiStrong: 'AtkinsonNext600' },
} as const satisfies Record<string, FaceSet>;

/** The one setting for the lettering of this design. */
export const FACE: keyof typeof FACES = 'book';

export function chosenFace(): FaceSet {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const asked = new URLSearchParams(window.location.search).get('type');
    if (asked === 'form' || asked === 'book') return FACES[asked];
  }
  return FACES[FACE];
}

export type Look = 'standard' | 'clear';

const standard = {
  paper: '#fcfbf7', paperShade: '#f3f0e6', ink: '#193d38', soft: '#48635e', answer: '#0b6957',
  blank: '#fff3d6', blankEdge: '#ecd9a6', mist: '#ddf3f5', mistInk: '#174f57',
  deep: '#dbe8e1', deepTop: '#e6f0ea', deepInk: '#193d38', deepSoft: '#3e5b55', deepAnswer: '#0b6957', choice: '#f6faf7', choiceOn: '#0b6957', choiceOnInk: '#ffffff',
  care: '#fbe6cf', glow: 'rgba(255, 250, 235, 0.75)', read0: '#edf6f4', read1: '#f3f6ea', read2: '#fbf2dd', read3: '#fdeacb', careInk: '#6b3512', scrim: 'rgba(9, 31, 27, 0.52)', hair: 'rgba(25, 61, 56, 0.14)', deepHair: 'rgba(25, 61, 56, 0.2)', clear: 'transparent',
} as const;

export type Palette = { readonly [K in keyof typeof standard]: string };

/** The easier-to-see look: white page, near-black ink, stronger edges. The layout and the words stay the same. */
const clear: Palette = {
  ...standard, paper: '#ffffff', paperShade: '#eef4f1', ink: '#0a1f1c', soft: '#29413c', answer: '#00523f', blankEdge: '#b98a1f',
  deep: '#e3f0ea', deepTop: '#edf5f1', deepInk: '#0a1f1c', deepSoft: '#29413c', deepAnswer: '#00523f', choice: '#ffffff', choiceOn: '#00523f', choiceOnInk: '#ffffff', hair: 'rgba(10, 31, 28, 0.34)', deepHair: 'rgba(10, 31, 28, 0.5)', read0: '#ffffff', read1: '#ffffff', read2: '#ffffff', read3: '#ffffff',
};
export const PALETTES: Record<Look, Palette> = { standard, clear };

export const sp = { s0: 0, s2: 2, s4: 4, s6: 6, s8: 8, s10: 10, s12: 12, s14: 14, s16: 16, s20: 20, s24: 24, s28: 28, s32: 32, s40: 40, s48: 48, s56: 56, s64: 64, s96: 96, s120: 120 } as const;

export const size = {
  margin: 28, trayMargin: 20, target: 48, button: 56, help: 26, day: 44, mark: 14, header: 56, progress: 3, maxText: 620,
  pill: 24, sheet: 28, soft: 18, round: 999, hair: 1, edge: 1.5, plate: 290, stage: 256, stageCompact: 152, scrollGap: 8, sheetMax: '88%', under: '99%', range: 12, rangeDot: 4, blank: 128, rise: 10, below: 1200, peek: 8, handleW: 40, handleH: 4,
} as const;

/** Size, line height, and how far each grows at the largest text setting. */
export const type = {
  title: { size: 44, line: 48, cap: 1.35, track: -0.8 },
  display: { size: 30, line: 37, cap: 1.45, track: -0.3 },
  heading: { size: 25, line: 31, cap: 1.5, track: -0.2 },
  body: { size: 18.5, line: 28, cap: 2, track: 0 },
  note: { size: 16.5, line: 24, cap: 2, track: 0 },
  ui: { size: 17.5, line: 23, cap: 1.9, track: 0 },
  label: { size: 15.5, line: 20, cap: 1.9, track: 0 },
  small: { size: 14.5, line: 19, cap: 1.9, track: 0 },
  figure: { size: 34, line: 38, cap: 1.4, track: -0.4 },
} as const;
export type TypeRole = keyof typeof type;
export const CLEAR_GROWTH = 1.14;
/** A small phone sets headings and answers a little tighter, so the sentence and its answers share the screen. Reading text stays. */
export const COMPACT: Record<TypeRole, number> = { title: 0.84, display: 0.85, heading: 0.88, body: 0.95, note: 1, ui: 0.93, label: 1, small: 1, figure: 0.9 };
export const compactBelow = { width: 372, height: 720 } as const;

export const dim = { pressed: 0.72, ghost: 0.55, blank: 0.55, faint: 0.12, crossing: 0.3, changed: 0.2 } as const;

export const time = { word: 460, settle: 380, gap: 26, line: 70, after: 200, latest: 520, ghost: 150, tray: 460, quick: 160, sheet: 320, grow: 700, calm: 140 } as const;
export const ease = { settle: 'cubic-bezier(.22,.8,.2,1)', out: 'cubic-bezier(.16,.84,.3,1)', leave: 'cubic-bezier(.4,0,.9,.6)' } as const;
