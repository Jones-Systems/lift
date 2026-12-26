import { StyleSheet } from 'react-native';
import { c, sp } from './tokens';

export const history = StyleSheet.create({
  page: { paddingBottom: sp.xxl },
  head: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: sp.gutter - 6, paddingTop: 8 },
  headWords: { flex: 1 },
  filters: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: sp.gutter - 10, paddingTop: 4 },
  month: { paddingTop: 14 },
  monthLater: { paddingTop: 40 },
  monthHead: { paddingHorizontal: sp.gutter, gap: 2 },
  plant: { position: 'absolute' },
  bed: { height: 74, marginTop: 2 },
  entries: { paddingHorizontal: sp.l, gap: 4 },
  slipWrap: { borderTopLeftRadius: 34, borderTopRightRadius: 26, borderBottomLeftRadius: 24, borderBottomRightRadius: 38, overflow: 'hidden' },
  slip: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 84, paddingLeft: 18, paddingRight: 8, paddingVertical: 10 },
  date: { width: 44, alignItems: 'center' },
  dateLarge: { width: 74 },
  words: { flex: 1, minWidth: 0 },
  picture: { width: 68, height: 68, alignItems: 'center', justifyContent: 'flex-end' },
  snack: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 44, paddingLeft: 18, paddingRight: 14, paddingVertical: 6 },
  snackMark: { width: 44, alignItems: 'center' },
  snackDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: c.clay },
  inside: { paddingHorizontal: 18, paddingBottom: 20, gap: 14 },
  sentence: { paddingRight: 20 },
  move: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  moveLarge: { flexDirection: 'column', alignItems: 'flex-start', gap: 6 },
  moveWords: { flex: 1, gap: 6 },
  sets: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  set: { backgroundColor: c.page, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 5 },
  more: { alignItems: 'center', paddingTop: 30, paddingHorizontal: sp.gutter },
});
export const bed = { height: 74, ground: 62, side: 30, tallest: 36, soil: c.sageDeep, stem: c.leaf, leaf: c.leafLight, leafDeep: c.leaf, now: c.clay, berry: c.clay } as const;
export const slipTone = { 'Full-body strength': c.blush, 'Easy upper body': c.sky, 'Legs and balance': c.sage } as const;
export const plainTone = c.butter;
