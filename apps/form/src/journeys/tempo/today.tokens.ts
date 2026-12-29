import { StyleSheet } from 'react-native';
import { color, deep } from './tokens';

const round = { borderRadius: 500, borderCurve: 'continuous' } as const;
const row = { flexDirection: 'row', alignItems: 'center' } as const;
const center = { alignItems: 'center', justifyContent: 'center' } as const;
const cover = { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 } as const;

/** Edges and highlights still used by older drawings. */
export const tone = {
  sunEdge: '#DE9A34', sunBright: '#FFE3A0', waterEdge: '#A8D0CA', greenEdge: '#06463A', greenSoft: '#3F917D',
  onGreen: color.surface, onGreenSoft: '#DCEFE7', ghost: '#E4EBE4', ghostWell: '#CFDBD3', peachMid: '#FBCDB4',
};
export const weekBand = {
  height: 62, base: 38, thick: 32, lip: 4, lift: 9, spread: 0.62, step: 9, inset: 17, gutter: 12,
  mark: 46, dot: 30, badge: 20, dip: -5, release: 90, reach: 95, art: { width: 60, height: 46 },
} as const;

/** The week as seven days on one line. Marks travel `travel` points along it, one day after another. */
export const line = { gutter: 10, inset: 2, travel: 16, step: 55, hold: 240, carried: 34, digits: { fontSize: 36, lineHeight: 39 }, minutes: { fontSize: 15, lineHeight: 19 }, grow: 1.12 } as const;
/** What a day looks like on each tone. State is always a shape first: a check, a ring, a dashed ring or a short dash. */
export const daySkin = {
  deep: { ink: deep.ink, soft: deep.soft, now: deep.honey, ring: deep.ink, dash: '#C9D7D199', chosen: { backgroundColor: deep.cardStrong } },
  light: { ink: color.ink, soft: color.muted, now: color.action, ring: color.action, dash: '#4D5E5A99',
    chosen: { backgroundColor: color.surface, boxShadow: '0 1px 3px 0 #17393A1F, 0 6px 16px 0 #17393A12' } },
} as const;

export const heroShape = { figure: { most: 200, part: 0.52, tight: 156, across: 1 }, patience: 350, head: 0.66, column: 0.58, shortScreen: 720,
  name: { most: 52, least: 32, line: 1.04, letter: 0.62, tight: -0.022, short: 0.74 } } as const;

export const todayKit = StyleSheet.create({
  header: { ...row, justifyContent: 'space-between', minHeight: 52, paddingHorizontal: 22, paddingTop: 4, gap: 8 },

  // The figure's stage below is taller than its figure; the week stays on top of it for touches.
  strip: { zIndex: 1 },
  pad: { paddingHorizontal: 22 },
  days: { flexDirection: 'row', paddingHorizontal: line.gutter },
  chosen: { position: 'absolute', top: 0, bottom: 0, left: line.inset, borderRadius: 20, borderCurve: 'continuous' },
  day: { alignItems: 'center', paddingTop: 7, paddingBottom: 8 },
  centered: { textAlign: 'center' },
  number: { textAlign: 'center', fontVariant: ['tabular-nums'] },
  blocked: { opacity: 0.45 },
  lent: { opacity: 0.4 },
  state: { ...center, height: 24, marginTop: 3 },
  mark: { ...round, ...center, width: 22, height: 22 },
  markDone: { backgroundColor: color.done },
  markPlanned: { borderWidth: 2.5 },
  markMissed: { borderWidth: 2, borderStyle: 'dashed' },
  markRest: { width: 12, height: 3, borderRadius: 2 },
  carriedOver: { bottom: 24 },
  snackRow: { height: 21, justifyContent: 'flex-end' },
  carried: { ...round, ...center, position: 'absolute', bottom: 3, left: -line.carried / 2, width: line.carried, height: line.carried,
    backgroundColor: deep.honey, boxShadow: '0 4px 14px 0 #0B252666' },

  foot: { ...row, justifyContent: 'space-between', minHeight: 48, gap: 8 },
  footWeek: { ...row, flexWrap: 'wrap', alignContent: 'center', columnGap: 10, minHeight: 48, flexShrink: 1 },
  footEdit: { ...row, gap: 4, minHeight: 48, paddingLeft: 8 },

  unfold: { overflow: 'hidden' },
  detail: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 14, gap: 10, marginTop: 8, marginBottom: 2 },
  detailText: { gap: 1 },
  detailName: { ...row, flexWrap: 'wrap', alignItems: 'baseline', columnGap: 10 },
  detailRow: { ...row, justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' },
  detailActions: { ...row, flexWrap: 'wrap', gap: 8 },

  hero: { paddingHorizontal: 22, marginTop: 6 },
  heroTop: { minHeight: 172, justifyContent: 'center' },
  heroTopShort: { minHeight: 150 },
  heroTopTight: { minHeight: 0 },
  heroCount: { paddingHorizontal: 8 },
  // The facts may run a little past the name's column, in front of the figure's empty stage.
  heroFacts: { marginRight: -56 },
  heroFigure: { position: 'absolute', flexGrow: 0, flexShrink: 0, flexBasis: 'auto', bottom: -8, right: -44 },
  heroFlat: { right: -22, bottom: 0 },
  heroChange: { ...row, columnGap: 2 },
  heroAction: { marginTop: 12 },
  go: { minHeight: 64 },
  heroLinks: { ...row, flexWrap: 'wrap', justifyContent: 'space-between', minHeight: 48, marginHorizontal: -8 },
  quiet: { ...row, ...round, justifyContent: 'center', minHeight: 48, paddingHorizontal: 8, gap: 7 },
  kicker: { ...row, gap: 8 },

  steps: { ...row, gap: 6, marginTop: 14 },
  stepMark: { ...round, ...center, width: 36, height: 36, backgroundColor: deep.cardStrong },
  stepNow: { backgroundColor: deep.ink },
  stepDone: { backgroundColor: deep.honey },
  stepInk: { color: color.ink },
  ticks: { ...row, flexGrow: 1, flexBasis: 0, gap: 4 },
  tick: { ...round, flexGrow: 1, flexBasis: 0, height: 6, backgroundColor: deep.cardStrong },
  tickDone: { backgroundColor: deep.honey },
  tickNow: { backgroundColor: deep.ink },

  crew: { paddingHorizontal: 22, marginTop: 8 },
  crewHead: { ...row, justifyContent: 'space-between', flexWrap: 'wrap', columnGap: 8, minHeight: 48 },
  crewSent: { ...row, gap: 2 },
  crewRow: { flexDirection: 'row', gap: 8 },
  crewWrap: { flexWrap: 'wrap', rowGap: 18 },
  member: { flexGrow: 1, flexShrink: 1, flexBasis: 76, minWidth: 0, gap: 1 },
  memberYou: { flexBasis: 44 },
  memberLarge: { flexBasis: '45%' },
  parts: { flexDirection: 'row', gap: 3, marginTop: 5 },
  part: { ...round, flexGrow: 1, flexBasis: 0, height: 6, overflow: 'hidden', backgroundColor: deep.cardStrong },
  partDone: { ...round, height: '100%', backgroundColor: deep.honey },
  send: { minHeight: 48, justifyContent: 'center', marginTop: 4 },
  sendFace: { ...row, ...round, justifyContent: 'center', minHeight: 36, gap: 5, backgroundColor: deep.cardStrong },
  sentFace: { backgroundColor: 'transparent' },

  empty: { gap: 10, paddingHorizontal: 22, paddingTop: 30 },
  emptyAction: { marginTop: 16 },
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
  tick: { width: 9, height: 22, borderRadius: 3, backgroundColor: color.action },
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

/** Changing the week, on the light tone. `wait` lets a day be seen where it was before it moves. */
export const weekMove = { wait: 180 } as const;

export const weekKit = StyleSheet.create({
  bar: { ...row, gap: 12, minHeight: 60, paddingHorizontal: 22, paddingVertical: 4 },
  turner: { ...row, gap: 8, paddingHorizontal: 22, marginTop: 2, marginBottom: 10, minHeight: 56 },
  sum: { ...row, flexWrap: 'wrap', columnGap: 12, paddingHorizontal: 22, paddingTop: 12, paddingBottom: 2 },
  body: { paddingHorizontal: 22 },
  panel: { padding: 20, gap: 16, marginTop: 14 },
  words: { gap: 3 },
  moves: { gap: 9 },
  move: { ...row, justifyContent: 'space-between', flexWrap: 'wrap', columnGap: 12 },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  button: { flexGrow: 1, flexBasis: 130 },
  saved: { gap: 12 },
  undo: { ...row, flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 },
  undoLoose: { marginTop: 12, paddingLeft: 4 },
  foot: { ...row, flexWrap: 'wrap', justifyContent: 'center', marginTop: 10 },
  also: { marginTop: 26, marginBottom: 6 },
  others: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  other: { flexGrow: 1, flexBasis: '44%', minHeight: 92, padding: 16, gap: 2, borderRadius: 22, borderCurve: 'continuous', backgroundColor: color.neutral },
  otherState: { ...row, gap: 7, marginTop: 6 },

  route: { ...row, flexWrap: 'wrap', gap: 14, marginTop: 20 },
  options: { gap: 10, marginTop: 18 },
  option: { ...row, gap: 12, minHeight: 64, borderRadius: 22, borderCurve: 'continuous', paddingHorizontal: 16, paddingVertical: 12, backgroundColor: color.surface, borderWidth: 2, borderColor: color.surface },
  optionOn: { borderColor: color.action },
  radio: { ...round, ...center, width: 26, height: 26, borderWidth: 2.5, borderColor: color.muted },
  radioOn: { borderColor: color.action, backgroundColor: color.action },
  section: { marginTop: 24, gap: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { ...row, ...round, ...center, flexGrow: 1, minHeight: 50, paddingHorizontal: 14, paddingVertical: 8, backgroundColor: color.neutral },
  chipOn: { backgroundColor: color.action },
  clock: { ...row, ...round, justifyContent: 'space-between', gap: 8, padding: 6, backgroundColor: color.surface },
  step: { ...round, ...center, width: 56, height: 56, backgroundColor: color.neutral },
  hours: { flexDirection: 'row', gap: 8 },
  kept: { ...row, alignItems: 'flex-start', gap: 10, marginTop: 20 },

  shortTop: { paddingHorizontal: 22, gap: 6 },
  lengths: { marginTop: 18, marginBottom: 14, gap: 10 },
  lengthHead: { ...row, alignItems: 'baseline', justifyContent: 'space-between', gap: 12 },
  lengthNow: { ...row, alignItems: 'baseline', gap: 6 },
  lengthTrack: { ...round, height: 10, overflow: 'hidden', backgroundColor: color.rule },
  lengthFill: { ...round, height: '100%', backgroundColor: color.action },
  row: { ...row, gap: 14, minHeight: 72 },
  rowPicture: { ...center, width: 56, height: 60, borderRadius: 18, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: color.neutral },
  rowImage: { width: 50, height: 54 },
  later: { marginTop: 18, gap: 4 },
});
