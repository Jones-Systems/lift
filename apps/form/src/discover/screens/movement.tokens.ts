import { StyleSheet } from 'react-native';

/** Numbers the page works out its first screen from. */
export const size = {
  edge: 18, top: 10, bar: 70, slide: 44,
  /** The person takes this much of the phone, a little less when they are on the floor. */
  stand: 0.4, low: 0.31, least: 190, most: 400, trim: 34,
  /** How far they start below the top, clear of the buttons there. A short phone has less to give. */
  down: 34, downLarge: 46, downShort: 6, downLow: 22,
  /** The row of tools under them, and the narrowest page with room for every word in it. */
  tools: 72, wide: 372,
  /** Beside them instead: its width, and what is left under the person. */
  rail: 50, under: 20, round: 48,
  short: 720,
  tuck: 12, person: 98, floor: 78, rise: 26, stair: 146, stairLeast: 116, first: 92, stairPerson: 104,
  fall: 330, across: 120, foot: 104, icon: 22, small: 18, how: 96,
} as const;

export const m = StyleSheet.create({
  fill: { flex: 1 },
  cover: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  fit: { top: 0, right: 0, bottom: 0, left: 0 },
  scroll: { paddingBottom: size.foot + 24 },
  lost: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, paddingHorizontal: 30 },
  /* the person */
  hero: { zIndex: 1 }, heroRail: { paddingBottom: size.under }, over: { zIndex: 8 },
  stage: { transformOrigin: 'top left' },
  shape: { top: '13%', bottom: '3%', left: '14%', right: '14%' },
  shapeLow: { top: '20%', bottom: '8%', left: '6%', right: '6%' },
  pan: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, touchAction: 'pan-y' } as object,
  bar: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: size.edge - 6, paddingBottom: 12, flexDirection: 'row', alignItems: 'center', gap: 5, zIndex: 7 },
  barPaper: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  /* The shared top-cut sheet, turned over so its cut edge hangs down. */
  barShade: { top: 4, right: 0, bottom: -4, left: 0, transform: [{ scaleY: -1 }] },
  barSheet: { top: 0, right: 0, bottom: 0, left: 0, transform: [{ scaleY: -1 }] },
  round: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  tools: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 7, paddingHorizontal: size.edge - 8, paddingTop: 4, paddingBottom: size.tuck + 10 },
  toolsRail: { position: 'absolute', right: size.edge - 8, flexDirection: 'column', paddingHorizontal: 0, paddingBottom: 0 },
  tool: { minHeight: 46, paddingHorizontal: 15, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 },
  toolBare: { minWidth: 50, paddingHorizontal: 12 },
  hint: { minHeight: 40, alignSelf: 'flex-start', paddingHorizontal: 16, paddingVertical: 7, flexDirection: 'row', alignItems: 'center', gap: 8 },
  /* Two short lines, no wider than the level that takes its place. */
  corner: { position: 'absolute', left: size.edge - 8, bottom: size.under + 4, zIndex: 4 },
  hintNarrow: { width: 80, paddingHorizontal: 12, paddingVertical: 4 },
  /* the reminder */
  note: { marginHorizontal: size.edge, zIndex: 2 },
  noteBack: { top: 5, bottom: -5, left: 7, right: -3 },
  noteInner: { minHeight: 62, paddingLeft: 22, paddingRight: 8, paddingVertical: 9, flexDirection: 'row', alignItems: 'center', gap: 8 },
  noteWords: { flex: 1, gap: 4 },
  dots: { flexDirection: 'row', gap: 7, minHeight: 12, alignItems: 'center' },
  /* The one on show is a longer mark, so it does not rest on colour alone. */
  dot: { width: 9, height: 9, borderRadius: 5, borderWidth: 2 }, dotOn: { width: 22 },
  works: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  hot: { width: 14, height: 14, borderRadius: 7 },
  next: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center' },
  /* name and facts */
  about: { paddingHorizontal: size.edge + 2, paddingTop: 14, gap: 2 },
  aboutShort: { paddingTop: 10, gap: 0 },
  level: { flexDirection: 'row', alignItems: 'center' },
  levelTag: { minHeight: 38, justifyContent: 'center', paddingHorizontal: 13, paddingVertical: 6 },
  facts: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 16, rowGap: 6, paddingTop: 6 },
  fact: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 28 },
  /* the two neighbours */
  neighbours: { flexDirection: 'row', gap: 10, paddingHorizontal: size.edge - 4, paddingTop: 12 },
  neighbour: { flex: 1 },
  lower: { paddingTop: 20 }, upper: { paddingBottom: 20 },
  above: { zIndex: 5 },
  step: { minHeight: size.floor, flexDirection: 'row', alignItems: 'center', paddingRight: 6, paddingVertical: 6 },
  stepTall: { flexDirection: 'column', paddingHorizontal: 14, paddingBottom: 14, alignItems: 'flex-start' },
  roomy: { paddingVertical: 13 }, aloneUp: { paddingLeft: 34 }, aloneDown: { paddingRight: 34 },
  stepPerson: { width: 72, height: size.person, marginTop: -28, marginLeft: -7 },
  stepPersonLow: { width: 78, height: size.person, marginTop: -28, marginLeft: -5 },
  stepWords: { flex: 1, minWidth: 0, paddingLeft: 3 },
  way: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  /* below the first screen */
  block: { paddingHorizontal: size.edge + 2, paddingTop: 34, gap: 14 },
  how: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  howRight: { flexDirection: 'row-reverse' },
  howArt: { width: size.how + 14, height: size.how },
  howNumber: { position: 'absolute', top: -4, left: -6, width: 38, height: 38, alignItems: 'center', justifyContent: 'center', zIndex: 2 },
  howNumberRight: { left: undefined, right: -6 },
  /* the whole path */
  stairs: { flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: size.edge / 2, paddingTop: 10 },
  stairPerson: { height: size.stairPerson, marginBottom: -12, zIndex: 2 },
  stairPaper: { marginHorizontal: 1, paddingHorizontal: 8, paddingTop: 20, paddingBottom: 16, alignItems: 'center' },
  says: { flexDirection: 'row', paddingHorizontal: size.edge / 2, paddingTop: 12 },
  say: { paddingHorizontal: 9 },
  care: { paddingHorizontal: 24, paddingVertical: 20, flexDirection: 'row', alignItems: 'center', gap: 14 },
  careMark: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  reads: { gap: 12 },
  read: { minHeight: 64, paddingHorizontal: 20, paddingVertical: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  /* the one big action */
  foot: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: size.edge, paddingTop: 18, gap: 7, zIndex: 6 },
  footPaper: { left: -6, right: -6, top: 0, bottom: -10 },
});
