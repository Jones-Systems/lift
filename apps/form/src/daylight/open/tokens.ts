// Exact sizes of Open Mat 3D in Daylight. Colors come from `useLook().c` and `../shared/tokens`.
import { rich } from '../shared/tokens';
import type { Family } from '../../movements/contract';

export const k = {
  /** How much of the screen the stage takes. */ ring: 7, today: 0.51, ask: 0.33, askTall: 0.44, welcome: 0.6, answered: 240, overBack: 64, ready: 0.32, workout: 0.52, finish: 0.5, progress: 0.36, page: 0.3, move: 0.46, short: 0.38, /** With large words, less. */ roomy: 0.4, least: 210, pageTop: 340,
  curve: 26, disc: 0.47, discWide: 0.43, mini: 132, miniShort: 76, moves: 420, hint: 4200,
  tour: 2, bar: 62,
  round: 78, spot: 62, roundSmall: 60, spotSmall: 48, mark: 30, markNow: 34, column: 44, columnShort: 30,
  bigRoom: 68, tagGap: 26, tagsNeed: 230, controlsNeed: 120, miniRest: 74, pager: 104, talk: 150, tightWords: 1.5, safeTop: 62, safeBottom: 34, tabs: 60, strip: 60, sheetRise: 420, swipe: 90, slide: 0.35, /** Below this height a phone has very little room. */ little: 620, dayHigh: 56, chart: 168, chartShort: 120, count: 1100, stepTop: 46, stepHigh: 112, stepMost: 6, week: 2, monthCell: 40, blocks: 96, block: 20,
} as const;
/** The clock and the home line of the phone. */
export const SAFE = { top: k.safeTop, bottom: k.safeBottom } as const;
export const sizes = {
  curve: { height: 26 }, edge: { bottom: -1 }, glass: { width: 46, height: 46, borderRadius: 23 }, pill: { borderRadius: 23, minHeight: 46 }, tag: { height: 34, borderRadius: 17 }, under: { zIndex: 1 },
  hard: { width: 4, borderRadius: 2 }, hardStep: { height: 4 }, half: { width: '50%' as const }, rail: { height: 6, borderRadius: 3 }, soFar: { width: 104 }, pickMark: { width: 26, height: 26, borderRadius: 13, borderWidth: 2 }, kit: { width: 84, height: 84, borderRadius: 42 }, kitArt: { width: 64, height: 64 }, unitPick: { width: 132 }, third: { width: '33.3%' as const },
  mark: { width: 30, height: 30, borderRadius: 15 }, markNow: { width: 34, height: 34, borderRadius: 17 }, set: { width: 8, height: 8, borderRadius: 4 }, setNow: { width: 11, height: 11, borderRadius: 6 }, flag: { width: 30, height: 30, borderRadius: 15 },
  day: { width: 42, height: 42, borderRadius: 21 }, dayNarrow: { width: 36, height: 36, borderRadius: 18 }, ring: { borderWidth: 2 }, square: { borderRadius: 24 }, page: { width: 8, height: 8, borderRadius: 4 }, pageOn: { width: 20, height: 8, borderRadius: 4 },
  tabMark: { width: 56, height: 34, borderRadius: 17 }, tabNow: { width: 56, height: 34, borderRadius: 17 }, tab: { gap: 2 }, pick: { borderRadius: 31, borderWidth: 2 }, row: { minHeight: 66 }, rowSmall: { minHeight: 58 },
  bar: { borderRadius: 10 }, chip: { width: 40, height: 40, borderRadius: 20 }, stack: { width: 40, height: 22, borderRadius: 11 }, stackGap: { gap: 4 }, clock: { minWidth: 128 }, cue: { width: 26, height: 26, borderRadius: 13 }, line: { height: 1 }, side: { minWidth: 74 }, pager: { minHeight: 62 }, by: { width: 56, height: 46, borderRadius: 23 }, bigFont: { fontFamily: 'Bricolage700', letterSpacing: -1.5 }, off: { opacity: 0.38 },
  tabBar: { height: 60 }, handle: { width: 40, height: 5, borderRadius: 3 }, sheet: { borderTopLeftRadius: 32, borderTopRightRadius: 32 }, notice: { borderRadius: 28, minHeight: 56 }, strip: { height: 60, borderRadius: 30 }, stripPic: { width: 44, height: 44 },
  go: { minHeight: 56, borderRadius: 28 }, lit: { borderRadius: 20 }, moveRow: { minHeight: 60 }, bars: { width: 3, gap: 2, height: 16, borderRadius: 2 }, tickDot: { width: 7, height: 7, borderRadius: 4 }, big: { fontSize: 56, lineHeight: 58 }, huge: { fontSize: 64, lineHeight: 66 }, bigShort: { fontSize: 44, lineHeight: 46 },
  chart: { height: 168 }, chartShort: { height: 120 }, chartBar: { borderTopLeftRadius: 8, borderTopRightRadius: 8, maxWidth: 44, width: '78%' as const }, dim: { opacity: 0.4 }, when: { maxWidth: 170 }, clear: { borderColor: 'transparent' }, seeThrough: { backgroundColor: 'transparent' }, least: { minHeight: 3 }, tabLine: { height: 3, borderRadius: 2 }, star: { width: 22, height: 22, borderRadius: 11 }, filter: { width: 76 },
  lengths: { borderRadius: 22 }, length: { minHeight: 44, minWidth: 48, borderRadius: 22 }, legs: { width: 190 }, leg: { height: 4, borderRadius: 2 }, monthDay: { width: 36, height: 36, borderRadius: 18 }, weekNav: { minWidth: 120 }, tile: { borderRadius: 24 }, tileArt: { height: 104 }, launch: { width: 58, height: 58, borderRadius: 29 }, launchOne: { width: '25%' as const }, blockBox: { borderRadius: 7 }, unseen: { opacity: 0.18 }, track3: { width: 22, height: 6, borderRadius: 3 }, panel: { borderRadius: 28 },
  foot: { borderTopLeftRadius: 0 }, talk: { borderRadius: 26 }, pagerDot: { width: 6, height: 6, borderRadius: 3 }, pagerOn: { width: 18, height: 6, borderRadius: 3 }, step: { borderTopLeftRadius: 10, borderTopRightRadius: 10 }, cell: { minHeight: 64 }, cellMark: { width: 38, height: 38, borderRadius: 19 }, meter: { height: 8, borderRadius: 4 }, meterName: { width: 104 }, note: { borderRadius: 20 },
} as const;
/** One soft tone behind the small picture of a movement, by the part of the body it is for. */
const { wash } = rich;
export const tone: Record<Family, string> = { legs: wash.butterDeep, hips: wash.butterDeep, chest: wash.aquaDeep, arms: wash.aquaDeep, back: wash.leafDeep, middle: wash.sandDeep };
