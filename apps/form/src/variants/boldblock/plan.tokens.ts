// Sizes and shapes used only by Bold Block's Plan and its swap and add sheets. Shared values live in tokens.ts.
import { C, type ShapeName } from './tokens';

export const PLAN = {
  /** The week as a skyline: the longer the workout, the taller its block. */
  week: { edge: 12, floor: 74, floorCompact: 58, nub: 18, perMinute: 1.75, least: 26, block: 42, wide: 1, labelPad: 8, check: 20, checkSmall: 16, titleTop: 4 },
  day: { top: 12, button: 14 },
  /** A closed exercise is its block lying on its side. More sets make a longer block. */
  band: { widths: [0.78, 0.78, 0.87, 0.95, 1], tall: 90, short: 78, end: 0.86, gap: 5, padX: 20, padY: 12, seam: 1 },
  open: { figureW: 214, figureH: 204, figureWCompact: 168, figureHCompact: 160, shape: 250, shapeRight: -48, shapeTop: 8, cueWidth: 148, padBottom: 22, step: 30 },
  set: { width: 104, minHeight: 92, padX: 14, padY: 12, gap: 8 },
  edit: { cardWidth: 172, padX: 10, padY: 12, tile: 48 },
  /** The bar with Save and Cancel floats above the tab bar's round corners. */
  save: { lift: 40, scrollTail: 128, grow: 1.3 },
  ahead: { card: 232, cardLarge: 300, height: 206, overlap: -14, block: 34, textPad: 26, top: 40 },
  other: { disc: 268, figureW: 200, figureH: 212, height: 292, discRight: -40, words: '58%' },
  tail: 64,
  sheet: { choice: 132, choiceFigureW: 148, choiceFigureH: 128, gap: 10, tile: 148, tileFigureH: 116, tileShape: 124, tag: 12 },
} as const;

/**
 * The right-hand end of a band, in a 100 by 100 box: the top of each block shape turned on its side, so a band is
 * recognisably the same toy as the block that stands up everywhere else.
 */
export const ENDS: Record<ShapeName, string> = {
  arch: 'M0 0 H86 A14 14 0 0 1 100 14 V20 A14 14 0 0 1 86 34 H56 A16 16 0 0 0 56 66 H86 A14 14 0 0 1 100 80 V86 A14 14 0 0 1 86 100 H0 Z',
  disc: 'M0 0 H42 A58 50 0 0 1 42 100 H0 Z',
  twin: 'M0 0 H74 A26 25 0 0 1 74 50 A26 25 0 0 1 74 100 H0 Z',
  quarter: 'M0 0 H88 A12 12 0 0 1 100 13 C97 62 62 97 13 100 H0 Z',
  clover: 'M0 0 H83 A17 16.67 0 0 1 83 33.33 A17 16.67 0 0 1 83 66.67 A17 16.67 0 0 1 83 100 H0 Z',
  hill: 'M0 0 H8 C62 0 94 22 94 50 C94 78 62 100 8 100 H0 Z',
  slab: 'M0 0 H78 A22 50 0 0 1 78 100 H0 Z',
};

/** The colour of each kind of day in the skyline. Shape and words say the same, so colour is never alone. */
export const DAY_BLOCK = {
  done: { shape: 'twin', fill: C.leaf }, snack: { shape: 'disc', fill: C.pink }, today: { shape: 'arch', fill: C.cobalt },
  planned: { shape: 'hill', fill: C.tomato }, rest: { shape: 'slab', fill: C.duneDeep },
} as const satisfies Record<string, { shape: ShapeName; fill: string }>;

export const AHEAD_BLOCKS: readonly { shape: ShapeName; fill: string; on: string; quiet: string }[] = [
  { shape: 'hill', fill: C.tomato, on: C.ink, quiet: '#3A1A12' }, { shape: 'twin', fill: C.leaf, on: C.ink, quiet: '#0D3B2A' }, { shape: 'disc', fill: C.sun, on: C.ink, quiet: '#4A3A0A' },
];
