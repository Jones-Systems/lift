import { StyleSheet } from 'react-native';
import { color, deep } from './tokens';

const round = { borderRadius: 500, borderCurve: 'continuous' } as const;
const row = { flexDirection: 'row', alignItems: 'center' } as const;
const center = { alignItems: 'center', justifyContent: 'center' } as const;

/** A switch that is off still has to be found: at least 3 to 1 against what it stands on. */
const offDeep = '#B4C8C1', offLight = '#6C7D76';

export const snackShape = { short: 720, edge: 22, narrow: 380, /** Least height worth giving the person at ease. */ room: 170 } as const;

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
  modesTight: { flex: 1, marginHorizontal: 0 },

  how: { paddingHorizontal: 22, paddingTop: 14, gap: 2 },
  howShort: { paddingTop: 8 },
  figure: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minHeight: 88 },
  weight: { ...row, alignSelf: 'center', gap: 6 },
  weightKey: { ...center, ...round, width: 48, height: 48, backgroundColor: deep.cardStrong },
  weightText: { minWidth: 118, textAlign: 'center' },

  clock: { ...row, justifyContent: 'space-between', alignItems: 'flex-end', gap: 16, paddingHorizontal: 22 },
  clockNote: { flexShrink: 1, alignItems: 'flex-end', paddingBottom: 12 },
  // The way back stands where the clock was set back.
  clockUndo: { flex: 1, paddingBottom: 0, marginRight: -12 },
  clockUndoText: { paddingRight: 12 },
  over: { paddingHorizontal: 22, paddingBottom: 14, gap: 2 },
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
  setRow: { flexDirection: 'row', flexGrow: 1, gap: 6, paddingHorizontal: 22, paddingVertical: 4 },
  set: { flexGrow: 1, flexShrink: 0, minWidth: 80, minHeight: 60, justifyContent: 'center', borderRadius: 20, borderCurve: 'continuous', paddingHorizontal: 8, paddingVertical: 7, alignItems: 'center',
    backgroundColor: color.neutral, borderWidth: 2, borderColor: color.neutral },
  setDone: { backgroundColor: color.limeSoft, borderColor: color.limeSoft },
  setNow: { borderColor: color.action },
  setInk: { color: color.limeInk },
  setHead: { ...row, gap: 6 },
  setAdd: { flexGrow: 0, minWidth: 54, paddingHorizontal: 6 },
  fields: { paddingHorizontal: 22 },
  note: { ...row, justifyContent: 'space-between', gap: 8, minHeight: 48, paddingLeft: 24, paddingRight: 12 },
  noteKeys: { paddingLeft: 12 },
  noteChange: { ...row, flexShrink: 1 },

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
  track: { ...round, width: 56, height: 32, justifyContent: 'center', paddingHorizontal: 2, borderWidth: 2, borderColor: offDeep, backgroundColor: deep.well },
  trackLight: { borderColor: offLight, backgroundColor: color.ground },
  trackOn: { borderColor: deep.honey, backgroundColor: deep.honey },
  trackOnLight: { borderColor: color.action, backgroundColor: color.action },
  knob: { ...round, width: 24, height: 24, backgroundColor: color.surface },
  knobOff: { backgroundColor: offDeep }, knobOffLight: { backgroundColor: offLight }, knobOn: { backgroundColor: deep.low },

  // What was done.
  top: { paddingTop: 18, gap: 4 },
  done: { marginTop: 14 },
  doneRow: { ...row, gap: 12, minHeight: 48 },
  doneText: { flex: 1, minWidth: 0 },
  credit: { marginTop: 10, paddingHorizontal: 18, paddingTop: 4, paddingBottom: 14, gap: 6 },
  creditLine: { ...row, alignItems: 'flex-start', gap: 10 },
  creditMark: { paddingTop: 3 },
  // As wide as the week on Today, so the days stand where they stood there.
  week: { flexDirection: 'row', marginTop: 14, marginHorizontal: -22, paddingHorizontal: 10 },
  weekNow: { position: 'absolute', top: 0, bottom: 0, left: 2, right: 2, borderRadius: 20, borderCurve: 'continuous' },
  ease: { flexGrow: 1, marginHorizontal: -22 },
  easePerson: { position: 'absolute', top: 12, right: 0, bottom: 4, left: 0 },
  quiet: { ...row, justifyContent: 'space-around', flexWrap: 'wrap', minHeight: 48 },
  link: { ...row, ...round, justifyContent: 'center', minHeight: 48, paddingHorizontal: 12, gap: 8 },
  ask: { marginTop: 16, gap: 8 },
  askKeys: { ...row, flexWrap: 'wrap', gap: 10 },

  // The invitation on Today.
  offer: { ...row, marginHorizontal: 22, marginTop: 4, minHeight: 76, paddingRight: 12 },
  offerShort: { marginTop: 8, minHeight: 64 },
  // The words open the choices; the round button starts the one that is named.
  offerWords: { flex: 1, minWidth: 0, justifyContent: 'center', minHeight: 64, paddingLeft: 20, paddingRight: 10, paddingVertical: 6, gap: 2 },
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
  // The whole seventh of the row takes the tap; narrow phones get two rows instead.
  days: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -2 },
  day: { flexGrow: 1, flexBasis: 0, minWidth: 48, minHeight: 56, paddingHorizontal: 2 },
  dayWide: { flexGrow: 0, flexBasis: '25%', paddingBottom: 8 },
  dayFace: { ...center, borderRadius: 24, borderCurve: 'continuous', flexGrow: 1, minHeight: 56, backgroundColor: color.neutral },

  lock: { alignItems: 'center', paddingTop: 26, paddingBottom: 34, gap: 2 },
  lockTime: { fontSize: 88, lineHeight: 92 },
  // Small phones and larger text: the clock moves up beside Close, so every answer stays in view.
  lockTight: { flex: 1, alignItems: 'center', paddingRight: 48 },
  lockTimeTight: { fontSize: 48, lineHeight: 52 },
  lockDay: { textAlign: 'center', marginTop: -4, marginBottom: 12 },
  notice: { padding: 18, gap: 12, backgroundColor: color.surface },
  noticeTight: { padding: 14, gap: 8 },
  noticeHead: { ...row, gap: 10 },
  options: { gap: 8, marginTop: 4 },
  optionPair: { flexDirection: 'row', gap: 8 },
  optionHalf: { flexGrow: 1, flexBasis: 0, paddingHorizontal: 8 },
  option: { ...center, ...round, minHeight: 52, paddingHorizontal: 16, backgroundColor: color.tint },
  optionMain: { backgroundColor: color.action },
  lockLinks: { ...row, justifyContent: 'space-around', flexWrap: 'wrap', marginTop: 14 },
  lockLinksTight: { marginTop: 4 },
});
