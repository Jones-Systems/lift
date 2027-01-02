// A hold or slow reps under way: one clock, and what is called out on it. The screen, the coach and the person all follow it.
import { callOutAt, slowFor, slowLength, type CallOut, type CallSet } from '../people/live';
import type { SetGoal } from '../../core/types';

/** Time to get settled before the count begins. */
export const LEAD = 5;
/** How long a call stays large, in seconds. Slow reps change before this runs out. */
const STAYS = 3;
export type Count = { slot: string; from: number; kind: 'hold' | 'slow' };
export type Shown = { words: string; /** What the number or word belongs to. */ note: string };
export const callSet = (kind: Count['kind'], id: string, draft: SetGoal): CallSet => (kind === 'hold' ? { secs: draft.secs } : { reps: draft.reps, slow: slowFor(id) });
export const lengthOf = (kind: Count['kind'], set: CallSet) => (kind === 'hold' ? set.secs ?? 0 : slowLength(set));

/** Everything about a count at one moment. */
export function countAt(count: Count, set: CallSet, now: number) {
  const gone = (now - count.from) / 1000, whole = Math.floor(gone), ready = Math.max(0, LEAD - whole), secs = Math.max(0, whole - LEAD), goal = lengthOf(count.kind, set), left = Math.max(0, goal - secs);
  const one = set.slow ? set.slow.down + set.slow.up : 0, rep = one ? Math.min(set.reps ?? 1, Math.floor(secs / one) + 1) : 0;
  return { ready, secs, left, goal, rep, full: whole >= LEAD + goal };
}
/** What was last called out, while it still counts. On a hold the number keeps going down, so it never disagrees with the clock. */
export function shownAt(set: CallSet, at: ReturnType<typeof countAt>): Shown | null {
  if (at.ready) return { words: `${at.ready}`, note: 'Get into place' };
  if (set.secs !== undefined && at.left && at.left <= CLOSE) return { words: `${at.left}`, note: 'seconds left' };
  for (let k = 0; k < STAYS && at.secs - k >= 0; k += 1) { const call = callOutAt(set, at.secs - k); if (call) return set.secs !== undefined ? { words: `${at.left}`, note: 'seconds left' } : { words: call.words, note: '' }; }
  return null;
}
/** The last seconds of a hold are all shown. */
const CLOSE = 5;
/** What comes next on a hold, to read between two calls. */
export function nextCall(set: CallSet, secs: number): string | null { const until = set.secs ?? 0; for (let at = secs + 1; at < until; at += 1) { const call = callOutAt(set, at); if (call) return `Next call at ${call.words} seconds`; } return null; }
/** Calls between two looks at the clock, so a slow phone never skips one. Only the newest is said. */
export function callSince(set: CallSet, was: number, now: number): CallOut | null { for (let at = now; at > was; at -= 1) { const call = callOutAt(set, at); if (call) return call; } return null; }
/** Where the person is in a slow rep, 0 to 1, so they go down when the coach says "Down". */
export function phaseAt(set: CallSet, from: number, now: number): number {
  const { slow } = set, secs = (now - from) / 1000 - LEAD; if (!slow || secs <= 0) return 0;
  const into = secs % (slow.down + slow.up), first = slow.first === 'down' ? slow.down : slow.up, second = slow.down + slow.up - first;
  return into < first ? OUT + GOES * (into / first) : BACK + GOES * ((into - first) / second);
}
/** When a rep sets off and comes back in every moving picture, and how much of it each way takes. */
const OUT = 0.03, BACK = 0.53, GOES = 0.44;
