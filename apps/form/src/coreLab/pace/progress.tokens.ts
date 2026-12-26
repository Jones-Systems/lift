// Sizes that belong to the Progress charts and the moments under them.
export const g = {
  /** Below this width the total and its words still share a line, with a slightly smaller total. */
  narrow: 380, figure: 52, figureSmall: 44,
  /** How far down a picture must be on screen before it starts to move. */
  seenAt: '55%',
  span: { inset: 4 },
  chart: { high: 176, highSmall: 128, small: 700, lane: 24, slot: 42, sunRoom: 24, ground: 10, tick: 3, sun: 208, sunRight: 26, sunDrop: 34, none: 8, gap: 3, value: 15, chosenValue: 18, edge: 8, axis: 32, grow: 1.4 },
  time: { high: 112, well: 26, slot: 40, bend: 64, least: 7, gap: 3, total: 30, key: 14, later: 0.45 },
  hill: { high: 212, lane: 12, bead: 24, top: 92, value: 40 },
  weeks: { most: 12, dot: 14, ring: 2, bend: 96 },
  best: { high: 208, circle: 216, figure: 176, value: 40 },
  figures: { value: 34, bar: 6 },
  empty: { high: 300, figure: 176 },
} as const;
