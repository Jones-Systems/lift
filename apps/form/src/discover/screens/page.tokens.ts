import { StyleSheet } from 'react-native';
import { cut } from '../shell.tokens';
import { space } from '../theme.tokens';

/** Shared bones for the lead's screens. */
export const g = StyleSheet.create({
  fill: { flex: 1 },
  scroll: { overflow: cut, paddingHorizontal: space.edge, paddingBottom: space.bar + space.coach + 40 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52, marginBottom: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  gap: { gap: 10 }, tight: { gap: 2 }, block: { marginTop: 24, gap: 12 },
  paper: { top: 0, right: 0, bottom: 0, left: 0 },
  center: { alignItems: 'center', justifyContent: 'center' },
  bleed: { marginHorizontal: -space.edge },
  side: { paddingHorizontal: space.edge, gap: 10 },
});
export const bones = { top: 14, foot: 12 };
