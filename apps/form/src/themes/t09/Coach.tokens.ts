// Measurements and styles for T9's Coach.
import { StyleSheet } from 'react-native';
import { c, round09, size09, sp } from './kit.tokens';

export const cs = StyleSheet.create({
  top: { backgroundColor: c.sun, borderBottomLeftRadius: 56, borderBottomRightRadius: 120, paddingHorizontal: size09.gutter, paddingBottom: sp.s16, overflow: 'hidden' },
  topTalking: { borderBottomLeftRadius: 40, borderBottomRightRadius: 40 },
  coachArt: { position: 'absolute', right: 64, bottom: -34 },
  coachNear: { bottom: -58 },
  thread: { padding: size09.gutter, gap: sp.s12 },
  bubble: { maxWidth: '86%', borderRadius: 30, paddingHorizontal: sp.s20, paddingVertical: sp.s12 },
  coach: { alignSelf: 'flex-start', backgroundColor: c.white, borderBottomLeftRadius: 8, transformOrigin: 'bottom left' },
  you: { alignSelf: 'flex-end', backgroundColor: c.blue, borderBottomRightRadius: 8, transformOrigin: 'bottom right' },
  openers: { gap: sp.s8, paddingHorizontal: size09.gutter, paddingVertical: sp.s8 },
  chipMost: { maxWidth: '100%' },
  opener: { minHeight: size09.target, borderRadius: round09.pill, backgroundColor: c.sunWash, paddingHorizontal: sp.s20, justifyContent: 'center' },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: sp.s8, backgroundColor: c.white, borderRadius: 36, padding: sp.s6, paddingLeft: sp.s20, borderWidth: 2, borderColor: c.ink },
  input: { flex: 1, minWidth: 0, minHeight: 52, maxHeight: 120, paddingVertical: sp.s12, color: c.ink, outlineStyle: 'none' as 'solid' },
  dock: { paddingBottom: sp.s10, backgroundColor: c.day },
});
