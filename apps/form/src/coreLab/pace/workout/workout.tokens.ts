// Sizes that only the open workout uses. Everything shared lives in ../pace.tokens.
export const w = {
  track: { high: 36, low: 30, mark: 20, tightMark: 14, dot: 8, gap: 5, tightGap: 3, least: 14, line: 4, ring: 2, edge: 20 },
  stage: { min: 132, minLarge: 116, play: 48, tall: 0.92, lying: 0.6, aside: 0.04, lift: 0.42 },
  chip: { wide: 92, high: 48, line: 4 },
  step: { button: 56, buttonShort: 50, pair: 48, number: 46, half: 34, least: 19 },
  field: { size: 44, high: 72, wide: 150 },
  /** The space between sets: how tall it may be, how large the clock is, and where the person stands in it. */
  rest: { least: 176, leastShort: 150, clock: 76, clockShort: 60, person: 0.9, wide: 1.16, stand: 0.75, words: 0.56, tuck: 0.05 },
  next: { mark: 60, markShort: 52 },
  tick: { size: 38, ring: 2 },
  pause: { row: 76, rowShort: 64, icon: 24, mark: 72, markShort: 56 },
  review: { mark: 60, set: 48, across: 3 },
  swap: { mark: 92, wide: 112 },
  /** The light that rises and falls with the breath. */
  swell: { color: '#dc9a66', peak: 0.44, travel: 46, low: 0.25 },
  /** How long a logged set takes to show on the line, and the pause before the count rolls on. */
  time: { fill: 620, count: 420, swell: 1400 },
} as const;
