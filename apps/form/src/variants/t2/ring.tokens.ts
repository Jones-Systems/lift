import { StyleSheet } from 'react-native';
import { c } from './tokens';

/** The ring: one arc per set, a larger bead where each movement begins. */
export const ring = {
  arc: 10, arcShort: 9, glow: 24, glowOpacity: 0.2, gap: 5,
  bead: 44, beadShort: 40, beadNow: 54, beadNowShort: 48, target: 48,
  /** Undone sets stand at 3.9:1 against the night, and at 3.1:1 where the floor light reaches them. */
  todo: '#707B72', now: '#9DBB52', done: c.lime,
  /** The set being looked at during a rest: a short aqua line just outside its arc. */
  look: c.aqua, lookWidth: 4, lookOut: 13,
  cometArc: 78, cometSteps: 9, cometWidth: 12,
  halo: 26, haloOpacity: 0.34, haloRest: 0.35, comet: c.limeLight,
  countArc: 6, count: c.aqua,
  dimmed: 0.6, pausedDim: 0.62,
  floor: c.lime,
} as const;

export const ringStyles = StyleSheet.create({
  layer: { position: 'absolute', left: 0, top: 0 },
  fill: { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  target: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  bead: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  beadNow: { boxShadow: '0 0 22px rgba(210,252,104,0.45)' },
  tick: { position: 'absolute', right: -1, bottom: -1, width: 19, height: 19, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: c.lime, borderWidth: 2, borderColor: c.night },
});
export const beadFill = { now: c.lime, look: c.aqua, done: '#4B5E2A', todo: c.lift2 } as const;
