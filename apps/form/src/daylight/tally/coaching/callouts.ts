// What the coach calls out during a set: the seconds left on a hold, and when to go down and up on slow reps. It is worked out
// from the set and the seconds on its clock and nothing else, so it always agrees with the clock on the screen.
import type { SetGoal } from '../../../whole/core/types';

/** Seconds for each way of a slow rep, and which comes first. A squat starts by going down, a curl by going up. */
export type Slow = { first: 'down' | 'up'; down: number; up: number };
export type CallSet = Pick<SetGoal, 'reps' | 'secs'> & { slow?: Slow | null };
/** `words` are shown large. `long` is the same thing as the coach says it. */
export type CallOut = { words: string; long?: string };

export const LEFT = [20, 10, 5] as const;
const UP_FIRST = ['glute-bridge', 'single-leg-bridge', 'calf-raise', 'single-leg-calf-raise', 'bicep-curl', 'hammer-curl', 'overhead-press', 'overhead-triceps', 'triceps-kickback', 'side-raise', 'reverse-fly', 'one-arm-row', 'supported-row', 'bent-over-row', 'floor-press', 'back-lift', 'side-leg-lift'];
const DOWN_FIRST = ['bodyweight-squat', 'goblet-squat', 'split-squat', 'reverse-lunge', 'single-leg-squat', 'hip-hinge', 'dumbbell-hinge', 'single-leg-deadlift', 'wall-push-up', 'incline-push-up', 'knee-push-up', 'push-up', 'one-arm-push-up', 'sit-to-stand', 'single-leg-sit'];
/** The pace for slow reps of a movement, or null when it has no clear down and up. */
export const slowFor = (id: string): Slow | null => (UP_FIRST.includes(id) ? { first: 'up', down: 3, up: 2 } : DOWN_FIRST.includes(id) && id !== 'sit-to-stand' && id !== 'single-leg-sit' ? { first: 'down', down: 3, up: 2 } : id === 'sit-to-stand' || id === 'single-leg-sit' ? { first: 'up', down: 3, up: 2 } : null);

/** What to call out in this second of a set, or null for nothing. `secondsIn` is the time on the set's clock, without pauses. */
export function callOutAt(set: CallSet, secondsIn: number): CallOut | null {
  const at = Math.floor(secondsIn); if (at < 0) return null;
  if (set.secs !== undefined) {
    const left = set.secs - at; if (left === 0) return { words: 'Done', long: 'That’s your time. Let it go and breathe.' };
    return (LEFT as readonly number[]).includes(left) && left < set.secs ? { words: `${left}`, long: left === 5 ? 'Just five more seconds, you’re nearly there.' : `You have ${left === 20 ? 'twenty' : 'ten'} seconds left.` } : null;
  }
  const { slow, reps } = set; if (!slow || !reps) return null;
  const one = slow.down + slow.up, rep = Math.floor(at / one), into = at % one, turn = slow.first === 'down' ? slow.down : slow.up;
  if (rep >= reps) return at === one * reps ? { words: 'Done', long: `That’s all ${reps} of them. Nicely done.` } : null;
  const way = into === 0 ? slow.first : into === turn ? (slow.first === 'down' ? 'up' : 'down') : null;
  return way ? { words: way === 'down' ? 'Down' : 'Up', long: way === 'down' ? 'Down' : 'Up' } : null;
}
/** How long a set of slow reps takes, in seconds. */
export const slowLength = (set: CallSet) => (set.slow && set.reps ? (set.slow.down + set.slow.up) * set.reps : 0);
