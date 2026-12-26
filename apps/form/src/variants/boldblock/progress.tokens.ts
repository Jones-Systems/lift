import { blockFor, C, type BlockStyle } from './tokens';

/** Progress and History measurements and colours. */
export const PROGRESS = {
  chart: 236, chartCompact: 150, figure: 92, figureCompact: 64, figureLift: 5, piece: 27, pieceGap: 3, pieceRound: 11, column: 43, columnGap: 6, floorHeight: 16,
  labelGap: 4, stub: 14, wobble: 2.6, narrow: 0.86, columnStep: 60, pieceStep: 46, dim: 0.42, sunOverlap: 34, giantShape: 330, giantLift: -90, giantSide: -96,
  countShape: 132, countShapeSmall: 104, tile: 86, tileLarge: 100, entryShape: 62, snackShape: 46, monthShape: 58, heroShape: 280, heroTop: -70, heroRight: -70, bar: 30, entryDate: 13, setWidth: 92,
  tabRoom: 60, tiltA: '-3deg', tiltB: '2.5deg',
} as const;

/** Towers stand on yellow, so yellow sits out, and pink is kept for snacks. The tower for now is always blue. */
export const TOWER_FILLS: readonly string[] = [C.tomato, C.leaf, C.white];
export const SNACK_FILL = C.pink;

const byTitle: Readonly<Record<string, number>> = { 'Full-body strength': 0, 'Push and pull': 1, 'Legs and balance': 3 };
/** Each kind of session keeps one block, so it can be found by colour and shape while scrolling. */
export const entryBlock = (title: string, kind: 'workout' | 'snack'): BlockStyle => (kind === 'snack' ? blockFor(4) : blockFor(byTitle[title] ?? 2));
