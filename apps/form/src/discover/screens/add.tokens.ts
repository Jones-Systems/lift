import { StyleSheet } from 'react-native';

export const size = { edge: 20, chip: 24, icon: 22, gap: 24, fly: 84 } as const;
export const a = StyleSheet.create({
  fill: { flex: 1 }, shrink: { flexShrink: 1 },
  cover: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, zIndex: 20 },
  behind: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  fit: { top: 0, right: 0, bottom: 0, left: 0 },
  dock: { position: 'absolute', top: size.gap, right: 0, bottom: 0, left: 0, justifyContent: 'flex-end' },
  sheet: { maxHeight: '100%', paddingTop: 20, outlineStyle: 'none' } as object,
  crest: { position: 'absolute', left: 0, right: 0, top: 0, height: 26 },
  under: { position: 'absolute', left: 0, right: 0, top: 22, bottom: -60 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: size.edge - 6, paddingRight: size.edge - 6 },
  art: { width: 76, height: 78 }, artPaper: { top: 10, right: 4, bottom: 2, left: 4 },
  body: { paddingBottom: 6 },
  side: { paddingHorizontal: size.edge },
  /* which workout */
  plans: { gap: 10, paddingHorizontal: size.edge - 4, paddingTop: 12, paddingBottom: 8 },
  plan: { width: 158 },
  planInner: { minHeight: 122, paddingHorizontal: 18, paddingVertical: 14, gap: 1 },
  planIn: { flexDirection: 'row', flexWrap: 'wrap', gap: 3, marginTop: 'auto', paddingTop: 8 },
  chip: { width: size.chip, height: size.chip },
  tick: { position: 'absolute', top: -8, right: -4, width: 34, height: 34, alignItems: 'center', justifyContent: 'center', zIndex: 2 },
  already: { paddingHorizontal: size.edge, paddingTop: 2 },
  /* sets go sideways */
  setsHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingHorizontal: size.edge, paddingTop: 12 },
  words: { flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 1 },
  counter: { flexDirection: 'row', gap: 6 },
  sets: { gap: 8, paddingHorizontal: size.edge - 4, paddingVertical: 10 },
  set: { minWidth: 98, minHeight: 66, paddingHorizontal: 16, paddingVertical: 9, alignItems: 'center', justifyContent: 'center' },
  /* the two steppers */
  steppers: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingHorizontal: size.edge - 4 },
  stepper: { flexGrow: 1, flexBasis: 150, paddingHorizontal: 10, paddingTop: 17, paddingBottom: 17, alignItems: 'center', justifyContent: 'center' },
  stepperRow: { flexDirection: 'row', justifyContent: 'center', gap: 26, marginTop: 5 },
  different: { paddingHorizontal: size.edge, paddingTop: 6, minHeight: 50, justifyContent: 'center' },
  foot: { paddingHorizontal: size.edge, paddingTop: 10 },
  /* the piece on its way */
  flying: { position: 'absolute', top: 0, left: 0, width: size.fly, height: size.fly, zIndex: 30 },
});
