// The rest scene: a low warm sun that breathes, a ring of light that empties, and a heartbeat that calms.
import { StyleSheet } from 'react-native';
import { g, glow, sp } from './kit.tokens';

export const rt = {
  orb: 244, orbCompact: 168, digits: 0.32, ring: 1.17, ringWidth: 5, head: 7, breathe: 4000, small: 0.9, big: 1.02, next: 112, nextCompact: 78, heart: 56, beat: 1700, large: 240,
} as const;
export const warm = { core: '#FFF1E0', mid: g.ember, rim: '#F27F8E', dark: '#3A1206', ring: '#FFE2C4', track: '#FFFFFF1F', ready: g.mint, readyDark: g.dark } as const;

export const r = StyleSheet.create({
  did: { flexDirection: 'row', alignItems: 'center', gap: sp.s12, minHeight: 52, borderRadius: 26 },
  didLarge: { gap: sp.s4, paddingVertical: sp.s8 },
  tick: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', boxShadow: glow.mintSoft },
  scene: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  orb: { alignItems: 'center', justifyContent: 'center' },
  layer: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  ripple: { position: 'absolute', borderWidth: 2.5, borderColor: warm.ring },
  words: { alignItems: 'center', justifyContent: 'center', padding: sp.s12 },
  line: { flexDirection: 'row', alignItems: 'center', gap: sp.s10 },
  lineCompact: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', justifyContent: 'space-between' },
  heart: { flex: 1, height: rt.heart, overflow: 'hidden', justifyContent: 'center' },
  more: { minWidth: 64, minHeight: 56, borderRadius: 28, paddingHorizontal: sp.s12, alignItems: 'center', justifyContent: 'center', backgroundColor: g.veilStrong },
  next: { flexDirection: 'row', alignItems: 'center', gap: sp.s10 },
  done: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: sp.s16 },
});
