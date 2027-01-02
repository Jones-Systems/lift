// Exact sizes of this version. Colors come from `useLook().c` and `daylight/shared/tokens`.
import { wash } from '../../daylight/shared/tokens';
import { palettes } from '../../whole/look';

/** Waiting controls wear a clear soft green in this version, never a gray. Runs once. */
export const brighten = () => { Object.assign(palettes.day, { quiet: wash.leafDeep, quietDown: wash.aquaDeep }); };
export const k = {
  /** Which way the standing person faces us, and away, in degrees from the clip's own view. */ front: 64, back: -116,
  /** Space for the words at each side of the person. */ edge: 16, column: 112, columnNarrow: 92, /** Least height between two places. */ pitch: 62, pitchShort: 50, /** How far the words sit above the line that leaves them. */ lift: 13,
  /** The map never gets lower than this; the page scrolls instead. */ mapLeast: 430, mapLeastShort: 372, mapRoomy: 300, startRoomy: 150,
  dot: 5, dotOpen: 4.5, ring: 9, line: 1.5, halo: 20, /** Half of what a finger may miss. */ reach: 24,
  /** Closer to one place. */ near: 1.85, nearAt: 0.5, closeUp: 26, closeTop: 116, zoom: 460, zoomOut: 380, pop: 620,
  /** The most of the screen the panel takes. */ panel: 0.65, panelTall: 0.58, panelShort: 0.7, panelRoomy: 0.68, /** The person's least share of a check. */ stageLeast: 180, stageRoomy: 150,
  /** Headings to read from across the room. */ far: 46, farNarrow: 38, farLine: 1.06, farMost: 1.25, digits: 168, digitsShort: 124, digitsLine: 1.02, digitsMost: 1.1,
  /** The plan change: the person beside their movements. */ beside: 122, besideNarrow: 84, besideBox: 300, besideHigh: 620, besideTurn: 24, besideShift: 8, rowGap: 28, bend: 26,
  off: 0.45, ready: 5, chairSecs: 30, tick: 100, glide: 24, drag: 0.7, quarter: 180,
  today: 92, todayHigh: 128, doorsMost: 1.3, labelMost: 1.3, scanHigh: 400, scanHighNarrow: 322, scanOut: 30, scanOutNarrow: 22, scanUp: 14, personLeast: 170, standHigh: 300, standHighShort: 210,
} as const;
export const sizes = {
  handle: { width: 36, height: 5, borderRadius: 3, marginTop: 8, marginBottom: 2 }, panel: { borderTopLeftRadius: 32, borderTopRightRadius: 32 },
  door: { borderRadius: 26, minHeight: 84 }, choice: { borderRadius: 24, minHeight: 56 }, stop: { minHeight: 104, borderRadius: 34 }, number: { width: 30, height: 30, borderRadius: 15 },
  camera: { width: 112, height: 148, borderRadius: 22, borderWidth: 3 }, cameraShort: { width: 84, height: 108, borderRadius: 18, borderWidth: 3 },
  step: { width: 64, height: 64, borderRadius: 32 }, label: { fontSize: 16, lineHeight: 20 }, labelNarrow: { fontSize: 15, lineHeight: 18 }, value: { fontSize: 15, lineHeight: 19 }, band: { borderRadius: 28 },
  bar: { width: 3, borderRadius: 2 }, old: { opacity: 0.72 }, measure: { width: 2, borderRadius: 1 }, measureEnd: { width: 16, height: 2 }, sideHead: { minHeight: 22 },
} as const;
