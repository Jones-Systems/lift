import { StyleSheet } from 'react-native';
import { c, sp } from './tokens';

/** When each part of the celebration happens, in milliseconds. The buttons work from the first moment. */
export const show = {
  close: 90, closeEach: 55, light: 620, lightMs: 1050, jump: 760, fanMs: 900, sparks: 860, numbers: 110,
  height: 0.16, spread: 0.075, fanTone: ['#D2FC68', '#B4E04B', '#8FC95A', '#6DB089', '#5C9C9A'] as const, fanOpacity: [0.5, 0.36, 0.26, 0.18, 0.11] as const,
  tones: [c.lime, c.peach, c.aqua, c.lilac] as const, sparkCount: 28,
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
  facts: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: sp.xl, paddingHorizontal: sp.gutter },
  fact: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  shares: { flexDirection: 'row', gap: 6, paddingHorizontal: sp.gutter, alignSelf: 'stretch', paddingTop: sp.m },
  share: { gap: 6 },
  shareBar: { height: 22, borderRadius: 11 },
  shareText: { paddingHorizontal: sp.xs },
  words: { paddingHorizontal: sp.xl, paddingTop: sp.s, maxWidth: 380 },
  foot: { paddingHorizontal: sp.gutter, gap: sp.xs, paddingTop: sp.s },
  doneBtn: { minHeight: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  spacer: { flexGrow: 1 },
});
export const areaTone = { Legs: c.lime, Push: c.peach, Pull: c.aqua, Core: c.lilac } as const;
export const finishRoom = { title: 40, below: 262, belowShort: 176, foot: 122, min: 210, max: 352 } as const;
