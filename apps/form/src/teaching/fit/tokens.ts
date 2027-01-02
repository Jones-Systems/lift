// Exact sizes of the lessons that come where you train. Colors come from `useLook().c` and `daylight/shared/tokens`.
export const k = {
  /** How long the thing to look for leads before a set. */ look: 10_000, /** Time to think of it first, when it has been seen before. */ think: 4000, /** Days in which it is asked again. */ recall: 10, /** The person goes to their next place on the screen. */ travel: 560, tick: 100, /** The moment that matters is held this long. */ hold: 1100, holdLong: 1600,
  /** Two taps in a row count once. */ guard: 350,
  /** Shares of the screen in the whole lesson, each screen with its own. */ step: 0.62, stepShort: 0.5, end: 0.4, /** With less than this left, the words have it all. */ endLeast: 170, flow: 0.3, flows: 1.15, leastFlow: 170, least: 150, footHigh: 110, askDown: 0.14,
  /** The tall person of the first screen, beside the words. */ openTall: 70, openShort: 50, openLeft: 0, openWide: 1.42, openDisc: 0.24, pairHigh: 0.78, pairShare: 0.55, /** Small, while it's your turn. */ corner: 166, cornerShort: 112, /** So close that one part fills the stage. */ closest: 1.7, /** A head lower than this, in meters, means someone isn't standing. */ lowHead: 1.35,
  panel: 244, panelFirst: 206, panelShort: 190, person: 0.56, words: 0.53, disc: 0.47, discWide: 0.44, box: 124, boxSmall: 64, boxPair: 132, boxPairSmall: 104, closer: 1.9, cueMost: 1.6, panelTall: 132, panelTiny: 96, clock: 68, chatRoom: 4, half: 0.5, under: 58, clear: 20, edge: 26, tagMost: 1.25, away: 0.72,
} as const;
export const sizes = {
  card: { borderRadius: 24 }, pill: { minHeight: 34, borderRadius: 17 }, close: { width: 46, height: 46, borderRadius: 23 }, bar: { height: 4, borderRadius: 2 }, look: { borderRadius: 20 }, number: { width: 28, height: 28, borderRadius: 14 },
  answer: { minHeight: 48, borderRadius: 24 }, big: { minHeight: 58, borderRadius: 22 }, under: { width: 72 }, narrow: { width: '45%' as const }, step: { width: 30, height: 6, borderRadius: 3 }, before: { borderRadius: 28 }, corner: { borderRadius: 28 }, side: { minWidth: 52 }, edge: { bottom: -1 }, flip: { transform: [{ scaleX: -1 }] }, mirror: { minHeight: 28, borderRadius: 14 }, link: { minHeight: 44 }, square: { borderRadius: 22 }, panelWords: { maxWidth: '58%' as const }, line: { height: 1 },
} as const;
