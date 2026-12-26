import { StyleSheet } from 'react-native';
import { c, sp } from './tokens';

export const progress = StyleSheet.create({
  page: { paddingBottom: sp.xxl },
  lead: { paddingHorizontal: sp.gutter, paddingTop: 10 },
  figureRow: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: 10 },
  top: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', paddingLeft: sp.gutter - 10, paddingRight: sp.gutter },
  metrics: { flexDirection: 'row', columnGap: 4 },
  words: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: sp.gutter - 10, columnGap: 4 },
  word: { minHeight: 48, paddingHorizontal: 10, justifyContent: 'center' },
  underline: { position: 'absolute', left: 8, right: 8, bottom: 5, height: 8 },
  filters: { gap: 8, paddingHorizontal: sp.gutter, paddingVertical: 4 },
  filter: { minHeight: 48, borderRadius: 24, paddingHorizontal: 18, justifyContent: 'center', backgroundColor: c.wash },
  filterOn: { backgroundColor: c.green },
  legend: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: 18, minHeight: 56, paddingHorizontal: sp.gutter },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  chart: { marginTop: 6 },
  caption: { alignItems: 'center', minHeight: 54, paddingHorizontal: sp.gutter, paddingTop: 6 },
  captionLarge: { paddingTop: 20 },
  label: { position: 'absolute', alignItems: 'center' },
  column: { position: 'absolute', top: 0, bottom: 0 },
  mark: { position: 'absolute' },
  climber: { position: 'absolute' },
  garden: { backgroundColor: c.sage, marginTop: 26, paddingTop: 30, paddingBottom: 30, paddingHorizontal: sp.gutter, borderTopLeftRadius: 120, borderTopRightRadius: 34, borderBottomLeftRadius: 30, borderBottomRightRadius: 90, gap: 14 },
  gardenRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  gardenWords: { flex: 1, gap: 6 },
  gardenPad: { paddingLeft: 26 },
  empty: { alignItems: 'center', padding: sp.gutter, gap: sp.l },
});
/** Chart geometry in points. `numbers` is the room kept above the highest point for its number. */
export const chart = {
  height: 214, heightShort: 158, side: 34, numbers: 40, axis: 30, dot: 12, dotOn: 20, dotSmall: 8, bar: '#7F9F80', barWidth: 20, snackGap: 3, labelWidth: 64, labelWidthLarge: 118, line: 2.6,
  green: c.green, wash: c.leafLight, washDeep: c.leaf, berry: c.clay, soil: c.sageDeep,
  hillFar: c.sky, hillMid: c.sageDeep, hillNear: c.leafLight, sun: c.sun, climber: 84,
} as const;
