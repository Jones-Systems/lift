import { StyleSheet } from 'react-native';
import { color, deep } from './tokens';

const round = { borderRadius: 500, borderCurve: 'continuous' } as const;
const row = { flexDirection: 'row', alignItems: 'center' } as const;
const center = { alignItems: 'center', justifyContent: 'center' } as const;

/** The week as seven days on one line. Marks travel `travel` points along it, one day after another. */
export const line = { gutter: 10, inset: 2, travel: 16, step: 55, hold: 240, carried: 34, digits: { fontSize: 36, lineHeight: 39 }, minutes: { fontSize: 15, lineHeight: 19 }, grow: 1.12 } as const;
/** What a day looks like on each tone. State is always a shape first: a check, a ring, a dashed ring or a short dash. */
export const daySkin = {
  deep: { ink: deep.ink, soft: deep.soft, now: deep.honey, ring: deep.ink, dash: '#C9D7D199',
    // A shade deeper than the page, so honey and white both stay easy to read on it.
    chosen: { backgroundColor: '#0B252680' } },
  light: { ink: color.ink, soft: color.muted, now: color.action, ring: color.action, dash: '#4D5E5A99',
    chosen: { backgroundColor: color.surface, boxShadow: '0 1px 3px 0 #17393A1F, 0 6px 16px 0 #17393A12' } },
} as const;

export const heroShape = { figure: { most: 196, part: 0.51, small: 134, tight: 112 }, patience: 350, column: 0.62,
  /** Height the tabs take from the first screen: their own, and the least space under them. */ fold: { tabs: 64, edge: 12 }, shortScreen: 720,
  name: { most: 50, least: 32, line: 1.04, letter: 0.62, whole: 0.555, one: 29, tight: -0.022, short: 0.74 } } as const;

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
  footWeek: { ...row, flexGrow: 1, justifyContent: 'space-between', minHeight: 48, gap: 8 },
  footWords: { ...row, flexWrap: 'wrap', columnGap: 10, flexShrink: 1 },
  footOpen: { ...row, gap: 4 },

  changed: { ...row, flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 8, marginRight: -8 },

  unfold: { overflow: 'hidden' },
  // The card itself grows, so its corners stay round on the way.
  detail: { overflow: 'hidden', marginTop: 8, marginBottom: 2 },
  detailBody: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 14, gap: 10 },
  detailText: { gap: 1 },
  detailName: { ...row, flexWrap: 'wrap', alignItems: 'baseline', columnGap: 10 },
  detailRow: { ...row, justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' },
  detailActions: { ...row, flexWrap: 'wrap', gap: 8 },

  hero: { paddingHorizontal: 22, marginTop: 2 },
  heroTop: { minHeight: 166, justifyContent: 'center' },
  heroTopShort: { minHeight: 112 },
  heroTopTight: { minHeight: 92 },
  heroCount: { paddingHorizontal: 8 },
  // The facts may run a little past the name's column, in front of the figure's empty stage.
  heroFacts: { marginRight: -56 },
  factsTop: { marginTop: 4 },
  heroFigure: { position: 'absolute', flexGrow: 0, flexShrink: 0, flexBasis: 'auto', bottom: -8, right: -44 },
  heroFlat: { right: -34, bottom: 0 },
  heroDone: { ...row, gap: 8, minHeight: 48, marginVertical: -6, marginRight: -56 },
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

  crew: { paddingHorizontal: 22, marginTop: 12 },
  crewHead: { ...row, justifyContent: 'space-between', flexWrap: 'wrap', columnGap: 8, minHeight: 40 },
  // Undo keeps its full height without moving the group down.
  crewSent: { ...row, gap: 2, marginVertical: -4 },
  crewUndo: { marginRight: -8 },
  crewRow: { flexDirection: 'row', gap: 8 },
  crewWrap: { flexWrap: 'wrap', rowGap: 18, paddingTop: 8 },
  member: { flexGrow: 1, flexShrink: 1, flexBasis: 76, minWidth: 0, gap: 1 },
  memberYou: { flexBasis: 44 },
  memberLarge: { flexBasis: '45%' },
  parts: { flexDirection: 'row', gap: 3, marginTop: 5 },
  part: { ...round, flexGrow: 1, flexBasis: 0, height: 6, overflow: 'hidden', backgroundColor: deep.cardStrong },
  partDone: { ...round, height: '100%', backgroundColor: deep.honey },
  send: { minHeight: 48, justifyContent: 'center', marginTop: 1 },
  sendFace: { ...row, ...round, justifyContent: 'center', minHeight: 36, gap: 5, backgroundColor: deep.cardStrong },
  sentFace: { backgroundColor: 'transparent' },

  next: { ...row, gap: 12, marginHorizontal: 22, marginTop: 4, minHeight: 76, paddingLeft: 20, paddingRight: 14, paddingVertical: 8 },
  nextWords: { flex: 1, minWidth: 0, gap: 2 },
  after: { marginTop: 24 },

  empty: { gap: 10, paddingHorizontal: 22, paddingTop: 30 },
  emptyAction: { marginTop: 16 },
  credit: { paddingHorizontal: 22, marginTop: 20 },
});

/** Changing the week. `wait` lets a day be seen where it was before it moves, `say` lets a line about it arrive after its place,
 * and for `fresh` milliseconds after a change the next page opens on the day it landed on. */
export const weekMove = { wait: 180, say: 120, fresh: 8000 } as const;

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
  undo: { ...row, justifyContent: 'space-between', gap: 8 },
  undoLoose: { marginTop: 12, paddingLeft: 4 },
  foot: { ...row, flexWrap: 'wrap', justifyContent: 'center', marginTop: 10 },
  also: { marginTop: 24, marginBottom: 2 },
  other: { ...row, flexWrap: 'wrap', columnGap: 12, minHeight: 52, paddingVertical: 6, paddingHorizontal: 4 },
  otherMark: { ...center, width: 24 },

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
