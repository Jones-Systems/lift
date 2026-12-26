import { StyleSheet } from 'react-native';
import { c, sp } from './tokens';

/** When each part of the celebration happens, in milliseconds. The buttons work from the first moment. */
export const show = {
  close: 90, closeEach: 55, light: 620, lightMs: 1050, jump: 760, fan: 820, fanMs: 900, sparks: 860, sparksMs: 1250, numbers: 420,
  height: 0.16, spread: 0.125, fanTone: ['#D2FC68', '#A9D63F', '#6FA873', '#4F7F78'] as const, fanOpacity: [0.62, 0.42, 0.27, 0.15] as const,
  tones: [c.lime, c.peach, c.aqua, c.lilac] as const, sparkCount: 26,
} as const;

export const finish = StyleSheet.create({
  screen: { flex: 1 },
  body: { flexGrow: 1, alignItems: 'center' },
  title: { paddingHorizontal: sp.gutter, paddingTop: sp.xs, alignItems: 'center' },
  stage: { alignItems: 'center', justifyContent: 'center' },
  layer: { position: 'absolute' },
  spark: { position: 'absolute', height: 7, borderRadius: 6 },
  numbers: { alignItems: 'center', marginTop: -10 },
  big: { flexDirection: 'row', alignItems: 'baseline', gap: sp.s, flexWrap: 'wrap', justifyContent: 'center' },
  facts: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: sp.xl },
  fact: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  words: { paddingHorizontal: sp.xl, paddingTop: sp.s, maxWidth: 380 },
  foot: { paddingHorizontal: sp.gutter, gap: sp.xs, paddingTop: sp.s },
  doneBtn: { minHeight: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  spacer: { flexGrow: 1 },
});
export const finishRoom = { title: 44, below: 246, belowShort: 238, foot: 124, min: 200, max: 320 } as const;
