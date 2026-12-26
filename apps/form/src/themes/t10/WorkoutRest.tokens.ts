// The rest scene: a low warm sun that breathes, a ring of light that empties, and a slow swell that breathes with it.
import { StyleSheet } from 'react-native';
import { g, sp } from './kit.tokens';

export const rt = {
  orb: 244, small: 150, air: 22, sides: 58, guess: 300, guessCompact: 225, digits: 0.32, ring: 1.17, ringWidth: 5, head: 7, breathe: 4000, out: 0.9, in: 1.02, next: 112, nextCompact: 78, swell: 56, swellBeside: 148, tick: 36, circlet: 330, large: 236,
} as const;
export const warm = { core: '#FFF1E0', mid: g.ember, rim: '#F27F8E', dark: '#3A1206', ring: '#FFE2C4', track: '#FFFFFF1F', ready: g.mint, readyDark: g.dark } as const;

export const r = StyleSheet.create({
  did: { flexDirection: 'row', alignItems: 'center', gap: sp.s12, minHeight: 52, borderRadius: 26 },
  didLarge: { gap: sp.s2 },
  scene: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  orb: { alignItems: 'center', justifyContent: 'center', paddingTop: sp.s12 },
  layer: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  ripple: { position: 'absolute', borderWidth: 2.5, borderColor: warm.ring },
  words: { alignItems: 'center', justifyContent: 'center', padding: sp.s12 },
  breatheLarge: { fontSize: 25, lineHeight: 30 },
  line: { flexDirection: 'row', alignItems: 'center', gap: sp.s10 },
  lineCompact: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', justifyContent: 'space-between' },
  swell: { flex: 1, height: rt.swell, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  more: { minWidth: 64, minHeight: 56, borderRadius: 28, paddingHorizontal: sp.s12, alignItems: 'center', justifyContent: 'center', backgroundColor: g.veilStrong },
  next: { flexDirection: 'row', alignItems: 'center', gap: sp.s10 },
  done: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: sp.s16 },
});
