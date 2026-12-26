import { StyleSheet } from 'react-native';
import { c, sp } from './tokens';

/** How light behaves: how far a pool fades, how wide an arc is, how fast the idle dot travels. */
export const lamp = {
  arc: 13, arcThin: 5, glow: 26, glowOpacity: 0.16, mark: 7.5, slim: 0.62,
  // At least 3:1 against the night and against the pool of light behind the dial, or behind the group for the beads.
  unlit: '#6B7D45', unlitMark: '#7F9A48', dim: '#6E7A6C', dimBead: '#8A86A6', lilacQuiet: '#9488CC',
  orbitMs: 19000, sweepMs: 1150, breathMs: 5200, pulse: 54, pulseMs: 640,
  week: { size: 48, sag: 24, sagShort: 16, line: 4, cap: 1.15, peek: 72 },
} as const;

export const light = StyleSheet.create({
  fill: { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 },
  centre: { alignItems: 'center', justifyContent: 'center' },
  day: { position: 'absolute', width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  dayName: { lineHeight: 17 },
  dayToday: { borderWidth: 2, borderColor: c.lime },
  dayRing: { position: 'absolute', left: 0, top: 0, width: 56, height: 56, borderRadius: 28, borderWidth: 2.5, borderColor: c.ink },
  dayPlanned: { position: 'absolute', right: 3, top: 1, width: 12, height: 12, borderRadius: 6, backgroundColor: c.lime, borderWidth: 2.5, borderColor: c.night },
  dayLane: { gap: sp.s, paddingHorizontal: sp.gutter, paddingVertical: sp.xs },
  dayTall: { minHeight: 56, minWidth: 64, borderRadius: 32, paddingHorizontal: 18, paddingVertical: sp.s, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: sp.s },
  dayChosen: { borderWidth: 3, borderColor: c.ink },
  pulse: { position: 'absolute', left: 0, top: '50%', marginTop: -27 },
  hide: { overflow: 'hidden' },
});
