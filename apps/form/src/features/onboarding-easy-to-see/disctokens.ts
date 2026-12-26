// Where the big round of colour sits behind each step's picture: x as a share of the width, y and r in points inside
// the scrolling page (under the header). The next page opens out of this round.
import type { StepId } from './model';

export const discAt: Readonly<Record<StepId, { x: number; y: number; r: number }>> = {
  hello: { x: 0.513, y: 315, r: 113 },
  light: { x: 0.5, y: 292, r: 186 },
  goal: { x: 0.08, y: 330, r: 210 },
  start: { x: 0.5, y: 150, r: 170 },
  week: { x: 0.74, y: 170, r: 150 },
  kit: { x: 0.5, y: 110, r: 190 },
  care: { x: 0.24, y: 170, r: 150 },
  you: { x: 0.8, y: 130, r: 160 },
  plan: { x: 0.9, y: 20, r: 130 },
  ready: { x: 0.5, y: 170, r: 180 },
};
