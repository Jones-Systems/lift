import { p } from './pace.tokens';

/** Measures for the start line and the short snacks under it. */
export const r = {
  lane: { height: 82, tight: 66, gap: 8, badge: 72, small: 60, bow: 30, pip: 12, step: 14 },
  line: { width: 5, reach: 14 },
  snack: { size: 84, ring: 9, face: 30 },
  scene: { share: 0.3, least: 170, most: 250 },
  color: { ring: p.color.chalk },
} as const;
