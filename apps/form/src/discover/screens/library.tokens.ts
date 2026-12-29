import { StyleSheet } from 'react-native';
import { round, space } from '../theme.tokens';

/** Measurements the layout maths needs as plain numbers. */
export const size = {
  edge: 18, gap: 12, rowGap: 18, top: 10,
  /** How tall a row of standing people is, as part of the phone, and its limits. */
  row: 0.243, rowLeast: 172, rowMost: 216,
  /** Someone on the floor gets the whole width. A little more height for each metre they reach up. */
  low: 136, lowLeast: 132, lowMost: 178, alone: 236,
  /** How uneven a pair may be, so nobody is squeezed. */
  shareLeast: 0.42, name: 22, need: 21, letter: 9.1, padded: 6, wordsTop: 7,
  field: 50, tool: 48,
  end: space.bar + 56,
  ahead: 420, step: 140,
  /** How far a panel glides to its new place. No further than its own name, so panels never cover each other. */
  shift: 36,
  heartIcon: 24, kept: 51, icon: 22, small: 18,
  /** Narrower than this for its letter size, and controls keep only their picture. */
  crowded: 372,
  /** Room for the bar when a panel covers the page. */
  bar: space.bar + 14, sheetGap: 28,
} as const;

export const l = StyleSheet.create({
  fill: { flex: 1 }, shrink: { flexShrink: 1 }, grow: { flexGrow: 1 },
  cover: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  clip: { overflow: 'hidden' },
  /* one movement */
  tile: { position: 'absolute' },
  panel: { borderRadius: round.tile, overflow: 'hidden' },
  person: { position: 'absolute', top: 6, right: 4, bottom: 4, left: 4 },
  words: { paddingHorizontal: size.padded, paddingTop: size.wordsTop },
  wordsLow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 12 },
  corner: { position: 'absolute', top: 1, right: 1, zIndex: 3 },
  heart: { alignSelf: 'flex-end' },
  heartBehind: { position: 'absolute', width: 36, height: 36, borderRadius: 18, opacity: 0.86 },
  kept: { minHeight: 44, paddingLeft: 12, borderRadius: 15, flexDirection: 'row', alignItems: 'center', gap: 5 },
  keptPlace: { position: 'absolute', right: 5 },
  keptUndo: { minHeight: 44, minWidth: 48, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center' },
  heartInner: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center' },
  /* the head of the page */
  header: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10 },
  top: { position: 'absolute', top: 0, left: 0, right: 0 },
  tools: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: size.edge - 4, paddingBottom: 6 },
  field: { flex: 1, minHeight: size.field, flexDirection: 'row', alignItems: 'center', paddingLeft: 15, borderRadius: round.control, borderWidth: 2 },
  input: { flex: 1, minHeight: size.field - 4, paddingVertical: 7, paddingHorizontal: 9, minWidth: 0, outlineStyle: 'none' } as object,
  inField: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center' },
  tool: { width: size.tool, height: size.tool, borderRadius: round.control, alignItems: 'center', justifyContent: 'center' },
  /* the areas of the body */
  areas: { paddingHorizontal: size.edge - 8, paddingTop: 2, paddingBottom: 6, alignItems: 'center', minHeight: 52 },
  area: { minHeight: 44, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 7 },
  light: { borderRadius: 16 },
  lightAt: { position: 'absolute' },
  ideas: { gap: 8, paddingHorizontal: size.edge - 2, paddingTop: 2, paddingBottom: 6, alignItems: 'center', minHeight: 52 },
  /* what is on show */
  heading: { paddingHorizontal: size.edge, paddingTop: 4, paddingBottom: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  headingWords: { flex: 1 },
  toggle: { minHeight: 44, minWidth: 48, paddingHorizontal: 13, borderRadius: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  on: { paddingHorizontal: size.edge, paddingBottom: 14, flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 44, paddingLeft: 16, paddingRight: 12, paddingVertical: 8, borderRadius: 16, flexDirection: 'row', alignItems: 'center', gap: 8 },
  /* nothing found */
  none: { paddingHorizontal: size.edge + 2, paddingBottom: 26, gap: 14 },
  ways: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  closeTo: { paddingHorizontal: size.edge + 2, paddingBottom: 12 },
  onward: { paddingHorizontal: size.edge + 2, paddingTop: 12 },
  /* the filter sheet */
  veil: { zIndex: 11 },
  dock: { position: 'absolute', top: size.sheetGap, right: 0, bottom: 0, left: 0, justifyContent: 'flex-end', zIndex: 12 },
  credit: { paddingHorizontal: space.edge, paddingTop: 20 },
  sheet: { maxHeight: '100%', borderTopLeftRadius: round.sheet, borderTopRightRadius: round.sheet, paddingBottom: size.bar, outlineStyle: 'none' } as object,
  sheetHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingLeft: 22, paddingRight: 14, paddingTop: 14 },
  sheetBody: { paddingHorizontal: 22, paddingTop: 4, paddingBottom: 14 },
  part: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44, marginTop: 8 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  saved: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, marginTop: 12 },
  sheetEnd: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 16, paddingHorizontal: 22, paddingTop: 10, paddingBottom: 14 },
  /** Words where a main button will be, once there is something for it to do. */
  say: { minHeight: 56, justifyContent: 'center', flexShrink: 1 },
  /* tap the body */
  point: { position: 'absolute', top: 0, right: 0, left: 0, bottom: 0, zIndex: 20, overflow: 'hidden' },
  pointHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingLeft: size.edge + 2, paddingRight: size.edge - 4, minHeight: 54 },
  turns: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, touchAction: 'pan-y' } as object,
  side: { position: 'absolute', top: 6, bottom: 6, justifyContent: 'space-evenly', zIndex: 2 },
  sideLeft: { left: size.edge - 4, alignItems: 'flex-start' }, sideRight: { right: size.edge - 4, alignItems: 'flex-end' },
  name: { minHeight: 46, paddingHorizontal: 16, borderRadius: 16, justifyContent: 'center' },
  pointEnd: { paddingHorizontal: size.edge + 2, paddingTop: 8, paddingBottom: 6, gap: 10 },
  pointLine: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
});
