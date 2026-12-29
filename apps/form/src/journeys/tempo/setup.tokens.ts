import { StyleSheet } from 'react-native';
import { color } from './tokens';

export const setupLook = StyleSheet.create({
  picked: { backgroundColor: color.action },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 74, gap: 14, paddingVertical: 5 },
  half: { flexGrow: 1, flexBasis: 0 },
  end: { gap: 8, paddingBottom: 4 },
  more: { marginTop: 20, gap: 8 },
});
