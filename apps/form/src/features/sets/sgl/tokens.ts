// Every colour, size and typeface of the ten takes on "Goals from everyday life". Three looks share one set of parts:
// standard (the Form app), refined (calm, a serif, one deep colour) and clinical (steel blue, numbers first). Refined and clinical are small shifts of
// the standard app in type, spacing and one accent, not other worlds.
export type LookId = 'standard' | 'refined' | 'clinical';
type Size = readonly [size: number, line: number];
export type Look = {
  id: LookId;
  paper: string; panel: string; soft: string; tint: string; line: string; ink: string; mute: string; accent: string; onAccent: string; /** The darker foot of a main button, as in the app. */ lip: string;
  /** Two quieter steps of the accent, for a second and third thing beside it. */ mid: string; pale: string;
  /** For a hard week or a warning: never red, always with words. */ warm: string; warmSoft: string; clear: string; scrim: string;
  display: string; text: string; strong: string; num: string;
  title: Size; head: Size; body: Size; small: Size; tag: Size; big: Size;
  gutter: number; radius: number; pill: number; gap: number;
  /** How long a change takes to show itself. */ ms: number;
};

const standard: Look = {
  id: 'standard',
  paper: '#fcfbf7', panel: '#ffffff', soft: '#e4ecee', tint: '#dcebe5', line: '#d5dfde', ink: '#193d38', mute: '#4b6660', accent: '#0b6957', onAccent: '#ffffff', lip: '#084f42',
  mid: '#6f9f93', pale: '#a9c5bd', warm: '#7d4526', warmSoft: '#f5e8dc', clear: '#fcfbf700', scrim: '#193d3866',
  display: 'Bricolage700', text: 'AtkinsonNext400', strong: 'AtkinsonNext600', num: 'Bricolage700',
  title: [30, 35], head: [20, 26], body: [17, 25], small: [16, 22], tag: [13, 17], big: [52, 56],
  gutter: 22, radius: 22, pill: 28, gap: 16, ms: 260,
};
const refined: Look = {
  id: 'refined',
  paper: '#faf7f1', panel: '#fffdf9', soft: '#ece8de', tint: '#e2e9e3', line: '#dcd6ca', ink: '#26332f', mute: '#57635d', accent: '#28524a', onAccent: '#fffdf8', lip: '#28524a',
  mid: '#7f9b93', pale: '#b3c4be', warm: '#6e4a1c', warmSoft: '#f3e9d6', clear: '#faf7f100', scrim: '#26332f66',
  display: 'Newsreader400', text: 'AtkinsonNext400', strong: 'AtkinsonNext600', num: 'Newsreader400',
  title: [35, 42], head: [24, 31], body: [19, 28], small: [17, 25], tag: [14, 18], big: [60, 64],
  gutter: 26, radius: 14, pill: 30, gap: 20, ms: 420,
};
const clinical: Look = {
  id: 'clinical',
  paper: '#f4f7fa', panel: '#ffffff', soft: '#e3ebf3', tint: '#d9e8f6', line: '#ccd9e5', ink: '#1c2b3a', mute: '#4c5f72', accent: '#1f66a8', onAccent: '#ffffff', lip: '#1f66a8',
  mid: '#7ea3c4', pale: '#afc7dc', warm: '#7a4a12', warmSoft: '#f7ecdb', clear: '#f4f7fa00', scrim: '#1c2b3a66',
  display: 'SchibstedGrotesk_600SemiBold', text: 'AtkinsonNext400', strong: 'AtkinsonNext600', num: 'SchibstedGrotesk_600SemiBold',
  title: [26, 32], head: [19, 25], body: [16, 23], small: [16, 22], tag: [13, 17], big: [46, 50],
  gutter: 18, radius: 20, pill: 22, gap: 12, ms: 200,
};
export const LOOKS: Record<LookId, Look> = { standard, refined, clinical };

export const k = {
  target: 48, tap: 44, button: 54, tabs: 64, icon: 22, iconSmall: 18, hair: 1, stroke: 2, pressed: 0.65, faded: 0.42, field: 96, fieldOne: 52, phone: 440, rise: 10,
  top: 14, bottom: 14, knob: 30, track: 6, dot: 10, dotNow: 16, credit: 12, creditLine: 16, half: 0.5, track3: 3, letterPad: 28, lip: 4, bar: 18, day: 38, blobW: 48, blobH: 30, mini: 58, matShade: 0.87, dateCol: 92, stage: 0.34, stageLeast: 214, tallPhone: 760,
  /** Titles stop growing here, so a long one still leaves room for what it is about. */ titleMost: 1.45, tabMost: 1.35, most: 2.35,
  shadow: '0 1px 2px #1c2b3a14, 0 8px 24px #1c2b3a0f', shadowUp: '0 -1px 0 #1c2b3a12',
} as const;

/** The 3D person wears plain, quiet clothes in every look. */
export const wear = {
  main: ['#d9a08a', '#c9775f', '#b75a45'], help: ['#d3ad97', '#c99a80', '#bd8468'], halo: ['#c9775f', '#c99a80'],
  skin: '#c99a7e', blush: '#c08a72', hair: '#57514d', face: '#3a312e', trim: '#cfd6d6', sock: '#e6e4de', sole: '#e9e7e1', shadow: '#24383a', shade: 0.26, shadeTint: '#a08078',
  steel: '#c9d2d6', plate: '#51646a', plateInner: '#8fa0a5', bench: '#51646a',
} as const;
export const outfit: Record<LookId, { top: string; shorts: string; shoe: string }> = {
  standard: { top: '#7fa39a', shorts: '#2f4c4a', shoe: '#5d6f70' },
  refined: { top: '#9aa79c', shorts: '#3a4744', shoe: '#676c68' },
  clinical: { top: '#8aa6bf', shorts: '#2c3f52', shoe: '#5b6d7e' },
};
export const canvasCss = { width: '100%', height: '100%', display: 'block', touchAction: 'pan-y' } as const;
