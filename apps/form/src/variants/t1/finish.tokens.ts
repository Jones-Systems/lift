import { StyleSheet } from 'react-native';
import { c, sp } from './tokens';

export const fin = {
  hillBack: '#CDDAC8', hill: '#D8E3CE', sunTone: '#EEDFB8',
  fallAt: 900, fall: 7600, count: 1100, countAt: 120, press: 1000, pressAt: 1500, sun: 0.6, figure: 0.66, below: 316, belowShort: 262, number: 50, numberShort: 42,
  labelTitle: 16, labelText: 14.5, labelLine: 1.28,
} as const;

export const finish = StyleSheet.create({
  fill: { flex: 1 },
  page: { flex: 1, backgroundColor: c.paper },
  free: { position: 'absolute' },
  cover: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
  scroll: { flexGrow: 1 },
  art: { alignItems: 'center', overflow: 'hidden' },
  sprig: { position: 'absolute', top: 6, alignSelf: 'center' },
  labelAt: { position: 'absolute', right: 8, bottom: -14, zIndex: 1 },
  label: { backgroundColor: c.page, paddingVertical: 7, paddingHorizontal: 10, borderWidth: 1, borderColor: '#CFC4AA', borderRadius: 2, transform: [{ rotate: '-1.2deg' }], boxShadow: '0 1px 3px rgba(34,48,42,0.14)' },
  labelTitle: { fontFamily: 'Newsreader600', fontWeight: 'normal' },
  words: { flex: 1, paddingHorizontal: sp.gutter, justifyContent: 'space-evenly', gap: sp.xs },
  sums: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: 17 },
  sum: { flexDirection: 'row', alignItems: 'baseline', columnGap: 7 },
  num: { fontVariant: ['tabular-nums'] },
  foot: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: sp.gutter, paddingTop: sp.s },
  footLarge: { flexDirection: 'column', alignItems: 'stretch' },
  main: { flexGrow: 1, flexShrink: 1, paddingHorizontal: 18 },
  tape: { position: 'absolute', width: 58, height: 20, backgroundColor: '#E4D8BDE0', borderRadius: 1 },
});
