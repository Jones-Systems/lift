import { StyleSheet } from 'react-native';
import { c, sp } from './tokens';

export const dial = {
  tall: 138, short: 112, ticks: 36, step: 24, tick: '#5A645B', tickMajor: '#8F998C', tickWidth: 2.6, reach: 7, reachMajor: 11,
  face: '#262B27', faceTop: '#38403A', reps: c.lime, kg: c.peach, light: 5,
} as const;

/** The line-up: a stretch of a very large ring, cropped by the edge of the screen. */
export const lineup = { path: '#3D4A2B', pathWidth: 26, dot: c.lime, dotSize: 5, bulge: 46, light: c.lime } as const;

/** Heights the live screen sets aside, so the ring can take everything that is left. */
export const room = { pausedRing: 168, pausedX: 58, pausedY: 86, top: 52, title: 62, stepper: 50, tuck: 16, foot: 72, gaps: 18, gapsShort: 6, ringMin: 216, ringMax: 336, side: 14 } as const;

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
  mover: { flexDirection: 'row', alignItems: 'center', gap: sp.m, paddingRight: sp.m },
  moverLarge: { flexDirection: 'row', alignItems: 'center', gap: sp.m, paddingHorizontal: sp.gutter, paddingVertical: sp.s, minHeight: 72 },
  spot: { alignItems: 'center', justifyContent: 'center', backgroundColor: '#2B3329' },
  spotLit: { backgroundColor: '#3B4A25', boxShadow: '0 0 34px rgba(210,252,104,0.22)' },
  moverText: { flexShrink: 1, flexGrow: 1 },
  readyFoot: { paddingHorizontal: sp.gutter, gap: 2 },
  links: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', columnGap: sp.l },
  /* during a workout */
  top: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: sp.m },
  topBtn: { minHeight: 48, borderRadius: 24, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 6 },
  topPause: { backgroundColor: c.lift2 },
  elapsed: { alignItems: 'center' },
  title: { minHeight: 62, paddingHorizontal: sp.gutter, justifyContent: 'center' },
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
  dialRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: sp.s, minHeight: 64 },
  dialRowBtn: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: c.lift3 },
  dialRowText: { flexShrink: 1, alignItems: 'center' },
  foot: { paddingHorizontal: sp.gutter, paddingTop: sp.s },
  spacer: { flexGrow: 1 },
  over: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, zIndex: 5 },
  hold: { minHeight: 52 },
  doneText: { paddingHorizontal: sp.xl, alignItems: 'center', gap: sp.xs },
  large: { paddingBottom: sp.xl },
  /* how to do it */
  how: { paddingHorizontal: sp.gutter, gap: sp.m },
  howArt: { alignItems: 'center', justifyContent: 'center' },
  howStep: { flexDirection: 'row', alignItems: 'center', gap: sp.m },
  howNumber: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: c.limeWash },
  howSets: { flexDirection: 'row', flexWrap: 'wrap', gap: sp.s },
  howSet: { borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8, backgroundColor: c.lift2 },
});
