import { StyleSheet } from 'react-native';
import { c } from './tokens';

/** The ring: one arc per set, a larger bead where each movement begins. */
export const ring = {
  arc: 10, arcShort: 9, glow: 24, glowOpacity: 0.2, gap: 5,
  bead: 40, beadShort: 36, beadNow: 50, beadNowShort: 46, target: 48, beadFigure: 34, beadFigureNow: 42,
  todo: c.lift3, now: '#7E9742', done: c.lime, off: c.lift2,
  cometArc: 78, cometSteps: 9, cometWidth: 14, comet: c.limeLight,
  countArc: 6, count: c.aqua, countOff: c.aquaWash,
  dimmed: 0.42, pausedDim: 0.62,
  floor: c.lime,
} as const;

export const ringStyles = StyleSheet.create({
  layer: { position: 'absolute', left: 0, top: 0 },
  fill: { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  target: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  bead: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  beadNow: { boxShadow: '0 0 26px rgba(210,252,104,0.55)' },
  tick: { position: 'absolute', right: -1, bottom: -1, width: 19, height: 19, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: c.lime, borderWidth: 2, borderColor: c.night },
});
export const beadFill = { now: c.lime, done: '#4B5E2A', todo: c.lift2 } as const;
