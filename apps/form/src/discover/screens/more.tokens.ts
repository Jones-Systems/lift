import { StyleSheet } from 'react-native';
import { cut } from '../shell.tokens';
import { round, space } from '../theme.tokens';
export const m = StyleSheet.create({
  cover: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  dock: { position: 'absolute', left: 0, right: 0, bottom: 0, top: 0, justifyContent: 'flex-end' },
  sheet: { maxHeight: '96%', borderTopLeftRadius: 32, borderTopRightRadius: 32, overflow: cut },
  body: { paddingHorizontal: 14, paddingTop: 14, gap: 10 },
  field: { minHeight: 54, borderRadius: 27, flexDirection: 'row', alignItems: 'center', paddingLeft: 18, paddingRight: 4, gap: 10 },
  ring: { borderWidth: 2 },
  input: { flex: 1, minHeight: 50, outlineStyle: 'none' as 'solid' },
  /* the two large ones */
  library: { minHeight: 172, borderRadius: round.sheet, overflow: cut, justifyContent: 'flex-end' },
  libraryTall: { minHeight: 214 }, libraryShort: { minHeight: 140 },
  libraryWords: { paddingLeft: 22, paddingBottom: 20, paddingTop: 24, width: '58%', gap: 3 },
  person: { position: 'absolute', right: 4, top: 8, bottom: 6, width: 176 },
  learn: { borderRadius: round.sheet, padding: 8 },
  learnHead: { paddingHorizontal: 14, paddingVertical: 10, gap: 3 },
  begun: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 12, minHeight: 64 },
  learnTrack: { marginTop: 8 },
  /* the rest */
  rest: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 2, marginTop: 4 },
  item: { width: '50%' }, itemWide: { width: '100%' },
  itemInner: { flexDirection: 'row', alignItems: 'center', gap: 11, minHeight: 62, paddingLeft: 10, paddingVertical: 7 },
  shrink: { flex: 1 },
  /* finding */
  results: { minHeight: 330, gap: 2, paddingHorizontal: 6 },
  result: { minHeight: 74, flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 5 },
  thumb: { width: 60, height: 64, borderRadius: round.control, overflow: cut, alignItems: 'center', justifyContent: 'center' },
  none: { gap: 6, paddingHorizontal: 6, paddingVertical: 14 },
  foot: { height: space.bar + 18 },
});
