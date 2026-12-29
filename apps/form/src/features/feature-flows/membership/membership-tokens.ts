// Sizes, light and the sample content's numbers for Membership.
import type { Light } from '../calm/Room';

export const member = {
  stage: { minHeight: 344, minHeightShort: 268, padding: 20, short: 700 },
  tab: { minHeight: 48, paddingX: 14, paddingXSnug: 8 },
  answer: { minHeight: 96 },
  review: { size: 220, sizeShort: 160, guide: 2, handle: 26, track: 6, playMs: 1900, start: 8, slop: 6 },
  group: { bar: 10, gap: 6, size: 6, before: 4 },
  plan: { minHeight: 96, gap: 10, ring: 22, dot: 10 },
  steps: { dot: 12, line: 2, gap: 14, minRow: 56 },
  code: { minHeight: 60, need: 6, sample: 'FORM-1234', letterSpacing: 1 },
  fadeMs: 260,
} as const;

export const MEMBER_LIGHT = {
  member: { x: 0.5, y: 0.1 }, plus: { x: 0.8, y: 0.2 }, have: { x: 0.2, y: 0.12 }, unknown: { x: 0.3, y: 0, strength: 0.5 }, active: { x: 0.5, y: 0.05 },
} as const satisfies Record<string, Light>;
