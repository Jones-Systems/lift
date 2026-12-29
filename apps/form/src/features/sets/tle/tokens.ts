// Every visual value of the ten takes. Three small shifts of the same light app: standard, refined and clinical.
export type SkinId = 'standard' | 'refined' | 'clinical';
type Colors = Record<'paper' | 'field' | 'ink' | 'soft' | 'accent' | 'accentDown' | 'onAccent' | 'quiet' | 'quietDown' | 'tint' | 'tintDown' | 'line' | 'edge' | 'care' | 'careInk' | 'scrim' | 'none', string>;
export const palette: Record<SkinId, Colors> = {
  standard: { paper: '#fcfbf7', field: '#ffffff', ink: '#193d38', soft: '#4d6863', accent: '#0b6957', accentDown: '#08503f', onAccent: '#ffffff', quiet: '#e4ecee', quietDown: '#d5e0e3', tint: '#e1ede7', tintDown: '#d0e2da', line: '#d9e1df', edge: '#7c918d', care: '#f4ebe2', careInk: '#7d431c', scrim: '#193d3840', none: 'transparent' },
  refined: { paper: '#faf7f0', field: '#fffdf8', ink: '#24332f', soft: '#56645f', accent: '#285049', accentDown: '#1c3c36', onAccent: '#fffdf8', quiet: '#eeeae0', quietDown: '#e2dccf', tint: '#e4eae3', tintDown: '#d5dfd6', line: '#dfd9cc', edge: '#8a8d82', care: '#f3e9df', careInk: '#754424', scrim: '#24332f40', none: 'transparent' },
  clinical: { paper: '#f8fafc', field: '#ffffff', ink: '#20303f', soft: '#526576', accent: '#2a6690', accentDown: '#1e4e70', onAccent: '#ffffff', quiet: '#e8eff4', quietDown: '#d8e3eb', tint: '#dce9f2', tintDown: '#c8dbe8', line: '#d6e0e8', edge: '#7a8c9b', care: '#f5ece5', careInk: '#7b4526', scrim: '#20303f40', none: 'transparent' },
};
export type Role = 'title' | 'number' | 'head' | 'say' | 'strong' | 'body' | 'label' | 'small' | 'smallStrong';
type Spec = { fontFamily: string; fontSize: number; lineHeight: number };
const plain = { strong: { fontFamily: 'AtkinsonNext600', fontSize: 18, lineHeight: 25 }, body: { fontFamily: 'AtkinsonNext400', fontSize: 18, lineHeight: 25 }, label: { fontFamily: 'AtkinsonNext600', fontSize: 17, lineHeight: 22 }, small: { fontFamily: 'AtkinsonNext400', fontSize: 16, lineHeight: 22 }, smallStrong: { fontFamily: 'AtkinsonNext600', fontSize: 16, lineHeight: 22 } };
export const type: Record<SkinId, Record<Role, Spec>> = {
  standard: { ...plain, title: { fontFamily: 'Bricolage700', fontSize: 30, lineHeight: 35 }, number: { fontFamily: 'Bricolage700', fontSize: 46, lineHeight: 50 }, head: { fontFamily: 'AtkinsonNext600', fontSize: 21, lineHeight: 28 }, say: { fontFamily: 'AtkinsonNext400', fontSize: 25, lineHeight: 37 } },
  refined: { ...plain, body: { fontFamily: 'AtkinsonNext400', fontSize: 19, lineHeight: 28 }, strong: { fontFamily: 'AtkinsonNext600', fontSize: 19, lineHeight: 28 }, title: { fontFamily: 'TleNewsreader500', fontSize: 33, lineHeight: 39 }, number: { fontFamily: 'TleNewsreader500', fontSize: 46, lineHeight: 50 }, head: { fontFamily: 'TleNewsreader500', fontSize: 24, lineHeight: 31 }, say: { fontFamily: 'TleNewsreader400', fontSize: 25, lineHeight: 37 } },
  clinical: { ...plain, body: { fontFamily: 'AtkinsonNext400', fontSize: 17, lineHeight: 24 }, strong: { fontFamily: 'AtkinsonNext600', fontSize: 17, lineHeight: 24 }, title: { fontFamily: 'Bricolage700', fontSize: 27, lineHeight: 32 }, number: { fontFamily: 'Bricolage700', fontSize: 52, lineHeight: 56 }, head: { fontFamily: 'AtkinsonNext600', fontSize: 20, lineHeight: 26 }, say: { fontFamily: 'AtkinsonNext400', fontSize: 23, lineHeight: 33 } },
};
export const radius: Record<SkinId, { control: number; panel: number; sheet: number }> = {
  standard: { control: 14, panel: 20, sheet: 26 }, refined: { control: 12, panel: 18, sheet: 24 }, clinical: { control: 16, panel: 22, sheet: 28 },
};
export const gutter = 22;
export const target = 48;
export const large = 1.4;
export const short = 700;
export const fade = { pressed: 0.7, off: 0.42 } as const;
export const enterMs = 200;
/** The 3D person: calm training clothes in muted colours, one even tone behind, no scenery. */
export const person = {
  main: ['#4f8478', '#3d7568', '#2c6456'], help: ['#a9c4ba', '#9dbbb0', '#90b1a5'], halo: ['#3d7568', '#3d7568'],
  skin: '#c2937a', blush: '#b98772', hair: '#4a4543', face: '#3a3432', top: '#b9c3c0', trim: '#b9c3c0', shorts: '#5d6f70', sock: '#e3e4df', shoe: '#e9e7e0', sole: '#cfcdc4',
  shadeTint: '#9a9490', shadow: '#24332f', shade: 0.16, steel: '#d5dcda', plate: '#5d7672', plateInner: '#718a86', bench: '#5d7672',
  sky: ['#faf7f0', '#faf7f0'], disc: '#faf7f0', mat: '#faf7f0', matEdge: '#faf7f0',
} as const;
/** How far the arms hang from the body, in degrees. */
export const armsOut = 13;
/** How far apart the feet stand, in shares of the hips. */
export const stance = 1.5;
export const canvasCss = { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block', touchAction: 'pan-y', cursor: 'pointer' } as const;
/** Sizes the screens use, by value: `s` in points, `p` as a share. */
export const z = { p86: '86%', s0_8: 0.8, s1: 1, s1_5: 1.5, s2: 2, s4: 4, s5: 5, s6: 6, s7: 7, s8: 8, s9: 9, s10: 10, s11: 11, s13: 13, s14: 14, s15: 15, s16: 16, s20: 20, s22: 22, s24: 24, s26: 26, s30: 30, s34: 34, s38: 38, s44: 44, s48: 48, s52: 52, s62: 62, s70: 70, s76: 76, s86: 86, s210: 210, s236: 236 } as const;
