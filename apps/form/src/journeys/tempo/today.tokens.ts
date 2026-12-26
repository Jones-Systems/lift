import { StyleSheet } from 'react-native';
import { color } from './tokens';

const round = { borderRadius: 500, borderCurve: 'continuous' } as const;
const row = { flexDirection: 'row', alignItems: 'center' } as const;
const center = { alignItems: 'center', justifyContent: 'center' } as const;
const cover = { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 } as const;

/** Edges and highlights that give Tempo's flat bands a little depth. */
export const tone = {
  sunEdge: '#DE9A34', sunBright: '#FFE3A0', waterEdge: '#A8D0CA', greenEdge: '#06463A', greenSoft: '#3F917D',
  onGreen: color.surface, onGreenSoft: '#DCEFE7', ghost: '#E4EBE4', ghostWell: '#CFDBD3', peachMid: '#FBCDB4',
};

/** The week as one band. Lengths are points; `spread` is in day columns. */
export const weekBand = {
  height: 62, base: 38, thick: 32, lip: 4, lift: 9, spread: 0.62, step: 9, inset: 17, gutter: 12,
  mark: 46, dot: 30, badge: 20, dip: -5, release: 90, reach: 95, art: { width: 60, height: 46 },
} as const;

/** The crew's lanes: strands fan out from one anchor to each runner. */
export const lanes = {
  height: 99, runner: 74, runnerHeight: 48, gap: 6, start: 34, finish: 22, anchor: 9, strand: 9, sag: 0.55, wait: 70, glow: { travel: 620, length: 0.4, fade: 700, thick: 13, steps: 14 },
} as const;

export const heroShape = { headroom: 32, nudge: 0.2, figure: { most: 250, part: 0.65, across: 0.82 }, frontTurn: -3.2, backTurn: 2.6, slide: 60, patience: 350, head: 0.66, column: 0.57, shortScreen: 720,
  name: { most: 60, least: 32, line: 1.02, letter: 0.66, tight: -0.022, short: 0.72 } } as const;

export const todayKit = StyleSheet.create({
  pad: { paddingHorizontal: 22 },
  header: { ...row, justifyContent: 'space-between', minHeight: 52, paddingHorizontal: 22, paddingTop: 4, paddingBottom: 2, gap: 8 },
  cover,

  // The figure's stage below is taller than its figure; the week stays on top of it for touches.
  strip: { zIndex: 1 },
  day: { position: 'absolute', top: 0, alignItems: 'center' },
  dayName: { height: 19, textAlign: 'center' },
  dayLarge: { height: 24 },
  markBox: { position: 'absolute', left: 0, right: 0, top: 0, ...center },
  held: { ...round, ...center, width: weekBand.mark, height: weekBand.mark, backgroundColor: color.action },
  heldPlanned: { borderWidth: 3.5, borderColor: color.done },
  origin: { borderWidth: 2.5, borderStyle: 'dashed', borderColor: color.action },
  blocked: { opacity: 0.45 },
  dot: { ...round, ...center, width: weekBand.dot, height: weekBand.dot },
  dotLarge: { width: 38, height: 38 },
  planned: { backgroundColor: color.surface, borderWidth: 2.5, borderColor: color.action },
  missed: { backgroundColor: color.surface },
  badge: { ...round, ...center, position: 'absolute', width: weekBand.badge, height: weekBand.badge, backgroundColor: color.ink },
  badgeDay: { top: -10, right: -10 },
  badgeHeld: { top: -4, right: -5 },
  number: { fontVariant: ['tabular-nums'] },

  foot: { ...row, justifyContent: 'space-between', minHeight: 48, gap: 8 },
  footWeek: { ...row, gap: 10, minHeight: 48, flexShrink: 1 },
  art: { width: weekBand.art.width, height: weekBand.art.height },
  artTight: { width: 48, height: 37 },
  footEdit: { ...row, gap: 4, minHeight: 48, paddingLeft: 8 },

  unfold: { overflow: 'hidden' },
  detail: { borderRadius: 28, borderCurve: 'continuous', paddingHorizontal: 18, paddingTop: 14, paddingBottom: 14, gap: 8, marginTop: 10, marginBottom: 6 },
  detailRest: { backgroundColor: color.neutral },
  detailPlan: { backgroundColor: color.tint },
  detailDone: { backgroundColor: color.limeSoft },
  notch: { position: 'absolute', top: -7, width: 18, height: 18, marginLeft: -9, borderRadius: 5, transform: [{ rotate: '45deg' }] },
  detailRow: { ...row, justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' },
  detailText: { flexShrink: 1, flexGrow: 1, minWidth: 130 },
  detailActions: { ...row, flexWrap: 'wrap', gap: 8 },
  soft: { ...row, ...round, justifyContent: 'center', minHeight: 50, paddingHorizontal: 18, paddingVertical: 8, gap: 6, backgroundColor: color.surface },

  hero: { marginTop: 2 },
  field: { ...cover, top: -8, bottom: -10, left: -14, right: -14 },
  heroBody: { paddingHorizontal: 22 },
  heroTop: { minHeight: 150, justifyContent: 'flex-end' },
  heroTopTight: { minHeight: 0 },
  // The facts may run a little past the name's column, in front of the figure's empty stage.
  heroFacts: { marginRight: -56 },
  heroFigure: { position: 'absolute', flexGrow: 0, flexShrink: 0, flexBasis: 'auto', bottom: -6, right: -75 },
  heroFlat: { right: -26, bottom: 8 },
  // The trainer stands in front of a low sun, so a green shirt stays clear of the green band.
  sun: { ...round, position: 'absolute', right: -46, bottom: 2, width: 188, height: 188, backgroundColor: color.done },
  heroAction: { marginTop: 10 },
  heroLinks: { ...row, flexWrap: 'wrap', justifyContent: 'space-around', minHeight: 48, marginBottom: 14 },
  quiet: { ...row, ...round, justifyContent: 'center', minHeight: 48, paddingHorizontal: 8, gap: 7 },
  onSun: { color: color.limeInk },
  onGreen: { color: tone.onGreen },
  onGreenSoft: { color: tone.onGreenSoft },

  steps: { ...row, gap: 5, marginTop: 10 },
  stepMark: { ...round, ...center, width: 42, height: 42, backgroundColor: color.ice, overflow: 'hidden' },
  stepSmall: { width: 34, height: 34 },
  stepNow: { backgroundColor: color.surface, borderWidth: 3, borderColor: color.done },
  stepDone: { backgroundColor: color.done },
  stepPicture: { width: 34, height: 34 },
  ticks: { ...row, flexGrow: 1, flexBasis: 0, gap: 3 },
  tick: { flexGrow: 1, flexBasis: 0, height: 12, borderRadius: 3, backgroundColor: tone.greenSoft, transform: [{ skewX: '-20deg' }] },
  tickDone: { backgroundColor: color.done },
  tickNow: { backgroundColor: color.surface },

  crew: { paddingHorizontal: 22, marginTop: 18 },
  crewHead: { ...row, justifyContent: 'space-between', flexWrap: 'wrap', columnGap: 8, marginBottom: 3 },
  runner: { position: 'absolute', zIndex: 2 },
  anchor: { zIndex: 1 },
  runnerPill: { ...round, ...center, minHeight: lanes.runnerHeight, paddingVertical: 3 },
  runnerGlow: { ...cover, ...round, boxShadow: '0 0 0 4px #FFE3A0, 0 0 14px 7px #FFC75FB0' },
  runnerName: { textAlign: 'center' },
  finish: { ...row, position: 'absolute', right: 2, top: 14, bottom: 14, gap: 4 },
  finishLine: { width: 6, height: '100%', borderRadius: 3, transform: [{ skewX: '-8deg' }] },

  snack: { ...row, ...round, gap: 12, minHeight: 58, marginTop: 8, marginHorizontal: 22, paddingLeft: 66, paddingRight: 8, paddingVertical: 6, backgroundColor: color.peachSoft },
  snackPicture: { position: 'absolute', left: 6, bottom: 2, width: 58, height: 68 },
  snackGo: { ...round, ...center, width: 48, height: 48, backgroundColor: color.peach },
  snackText: { flex: 1, minWidth: 0 },
  peachInk: { color: color.peachInk },

  empty: { gap: 10, paddingHorizontal: 22, paddingTop: 26 },
  emptyArt: { height: 190, marginHorizontal: 30 },
});

export const startKit = StyleSheet.create({
  list: { marginTop: 10, paddingBottom: 4 },
  row: { ...row, gap: 14, minHeight: 74 },
  // The band runs from the middle of one bead to the middle of the next.
  link: { position: 'absolute', left: 25, top: 37, width: 10, height: 74, borderRadius: 5 },
  bead: { ...round, ...center, width: 60, height: 60 },
  picture: { width: 58, height: 64 },
  words: { flex: 1, minWidth: 0, justifyContent: 'center', gap: 1 },
  ticks: { ...row, gap: 4 },
  tick: { width: 9, height: 22, borderRadius: 3, backgroundColor: color.action, transform: [{ skewX: '-20deg' }] },
  quiet: { ...row, justifyContent: 'space-around', flexWrap: 'wrap' },
});

export const snackKit = StyleSheet.create({
  stage: { height: 214, marginHorizontal: -22 },
  stageShort: { height: 160 },
  stageTight: { height: 124 },
  stageArt: { ...cover },
  figure: { position: 'absolute', top: 0, bottom: 6, left: 0, right: 0 },
  words: { alignItems: 'center', gap: 2, minHeight: 80 },
  picks: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, marginTop: 10, flexGrow: 1 },
  pick: { alignItems: 'center', gap: 4, flexGrow: 1, minWidth: 68 },
  pickDisc: { ...round, ...center, width: 62, height: 62, backgroundColor: color.neutral },
  pickOn: { backgroundColor: color.peach },
  pickPicture: { width: 56, height: 60 },
  // A quiet choice until it runs; then it becomes a band that slowly lets go.
  timer: { ...row, ...round, alignSelf: 'center', justifyContent: 'center', marginTop: 10, minHeight: 50, paddingHorizontal: 20, gap: 10, overflow: 'hidden' },
  timerOn: { alignSelf: 'stretch', backgroundColor: color.peachSoft },
  timerInk: { color: color.peachInk },
  timerFill: { ...round, position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: color.peach },
  party: { alignItems: 'center', gap: 6, paddingTop: 10, paddingBottom: 12 },
  bankWord: { marginTop: 4 },
  bank: { ...row, alignItems: 'baseline', gap: 8 },
  quiet: { ...row, justifyContent: 'space-around', flexWrap: 'wrap' },
  partyDisc: { width: 104, height: 104 },
  partyPicture: { width: 92, height: 100 },
  dot: { ...round, ...center, width: 44, height: 44, backgroundColor: color.peachSoft },
  dotPicture: { width: 38, height: 42 },
  weekDots: { ...row, flexWrap: 'wrap', justifyContent: 'center', gap: 10, marginTop: 10 },
});
export const snackArt = { width: 400, height: 214, short: 720 } as const;

/** Changing the week: the band runs off both edges, and a moved workout hangs from it on a strand. */
export const weekMove = { lane: 60, bead: 56, start: 4, sag: 20, thick: 11, thin: 5, thinning: 34, edge: 24, slack: { height: 44, top: 10, taut: 2, sag: 17, thick: 12 }, wait: 160 } as const;

export const weekKit = StyleSheet.create({
  bar: { ...row, gap: 12, minHeight: 60, paddingHorizontal: 22, paddingVertical: 4 },
  turner: { ...row, gap: 8, paddingHorizontal: 22, marginTop: 2, marginBottom: 10, minHeight: 56 },
  body: { paddingHorizontal: 22 },
  panel: { borderRadius: 34, borderCurve: 'continuous', paddingHorizontal: 18, paddingTop: 18, paddingBottom: 18, gap: 10, marginTop: 12 },
  panelUnder: { marginTop: 0, paddingTop: 34, gap: 4 },
  plan: { backgroundColor: color.tint },
  done: { backgroundColor: color.limeSoft },
  rest: { backgroundColor: color.neutral },
  words: { gap: 2 },
  beads: { ...row, gap: 8, marginVertical: 6 },
  beadBox: { flexGrow: 1, flexShrink: 1, flexBasis: 0, maxWidth: 72, justifyContent: 'center' },
  string: { position: 'absolute', left: '50%', width: '100%', height: 9, backgroundColor: color.plan },
  bead: { ...round, ...center, width: '100%', aspectRatio: 1, backgroundColor: color.surface },
  beadSun: { backgroundColor: color.done },
  beadPicture: { width: '88%', height: '94%' },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  button: { flexGrow: 1 },
  onPanel: { ...row, ...round, ...center, flexGrow: 1, minHeight: 60, paddingHorizontal: 18, paddingVertical: 10, gap: 8, backgroundColor: color.surface },
  saved: { ...row, flexWrap: 'wrap', justifyContent: 'space-between', gap: 10 },
  undo: { ...row, ...round, zIndex: 1, justifyContent: 'space-between', gap: 8, minHeight: 60, marginTop: 10, paddingLeft: 22, paddingRight: 6, paddingVertical: 6, backgroundColor: color.limeSoft },
  undoKey: { ...row, ...round, ...center, minHeight: 48, paddingHorizontal: 16, gap: 6, backgroundColor: color.surface },
  sum: { ...row, gap: 14, marginTop: 16, minHeight: 60 },
  art: { width: 78, height: 60 },
  foot: { ...row, flexWrap: 'wrap', justifyContent: 'center', marginTop: 6 },
  other: { ...row, gap: 14, minHeight: 62 },
  otherMark: { ...round, ...center, width: 42, height: 42, marginHorizontal: 18, backgroundColor: color.neutral },
  otherPlanned: { backgroundColor: color.surface, borderWidth: 2.5, borderColor: color.action },
  otherDone: { backgroundColor: color.done },

  lane: { height: weekMove.lane, marginTop: -8, zIndex: 2 },
  hung: { ...round, ...center, position: 'absolute', top: weekMove.lane - weekMove.bead + 22, left: -weekMove.bead / 2, width: weekMove.bead, height: weekMove.bead,
    backgroundColor: color.done, borderWidth: 3, borderColor: color.surface },
  hungPicture: { width: 44, height: 46 },
  options: { gap: 8, marginTop: 4 },
  option: { ...row, gap: 12, minHeight: 64, borderRadius: 26, borderCurve: 'continuous', paddingHorizontal: 16, paddingVertical: 10, backgroundColor: color.surface, borderWidth: 2.5, borderColor: color.surface },
  optionOn: { borderColor: color.action },
  radio: { ...round, ...center, width: 26, height: 26, borderWidth: 2.5, borderColor: color.muted },
  radioOn: { borderColor: color.action, backgroundColor: color.action },
  section: { marginTop: 22, gap: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { ...row, ...round, ...center, flexGrow: 1, minHeight: 50, paddingHorizontal: 14, paddingVertical: 8, backgroundColor: color.neutral },
  chipOn: { backgroundColor: color.action },
  clock: { ...row, ...round, justifyContent: 'space-between', gap: 8, padding: 6, backgroundColor: color.tint },
  step: { ...round, ...center, width: 56, height: 56, backgroundColor: color.surface },
  hours: { flexDirection: 'row', gap: 8 },
  kept: { ...row, gap: 10, marginTop: 18, borderRadius: 24, borderCurve: 'continuous', paddingHorizontal: 16, paddingVertical: 12, backgroundColor: color.limeSoft },

  shortTop: { paddingHorizontal: 22, gap: 6 },
  lengths: { gap: 12, marginTop: 18, marginBottom: 8 },
  length: { ...row, minHeight: 58 },
  lengthBand: { ...round, position: 'absolute', top: 0, bottom: 0, left: 0 },
  lengthWhole: { right: 0, backgroundColor: color.ice },
  lengthShort: { top: '50%', bottom: 'auto', height: 54, marginTop: -27, backgroundColor: color.done },
  lengthAfter: { paddingLeft: 12, flexShrink: 1 },
  lengthText: { flexShrink: 1, paddingHorizontal: 20, paddingVertical: 6, ...row, flexWrap: 'wrap', alignItems: 'baseline', columnGap: 8 },
  later: { ...row, flexWrap: 'wrap', gap: 14, marginTop: 6 },
  laterItem: { ...row, gap: 10, minHeight: 56 },
  laterDisc: { ...round, ...center, width: 50, height: 50, backgroundColor: color.neutral },
  laterPicture: { width: 42, height: 46, opacity: 0.75 },
});
