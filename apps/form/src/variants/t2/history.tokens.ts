import { StyleSheet } from 'react-native';
import { dockRoom } from './shell.tokens';
import { c, sp } from './tokens';

export const history = StyleSheet.create({
  page: { paddingBottom: dockRoom + sp.xl },
  head: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: sp.gutter, paddingTop: sp.s },
  grow: { flex: 1 },
  months: { alignItems: 'flex-end', gap: 6, paddingHorizontal: sp.gutter, paddingTop: sp.m, paddingBottom: sp.xs },
  month: { alignItems: 'center', justifyContent: 'flex-end', gap: 4, minWidth: 58 },
  moon: { alignItems: 'center', justifyContent: 'center' },
  sums: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 26, rowGap: 6, paddingHorizontal: sp.gutter, paddingTop: sp.l, paddingBottom: sp.l },
  lanes: { gap: 10, paddingTop: sp.l, paddingLeft: sp.m, paddingRight: sp.m },
  lane: { borderRadius: 40, backgroundColor: c.lift, overflow: 'hidden' },
  press: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 80, paddingLeft: 10, paddingRight: 20, paddingVertical: 10 },
  light: { position: 'absolute', left: 0, top: 0, height: 80, borderRadius: 40 },
  lightLarge: { height: 0 },
  date: { width: 60, height: 60, borderRadius: 30, backgroundColor: c.night, alignItems: 'center', justifyContent: 'center' },
  dateLarge: { width: 84, height: 84, borderRadius: 42 },
  words: { flex: 1, minWidth: 0 },
  snack: { alignSelf: 'flex-end', maxWidth: '88%', flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44, borderRadius: 22, paddingHorizontal: 16, paddingVertical: 8, backgroundColor: c.peachWash },
  snackDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: c.peach },
  shrink: { flexShrink: 1 },
  inside: { gap: 12, paddingHorizontal: 18, paddingTop: 6, paddingBottom: 24 },
  move: { width: 194, gap: 8 },
  moveLarge: { width: 270 },
  stage: { height: 118, borderRadius: 34, backgroundColor: c.night, alignItems: 'center', justifyContent: 'center' },
  sets: { flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
  set: { borderRadius: 18, minWidth: 54, paddingHorizontal: 9, paddingVertical: 6, alignItems: 'center', backgroundColor: c.lift2 },
  onward: { alignSelf: 'center', marginTop: sp.m },
  none: { alignItems: 'center', gap: sp.l, padding: sp.xxl },
});
export const lane = { moonMin: 26, moonMax: 54, least: 0.34, moonRest: '#4C5A33' } as const;
export const laneTone = { 'Full-body strength': c.limeWash, 'Easy upper body': c.lilacWash, 'Legs and balance': c.aquaWash } as const;
export const laneInk = { 'Full-body strength': c.lime, 'Easy upper body': c.lilac, 'Legs and balance': c.aqua } as const;
