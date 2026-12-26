import { StyleSheet } from 'react-native';
import { color, pigments } from './tokens';

const row = { flexDirection: 'row', alignItems: 'center' } as const;
const center = { alignItems: 'center', justifyContent: 'center' } as const;
const round = { borderRadius: 500, borderCurve: 'continuous' } as const;
const soft = { borderCurve: 'continuous' } as const;
const all = { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 } as const;

/** Rest is a deep evergreen place lit by one marigold band. White at low strength gives its cards and ripples. */
export const field = {
  rest: color.pressed, ghost: color.surface + '24', ghostWell: color.surface + '14', ripple: color.surface + '10',
  card: color.surface + '22', quiet: color.tint, doneEdge: '#D9962B', shade: '#04271F73',
};
export const ringTone = {
  lime: { body: pigments.lime, well: pigments.limeWell, lip: '#FFEDC2', rib: '#7A4A08' },
  blue: { body: pigments.blue, well: pigments.blueWell, lip: '#83C9B7', rib: '#06392E' },
  ice: { body: pigments.ice, well: pigments.iceWell, lip: '#EDF9F7', rib: '#4C827D' },
} as const;

/** Below this window height the workout tightens so a set can be logged without scrolling. */
export const shortHeight = 720;
export const sizes = {
  tile: 42, tileNow: 54, step: 8, gap: 5, tileTight: 34, tileNowTight: 46, stepTight: 5, gapTight: 3, tall: 44,
  /** The rest band, drawn in its own units. */
  loop: { width: 360, height: 296, x: 162, y: 104, band: 52, middle: 122 },
  edge: 44, bow: 11,
  /** The loop around the athlete's feet, in metres. */
  floor: { radius: 0.52, spare: 0.14, flat: 0.2, band: 0.085, thin: 9, max: 0.46, below: 18, drop: 150 },
  swipe: 16, travel: 44, reach: { top: 6, bottom: 6, left: 3, right: 3 },
};
/** Two sizes between the shared steps: a cue that usually fits one line, and a rest clock that fits inside the band. */
export const words = { cue: { fontSize: 19, lineHeight: 25 }, clock: { fontSize: 68, lineHeight: 74 }, clockShort: { fontSize: 50, lineHeight: 56 } };
export const beat = { inhale: 4000, exhale: 5200, quarter: 250, line: 13, last: 10, second: 1000, retreat: 300 };

export const w = StyleSheet.create({
  shell: { flex: 1, overflow: 'hidden', backgroundColor: color.surface },
  top: { paddingHorizontal: 22, zIndex: 2 },
  bar: { ...row, justifyContent: 'space-between', minHeight: 60, gap: 8 },
  barShort: { minHeight: 50 },
  clock: { alignItems: 'center', flexShrink: 1 },
  pauseKey: { ...round, ...center, minWidth: 48, minHeight: 48, backgroundColor: color.tint },

  track: { marginHorizontal: -22, zIndex: 3 },
  trackRow: { ...row, flexGrow: 1, justifyContent: 'center', paddingHorizontal: 26, gap: 5, minHeight: 58 },
  trackRowShort: { minHeight: 48 },
  trackRowTight: { gap: 3, paddingHorizontal: 20 },
  tile: { ...center, minHeight: 44 },
  slab: { ...center, ...soft, borderRadius: 13, transform: [{ skewX: '-13deg' }], backgroundColor: color.ice },
  slabNow: { borderRadius: 16, backgroundColor: color.action, boxShadow: '0 6px 14px 0 #0B69574D' },
  slabDone: { backgroundColor: color.done },
  slabDoneNow: { borderWidth: 3, borderColor: color.action },
  upright: { transform: [{ skewX: '13deg' }] },
  step: { borderRadius: 4, transform: [{ skewX: '-13deg' }], backgroundColor: color.rule },
  stepNow: { backgroundColor: color.plan },
  stepDone: { backgroundColor: color.done, borderWidth: 1.5, borderColor: field.doneEdge },
  landing: { position: 'absolute', top: 29 },

  name: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10, marginTop: 6 },
  nameText: { flexShrink: 1, paddingTop: 2 },
  nameShort: { marginTop: 0 },
  cue: { minHeight: 48, justifyContent: 'center', paddingVertical: 2, gap: 2 },
  cueRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  cueMark: { marginTop: 5 },
  cueHead: { ...row, gap: 8 },
  dots: { ...row, gap: 4 },
  dot: { width: 6, height: 6, ...round, backgroundColor: color.rule },
  dotOn: { width: 16, backgroundColor: color.action },

  stageBox: { flexGrow: 1 },
  stage: { flexGrow: 1, flexBasis: 190, minHeight: 190, maxHeight: 400, marginHorizontal: -22, marginBottom: 2 },
  stageShort: { flexBasis: 120, minHeight: 120 },
  practice: { flexBasis: 228, minHeight: 228, maxHeight: 304 },
  athlete: { ...all, bottom: 18 },
  loopBox: { position: 'absolute' },
  corner: { position: 'absolute', zIndex: 4 },
  topLeft: { top: 4, left: 0 },
  topRight: { top: 4, right: 0 },
  bottomRight: { bottom: 4, right: 22 },
  hintSide: { top: 58, left: 22 },
  hintOver: { top: 9, left: 0, right: 0, alignItems: 'center' },
  hint: { ...row, gap: 6, ...round, paddingHorizontal: 12, paddingVertical: 6,
    backgroundColor: color.surface, boxShadow: '0 2px 10px 0 #0F3D331F' },
  key: { ...row, ...center, ...round, minWidth: 44, minHeight: 44, gap: 6, backgroundColor: color.surface,
    boxShadow: '0 2px 10px 0 #0F3D331F' },
  keyWide: { paddingHorizontal: 14 },
  keyOn: { backgroundColor: color.tint, boxShadow: 'none' },
  steps: { gap: 10, paddingVertical: 10 },
  stepsUnder: { paddingTop: 48 },
  stepRow: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  stepNumber: { ...center, ...soft, width: 30, height: 30, borderRadius: 10, transform: [{ skewX: '-13deg' }], backgroundColor: color.tint },
  constraint: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: 5, paddingTop: 2, paddingBottom: 6 },

  chips: { marginHorizontal: -22, flexGrow: 0 },
  chipRow: { flexDirection: 'row', alignItems: 'stretch', flexGrow: 1, gap: 8, paddingHorizontal: 22, paddingVertical: 7 },
  chip: { flexGrow: 1, flexBasis: 0, minWidth: 96, minHeight: 54, ...soft, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 7,
    justifyContent: 'center', backgroundColor: color.field },
  chipDone: { backgroundColor: color.done },
  chipNow: { backgroundColor: color.surface, borderWidth: 2, borderColor: color.action, paddingHorizontal: 10, paddingVertical: 5,
    boxShadow: '0 5px 14px 0 #0B69572E' },
  chipHead: { ...row, gap: 5 },
  chipAll: { flexGrow: 0, flexBasis: 'auto', minWidth: 58, alignItems: 'center', backgroundColor: color.tint },

  fields: { gap: 10, paddingTop: 4 },
  fieldsStack: { flexDirection: 'column' },
  fieldsPair: { flexDirection: 'row' },
  half: { flexGrow: 1, flexBasis: 0, minWidth: 0 },
  well: { ...soft, borderRadius: 24, paddingTop: 9, paddingBottom: 5, backgroundColor: color.field },
  wellShort: { paddingTop: 6, paddingBottom: 2 },
  body: { ...soft, borderRadius: 24, ...center, gap: 4, paddingHorizontal: 10, backgroundColor: color.tint },
  last: { ...row, justifyContent: 'center', gap: 6, paddingTop: 8, paddingBottom: 2 },
  foot: { gap: 2 },

  pill: { alignSelf: 'center', marginTop: 4, ...row, ...round, gap: 8, minHeight: 48, paddingLeft: 12, paddingRight: 18, backgroundColor: field.rest },
  pillDone: { backgroundColor: color.done },
  planned: { ...row, justifyContent: 'center', flexWrap: 'wrap', columnGap: 10, paddingVertical: 10 },

  field: { flex: 1 },
  fieldFill: { ...all, bottom: -260 },
  edge: { position: 'absolute', left: 0, right: 0, height: 44, top: -34 },
  fieldBody: { flexGrow: 1, paddingHorizontal: 22, paddingTop: 10, paddingBottom: 8, gap: 8 },
  fieldFoot: { paddingHorizontal: 22, paddingTop: 6 },
  ripples: { ...all, overflow: 'hidden' },
  retreat: { ...all, zIndex: 5 },

  logged: { ...row, ...soft, borderRadius: 27, minHeight: 54, paddingLeft: 16, paddingRight: 5, paddingVertical: 4, gap: 10, backgroundColor: color.done },
  restBody: { flexGrow: 1, justifyContent: 'space-between' },
  loop: { flexGrow: 1, flexBasis: 200, minHeight: 184, maxHeight: 340, justifyContent: 'center' },
  loopArt: { ...all },
  inside: { ...center },
  time: { color: color.surface },
  breath: { color: color.done },
  talk: { ...row, gap: 12, minHeight: 60 },
  talkText: { flex: 1, minWidth: 0 },
  roundKey: { ...round, ...center, minWidth: 54, minHeight: 54, paddingHorizontal: 8, backgroundColor: field.card },
  cards: { flexDirection: 'row', gap: 10, marginHorizontal: -3 },
  card: { ...soft, flexGrow: 1, minHeight: 84, paddingVertical: 8, justifyContent: 'center' },
  cardBack: { minWidth: 90, paddingLeft: 13, paddingRight: 8, gap: 2 },
  cardNext: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 12, paddingRight: 12 },
  cardFill: { ...all, ...soft, borderRadius: 22, backgroundColor: field.card, transform: [{ skewX: '-6deg' }] },
  picture: { width: 60, height: 60, ...round, ...center, overflow: 'hidden', backgroundColor: color.tint },
  pictureImage: { width: 54, height: 54 },
  saved: { flexDirection: 'row', gap: 10, alignItems: 'center', paddingBottom: 12 },
  choices: { gap: 10 },
  choice: { ...row, ...soft, borderRadius: 26, gap: 14, minHeight: 76, paddingVertical: 12, paddingHorizontal: 14 },
  choiceMark: { ...center, ...soft, width: 46, height: 46, borderRadius: 15, transform: [{ skewX: '-13deg' }], backgroundColor: color.surface },
  help: { gap: 8, paddingLeft: 14 },
  helpKey: { alignSelf: 'flex-start' },
  leaveRow: { paddingTop: 10 },
  wider: { flexGrow: 2, flexBasis: 0 },
  headerSpace: { width: 44 },
  tally: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingVertical: 18 },
  tallyItem: { gap: 2, flexShrink: 1 },
  tallySlash: { width: 6, height: 34, borderRadius: 3, transform: [{ skewX: '-13deg' }], backgroundColor: color.done },
  tallySlashDark: { backgroundColor: color.ink },
  review: { gap: 18, paddingTop: 8, paddingBottom: 14 },
  reviewRow: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 60 },
  marks: { ...row, flexWrap: 'wrap', gap: 6, paddingTop: 5, paddingLeft: 3 },
  mark: { ...center, width: 30, height: 22, borderRadius: 7, transform: [{ skewX: '-13deg' }], backgroundColor: color.ice },
  markDone: { backgroundColor: color.done },
  markBig: { width: 40, height: 34, borderRadius: 11 },
  goMark: { ...row, gap: 4 },
  ask: { gap: 10, ...soft, borderRadius: 24, padding: 18, marginTop: 4, backgroundColor: color.tint },
  centre: { alignSelf: 'center', marginTop: 4 },
  loggedSets: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  loggedSet: { ...row, flexGrow: 1, flexBasis: 150, ...soft, borderRadius: 22, paddingLeft: 16, minHeight: 58, backgroundColor: color.done },
  loggedText: { flex: 1, minHeight: 58, justifyContent: 'center' },
  cheer: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 6 },
  cheerArt: { flexGrow: 1, flexBasis: 170, minHeight: 170, maxHeight: 330, alignSelf: 'stretch' },
  cheerBurst: { top: 150, left: '50%' },
  pickUp: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
  onField: { color: color.surface },
  onFieldSoft: { color: field.quiet },
});
