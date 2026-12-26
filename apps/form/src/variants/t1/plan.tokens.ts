import { StyleSheet } from 'react-native';
import { c, sp } from './tokens';

export const planSize = {
  thumb: { width: 56, height: 50 }, thumbLead: { width: 88, height: 78 }, scene: { width: 236, height: 214 }, sceneShort: { width: 206, height: 178 }, sceneFigure: 0.74,
  alt: { width: 108, height: 84 }, peek: { width: 52, height: 42 }, shift: 44, shiftMs: 520,
} as const;

export const plan = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'flex-end', gap: 14, paddingHorizontal: sp.gutter, paddingTop: 2, paddingBottom: 12 },
  headLarge: { flexDirection: 'column', alignItems: 'flex-start', gap: 4 },
  headAside: { flex: 1, paddingBottom: 5 },
  body: { paddingTop: 8 },
  title: { paddingHorizontal: sp.gutter, paddingBottom: 2, gap: 0 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  titleRowLarge: { flexDirection: 'column', alignItems: 'flex-start' },
  titleText: { flex: 1 },
  liveNote: { paddingHorizontal: sp.gutter, paddingBottom: 4 },
  tools: { gap: 10, paddingHorizontal: 18, paddingTop: 2, paddingBottom: 8 },

  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 68, paddingLeft: 12, paddingRight: 14, paddingVertical: 3 },
  rowIn: { paddingLeft: 26 },
  rowLead: { minHeight: 92, paddingLeft: 0, gap: 16 },
  rowLarge: { paddingLeft: sp.gutter, paddingVertical: 10 },
  rowPressed: { opacity: 0.7 },
  thumb: { width: 70, height: 60, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 7 },
  thumbWide: { width: 74, height: 56 },
  thumbLead: { width: 128, height: 92, marginLeft: -12, paddingLeft: 12, paddingBottom: 9 },
  rowText: { flex: 1, gap: 1 },
  chevron: { width: 24, height: 28, alignItems: 'center', justifyContent: 'center' },
  opened: { marginHorizontal: 0, paddingBottom: 6 },

  detail: { paddingTop: 0, paddingBottom: 26, gap: 16 },
  spread: { flexDirection: 'row', alignItems: 'flex-end' },
  spreadLarge: { flexDirection: 'column', alignItems: 'flex-start', paddingHorizontal: sp.gutter },
  scene: { marginLeft: -20 },
  sceneLarge: { marginLeft: 0 },
  inScene: { position: 'absolute', left: 0, right: 0, bottom: 10, alignItems: 'center' },
  why: { flex: 1, paddingLeft: 12, paddingRight: 20, paddingBottom: 12, gap: 6 },
  whyLarge: { paddingTop: 12, gap: 6 },
  padded: { paddingHorizontal: sp.gutter, gap: 12 },

  sets: { paddingHorizontal: 18, paddingTop: 12, gap: 8, alignItems: 'flex-end' },
  set: { minWidth: 104, minHeight: 88, paddingHorizontal: 18, paddingVertical: 14, justifyContent: 'center' },
  setPicked: { minHeight: 96 },
  addSet: { minWidth: 78, paddingHorizontal: 16, minHeight: 88, alignItems: 'center', justifyContent: 'center' },
  addWords: { alignItems: 'center', gap: 2 },
  edged: { borderWidth: 1, borderColor: c.leafLight },
  setLeaf: { position: 'absolute', right: 2, top: -12 },

  sentence: { paddingHorizontal: sp.gutter, gap: 4 },
  amount: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 60 },
  amountWords: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 8 },
  moves: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingHorizontal: sp.gutter },

  alts: { paddingHorizontal: 18, gap: 12, alignItems: 'flex-end' },
  alt: { width: 156, minHeight: 184, paddingHorizontal: 16, paddingTop: 30, paddingBottom: 18, justifyContent: 'space-between', gap: 8 },
  altLarge: { width: 236 },
  altFigure: { alignItems: 'center' },

  after: { paddingHorizontal: sp.gutter, paddingTop: 8, gap: 10 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 10, backgroundColor: c.sage },
  barWrap: { marginTop: -12 },
  barText: { flex: 1 },
  barDone: { minHeight: 52, paddingHorizontal: 26 },

  later: { backgroundColor: c.sage, paddingTop: 10, paddingBottom: 6 },
  laterWrap: { marginTop: 44 },
  laterHead: { paddingHorizontal: sp.gutter, paddingBottom: 6, gap: 2 },
  come: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 96, paddingLeft: sp.gutter, paddingRight: 18, paddingVertical: 8 },
  comeDate: { width: 66 },
  comeText: { flex: 1, gap: 1 },
  comeList: { paddingLeft: 26, paddingRight: 18, paddingBottom: 18, gap: 4 },
  comeItem: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 56 },
  comeFigure: { width: 60, alignItems: 'center' },

  gallery: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 14, paddingHorizontal: sp.gutter, paddingTop: 6 },
  galleryItem: { width: '48%', minHeight: 176, paddingHorizontal: 16, paddingTop: 30, paddingBottom: 18, justifyContent: 'space-between', gap: 8 },
  galleryItemLarge: { width: '100%' },
  restDay: { alignItems: 'center', gap: 8, paddingHorizontal: sp.gutter, paddingTop: 8 },
  foot: { height: 24 },
  screen: { flex: 1 },
});
