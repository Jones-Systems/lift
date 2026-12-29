import { StyleSheet } from 'react-native';
import { size, text } from './tokens';

/** Setup stands straight on the page color. Surfaces and ink come from the current tone. */
export const plan = StyleSheet.create({
  page: { paddingHorizontal: size.gutter, gap: 24 },
  tight: { gap: 18 },
  lead: { gap: 6 },
  bar: { minHeight: size.tap, flexDirection: 'row', alignItems: 'center', gap: 12 },
  options: { flexDirection: 'row', gap: 8 },
  optionStack: { gap: 8 },
  option: { minHeight: 56, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 16, borderCurve: 'continuous',
    borderWidth: 1, flexDirection: 'row', alignItems: 'center', gap: 8, justifyContent: 'center' },
  share: { flex: 1, minWidth: 72 },
  week: { flexDirection: 'row', gap: 3 },
  day: { flex: 1, minHeight: 64, paddingVertical: 8, borderRadius: 14, borderCurve: 'continuous', borderWidth: 1,
    alignItems: 'center', justifyContent: 'space-between' },
  small: { ...text.tab.style, fontSize: 13, lineHeight: 18, letterSpacing: -0.25 },
  minutes: { ...text.label.style, fontSize: 19, lineHeight: 24, fontVariant: ['tabular-nums'] },
  sum: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingVertical: 10, borderTopWidth: 1 },
  choice: { minHeight: 72, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: 1 },
  mark: { width: 28, height: 28, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  radio: { borderRadius: 14 },
  box: { borderRadius: 8, borderCurve: 'continuous' },
  move: { minHeight: 60, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: 1 },
  order: { width: 24 },
  done: { gap: 4, padding: 16, borderRadius: 18, borderCurve: 'continuous' },
  doneLine: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
/** Two points on each side bring a day in a narrow week up to a full touch target. */
export const daySlop = { left: 2, right: 2 };
export const dayPart = { today: 'Today', rest: 'Rest' };
