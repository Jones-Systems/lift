import { p } from './pace.tokens';

/** Measures for the start line and the short snacks under it. */
export const r = {
  /** `stagger` is how much further on each lane starts, and `bend` how much a lane bows along the page. */
  lane: { height: 88, tight: 68, gap: 7, badge: 74, small: 58, stagger: 12, most: 48, bend: 11, corner: 40, pip: [18, 9], set: 92 },
  snack: { size: 88, ring: 7 },
  scene: { share: 0.27, least: 170, most: 236, stroll: 1.5, stroller: 0.8 },
  color: { pip: p.color.chalk },
} as const;
