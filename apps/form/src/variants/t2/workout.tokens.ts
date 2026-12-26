import { StyleSheet } from 'react-native';
import { c, sp } from './tokens';

export const dial = {
  tall: 150, short: 114, reachOut: 40, ticks: 36, step: 24, tick: '#5A645B', tickMajor: '#8F998C', tickWidth: 2.6, reach: 7, reachMajor: 11,
  face: '#262B27', faceTop: '#38403A', reps: c.lime, kg: c.peach, light: 6, lightGlow: 11, lightAt: 11, lightRoom: 24,
} as const;

/** The line-up: a stretch of a very large ring, cropped by the edge of the screen. */
export const lineup = { pathWidth: 26, bulge: 34, bulgeNarrow: 14, inset: 34, insetNarrow: 27, pitchMax: 136, spotMax: 100, spotNarrow: 62, narrow: 380, light: c.lime, passMs: 2700 } as const;

/** Heights the live screen sets aside, so the ring can take everything that is left. */
export const room = { pausedRing: 316, pausedRingShort: 172, pausedX: 50, pausedY: 142, pausedYShort: 92, ringLarge: 204, ringLargeShort: 150, ringPerMark: 17, top: 52, title: 62, stepper: 50, tuck: 16, foot: 72, gaps: 18, gapsShort: 6, ringMin: 216, ringMax: 336, side: 14 } as const;

export const w = StyleSheet.create({
  screen: { flex: 1 },
  grow: { flex: 1 },
  shrink: { flexShrink: 1 },
  gutter: { paddingHorizontal: sp.gutter },
  /* before a workout */
  readyHead: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: sp.m, paddingHorizontal: sp.gutter, paddingTop: sp.s },
  readyHeadLarge: { paddingHorizontal: sp.gutter, paddingTop: sp.s, gap: sp.xs },
  minutes: { alignItems: 'flex-end' },
  minutesTight: { marginTop: -6 },
  lineup: { flexGrow: 1 },
  lane: { position: 'absolute', left: 0, top: 0 },
  moverAt: { position: 'absolute', left: 0, right: 0 },
  mover: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingRight: sp.s },
  moverLarge: { flexDirection: 'row', alignItems: 'center', gap: sp.m, paddingHorizontal: sp.gutter, paddingVertical: sp.s, minHeight: 72 },
  spot: { alignItems: 'center', justifyContent: 'center', backgroundColor: '#2B3329' },
  spotIn: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  spotLight: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: '#465A29', boxShadow: '0 0 36px rgba(210,252,104,0.38)' },
  moverText: { flexShrink: 1, flexGrow: 1 },
  linksLarge: { paddingHorizontal: sp.gutter, alignItems: 'flex-start' },
  readyFoot: { paddingHorizontal: sp.gutter, gap: 2 },
  links: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', columnGap: sp.l },
  /* during a workout */
  top: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: sp.m },
  topBtn: { minHeight: 48, borderRadius: 24, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 6 },
  topPause: { backgroundColor: c.lift2 },
  elapsed: { alignItems: 'center' },
  title: { minHeight: 62, paddingHorizontal: sp.gutter, justifyContent: 'center' },
  /* The ring can slide past the edge of the screen. It is cut off here, so nothing else on the page ever moves sideways. */
  stageLayer: { position: 'absolute', left: 0, right: 0, bottom: 0, overflow: 'hidden', alignItems: 'center' },
  stageRow: { alignItems: 'center', zIndex: 2 },
  corner: { position: 'absolute', right: 12, top: 0, zIndex: 3 },
  steps: { minHeight: 48, borderRadius: 24, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: c.lift2 },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: sp.l, zIndex: 3 },
  stepperText: { alignItems: 'center', flexShrink: 1 },
  dials: { flexDirection: 'row', justifyContent: 'space-evenly' },
  dialsLarge: { gap: sp.s, paddingHorizontal: sp.gutter },
  dialBox: { alignItems: 'center' },
  dialLayer: { position: 'absolute', left: 0, top: 0 },
  dialFace: { alignItems: 'center', justifyContent: 'center' },
  dialValue: { alignItems: 'center', justifyContent: 'center', marginTop: -14 },
  dialUnit: { marginTop: -5 },
  dialBtnAt: { position: 'absolute', bottom: -4 },
  dialBtn: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: c.lift3, borderWidth: 3, borderColor: c.night },
  dialBtnShort: { width: 48, height: 48, borderRadius: 24 },
  dialRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: sp.s, minHeight: 64 },
  dialRowBtn: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: c.lift3 },
  dialRowText: { flexShrink: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'center', columnGap: sp.s },
  foot: { paddingHorizontal: sp.gutter, paddingTop: sp.s },
  spacer: { flexGrow: 1 },
  over: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, zIndex: 5 },
  hold: { minHeight: 52 },
  /* every set logged: check, then finish */
  checksAt: { flexGrow: 0 },
  checks: { paddingHorizontal: sp.gutter, gap: 10, alignItems: 'stretch' },
  checksLarge: { paddingHorizontal: sp.gutter, gap: 10 },
  check: { minHeight: 92, borderRadius: 28, paddingHorizontal: 18, paddingVertical: 12, backgroundColor: c.lift, justifyContent: 'center', gap: 2 },
  checkLarge: { minHeight: 64 },
  /* already done today */
  doneToday: { flexDirection: 'row', alignItems: 'center', gap: sp.s, paddingTop: 2 },
  doneMark: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: c.lime },
  again: { minHeight: 60, borderRadius: 30 },
  large: { paddingBottom: sp.xl, gap: sp.s },
  stepsLarge: { paddingHorizontal: sp.gutter, flexDirection: 'row' },
  /* how to do it */
  how: { paddingHorizontal: sp.gutter, gap: sp.m },
  howArt: { alignItems: 'center', justifyContent: 'center' },
  howStep: { flexDirection: 'row', alignItems: 'center', gap: sp.m },
  howNumber: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: c.limeWash },
  howSets: { flexDirection: 'row', flexWrap: 'wrap', gap: sp.s },
  howSet: { borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8, backgroundColor: c.lift2 },
});
