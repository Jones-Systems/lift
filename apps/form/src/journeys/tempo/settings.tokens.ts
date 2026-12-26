import { StyleSheet } from 'react-native';
import { color } from './tokens';

const round = { borderRadius: 500, borderCurve: 'continuous' } as const;
const row = { flexDirection: 'row', alignItems: 'center' } as const;
const center = { alignItems: 'center', justifyContent: 'center' } as const;

export const restBand = { height: 66, base: 36, thick: 30, lip: 4, inset: 16, gutter: 22, spread: 0.55, mark: 54 } as const;
export const knob = { travel: 26, stretch: 0.35 } as const;

export const settingsKit = StyleSheet.create({
  bar: { ...row, gap: 12, minHeight: 60, marginBottom: 4 },
  section: { marginTop: 22, gap: 6 },
  units: { flexDirection: 'row', gap: 10, flexWrap: 'wrap', marginTop: 4 },
  unit: { ...center, flexGrow: 1, flexBasis: 0, minWidth: 130, minHeight: 84, borderRadius: 42, borderCurve: 'continuous', backgroundColor: color.neutral, paddingHorizontal: 12, paddingVertical: 10 },
  unitOn: { backgroundColor: color.done },
  rest: { marginTop: 14 },
  stops: { flexDirection: 'row' },
  stop: { flex: 1, minWidth: 0, alignItems: 'center', height: restBand.height },
  stopBox: { position: 'absolute', top: 0, left: 0, right: 0, height: restBand.base * 2, ...center },
  stopOn: { ...round, ...center, minWidth: restBand.mark, paddingHorizontal: 7, height: restBand.mark, backgroundColor: color.action },
  toggle: { ...row, minHeight: 66, gap: 14, paddingVertical: 8 },
  toggleText: { flex: 1, minWidth: 0 },
  icon: { ...round, ...center, width: 46, height: 46, backgroundColor: color.tint },
  iconOn: { backgroundColor: color.done },
  track: { ...round, width: 60, height: 34, backgroundColor: color.rule, justifyContent: 'center', paddingHorizontal: 4 },
  trackOn: { ...round, position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: color.action },
  knob: { ...round, width: 26, height: 26, backgroundColor: color.surface },
  rates: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingLeft: 60, paddingBottom: 8 },
  rate: { ...round, ...center, minWidth: 64, minHeight: 50, paddingHorizontal: 14, backgroundColor: color.neutral },
  rateOn: { backgroundColor: color.ink },
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 24 },
  link: { flexGrow: 1, flexBasis: 0, minWidth: 140, minHeight: 104, borderRadius: 34, borderCurve: 'continuous', padding: 16, justifyContent: 'space-between', gap: 10 },
  linkWater: { backgroundColor: color.ice },
  linkSun: { backgroundColor: color.limeSoft },
  sample: { marginTop: 24, borderRadius: 34, borderCurve: 'continuous', padding: 20, gap: 6, backgroundColor: color.neutral },
  sampleActions: { ...row, flexWrap: 'wrap', gap: 6, marginLeft: -12, marginTop: 4 },
  resetBox: { gap: 8, marginTop: 6 },
  danger: { minHeight: 56, ...round, ...center, paddingHorizontal: 18, paddingVertical: 10, backgroundColor: color.peachSoft },
  dangerInk: { color: color.peachInk },
});
