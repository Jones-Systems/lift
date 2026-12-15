// Onboarding V4 layout. Colours and type come from the Open Mat skin (shared/controls) and the shared `light`
// layer; these are the flow's own geometry values.
import { light, t } from '../shared/tokens';

export const onboardingLayout = {
  gutter: t.space.s20,
  maxWidth: 560,
  progress: { height: 4, gap: 3, radius: 2 },
  header: { minHeight: 56 },
  choice: { minHeight: 64, indicator: 24 },
  chip: { minHeight: 48 },
  figure: { welcome: 210, stage: 196, practice: 176, peek: 72 },
  stage: { minHeight: 248 },
  ribbon: { cellMinHeight: 84, block: 36, gap: 4, swatch: 14 },
  repButton: { size: 132 },
  /** Below `stickyMinHeight` window height at large text, the footer scrolls with the beat instead of pinning. */
  footer: { paddingTop: 12, gap: 8, stickyMinHeight: 700 },
  /** One practice rep of the paper figure, slow enough to follow (ms). */
  motion: { practiceRep: 1800 },
} as const;

export const onboardingColor = {
  sun: light.color.glowSun,
  warm: light.color.glowWarm,
  aqua: light.color.glowAqua,
  paper: light.color.paper,
  paperDeep: light.color.paperDeep,
  /** Panel behind a demonstrating figure. The figure's mat is the atmosphere colour, so it only reads on a warm panel. */
  stage: light.color.glowSun,
} as const;
