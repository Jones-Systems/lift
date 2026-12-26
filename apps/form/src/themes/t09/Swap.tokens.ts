// T9 Clear Access: measurements for swapping one move for another, and for the still figure used in rows and marks.
import { StyleSheet } from 'react-native';
import { c, sp } from './kit.tokens';

export const figureTone = { skin: c.skin, shirt: c.blue, trousers: c.ink, shoe: c.coral, hair: c.hair, edge: c.white, bar: c.soft } as const;
export const HAIR = 'M-11.5 -66 C-15 -80 -7 -87 2 -86.5 C11 -86 15.5 -80 13.5 -74.5 C8 -78.5 0 -77 -4.5 -72 C-5.5 -68 -8.5 -65 -11.5 -66 Z';
export const swapSize = { best: 210, other: 150, gap: 14 } as const;

export const w = StyleSheet.create({
  list: { gap: sp.s24, paddingTop: sp.s16 },
  best: { borderRadius: 44, paddingBottom: sp.s20, backgroundColor: c.white, overflow: 'hidden' },
  bestTag: { position: 'absolute', left: sp.s16, top: -sp.s16, flexDirection: 'row', alignItems: 'center', gap: sp.s6, backgroundColor: c.ink, borderRadius: 999, paddingVertical: sp.s6, paddingLeft: sp.s12, paddingRight: sp.s16 },
  words: { paddingHorizontal: sp.s20, paddingTop: sp.s12, gap: sp.s4 },
  others: { flexDirection: 'row', alignItems: 'flex-start', gap: 14 },
  stack: { flexDirection: 'column', alignItems: 'stretch', gap: sp.s20 },
  other: { borderRadius: 38, paddingBottom: sp.s16, backgroundColor: c.white, overflow: 'hidden' },
  otherWords: { paddingHorizontal: sp.s16, paddingTop: sp.s10, gap: sp.s4 },
  choose: { flexDirection: 'row', alignItems: 'center', gap: sp.s8, alignSelf: 'flex-start', borderRadius: 999, backgroundColor: c.blueWash, marginTop: sp.s8, paddingVertical: sp.s8, paddingLeft: sp.s12, paddingRight: sp.s16 },
});
