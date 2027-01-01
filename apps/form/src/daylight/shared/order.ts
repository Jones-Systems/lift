// Doing a workout in any order. The shared app goes from top to bottom; these let someone pick what comes next.
import { logSet } from '../../whole/core/facts';
import type { Facts, Live } from '../../whole/core/types';

const has = (live: Live, i: number) => live.done[live.moves[i].key]?.length ?? 0;
const open = (live: Live, i: number) => has(live, i) < live.moves[i].sets.length;
const at = (live: Live, i: number): Live => { const set = has(live, i), goal = live.moves[i].sets[Math.min(set, live.moves[i].sets.length - 1)]; return { ...live, at: i, set, draft: { ...goal } }; };
/** To another movement, at its next set that isn't done. Nothing happens when all of its sets are done. */
export const goTo = (facts: Facts, i: number): Facts => (facts.live && facts.live.moves[i] && open(facts.live, i) ? { ...facts, live: { ...at(facts.live, i), phase: 'move', restEnds: null } } : facts);
/** Logs the set, then goes to the next movement with sets left: the ones after it first, then any passed over. */
export function logAnyOrder(facts: Facts, now: number): Facts {
  const was = facts.live?.at ?? 0, next = logSet(facts, now), live = next.live; if (!live || live === facts.live || live.at === was) return next;
  const order = live.moves.map((_, n) => (was + 1 + n) % live.moves.length), to = order.find((n) => open(live, n));
  return to === undefined ? { ...next, live: { ...live, at: live.moves.length, set: 0, phase: 'move', restEnds: null } }
    : { ...next, live: { ...at(live, to), phase: 'rest', restFor: facts.prefs.rest, restEnds: now + facts.prefs.rest * 1000 } };
}
