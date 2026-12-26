// Sizes that only the open workout uses. Everything shared lives in ../pace.tokens.
export const w = {
  track: { high: 72, low: 60, mark: 46, tightMark: 38, now: 1.2, later: 0.84, lane: 14, dot: 8, clear: 5, bead: 20, ring: 3, wave: 6, finish: 26, edge: 20 },
  stage: { min: 132, minLarge: 170, lane: 13, gap: 3, tilt: 0.3, play: 48, face: 36, arc: 9 },
  chip: { wide: 92, high: 54, line: 6 },
  step: { high: 66, highShort: 60, button: 52, buttonShort: 48, number: 40, half: 34, least: 19 },
  field: { size: 44, high: 72, wide: 150 },
  loop: { most: 296, least: 176, lane: 30, laneShort: 24, prints: 30, sole: [11, 6.5], heel: [4.5, 5.5], clock: 58, clockShort: 44, athlete: 192 },
  next: { mark: 58 },
  tick: 44,
  pause: { art: 176, artShort: 92, choice: 72, choiceShort: 60, icon: 48, iconShort: 44, inset: 40, insetShort: 16 },
  review: { figure: 58, stagger: 22, art: 150, set: 46, number: 40, dot: 12 },
  swap: { mark: 84, wide: 104 },
} as const;
