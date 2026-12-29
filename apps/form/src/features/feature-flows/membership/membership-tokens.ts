// Sizes, light and the sample content's numbers for Membership.
import type { Light } from '../calm/Room';

export const member = {
  stage: { paddingTop: 20, radius: 34, short: 700 },
  tab: { inset: 3, turnFrom: 0.4, turnTo: 0.65, minHeight: 48, paddingX: 14, paddingXSnug: 8 },
  review: { size: 200, sizeShort: 190, widthShort: 132, sizeMax: 330, about: 132, aside: 92, showMs: 1100, showX: 18, stop: 4, stopHeight: 18, guide: 2, handle: 26, track: 6, playMs: 1900, start: 8, slop: 6 },
  group: { bar: 10, gap: 6, size: 6, before: 4 },
  plan: { minHeight: 96, gap: 10, ring: 22, dot: 10 },
  code: { minHeight: 60, need: 6, sample: 'FORM-1234', letterSpacing: 1 },
  fadeMs: 260,
} as const;

export const MEMBER_LIGHT = {
  member: { x: 0.5, y: 0.1 }, plus: { x: 0.5, y: 0.1 }, monthly: { x: 0.15, y: 0.24 }, yearly: { x: 0.85, y: 0.24 }, checking: { x: 0.3, y: 0, strength: 0.15 }, have: { x: 0.2, y: 0.12 }, unknown: { x: 0.3, y: 0, strength: 0.5 }, active: { x: 0.5, y: 0.05 },
} as const satisfies Record<string, Light>;
