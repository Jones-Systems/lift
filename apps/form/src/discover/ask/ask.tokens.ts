import { StyleSheet } from 'react-native';
export const a = StyleSheet.create({
  fill: { flex: 1 },
  cover: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, zIndex: 30 },
  behind: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  /* A 24 point mark inside a 44 point target. Negative margins keep it from pushing words apart. */
  target: { width: 44, height: 44, marginVertical: -10, marginHorizontal: -7 },
  targetInner: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  mark: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  card: { position: 'absolute', left: 16, right: 16 },
  sheet: { borderRadius: 24, paddingHorizontal: 22, paddingTop: 16, paddingBottom: 12, shadowOpacity: 0.5, shadowRadius: 30, shadowOffset: { width: 0, height: 10 } },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  close: { marginRight: -12 },
  text: { marginTop: 2, marginBottom: 8 },
});
export const size = { mark: 24, away: 10 };
