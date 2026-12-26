import { StyleSheet } from 'react-native';
import { color } from './tokens';

const row = { flexDirection: 'row', alignItems: 'center' } as const;
const center = { alignItems: 'center', justifyContent: 'center' } as const;
const round = { borderRadius: 500, borderCurve: 'continuous' } as const;
const cover = { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 } as const;

/** The show: a band is held down, let go, throws up what was done and catches it. Still in under two seconds. */
export const show = {
  hold: 130, pulled: 78, rest: 9, dip: 20, up: 270, down: 240, apart: 55, high: 40, higher: 6, thick: 13,
  /** Room above the band for the marks that land on it. */
  room: 128, lowRoom: 104, below: 30, mark: 80, smallest: 46, between: 10, most: 6, portrait: 0.82,
  flight: 1150, sparks: 10, gravity: 260, ribbon: 520, ribbonStep: 110, climb: 480, short: 700,
} as const;
/** The band rings once or twice after it is let go, then it is still. */
export const ringing = { stiffness: 340, damping: 20, mass: 0.7 } as const;
export const tints = [color.done, color.plan, color.done, color.ice, color.done];
/** Where a few marks come to rest on a 390-point screen: across from the middle and up from the band. */
export const still = [
  { x: -168, y: -112, tall: 20 }, { x: 172, y: -114, tall: 24 }, { x: -181, y: 66, tall: 24 },
  { x: -178, y: 34, tall: 13 }, { x: 180, y: 42, tall: 18 }, { x: 183, y: 92, tall: 13 },
];

export const r = StyleSheet.create({
  top: { ...row, justifyContent: 'space-between', gap: 8, minHeight: 52, paddingHorizontal: 22, paddingTop: 4 },
  hero: { paddingTop: 30, paddingBottom: 40, alignItems: 'center' },
  headline: { color: color.surface, textAlign: 'center' },
  scene: { alignSelf: 'stretch', marginHorizontal: -22, marginTop: 4 },
  cover, sky: { position: 'absolute', left: '50%', width: 0, height: 0 },
  spark: { position: 'absolute', borderRadius: 3 },
  landed: { position: 'absolute', top: 0, left: 0, alignItems: 'center' },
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
  next: { ...row, gap: 14, minHeight: 72, paddingHorizontal: 18, paddingVertical: 12, borderRadius: 26, borderCurve: 'continuous', backgroundColor: color.tint, marginTop: 30 },
  numbers: { marginTop: 26, gap: 4 },
  exits: { marginTop: 18, marginBottom: 8, gap: 4 },
});
/** Height of one crew row with the space below it. */
export const crewRow = 54;
