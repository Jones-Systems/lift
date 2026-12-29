// Sizes that only the open workout uses. Everything shared lives in ../pace.tokens.
export const w = {
  /** `later` is for sets still to come. It stands out from the light at three to one. */
  track: { high: 36, low: 30, mark: 20, tightMark: 14, gap: 5, tightGap: 3, least: 14, line: 4, ring: 2, edge: 20, later: '#ffffff6e' },
  stage: { min: 132, minLarge: 116, play: 48, slip: 6, tall: 0.985, lying: 0.6, aside: 0.04, lift: 0.42 },
  chip: { wide: 92, wideLarge: 64, high: 48, line: 4 },
  step: { button: 56, buttonShort: 50, pair: 48, number: 46, half: 34, least: 19 },
  field: { size: 44, high: 72, wide: 150 },
  /** The space between sets: how tall it may be, how large the clock is, and where the person stands in it. */
  rest: { least: 176, leastShort: 150, clock: 76, clockShort: 60, person: 0.9, wide: 1.16, stand: 0.73, words: 0.56, tuck: 0.05, hold: 104, /** A space between two words of the breathing guide. */ space: 5 },
  next: { mark: 60, markShort: 52 },
  tick: { size: 38, ring: 2 },
  pause: { muted: '#d9dfe0', row: 76, rowShort: 60, icon: 24, mark: 72, markShort: 56 },
  /** Few exercises take larger pictures: `marks` for one, two and three of them on a tall phone, `one` for one on a short phone. */
  review: { mark: 60, marks: [236, 124, 88], one: 112, /** Room for the line that says what changed. */ less: 84, set: 48, across: 3 },
  swap: { mark: 92, wide: 112 },
  /** The light that rises and falls with the breath. It stays deep enough for every word in front of it. */
  swell: { color: '#c07a4a', peak: 0.4, travel: 46, low: 0.15 },
  /** On that warm light: secondary words, and controls that are darker than what is behind them. */
  dusk: { muted: '#e8dfd3', soft: '#121e275e' },
  /** How long a logged set takes to show on the line, and the light between sets to come up. */
  time: { fill: 620, swell: 1400 },
} as const;
