// Measurements for the T10 Plan screen: one winding thread with the moves as lights either side of it. Points.
import { StyleSheet } from 'react-native';
import { g, size10, sp } from './kit.tokens';

export const lane = {
  orb: 92, figure: 91, halo: 176, thread: 3.5, margin: 13, sway: 9, stride: 130, pad: 40, row: 124, top: 62, gap: 20, leave: 58, leaveCrisp: 22,
  /** How far each light sits in from its edge, so the path wanders rather than ticks from side to side. */
  drift: [0, 6, 22, 2, 14, 8], driftNarrow: [0, 2, 8, 0, 4, 2], bead: 4.6, beadRing: 45,
  driftEdit: [0, 26, 10, 34, 4, 22], driftEditNarrow: [0, 12, 4, 16, 2, 10], bend: 0.52,
  /** Rows passing each other, and a swapped-in move arriving once its sheet has left. Milliseconds. */
  slide: 340, passDim: 0.72, arriveWait: 280, arrive: 720, sameSide: 40, arriveStep: 16, noteRoom: 78,
} as const;
export const open = { figure: 0.8, figureMost: 310, spread: 1.7, set: 66, air: 0.2, column: 88, columnNarrow: 82, stepper: 146, value: 44, indent: 12 } as const;
export const soon = { head: 76, leave: 14, land: 20, pad: 12, ball: 50, halo: 130, row: 104, add: 60 } as const;
export const quiet = { moon: 64, halo: 340, height: 250, water: 172, stars: [[0.14, 0.2, 2], [0.27, 0.46, 1.4], [0.72, 0.12, 1.6], [0.86, 0.36, 2.2], [0.64, 0.5, 1.2], [0.4, 0.1, 1.3]] } as const;
export const library = { ball: 72, figure: 64, area: 66, areaFigure: 60, areaHalo: 114, areaColumn: 66 } as const;
export const bar = { height: 68, fade: 20 } as const;

export const sp10 = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', flexWrap: 'wrap', columnGap: sp.s12, paddingHorizontal: size10.gutter },
  head: { paddingHorizontal: size10.gutter, paddingTop: sp.s12, gap: sp.s2 },
  doneRow: { flexDirection: 'row', alignItems: 'center', gap: sp.s8 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: sp.s10, paddingTop: sp.s12 },
  fits: { maxWidth: '100%' },
  bar: { minHeight: bar.height, flexDirection: 'row', alignItems: 'center', gap: sp.s12, paddingHorizontal: size10.gutter },
  lane: { marginTop: sp.s12 },
  row: { borderRadius: 50, flexDirection: 'row', alignItems: 'center', gap: sp.s16, minHeight: lane.row, paddingHorizontal: size10.gutter },
  rowTall: { alignItems: 'flex-start', paddingVertical: sp.s16 },
  back: { flexDirection: 'row-reverse' },
  orb: { width: lane.orb, height: lane.orb, alignItems: 'center', justifyContent: 'center' },
  words: { flex: 1, gap: sp.s2 },
  /** The move being moved passes in front of the others. */
  front: { zIndex: 1 },
  /** The page itself decides where it stays while rows change places, not the browser. */
  steady: { overflowAnchor: 'none' } as object,
  editHint: { paddingHorizontal: size10.gutter, paddingTop: sp.s4, paddingBottom: sp.s8 },
  tools: { flexDirection: 'row', flexWrap: 'wrap', gap: sp.s8, paddingBottom: sp.s24 },
  swap: { flexGrow: 1, paddingHorizontal: sp.s12 },
  panel: { paddingBottom: sp.s28, gap: sp.s16 },
  stage: { alignItems: 'center' },
  hint: { flexDirection: 'row', alignItems: 'center', gap: sp.s6, minHeight: 20 },
  step: { flexDirection: 'row', alignItems: 'baseline', gap: sp.s12 },
  steps: { gap: sp.s8 },
  feel: { flexDirection: 'row', alignItems: 'center', gap: sp.s10 },
  sets: { flexDirection: 'row', paddingHorizontal: sp.s16 },
  setsAround: { marginHorizontal: -sp.s16 },
  set: { borderRadius: 26, alignItems: 'center', gap: sp.s6, paddingVertical: sp.s4 },
  setThread: { position: 'absolute', left: sp.s16 },
  steppers: { flexDirection: 'row', flexWrap: 'wrap', columnGap: sp.s24, rowGap: sp.s12 },
  stepper: { flexGrow: 1, flexBasis: open.stepper, gap: sp.s2 },
  noWeight: { justifyContent: 'flex-end', minHeight: size10.target, paddingBottom: sp.s12 },
  stepperWide: { flexBasis: '100%' },
  stepperValue: { flexShrink: 1, minWidth: open.value, alignItems: 'center' },
  setActions: { flexDirection: 'row', flexWrap: 'wrap', gap: sp.s10 },
  soonHead: { paddingHorizontal: size10.gutter, minHeight: soon.head, justifyContent: 'center' },
  soon: { borderRadius: 40, flexDirection: 'row', alignItems: 'center', gap: sp.s16, minHeight: soon.row, paddingHorizontal: size10.gutter },
  soonTall: { alignItems: 'flex-start', paddingVertical: soon.pad },
  soonLight: { width: lane.orb, alignItems: 'center', justifyContent: 'center' },
  quiet: { height: quiet.height, alignItems: 'center' },
  list: { gap: sp.s12, paddingBottom: sp.s8 },
  listRow: { borderRadius: 36, flexDirection: 'row', alignItems: 'center', gap: sp.s16, minHeight: library.ball + 8 },
  areas: { flexDirection: 'row', flexWrap: 'wrap', gap: sp.s4, paddingTop: sp.s20, paddingBottom: sp.s16 },
  area: { borderRadius: 30, flexGrow: 1, alignItems: 'center', gap: sp.s4, minHeight: 88, justifyContent: 'center' },
  areaBall: { width: library.area, height: library.area, alignItems: 'center', justifyContent: 'center' },
  mini: { width: library.ball, height: library.ball, alignItems: 'center', justifyContent: 'center' },
  plus: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: g.veilStrong },
});
