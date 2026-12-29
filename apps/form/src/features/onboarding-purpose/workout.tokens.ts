// Extra sizes, tones and timings for the first workout. Everything shared comes from tokens.ts.
export const W = {
  mark: 22, dot: 10, tick: 14, step: 5, stepMax: 16, stepGap: 3, pill: 60, pillMin: 98, pillPad: 14, zone: 66, slot: 48, round: 48, figureMin: 132, figureFloor: 96, foot: 12,
  time: 92, timeLine: 98, timeLow: 72, timeLowLine: 78, value: 25, valueLine: 28, unit: 15, unitLine: 18, count: 50, countLine: 54, countLow: 40, countLowLine: 44, bars: 190, barsLow: 76, bar: 8, /** More sets than this stand closer together. */ many: 14, /** With this few, the lines stay low and begin at the left. */ few: 4, band: 8, waves: 1.5, /** The weight needs more room than the count. */ wide: 1.2, digit: 0.6, colon: 0.3,
} as const;
/**
 * The light that fills the screen for a rest and sinks as the rest runs out: `from` at its upper edge, `to` toward the
 * floor. Every tone is dark enough for white words. `dark` is how far the room behind it dims while it is there.
 */
export const LIGHT = {
  rest: { from: '#1f6468', to: '#1a5a60', dark: 0.72 }, warm: { from: '#2c5c4c', to: '#265347', dark: 0.6 }, done: { from: '#2f6350', to: '#275548', dark: 0.35 },
} as const;
/** Honey light along a low horizon, laid over the green: an even band from side to side, brightest on the line and fading above and below it. */
export const HORIZON = { core: '#ffe6b0', near: '#f9d391', far: '#f0c884', coreAt: 0.46, nearAt: 0.3, farAt: 0.1, high: 150, highLow: 108, spread: 7, faint: 0.6 } as const;
export const BEAT = { fill: 520, lift: 170, settle: 320, swap: 380, rise: 900, drain: 700, breathIn: 4200, breathOut: 5600, breathLow: 0.78, faint: 0.4, waiting: 0.62, /** Share of the screen the soft edge stands above the top when the light is full. */ above: 0.2, bump: 220, finish: 2400, hold: 340, repeat: 120, drop: 10 } as const;
