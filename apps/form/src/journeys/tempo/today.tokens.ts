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
  height: 62, base: 38, thick: 32, lip: 4, lift: 9, spread: 0.62, step: 9, inset: 17, gutter: 22,
  mark: 46, dot: 30, badge: 20, dip: -5, release: 90, reach: 95, art: { width: 60, height: 46 },
} as const;

/** The crew's lanes: strands fan out from one anchor to each runner. */
export const lanes = {
  height: 93, runner: 74, runnerHeight: 44, gap: 6, start: 34, finish: 22, anchor: 9, strand: 9, sag: 0.55, hop: -9, wait: 70,
} as const;

export const heroShape = { headroom: 34, nudge: 0.2, figure: { most: 250, part: 0.65, across: 0.82 }, frontTurn: -3.2, backTurn: 2.6, slide: 60, head: 116, column: 0.57,
  name: { most: 64, least: 32, line: 1.02, letter: 0.66, tight: -0.022 } } as const;

export const todayKit = StyleSheet.create({
  pad: { paddingHorizontal: 22 },
  header: { ...row, justifyContent: 'space-between', minHeight: 52, paddingHorizontal: 22, paddingTop: 4, paddingBottom: 2, gap: 8 },
  cover,

  days: { flexDirection: 'row' },
  day: { flex: 1, minWidth: 0, alignItems: 'center' },
  dayName: { height: 18, textAlign: 'center' },
  dayLarge: { height: 24 },
  markBox: { position: 'absolute', left: 0, right: 0, top: 0, ...center },
  today: { ...round, ...center, width: weekBand.mark, height: weekBand.mark, backgroundColor: color.action },
  todayPlanned: { borderWidth: 3.5, borderColor: color.done },
  dot: { ...round, ...center, width: weekBand.dot, height: weekBand.dot },
  planned: { backgroundColor: color.surface, borderWidth: 2.5, borderColor: color.action },
  missed: { backgroundColor: color.surface },
  chosen: { borderWidth: 3, borderColor: color.ink, width: weekBand.mark - 6, height: weekBand.mark - 6 },
  badge: { ...round, ...center, position: 'absolute', width: weekBand.badge, height: weekBand.badge, backgroundColor: color.ink },
  badgeDay: { top: -10, right: -10 },
  badgeToday: { top: -4, right: -5 },
  number: { fontVariant: ['tabular-nums'] },

  foot: { ...row, justifyContent: 'space-between', minHeight: 46, gap: 8 },
  footWeek: { ...row, gap: 10, minHeight: 46, flexShrink: 1 },
  art: { width: weekBand.art.width, height: weekBand.art.height },
  artBurst: { left: 31, top: 24 },
  footEdit: { ...row, gap: 4, minHeight: 44, paddingLeft: 8 },

  unfold: { overflow: 'hidden' },
  detail: { borderRadius: 28, borderCurve: 'continuous', paddingHorizontal: 18, paddingTop: 14, paddingBottom: 14, gap: 8, marginTop: 10, marginBottom: 6 },
  detailRest: { backgroundColor: color.neutral },
  detailPlan: { backgroundColor: color.tint },
  detailDone: { backgroundColor: color.limeSoft },
  notch: { position: 'absolute', top: -7, width: 18, height: 18, marginLeft: -9, borderRadius: 5, transform: [{ rotate: '45deg' }] },
  detailRow: { ...row, justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' },
  detailText: { flexShrink: 1, flexGrow: 1, minWidth: 130 },
  detailActions: { ...row, flexWrap: 'wrap', gap: 8 },
  soft: { ...row, ...round, minHeight: 44, paddingHorizontal: 18, paddingVertical: 8, gap: 6, backgroundColor: color.surface },

  hero: { marginTop: 2 },
  field: { ...cover, top: -8, bottom: -10, left: -14, right: -14 },
  heroBody: { paddingHorizontal: 22 },
  heroTop: { minHeight: 150, justifyContent: 'flex-end' },
  heroFigure: { position: 'absolute', flexGrow: 0, flexShrink: 0, flexBasis: 'auto', bottom: -6, right: -75 },
  heroFlat: { right: -26, bottom: 8 },
  // The trainer stands in front of a low sun, so a green shirt stays clear of the green band.
  sun: { ...round, position: 'absolute', right: -46, bottom: 2, width: 188, height: 188, backgroundColor: color.done },
  meta: { ...row, flexWrap: 'wrap', columnGap: 14, rowGap: 2, marginTop: 4 },
  heroAction: { marginTop: 12 },
  heroLinks: { ...row, flexWrap: 'wrap', justifyContent: 'space-around', minHeight: 44, marginTop: 1, marginBottom: 20 },
  quiet: { ...row, ...round, justifyContent: 'center', minHeight: 44, paddingHorizontal: 8, gap: 7 },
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

  crew: { paddingHorizontal: 22, marginTop: 15 },
  crewHead: { ...row, justifyContent: 'space-between', flexWrap: 'wrap', columnGap: 8, marginBottom: 3 },
  runner: { position: 'absolute', zIndex: 2 },
  anchor: { zIndex: 1 },
  runnerPill: { ...round, ...center, minHeight: lanes.runnerHeight, paddingVertical: 3 },
  runnerName: { textAlign: 'center' },
  heartBadge: { ...round, ...center, position: 'absolute', top: -11, right: -8, width: 26, height: 26, backgroundColor: color.peachSoft },
  finish: { ...row, position: 'absolute', right: 2, top: 14, bottom: 14, gap: 4 },
  finishLine: { width: 6, height: '100%', borderRadius: 3, transform: [{ skewX: '-8deg' }] },

  snack: { ...row, ...round, gap: 12, minHeight: 58, marginTop: 8, marginHorizontal: 22, paddingLeft: 66, paddingRight: 8, paddingVertical: 6, backgroundColor: color.peachSoft },
  snackPicture: { position: 'absolute', left: 6, bottom: 2, width: 58, height: 68 },
  snackGo: { ...round, ...center, width: 44, height: 44, backgroundColor: color.peach },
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
  stageArt: { ...cover },
  figure: { position: 'absolute', top: 0, bottom: 6, left: 0, right: 0 },
  words: { alignItems: 'center', gap: 2, minHeight: 80 },
  picks: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, marginTop: 10, flexGrow: 1 },
  pick: { alignItems: 'center', gap: 4, flexGrow: 1, minWidth: 68 },
  pickDisc: { ...round, ...center, width: 62, height: 62, backgroundColor: color.neutral },
  pickOn: { backgroundColor: color.peach },
  pickPicture: { width: 56, height: 60 },
  timer: { alignItems: 'center', justifyContent: 'center', marginTop: 12, minHeight: 60, borderRadius: 30, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: color.peachSoft },
  timerFill: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: color.peach, borderRadius: 30, borderCurve: 'continuous' },
  timerRow: { ...row, alignSelf: 'stretch', justifyContent: 'space-between', gap: 12, paddingLeft: 24, paddingRight: 8 },
  timerKey: { ...round, ...center, minWidth: 44, minHeight: 44, backgroundColor: color.surface },
  party: { alignItems: 'center', gap: 6, paddingTop: 10, paddingBottom: 12 },
  burst: { left: '50%', top: 70 },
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
