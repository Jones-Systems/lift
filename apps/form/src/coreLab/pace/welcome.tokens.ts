/** Measures for the first page: a sunrise over a rounded lap. */
export const w = {
  hill: { curve: 1.12, lane: 0.05, gap: 0.24, lanes: 4 },
  scene: { share: 0.59, small: 0.52, large: 0.36, topBar: 56, tuck: 34 },
  athlete: { share: 0.62, small: 0.6 },
  sun: { share: 0.46, x: 0.63, halo: 1.5 },
  cloud: { height: 20 },
  /** Milliseconds: how long the walk lasts, and one step cycle. */
  walk: 9600, step: 1200,
  narrow: 380,
  type: { headline: [41, 45], narrow: [37, 41], small: [34, 38] },
} as const;
