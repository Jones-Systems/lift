import { StyleSheet } from 'react-native';
import { c, sp } from './tokens';

export const shell = StyleSheet.create({
  root: { flex: 1, backgroundColor: c.paper, overflow: 'hidden' },
  fill: { flex: 1 },
  tabs: { flexDirection: 'row', paddingHorizontal: 10, paddingTop: 6, backgroundColor: c.paper },
  tab: { flex: 1, minHeight: 54, alignItems: 'center', justifyContent: 'center', gap: 2 },
  leaf: { position: 'absolute', top: -9, width: 34, height: 18, alignSelf: 'center' },
  notice: { position: 'absolute', left: 16, right: 16, zIndex: 30, minHeight: 56, borderRadius: 28, backgroundColor: c.ink, flexDirection: 'row', alignItems: 'center', paddingLeft: 22, paddingRight: 8, gap: sp.s, boxShadow: '0 10px 30px rgba(34,48,42,0.22)' },
  noticeText: { flex: 1, paddingVertical: 14 },
  noticeAction: { minHeight: 48, minWidth: 64, borderRadius: 24, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
  noticeAbove: { bottom: 74 },
  noticeLow: { bottom: 104 },
  noticeHigh: { top: 4 },
});
