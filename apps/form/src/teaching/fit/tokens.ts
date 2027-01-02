// Exact sizes of the lessons that come where you train. Colors come from `useLook().c` and `daylight/shared/tokens`.
export const k = {
  /** How long the thing to look for leads before a set. */ look: 10_000, tick: 100, /** The moment that matters is held this long. */ hold: 1100, holdLong: 1600,
  /** A line joins after this long at least, and longer for more words. */ line: 3600, word: 380, guard: 350,
  /** Shares of the screen. */ watch: 0.46, attempt: 0.31, end: 0.42, roomy: 0.3, least: 150,
  panel: 244, panelFirst: 206, panelShort: 190, person: 0.56, words: 0.53, disc: 0.47, discWide: 0.44, box: 124, boxSmall: 64, boxPair: 132, boxPairSmall: 104, closer: 1.9, cueMost: 1.6, attemptShort: 0.27, panelTall: 132, panelTiny: 96, clock: 68, chatRoom: 4, half: 0.5, under: 58, clear: 20, edge: 26, tagMost: 1.25, away: 0.72,
} as const;
export const sizes = {
  card: { borderRadius: 24 }, pill: { minHeight: 34, borderRadius: 17 }, close: { width: 46, height: 46, borderRadius: 23 }, bar: { height: 4, borderRadius: 2 }, look: { borderRadius: 20 }, number: { width: 28, height: 28, borderRadius: 14 },
  answer: { minHeight: 48, borderRadius: 24 }, big: { minHeight: 58, borderRadius: 22 }, lineRow: { borderRadius: 20 }, side: { minWidth: 52 }, edge: { bottom: -1 }, flip: { transform: [{ scaleX: -1 }] }, mirror: { minHeight: 28, borderRadius: 14 }, link: { minHeight: 44 }, square: { borderRadius: 22 }, panelWords: { maxWidth: '58%' as const }, line: { height: 1 },
} as const;
