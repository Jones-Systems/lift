// Measurements and styles for T10's Coach.
import { StyleSheet } from 'react-native';
import { g, glow, size10, sp } from './kit.tokens';

export const coach10 = { orb: 150, orbCompact: 92 } as const;
export const cs = StyleSheet.create({
  orb: { alignItems: 'center', justifyContent: 'center' },
  core: { backgroundColor: '#E9E2FF', boxShadow: '0 0 44px rgba(191,177,255,0.75)' },
  thread: { paddingHorizontal: size10.gutter, paddingBottom: sp.s16, gap: sp.s16 },
  coach: { alignSelf: 'flex-start', maxWidth: '92%', paddingRight: sp.s8 },
  you: { alignSelf: 'flex-end', maxWidth: '84%', borderRadius: 28, borderBottomRightRadius: 6, backgroundColor: '#3A3573', paddingHorizontal: sp.s20, paddingVertical: sp.s12 },
  strip: { gap: sp.s8, paddingHorizontal: size10.gutter, paddingVertical: sp.s8 },
  chipMost: { maxWidth: '100%' },
  opener: { minHeight: size10.target, borderRadius: 999, backgroundColor: g.veilStrong, paddingHorizontal: sp.s20, justifyContent: 'center' },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: sp.s8, backgroundColor: g.haze, borderRadius: 34, padding: sp.s6, paddingLeft: sp.s20, boxShadow: glow.violet },
  input: { flex: 1, minWidth: 0, minHeight: 52, maxHeight: 120, paddingVertical: sp.s12, color: g.ink, outlineStyle: 'none' as 'solid' },
});
