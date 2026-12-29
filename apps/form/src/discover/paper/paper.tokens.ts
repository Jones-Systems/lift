import { StyleSheet } from 'react-native';
import { round, space } from '../theme.tokens';

export const p = StyleSheet.create({
  tapInner: { flexGrow: 1 },
  dim: { opacity: 0.45 },
  light: { position: 'absolute', top: 0, left: 0 },
  roundFill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, borderRadius: 24 },
  choice: { flexDirection: 'row', borderRadius: round.control, padding: 4, gap: 2 },
  choiceFill: { alignSelf: 'stretch' }, choiceWrap: { alignSelf: 'flex-start', flexWrap: 'wrap', maxWidth: '100%' },
  choiceStack: { flexDirection: 'column', alignSelf: 'stretch' },
  choiceShare: { flex: 1 },
  choiceItem: { minHeight: 44, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 8, alignItems: 'center', justifyContent: 'center' },
  choiceItemFill: { paddingHorizontal: 6 },
  choiceLight: { position: 'absolute', borderRadius: 14 },
  button: { minHeight: 56, borderRadius: round.control, paddingHorizontal: 24, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  chip: { minHeight: 44, borderRadius: 16, paddingHorizontal: 15, paddingVertical: 9, flexDirection: 'row', alignItems: 'center', gap: 7 },
  round: { width: space.target, height: space.target, alignItems: 'center', justifyContent: 'center' },
  link: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 7, alignSelf: 'flex-start' },
  credit: { paddingTop: 8 },
  changed: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 }, changedWords: { flexShrink: 1 },
  undo: { minHeight: 44, minWidth: 72, borderRadius: 14, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
});
