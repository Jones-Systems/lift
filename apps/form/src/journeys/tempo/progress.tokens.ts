import { Platform, StyleSheet } from 'react-native';
import { color, type } from './tokens';

const row = { flexDirection: 'row', alignItems: 'center' } as const;
const center = { alignItems: 'center', justifyContent: 'center' } as const;
const round = { borderRadius: 500, borderCurve: 'continuous' } as const;
const cover = { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 } as const;

/** Every bar is one of Form's slanted marks. `slope` is how far its top leans for each point of height. */
export const chart = {
  lean: -9, slope: 0.158, recoil: 12, give: 0.3, limit: 0.55, step: 45,
  plot: 164, small: 96, bar: 30, wideBar: 38, slimBar: 24, gap: 3, low: 7, cap: 26,
  line: 5, dot: 7, halo: 12, ring: 3, wash: 0.75, rule: 1, casing: 3, slide: 8,
  /** A sideways pull past this many points moves to another period. */
  tug: 56, follow: 0.45, reach: 90,
  bodyPlot: 132, spreadLb: 4, spreadKg: 2, rawDot: 5, faint: 0.42,
  startLb: 165, startKg: 75, repeat: 90,
  weigh: { lb: { min: 50, max: 700, step: 0.5 }, kg: { min: 25, max: 320, step: 0.2 } },
  stair: 118, stairFoot: 40, stairLabel: 30, stairLast: 1.55, climb: 26, figure: 132, figureWide: 150, stand: 12,
  tally: 120, bestMark: 14, wordWidth: 9,
  /** Letter width of a chart label, and the room a chart leaves beside its columns. */
  digit: 8.4, inputDigit: 0.6, margins: 30,
} as const;

/**
 * Workouts are marigold on the evergreen field and evergreen on paper; exercise snacks are terracotta on both.
 * On the field a snack also carries a pale edge, so it never depends on colour alone.
 */
export const inks = {
  field: { main: color.done, snack: '#E97B4F', edge: '#FFE8DB', text: color.surface, quiet: color.ice, rest: '#FFFFFF66', base: '#FFFFFF33', now: color.surface, onNow: color.action, wash: color.pressed },
  page: { main: color.action, snack: '#DF6F3E', edge: undefined, text: color.ink, quiet: color.muted, rest: '#B7C8BF', base: color.rule, now: color.tint, onNow: color.action, wash: color.plan },
} as const;
export type Inks = (typeof inks)[keyof typeof inks];

/** The big number shrinks only when it would not fit on its line. */
export const bigNumber = (text: string, width: number, scale = 1) => {
  const { fontSize: full, lineHeight, letterSpacing } = type.giant;
  const fontSize = Math.min(full * scale, width / (Math.max(3, text.length) * 0.64));
  return { fontSize, lineHeight: lineHeight * fontSize / full, letterSpacing: letterSpacing * fontSize / full };
};

export const p = StyleSheet.create({
  pad: { paddingHorizontal: 22 },
  section: { paddingHorizontal: 22, marginTop: 36 },
  sectionHead: { ...row, justifyContent: 'space-between', gap: 12 },
  white: { color: color.surface }, ice: { color: color.ice }, ink: { color: color.ink },

  field: { paddingHorizontal: 22, paddingTop: 34, paddingBottom: 34, marginTop: 6 },
  slab: { ...cover, left: -20, right: -20, top: 12, bottom: 12, transform: [{ skewY: '-3.5deg' }] },
  slabDeep: { backgroundColor: color.action }, slabSun: { backgroundColor: color.done },

  switch: { flexDirection: 'row', ...round, padding: 4 },
  switchField: { backgroundColor: color.pressed }, switchPage: { backgroundColor: color.neutral },
  switchTall: { flexDirection: 'column', borderRadius: 28 },
  marker: { position: 'absolute', top: 4, bottom: 4, left: 4, ...round, backgroundColor: color.surface },
  option: { flex: 1, minHeight: 48, ...center, ...round, paddingHorizontal: 4 },
  optionTall: { flex: 0, minHeight: 52 }, optionOn: { backgroundColor: color.surface },

  period: { ...row, justifyContent: 'space-between', marginTop: 14, minHeight: 48, gap: 8 },
  periodName: { flexShrink: 1, flexGrow: 1 },
  arrows: { ...row, gap: 8 },
  arrow: { ...round, ...center, width: 48, height: 48, backgroundColor: color.pressed },
  arrowOff: { opacity: 0.4 },
  figureRow: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: 8 },
  compare: { ...row, gap: 8, minHeight: 44, alignItems: 'flex-start', marginTop: 2, marginBottom: 8 },
  trend: { ...round, ...center, width: 22, height: 22, marginTop: -1 },
  trendUp: { backgroundColor: color.done }, trendCalm: { backgroundColor: color.pressed },

  // The outer columns reach into the page's edges, so seven days fit with a full touch target each.
  plot: { flexDirection: 'row', alignItems: 'flex-start', marginLeft: -14, marginRight: -8 },
  column: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  stand: { alignItems: 'center', justifyContent: 'flex-end' },
  number: { textAlign: 'center', marginBottom: 5 },
  mark: { transformOrigin: 'bottom', overflow: 'visible' },
  segment: { borderRadius: 8, borderCurve: 'continuous', width: '100%' },
  pebble: { ...round, width: 9, height: 9 },
  ring: { ...round, width: 13, height: 13, borderWidth: 3, backgroundColor: 'transparent' },
  foot: { marginTop: 8, minHeight: 28, minWidth: 40, ...center, ...round, paddingHorizontal: 5 },
  /** One line, never cut: a label may reach a little past its column. */
  oneLine: { textAlign: 'center', ...(Platform.OS === 'web' && { whiteSpace: 'nowrap' } as object) },
  legend: { ...row, flexWrap: 'wrap', columnGap: 18, rowGap: 4, marginTop: 10 },
  key: { ...row, gap: 8 },
  edged: { borderWidth: 1.5 },
  swatch: { width: 9, height: 18, borderRadius: 3, transform: [{ skewX: '-20deg' }] },
  lineBox: { transformOrigin: 'bottom' },
  lineTouch: { ...cover, borderRadius: 14 },
  lineFeet: { flexDirection: 'row', marginTop: 8 },
  lineFoot: { flex: 1, minHeight: 20 },
  lineName: { position: 'absolute', left: 0, width: 80 },

  picks: { flexDirection: 'row', gap: 8, marginTop: 14 },
  picksTall: { flexWrap: 'wrap', gap: 6 }, pickTall: { paddingHorizontal: 9 },
  pick: { flexGrow: 1, flexShrink: 1, minHeight: 60, borderRadius: 22, borderCurve: 'continuous', backgroundColor: color.pressed,
    paddingHorizontal: 12, paddingVertical: 8, justifyContent: 'center' },
  pickOn: { backgroundColor: color.surface },

  filter: { ...row, ...round, minHeight: 48, paddingHorizontal: 16, gap: 8, backgroundColor: color.tint },
  lanes: { marginTop: 14, gap: 10 },
  lane: { minHeight: 68, borderRadius: 24, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: color.neutral, justifyContent: 'center' },
  laneFill: { position: 'absolute', top: 0, bottom: 0, left: -14, transform: [{ skewX: '-12deg' }], borderRadius: 16 },
  laneBox: { ...cover },
  laneOn: { backgroundColor: color.done }, laneOff: { backgroundColor: color.ice },
  laneText: { ...row, flexWrap: 'wrap', justifyContent: 'space-between', paddingHorizontal: 18, paddingVertical: 11, columnGap: 10 },
  laneName: { flexShrink: 1, flexGrow: 1 },
  laneTotal: { ...row, gap: 8 },
  name: { ...row, gap: 6 },
  story: { paddingTop: 14, paddingBottom: 10 },
  storyHead: { position: 'absolute', top: 14, left: 4, zIndex: 2, maxWidth: '60%', gap: 2 },
  stairs: { flexDirection: 'row', alignItems: 'flex-end', gap: 4, paddingRight: 18 },
  stair: { borderTopLeftRadius: 14, borderTopRightRadius: 14, borderBottomLeftRadius: 5, borderBottomRightRadius: 5, borderCurve: 'continuous', transformOrigin: 'bottom' },
  stairText: { position: 'absolute', left: 0, right: 0, textAlign: 'center', transform: [{ skewX: '9deg' }] },
  stairDates: { flexDirection: 'row', gap: 4, paddingRight: 18, marginTop: 6 },
  figure: { position: 'absolute', zIndex: 1 },
  facts: { ...row, flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 12, marginTop: 4 },

  roster: { position: 'relative', marginTop: 8 },
  rosterRow: { position: 'absolute', left: 0, right: 0 },
  rosterCard: { ...row, borderRadius: 22, borderCurve: 'continuous', paddingLeft: 6, paddingVertical: 4, gap: 2, minHeight: 60, backgroundColor: color.surface, userSelect: 'none' },
  rosterSlot: { paddingBottom: 6 },
  rosterFavourite: { backgroundColor: color.tint },
  rosterHeld: { backgroundColor: color.done, boxShadow: '0 12px 26px 0 #0F3D3333' },
  rosterName: { flex: 1, minWidth: 0, paddingVertical: 6 },
  rosterHead: { position: 'absolute', left: 0, right: 0, paddingBottom: 6 },
  small: { ...round, ...center, width: 48, height: 48 },
  tick: { ...center, ...round, width: 26, height: 26, borderWidth: 2, borderColor: color.muted },
  tickOn: { backgroundColor: color.action, borderColor: color.action },
  nudge: { flexDirection: 'row', gap: 8, paddingHorizontal: 6, paddingBottom: 8 },
  ranges: { marginTop: 12, marginBottom: 18 },

  weight: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginTop: 6 },
  weightNow: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  weigh: { gap: 10, marginTop: 14 },
  scaleField: { ...row, ...round, justifyContent: 'space-between', gap: 8, padding: 6, backgroundColor: color.field },
  scaleKey: { ...round, ...center, width: 56, height: 56, backgroundColor: color.surface },
  scaleValue: { ...row, flexShrink: 1, justifyContent: 'center', alignItems: 'baseline', gap: 6 },
  scaleInput: { ...type.value, minHeight: 56, textAlign: 'right', paddingVertical: 4, fontVariant: ['tabular-nums'] },

  past: { paddingVertical: 20 },
  tally: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 9, rowGap: 12, marginTop: 16, marginBottom: 18, paddingLeft: 4 },
  tallyMark: { width: 9, height: 26, borderRadius: 3, backgroundColor: color.action },
  tallySnack: { width: 9, height: 13, borderRadius: 3, backgroundColor: color.peachInk, alignSelf: 'flex-end' },

  back: { ...row, gap: 12, flexShrink: 1 },
  choose: { marginTop: 6 },
  month: { marginTop: 30 },
  sums: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 2, marginTop: 2 },
  sum: { flexDirection: 'row', alignItems: 'baseline', gap: 4 },
  beat: { flexDirection: 'row', alignItems: 'flex-end', height: 30, marginTop: 10, marginBottom: 14, transformOrigin: 'bottom', paddingHorizontal: 4 },
  beatDay: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  beatWorkout: { width: 7, height: 28, borderRadius: 3, transform: [{ skewX: '-14deg' }], backgroundColor: color.action },
  beatSnack: { width: 7, height: 14, borderRadius: 3, transform: [{ skewX: '-14deg' }], backgroundColor: inks.page.snack },
  beatRest: { width: 4, height: 4, ...round, backgroundColor: color.rule },
  entry: { ...row, gap: 14, minHeight: 72, paddingVertical: 6 },
  entryOpen: { borderRadius: 28, borderCurve: 'continuous', backgroundColor: color.neutral, marginHorizontal: -10, paddingHorizontal: 10, paddingBottom: 14, marginVertical: 6 },
  day: { minWidth: 54, minHeight: 60, ...center, paddingHorizontal: 4, paddingVertical: 4 },
  dayMark: { ...cover, borderRadius: 14, borderCurve: 'continuous', transform: [{ skewX: '-9deg' }], backgroundColor: color.tint },
  entryText: { flex: 1, minWidth: 0, gap: 1 },
  entryLead: { ...row, flexWrap: 'wrap', alignItems: 'baseline', columnGap: 10 },
  entryRail: { height: 9, marginTop: 2, marginBottom: 2, marginLeft: 2 },
  entryBar: { height: 9, borderRadius: 3, backgroundColor: color.action, transform: [{ skewX: '-18deg' }] },
  entryNotes: { ...row, flexWrap: 'wrap', columnGap: 12, rowGap: 2 },
  best: { ...row, gap: 7 },
  snackRow: { ...row, gap: 6, minHeight: 44, paddingVertical: 4 },
  snackDay: { minWidth: 62, ...row, gap: 6 },
  snackMark: { width: 7, height: 15, borderRadius: 3, transform: [{ skewX: '-14deg' }], backgroundColor: inks.page.snack },
  unfolded: { marginTop: 6, paddingLeft: 6 },
  moves: { gap: 10, marginTop: 8 },
  moveRow: { ...row, flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 10, rowGap: 6 },
  moveName: { flexGrow: 1, flexShrink: 1, flexBasis: 120, gap: 9, ...row },
  sets: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  set: { ...round, ...row, gap: 7, paddingHorizontal: 12, paddingVertical: 6, backgroundColor: color.surface },
  setBest: { backgroundColor: color.done },
  welcome: { ...row, ...round, alignSelf: 'flex-start', gap: 8, backgroundColor: color.done, paddingHorizontal: 16, paddingVertical: 8, marginTop: 8, marginBottom: 2 },
  none: { marginTop: 28, gap: 12 },
  empty: { ...row, alignItems: 'flex-end', gap: 14, height: 120, paddingLeft: 6, marginBottom: 16 },
  resting: { borderRadius: 24, borderCurve: 'continuous', backgroundColor: color.limeSoft, padding: 18, gap: 4, marginTop: 20 },
});
/** Heights of the pale marks that wait for a first workout. */
export const waiting = [34, 52, 46, 74, 92, 86, 116];
