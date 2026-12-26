import { StyleSheet } from 'react-native';
import { c, sp } from './tokens';

/** One light, once round, in milliseconds. Everything else keeps time with it, and the buttons work from the first moment. */
export const show = {
  light: 320, lightMs: 2300, haloMs: 1500, settleMs: 700, settleBy: 12, shareMs: 1100, shareEach: 160,
  ticks: 25, tickStep: 0.072, tickReach: 0.525, tickLong: 12, tickShort: 7,
} as const;

export const finish = StyleSheet.create({
  screen: { flex: 1 },
  body: { flexGrow: 1, alignItems: 'center' },
  title: { paddingHorizontal: sp.gutter, paddingTop: sp.xs, alignItems: 'center' },
  stage: { alignItems: 'center', justifyContent: 'center' },
  layer: { position: 'absolute' },
  ringBox: { alignItems: 'center', justifyContent: 'center' },
  tick: { position: 'absolute', height: 2.5, borderRadius: 2, backgroundColor: c.lime },
  numbers: { alignItems: 'center', marginTop: -10 },
  big: { flexDirection: 'row', alignItems: 'baseline', gap: sp.s, flexWrap: 'wrap', justifyContent: 'center' },
  facts: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: sp.xl, paddingHorizontal: sp.gutter },
  fact: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  shares: { flexDirection: 'row', gap: 6, paddingHorizontal: sp.gutter, alignSelf: 'stretch', paddingTop: sp.m },
  share: { gap: 6 },
  shareBar: { height: 22, borderRadius: 11 },
  shareText: { paddingHorizontal: sp.xs },
  words: { paddingHorizontal: sp.gutter, paddingTop: sp.m, maxWidth: 400 },
  foot: { paddingHorizontal: sp.gutter, gap: sp.xs, paddingTop: sp.s },
  doneBtn: { minHeight: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  spacer: { flexGrow: 1 },
});
export const areaTone = { Legs: c.lime, Push: c.peach, Pull: c.aqua, Core: c.lilac } as const;
export const finishRoom = { title: 40, below: 268, belowShort: 176, foot: 122, min: 210, large: 182, twoLines: 372, max: 352 } as const;
