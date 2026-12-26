import { Platform, StyleSheet } from 'react-native';
import { space } from './theme.tokens';

// A browser can still scroll a hidden overflow sideways when it brings a button into view. Clip cannot move.
export const cut = Platform.OS === 'web' ? 'clip' as 'hidden' : 'hidden';
export const x = StyleSheet.create({
  stage: { flex: 1, overflow: cut, alignItems: 'center', justifyContent: 'center' },
  phone: { flex: 1, width: '100%' },
  narrow: { maxWidth: 430, maxHeight: 932, overflow: cut },
  fill: { flex: 1, overflow: cut },
  layer: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, overflow: cut },
  under: { display: 'none' },
  /* bar */
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  barPaper: { left: -6, right: -6, top: 0, bottom: -10 },
  barShade: { left: -6, right: -6, top: -3, bottom: 0 },
  barRow: { flexDirection: 'row', paddingHorizontal: 10, paddingTop: 12 },
  tab: { flex: 1 },
  tabInner: { minHeight: 54, alignItems: 'center', justifyContent: 'center', gap: 1 },
  tabMark: { width: 58, height: 32, alignItems: 'center', justifyContent: 'center' },
  tabPaper: { top: -3, bottom: -3, left: -2, right: -2 },
  dots: { width: 26, height: 26, alignItems: 'center', justifyContent: 'center' },
  dot: { position: 'absolute', width: 7, height: 7, borderRadius: 4 },
  /* coach */
  coach: { position: 'absolute', right: 14, width: space.coach, height: space.coach },
  coachInner: { width: space.coach, height: space.coach, alignItems: 'center', justifyContent: 'center' },
  full: { top: 0, right: 0, bottom: 0, left: 0 },
  /* message */
  /* beside a web page */
  behind: { position: 'absolute' },
  panel: { position: 'absolute', top: 0, right: 0, bottom: 0, width: 430, overflow: cut },
  beside: { right: 14 + space.coach + 8 }, messageText: { flexShrink: 1 },
  message: { position: 'absolute', left: 14, right: 14, zIndex: 40, alignItems: 'center' },
  messageCard: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 52, paddingLeft: 20, paddingRight: 10, paddingVertical: 8, borderRadius: 26, maxWidth: '100%' },
  undo: { minHeight: 40, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 20 },
});
