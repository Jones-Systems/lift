import type { Muscle } from '../../../movements/contract';

/** Where each part sits on the standing person: across from the middle and down from the top, as shares of the picture's height. */
export const points: Partial<Record<Muscle, { side: 'left' | 'right'; x: number; y: number }>> = {
  shoulders: { side: 'left', x: -0.1, y: 0.235 }, chest: { side: 'right', x: 0.045, y: 0.27 }, 'front-arms': { side: 'left', x: -0.125, y: 0.4 }, middle: { side: 'right', x: 0.03, y: 0.435 }, 'front-thighs': { side: 'right', x: 0.06, y: 0.6 },
  'upper-back': { side: 'left', x: -0.05, y: 0.26 }, 'back-arms': { side: 'right', x: 0.12, y: 0.335 }, 'lower-back': { side: 'left', x: -0.03, y: 0.43 }, glutes: { side: 'right', x: 0.055, y: 0.5 }, 'back-thighs': { side: 'left', x: -0.055, y: 0.6 }, calves: { side: 'right', x: 0.05, y: 0.755 },
};
export const sizes = {
  figure: { tall: 404, short: 340, large: 300 }, pair: 236, pairShort: 196, tag: 92, tagNarrow: 84, tagHigh: 56, dot: 8, meter: { height: 6, borderRadius: 3 },
  hero: { height: 236 }, heroShort: { height: 190 }, person: { width: '62%' }, words: { width: '56%' }, go: 40, /** From the top of the page to the person, past the title. */ toFigure: 112, turn: { minWidth: '58%' }, line: { minHeight: 46 },
  square: { width: 12, height: 12, borderRadius: 3 }, squares: { gap: 5 }, key: { width: 12, height: 12, borderRadius: 3 }, faint: { opacity: 0.45 },
  dayMark: { width: 40, height: 40, borderRadius: 20 }, day: { minHeight: 72 }, ring: { borderWidth: 2 }, appIcon: { width: 38, height: 38, borderRadius: 9 }, ticks: { height: 18 },
  widget: { borderRadius: 24 }, lock: { minHeight: 412 }, lockClock: { fontSize: 72, lineHeight: 78 }, lockTile: { borderRadius: 16 }, lockRound: { width: 72, height: 72, borderRadius: 36 }, pill: { width: 210, height: 37, borderRadius: 19 }, badge: { width: 22, height: 22, borderRadius: 11 },
} as const;
export const turnTo = { front: 62, back: -118 } as const;
