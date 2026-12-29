import { StyleSheet } from 'react-native';
import { round } from '../theme.tokens';
export const z = StyleSheet.create({
  group: { marginTop: 20, gap: 4 }, groupFirst: { marginTop: 14 },
  groupHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  /* text size */
  size: { borderRadius: round.sheet, paddingHorizontal: 20, paddingTop: 20, paddingBottom: 4, gap: 11, marginTop: 6 },
  /* one setting */
  one: { gap: 5, marginTop: 2 },
  toggle: { minHeight: 46, flexDirection: 'row', alignItems: 'center', gap: 14 },
  words: { flex: 1 },
  /** Tall enough for a change and its Undo. */
  under: { minHeight: 48 },
  track: { width: 60, height: 36, borderRadius: 18 },
  knob: { position: 'absolute', top: 4, left: 4, width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  sure: { borderRadius: round.tile, padding: 20, gap: 12, marginTop: 6 },
  sureKeys: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  figure: { marginTop: 30 },
});
export const travel = 24;
