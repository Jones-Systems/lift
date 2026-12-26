import { StyleSheet } from 'react-native';
import { color } from './tokens';

const row = { flexDirection: 'row', alignItems: 'center' } as const;
const center = { alignItems: 'center', justifyContent: 'center' } as const;
const round = { borderRadius: 500, borderCurve: 'continuous' } as const;
/** Rows of things run past the page margin, so the last one is always half in view. */
const bleed = { marginHorizontal: -22 } as const;

export const planStyle = StyleSheet.create({
  bleed,
  head: { ...row, justifyContent: 'space-between', minHeight: 56, gap: 8, paddingTop: 6 },
  days: { flexDirection: 'row', alignItems: 'flex-start', paddingHorizontal: 18, paddingTop: 10, paddingBottom: 6 },
  day: { width: 88, alignItems: 'center', gap: 8, paddingBottom: 4 },
  dayLarge: { width: 114 },
  dayPair: { flexDirection: 'row' },
  ring: { width: 80, height: 92, ...center },
  ringLarge: { width: 104, height: 120 },
  dayWords: { alignItems: 'center' },
  between: { flexDirection: 'row', gap: 3, height: 92, alignItems: 'center', justifyContent: 'center', minWidth: 12 },
  betweenLarge: { height: 120 },
  restMark: { width: 5, height: 15, borderRadius: 3, backgroundColor: color.rule, transform: [{ skewX: '-20deg' }] },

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

  list: { marginTop: 14 },
  slot: { backgroundColor: color.surface },
  held: { zIndex: 20 },
  lifted: { borderRadius: 28, borderCurve: 'continuous', backgroundColor: color.surface, boxShadow: '0 14px 30px 0 #0F3D332E' },
  row: { ...row, minHeight: 74, gap: 14, paddingVertical: 5 },
  trade: { ...row, flex: 1, minWidth: 0, gap: 14 },
  words: { flex: 1, minWidth: 0, gap: 1 },
  tile: { width: 66, height: 58, ...center },
  tileSmall: { width: 54, height: 50 },
  tileBack: { position: 'absolute', top: 0, bottom: 0, left: 5, right: 5, borderRadius: 16, borderCurve: 'continuous', transform: [{ skewX: '-9deg' }] },
  portrait: { position: 'absolute', left: -7, top: -15, width: 80, height: 80 },
  portraitSmall: { left: -6, top: -12, width: 66, height: 66 },
  sets: { ...row, gap: 3 },
  setSlash: { width: 7, height: 18, borderRadius: 3, transform: [{ skewX: '-20deg' }], backgroundColor: color.plan },
  setSlashDone: { backgroundColor: color.done },

  open: { paddingBottom: 14 },
  stage: { flexDirection: 'row', alignItems: 'stretch', height: 232 },
  stageWide: { flexDirection: 'column', height: 'auto' },
  figureBox: { width: '56%' },
  figureWide: { width: '100%', height: 178 },
  figureLarge: { width: '100%', height: 232 },
  floor: { position: 'absolute', left: 14, right: 6, top: 14, bottom: 0, borderRadius: 40, borderCurve: 'continuous', transform: [{ skewX: '-7deg' }] },
  turn: { position: 'absolute', left: 20, bottom: 6, ...row, gap: 5 },
  cues: { flexGrow: 1, flexShrink: 1, flexBasis: 0, justifyContent: 'center', gap: 12, paddingLeft: 12 },
  cuesWide: { flexGrow: 0, flexBasis: 'auto', paddingLeft: 0, paddingTop: 12, gap: 8 },
  cue: { flexDirection: 'row', gap: 9 },
  cueMark: { width: 6, height: 18, borderRadius: 3, marginTop: 3, backgroundColor: color.done, transform: [{ skewX: '-20deg' }] },

  sideways: { flexDirection: 'row', alignItems: 'stretch', gap: 8, paddingHorizontal: 22, paddingVertical: 4 },
  picker: { paddingTop: 20 },
  sectionHead: { ...row, justifyContent: 'space-between', gap: 8, marginTop: 14, minHeight: 28, flexWrap: 'wrap' },
  chip: { ...center, minWidth: 92, minHeight: 68, paddingHorizontal: 18, paddingVertical: 8 },
  chipBack: { position: 'absolute', top: 0, bottom: 0, left: 6, right: 6, borderRadius: 20, borderCurve: 'continuous',
    backgroundColor: color.tint, transform: [{ skewX: '-9deg' }] },
  chipOn: { backgroundColor: color.action },
  chipDone: { backgroundColor: color.done },
  addSet: { ...center, minWidth: 68, minHeight: 68, paddingHorizontal: 14 },
  addMark: { position: 'relative' },
  addSetBack: { backgroundColor: color.surface, borderWidth: 2, borderStyle: 'dashed', borderColor: color.plan },
  steppers: { flexDirection: 'row', gap: 10, marginTop: 10 },
  steppersLarge: { flexDirection: 'column' },
  stepper: { ...row, flexGrow: 1, flexBasis: 0, minHeight: 64, padding: 4, ...round, backgroundColor: color.field, justifyContent: 'space-between' },
  stepperLarge: { flexBasis: 'auto' },
  stepKey: { ...center, ...round, width: 56, height: 56, backgroundColor: color.surface },
  stepValue: { ...center, flexShrink: 1, minWidth: 44 },
  still: { ...center, flex: 1, minHeight: 60 },
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  how: { marginTop: 12, gap: 10 },
  step: { flexDirection: 'row', gap: 12 },
  stepMark: { minWidth: 26 },

  card: { width: 128, paddingVertical: 4, gap: 4 },
  cardLarge: { width: 168 },
  cardTile: { height: 92, ...center, marginBottom: 6 },
  cardPortrait: { width: 116, height: 116, marginTop: -16 },
  cardBack: { position: 'absolute', top: 0, bottom: 0, left: 6, right: 6, borderRadius: 24, borderCurve: 'continuous', transform: [{ skewX: '-8deg' }] },

  editRow: { paddingVertical: 3 },
  /** The chosen exercise lies on its own soft slanted ground. */
  editBack: { position: 'absolute', top: 2, bottom: 2, left: -10, right: -10, borderRadius: 26, borderCurve: 'continuous', backgroundColor: color.field },
  drag: { ...row, minHeight: 66, gap: 10, paddingVertical: 5, paddingRight: 4 },
  grip: { width: 24, gap: 4, paddingLeft: 2 },
  gripBar: { width: 18, height: 2.5, borderRadius: 2, backgroundColor: color.muted, transform: [{ skewX: '-20deg' }] },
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
  undoBack: { position: 'absolute', top: 0, bottom: 0, left: 4, right: 4, borderRadius: 24, borderCurve: 'continuous',
    backgroundColor: color.done, transform: [{ skewX: '-5deg' }] },
  undoKey: { ...center, ...round, minHeight: 48, paddingHorizontal: 16, backgroundColor: color.surface },

  week: { marginTop: 26, gap: 10 },
  why: { gap: 6, paddingTop: 2 },
});

export const tiles = [color.ice, color.limeSoft, color.tint, color.peachSoft];
export const planMotion = {
  /** A chosen day's band is pulled taller and a little narrower. */
  tall: 1.13, thin: 0.95, slack: 0.94,
  /** The list settles before the page scrolls to an opened row. */
  beat: 60, dock: 120, strip: 60, done: 78, hold: 220, slip: 8, lift: 1.03, away: 190, dayStep: 104, unroll: 0.72, tilt: -7, gone: 190,
} as const;
/** The band around a day, drawn in its own small canvas. */
export const ring = { width: 80, height: 92, x: 7, y: 7, w: 66, h: 78, r: 32, band: 11, rim: 1.4 } as const;
export const upcoming = 7;
export const step = { lb: 5, kg: 2.5, repMax: 50, loadMin: { lb: 2.5, kg: 1 }, loadMax: 500, setMax: 5, moveMax: 14 } as const;
