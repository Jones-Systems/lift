import { StyleSheet } from 'react-native';
import { c, sp } from './tokens';

/** Rest: the floor light swells into a pool. Its heartbeat starts quick and slows; the edge is never quite still. */
export const pool = {
  outer: '#23524E', inner: '#2F716A', core: '#8CE6DA',
  /** Heartbeat spacing at the start and end of a rest, in milliseconds. */
  beatFrom: 620, beatTo: 1500, inMs: 4000, outMs: 5200, swayMs: 9000, rippleMs: 2100, rippleFrom: 0.66, touchMs: 1300,
  wobble: 0.035, kick: 0.07, points: 12, slots: 4, touchSlots: 6,
  spill: 10,
} as const;

export const rest = StyleSheet.create({
  pool: { position: 'absolute', overflow: 'visible' },
  ripple: { position: 'absolute', borderWidth: 2, borderColor: c.aqua },
  touch: { position: 'absolute', width: 60, height: 60, borderRadius: 30, borderWidth: 3, borderColor: '#D9FFF9' },
  under: { marginTop: -4 },
  panel: { flexDirection: 'row', alignItems: 'center', gap: sp.s, paddingHorizontal: sp.gutter },
  panelLarge: { paddingHorizontal: sp.gutter, gap: sp.s },
  words: { flexShrink: 1, flexGrow: 1, gap: 2 },
  lamp: { alignItems: 'center', justifyContent: 'center' },
  controls: { flexDirection: 'row', alignItems: 'center', gap: sp.s },
  nudges: { flexDirection: 'row', alignItems: 'center', gap: sp.m, paddingTop: sp.m },
  ready: { flexGrow: 1, flexShrink: 1 },
  nudge: { minWidth: 68, minHeight: 60, borderRadius: 30, paddingHorizontal: sp.m, backgroundColor: c.aquaWash, alignItems: 'center', justifyContent: 'center' },
  time: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: sp.s },
  hereBeside: { alignSelf: 'center', maxWidth: 148 },
  here: { alignSelf: 'flex-start', minHeight: 48, paddingVertical: 6, marginTop: sp.xs, borderRadius: 24, paddingHorizontal: 15, backgroundColor: c.lift2, alignItems: 'center', justifyContent: 'center' },
});
