// Exact sizes of "Start with your own body". Colors come from `useLook().c` and `daylight/shared/tokens`.
export const k = {
  /** The least height a person gets when a page is full. */ least: 170, leastSmall: 130,
  /** Shares of the width: the person beside the answers, and beside the question on the panel. */ aside: 0.17, answers: 0.36, panel: 0.44, panelNarrow: 0.34, panelHigh: 232, panelFirst: 196, panelSmall: 120, /** The small person while someone reads what to do. */ corner: 128, cornerSmall: 96, /** The open part in past lessons. */ part: 116, partHigh: 148, pairHigh: 128, /** More letters than this read better smaller. */ long: 34, longer: 90,
  /** The finish: how much of the screen the line to keep stands on, and the buttons above it. */ keep: 0.4, headHigh: 108,
  disc: 0.46, discWide: 0.44, ring: 6, lead: 4, tick: 50, slip: 1500, goes: 700, panelPlays: 2, out: 2.4, close: 2.1, tagHigh: 48, tagsFrom: 40, tagEdge: 14, lead2: 2, dot: 5, letter: 9, hangs: 0.62, along: 160, few: 3, line: 2.5,
} as const;
export const sizes = {
  answer: { minHeight: 56, borderRadius: 28 }, tag: { minHeight: 48, minWidth: 84, borderRadius: 24 }, lit: { borderRadius: 24 }, row: { minHeight: 60 }, date: { borderRadius: 18 }, glass: { width: 46, height: 46, borderRadius: 23 }, label: { width: 104 }, bit: { height: 5, borderRadius: 3 },
  window: { borderRadius: 36 }, rise: { borderTopLeftRadius: 44, borderTopRightRadius: 44 }, corner: { borderRadius: 32 }, point: { width: 8, height: 8, borderRadius: 4, marginTop: 8 }, keep: { borderBottomLeftRadius: 44, borderBottomRightRadius: 44 },
} as const;
