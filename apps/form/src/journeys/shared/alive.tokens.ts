import { cubicBezier } from 'react-native-reanimated';

/**
 * Motion shared by both journeys. Harbor moves like water: long, soft, no overshoot.
 * Tempo moves like a stretched band: quick, with one small overshoot, on a count.
 */
export const ease = {
  harbor: cubicBezier(0.2, 0.75, 0.25, 1),
  tempo: cubicBezier(0.3, 1.45, 0.5, 1),
  /** Two halves of a sweep must cancel exactly, so neither may overshoot. */
  sweep: cubicBezier(0.4, 0.1, 0.25, 1),
  swell: 'ease-in-out', drift: 'linear',
} as const;

const up = (from: number, to = 0) => ({ from: { transform: [{ translateY: from }] }, to: { transform: [{ translateY: to }] } });
export const frames = {
  /** A figure steps up into its tile. */
  step: up(46),
  sweepOut: { from: { transform: [{ translateX: '-100%' }] }, to: { transform: [{ translateX: '0%' }] } },
  sweepIn: { from: { transform: [{ translateX: '100%' }] }, to: { transform: [{ translateX: '0%' }] } },
  spring: { from: { transform: [{ scaleY: 0.02 }] }, to: { transform: [{ scaleY: 1 }] } },
  /** One ring leaves the newest reading, then it is still. */
  ping: { from: { opacity: 0.55, transform: [{ scale: 0.5 }] }, to: { opacity: 0, transform: [{ scale: 2.6 }] } },
  pop: { from: { transform: [{ scale: 0.3 }] }, to: { transform: [{ scale: 1 }] } },
};
export const time = { step: 420, stagger: 45, sweep: 900, spring: 460, ping: 900, pop: 320, tally: 900 };
/** How much of an item must be on screen before it plays, and the longest wait for a measurement. */
export const seen = { share: 0.35, most: 64, wait: 700 };
