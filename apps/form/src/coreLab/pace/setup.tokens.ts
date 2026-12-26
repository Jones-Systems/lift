/** Measures for setting up a plan: one picture for each question. */
export const u = {
  progress: { high: 22, lane: 9, bow: 5, bead: 17, rim: 4 },
  room: { least: 240, wait: 0.56 },
  /** Four stops round one long bend of track. */
  bend: { least: 356, row: 140, disc: 0.27, most: 108, edge: 16, bow: 0.09, lane: 20, rest: 0.92 },
  /** Three points up a rising lane. */
  rise: { least: 340, figure: 0.52, most: 214, small: 104, climb: 0.28, words: 150, stop: 52, lane: 20, at: [0.17, 0.5, 0.83], sun: 0.25 },
  /** Three kinds of kit on one floor, with an arch of light behind the chosen one. */
  kit: { least: 250, most: 322, words: 62, floor: 10, pad: 14, shape: 0.52 },
  units: { rail: 56, inset: 4 },
  days: { least: 236, ball: 76, gap: 10, wave: 26, lane: 22, stop: 50, edge: 32, names: 26 },
  /** The week as one lap of the track. */
  week: { least: 330, disc: 68, small: 60, lane: 20, edge: 8, picked: 1.14, most: 520 },
  /** An hour round a dial. */
  dial: { least: 290, most: 344, lane: 30, stop: 66, numeral: 96 },
  body: { least: 270, share: 1.06, wide: 0.92, spot: 26, ring: 46, bubble: 118 },
  moves: { least: 146, most: 400, badge: 60, on: 1.14, lane: 12 },
  plan: { least: 188, stop: 40, lane: 16, wave: 8, edge: 28, art: 84, most: 140 },
  /** One athlete in front of one large sun. */
  sun: { least: 190, most: 400, disc: 0.7, wide: 0.78, name: 30 },
  practice: { least: 196, most: 330, wide: 350 },
  pair: { least: 210, most: 340, lane: 30, foot: 7, numeral: 34 },
  time: { lane: 900 },
} as const;
