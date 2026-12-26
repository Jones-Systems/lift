import { StyleSheet } from 'react-native';
export const a = StyleSheet.create({
  fill: { flex: 1 },
  cover: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, zIndex: 30 },
  behind: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  /* A 26 point mark inside a 44 point target. Negative margins keep it from pushing words apart. */
  target: { width: 44, height: 44, marginVertical: -10, marginHorizontal: -7 },
  targetInner: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  mark: { width: 26, height: 26, alignItems: 'center', justifyContent: 'center' },
  paper: { top: 0, right: 0, bottom: 0, left: 0 },
  card: { position: 'absolute', left: 16, right: 16 },
  sheet: { borderTopLeftRadius: 26, borderTopRightRadius: 30, borderBottomRightRadius: 22, borderBottomLeftRadius: 32, paddingHorizontal: 22, paddingTop: 16, paddingBottom: 12 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  close: { marginRight: -12 },
  tail: { position: 'absolute', width: 26, height: 14 },
  text: { marginTop: 2, marginBottom: 8 },
});
export const size = { mark: 26, tail: 13, edge: 16 };
