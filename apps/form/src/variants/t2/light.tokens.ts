import { StyleSheet } from 'react-native';
import { c, sp } from './tokens';

/** How light behaves: how far a pool fades, how wide an arc is, how fast the idle dot travels. */
export const lamp = {
  arc: 13, arcThin: 5, glow: 26, glowOpacity: 0.16, mark: 7.5, unlit: '#4C5A33', unlitMark: '#7F9A48', dim: '#3B443A',
  orbitMs: 19000, sweepMs: 1150, breathMs: 5200, burstMs: 900,
  week: { size: 48, today: 52, sag: 24, sagShort: 16, line: 4 },
} as const;

export const light = StyleSheet.create({
  fill: { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 },
  centre: { alignItems: 'center', justifyContent: 'center' },
  day: { position: 'absolute', width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  dayName: { lineHeight: 17 },
  dayGlow: { boxShadow: '0 0 26px rgba(210,252,104,0.42)' },
  dayRing: { position: 'absolute', left: 0, top: 0, width: 56, height: 56, borderRadius: 28, borderWidth: 2.5, borderColor: c.ink },
  dayPlanned: { position: 'absolute', right: 3, top: 1, width: 12, height: 12, borderRadius: 6, backgroundColor: c.lime, borderWidth: 2.5, borderColor: c.night },
  dayLane: { gap: sp.s, paddingHorizontal: sp.gutter, paddingVertical: sp.xs },
  dayTall: { minHeight: 56, minWidth: 64, borderRadius: 32, paddingHorizontal: 18, paddingVertical: sp.s, alignItems: 'center', justifyContent: 'center' },
  dayChosen: { borderWidth: 3, borderColor: c.ink },
  spark: { position: 'absolute', borderRadius: 20 },
  hide: { overflow: 'hidden' },
});
