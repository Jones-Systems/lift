/** Measures for the first page: a headline, one person and the morning coming up. */
export const w = {
  /** The light before the morning. It lifts once, on arrival. */
  before: ['#9fb4bf', '#bccbd0', '#d9d8d2'],
  /** Milliseconds. */
  morning: 2600, wait: 900,
  /** The person stands a little right of the middle. */
  person: { leave: 1.6, least: 260, most: 560, right: 48 },
  type: { headline: [42, 47], small: [34, 39] },
  short: 720, narrow: 350,
} as const;
