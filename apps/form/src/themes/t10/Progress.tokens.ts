// Measurements and styles for T10's Progress and History screens.
import { StyleSheet } from 'react-native';
import { g, size10, sp } from './kit.tokens';

export const chart10 = { plot: 210, plotCompact: 160, padTop: 34, padFoot: 38, padX: 30, dot: 5, label: 72, threadX: 92, halo: 56, orbit: 230, orbitCompact: 200, orbitMost: 390, edge: 86, minuteWide: 12 } as const;

export const ps = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: sp.s12, paddingHorizontal: size10.gutter, minHeight: size10.target },
  headline: { paddingHorizontal: size10.gutter, marginTop: sp.s4 },
  chart: { marginTop: sp.s4 },
  hit: { position: 'absolute', top: 0 },
  hitBody: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  valueLabel: { position: 'absolute', alignItems: 'center' },
  axis: { flexDirection: 'row', marginTop: sp.s2 },
  tabs: { flexDirection: 'row', justifyContent: 'space-around', marginTop: sp.s16, paddingHorizontal: sp.s8 },
  tab: { minHeight: size10.target, alignItems: 'center', justifyContent: 'center', paddingHorizontal: sp.s8 },
  tabLine: { height: 3, borderRadius: 2, width: 30, backgroundColor: g.mint, marginTop: sp.s4 },
  chips: { gap: sp.s4, paddingHorizontal: sp.s12 },
  chip: { minHeight: size10.target, borderRadius: 999, paddingHorizontal: sp.s16, flexDirection: 'row', alignItems: 'center', gap: sp.s8 },
  star: { width: 10, height: 10, borderRadius: 5 },
  minutes: { marginTop: sp.s40, alignItems: 'center' },
  middle: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  key: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: sp.s20, marginTop: sp.s8, paddingHorizontal: size10.gutter },
  keyMark: { width: 22, height: 8, borderRadius: 4 },
  keyDot: { width: 12, height: 12, borderRadius: 6 },
  // History
  month: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', paddingRight: size10.gutter, paddingTop: sp.s24, paddingBottom: sp.s4, gap: sp.s12 },
  thread: { position: 'absolute', left: 45, top: 0, bottom: 0, width: 2, borderRadius: 1, backgroundColor: g.faint, opacity: 0.6, transformOrigin: 'top' },
  entry: { flexDirection: 'row', alignItems: 'center', gap: sp.s8, minHeight: 74, paddingRight: size10.gutter, paddingVertical: sp.s6 },
  entryLight: { width: 92, alignItems: 'center', justifyContent: 'center' },
  entryDot: { boxShadow: '0 0 14px rgba(165,244,236,0.5)' },
  date: { minWidth: 58 },
  recordFigure: { alignItems: 'center' },
  facts: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: sp.s24, rowGap: sp.s8, paddingHorizontal: size10.gutter, marginTop: sp.s8 },
  move: { flexDirection: 'row', alignItems: 'center', gap: sp.s8, paddingHorizontal: size10.gutter, marginTop: sp.s16 },
  beads: { flexDirection: 'row', flexWrap: 'wrap', gap: sp.s6, marginTop: sp.s6 },
  bead: { borderRadius: 999, minHeight: 36, paddingHorizontal: sp.s12, paddingVertical: sp.s4, justifyContent: 'center' },
});
