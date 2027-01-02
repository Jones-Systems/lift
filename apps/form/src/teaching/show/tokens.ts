// Exact sizes of "Try it on the person". Colors come from `useLook().c` and `daylight/shared/tokens`.
import { rich } from '../../daylight/shared/tokens';

/** What lies behind each part: aqua and green while the person moves, sand while you read when to stop, white for your own answers. */
export const tone = { aqua: rich.wash.aquaDeep, sky: rich.wash.aqua, leaf: rich.wash.leafDeep, mint: rich.wash.leaf, sun: rich.wash.sun, glow: rich.wash.glow } as const;
export const k = {
  /** How much of the screen's height the person's picture is. */ body: 0.56, bodyShort: 0.43, bodyRoomy: 0.36, bodyFull: 0.3,
  /** Where the person goes, as a share of the screen's width, and how large. */ aside: 0.72, tall: 1.16, tallShort: 1.1, under: 0.98, pairAt: [0.25, 0.75], pair: 0.76, pairShort: 0.94, pairUp: 0.4, corner: 0.38, cornerRoomy: 0.4, endAt: 0.68, end: 0.94, joint: 0.56, clear: 0.72, smallBody: 330, goes: 620, comes: 420, circle: 0.62, circleAt: 0.56, footRoom: 128, half: 0.47,
  /** A step is said by now at the latest. */ said: 2600, /** Words beside the person, this wide. */ column: 0.46, /** More letters than this read better a little smaller. */ columnLong: 84, brief: 52, long: 100, ends: 2,
  panel: 0.31, panelAsk: 0.27, panelShort: 0.38, panelShortAsk: 0.3, panelRoomy: 0.2, panelAt: 0.22, panelWords: 0.5, page: 0.54, pageShort: 0.5, move: 0.46,
  /** A finger travels at least this far from one end to the other, however small the movement is. */ /** Shorter ways than this are also drawn out that far. */ least: 20, travel: 92, past: 24, steps: 18, edge: 30, straight: 1.5, stay: 0.35,
  /** The handle, and the place around it that answers a finger. */ hold: 92, core: 36, ring: 54, rail: 12, railEdge: 15, string: 2, arrow: 8, apart: 16,
  /** When a movement counts as tried, and where its first and last words begin. */ tried: 0.6, low: 0.16, high: 0.84,
  /** One way of a movement, the wait before the person begins by themselves, and a small nudge that shows what moves. */ ease: 900, wait: 900, nudge: 520, nudgeTo: 0.2, nudgeRest: 2200, nudges: 3, frame: 30, slow: 1.5, slower: 2.1, turned: 560, beat: 1500,
  top: 44, disc: 0.45, longLine: 32, barMost: 220, slide: 6, more: 1.2, lean: 0.14, chipMost: 1.15, learnAt: 0.2,
} as const;
export const sizes = {
  hold: { width: 92, height: 92, borderRadius: 46 }, core: { width: 36, height: 36, borderRadius: 18, borderWidth: 5 }, ring: { width: 54, height: 54, borderRadius: 27, borderWidth: 2 },
  glass: { width: 46, height: 46, borderRadius: 23 }, side: { borderRadius: 23, minHeight: 46, minWidth: 64 }, bar: { height: 5, borderRadius: 3 }, answer: { minHeight: 54, borderRadius: 20 }, back: { width: 56, height: 56, borderRadius: 28 },
  words: { minHeight: 96 }, part: { minHeight: 48, borderRadius: 24 }, dot: { width: 8, height: 8, borderRadius: 4 }, past: { minHeight: 52, borderRadius: 18 }, pastOn: { borderWidth: 2 }, count: { fontSize: 44, lineHeight: 48 }, off: { opacity: 0.4 }, clear: { opacity: 0 }, half: { width: '50%' as const }, notes: { width: '42%' as const }, curve: { bottom: -1 }, tile: { borderRadius: 74 }, third: { maxHeight: '36%' as const }, halfHigh: { maxHeight: '48%' as const }, most: { maxHeight: '64%' as const }, mostRoomy: { maxHeight: '78%' as const }, clock: { height: 6, borderRadius: 3 }, big: { minHeight: 68, borderRadius: 24 }, stopLine: { maxWidth: 340 }, edge: { width: 3, borderRadius: 2 },
} as const;
