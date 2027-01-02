// Exact sizes of "Try it on the person". Colors come from `useLook().c` and `daylight/shared/tokens`.
export const k = {
  /** How much of the screen the person takes: while moving it, while comparing, beside the thing to do, and at the end. */ body: 0.56, bodyShort: 0.43, bodyRoomy: 0.36, pair: 0.44, pairShort: 0.42, pairRoomy: 0.32, /** Two people overlap a little, so each can be large. */ pairWide: 0.86, pairAt: [0.24, 0.73], near: 0.27, noticed: 0.36, noticedShort: 0.17, noticedRoomy: 0.18, /** A step is said by now at the latest. */ said: 2600, wordsNeed: 200, /** Room under two people for the side buttons. */ pairFoot: 40, nearShort: 0.155, nearRoomy: 0, end: 0.46, endShort: 0.38, panel: 0.29, panelAsk: 0.25, panelShort: 0.25, panelShortAsk: 0.21, panelRoomy: 0.2, page: 0.54, pageShort: 0.5, move: 0.46,
  /** A finger travels at least this far from one end to the other, however small the movement is. */ /** Shorter ways than this are also drawn out that far. */ least: 20, travel: 92, past: 24, steps: 18, edge: 30, straight: 1.5, stay: 0.35,
  /** The handle, and the place around it that answers a finger. */ hold: 92, core: 36, ring: 54, rail: 12, railEdge: 15, string: 2, arrow: 8, apart: 16,
  /** When a movement counts as tried, and where its first and last words begin. */ tried: 0.6, low: 0.16, high: 0.84,
  /** One way of a movement, the wait before the person begins by themselves, and a small nudge that shows what moves. */ ease: 900, wait: 900, nudge: 520, nudgeTo: 0.2, nudgeRest: 2200, nudges: 3, frame: 30, slow: 1.5, slower: 2.1, turned: 560, beat: 1500,
  top: 44, disc: 0.45, barMost: 220, slide: 6, more: 1.2, lean: 0.14, chipMost: 1.15, /** More letters than this read better a little smaller. */ long: 100, longLine: 32, aside: 0.2, key: 0.1,
} as const;
export const sizes = {
  hold: { width: 92, height: 92, borderRadius: 46 }, core: { width: 36, height: 36, borderRadius: 18, borderWidth: 5 }, ring: { width: 54, height: 54, borderRadius: 27, borderWidth: 2 },
  glass: { width: 46, height: 46, borderRadius: 23 }, side: { borderRadius: 23, minHeight: 46, minWidth: 64 }, bar: { height: 5, borderRadius: 3 }, answer: { minHeight: 54, borderRadius: 20 }, back: { width: 56, height: 56, borderRadius: 28 },
  words: { minHeight: 96 }, part: { minHeight: 48, borderRadius: 24 }, dot: { width: 8, height: 8, borderRadius: 4 }, past: { minHeight: 52, borderRadius: 18 }, pastOn: { borderWidth: 2 }, count: { fontSize: 44, lineHeight: 48 }, off: { opacity: 0.4 }, clear: { opacity: 0 }, half: { width: '50%' as const }, notes: { width: '42%' as const }, curve: { bottom: -1 },
} as const;
