import { StyleSheet } from 'react-native';
import { color, mist, raised } from './tokens';

const row = { flexDirection: 'row', alignItems: 'center' } as const;
const center = { alignItems: 'center', justifyContent: 'center' } as const;
const round = { borderRadius: 500, borderCurve: 'continuous' } as const;
const soft = { borderCurve: 'continuous' } as const;
const cover = { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 } as const;

/** The screen brightens once and keeps a little of that light. Today fills as the total arrives. */
export const show = { rise: 620, fall: 1100, hold: 0.55, today: 700, day: 70, fill: 520, climb: 480, short: 700,
  /** On a small phone the total gives up some size, so the question below it shows with its answers. */ small: 0.8 } as const;
/** The light itself: white, brightest behind the total, gone before the edges. */
export const dawn = { tint: color.surface, core: 0.95, mid: 0.5, cx: '34%', cy: '36%', r: '72%' } as const;

export const r = StyleSheet.create({
  // Above the light, which reaches up behind it.
  top: { ...row, justifyContent: 'space-between', gap: 8, minHeight: 56, paddingHorizontal: 22, paddingTop: 4, zIndex: 1 },
  hero: { paddingHorizontal: 22, paddingBottom: 26 },
  heroLow: { paddingBottom: 16 },
  dawn: { ...cover, top: -120, bottom: -40 },
  lifted: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: 10 },
  lines: { marginTop: 14, gap: 4 },
  linesShort: { marginTop: 6, gap: 0 },
  line: { ...row, gap: 8, minHeight: 28 },
  week: { marginTop: 22 },
  weekLow: { marginTop: 10 },
  weekHead: { ...row, justifyContent: 'space-between', gap: 12 },
  days: { flexDirection: 'row', gap: 7, marginTop: 10 },
  day: { flex: 1, alignItems: 'center', gap: 5 },
  dayMark: { ...soft, alignSelf: 'stretch', height: 46, borderRadius: 18, overflow: 'hidden', ...center, backgroundColor: mist.cardStrong },
  dayMarkShort: { height: 38, borderRadius: 16 },
  dayPlanned: { borderWidth: 1.5, borderColor: '#6C7D76', backgroundColor: 'transparent' },
  dayFill: { ...cover, backgroundColor: mist.accent, transformOrigin: 'bottom' },
  panel: { flexGrow: 1, marginBottom: -16, paddingHorizontal: 22, paddingTop: 24, paddingBottom: 44, backgroundColor: color.ground,
    borderTopLeftRadius: 32, borderTopRightRadius: 32, borderCurve: 'continuous' },
  panelLow: { paddingTop: 16 },
  foot: { gap: 2 },
  footLow: { ...row, gap: 14 },
  block: { marginTop: 34 },
  feelings: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  feeling: { ...row, ...center, ...round, flexGrow: 1, flexBasis: '46%', minHeight: 52, gap: 6, paddingHorizontal: 8, backgroundColor: color.neutral },
  feelingOn: { backgroundColor: color.action },
  reply: { marginTop: 10 },
  crew: { marginTop: 12 },
  member: { position: 'absolute', left: 0, right: 0, gap: 6 },
  memberText: { ...row, justifyContent: 'space-between', gap: 8 },
  lane: { height: 8, ...round, backgroundColor: color.neutral, overflow: 'hidden' },
  laneFill: { height: '100%', ...round, backgroundColor: color.plan },
  laneYou: { backgroundColor: color.done },
  next: { ...row, gap: 12, marginTop: 30 },
  fold: { ...row, justifyContent: 'space-between', gap: 10, minHeight: 56, paddingHorizontal: 18, paddingVertical: 10, marginTop: 12, ...round, backgroundColor: color.surface, boxShadow: raised },
  sets: { marginTop: 8, borderRadius: 26, borderCurve: 'continuous', backgroundColor: color.surface, boxShadow: raised, paddingHorizontal: 14, paddingTop: 6, paddingBottom: 14 },
  numbers: { marginTop: 14, gap: 2 },
  earlier: { marginTop: 14 },
});
/** Height of one row of the group with the space below it. */
export const crewRow = 56;
