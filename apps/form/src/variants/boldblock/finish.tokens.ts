// Sizes and timings of the finish only.
export const E = {
  /** The heap at the end, and the figure on top of it. Fractions are of the open area. */
  heapSize: 74, heapWidth: 0.86, heapHeight: 0.56, heapSink: 0.1, figure: 0.46, figureMax: 180, figureMin: 96, figureWide: 0.78, footing: 0.055, partyMin: 250, partyCompact: 210,
  middle: '50%',
  first: 180, step: 110, landAt: 300, fall: 620, figureAfter: 120, figureFall: 520,
  hops: 3,
  /** The whole pile rocks once it is built. */
  wobble: [0, 2.6, -2, 1.2, -0.6, 0] as readonly number[], wobbleMs: 1500,
  throw: 2.1, gravity: 1900, bounce: 0.46, roll: 0.86, spread: 0.5, settle: 120, confettiMs: 2100, confettiSize: [16, 26, 20, 32] as readonly number[],
} as const;
/** Where each loose block flies: sideways, up, turns, wait. They bounce and roll off the edges. Written out, so the party is the same every time. */
export const FLIGHTS: readonly (readonly [number, number, number, number])[] = [
  [-170, -300, -300, 0], [160, -330, 260, 40], [-120, -390, 200, 90], [115, -400, -240, 20], [-60, -430, 320, 60], [70, -440, -180, 110],
  [-190, -200, 280, 130], [185, -230, -320, 80], [-150, -260, -160, 170], [140, -280, 220, 150], [-90, -340, 260, 210], [95, -350, -280, 190],
  [-30, -470, 180, 30], [35, -400, -220, 230], [-175, -370, 240, 260], [172, -380, -200, 250], [-135, -180, 160, 300], [150, -170, -180, 310],
  [-75, -240, -240, 340], [80, -260, 280, 330], [-110, -460, 200, 380], [120, -450, -260, 370],
];
