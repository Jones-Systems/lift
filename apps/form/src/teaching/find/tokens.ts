// Exact sizes of "Start with your own body". Colors come from `useLook().c` and `daylight/shared/tokens`.
export const k = {
  /** Shares of the screen the person gets, and the least of it. */ panel: 0.27, panelFirst: 0.2, ready: 0.38, going: 0.44, guess: 0.5, ask: 0.46, why: 0.44, end: 0.44, past: 0.38, move: 0.46, roomy: 0.34, least: 176, panelLeast: 132,
  /** Room for the clock above the person. */ head: 44, curve: 26, under: 32, disc: 0.46, discWide: 0.42, ring: 6, lead: 4, tick: 50, slip: 1500, goes: 700, panelPlays: 2, out: 2.4, tagHigh: 48, tagsFrom: 92, tagEdge: 14, lead2: 2, dot: 5, letter: 9, hangs: 0.62, pairTop: 108,
} as const;
export const sizes = {
  answer: { minHeight: 56, borderRadius: 28 }, tag: { minHeight: 48, minWidth: 84, borderRadius: 24 }, thread: { width: 2, borderRadius: 1 }, knot: { width: 12, height: 12, borderRadius: 6 }, knotNow: { borderWidth: 3 }, rail: { width: 12 }, time: { minWidth: 64 },
  lit: { borderRadius: 24 }, row: { minHeight: 64 }, date: { borderRadius: 18 }, pill: { minHeight: 46, borderRadius: 23 }, glass: { width: 46, height: 46, borderRadius: 23 }, line: { height: 1 }, edge: { bottom: -1 }, label: { width: 104 },
} as const;
