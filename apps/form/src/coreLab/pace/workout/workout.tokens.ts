// Sizes that only the open workout uses. Everything shared lives in ../pace.tokens.
export const w = {
  track: { high: 48, low: 42, lane: 16, mark: 30, tightMark: 24, dot: 12, least: 8, line: 2, edge: 20 },
  stage: { min: 132, minLarge: 116, lane: 12, tilt: 0.3, play: 48 },
  chip: { wide: 92, high: 54 },
  step: { high: 66, highShort: 60, button: 52, buttonShort: 48, number: 40, half: 34, least: 19 },
  field: { size: 44, high: 72, wide: 150 },
  lap: { most: 292, end: 320, least: 168, large: 204, largeShort: 132, lane: 16, laneShort: 14, gap: 7, ground: 0.2, dash: [26, 5], every: 0.31, athlete: 0.66, cycle: 2500, clock: 58, clockShort: 44 },
  next: { mark: 60 },
  tick: { size: 44, ring: 4 },
  pause: { art: 190, artShort: 104, row: 74, rowShort: 62, icon: 26 },
  swap: { mark: 84, wide: 104 },
} as const;
