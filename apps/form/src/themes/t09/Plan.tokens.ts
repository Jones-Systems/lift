// T9 Clear Access: measurements for the plan, its rows, its set tokens and its editor.
import { StyleSheet } from 'react-native';
import { c, round09, size09, sp } from './kit.tokens';

export const planSize = {
  side: 16, head: { figure: 138, figureSmall: 112, sun: 116, sunSmall: 94 },
  disc: 84, discEdit: 72, sway: 14, swaySmall: 6, scene: 216, sceneCompact: 168, rowGap: 10, pad: 16,
  token: 100, tokenGap: 6, tokenDisc: 96, tokenLeast: 0.84, tokenGround: 0.5, editToken: 76, editGround: 0.48,
  noteRoom: 92, next: 226, nextFigure: 176, restFace: 170, restFaceSmall: 128, scenery: 236, scenerySmall: 180,
  library: 118, largeFrom: 1.4, openAt: 86, columns: 14, stepDisc: 36,
} as const;

const pill = { flexDirection: 'row', alignItems: 'center', borderRadius: round09.pill } as const;
export const p = StyleSheet.create({
  page: { paddingBottom: sp.s40 },
  head: { flexDirection: 'row', alignItems: 'center', gap: sp.s12, paddingHorizontal: sp.s20 },
  /* the chosen day */
  day: { marginHorizontal: planSize.side, marginTop: sp.s12, borderRadius: 44, paddingTop: sp.s20, paddingBottom: 46, paddingLeft: sp.s20, flexDirection: 'row', alignItems: 'center', overflow: 'hidden' },
  dayWords: { flex: 1, gap: sp.s2, paddingRight: sp.s4 },
  dayFigure: { alignItems: 'center', justifyContent: 'flex-end' },
  daySun: { position: 'absolute', borderRadius: 999 },
  underWay: { paddingHorizontal: sp.s28, paddingTop: sp.s12 },
  dayButtons: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: sp.s10, marginTop: -36, paddingHorizontal: sp.s10 },
  /* rows */
  rows: { paddingHorizontal: planSize.side, paddingTop: sp.s24, gap: planSize.rowGap },
  row: { flexDirection: 'row', alignItems: 'center', gap: sp.s10, borderRadius: 44, paddingRight: sp.s10, minHeight: planSize.disc },
  rowStack: { flexDirection: 'column', alignItems: 'flex-start', padding: sp.s20, gap: sp.s8 },
  rowArrowStack: { position: 'absolute', right: sp.s20, top: sp.s20 },
  rowDisc: { alignItems: 'center', justifyContent: 'flex-end' },
  rowArrow: { width: 32, height: 32, borderRadius: 16, backgroundColor: c.white, alignItems: 'center', justifyContent: 'center' },
  /* an open row */
  open: { borderRadius: 42, paddingBottom: sp.s20, overflow: 'hidden' },
  openHead: { flexDirection: 'row', alignItems: 'center', gap: sp.s12, paddingTop: sp.s16, paddingLeft: sp.s20, paddingRight: sp.s12 },
  cue: { paddingHorizontal: sp.s20, paddingTop: sp.s4 },
  steps: { paddingHorizontal: sp.s20, paddingTop: sp.s12, gap: sp.s10 },
  step: { flexDirection: 'row', alignItems: 'center', gap: sp.s12 },
  stepDisc: { alignItems: 'center', justifyContent: 'center' },
  sets: { alignItems: 'flex-end', gap: planSize.tokenGap, paddingHorizontal: planSize.pad, paddingTop: sp.s16, paddingBottom: sp.s4, flexGrow: 1, justifyContent: 'center' },
  token: { alignItems: 'center', gap: sp.s4 },
  tokenDisc: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  tokenGround: { position: 'absolute', left: '-20%', right: '-20%', borderTopLeftRadius: 999, borderTopRightRadius: 999 },
  tokenChip: { ...pill, paddingHorizontal: sp.s10, paddingVertical: sp.s2, marginTop: -sp.s16 },
  tokenRing: { position: 'absolute', borderWidth: 4, borderColor: c.ink },
  tokenUnit: { marginTop: -sp.s2 },
  tokenAdd: { alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderStyle: 'dashed', borderColor: c.ink },
  swap: { alignSelf: 'center', marginTop: sp.s16, maxWidth: '92%' },
  /* editing */
  bar: { flexDirection: 'row', alignItems: 'center', gap: sp.s12, paddingHorizontal: sp.s20, paddingBottom: sp.s12, backgroundColor: c.sun, borderBottomLeftRadius: 36, borderBottomRightRadius: 36 },
  editHead: { flexDirection: 'row', alignItems: 'center', gap: sp.s8, paddingRight: sp.s8, minHeight: 84 },
  editHeadPress: { flexDirection: 'row', alignItems: 'center', gap: sp.s10, minHeight: 84, paddingLeft: sp.s6 },
  arrows: { flexDirection: 'row' },
  arrowsWide: { paddingLeft: sp.s16, paddingBottom: sp.s8, gap: sp.s8 },
  dials: { gap: sp.s10, paddingHorizontal: planSize.pad, paddingTop: sp.s12 },
  dial: { ...pill, justifyContent: 'space-between', backgroundColor: c.white, padding: sp.s4 },
  dialValue: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'center', columnGap: sp.s6 },
  actions: { flexDirection: 'row', alignItems: 'flex-start', paddingTop: sp.s16, paddingHorizontal: sp.s4, gap: sp.s4 },
  action: { alignItems: 'center', gap: sp.s4 },
  actionStack: { flexDirection: 'row', width: '100%', gap: sp.s12, paddingHorizontal: sp.s8 },
  actionsStack: { flexDirection: 'column', alignItems: 'stretch', gap: sp.s12 },
  actionWords: { flexShrink: 1 },
  editFoot: { alignItems: 'center', gap: sp.s16, paddingTop: sp.s24, paddingHorizontal: sp.s20 },
  /* rest and finished days */
  scenery: { marginHorizontal: planSize.side, marginTop: sp.s12, borderRadius: 48, overflow: 'hidden', alignItems: 'center' },
  sceneryWords: { paddingHorizontal: sp.s24, paddingTop: sp.s16, gap: sp.s4, alignItems: 'center' },
  zed: { position: 'absolute' },
  numbers: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: sp.s10, marginTop: -34, paddingHorizontal: sp.s16 },
  number: { minWidth: 104, borderRadius: 40, paddingVertical: sp.s12, paddingHorizontal: sp.s16, alignItems: 'center', backgroundColor: c.white, boxShadow: '0 6px 16px rgba(17,35,60,0.10)' },
  doneTitle: { flexDirection: 'row', alignItems: 'center', gap: sp.s10 },
  doneMoves: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: sp.s12, paddingTop: sp.s24, paddingHorizontal: sp.s16 },
  doneMove: { alignItems: 'center', gap: sp.s4, width: 100 },
  offer: { alignItems: 'center', gap: sp.s12, paddingTop: sp.s20, paddingHorizontal: sp.s20 },
  /* coming up */
  sectionHead: { paddingHorizontal: sp.s20, paddingTop: sp.s32 },
  nextRow: { gap: sp.s12, paddingHorizontal: planSize.side, paddingTop: sp.s16, paddingBottom: sp.s8, alignItems: 'flex-start' },
  next: { borderRadius: 46, paddingBottom: sp.s20, backgroundColor: c.white, overflow: 'hidden' },
  nextWords: { paddingHorizontal: sp.s20, paddingTop: sp.s8, gap: sp.s2 },
  nextWhen: { position: 'absolute', left: sp.s12, top: sp.s12, backgroundColor: c.white, borderRadius: 999, paddingHorizontal: sp.s16, paddingVertical: sp.s8 },
  /* the library */
  areas: { gap: sp.s8, paddingBottom: sp.s16 },
  area: { ...pill, gap: sp.s8, minHeight: size09.target, paddingHorizontal: sp.s20, borderWidth: 3 },
  areaShape: { width: 18, height: 18, borderRadius: 9 },
  library: { flexDirection: 'row', flexWrap: 'wrap', gap: planSize.columns },
  book: { borderRadius: 40, alignItems: 'center', paddingTop: sp.s10, paddingBottom: sp.s16, paddingHorizontal: sp.s8, gap: sp.s4 },
  bookSun: { position: 'absolute', borderRadius: 999, top: sp.s12 },
});
