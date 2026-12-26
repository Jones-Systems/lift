import { StyleSheet } from 'react-native';
import { color } from './tokens';

const row = { flexDirection: 'row', alignItems: 'center' } as const;
const center = { alignItems: 'center', justifyContent: 'center' } as const;
const round = { borderRadius: 500, borderCurve: 'continuous' } as const;
const cover = { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 } as const;

/** The show: everything done is set down on a band, which gives once under the weight and carries it back up. About a second. */
export const show = {
  lower: 260, apart: 45, dip: 27, sink: 430, rise: 620, rest: 5, thick: 13, over: 20,
  /** Room above the band for the exercises on it, and below it so the dip never reaches the headline. */
  room: 128, lowRoom: 104, below: 38, mark: 80, smallest: 46, between: 10, most: 6, portrait: 0.82, tickRoom: 16,
  ribbon: 620, ribbonStep: 110, climb: 480, short: 700,
} as const;
/** Where a few marks stop beside the exercises: across from the middle on a 390-point screen, and up from the band as a share of its room. */
export const still = [
  { x: -181, y: -0.82, tall: 22, tint: color.done }, { x: -158, y: -0.98, tall: 13, tint: color.plan },
  { x: 151, y: -0.99, tall: 15, tint: color.ice }, { x: 174, y: -0.8, tall: 24, tint: color.done },
];

export const r = StyleSheet.create({
  top: { ...row, justifyContent: 'space-between', gap: 8, minHeight: 52, paddingHorizontal: 22, paddingTop: 4 },
  hero: { paddingTop: 30, paddingBottom: 40, alignItems: 'center' },
  headline: { color: color.surface, textAlign: 'center' },
  scene: { alignSelf: 'stretch', marginHorizontal: -22, marginTop: 4 },
  cover, sky: { position: 'absolute', left: '50%', width: 0, height: 0 },
  rising: { position: 'absolute', borderRadius: 3 },
  weight: { position: 'absolute', top: 0, left: 0, alignItems: 'center', justifyContent: 'flex-end' },
  plate: { ...round, ...center, backgroundColor: color.surface },
  more: { backgroundColor: color.pressed },
  ticks: { ...row, justifyContent: 'center', gap: 3, height: 13, marginBottom: 3 },
  tick: { width: 5, height: 12, borderRadius: 2, backgroundColor: color.done, transform: [{ skewX: '-16deg' }] },
  lifted: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', flexWrap: 'wrap', columnGap: 8, marginTop: 2 },
  white: { color: color.surface }, ice: { color: color.ice },
  ribbons: { alignItems: 'center', gap: 8, marginTop: 14 },
  ribbon: { ...center, minHeight: 40, paddingHorizontal: 20, paddingVertical: 7, maxWidth: '100%' },
  ribbonText: { ...row, gap: 8, zIndex: 1, maxWidth: '100%' },
  ribbonBack: { ...cover, borderRadius: 13, borderCurve: 'continuous', backgroundColor: color.done },
  foot: { gap: 2 },
  body: { paddingHorizontal: 22 },
  block: { marginTop: 32 },
  feel: { marginTop: 14 },
  faces: { flexDirection: 'row', gap: 4, marginTop: 10, marginBottom: 6 },
  face: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minHeight: 76, alignItems: 'center', gap: 4, paddingVertical: 6 },
  effort: { ...row, ...center, gap: 5, height: 46, width: 62, borderRadius: 18, borderCurve: 'continuous', backgroundColor: color.tint },
  effortOn: { backgroundColor: color.done },
  effortMark: { width: 6, height: 14, borderRadius: 2.5, backgroundColor: color.blue, transform: [{ skewX: '-16deg' }] },
  effortMarkOn: { backgroundColor: color.ink },
  effortOpen: { backgroundColor: 'transparent', borderWidth: 2, borderColor: color.blue }, effortOpenOn: { borderColor: color.ink },
  faceWide: { flexBasis: '45%' },
  weekHead: { ...row, gap: 12 },
  bands: { width: 128, height: 104 },
  chart: { marginTop: 10 },
  legend: { ...row, flexWrap: 'wrap', columnGap: 18, rowGap: 4, marginTop: 6 },
  crew: { marginTop: 12 },
  member: { position: 'absolute', left: 0, right: 0, justifyContent: 'center' },
  lane: { ...round, minHeight: 46, backgroundColor: color.neutral, overflow: 'hidden', justifyContent: 'center' },
  laneFill: { position: 'absolute', left: 0, top: 0, bottom: 0, ...round, backgroundColor: color.ice },
  laneYou: { backgroundColor: color.done },
  laneText: { ...row, justifyContent: 'space-between', paddingHorizontal: 18, gap: 8 },
  next: { ...row, gap: 10, marginTop: 14 },
  fold: { ...row, justifyContent: 'space-between', gap: 10, minHeight: 56, paddingHorizontal: 18, paddingVertical: 10, marginTop: 10, ...round, backgroundColor: color.tint },
  sets: { marginTop: 8, borderRadius: 26, borderCurve: 'continuous', backgroundColor: color.neutral, paddingHorizontal: 14, paddingTop: 6, paddingBottom: 14 },
  numbers: { marginTop: 14, gap: 2 },
  earlier: { marginTop: 14 },
});
/** Height of one crew row with the space below it. */
export const crewRow = 54;
