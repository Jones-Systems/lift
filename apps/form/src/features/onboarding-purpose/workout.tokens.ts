// Extra sizes, tones and timings for the first workout. Everything shared comes from tokens.ts.
export const W = {
  mark: 22, dot: 10, tick: 14, step: 5, stepMax: 16, stepGap: 3, pill: 60, pillMin: 104, zone: 66, slot: 48, round: 50, figureMin: 132, figureFloor: 96, foot: 12,
  time: 92, timeLine: 98, timeLow: 72, timeLowLine: 78, value: 25, valueLine: 28, unit: 15, unitLine: 18, count: 50, countLine: 54, bars: 168, barsLow: 104, bar: 7, band: 8, waves: 1.5, wide: 1.4,
} as const;
/** The light that fills the screen for a rest and sinks as the rest runs out. It stays dark enough for white words. */
export const LIGHT = { rest: '#2c6156', warm: '#5d5a35', done: '#38695a', edge: 0, middle: 0.72, full: 0.94, residue: 0.06 } as const;
export const BEAT = { fill: 520, lift: 170, settle: 320, swap: 380, rise: 900, drain: 700, breathIn: 4200, breathOut: 5600, breathLow: 0.74, bump: 220, finish: 2400, hold: 340, repeat: 120, drop: 10 } as const;
export const HIDDEN = 'transparent';
