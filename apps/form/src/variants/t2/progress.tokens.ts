import { StyleSheet } from 'react-native';
import { dockRoom } from './shell.tokens';
import { c, sp } from './tokens';

export const progress = StyleSheet.create({
  page: { paddingBottom: dockRoom + sp.xl },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: sp.s, paddingHorizontal: sp.gutter, paddingTop: sp.s },
  slider: { flexDirection: 'row', borderRadius: 28, backgroundColor: c.lift, padding: 5, alignSelf: 'flex-start' },
  sliderWide: { alignSelf: 'stretch', marginHorizontal: sp.gutter },
  option: { minHeight: 46, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center', borderRadius: 23 },
  optionNarrow: { paddingHorizontal: 12 },
  optionWide: { flexGrow: 1, flexShrink: 0, paddingHorizontal: 6 },
  thumb: { position: 'absolute', top: 5, bottom: 5, borderRadius: 23, backgroundColor: c.ink },
  reading: { paddingHorizontal: sp.gutter, paddingTop: sp.l, minHeight: 122 },
  readingShort: { paddingTop: sp.m, minHeight: 104 },
  readingRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  chart: { marginTop: sp.s, marginBottom: sp.l },
  hit: { position: 'absolute', top: 0, bottom: 0 },
  lane: { position: 'absolute', overflow: 'hidden' },
  fill: { position: 'absolute', left: 0, right: 0, top: 0, alignItems: 'center', paddingTop: 7, gap: 3 },
  now: { borderWidth: 3, borderColor: c.lime },
  number: { position: 'absolute', top: -26, alignItems: 'center' },
  day: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  chip: { position: 'absolute', backgroundColor: c.lime },
  glow: { position: 'absolute' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 20, rowGap: 6, alignItems: 'center', paddingHorizontal: sp.gutter, paddingTop: sp.l },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  key: { width: 14, height: 22, borderRadius: 7, backgroundColor: c.limeDeep },
  keySnack: { width: 14, height: 14, borderRadius: 7, backgroundColor: c.peach },
  bubbles: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: sp.gutter, paddingTop: sp.xl },
  bubblesLarge: { flexWrap: 'wrap', justifyContent: 'flex-start', gap: 10 },
  bubble: { alignItems: 'center', justifyContent: 'center' },
  stronger: { paddingTop: 34, gap: sp.m },
  strongerHead: { paddingHorizontal: sp.gutter },
  lane2: { paddingHorizontal: sp.gutter, gap: 14 },
  gain: { width: 158, alignItems: 'center', gap: 4 },
  gainLarge: { width: 230 },
  gainDisc: { width: 132, height: 132, borderRadius: 66, backgroundColor: c.lift, alignItems: 'center', justifyContent: 'center' },
  gainNumbers: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: -26, backgroundColor: c.limeWash, borderRadius: 22, minHeight: 44, paddingHorizontal: 16 },
  empty: { alignItems: 'center', paddingHorizontal: sp.xl, paddingTop: sp.xxl, gap: sp.l },
  emptyStage: { width: 260, height: 260, alignItems: 'center', justifyContent: 'center' },
});
/** Bars are capsules of light: how tall, how fat, and how much room the numbers and the days need. */
export const bars = {
  height: 226, heightShort: 158, side: 16, foot: 40, footLarge: 58, numbers: 30, gapShare: 0.24, thinnest: 14, glow: 170,
  rest: '#5C6E36', restDeep: '#3D4A28', on: c.lime, now: c.limeWash, snack: c.peach, snackRest: '#A9775A', bead: 11,
  numberWidth: 58, dayWidth: 58, dayWidthLarge: 104, chipHeight: 30,
  narrow: 380, bubbleMin: 66, bubbleMax: 92,
} as const;
