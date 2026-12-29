// Sizes and chart colours that belong to Progress, and the two colours of time that History shares.
export const g = {
  narrow: 380, figure: 46, figureSmall: 40,
  span: { inset: 4 },
  bars: { high: 168, highSmall: 120, small: 700, wide: 22, slot: 42, corner: 5, least: 4, quiet: 0.5, value: 15, grow: 1.4, mark: 2, key: 14 },
  split: { high: 8, gap: 2 },
  time: { high: 76, line: 4, gap: 2, least: 5, slot: 42, total: 28, key: 10 },
  best: { wide: 72, high: 36, line: 2, dot: 8, most: 4 },
  figures: { value: 32 },
  weeks: 12,
} as const;
/** Workouts and snacks keep these two colours on Progress and in History. They differ in lightness as well as hue. */
export const ink = { weight: '#345e78', workouts: '#265f87', snacks: '#b0762a' } as const;
