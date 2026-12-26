// Measures for the two pictures that answer back: the bar that gains plates and the stack of cushions.

/** The bar is drawn in a 340 × 180 box. Each plate has a height and thickness per level; a thickness of 0 is off the bar. */
export const bar = {
  width: 340, height: 180, mid: 90,
  /** Distance from the middle to the inner face of the first plate. */
  collar: 52,
  tall: [[52, 112, 140, 166], [52, 80, 112, 132], [52, 60, 72, 96]],
  thick: [[15, 34, 36, 38], [0, 0, 30, 32], [0, 0, 0, 26]],
  slide: { damping: 23, stiffness: 190, mass: 0.9 },
  dip: 6,
  dipMs: 110,
  landMs: 190,
} as const;

/** The stack is drawn 240 units wide; cushions share the height and grow flatter together. */
export const stack = {
  width: 240, side: 182, middle: 107, tallest: 92, plain: 118, overlap: 0.16, foot: 6,
  lean: [-2.5, 3, -1.5, 2.5, -3.5, 1.5, -2, 3.5, -1],
  shift: [0, 7, -5, 5, -7, 6, -4, 5, -6],
  slim: [1, 0.96, 0.99, 0.93, 0.97, 0.92, 0.95, 0.9, 0.93],
  drop: 150,
  /** A tapped cushion grows from this size as it hops onto the stack. */
  small: 0.2, flyMs: 260, arc: 12,
  /** Repeats and stroke widths of the textiles, in points. */
  textile: { ticking: 26, stripe: 4.6, line: 1.9, herring: 8.5, weave: 13, leaf: 19, piping: 3, stackScale: 0.95, swatchScale: 0.85 },
  squash: 0.88,
  nudge: 0.97,
  each: 26,
  /** The ribbed hot-water bottle leaning on the stack: its middle, its tilt and its share of the height. */
  bottle: { x: 190, tilt: 11, share: 0.84 },
  hop: 4,
  fall: { damping: 19, stiffness: 240, mass: 0.8 },
  wobble: { damping: 14, stiffness: 220, mass: 0.7 },
} as const;
