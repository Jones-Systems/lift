import { StyleSheet } from 'react-native';
import { c, sp } from './tokens';

export const fin = {
  sky: '#FCEFD3', hillBack: '#CFDFCB', hill: c.sage, sheetTone: '#FFFDF7', petals: ['#C4694A', '#F0C063', '#E3A088', '#94B58F', '#7F9FB4', '#FFFDF7'],
  drift: 4000, count: 1100, countAt: 120, press: 1000, pressAt: 1500, sun: 0.62, figure: 0.66, below: 316, belowShort: 262, number: 50, numberShort: 42,
} as const;

export const finish = StyleSheet.create({
  fill: { flex: 1 },
  page: { flex: 1, backgroundColor: c.paper },
  free: { position: 'absolute' },
  cover: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
  scroll: { flexGrow: 1 },
  art: { alignItems: 'center', overflow: 'hidden' },
  sprig: { position: 'absolute', top: 6, alignSelf: 'center' },
  sky: { position: 'absolute', left: 0, right: 0, overflow: 'hidden' },
  words: { flex: 1, paddingHorizontal: sp.gutter, justifyContent: 'space-evenly', gap: sp.xs },
  sums: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: 17 },
  sum: { flexDirection: 'row', alignItems: 'baseline', columnGap: 7 },
  num: { fontVariant: ['tabular-nums'] },
  foot: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: sp.gutter, paddingTop: sp.s },
  footLarge: { flexDirection: 'column', alignItems: 'stretch' },
  main: { flexGrow: 1, flexShrink: 1, paddingHorizontal: 18 },
  tape: { position: 'absolute', width: 58, height: 20, backgroundColor: '#F2D79ACC', borderRadius: 2 },
});
