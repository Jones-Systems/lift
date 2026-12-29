import { StyleSheet } from 'react-native';

export const stage = {
  /** The small view at the top right, and the space the name and lead cue always leave for it. */
  mini: { w: 104, h: 128 }, miniShort: { w: 92, h: 112 }, gap: 14, gutter: 24,
  /** Someone standing may lean a little over the words' empty side. */
  reach: 1.35, lean: 8,
  broadShort: { x: 0.745, w: 0.56, under: 0.3 }, lift: 12,
  broad: { x: 0.67, w: 0.66, under: 0.7 },
  /** Room for the playback row under the large view. */
  keys: 52, side: 12, least: 84,
  /** `large` is the room the person keeps under enlarged words. */
  min: 216, large: 130, more: 44,
  /** Times the movement plays through before the cues take over. */
  reps: 2,
  leave: 150, arrive: 260, settle: 130, bar: 900,
};
export const s = StyleSheet.create({
  screen: { flexGrow: 1 },
  head: { paddingHorizontal: stage.gutter, gap: 10 },
  course: { minHeight: 28, justifyContent: 'center' },
  legs: { flexDirection: 'row', gap: 5 },
  leg: { height: 4, borderRadius: 2, overflow: 'hidden' },
  legFill: { height: 4, borderRadius: 2 },
  stage: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minHeight: stage.min },
  unsettled: { opacity: 0 },
  title: { position: 'absolute', top: 0, left: stage.gutter },
  layer: { ...StyleSheet.absoluteFill },
  front: { zIndex: 2 },
  leadSmall: { minHeight: 44, paddingVertical: 6, gap: 2, alignSelf: 'flex-start' },
  lead: { gap: 4, paddingTop: 8, paddingBottom: 10 },
  keys: { position: 'absolute', left: stage.gutter, right: stage.gutter, bottom: 0, minHeight: 44,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  pose: { position: 'absolute', left: stage.gutter, bottom: 50 },
  keyset: { flexDirection: 'row', gap: 8 },
  pill: { minHeight: 44, borderRadius: 22, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 8 },
  other: { minHeight: 50, paddingVertical: 10, borderTopWidth: 1, justifyContent: 'center' },
  otherShort: { minHeight: 44, paddingVertical: 7 },
  list: { paddingHorizontal: stage.gutter },
  listEnd: { paddingBottom: 24 },
  listArea: { position: 'absolute', left: 0, right: 0, bottom: 50 },
  listAreaShort: { bottom: 45 },
  mini: { position: 'absolute', top: 0, right: stage.gutter, borderRadius: 20, borderCurve: 'continuous', overflow: 'hidden' },
  miniKey: { justifyContent: 'flex-end', alignItems: 'flex-end', padding: 6, zIndex: 3 },
  panel: { paddingHorizontal: stage.gutter, paddingTop: 10, gap: 2 },
  panelShort: { paddingTop: 2 },
  panelHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, minHeight: 44 },
  steps: { paddingHorizontal: stage.gutter, gap: 12, flexGrow: 1, paddingBottom: 12 },
  timer: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 4, paddingVertical: 12, minHeight: 160 },
  restBar: { height: 4, borderRadius: 2, width: '56%', maxWidth: 260, overflow: 'hidden', marginTop: 6 },
  restFill: { height: 4, borderRadius: 2 },
  card: { borderRadius: 20, borderCurve: 'continuous', paddingHorizontal: 16, paddingVertical: 14, gap: 4 },
  correct: { marginVertical: 6, marginHorizontal: -14 },
  moveSets: { borderTopWidth: 1, paddingTop: 10 },
  moveHead: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52 },
  setRow: { flex: 1, minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 14, paddingRight: 8 },
  changed: { minHeight: 48, borderRadius: 16, paddingLeft: 16, paddingRight: 14, marginVertical: 4, flexDirection: 'row', alignItems: 'center', gap: 12 },
  skip: { alignSelf: 'flex-start' },
  /** The words are small, the place to tap is not. */
  undo: { paddingVertical: 12, marginVertical: -12, paddingHorizontal: 12, marginHorizontal: -12 },
  pillTight: { paddingHorizontal: 10 },
  moveRow: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: 1, paddingVertical: 10 },
});
