import { StyleSheet } from 'react-native';
import { color } from './tokens';

export const setupLook = StyleSheet.create({
  picked: { backgroundColor: color.action },
  /** On a short screen the bands give their room to the choices. */
  artShort: { minHeight: 104, maxHeight: 128, flexGrow: 0, flexBasis: 116 },
  dayTime: { marginHorizontal: -4 },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 74, gap: 14, paddingVertical: 5 },
  half: { flexGrow: 1, flexBasis: 0 },
  end: { gap: 8, paddingBottom: 4 },
  more: { marginTop: 20, gap: 8 },
});
/** Below this height the first choices would otherwise start off screen. */
export const shortScreen = 720;
