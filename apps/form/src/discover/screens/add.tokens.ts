import { StyleSheet } from 'react-native';
import { round } from '../theme.tokens';

export const size = { edge: 20, icon: 22, gap: 24, wait: 760 } as const;
export const a = StyleSheet.create({
  fill: { flex: 1 }, shrink: { flexShrink: 1 },
  cover: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, zIndex: 20 },
  behind: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  dock: { position: 'absolute', top: size.gap, right: 0, bottom: 0, left: 0, justifyContent: 'flex-end' },
  sheet: { maxHeight: '100%', paddingTop: 16, borderTopLeftRadius: round.sheet, borderTopRightRadius: round.sheet, outlineStyle: 'none' } as object,
  head: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingLeft: size.edge, paddingRight: size.edge - 8 },
  art: { width: 74, height: 84 },
  body: { paddingBottom: 4 },
  /* which workout */
  plans: { paddingHorizontal: size.edge - 4, paddingTop: 14, paddingBottom: 6, gap: 8 },
  planLight: { borderRadius: round.tile },
  plan: { width: 186, minHeight: 92, paddingHorizontal: 17, paddingVertical: 13, borderRadius: round.tile, gap: 1 },
  planCount: { marginTop: 'auto', paddingTop: 6, overflow: 'hidden' },
  note: { paddingHorizontal: size.edge, paddingTop: 4 },
  moves: { gap: 8, paddingHorizontal: size.edge, paddingTop: 2, paddingBottom: 6 },
  /* how much */
  rows: { paddingHorizontal: size.edge, paddingTop: 4 },
  row: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 6 },
  rowName: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 4 },
  value: { minWidth: 58, alignItems: 'center', overflow: 'hidden' },
  tune: { flexDirection: 'row', gap: 10, paddingBottom: 4 },
  /* one set at a time */
  sets: { gap: 6, paddingHorizontal: size.edge - 4, paddingTop: 2, paddingBottom: 10 },
  setLight: { borderRadius: 16 },
  set: { minWidth: 96, minHeight: 62, paddingHorizontal: 15, paddingVertical: 8, borderRadius: 16, justifyContent: 'center' },
  ways: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 24 },
  foot: { paddingHorizontal: size.edge, paddingTop: 10 },
  /** Words where the button will be, once there is something for it to do. */
  say: { minHeight: 56, justifyContent: 'center' },
  done: { minHeight: 56, borderRadius: round.control, paddingHorizontal: 24, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
});
