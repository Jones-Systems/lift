// Every visual value of this flow. One full-screen tone at a time, one person in plain clothes, and type.
import { StyleSheet } from 'react-native';
import type { Look } from '../../../variants/d/body/looks';

/** Warm paper while Form is suggesting, cool while you are working or finished: the change of light says where you are. Always light. */
export const tones = {
  paper: { bg: '#fcfbf7', lift: '#e4ecee', ink: '#193d38', soft: '#48635e', faint: '#e6f1ec', line: '#759087', main: '#0b6957', onMain: '#fcfbf7', press: '#193d381f', link: '#0b6957', shadow: '#64706b', field: '#ffffff' },
  cool: { bg: '#e4ecee', lift: '#eef3f4', ink: '#193d38', soft: '#48635e', faint: '#ffffffb8', line: '#6f8a81', main: '#0b6957', onMain: '#fcfbf7', press: '#193d381f', link: '#0b6957', shadow: '#5b7377', field: '#ffffff' },
} as const;
export type ToneId = keyof typeof tones;
export type Tone = (typeof tones)[ToneId];
export const placeholder = '#5f7672';

/** Even light, a plain shirt and dark shorts. No mat, no backdrop, no muscle colours. */
export const lookFor = (id: ToneId): Look => {
  const t = tones[id];
  return {
    sky: [t.lift, t.bg], disc: '#e9efee', mat: t.bg, matEdge: t.bg,
    main: ['#ffffff', '#ffffff', '#ffffff'], help: ['#ffffff', '#ffffff', '#ffffff'], halo: ['#ffffff', '#ffffff'],
    skin: '#c79678', blush: '#bd8468', hair: '#5d5450', face: '#46332c',
    top: '#8fa3a6', trim: '#849a9d', shorts: '#34474d', sock: '#a3adad', shoe: '#59666a', sole: '#697679',
    shadeTint: '#8d8287', shadow: t.shadow, shade: 0.34,
    steel: '#c3cbcd', plate: '#3f4b50', plateInner: '#5a676c', bench: '#4b585d',
  };
};

export const person = {
  easeMs: 65, toneMs: 200, appear: 'opacity 260ms', vanish: 'opacity 90ms', speed: 0.62, least: 120, margin: 12,
  layer: { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block' },
} as const;

/** The panel takes focus only to give it a place to carry on from; its own controls still show theirs. */
export const quietFocus = { outlineStyle: 'none' } as object;

export const size = { scaleCap: 2.35, big: 1.5, titleCap: 1.5, short: 700, enter: 8, enterMs: 180, footTall: 30, footShort: 14, topTall: 56, topShort: 18 } as const;

export const type = {
  title: { fontFamily: 'Bricolage700', fontSize: 36, lineHeight: 40 },
  number: { fontFamily: 'Bricolage700', fontSize: 30, lineHeight: 36 },
  strong: { fontFamily: 'AtkinsonNext600', fontSize: 18, lineHeight: 24 },
  body: { fontFamily: 'AtkinsonNext400', fontSize: 18, lineHeight: 25 },
  small: { fontFamily: 'AtkinsonNext400', fontSize: 16, lineHeight: 22 },
  smallStrong: { fontFamily: 'AtkinsonNext600', fontSize: 16, lineHeight: 22 },
} as const;
export type TypeId = keyof typeof type;

export const s = StyleSheet.create({
  root: { flex: 1, overflow: 'hidden' },
  fill: { flex: 1 },
  behind: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  middle: { justifyContent: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, gap: 12 },
  scroll: { flexGrow: 1, justifyContent: 'flex-end' },
  panel: { width: '100%', maxWidth: 480, alignSelf: 'center', paddingHorizontal: 20 },
  gap2: { height: 2 }, gap6: { height: 6 }, gap10: { height: 10 }, gap14: { height: 14 }, gap18: { height: 18 }, gap24: { height: 24 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  column: { gap: 12 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  grow: { flex: 1 }, shrink: { flexShrink: 1 },
  main: { minHeight: 56, borderRadius: 28, paddingHorizontal: 26, paddingVertical: 12, alignItems: 'center', justifyContent: 'center' },
  second: { minHeight: 56, borderRadius: 28, paddingHorizontal: 22, paddingVertical: 12, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, rowGap: 10 },
  pill: { minHeight: 50, borderRadius: 25, paddingHorizontal: 15, paddingVertical: 11, justifyContent: 'center' },
  link: { minHeight: 44, minWidth: 44, justifyContent: 'center' },
  back: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', gap: 2, marginLeft: -6 },
  linkText: { textDecorationLine: 'underline' },
  undo: { minHeight: 44, minWidth: 64, alignItems: 'flex-end', justifyContent: 'center' },
  other: { minHeight: 60, paddingVertical: 9, flexDirection: 'row', alignItems: 'center', gap: 14, borderRadius: 14, marginHorizontal: -10, paddingHorizontal: 10 },
  moves: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 14, marginHorizontal: -10, paddingHorizontal: 10, paddingVertical: 6 },
  detail: { flexDirection: 'row', justifyContent: 'space-between', gap: 16, paddingVertical: 5 },
  right: { textAlign: 'right' },
  field: { flex: 1, minWidth: 0, minHeight: 52, borderRadius: 26, borderWidth: 1.5, paddingHorizontal: 18.5, paddingVertical: 10.5 },
  pressed: { opacity: 0.72 },
  dim: { opacity: 0.45 },
  steppers: { flexDirection: 'row', gap: 14 },
  stepper: { flex: 1, borderRadius: 24, paddingVertical: 10, paddingHorizontal: 8 },
  stepRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  steady: { minHeight: 48, justifyContent: 'center' },
  step: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  center: { textAlign: 'center' },
  sets: { flexDirection: 'row', gap: 22 },
  setsBig: { gap: 14 },
  set: { minHeight: 48, justifyContent: 'center', borderBottomWidth: 3 },
  clear: { borderBottomColor: '#ffffff00' },
  note: { minHeight: 44 },
  cue: { minHeight: 50, justifyContent: 'center' },
});
