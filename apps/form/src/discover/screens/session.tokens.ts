import { StyleSheet } from 'react-native';
import { round, space } from '../theme.tokens';

export const n = StyleSheet.create({
  page: { flex: 1, paddingHorizontal: space.edge }, list: { flex: 1, marginHorizontal: -space.edge }, scroll: { flexGrow: 1, paddingHorizontal: space.edge },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 },
  clock: { fontVariant: ['tabular-nums'] },
  steps: { flexDirection: 'row', gap: 10 }, share: { flexBasis: 0, flexShrink: 1 },
  group: { flexDirection: 'row', gap: 3, height: 8, alignItems: 'center' }, groupTall: { height: 44 },
  step: { flex: 1, height: 8, borderRadius: 4, overflow: 'hidden' }, stepFill: { flex: 1, borderRadius: 4, transformOrigin: 'left' },
  words: { gap: 2 }, cue: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 }, between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, minHeight: 56 }, name: { flex: 1, gap: 1 }, person: { flexGrow: 1, minHeight: 200 }, /* large letters: the controls keep their room */ personSmall: { minHeight: 96 }, tune: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  foot: { gap: 8 }, pair: { flexDirection: 'row', gap: 10 }, half: { flex: 1 },
  /* rest */
  middle: { flexGrow: 1, minHeight: 300, alignItems: 'center', justifyContent: 'center' },
  middleShort: { minHeight: 180 },
  breath: { position: 'absolute', width: 380, height: 380 },
  count: { fontSize: 76, lineHeight: 88, fontVariant: ['tabular-nums'] },
  big: { fontSize: 46, lineHeight: 54, fontVariant: ['tabular-nums'] },
  next: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 14 }, nextArt: { width: 92, height: 88, borderRadius: round.control },
  allDone: { marginBottom: 14 },
  /* finish */
  rise: { position: 'absolute', left: -60, right: -60, bottom: 0, height: '78%', transformOrigin: 'bottom' },
  end: { flexGrow: 1, justifyContent: 'center', gap: 22 }, sums: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 34, rowGap: 14 },
  way: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 6 }, fill: { flex: 1 },
});
