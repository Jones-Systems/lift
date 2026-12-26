// The finish: every set becomes a star. Colours, sizes and the beats of the celebration.
import { StyleSheet } from 'react-native';
import { g, sp } from './kit.tokens';

/** Shares of one timeline: the lights gather, burst, settle into a constellation, and then everything is still. */
export const beat = { ms: 3900, gather: 0.32, burst: 0.34, land: 0.58, links: 0.56 } as const;
export const ft = {
  stage: 0.525, stageCompact: 0.4, person: 0.48, tall: 1.08, star: 34, spark: 7, link: 2, turns: 1.35, gap: 0.5, count: 22, countEvery: 62, statNumber: 38, statNumberCompact: 31, stageLarge: 300,
} as const;
export const cheer = { skin: '#FFE3CF', head: '#FFF3E6' } as const;
/** Curtains of aurora, back to front. Shares of the stage; `sway` is how far the lower hem swings, `rays` how finely it folds. */
export const curtains = [
  { color: g.violet, left: -0.12, width: 1.24, top: -0.1, tall: 0.86, sway: 0.13, phase: 0.4, folds: 1.5, strength: 0.52 },
  { color: g.mint, left: -0.2, width: 1.05, top: 0.06, tall: 0.74, sway: 0.1, phase: 2.3, folds: 1.9, strength: 0.62 },
  { color: g.rose, left: 0.42, width: 0.8, top: 0.16, tall: 0.56, sway: 0.09, phase: 4, folds: 1.3, strength: 0.36 },
] as const;
export const rays = 44;

export const f = StyleSheet.create({
  stage: { width: '100%' },
  person: { position: 'absolute' },
  body: { flex: 1, justifyContent: 'space-evenly' },
  bodyLarge: { gap: sp.s20, paddingBottom: sp.s24 },
  words: { gap: sp.s4 },
  stats: { flexDirection: 'row', justifyContent: 'space-between', gap: sp.s8 },
  statsLarge: { gap: sp.s12 },
  stat: { flexShrink: 1 },
  foot: { gap: sp.s4 },
  spark: { position: 'absolute', left: 0, top: 0, width: ft.spark, height: ft.spark, borderRadius: ft.spark / 2 },
  star: { position: 'absolute', left: 0, top: 0, alignItems: 'center', justifyContent: 'center' },
});
