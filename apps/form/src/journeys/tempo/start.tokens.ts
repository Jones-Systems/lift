import { StyleSheet } from 'react-native';
import { color } from './tokens';

const row = { flexDirection: 'row', alignItems: 'center' } as const;

export const st = StyleSheet.create({
  list: { marginTop: 14, gap: 6, paddingBottom: 4 },
  row: { ...row, gap: 16, minHeight: 72 },
  rowCovered: { marginHorizontal: -10, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 22, borderCurve: 'continuous', backgroundColor: color.doneSoft },
  picture: { width: 56, height: 62 },
  plain: { width: 56, alignItems: 'center' },
  words: { flex: 1, minWidth: 0, gap: 1 },
  covered: { ...row, gap: 6, marginTop: 2 },
  ink: { color: color.doneInk },
  later: { marginTop: 14, gap: 4 },
  links: { ...row, justifyContent: 'space-around', flexWrap: 'wrap' },
});
