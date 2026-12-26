// Measurements and styles for T9's Progress and History screens.
import { StyleSheet } from 'react-native';
import { c, round09, size09, sp } from './kit.tokens';

export const chart09 = { plot: 190, plotCompact: 150, minBar: 10, barMax: 54, minuteWide: 40, minutesPlot: 124, snack: '#C98612' } as const;

export const ps = StyleSheet.create({
  content: { paddingBottom: sp.s32 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: sp.s12, paddingHorizontal: size09.gutter },
  // The total sits on a great blue hill that the chart grows out of.
  hill: { backgroundColor: c.blue, borderBottomLeftRadius: 56, borderBottomRightRadius: 56, paddingBottom: sp.s24 },
  discLow: { marginLeft: 4, marginTop: 18 },
  keyMark: { width: 20, height: 14, borderRadius: 7 },
  weekday: { marginBottom: -4 },
  // A ring of light around the Aa button.
  hillSun: { position: 'absolute', width: 84, height: 84, borderRadius: 42, backgroundColor: c.sun, left: -14, top: -14 },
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
  minuteWork: { borderRadius: 8, backgroundColor: c.blue, transformOrigin: 'bottom' },
  minuteTop: { borderTopLeftRadius: 16, borderTopRightRadius: 16 },
  minuteSnack: { borderRadius: 5, borderTopLeftRadius: 14, borderTopRightRadius: 14, marginBottom: 3, backgroundColor: chart09.snack, transformOrigin: 'bottom' },
  suns: { flexDirection: 'row', justifyContent: 'center', marginTop: sp.s28 },
  sunDisc: { alignItems: 'center', justifyContent: 'center', padding: sp.s8 },
  // History
  sticky: { backgroundColor: c.day, paddingBottom: sp.s8 },
  month: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', paddingHorizontal: size09.gutter, paddingTop: sp.s24, paddingBottom: sp.s8, gap: sp.s12 },
  entry: { flexDirection: 'row', alignItems: 'center', gap: sp.s16, paddingVertical: sp.s8, paddingHorizontal: size09.gutter, minHeight: 76 },
  dateDisc: { width: 62, height: 62, borderRadius: 31, alignItems: 'center', justifyContent: 'center' },
  dateSnack: { minWidth: 62, paddingHorizontal: sp.s8, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  entryLarge: { flexDirection: 'column', alignItems: 'flex-start', gap: sp.s6, paddingVertical: sp.s12 },
  bolt: { flexShrink: 0 },
  facts: { flexDirection: 'row', flexWrap: 'wrap', columnGap: sp.s16 },
  recordTall: { flexDirection: 'column', alignItems: 'flex-start' },
  ghost: { opacity: 0 },
  onTop: { position: 'absolute', left: 0, right: 0, top: 0 },
  entryWords: { alignSelf: 'stretch' },
  dateWide: { borderRadius: 999, paddingHorizontal: sp.s16, paddingVertical: sp.s4 },
  recordTop: { paddingBottom: sp.s24, borderBottomLeftRadius: 56, borderBottomRightRadius: 56, overflow: 'hidden' },
  recordStats: { flexDirection: 'row', flexWrap: 'wrap', gap: sp.s8, paddingHorizontal: size09.gutter },
  stat: { borderRadius: round09.pill, paddingHorizontal: sp.s16, minHeight: 48, paddingVertical: sp.s8, flexDirection: 'row', alignItems: 'center', gap: sp.s8, backgroundColor: c.white },
  recordMove: { flexDirection: 'row', gap: sp.s12, paddingHorizontal: size09.gutter, paddingVertical: sp.s12, alignItems: 'center' },
  moveDisc: { width: 88, height: 88, borderRadius: 44, overflow: 'hidden', alignItems: 'center', justifyContent: 'flex-end' },
  setToken: { borderRadius: round09.pill, minHeight: 40, paddingHorizontal: sp.s12, paddingVertical: sp.s6, justifyContent: 'center' },
});
