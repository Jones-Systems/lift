// The five colors, one for each part of the body, and the sizes of the two ways to show a week.
// None is red or blue: on the 3D person those two already mean the main muscles and the ones that help. None is gray, and none is the green of a button.
export type PartId = 'legs' | 'chest' | 'back' | 'arms' | 'core';
/** `full` is done. `soft` is still planned. Dark ink reads on both. */
export const part: Record<PartId, { full: string; soft: string }> = {
  legs: { full: '#f2b632', soft: '#fce9b8' },
  chest: { full: '#c9a3e3', soft: '#eddff6' },
  back: { full: '#4dbdae', soft: '#c4ebe4' },
  arms: { full: '#e59868', soft: '#f9dcc9' },
  core: { full: '#a9cb4f', soft: '#e3f0c0' },
};
/** For a spot someone told the app about: no part's color, as it is not a part. */
export const spot = { full: '#2c9479', soft: '#c2e8d6' } as const;
export const k = { grow: 620, weeks: 8, average: 4, chart: 132, gridGap: 5, moves: 3 } as const;
export const sizes = {
  name: { width: 52 }, count: { minWidth: 58 }, bar: { height: 22, borderRadius: 11 }, barTall: { height: 34, borderRadius: 17 }, edge: { borderWidth: 1.5 }, bare: { backgroundColor: 'transparent', borderColor: 'transparent' }, coming: { height: 7, borderTopRightRadius: 4, borderBottomRightRadius: 4 }, comingTall: { height: 11 },
  tile: { minHeight: 84, borderRadius: 18, borderWidth: 2 }, tileWide: { minHeight: 56, borderRadius: 18, borderWidth: 2 }, dashed: { borderStyle: 'dashed' as const }, mark: { height: 18 },
  tag: { borderRadius: 13, minHeight: 26 }, cell: { height: 38, borderRadius: 11, borderWidth: 2 }, pick: { borderRadius: 16 }, tab: { height: 6, borderRadius: 3 },
  column: { borderTopLeftRadius: 9, borderTopRightRadius: 9 }, goal: { height: 2 }, least: { minHeight: 4 }, viewLine: { height: 3, borderRadius: 2 }, spotCell: { height: 26, borderRadius: 9, borderWidth: 2 },
} as const;
