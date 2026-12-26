// Paused: the light is low, and each kind way on is an orb along a soft bend.
import { StyleSheet } from 'react-native';
import { g, sp } from './kit.tokens';

export const pt = { orb: 50, bend: 26, icon: 22, thread: 2.4, dim: 0.42, rowMin: 56 } as const;
export const p = StyleSheet.create({
  words: { gap: sp.s2, paddingTop: sp.s4 },
  ways: { flex: 1, justifyContent: 'space-evenly', paddingVertical: sp.s6 },
  waysLarge: { gap: sp.s12 },
  way: { flexDirection: 'row', alignItems: 'center', gap: sp.s16, minHeight: pt.rowMin, borderRadius: 28 },
  orb: { width: pt.orb, height: pt.orb, borderRadius: pt.orb / 2, alignItems: 'center', justifyContent: 'center' },
  sheet: { gap: sp.s16, paddingTop: sp.s4 },
  soft: { backgroundColor: g.veil, borderRadius: 28, padding: sp.s16 },
});
