// Exact sizes of Open Mat 3D in Daylight. Colors come from `useLook().c` and `../shared/tokens`.
import { wash } from '../shared/tokens';
import type { Family } from '../../movements/contract';

export const k = {
  /** How much of the screen the stage takes. */ today: 0.5, ready: 0.34, workout: 0.52, finish: 0.5, progress: 0.38, page: 0.3, move: 0.46, /** With large words, less. */ roomy: 0.4, least: 210,
  curve: 26, disc: 0.47, discWide: 0.43, mini: 112, miniShort: 76, moves: 420, hint: 4200,
  tour: 2, bar: 62,
  round: 78, spot: 62, roundSmall: 60, spotSmall: 48, mark: 30, markNow: 34, column: 44, columnShort: 30,
} as const;
export const sizes = {
  curve: { height: 26 }, edge: { bottom: -1 }, glass: { width: 46, height: 46, borderRadius: 23 }, pill: { borderRadius: 23, minHeight: 46 }, tag: { height: 34, borderRadius: 17 }, under: { zIndex: 1 },
  mark: { width: 30, height: 30, borderRadius: 15 }, markNow: { width: 34, height: 34, borderRadius: 17 }, set: { width: 8, height: 8, borderRadius: 4 }, setNow: { width: 11, height: 11, borderRadius: 6 }, flag: { width: 30, height: 30, borderRadius: 15 },
  day: { width: 42, height: 42, borderRadius: 21 }, dayNarrow: { width: 36, height: 36, borderRadius: 18 }, ring: { borderWidth: 2 }, square: { borderRadius: 24 }, page: { width: 8, height: 8, borderRadius: 4 }, pageOn: { width: 20, height: 8, borderRadius: 4 },
  tabMark: { width: 56, height: 34, borderRadius: 17 }, tabNow: { width: 46, height: 46, borderRadius: 23, marginTop: -10 }, tab: { gap: 2 }, pick: { borderRadius: 31, borderWidth: 2 }, row: { minHeight: 66 }, rowSmall: { minHeight: 58 },
  bar: { borderRadius: 10 }, chip: { width: 40, height: 40, borderRadius: 20 }, stack: { width: 40, height: 22, borderRadius: 11 }, stackGap: { gap: 4 }, clock: { minWidth: 128 }, cue: { width: 26, height: 26, borderRadius: 13 }, line: { height: 1 }, side: { minWidth: 74 }, pager: { minHeight: 92 }, pagerShort: { minHeight: 56 }, off: { opacity: 0.38 },
} as const;
/** One soft tone behind the small picture of a movement, by the part of the body it is for. */
export const tone: Record<Family, string> = { legs: wash.butterDeep, hips: wash.butterDeep, chest: wash.aquaDeep, arms: wash.aquaDeep, back: wash.leafDeep, middle: wash.sandDeep };
