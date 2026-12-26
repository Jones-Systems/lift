import { StyleSheet } from 'react-native';
export const z = StyleSheet.create({
  lead: { paddingHorizontal: 22, paddingVertical: 22, gap: 10, marginBottom: 6 },
  leadPaper: { left: -30, right: -30, top: 0, bottom: 0 },
  sizes: { flexDirection: 'row', gap: 12 },
  size: { flex: 1 }, sizeInner: { height: 78, alignItems: 'center', justifyContent: 'center' },
  toggle: { minHeight: 70, flexDirection: 'row', alignItems: 'center', gap: 14 },
  words: { flex: 1 },
  track: { width: 64, height: 38 }, trackPaper: { top: 2, right: 0, bottom: 2, left: 0 },
  knob: { position: 'absolute', top: 3, left: 3, width: 32, height: 32 },
  art: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
});
export const travel = 26;
export const sampleSizes = [20, 26, 33];
