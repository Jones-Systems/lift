// Measurements for the T10 swap list: two or three stand-ins, each a figure of light with plain words beside it. Points.
import { StyleSheet } from 'react-native';
import { g, glow, size10, sp } from './kit.tokens';

export const swap = { first: 172, other: 132, narrow: 0.76, halo: 1.5, least: 2 } as const;
export const sw = StyleSheet.create({
  list: { gap: sp.s16, paddingBottom: sp.s8 },
  option: { borderRadius: 40, flexDirection: 'row', alignItems: 'center', gap: sp.s12 },
  back: { flexDirection: 'row-reverse' },
  tall: { flexDirection: 'column', alignItems: 'stretch' },
  art: { alignItems: 'center', justifyContent: 'center' },
  words: { flex: 1, gap: sp.s4 },
  tallWords: { gap: sp.s4 },
  pick: { minHeight: size10.target, borderRadius: 999, paddingHorizontal: sp.s20, paddingVertical: sp.s8, marginTop: sp.s8, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: sp.s8, backgroundColor: g.veilStrong },
  pickFirst: { backgroundColor: g.mint, boxShadow: glow.mint },
});
