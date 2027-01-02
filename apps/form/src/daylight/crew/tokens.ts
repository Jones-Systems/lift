// Exact sizes of this version. Colors come from `../shared/tokens`, type from the roles.
import { chart, lift, round, wash } from '../shared/tokens';

export { chart, lift, round, wash };
export const face = { me: 58, pal: 48, tight: 34, entry: 44, lane: 26, stack: 28, big: 84, pick: 54, mark: 72, ring: 3, overlap: -8, all: 54, stops: 40 } as const;
/** The row of faces: open, and small once someone reads down the page. `low` is for a small phone. */
export const row = { open: 98, low: 64, tight: 50, step: 60, lowStep: 50, pad: 8, fade: 20 } as const;
export const lane = { mark: 7, set: 3, move: 8, tall: 30 } as const;
export const text = {
  big: { fontSize: 46, lineHeight: 49, letterSpacing: -1.2 }, cue: { fontSize: 22, lineHeight: 28 }, cueShort: { fontSize: 19, lineHeight: 24 }, count: { fontSize: 64, lineHeight: 68 }, said: { fontSize: 19, lineHeight: 27 },
} as const;
export const box = {
  pic: 60, now: 104, small: 116, smallShort: 92, smallTiny: 76, tinyMiddle: 240, dateCol: 46, logCol: 56, entryIndent: 56, log: 60, pinned: 20, hair: 1, scrollEdge: 24, sheetTop: 40, reply: 2, underline: 3, badge: 18, badgeOff: -2, dialTick: 2, ticks: 18, tickGap: 8, tickTall: 12, tickLow: 7, dialRoom: 68,
  clockBar: 6, clockWidth: 200, bars: 168, barsShort: 96, barLeast: 10, barRound: 5, chart: 164, block: 2, spark: 72, sparkTall: 26, dot: 4, dotOn: 7, hero: 400, heroShort: 260, day: 56, setCol: 92, setColRoomy: 150, mark: 14, coachMost: 0.58, wave: 34, waveBar: 4, thin: 2, inner: 3, out: -2, full: 99, dateLine: 17, dayLine: 16, still: 3, tickRound: 1, tickSpace: 4, waveGap: 4, pauseBar: 5, pauseTall: 17, pauseGap: 4, body: 150, heart: 21, labelRoom: 74,
  knobOff: 0.75, shortTall: 230, shortLow: 180, widgetMost: 160, wordy: 260, spotPage: 350, rulerTicks: 41, rulerTall: 34, radio: 26, third: 0.33, allFace: 20, nowDot: 14, capMin: 74, panelRow: 60, mic: 56, figure: 400, figureShort: 290, near: 230, nearShort: 180, fade: 28, cut: 150, lane2: 12, clip: 180, bubble: 320, phone: 300, screen: 560, widget: 150, goalMark: 10, table: 64,
} as const;
export const letters = { fontSize: 22, lineHeight: 26, fontWeight: '700' } as const;
export const clear = 'transparent';
export const fade = { dim: 0.55, out: 0.45, half: 0.7, none: 0, veil: 0.14 } as const;
/** How far a finger goes for one step of a number. */
export const drag = 15;
/** Parts of a row. */
export const part = { most: '88%', side: '42%', third: '33.33%', half: '50%', lines: '52%', person: '58%', quarter: '25%', whole: '100%' } as const;
