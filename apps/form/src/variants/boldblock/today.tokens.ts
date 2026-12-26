// Sizes and pictures used only by Bold Block's Today screen. Shared values live in tokens.ts.
import { FIGURE, type FigurePaint } from './figure.tokens';
import { C, type ShapeName } from './tokens';

export const TODAY = {
  /** The week of round days at the top. */
  week: { edge: 10, top: 2, slot: 54, big: 54, done: 46, snack: 32, plain: 44, mark: 16, check: 24, checkSmall: 18, tail: 26, tailLift: 9 },
  note: { minHeight: 46, padX: 18, padY: 11, gapTop: 12 },
  title: { top: 12, bottom: 4 },
  /** The stage the figure stands on is the main button; half of the button sits over the end of the blue. */
  stage: { height: 142, heightCompact: 104, large: 24, buttonHalf: 32, sun: 340, sunCompact: 268, sunRight: -52, figureW: 236, figureH: 186, figureWCompact: 180, figureHCompact: 138, figureRight: 4, sink: 3 },
  during: { shape: 184, shapeCompact: 138, shapeRight: 4, shapeDrop: 40, clockGap: 8 },
  heap: { block: 28, width: 136, widthCompact: 104, left: 24, base: 5 },
  lineup: { sizes: [0, 42, 54, 66, 74], compact: 0.8, label: 64, labelLarge: 104, top: 14, wide: 5 },
  group: { top: 18, sweep: 150, padTop: 20, block: 33, blockCompact: 27, lapY: 0.94, rows: [6, 5, 4, 3, 2], number: 150, stagger: 45, last: 260 },
  snack: { disc: 236, discLeft: -56, figureW: 176, figureH: 170, height: 240, textLeft: 178, discTop: 2 },
  soon: { shape: 52, minHeight: 84 },
  scrollTail: 40,
} as const;

/** The pile of the group stands on pink, so its pink block becomes cream. */
export const PILE: readonly { shape: ShapeName; fill: string }[] = [
  { shape: 'arch', fill: C.cobalt }, { shape: 'disc', fill: C.tomato }, { shape: 'twin', fill: C.sun }, { shape: 'quarter', fill: C.leaf }, { shape: 'clover', fill: C.cream },
];
export const PILE_EMPTY = '#F79BC0';
export const BLOCK_EMPTY = C.duneDeep;
/** On the blue field the blue arch has to be a lighter blue to be seen. */
export const HEAP = { empty: C.cobaltDeep, arch: '#A9BAFF' } as const;

/** Clothes for the figure in front of the big yellow sun: cream and blue read on yellow, tomato shoes on the button. */
export const ON_SUN: FigurePaint = { ...FIGURE.onBright, shirt: C.tomato, shirtFar: '#E0472A' };

/** A small idea for a spare moment, shown under the group. */
export const SNACK = { exercise: 'bodyweight-squat', title: 'Got 5 minutes?', idea: 'Ten slow squats while the kettle boils.' } as const;
