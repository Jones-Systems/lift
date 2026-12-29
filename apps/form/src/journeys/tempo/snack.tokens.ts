import { StyleSheet } from 'react-native';
import { color, deep } from './tokens';

const round = { borderRadius: 500, borderCurve: 'continuous' } as const;
const row = { flexDirection: 'row', alignItems: 'center' } as const;
const center = { alignItems: 'center', justifyContent: 'center' } as const;

export const snackShape = { short: 720, bar: 46, least: 4, ease: 420 } as const;

export const k = StyleSheet.create({
  under: { display: 'none' },
  screen: { flex: 1, minHeight: 0 },
  side: { paddingHorizontal: 22 },
  bar: { ...row, justifyContent: 'space-between', gap: 10, minHeight: 60, paddingHorizontal: 16 },
  barText: { flex: 1, alignItems: 'center', minWidth: 0 },

  // Follow the time, or count reps.
  modes: { ...row, ...round, alignItems: 'stretch', marginHorizontal: 22, padding: 4, backgroundColor: deep.well },
  mode: { ...center, ...round, flexGrow: 1, flexBasis: 0, minHeight: 48, paddingHorizontal: 10, paddingVertical: 6 },
  modeOn: { backgroundColor: deep.cardStrong },

  how: { paddingHorizontal: 22, paddingTop: 14, gap: 2 },
  howShort: { paddingTop: 8 },
  figure: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minHeight: 130 },
  weight: { ...row, alignSelf: 'center', gap: 4 },
  weightKey: { ...center, width: 48, height: 48 },
  weightText: { minWidth: 118, textAlign: 'center' },

  clock: { ...row, justifyContent: 'space-between', alignItems: 'flex-end', gap: 16, paddingHorizontal: 22 },
  clockNote: { flexShrink: 1, alignItems: 'flex-end', paddingBottom: 12 },
  right: { textAlign: 'right' },
  rail: { flexDirection: 'row', gap: 5, paddingHorizontal: 22, marginTop: 2 },
  railPart: { flexGrow: 1, flexBasis: 0, height: 6, ...round, overflow: 'hidden', backgroundColor: deep.rule },
  railFill: { height: '100%', ...round, backgroundColor: deep.honey },
  keys: { ...row, gap: 12, paddingHorizontal: 22, paddingTop: 18 },
  keysShort: { paddingTop: 10 },
  key: { ...round, ...center, width: 60, height: 60, backgroundColor: deep.cardStrong },
  main: { flex: 1 },

  // Numbers stand on light, as they do in a workout.
  panel: { paddingTop: 12, borderTopLeftRadius: 28, borderTopRightRadius: 28, borderCurve: 'continuous', backgroundColor: color.ground },
  panelShort: { paddingTop: 6 },
  keyLight: { backgroundColor: color.neutral },
  sets: { flexGrow: 0 },
  setRow: { flexDirection: 'row', flexGrow: 1, gap: 8, paddingHorizontal: 22, paddingVertical: 4 },
  set: { flexGrow: 1, flexBasis: 0, minWidth: 124, minHeight: 60, justifyContent: 'center', borderRadius: 20, borderCurve: 'continuous', paddingHorizontal: 14, paddingVertical: 7,
    backgroundColor: color.neutral, borderWidth: 2, borderColor: color.neutral },
  setDone: { backgroundColor: color.limeSoft, borderColor: color.limeSoft },
  setNow: { borderColor: color.action },
  setInk: { color: color.limeInk },
  setHead: { ...row, gap: 6 },
  setAdd: { flexGrow: 0, flexBasis: 'auto', minWidth: 68, alignItems: 'center' },
  fields: { paddingHorizontal: 22 },
  note: { ...row, justifyContent: 'space-between', gap: 8, minHeight: 48, paddingLeft: 24, paddingRight: 12 },

  leave: { gap: 8 },

  // The choices.
  first: { marginTop: 10, padding: 20, gap: 14 },
  firstTop: { ...row, gap: 8 },
  firstText: { flex: 1, minWidth: 0, gap: 4 },
  firstPicture: { width: 168, height: 150, marginVertical: -14, marginRight: -34, marginLeft: -26 },
  choices: { marginTop: 14, gap: 4 },
  choice: { ...row, gap: 12, minHeight: 80, paddingVertical: 8 },
  choicePicture: { width: 88, height: 84, marginLeft: -18, marginRight: -8, marginVertical: -8 },
  choiceText: { flex: 1, minWidth: 0, gap: 1 },
  play: { ...round, ...center, width: 48, height: 48, backgroundColor: deep.cardStrong },
  toggle: { ...row, gap: 14, minHeight: 56, justifyContent: 'space-between' },
  track: { ...round, width: 56, height: 32, justifyContent: 'center', paddingHorizontal: 4, backgroundColor: deep.rule },
  trackLight: { backgroundColor: '#A9B6AF' },
  trackOn: { backgroundColor: deep.honey },
  trackOnLight: { backgroundColor: color.action },
  knob: { ...round, width: 24, height: 24, backgroundColor: color.surface },
  knobOn: { transform: [{ translateX: 24 }] },

  // What was done.
  top: { paddingTop: 10, gap: 0 },
  total: { ...row, alignItems: 'baseline', gap: 10 },
  done: { marginTop: 8 },
  doneRow: { ...row, gap: 12, minHeight: 48 },
  doneText: { flex: 1, minWidth: 0 },
  credit: { marginTop: 10, paddingHorizontal: 18, paddingTop: 4, paddingBottom: 14, gap: 6 },
  creditLine: { ...row, alignItems: 'flex-start', gap: 10 },
  creditMark: { paddingTop: 3 },
  week: { marginTop: 16, gap: 8 },
  days: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  day: { flexGrow: 1, flexBasis: 0, alignItems: 'center', gap: 6 },
  dayBar: { width: 14, borderRadius: 7 },
  dayRest: { backgroundColor: deep.rule },
  dayDone: { backgroundColor: deep.soft },
  dayNow: { backgroundColor: deep.honey },
  quiet: { ...row, justifyContent: 'space-around', flexWrap: 'wrap', minHeight: 48 },
  link: { ...row, ...round, justifyContent: 'center', minHeight: 48, paddingHorizontal: 12, gap: 8 },
  ask: { marginTop: 16, gap: 8 },
  askKeys: { ...row, flexWrap: 'wrap', gap: 10 },

  // The invitation on Today.
  offer: { ...row, marginHorizontal: 22, marginTop: 14, minHeight: 80, paddingRight: 12 },
  // The words open the choices; the round button starts the one that is named.
  offerWords: { flex: 1, minWidth: 0, justifyContent: 'center', minHeight: 80, paddingLeft: 20, paddingRight: 10, paddingVertical: 10, gap: 2 },
  offerHead: { ...row, gap: 12 },
  offerMore: { ...row, gap: 2 },
  offerGo: { ...round, ...center, width: 56, height: 56, backgroundColor: deep.cardStrong },
});

export const r = StyleSheet.create({
  message: { ...row, alignItems: 'flex-start', gap: 14, padding: 18 },
  messageText: { flex: 1, minWidth: 0, gap: 2 },
  mark: { ...center, width: 32, height: 32, borderRadius: 9, borderCurve: 'continuous', backgroundColor: color.action },
  facts: { marginTop: 24, gap: 18 },
  fact: { gap: 2 },
  flushLeft: { alignSelf: 'flex-start', paddingHorizontal: 0, marginTop: 10 },
  note: { marginTop: 18, marginBottom: 8 },
  choice: { gap: 10 },
  undo: { ...row, justifyContent: 'space-between', gap: 8, minHeight: 56, marginTop: 12, marginBottom: 6, paddingLeft: 18, paddingRight: 6, borderRadius: 20, borderCurve: 'continuous', backgroundColor: color.limeSoft },
  status: { marginTop: 12, gap: 4 },
  statusKeys: { ...row, flexWrap: 'wrap', gap: 10, marginTop: 12 },
  part: { marginTop: 28, gap: 10 },
  row: { flexDirection: 'row', gap: 10 },
  many: { ...center, ...round, flexGrow: 1, flexBasis: 0, minHeight: 60, backgroundColor: color.neutral },
  on: { backgroundColor: color.action },
  hours: { gap: 10 },
  hour: { ...row, ...round, justifyContent: 'space-between', padding: 6, backgroundColor: color.neutral },
  hourKey: { ...round, ...center, width: 52, height: 52, backgroundColor: color.surface },
  hourText: { flex: 1, alignItems: 'center' },
  days: { flexDirection: 'row', gap: 5 },
  day: { ...center, borderRadius: 24, borderCurve: 'continuous', flexGrow: 1, flexBasis: 0, minHeight: 56, backgroundColor: color.neutral },

  lock: { alignItems: 'center', paddingTop: 26, paddingBottom: 34, gap: 2 },
  lockTime: { fontSize: 88, lineHeight: 92 },
  notice: { padding: 18, gap: 12, backgroundColor: color.surface },
  noticeHead: { ...row, gap: 10 },
  options: { gap: 8, marginTop: 4 },
  option: { ...center, ...round, minHeight: 52, paddingHorizontal: 16, backgroundColor: color.tint },
  optionMain: { backgroundColor: color.action },
  lockLinks: { ...row, justifyContent: 'space-around', flexWrap: 'wrap', marginTop: 14 },
});
