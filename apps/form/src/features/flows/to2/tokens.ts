// Every visual value of this flow: colours, type, sizes and the styles made from them.
import { StyleSheet, type TextStyle } from 'react-native';
import type { Look } from '../../../variants/d/body/looks';

export const C = {
  paper: '#fcfbf7', mist: '#e4ecee', ink: '#193d38', soft: '#48625d', green: '#0b6957', pale: '#dbe9e3', onDark: '#fcfbf7', softOnDark: '#c3d3cf',
  lightWork: '#b7cbc6', line: '#8ba29c', lineSoft: '#c5d3d1', accent: '#a8501a', deepRaised: '#28514b', scrim: '#0d211ecc', clear: '#ffffff00', pressed: '#193d380f',
} as const;

/* ---------------- the person: plain clothes, even light, nothing behind them ---------------- */
const clothes = {
  main: ['#b98a74', '#b98a74', '#b98a74'], help: ['#b98a74', '#b98a74', '#b98a74'], halo: ['#ffffff', '#ffffff'],
  skin: '#c08d70', blush: '#c08d70', hair: '#4b3f39', face: '#3a302c', sock: '#dfe4e0', sole: '#e8ebe6', shadeTint: '#8d8f8a',
  steel: '#b9c4c5', plate: '#3f5753', plateInner: '#5a736e', bench: '#4c6661', shade: 0.24,
} as const;
export const personLook: Record<'paper' | 'deep', Look> = {
  paper: { ...clothes, sky: [C.paper, C.paper], disc: '#ffffff', mat: '#e7e6e1', matEdge: '#e7e6e1', top: '#5d7f85', trim: '#5d7f85', shorts: '#34504f', shoe: '#5b6b69', shadow: '#1d3d3a' },
  deep: { ...clothes, sky: [C.ink, C.ink], disc: '#dfe9e6', mat: C.ink, matEdge: C.ink, top: '#a9c0c0', trim: '#a9c0c0', shorts: '#6b8a8a', shoe: '#7f9693', shadow: '#06140f', plate: '#7d9792', plateInner: '#a3b7b3', bench: '#7d9792' },
};
export const personCss = { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block', touchAction: 'pan-y', cursor: 'grab' } as const;

/* ---------------- type ---------------- */
const face = { regular: 'AtkinsonNext400', strong: 'AtkinsonNext600', title: 'Bricolage700' } as const;
export type Role = 'title' | 'big' | 'lead' | 'body' | 'strong' | 'small' | 'strip' | 'stripStrong' | 'token' | 'note';
/** `cap` is how far a role grows with larger text. The week strip has seven days side by side, so its words grow little; the same words stand full size below it. */
export const TYPE: Record<Role, { style: TextStyle & { fontSize: number; lineHeight: number }; cap: number }> = {
  title: { style: { fontFamily: face.title, fontSize: 34, lineHeight: 38, letterSpacing: -0.4 }, cap: 1.4 },
  big: { style: { fontFamily: face.strong, fontSize: 30, lineHeight: 36, fontVariant: ['tabular-nums'] }, cap: 1.3 },
  lead: { style: { fontFamily: face.strong, fontSize: 19, lineHeight: 24 }, cap: 1.6 },
  body: { style: { fontFamily: face.regular, fontSize: 17, lineHeight: 24 }, cap: 2.4 },
  strong: { style: { fontFamily: face.strong, fontSize: 17, lineHeight: 23 }, cap: 1.6 },
  small: { style: { fontFamily: face.regular, fontSize: 16, lineHeight: 21 }, cap: 2.4 },
  strip: { style: { fontFamily: face.regular, fontSize: 15, lineHeight: 19 }, cap: 1.12 },
  stripStrong: { style: { fontFamily: face.strong, fontSize: 15, lineHeight: 19 }, cap: 1.12 },
  token: { style: { fontFamily: face.strong, fontSize: 14, lineHeight: 18, letterSpacing: -0.15 }, cap: 1.1 },
  note: { style: { fontFamily: face.strong, fontSize: 16, lineHeight: 21 }, cap: 1.4 },
};
export const creditType = { fontFamily: face.regular, fontSize: 11, lineHeight: 14 } as const;

/* ---------------- sizes ---------------- */
export const S = {
  gutter: 22, stripPad: 6, insetTop: 59, insetBottom: 34, insetTopSmall: 18, insetBottomSmall: 12, tall: 780, maxWidth: 440,
  /** The week: day name, then room for a workout whose height is its length. */
  dayHigh: 34, tokenRoom: 104, tokenFoot: 14, tokenGap: 4, tokenBetween: 4, tokenBase: 38, tokenPerMinute: 1.15, tokenLeast: 44, shareLeast: 34, shareMain: 62, slotHigh: 46,
  lift: 1.08, moveMs: 340, tabMs: 240, dragStart: 8, person: 230, big: 1.35, noteLines: 3, noteLinesBig: 4, noteFoot: 4, icon: 20, iconSmall: 16,
} as const;

export const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.mist, overflow: 'hidden' },
  stage: { flex: 1, width: '100%', maxWidth: S.maxWidth, alignSelf: 'center', overflow: 'hidden' },
  fill: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },

  head: { paddingHorizontal: S.gutter, paddingBottom: 8 },
  /** Its height is set in Week.tsx, so the week under it never moves when the words change. */
  noteRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  noteText: { flex: 1, paddingBottom: 2 },
  undo: { minHeight: 44, minWidth: 44, paddingHorizontal: 14, borderRadius: 22, backgroundColor: C.paper, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },

  strip: { paddingHorizontal: S.stripPad },
  days: { flexDirection: 'row' },
  day: { flex: 1, height: S.dayHigh + S.tokenRoom + S.tokenFoot, alignItems: 'center', paddingTop: 8 },
  tab: { position: 'absolute', top: 0, bottom: 0, backgroundColor: C.paper, borderTopLeftRadius: 16, borderTopRightRadius: 16 },
  faded: { opacity: 0.45 },
  token: { position: 'absolute', borderRadius: 13, alignItems: 'center', justifyContent: 'center', gap: 2, overflow: 'hidden' },
  slot: { position: 'absolute', borderRadius: 13, borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.line },
  slotHere: { borderColor: C.green, backgroundColor: '#0b69571a' },
  word: { position: 'absolute', textAlign: 'center' },
  strength: { backgroundColor: C.ink }, today: { backgroundColor: C.green }, light: { backgroundColor: C.lightWork },
  done: { backgroundColor: C.pale, borderWidth: 1.5, borderColor: C.green }, missed: { backgroundColor: C.clear, borderWidth: 1.5, borderColor: C.line, borderStyle: 'dashed' },
  changed: { position: 'absolute', height: 4, width: 24, marginLeft: -12, borderRadius: 2, backgroundColor: C.accent },
  lifted: { shadowColor: C.ink, shadowOpacity: 0.28, shadowRadius: 14, shadowOffset: { width: 0, height: 8 }, zIndex: 5 },

  panel: { flex: 1, backgroundColor: C.paper },
  panelBody: { paddingHorizontal: S.gutter, paddingTop: 18, paddingBottom: 20 },
  sub: { marginTop: 3 },
  moves: { marginTop: 14 },
  move: { minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 5, marginHorizontal: -10, paddingHorizontal: 10, borderRadius: 14 },
  moveWords: { flex: 1 },
  pressed: { backgroundColor: C.pressed },
  turned: { transform: [{ rotate: '180deg' }] },
  openMove: { marginBottom: 12 },
  person: { height: S.person, overflow: 'hidden', marginHorizontal: -S.gutter },
  cue: { marginTop: 10 },
  underPerson: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  textButton: { minHeight: 44, justifyContent: 'center', paddingRight: 12, alignSelf: 'flex-start' },
  para: { marginTop: 14 },
  choices: { marginTop: 14, gap: 6 },
  choice: { minHeight: 60, justifyContent: 'center', paddingVertical: 8, paddingHorizontal: 14, marginHorizontal: -14, borderRadius: 16 },
  choiceBest: { backgroundColor: C.pale },
  pair: { flexDirection: 'row', gap: 8, marginBottom: 14, flexWrap: 'wrap' },
  pick: { minHeight: 44, paddingHorizontal: 16, borderRadius: 22, justifyContent: 'center', backgroundColor: C.mist },
  pickOn: { backgroundColor: C.ink },

  foot: { flexDirection: 'row', gap: 10, paddingHorizontal: S.gutter, paddingTop: 10, backgroundColor: C.paper },
  footStacked: { flexDirection: 'column' },
  button: { minHeight: 56, borderRadius: 28, paddingHorizontal: 20, paddingVertical: 8, alignItems: 'center', justifyContent: 'center' },
  wide: { flex: 1 }, side: { minWidth: 112 },
  main: { backgroundColor: C.green }, quiet: { backgroundColor: C.mist }, bright: { backgroundColor: C.paper }, plain: { backgroundColor: C.clear }, raised: { backgroundColor: C.deepRaised },
  held: { opacity: 0.78 },
  center: { textAlign: 'center' },

  workout: { ...StyleSheet.absoluteFill, backgroundColor: C.ink },
  bar: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: S.gutter - 8 },
  barButton: { minHeight: 44, minWidth: 44, paddingHorizontal: 8, justifyContent: 'center' },
  workHead: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: S.gutter, gap: 4 },
  round: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  dim: { opacity: 0.35 },
  figure: { flex: 1, minHeight: 90 },
  credit: { paddingHorizontal: S.gutter },
  work: { paddingHorizontal: S.gutter, gap: 12, paddingTop: 8 },
  sets: { flexDirection: 'row', gap: 8, minHeight: 48, alignItems: 'center' },
  set: { flex: 1, minHeight: 48, borderRadius: 15, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: '#4d746d', paddingHorizontal: 4 },
  setNow: { borderColor: C.onDark }, setDone: { backgroundColor: C.deepRaised },
  steppers: { flexDirection: 'row', gap: 20 },
  stepper: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 60 },
  stepButton: { width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center', backgroundColor: C.deepRaised },
  stepValue: { alignItems: 'center', flex: 1 },
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: C.scrim, justifyContent: 'flex-end' },
  ask: { backgroundColor: C.paper, borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingHorizontal: S.gutter, paddingTop: 24, gap: 10 },
  askWords: { marginBottom: 8 },
});
