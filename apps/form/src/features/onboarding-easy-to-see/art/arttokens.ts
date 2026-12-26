// Measures for the two pictures that answer back: the bar that gains plates and the stack of cushions.

/** Bare metal: the same in every light. */
export const steel = { light: '#D6DBD6', main: '#AEB9B5', deep: '#7C8B87', dark: '#5A6B67' } as const;

/** The bar is drawn in a 340 × 180 box, resting in a rack. Each plate has a height per level; a thickness of 0 is off the bar. */
export const bar = {
  width: 340, height: 180, mid: 80,
  /** Distance from the middle to the inner face of the first plate, just outside the rack. */
  collar: 101,
  tall: [[92, 104, 124, 144], [72, 72, 100, 116], [60, 60, 60, 84]],
  thick: [[0, 15, 15, 15], [0, 0, 13, 13], [0, 0, 0, 11]],
  gap: 1.5,
  slide: { damping: 26, stiffness: 190, mass: 0.9 },
  dip: 2.5,
  dipMs: 110,
  landMs: 190,
} as const;

/** The stack is drawn 240 units wide; cushions share the height and grow flatter together. */
export const stack = {
  width: 240, side: 182, middle: 107, tallest: 92, plain: 118, overlap: 0.16, foot: 6,
  lean: [-2.5, 3, -1.5, 2.5, -3.5, 1.5, -2, 3.5, -1],
  shift: [0, 7, -5, 5, -7, 6, -4, 5, -6],
  slim: [1, 0.96, 0.99, 0.93, 0.97, 0.92, 0.95, 0.9, 0.93],
  /** A new cushion settles from just above its place, a touch too big. */
  drop: 14, big: 1.05,
  /** Repeats and stroke widths of the textiles, in points. */
  textile: { ticking: 16, stripe: 2, line: 1.1, herring: 6.5, weave: 9, leaf: 15, piping: 2.4, stackScale: 1, swatchScale: 1 },
  squash: 0.88,
  nudge: 0.97,
  each: 26,
  /** The ribbed hot-water bottle leaning on the stack: its middle, its tilt and its share of the height. */
  bottle: { x: 190, tilt: 11, share: 0.84 },
  hop: 4,
  fall: { damping: 19, stiffness: 240, mass: 0.8 },
  wobble: { damping: 14, stiffness: 220, mass: 0.7 },
} as const;
