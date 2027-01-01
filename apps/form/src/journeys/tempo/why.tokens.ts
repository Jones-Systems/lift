import { StyleSheet } from 'react-native';
import { color, raised } from './tokens';

const row = { flexDirection: 'row', alignItems: 'center' } as const;
export const w = StyleSheet.create({
  back: { ...row, gap: 12, flexShrink: 1 },
  lead: { gap: 10, marginTop: 14 },
  head: { marginTop: 34, marginBottom: 10 },
  list: { marginHorizontal: -10, padding: 8, gap: 4, borderRadius: 30, borderCurve: 'continuous', backgroundColor: color.surface, boxShadow: raised },
  opened: { borderRadius: 24, borderCurve: 'continuous', backgroundColor: color.neutral },
  row: { ...row, gap: 12, minHeight: 64, paddingHorizontal: 14, paddingVertical: 10 },
  words: { flex: 1, minWidth: 0, gap: 3 },
  more: { gap: 8, paddingHorizontal: 14, paddingBottom: 14 },
  foot: { marginTop: 24, marginBottom: 12 },
});
