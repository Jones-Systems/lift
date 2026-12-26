// The finish: every set becomes a star. Colours, sizes and the beats of the celebration.
import { StyleSheet } from 'react-native';
import { g, sp } from './kit.tokens';

/** Shares of one timeline: the lights gather, burst, settle into a constellation, and then everything is still. */
export const beat = { ms: 3900, gather: 0.33, burst: 0.36, land: 0.6, links: 0.58 } as const;
export const ft = {
  stage: 0.525, stageCompact: 0.45, person: 0.5, star: 34, core: 9, link: 2, turns: 1.35, gap: 0.5, count: 18, countEvery: 62, statNumber: 38, statNumberCompact: 31, stageLarge: 300,
} as const;
export const cheer = { skin: '#FFE3CF', head: '#FFF3E6' } as const;
/** Three curtains of light: colour, how high, how wide, and where they hang. */
export const curtains = [
  { color: g.mint, left: -0.18, width: 0.86, top: 0.02, tilt: -9, strength: 0.42 },
  { color: g.violet, left: 0.28, width: 0.9, top: -0.03, tilt: 8, strength: 0.46 },
  { color: g.gold, left: 0.1, width: 0.66, top: 0.12, tilt: -2, strength: 0.24 },
] as const;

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
  star: { position: 'absolute', left: 0, top: 0, alignItems: 'center', justifyContent: 'center' },
  digits: { fontVariant: ['tabular-nums'] },
});
