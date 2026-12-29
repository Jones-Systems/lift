import { StyleSheet } from 'react-native';
import { fonts } from './tokens';

export const player = StyleSheet.create({
  stage: { height: 300, width: '100%' },
  compact: { height: 230 },
  short: { height: 158 },
  controls: { gap: 10 },
  credit: { fontFamily: fonts.book, marginTop: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  key: { minHeight: 44, minWidth: 44, borderRadius: 22, paddingHorizontal: 16, flexDirection: 'row', gap: 8,
    alignItems: 'center', justifyContent: 'center' },
  poses: { flex: 1, flexDirection: 'row', borderRadius: 16, borderCurve: 'continuous', padding: 3 },
  pose: { flexGrow: 1, flexBasis: 0, minHeight: 44, borderRadius: 13, borderCurve: 'continuous', alignItems: 'center',
    justifyContent: 'center', paddingHorizontal: 2 },
  posesStack: { flexDirection: 'column' },
  poseStack: { flexBasis: 'auto' },
});
/** How much of the stage the person may fill, so a raised arm or a long stance never touches the edge. */
export const fill = { w: 0.96, h: 0.98 };
