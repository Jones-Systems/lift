import { StyleSheet } from 'react-native';

export const ask = { mark: 20, reach: 44, box: '0 0 20 20', hook: 'M7.2 7.6a2.8 2.8 0 1 1 4.3 2.4c-1 .6-1.5 1.1-1.5 2.1', dot: { cx: 10, cy: 14.6, r: 1.1 }, stroke: 1.8, open: 360, veil: 200 };
export const rise = { from: { transform: [{ translateY: '100%' }] }, to: { transform: [{ translateY: '0%' }] } };
export const veil = { from: { opacity: 0 }, to: { opacity: 1 } };
const slack = (ask.reach - ask.mark) / 2;
export const s = StyleSheet.create({
  button: { width: ask.reach, height: ask.reach, margin: -slack, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.6 },
  overlay: { flex: 1, justifyContent: 'flex-end', alignItems: 'center' },
  veil: { ...StyleSheet.absoluteFill, backgroundColor: '#0C2B2566' },
  sheet: { width: '100%', maxWidth: 440, borderTopLeftRadius: 30, borderTopRightRadius: 30, borderCurve: 'continuous',
    paddingHorizontal: 24, paddingTop: 28, gap: 12 },
  scroll: { flexGrow: 0, maxHeight: '80%', width: '100%', maxWidth: 440 },
  words: { gap: 10, paddingBottom: 8 },
});
