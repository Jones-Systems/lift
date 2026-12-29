import { StyleSheet } from 'react-native';

export const s = StyleSheet.create({
  saved: { minHeight: 44, borderRadius: 22, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 10 },
  top: { gap: 2, marginTop: 4 },
  name: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48 },
  moves: { marginTop: 8 },
  move: { minHeight: 44, paddingVertical: 9, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    gap: 12, borderTopWidth: 1 },
  moveLarge: { flexDirection: 'column', alignItems: 'flex-start', gap: 2 },
  start: { paddingHorizontal: 24, paddingTop: 6, paddingBottom: 8 },
  week: { borderTopWidth: 1, paddingTop: 2 },
  recap: { gap: 6, marginTop: 12 },
  lifted: { borderTopWidth: 1, paddingVertical: 18, gap: 6 },
});
