// The finish: every set becomes a light on one thread. Colours, sizes and the beats of the celebration.
import { StyleSheet } from 'react-native';
import { g, sp } from './kit.tokens';

/** Shares of one slow timeline: the lights rise in turn, the thread joins them, the sky opens behind, and then all is still. */
export const beat = { ms: 5000, stagger: 0.2, rise: 0.34, thread: 0.44, threadFor: 0.4, wake: 0.13, arms: 0.3, armsFor: 0.3, aurora: 0.1, auroraNext: 0.09, auroraFor: 0.68 } as const;
export const ft = {
  stage: 0.525, stageCompact: 0.4, person: 0.48, tall: 1.08, light: 34, thread: 2.4, threadGlow: 11, bow: 0.2, count: 22, countEvery: 62, statNumber: 38, statNumberCompact: 31, stageLarge: 0.44,
} as const;
export const cheer = { skin: '#FFE3CF', head: '#FFF3E6' } as const;
/** Curtains of aurora, back to front. Shares of the stage; `sway` is how far the lower hem swings and `folds` how often. */
export const curtains = [
  { color: g.violet, left: -0.3, width: 1.6, top: 0.36, tall: 0.5, sway: 0.07, phase: 0.4, folds: 1.3, strength: 0.62 },
  { color: g.mint, left: -0.4, width: 1.35, top: 0.55, tall: 0.46, sway: 0.08, phase: 2.5, folds: 1.5, strength: 0.72 },
  { color: g.rose, left: 0.24, width: 1.1, top: 0.56, tall: 0.36, sway: 0.06, phase: 4, folds: 1.1, strength: 0.6 },
] as const;
/** Each curtain is a row of soft tall lights standing along one hem of light. */
export const silk = { lights: 9, points: 15, wide: 0.15, hem: 1.8, hemGlow: 9 } as const;
/** Its own clear night, so the lights and the aurora never have to fight the evening glow behind them. */
export const night = { top: '#1A1550', middle: '#0E1436', low: '#0C2233' } as const;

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
  light: { position: 'absolute', left: 0, top: 0, alignItems: 'center', justifyContent: 'center' },
});
