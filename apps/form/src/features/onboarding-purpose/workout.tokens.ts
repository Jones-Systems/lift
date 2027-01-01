// Extra sizes, tones and timings for the first workout. Everything shared comes from tokens.ts.
export const W = {
  mark: 22, dot: 10, tick: 14, step: 5, stepMax: 16, stepGap: 3, pill: 60, pillTall: 78, pillMin: 98, pillPad: 12, zone: 66, slot: 48, round: 48, figureMin: 132, figureFloor: 84, foot: 12,
  time: 92, timeLine: 98, timeLow: 72, timeLowLine: 78, value: 25, valueLine: 28, unit: 15, unitLine: 18, count: 50, countLine: 54, countLow: 40, countLowLine: 44, bars: 190, barsLow: 76, barsFew: 150, bar: 18, barFew: 14, /** Up to this many sets are named beside their lines. */ few: 4, barsMax: 420, band: 8, note: 310, /** Two full labels beside each other. */ buttonPair: 17, buttonPairNarrow: 16, zoneLarge: 84, waves: 1.5, /** The weight needs more room than the count. */ wide: 1.2, digit: 0.6, colon: 0.3, smallDigit: 0.64,
} as const;
/**
 * The light that fills the screen for a rest and sinks as the rest runs out: `from` at its upper edge, `to` toward the
 * floor. Every tone is pale enough for the page's own ink. `veil` is how far the room behind it steps back while it is there.
 */
export const LIGHT = {
  rest: { from: '#c3dcdc', to: '#b9d5d6', veil: 0.72 }, warm: { from: '#d3e4cf', to: '#c9ddc6', veil: 0.6 }, done: { from: '#d6e7cf', to: '#cbe0c6', veil: 0.35 },
} as const;
export const BEAT = { fill: 520, lift: 170, settle: 320, /** One layer leaves before the next one comes in, already partly there. */ out: 110, in: 240, inFrom: 0.4, rise: 900, drain: 700, breathIn: 4200, breathOut: 5600, breathLow: 0.78, faint: 0.4, /** Share of the screen the soft edge stands above the top when the light is full. */ above: 0.2, bump: 220, finish: 1600, /** Share of the finish that one line takes to fill. */ line: 0.3, /** Above one, the first lines follow each other more quickly than the last. */ gather: 1.35, unlit: 0.2, foot: 0.66, hold: 340, repeat: 120 } as const;
