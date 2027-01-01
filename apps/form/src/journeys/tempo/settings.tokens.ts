import { StyleSheet } from 'react-native';
import { color } from './tokens';

const round = { borderRadius: 500, borderCurve: 'continuous' } as const;
const row = { flexDirection: 'row', alignItems: 'center' } as const;
const center = { alignItems: 'center', justifyContent: 'center' } as const;

/** Below this width the five rest times stand as three and two. */
export const settingsShape = { narrow: 380 } as const;

export const settingsKit = StyleSheet.create({
  bar: { ...row, gap: 12, minHeight: 60, marginBottom: 6 },
  // Two answers in one soft track.
  units: { flexDirection: 'row', ...round, padding: 5, backgroundColor: color.neutral },
  unit: { ...center, ...round, flexGrow: 1, flexBasis: 0, minHeight: 54, paddingHorizontal: 12, paddingVertical: 8 },
  unitOn: { backgroundColor: color.surface, boxShadow: '0 1px 4px 0 #193D3824' },
  section: { marginTop: 30, gap: 4 },
  rest: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  stop: { ...center, ...round, flexGrow: 1, flexBasis: 0, minWidth: 58, minHeight: 54, paddingHorizontal: 2, backgroundColor: color.neutral },
  stopThird: { flexBasis: '30%', maxWidth: '31.6%' },
  stopOn: { backgroundColor: color.action },
  card: { marginTop: 14, paddingHorizontal: 18, paddingVertical: 8 },
  reminder: { ...row, gap: 14, marginTop: 30, paddingLeft: 20, paddingRight: 14, paddingVertical: 16, minHeight: 84 },
  words: { flex: 1, minWidth: 0, gap: 2 },
  toggle: { minHeight: 68, paddingVertical: 8 },
  rates: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingBottom: 12 },
  rate: { ...round, ...center, minWidth: 68, minHeight: 48, paddingHorizontal: 14, backgroundColor: color.neutral },
  link: { ...row, gap: 14, minHeight: 68, paddingVertical: 8 },
  sample: { marginTop: 34, gap: 6 },
  sampleActions: { ...row, flexWrap: 'wrap', gap: 8, marginLeft: -12 },
  resetBox: { gap: 8, marginTop: 8 },
  danger: { minHeight: 56, ...round, ...center, paddingHorizontal: 18, paddingVertical: 10, backgroundColor: color.alertSoft },
  dangerInk: { color: color.alert },
});
