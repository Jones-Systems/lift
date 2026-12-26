import { StyleSheet } from 'react-native';
import { space } from '../theme.tokens';

/** Measurements the layout maths needs as plain numbers. */
export const size = {
  edge: 16, gap: 10, rowGap: 16,
  /** How far the right column starts below the left, so rows never line up like a table. */
  stagger: 28, uneven: 46,
  /** Figure heights: arms overhead, standing, bent forward, on hands, lying flat. */
  tall: 226, stand: 204, bent: 186, low: 152, flat: 128,
  name: 22, need: 22, letter: 9.1, padded: 6,
  field: 50, piece: 58, wave: 13,
  end: space.bar + space.coach + 44,
  ahead: 420, step: 140, top: 10,
  heartIcon: 21, needIcon: 17,
  /** A strip before it is measured, and how far its shadow shows below. */
  strip: { w: 150, h: 48 }, under: 2.5,
  /** A phone shorter than `short`, or narrower than `crowded` for its letter size, keeps the first screen tighter. */
  short: 720, crowded: 320,
  /** Room for the bar when a panel covers the page. */
  bar: space.bar + 16,
} as const;

export const l = StyleSheet.create({
  fill: { flex: 1 }, shrink: { flexShrink: 1 },
  cover: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  /* For a Cutout, which is already out of the flow. */
  fit: { top: 0, right: 0, bottom: 0, left: 0 },
  /* tile */
  tile: { position: 'absolute' },
  person: { position: 'absolute', top: 0, bottom: 0, left: -8, right: -8 },
  personLow: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 160 },
  shape: { top: '17%', bottom: '3%', left: '3%', right: '3%' },
  shapeLow: { top: '18%', bottom: 0, left: '6%', right: '6%' },
  words: { paddingLeft: size.padded },
  wordsLow: { paddingHorizontal: 8, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 14 },
  need: { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: size.need },
  heart: { position: 'absolute', top: 0, right: -5, zIndex: 3 },
  heartInner: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center' },
  heartPaper: { top: 5, bottom: 5, left: 5, right: 5 },
  /* header */
  header: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10 },
  flood: { position: 'absolute', top: 0, left: 0 },
  sliding: { marginLeft: -20 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: size.edge - 4, zIndex: 2 },
  rowTop: { position: 'absolute', top: 0, left: 0, right: 0, paddingBottom: 2 },
  field: { flex: 1, minHeight: size.field, flexDirection: 'row', alignItems: 'center', paddingLeft: 16 },
  input: { flex: 1, minHeight: size.field, paddingVertical: 8, paddingHorizontal: 8, minWidth: 0, position: 'relative', zIndex: 1, outlineStyle: 'none' } as object,
  inFieldTap: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center' },
  tool: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: -4, right: -4, minWidth: 25, minHeight: 25, alignItems: 'center', justifyContent: 'center' },
  strip: { paddingTop: 5, paddingHorizontal: size.edge - 8, alignItems: 'flex-start' },
  piece: { minWidth: 68, paddingHorizontal: 5, alignItems: 'center' },
  pieceShape: { width: size.piece, height: size.piece, alignItems: 'center', justifyContent: 'center' },
  stackA: { top: 2, left: 0, width: 38, height: 38 }, stackB: { top: 0, left: 24, width: 36, height: 36 }, stackC: { top: 21, left: 11, width: 40, height: 38 },
  under: { width: 30, height: 6, marginTop: 1 },
  heartPiece: { position: 'absolute', top: -5, left: -5 },
  scraps: { gap: 8, paddingHorizontal: size.edge, alignItems: 'center', minHeight: 84 },
  scrap: { minHeight: 48, paddingHorizontal: 19, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 7 },
  scrapBare: { minWidth: 48, paddingHorizontal: 12, justifyContent: 'center' },
  /* heading */
  heading: { paddingLeft: size.edge + 4, paddingRight: size.edge - 4, paddingBottom: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  headingWords: { flex: 1 },
  on: { paddingHorizontal: size.edge, paddingBottom: 14, flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  empty: { alignItems: 'center', paddingHorizontal: 28, paddingTop: 4, gap: 8 },
  emptyStage: { width: 230, height: 200 }, emptyTight: { height: 112 },
  emptyShape: { top: 24, right: 24, bottom: 4, left: 24 },
  onward: { alignItems: 'center', paddingTop: 10 },
  emptyWays: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10, marginTop: 8 },
  /* filter */
  veil: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, zIndex: 8 },
  panel: { position: 'absolute', left: 8, right: 8, zIndex: 12, borderTopLeftRadius: 30, borderTopRightRadius: 22, borderBottomLeftRadius: 24, borderBottomRightRadius: 38 },
  panelInner: { paddingHorizontal: 22, paddingTop: 20, paddingBottom: 14, gap: 10 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  levelRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 8 },
  panelEnd: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, paddingHorizontal: 22, paddingTop: 8, paddingBottom: 20 },
  grow: { flexGrow: 1 },
  /* point to a muscle */
  point: { position: 'absolute', top: 0, right: 0, left: 0, bottom: 0, zIndex: 20 },
  pointHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingLeft: size.edge + 4, paddingRight: size.edge - 4, minHeight: 56 },
  pointShape: { top: '16%', bottom: '5%', left: '9%', right: '9%' },
  turns: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, touchAction: 'pan-y' } as object,
  pointName: { position: 'absolute', zIndex: 2 },
  /* Leaves the corner to the coach button. */
  pointEnd: { paddingLeft: size.edge + 4, paddingRight: space.coach + 28, paddingTop: 4, gap: 6 },
  pointLine: { minHeight: 28, justifyContent: 'center' },
});

/** Where each name sits around the figure, as part of the stage, and how much it leans. */
export const spots = {
  Shoulders: { top: '5%', left: '3%' }, Chest: { top: '25%', left: '7%' }, Core: { top: '45%', left: '2%' }, Legs: { top: '67%', left: '6%' },
  Back: { top: '9%', right: '7%' }, Arms: { top: '29%', right: '3%' }, Hips: { top: '49%', right: '7%' }, Calves: { top: '71%', right: '3%' },
} as const;
