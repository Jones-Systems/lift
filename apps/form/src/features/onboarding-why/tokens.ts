// ON19 visual values. Paper on the left is the ordinary fixed plan; the deep green field is Form. Change a face or a
// color here and the whole flow follows.
import type { TextStyle } from 'react-native';

/** The one lettering setting. Both faces ship with the app under the Open Font License. */
export const FACE = {
  display: 'Bricolage700',
  text: 'AtkinsonNext400',
  strong: 'AtkinsonNext600',
} as const;

export type LookId = 'standard' | 'easier';

export type Palette = Readonly<Record<
  'paper' | 'quiet' | 'pressed' | 'ink' | 'soft' | 'edge' | 'green' | 'onGreen' | 'field' | 'fieldDeep' | 'fieldLight' | 'fieldRaised' | 'onField' | 'onFieldSoft'
  | 'light' | 'onLight' | 'track' | 'fieldTrack' | 'notice' | 'scrim' | 'clear', string>>;

const standard: Palette = {
  paper: '#fcfbf7', quiet: '#f1eee3', pressed: '#e8e4d6', ink: '#193d38', soft: '#4d6862', edge: '#7d918c',
  green: '#0b6957', onGreen: '#fcfbf7',
  field: '#0f4a40', fieldDeep: '#0b3b33', fieldRaised: '#fdf9ee21', onField: '#fdf9ee', onFieldSoft: '#c8ddd5',
  /** The soft change of light on the green: brighter toward the upper right, deeper toward the lower left. */ fieldLight: '#1d6658', light: '#fff3d6', onLight: '#193d38', track: '#d3d8cd', fieldTrack: '#fdf9ee3d',
  notice: '#fff3d6', scrim: '#0b2b26a6', clear: '#fcfbf700',
};

/** Easier to see: pure paper, near-black ink and no mid tones for anything that has to be read. */
const easier: Palette = {
  ...standard, paper: '#ffffff', quiet: '#eef1ec', pressed: '#dfe5de', ink: '#0a211d', soft: '#22403a', edge: '#4c625d',
  green: '#07503f', field: '#073a31', fieldDeep: '#052d26', fieldLight: '#0a4539', fieldRaised: '#ffffff2b', onField: '#ffffff', onFieldSoft: '#eef7f3',
  light: '#ffe9b0', track: '#a9b7b0', fieldTrack: '#ffffff66',
};

export const palettes: Record<LookId, Palette> = { standard, easier };

export type TypeRole = 'display' | 'title' | 'heading' | 'body' | 'strong' | 'small' | 'smallStrong' | 'figure';
export const type: Record<TypeRole, Pick<TextStyle, 'fontFamily' | 'letterSpacing'> & { fontSize: number; lineHeight: number }> = {
  display: { fontFamily: FACE.display, fontSize: 34, lineHeight: 38, letterSpacing: -0.6 },
  title: { fontFamily: FACE.display, fontSize: 27, lineHeight: 32, letterSpacing: -0.4 },
  heading: { fontFamily: FACE.display, fontSize: 20, lineHeight: 25, letterSpacing: -0.2 },
  figure: { fontFamily: FACE.display, fontSize: 40, lineHeight: 44, letterSpacing: -1 },
  body: { fontFamily: FACE.text, fontSize: 17, lineHeight: 24 },
  strong: { fontFamily: FACE.strong, fontSize: 17, lineHeight: 23 },
  small: { fontFamily: FACE.text, fontSize: 15, lineHeight: 21 },
  smallStrong: { fontFamily: FACE.strong, fontSize: 15, lineHeight: 20 },
};
/** Large text grows headings less than reading text, so a line still holds a few words. */
export const DISPLAY_CAP = 1.35;
export const LOOK_SCALE: Record<LookId, number> = { standard: 1, easier: 1.18 };
/** From here on the two plans stand under each other instead of beside each other. */
export const STACK_FROM = 1.3;

export const space = { hair: 2, xs: 4, s: 8, m: 12, l: 16, xl: 22, xxl: 32, huge: 48 } as const;
export const size = {
  gutter: 22, target: 48, button: 56, radius: 16, turn: 30, round: 999, header: 56, bar: 6, mark: 24, stroke: 2, hairline: 1,
  fixedShare: 0.44, evenShare: 0.5, sheetTop: 28, row: 40, week: 38, perMinute: 5.2, thumb: 28, maxText: 560, tick: 28, tickRadius: 14, tickLine: 24, cut: 3, lookLeast: 300, lookMost: 460, lookFill: '60%', sheetMost: '86%', faded: 0.55,
} as const;

/** Only Form's side moves. `travel` is for things going to a new place, `open` for the field opening. */
export const motion = { travel: 520, open: 620, swap: 360, quick: 160, reduced: 1, stagger: 45, from: 28, away: 280 } as const;
