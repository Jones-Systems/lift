// Timing, depths and small-room sizes for the quick questions. One way of moving: bubbles in warming water. Each thing
// comes up from its own depth, a beat after the last, goes a hair past its place once and settles. Calm, never bouncy.
export const rise = {
  /** Between one bubble and the next, and when everything is at rest however many there are. */
  apartMs: 36, lastMs: 210, ms: 340, settledMs: 450,
  /** Readable and tappable from the first frame: only a whisper of see-through. */
  faint: 0.88,
  /** How much smaller a bubble starts. It passes its full size once, by about a fifth of this, 3%. */
  swell: 0.14,
  /** Wide choices with small print, and whole blocks, are heavier: they hardly change size. */
  wide: 0.07, block: 0.04,
  /** "Yes, that landed": the most anything grows when it is chosen or changes. */
  landed: 0.04,
} as const;

/** A picture opening out of its row, and a tray sinking once its work is done. */
export const unfoldMs = 280, sinkMs = 200;

/** How deep each choice starts, in order. Lower rows start deeper, so nothing crosses on the way up. */
export const depths = {
  tiles: [8, 15, 20, 30, 24],
  stack: [8, 13, 18],
  row: [15, 8, 18, 11, 16],
  /** The line of words under a row comes up with it, so labels never cross it. */
  under: 16,
  chips: [7, 13, 9, 17, 14, 21, 18, 25],
  /** Words in the sentence barely float: they are there to be read. */
  words: [6, 9, 7, 10],
} as const;

/**
 * How a small picture turns up inside its choice: where it starts from (turn in degrees, wide and tall as shares of its
 * size) and what it rests on. `pick` is how much it swells, once, when it is chosen.
 */
export type Entry = Readonly<{ pivot: 'top' | 'center' | 'bottom'; y: number; turn: number; wide: number; tall: number; pick: number }>;
export const entries = {
  /** Bags hang from their handles; an armchair takes your weight; the sun comes up. */
  bag: { pivot: 'top', y: 0, turn: 5, wide: -0.06, tall: -0.06, pick: 0.04 },
  chair: { pivot: 'bottom', y: 0, turn: 0, wide: 0, tall: -0.12, pick: 0.04 },
  bell: { pivot: 'center', y: 3, turn: -5, wide: -0.08, tall: -0.08, pick: 0.04 },
  dawn: { pivot: 'bottom', y: 8, turn: 0, wide: -0.06, tall: -0.12, pick: 0.04 },
  house: { pivot: 'bottom', y: 0, turn: 0, wide: -0.04, tall: -0.18, pick: 0.04 },
  tree: { pivot: 'bottom', y: 0, turn: 4, wide: -0.1, tall: -0.14, pick: 0.04 },
  /** Flames are turned up from low, and burn a little higher once when they are chosen. */
  flame: { pivot: 'bottom', y: 0, turn: 0, wide: -0.12, tall: -0.34, pick: 0.14 },
  tick: { pivot: 'center', y: 0, turn: 0, wide: -0.35, tall: -0.35, pick: 0 },
  face: { pivot: 'center', y: 0, turn: 0, wide: 0, tall: 0, pick: 0.04 },
} as const satisfies Record<string, Entry>;
/** A picture sets off just after the tile it sits in; its answer to a tap takes this long. */
export const entry = { lateMs: 40, ms: 330, pickMs: 380 } as const;

/** Clocks: the slice opens to its time behind the hand. */
export const clock = { lateMs: 40, ms: 330, face: 72, hand: 23, handWide: 3, dot: 7 } as const;
/** Where the two half windows sit on a clock face, and the hair's breadth between them that has to be covered. */
export const halves = {
  east: { position: 'absolute', top: 0, bottom: 0, left: '50%', right: 0, overflow: 'hidden' },
  west: { position: 'absolute', top: 0, bottom: 0, left: 0, right: '50%', overflow: 'hidden' },
  eastDisc: { position: 'absolute', top: 0, bottom: 0, left: '-100%', width: '200%' },
  westDisc: { position: 'absolute', top: 0, bottom: 0, left: 0, width: '200%' },
  seam: { position: 'absolute', top: '50%', bottom: '10%', left: '50%', width: 2, marginLeft: -1 },
} as const;
/** Mugs fill one after another, left to right, and swell a little as they get full. */
export const mug = { lateMs: 60, apartMs: 42, fillMs: 190, drainMs: 130, swellMs: 110, box: 58 } as const;
/** An answer lets go of three small bubbles, as [size, where along the choice, how late]. Quick, and gone at the word. */
export const fizz = { ms: 430, bubbles: [[15, 0.5, 0], [9, 0.38, 0.1], [11, 0.6, 0.17]], sway: 4, grow: 0.2 } as const;

/** The kettle and the paper tag, and what they become when there is hardly any room above the counter. */
export const stand = {
  /** The full tag only hangs where it stays clear of the words. */
  tagRoom: 138,
  /** The least the counter's edge keeps for a small kettle and a one-line tag. */
  strip: 46, stripShort: 42,
  /** Share of the kettle's box that is kettle; the rest is air for its steam. */
  solid: 0.77,
  /** Beside the kettle the tag keeps this much, so it stays one line; the kettle never gets smaller than `least`. */
  ticket: 208, least: 54,
  /** Below this even the first screen's kettle borrows the air it keeps for steam. */
  tiny: 80,
  slimDrop: -9, slimSink: 5, slimTilt: -2, tilt: -5,
  /** The tag comes last: when it drops, and how far it swings before it hangs still. */
  tagLateMs: 170, tagSwing: 8, tagFrom: 0.8,
  /** One small swing when the numbers on it change. */
  nod: 4, nodMs: 140,
  shrink: { stiffness: 230, damping: 21, mass: 0.9 },
  hang: { stiffness: 130, damping: 12, mass: 0.7 },
} as const;

export const fit = {
  /** Pictures inside short choices, so three questions and the button share a small screen. */
  flameShort: 34,
  /** Four clocks or five mugs always share one row. */
  clockMax: 86, clockLarge: '46%', gap: 4,
  /** The bar at the top keeps its size: big words belong to the questions. */
  barCap: 1.15,
  /** From this size on, a clock's number and its unit stack. */
  stackUnit: 1.6,
} as const;
