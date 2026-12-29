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
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, shadowOpacity: 1, shadowRadius: 18, shadowOffset: { width: 0, height: -4 } },
  barRow: { flexDirection: 'row', paddingHorizontal: 10, paddingTop: 8 },
  barLight: { position: 'absolute', left: 10, top: 8, height: 34, alignItems: 'center', justifyContent: 'center' },
  barLightFill: { width: 60, height: 32, borderRadius: 16 },
  tab: { flex: 1 },
  tabInner: { minHeight: 54, alignItems: 'center', justifyContent: 'center', gap: 1 },
  tabMark: { width: 58, height: 34, alignItems: 'center', justifyContent: 'center' },
  dots: { width: 26, height: 26, alignItems: 'center', justifyContent: 'center' },
  dot: { position: 'absolute', width: 6, height: 6, borderRadius: 3 },
  /* coach */
  coach: { position: 'absolute', right: 14, width: space.coach, height: space.coach },
  coachInner: { width: space.coach, height: space.coach, alignItems: 'center', justifyContent: 'center' },
  coachFace: { width: space.coach, height: space.coach, borderRadius: 29, alignItems: 'center', justifyContent: 'center', shadowOpacity: 1, shadowRadius: 14, shadowOffset: { width: 0, height: 6 } },
  full: { top: 0, right: 0, bottom: 0, left: 0 },
  /* beside a web page */
  behind: { position: 'absolute' },
  panel: { position: 'absolute', top: 0, right: 0, bottom: 0, width: 430, overflow: cut },
  beside: { right: 14 + space.coach + 8 }, messageText: { flexShrink: 1 },
  message: { position: 'absolute', left: 14, right: 14, zIndex: 40, alignItems: 'center' },
  messageCard: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 52, paddingLeft: 20, paddingRight: 10, paddingVertical: 8, borderRadius: 18, maxWidth: '100%' },
  undo: { minHeight: 40, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 13, borderWidth: 1.5 },
});
