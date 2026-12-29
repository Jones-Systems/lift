// Layout of the two-sided set panel, built from tokens.ts.
import { StyleSheet } from 'react-native';
import { c, size } from './tokens';

export const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: c.paper }, grow: { flexGrow: 1 }, fill: { flex: 1 }, over: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  column: { flexGrow: 1, width: '100%', maxWidth: size.column, alignSelf: 'center', paddingHorizontal: size.gutter },
  row: { flexDirection: 'row', alignItems: 'center' }, wrap: { flexWrap: 'wrap' },
  header: { minHeight: size.header, flexDirection: 'row', alignItems: 'center', gap: size.gap, marginBottom: size.gap },
  round: { width: size.target, height: size.target, borderRadius: size.target / 2, alignItems: 'center', justifyContent: 'center' },
  quiet: { backgroundColor: c.quiet }, quietDown: { backgroundColor: c.quietDown },
  // The panel
  panel: { flexGrow: 1, flexShrink: 0 }, turning: { flex: 1 },
  side: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, borderRadius: size.panel, overflow: 'hidden', backfaceVisibility: 'hidden' },
  strip: { minHeight: size.strip, flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 20, paddingRight: 16, paddingVertical: 10, borderTopLeftRadius: 22, borderTopRightRadius: 22 },
  stage: { flex: 1 }, stageButtons: { position: 'absolute', left: 12, right: 12, bottom: 12, flexDirection: 'row', justifyContent: 'space-between' }, stageButton: { backgroundColor: c.paper },
  cues: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 24, paddingTop: 18, paddingBottom: 40, gap: 20 }, cuesTight: { gap: 14, paddingTop: 12, paddingBottom: 32 }, under: { marginBottom: -22 }, others: { gap: 8 }, cueNow: { gap: 6 },
  thumb: { width: size.thumb, height: size.thumb, borderRadius: size.thumb / 2, overflow: 'hidden' }, person: { width: '100%', height: '100%' }, closer: { transform: [{ scale: 1.4 }] },
  // Under the panel. Every row keeps its height, so the controls below never move.
  status: { minHeight: size.status, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: size.gap, marginTop: 4 },
  words: { minHeight: size.target, paddingHorizontal: 12, justifyContent: 'center', borderRadius: size.target / 2 }, wordsEnd: { marginRight: -12 },
  sets: { flexGrow: 0, marginBottom: size.gap }, setsIn: { gap: size.gap, flexGrow: 1 },
  chip: { minHeight: size.chip, borderRadius: size.chipRadius, flexDirection: 'row', alignItems: 'stretch', overflow: 'hidden' },
  chipIn: { flexGrow: 1, justifyContent: 'center', paddingLeft: 12 }, chipNow: { backgroundColor: c.quiet }, chipEdit: { backgroundColor: c.ink },
  undo: { justifyContent: 'center', alignItems: 'center', minWidth: size.target },
  weight: { flex: 1.28 }, steppers: { flexDirection: 'row', gap: 20, marginBottom: 10 },
  stepper: { flex: 1, minHeight: size.stepper, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, stepperMiddle: { flex: 1, alignItems: 'center' }, off: { opacity: 0.4 }, bodyweight: { minHeight: size.target, justifyContent: 'center' },
  input: { width: '100%', textAlign: 'center', color: c.ink, padding: 0, borderWidth: 0 },
  button: { minHeight: size.button, borderRadius: size.buttonRadius, backgroundColor: c.green, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  buttonDown: { backgroundColor: c.greenDown }, buttonLight: { backgroundColor: c.cuesText },
  // The list and the end
  list: { gap: size.rowGap, paddingVertical: size.wide }, item: { minHeight: size.target, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }, itemDown: { opacity: 0.6 },
  top: { paddingTop: size.wide, gap: 6 }, foot: { gap: 4, paddingTop: size.gap }, deep: { backgroundColor: c.cues }, center: { alignItems: 'center' }, shrink: { flexShrink: 1 },
});
