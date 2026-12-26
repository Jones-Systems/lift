// Before a workout: its moves hang along a winding thread that runs down into the Start button.
import { StyleSheet } from 'react-native';
import { g, size10, sp } from './kit.tokens';

export const rd = { orb: 74, orbCompact: 60, row: 90, rowCompact: 74, rowMax: 190, orbShare: 0.8, orbMax: 150, few: 3, wind: [2, 34, 10, 42, 16, 38], figure: 0.92, thread: 3, tail: 52, start: 64, fade: 150, choice: 54 } as const;
export const fade = { from: g.clear, to: g.night } as const;
export const d = StyleSheet.create({
  head: { gap: sp.s2 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: sp.s10, paddingTop: sp.s10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: sp.s12, borderRadius: 75 },
  orb: { alignItems: 'center', justifyContent: 'center', overflow: 'visible' },
  glow: { position: 'absolute' },
  foot: { position: 'absolute', left: 0, right: 0, paddingHorizontal: size10.gutter },
  shade: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  sheet: { gap: sp.s4 },
  group: { paddingTop: sp.s16, paddingBottom: sp.s4 },
  choice: { flexDirection: 'row', alignItems: 'center', gap: sp.s16, minHeight: 68, borderRadius: 34 },
  choiceOrb: { width: rd.choice, height: rd.choice, borderRadius: rd.choice / 2, alignItems: 'center', justifyContent: 'center' },
});
