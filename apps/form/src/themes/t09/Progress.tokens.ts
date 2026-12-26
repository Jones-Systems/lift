// Measurements and styles for T9's Progress and History screens.
import { StyleSheet } from 'react-native';
import { c, round09, size09, sp } from './kit.tokens';

export const chart09 = { plot: 190, plotCompact: 150, minBar: 10, barMax: 54, pebble: 15, pebbleGap: 3, minutesPlot: 150, snack: '#F5B51E' } as const;

export const ps = StyleSheet.create({
  content: { paddingBottom: sp.s32 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: sp.s12, paddingHorizontal: size09.gutter },
  // The total sits on a great blue hill that the chart grows out of.
  hill: { backgroundColor: c.blue, borderBottomLeftRadius: 56, borderBottomRightRadius: 56, paddingBottom: sp.s24 },
  hillClip: { ...StyleSheet.absoluteFill, overflow: 'hidden', borderBottomLeftRadius: 56, borderBottomRightRadius: 56 },
  discNext: { marginLeft: -14 },
  discLow: { marginLeft: -14, marginTop: 26 },
  keyPebble: { width: 28, height: 15, marginTop: 0 },
  keySnack: { width: 18, height: 18, marginTop: 0 },
  snackSize: { width: 18, height: 18 },
  weekday: { marginBottom: -4 },
  hillSun: { position: 'absolute', width: 150, height: 150, borderRadius: 75, backgroundColor: c.sun, right: -52 },
  hillSunSmall: { right: -78 },
  range: { flexDirection: 'row', marginHorizontal: size09.gutter, backgroundColor: c.blueDeep, borderRadius: round09.pill, padding: sp.s4, minHeight: 60 },
  rangeThumb: { position: 'absolute', top: sp.s4, bottom: sp.s4, left: sp.s4, borderRadius: round09.pill, backgroundColor: c.white },
  rangeItem: { minHeight: 52, alignItems: 'center', justifyContent: 'center', paddingHorizontal: sp.s4 },
  bars: { flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: sp.s12, marginTop: sp.s8 },
  barSlot: { alignItems: 'center', justifyContent: 'flex-end' },
  bar: { borderTopLeftRadius: 26, borderTopRightRadius: 26, borderBottomLeftRadius: 10, borderBottomRightRadius: 10, transformOrigin: 'bottom' },
  emptyDot: { width: 12, height: 12, borderRadius: 6, borderWidth: 2, borderColor: c.white },
  chips: { gap: sp.s8, paddingHorizontal: size09.gutter, paddingVertical: sp.s4 },
  chip: { minHeight: size09.target, paddingHorizontal: sp.s20, borderRadius: round09.pill, flexDirection: 'row', alignItems: 'center', gap: sp.s8 },
  mark: { width: 16, height: 16 },
  minutes: { marginHorizontal: sp.s12, marginTop: sp.s24, borderRadius: 40, backgroundColor: c.white, paddingVertical: sp.s24 },
  column: { minHeight: 60, alignItems: 'center', justifyContent: 'flex-end' },
  key: { flexDirection: 'row', flexWrap: 'wrap', gap: sp.s20, paddingHorizontal: sp.s20, paddingTop: sp.s16 },
  pebble: { borderRadius: 8, backgroundColor: c.blue, marginTop: chart09.pebbleGap },
  snack: { borderRadius: 999, backgroundColor: chart09.snack, borderWidth: 2, borderColor: '#8A5A00', marginTop: chart09.pebbleGap },
  suns: { flexDirection: 'row', justifyContent: 'center', marginTop: sp.s28 },
  sunDisc: { alignItems: 'center', justifyContent: 'center', padding: sp.s8 },
  // History
  sticky: { backgroundColor: c.day, paddingBottom: sp.s8 },
  month: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', paddingHorizontal: size09.gutter, paddingTop: sp.s24, paddingBottom: sp.s8, gap: sp.s12 },
  entry: { flexDirection: 'row', alignItems: 'center', gap: sp.s16, paddingVertical: sp.s8, paddingHorizontal: size09.gutter, minHeight: 76 },
  dateDisc: { width: 62, height: 62, borderRadius: 31, alignItems: 'center', justifyContent: 'center' },
  dateSnack: { width: 62, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  entryLarge: { flexDirection: 'column', alignItems: 'flex-start', gap: sp.s6, paddingVertical: sp.s12 },
  entryWords: { alignSelf: 'stretch' },
  dateWide: { borderRadius: 999, paddingHorizontal: sp.s16, paddingVertical: sp.s4 },
  recordTop: { paddingBottom: sp.s24, borderBottomLeftRadius: 56, borderBottomRightRadius: 56, overflow: 'hidden' },
  recordStats: { flexDirection: 'row', flexWrap: 'wrap', gap: sp.s8, paddingHorizontal: size09.gutter },
  stat: { borderRadius: round09.pill, paddingHorizontal: sp.s16, minHeight: 48, paddingVertical: sp.s8, flexDirection: 'row', alignItems: 'center', gap: sp.s8, backgroundColor: c.white },
  recordMove: { flexDirection: 'row', gap: sp.s12, paddingHorizontal: size09.gutter, paddingVertical: sp.s12, alignItems: 'center' },
  moveDisc: { width: 88, height: 88, borderRadius: 44, overflow: 'hidden', alignItems: 'center', justifyContent: 'flex-end' },
  setToken: { borderRadius: round09.pill, minHeight: 40, paddingHorizontal: sp.s12, paddingVertical: sp.s6, justifyContent: 'center' },
});
