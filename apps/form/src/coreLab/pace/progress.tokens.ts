// Sizes that belong to the Progress charts and the moments under them.
export const g = {
  /** Below this width the total and its words still share a line, with a slightly smaller total. */
  narrow: 380, figure: 52, figureSmall: 44,
  /** How far down a picture must be on screen before it starts to move. */
  seenAt: '55%',
  span: { inset: 4 },
  chart: { high: 136, highSmall: 96, small: 700, lane: 24, slot: 42, runner: 74, ground: 10, tick: 3, sun: 208, sunRight: 26, sunDrop: 34, print: 20, gap: 3, value: 15, chosenValue: 18, edge: 8, axis: 32 },
  lap: { high: 186, outer: 20, inner: 14, gap: 6, total: 34, key: 20, keyHigh: 10, runner: 5 },
  hill: { high: 236, lane: 14, runner: 84, top: 92, value: 40 },
  steps: { high: 78 },
  best: { high: 208, circle: 216, figure: 176, value: 40 },
  dots: { high: 246, big: 176, least: 104, third: 116 },
  empty: { high: 300, figure: 176 },
} as const;
