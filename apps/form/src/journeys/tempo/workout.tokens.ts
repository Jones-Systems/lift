import { Platform, StyleSheet } from 'react-native';
import { color, deep } from './tokens';

const row = { flexDirection: 'row', alignItems: 'center' } as const;
const center = { alignItems: 'center', justifyContent: 'center' } as const;
const round = { borderRadius: 500, borderCurve: 'continuous' } as const;
const soft = { borderCurve: 'continuous' } as const;
const all = { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 } as const;

/** Below this window height the workout tightens so a set can be logged without scrolling. */
export const shortHeight = 720;
/** From this window height the person has room to stand and breathe above the rest clock. */
export const tallHeight = 800;
export const sizes = {
  mark: 44, markNow: 52, markTight: 36, markNowTight: 44, step: 13, stepTight: 9, stepTall: 5, gap: 4, gapTight: 3,
  swipe: 16, travel: 44, still: 6, reach: { top: 6, bottom: 6, left: 3, right: 3 },
  /** How much of the window the light panel may take before it scrolls inside itself. */
  panel: 0.62, panelLarge: 0.6,
  /** The light behind the rest clock, across and at its narrowest and widest. */
  glow: 520, glowFrom: 0.72, glowTo: 1.1,
};
/** Two sizes between the shared steps: a cue that usually fits one line, and the one large time of a rest. */
export const words = { cue: { fontSize: 19, lineHeight: 25 }, clock: { fontSize: 124, lineHeight: 126 }, clockShort: { fontSize: 88, lineHeight: 92 },
  clockUnit: { fontSize: 60, lineHeight: 66 } };
export const beat = { inhale: 4000, exhale: 5600, line: 15, last: 10, second: 1000,
  /** The panel goes down a little quicker than it comes up. The figure behind it changes only once it is down. */
  lower: 340, fade: 170, change: 460,
  /** How long a new main button ignores a leftover tap, and how long the end of a rest is shown. */
  guard: 700, ready: 1500 };
/** One warm light, brightest in the middle and gone at its edge. */
export const glow = { tint: color.limeSoft, core: 0.34, mid: 0.15, still: 0.88 };

export const w = StyleSheet.create({
  // Clipped rather than hidden, so nothing lowered out of view can ever scroll the page.
  shell: { flex: 1, overflow: 'hidden', ...(Platform.OS === 'web' && { overflow: 'clip' } as object) },
  top: { paddingHorizontal: 22, zIndex: 4 },
  body: { flex: 1, minHeight: 0 },
  bar: { ...row, justifyContent: 'space-between', minHeight: 62, gap: 8 },
  barShort: { minHeight: 56 },
  clock: { alignItems: 'center', flexShrink: 1 },

  track: { marginHorizontal: -22, zIndex: 3 },
  trackRow: { ...row, flexGrow: 1, justifyContent: 'center', paddingHorizontal: 26, gap: 4, minHeight: 58 },
  trackRowShort: { minHeight: 50 },
  trackRowTight: { gap: 3, paddingHorizontal: 20 },
  tile: { ...row, ...center, minWidth: 48, minHeight: 48, gap: 4 },
  tileTight: { gap: 3 },
  mark: { ...center, ...round, backgroundColor: deep.cardStrong },
  markNow: { backgroundColor: color.surface },
  markDone: { backgroundColor: deep.honey },
  markDoneNow: { borderWidth: 3, borderColor: color.surface },
  step: { ...round, overflow: 'hidden', backgroundColor: deep.rule },
  stepNow: { backgroundColor: color.surface },
  stepFill: { ...all, ...round, backgroundColor: deep.honey, transformOrigin: 'left' },

  upper: { flex: 1, minHeight: 0, zIndex: 1 },
  upperBody: { flexGrow: 1, paddingHorizontal: 22 },
  name: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginTop: 4, minHeight: 48 },
  nameText: { flexShrink: 1 },
  nameShort: { marginTop: 0 },
  cue: { minHeight: 48, justifyContent: 'center', gap: 2 },
  cueShort: { marginTop: -8 },
  cueRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  cueMark: { marginTop: 3 },
  dots: { ...row, gap: 4 },
  dot: { width: 6, height: 6, ...round, backgroundColor: color.rule },
  dotOn: { width: 16, backgroundColor: color.action },
  dotDeep: { backgroundColor: deep.rule }, dotDeepOn: { backgroundColor: deep.ink },
  cueHead: { ...row, gap: 8 },

  stageBox: { flexGrow: 1 },
  stage: { flexGrow: 1, flexBasis: 200, minHeight: 200, maxHeight: 460, marginHorizontal: -22 },
  stageShort: { flexBasis: 150, minHeight: 150 },
  stageLarge: { flexBasis: 150, minHeight: 150 },
  stageLeast: { flexBasis: 108, minHeight: 108 },
  practice: { flexBasis: 228, minHeight: 228, maxHeight: 380 },
  athlete: { ...all },
  corner: { position: 'absolute', zIndex: 4 },
  topLeft: { top: 4, left: 0 },
  hint: { ...row, gap: 6, position: 'absolute', zIndex: 4, left: 22, bottom: 4 },
  foot: { ...row, gap: 12, minHeight: 48, paddingBottom: 8 },
  key: { ...row, ...center, ...round, minWidth: 48, minHeight: 48, gap: 6, paddingHorizontal: 14, backgroundColor: color.tint },
  keyDeep: { backgroundColor: deep.card },
  steps: { gap: 12, paddingVertical: 10 },
  stepRow: { flexDirection: 'row', gap: 14, alignItems: 'flex-start' },
  stepNumber: { minWidth: 22 },
  constraint: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 5 },

  panel: { zIndex: 3, backgroundColor: color.ground, borderTopLeftRadius: 32, borderTopRightRadius: 32, borderCurve: 'continuous', paddingTop: 14,
    boxShadow: '0 -8px 30px 0 #0B252638' },
  panelShort: { paddingTop: 10 },
  panelScroll: { flexGrow: 0, flexShrink: 1 },
  panelBody: { paddingHorizontal: 22, paddingBottom: 4 },
  choose: { ...row, gap: 14 }, chooseTall: { gap: 8 },
  panelFoot: { paddingHorizontal: 22, paddingTop: 8, gap: 2 },

  chips: { marginHorizontal: -22, flexGrow: 0 },
  chipRow: { flexDirection: 'row', alignItems: 'stretch', flexGrow: 1, gap: 6, paddingHorizontal: 22 },
  chip: { flexGrow: 1, flexBasis: 0, minWidth: 98, minHeight: 58, ...soft, borderRadius: 20, paddingHorizontal: 13, paddingVertical: 7, justifyContent: 'center' },
  chipShort: { minHeight: 50, paddingVertical: 4 },
  chipDone: { backgroundColor: color.limeSoft },
  chipNow: { backgroundColor: color.action },
  chipHead: { ...row, gap: 5 },
  chipAll: { flexGrow: 0, flexBasis: 'auto', minWidth: 54, alignItems: 'center', paddingHorizontal: 8 },
  onNow: { color: color.surface }, onNowSoft: { color: deep.soft },

  fields: { gap: 10, paddingTop: 10, paddingBottom: 4 },
  fieldsShort: { paddingTop: 6, paddingBottom: 0 },
  // Small phones lend the steppers some of the page margin.
  fieldsNarrow: { marginHorizontal: -12 },
  fieldsStack: { flexDirection: 'column' },
  fieldsPair: { flexDirection: 'row' },
  half: { flexGrow: 1, flexBasis: 0, minWidth: 0 },
  well: { flexGrow: 1, justifyContent: 'space-between' },
  stepper: { ...row, justifyContent: 'space-between' },
  stepKey: { ...center, width: 56, height: 56 },
  stepKeySmall: { width: 48, height: 48 },
  stepMark: { ...round, ...center, width: 52, height: 52, backgroundColor: color.tint },
  stepMarkSmall: { width: 44, height: 44 },
  stepMarkDeep: { backgroundColor: deep.cardStrong },
  number: { ...center, flex: 1, minWidth: 48, minHeight: 56 },
  numberSmall: { minWidth: 44, minHeight: 48 },
  numberWide: { flexDirection: 'row', alignItems: 'baseline', alignContent: 'center', gap: 6 },
  numberText: { textAlign: 'center' },
  spinner: { gap: 10 },
  spinnerRows: { justifyContent: 'center' },
  spinnerBand: { position: 'absolute', left: 0, right: 0, ...soft, borderRadius: 20, backgroundColor: color.tint,
    alignItems: 'flex-end', justifyContent: 'center', paddingRight: 22 },
  entry: { ...soft, borderRadius: 24, minHeight: 84, paddingVertical: 10, textAlign: 'center', color: color.ink, backgroundColor: color.surface,
    borderWidth: 2, borderColor: color.action },
  entryWrong: { borderColor: color.alert },
  wrong: { color: color.alert },
  bodyweight: { ...center, minHeight: 56, paddingHorizontal: 6 },
  last: { ...row, justifyContent: 'center', gap: 6, paddingTop: 6, paddingBottom: 2 },
  lastShort: { paddingTop: 0, paddingBottom: 0 },
  undo: { textDecorationLine: 'underline' },
  veiled: { opacity: 0 },
  panelNote: { textAlign: 'center', paddingTop: 8 },


  rest: { ...all, zIndex: 2 },
  restBody: { flexGrow: 1, paddingHorizontal: 22, paddingBottom: 8, gap: 12 },
  restFoot: { ...row, gap: 12, paddingHorizontal: 22, paddingTop: 8 },
  breath: { flexGrow: 1, flexBasis: 220, minHeight: 210, ...center },
  breathShort: { flexBasis: 170, minHeight: 164 },
  glow: { position: 'absolute', left: '50%', marginLeft: -sizes.glow / 2, marginTop: -sizes.glow / 2 },
  glowDone: { top: '34%' },
  time: { textAlign: 'center' },
  person: { alignSelf: 'stretch', flexGrow: 0, flexShrink: 1, flexBasis: 200, minHeight: 0, marginHorizontal: -22 },
  roundKey: { ...round, ...center, minWidth: 60, minHeight: 60, paddingHorizontal: 10, backgroundColor: deep.cardStrong },
  logged: { ...row, minHeight: 52, gap: 4 },
  loggedText: { ...row, flex: 1, minWidth: 0, minHeight: 52, gap: 12 },
  tick: { ...round, ...center, width: 30, height: 30, backgroundColor: deep.honey },
  next: { ...soft, borderRadius: 26, backgroundColor: deep.card, paddingHorizontal: 14, paddingTop: 10, paddingBottom: 12, gap: 6 },
  nextHead: { ...row, gap: 12, minHeight: 60 },
  nextFields: { flexDirection: 'row', gap: 14 },
  picture: { width: 60, height: 60 },

  state: { gap: 2, paddingBottom: 16 },
  choices: { gap: 10 },
  choice: { ...row, ...soft, borderRadius: 24, gap: 14, minHeight: 68, paddingVertical: 11, paddingHorizontal: 16, backgroundColor: color.surface },
  choiceCare: { backgroundColor: color.alertSoft },
  help: { gap: 8, paddingLeft: 38, paddingBottom: 6 },
  helpKey: { alignSelf: 'flex-start' },
  leaveRow: { paddingTop: 16 },
  wider: { flexGrow: 2, flexBasis: 0 },
  headerSpace: { width: 48 },

  guideArt: { marginHorizontal: -22, flexGrow: 0, flexBasis: 330, minHeight: 330 },
  guideArtShort: { flexBasis: 240, minHeight: 240 },
  guideArtSmall: { flexBasis: 190, minHeight: 190 },
  safety: { ...soft, borderRadius: 22, backgroundColor: color.alertSoft, paddingHorizontal: 16, paddingVertical: 12, marginTop: 10 },
  part: { paddingTop: 26, gap: 8 },
  cueChoice: { ...row, ...soft, gap: 14, borderRadius: 22, minHeight: 60, paddingHorizontal: 16, paddingVertical: 10, backgroundColor: color.surface },
  cueChosen: { backgroundColor: color.tint },
  cueDot: { ...round, ...center, width: 28, height: 28, backgroundColor: color.neutral },
  cueDotOn: { backgroundColor: color.action },
  cueChoices: { gap: 8 },
  tally: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 14, paddingVertical: 18 },
  tallyItem: { gap: 0, flexShrink: 1 },
  review: { gap: 16, paddingTop: 8, paddingBottom: 14 },
  reviewRow: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 60 },
  marks: { ...row, flexWrap: 'wrap', gap: 5, paddingTop: 5 },
  markSmall: { ...round, width: 22, height: 7, backgroundColor: color.rule },
  markSmallDone: { backgroundColor: color.done },
  marksText: { marginLeft: 5 },
  tickBig: { width: 34, height: 34 },
  goMark: { ...row, gap: 4 },
  ask: { gap: 10, ...soft, borderRadius: 24, padding: 18, marginTop: 4, backgroundColor: color.surface },
  centre: { alignSelf: 'center', marginTop: 4 },
  loggedSets: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  loggedSet: { ...row, flexGrow: 1, flexBasis: 150, ...soft, borderRadius: 20, paddingLeft: 16, paddingRight: 2, minHeight: 58, backgroundColor: color.limeSoft },
  loggedSetText: { flex: 1, minHeight: 58, justifyContent: 'center', paddingVertical: 6 },
  allDone: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 200 },
  pickUp: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
  doneFoot: { paddingHorizontal: 22, paddingTop: 8, gap: 2 },
});
