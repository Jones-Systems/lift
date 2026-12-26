import { p } from './pace.tokens';

/** Measures for the lane of exercises and the short snacks under it. */
export const r = {
  lane: { width: 16, disc: 78, small: 66, ring: 3, tick: 26, stage: 138, set: 96, duration: 800 },
  snack: { size: 84, ring: 6 },
  scene: { share: 0.27, least: 170, most: 236 },
  color: { lane: p.theme.line, done: p.color.mint, chip: p.theme.soft },
} as const;
