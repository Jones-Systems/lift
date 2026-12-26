import { StyleSheet } from 'react-native';
import { c, sp } from './tokens';

export const kit = StyleSheet.create({
  primary: { minHeight: 60, borderRadius: 30, paddingHorizontal: sp.xl, backgroundColor: c.lime, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, boxShadow: '0 8px 30px rgba(210,252,104,0.20)' },
  quiet: { minHeight: 50, borderRadius: 25, paddingHorizontal: 18, backgroundColor: c.lift2, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  round: { width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center' },
  link: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 6 },
  linkPressed: { opacity: 0.6 },
  sheet: { backgroundColor: c.lift, borderTopLeftRadius: 40, borderTopRightRadius: 40, boxShadow: '0 -16px 50px rgba(0,0,0,0.45)' },
  sheetHead: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: sp.m, paddingHorizontal: sp.gutter, paddingBottom: sp.s },
  shrink: { flexShrink: 1, flexGrow: 1 },
  disabled: { opacity: 0.4 },
  rollRow: { flexDirection: 'row' },
  rollDigit: { overflow: 'hidden' },
});
