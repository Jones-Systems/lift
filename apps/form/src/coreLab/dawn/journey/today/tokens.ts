// Sizes only Today, Schedule, Settings and the exercise snack use. Colors come from the ground.
export const t = {
  /** Shorter than this, the first screen gives its spare height back to the words and the main action. */
  short: 640,
  /** Narrower than this, and sooner with the largest text, large words need the short name of the day beside the two ways in. */
  narrow: 380,
  /** Seven days side by side, each a full target. `least` is what a very small phone gives them. */
  week: { target: 48, least: 44, column: 80, mark: 20, dot: 8, dotInside: 6, large: 64 },
  /** The person stands beside the words and reaches a little onto the light surface below. */
  hero: { name: '58%', words: 0.47, gap: 6, tall: 344, short: 296, large: 300, seen: 0.6, told: 90, least: 152, over: 30, aside: 6, title: { fontSize: 38, lineHeight: 41, letterSpacing: -1 } },
  part: { least: 0.14, most: 0.88, wide: 0.24 },
  exercise: { width: 108, most: 150, picture: 80 },
  snack: { width: 152, picture: 118, listed: 96 },
  row: { picture: 72, date: 48, bar: 8 },
  sheet: { person: 254, personShort: 184, least: 96 },
  live: { bar: 6, clock: { fontSize: 84, lineHeight: 88, letterSpacing: -3 }, clockShort: { fontSize: 56, lineHeight: 60, letterSpacing: -2 }, least: 120, tall: 700 },
  day: { height: 76, quarter: 74, half: 130, third: 104 },
  field: { height: 60 },
} as const;
