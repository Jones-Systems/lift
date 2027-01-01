import { StyleSheet } from 'react-native';
import { color } from './tokens';

const row = { flexDirection: 'row', alignItems: 'center' } as const;
const center = { alignItems: 'center', justifyContent: 'center' } as const;
const round = { borderRadius: 500, borderCurve: 'continuous' } as const;
/** Rows of things run past the page margin, so the last one is always half in view. */
const bleed = { marginHorizontal: -22 } as const;
/** The same inside the list, whose rows stand a little in from the edge of their paper. */
const inset = 16, bleedIn = { marginHorizontal: -inset } as const;

export const planStyle = StyleSheet.create({
  bleed, bleedIn,
  head: { ...row, justifyContent: 'space-between', minHeight: 56, gap: 8, paddingTop: 6 },
  days: { flexDirection: 'row', alignItems: 'stretch', gap: 8, paddingHorizontal: 22, paddingTop: 8, paddingBottom: 6 },
  day: { minWidth: 96, alignItems: 'center', gap: 2, paddingVertical: 12, paddingHorizontal: 12, borderRadius: 24, borderCurve: 'continuous' },
  dayLarge: { minWidth: 124 },
  dayOn: { backgroundColor: color.action }, onDay: { color: color.ice },
  dayDone: { ...row, gap: 4 },

  hero: { gap: 2, marginTop: 6 },
  eyebrow: { ...row, justifyContent: 'space-between', flexWrap: 'wrap', columnGap: 12, minHeight: 28 },
  facts: { ...row, flexWrap: 'wrap', columnGap: 16, rowGap: 4, marginTop: 2 },
  fact: { ...row, gap: 6 },
  buttons: { flexDirection: 'row', gap: 10, marginTop: 14 },
  buttonsLarge: { flexDirection: 'column' },
  edit: { paddingHorizontal: 20 },
  main: { flexGrow: 1, flexBasis: 0 },
  mainLarge: { flexBasis: 'auto' },
  note: { ...row, gap: 12, marginTop: 14, alignItems: 'flex-start' },

  list: { marginTop: 18, marginHorizontal: -6, paddingHorizontal: inset, paddingVertical: 6, borderRadius: 28, borderCurve: 'continuous', backgroundColor: color.surface,
    boxShadow: '0 1px 3px 0 #193D3812, 0 8px 24px 0 #193D380D' },
  slot: { backgroundColor: color.surface, borderRadius: 20 },
  held: { zIndex: 20 },
  lifted: { borderRadius: 28, borderCurve: 'continuous', backgroundColor: color.surface, boxShadow: '0 14px 30px 0 #193D382E' },
  row: { ...row, minHeight: 74, gap: 14, paddingVertical: 5 },
  trade: { ...row, flex: 1, minWidth: 0, gap: 14 },
  words: { flex: 1, minWidth: 0, gap: 1 },
  tile: { width: 62, height: 62, ...center },
  tileSmall: { width: 54, height: 54 },
  tileBack: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, borderRadius: 18, borderCurve: 'continuous' },
  portrait: { width: 58, height: 58 },
  portraitSmall: { width: 50, height: 50 },
  sets: { ...row, gap: 3 },
  setSlash: { width: 9, height: 9, ...round, backgroundColor: color.plan },
  setSlashDone: { backgroundColor: color.done },

  open: { paddingBottom: 14 },
  stage: { flexDirection: 'row', alignItems: 'stretch', height: 232 },
  stageWide: { flexDirection: 'column', height: 'auto' },
  figureBox: { width: '56%' },
  figureWide: { width: '100%', height: 178 },
  figureLarge: { width: '100%', height: 232 },
  floor: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, borderRadius: 24, borderCurve: 'continuous' },
  turn: { position: 'absolute', left: 12, bottom: 10, ...row, gap: 5 },
  cues: { flexGrow: 1, flexShrink: 1, flexBasis: 0, justifyContent: 'center', gap: 12, paddingLeft: 12 },
  cuesWide: { flexGrow: 0, flexBasis: 'auto', paddingLeft: 0, paddingTop: 12, gap: 8 },
  cue: { flexDirection: 'row', gap: 9 },
  cueMark: { width: 7, height: 7, ...round, marginTop: 8, backgroundColor: color.done },

  sideways: { flexDirection: 'row', alignItems: 'stretch', gap: 8, paddingHorizontal: inset, paddingVertical: 4 },
  picker: { paddingTop: 20 },
  sectionHead: { ...row, justifyContent: 'space-between', gap: 8, marginTop: 14, minHeight: 28, flexWrap: 'wrap' },
  chip: { ...center, minWidth: 92, minHeight: 68, paddingHorizontal: 18, paddingVertical: 8 },
  chipBack: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, borderRadius: 20, borderCurve: 'continuous',
    backgroundColor: color.tint },
  chipOn: { backgroundColor: color.action },
  chipDone: { backgroundColor: color.doneSoft },
  addSet: { ...center, minWidth: 68, minHeight: 68, paddingHorizontal: 14 },
  addMark: { position: 'relative' },
  addSetBack: { backgroundColor: color.surface, borderWidth: 1.5, borderColor: color.rule },
  steppers: { flexDirection: 'row', gap: 10, marginTop: 10 },
  steppersLarge: { flexDirection: 'column' },
  stepper: { ...row, flexGrow: 1, flexBasis: 0, minHeight: 60, padding: 5, ...round, backgroundColor: color.field, justifyContent: 'space-between' },
  stepperLarge: { flexBasis: 'auto' },
  stepKey: { ...center, ...round, width: 50, height: 50, backgroundColor: color.surface },
  stepValue: { ...center, flexShrink: 1, minWidth: 44 },
  still: { ...center, flex: 1, minHeight: 60 },
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  how: { marginTop: 12, gap: 10 },
  step: { flexDirection: 'row', gap: 12 },
  stepMark: { minWidth: 26 },

  card: { width: 128, paddingVertical: 4, gap: 4 },
  cardLarge: { width: 168 },
  cardTile: { height: 100, ...center, marginBottom: 6 },
  cardPortrait: { width: 92, height: 92 },
  cardBack: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, borderRadius: 24, borderCurve: 'continuous' },

  editRow: { paddingVertical: 3 },
  /** The chosen exercise lies on its own soft ground. */
  editBack: { position: 'absolute', top: 2, bottom: 2, left: -10, right: -10, borderRadius: 26, borderCurve: 'continuous', backgroundColor: color.field },
  drag: { ...row, minHeight: 66, gap: 10, paddingVertical: 5, paddingRight: 4 },
  grip: { width: 24, gap: 4, paddingLeft: 2 },
  gripBar: { width: 18, height: 2.5, borderRadius: 2, backgroundColor: color.muted },
  gripHeld: { backgroundColor: color.action },
  editTools: { gap: 10, paddingTop: 4, paddingBottom: 12 },
  count: { ...row, justifyContent: 'space-between', padding: 4, ...round, backgroundColor: color.tint },
  countText: { minWidth: 72, textAlign: 'center' },
  tools: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tool: { ...row, ...center, ...round, flexGrow: 1, minHeight: 48, gap: 6, paddingHorizontal: 12, backgroundColor: color.surface },
  toolOff: { backgroundColor: 'transparent' },
  lengths: { flexDirection: 'row', gap: 6, marginTop: 8 },
  lengthsLarge: { flexWrap: 'wrap' },
  length: { ...center, flexGrow: 1, flexBasis: 0, minWidth: 64, minHeight: 60 },
  add: { marginTop: 12 },
  foot: { paddingTop: 8, paddingBottom: 10 },
  footSpace: { paddingBottom: 10 },
  undo: { ...row, justifyContent: 'space-between', gap: 8, minHeight: 56, paddingLeft: 20, paddingRight: 6, paddingVertical: 4 },
  undoBack: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, borderRadius: 28, borderCurve: 'continuous',
    backgroundColor: color.doneSoft },
  undoKey: { ...center, ...round, minHeight: 48, paddingHorizontal: 16, backgroundColor: color.surface },

  editPicker: { marginHorizontal: 8 },
  news: { ...row, gap: 4 },
  newsTop: { justifyContent: 'space-between', paddingLeft: 14, paddingRight: 14, marginBottom: 10, borderRadius: 18, borderCurve: 'continuous', backgroundColor: color.doneSoft },
  newsKey: { minHeight: 48 },
  rested: { gap: 12, marginTop: 4 },
  more: { marginTop: 4 },
  go: { ...row, minHeight: 56, gap: 14, paddingVertical: 6 },
  week: { marginTop: 26, gap: 10, backgroundColor: 'transparent' },
  credit: { marginTop: 22 },
  why: { gap: 6, paddingTop: 2 },
});

/** Every exercise picture stands on the same quiet tint. */
export const tiles = [color.tint];
export const planMotion = {
  /** The list settles before the page scrolls to an opened row. */
  beat: 60, dock: 120, strip: 60, done: 78, hold: 220, slip: 8, lift: 1.03, away: 190, dayStep: 104, unroll: 0.94, gone: 190,
} as const;
export const upcoming = 7;
export const step = { lb: 5, kg: 2.5, repMax: 50, loadMin: { lb: 2.5, kg: 1 }, loadMax: 500, setMax: 5, moveMax: 14 } as const;
