import type { Level } from '../contract';

export const levels: Level[] = [1, 2, 3, 4];
export const levelName: Record<Level, string> = { 1: 'Gentle', 2: 'Steady', 3: 'Challenging', 4: 'Extreme' };
/**
 * One plain test for each level, used for every movement the same way. They compare movements with each other, never people.
 * Written for this library and not checked by a trainer or a clinician.
 */
export const levelMeans: Record<Level, string> = {
  1: 'Something holds you up, or the movement is small and light.',
  2: 'You lift part of your own weight, or a weight you choose, with steady footing or a hand on something.',
  3: 'You lift or hold most of your own weight with little to rest on, or add a weight to a deep bend.',
  4: 'One leg or one arm lifts nearly all of you through the deepest bend. Most people never need this.',
};
/** Said wherever Extreme is on show, before the movements themselves. */
export const extremeCare = 'Extreme is there for people who want it, never a goal you should have. Leave it out if a movement hurts, if getting to the floor or balancing is hard, or if a doctor has given you limits.';
