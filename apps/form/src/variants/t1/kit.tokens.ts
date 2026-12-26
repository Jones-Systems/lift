import { StyleSheet } from 'react-native';
import { c, sp } from './tokens';

export const kit = StyleSheet.create({
  primary: { minHeight: 58, borderRadius: 29, paddingHorizontal: sp.xl, backgroundColor: c.green, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  primaryPressed: { backgroundColor: c.greenDeep },
  quiet: { minHeight: 50, borderRadius: 25, paddingHorizontal: 18, backgroundColor: c.sage, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  quietPressed: { backgroundColor: c.sageDeep },
  linkIcon: { flexShrink: 0 },
  link: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 6 },
  linkPressed: { opacity: 0.6 },
  round: { width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center' },
  focus: { outlineWidth: 3, outlineColor: c.clay, outlineStyle: 'solid', outlineOffset: 3 },
  lineMask: { overflow: 'hidden' },
  sheet: { backgroundColor: c.sheet, borderTopLeftRadius: 38, borderTopRightRadius: 38, boxShadow: '0 -14px 44px rgba(34,48,42,0.16)' },
  sheetHead: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: sp.m, paddingHorizontal: sp.gutter, paddingBottom: sp.s },
  shrink: { flexShrink: 1, flexGrow: 1 },
  disabled: { opacity: 0.45 },
});
