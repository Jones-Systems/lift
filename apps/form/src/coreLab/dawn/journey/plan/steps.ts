import { useSyncExternalStore } from 'react';
import type { Move, Plan, Profile } from '../../../contract';
import { withMoves, type Slot } from '../model';
import { useDawn } from '../state';

/** Where a change shows: on an exercise, in the gap one left behind, or on the workout as a whole. */
export type Where = { id: string } | { gap: number } | 'all';
export type Step = {
  slot: Slot; text: string; where: Where; before: Plan; /** Whether the workout already held changes of its own. */ had: boolean;
  after?: Plan; profile: Profile; /** Steps on the same sets run together, so one Undo takes back all of them. */ sets?: string;
};

// The last few changes, newest last, kept across screens. A step counts only while its workout is still exactly what
// the step left behind, so a change made anywhere else ends the chain by itself.
let steps: readonly Step[] = [];
const watching = new Set<() => void>();
const put = (next: readonly Step[]) => { steps = next; watching.forEach(look => look()); };
const watch = (look: () => void) => { watching.add(look); return () => { watching.delete(look); }; };
const read = () => steps;
const most = 8;

/** Changes to a workout that can be taken back one at a time, newest first. */
export function useSteps() {
  const { plans, setPlan, resetPlan, edited, profile } = useDawn();
  const all = useSyncExternalStore(watch, read, read);
  const holds = (step?: Step) => !!step && step.profile === profile && (step.after ? plans[step.slot] === step.after : !edited(step.slot));
  const last = holds(all.at(-1)) ? all.at(-1) : undefined;
  const take = (slot: Slot, text: string, where: Where, after?: Plan, sets?: string) => {
    // Several taps on the same sets are one change to the person who made them.
    const same = !!sets && last?.sets === sets && last.slot === slot ? last : undefined;
    const step: Step = same ? { ...same, text, after } : { slot, text, where, before: plans[slot], had: edited(slot), after, profile, sets };
    put([...(last ? all.slice(0, same ? -1 : undefined) : []), step].slice(-most));
    if (after) setPlan(slot, after); else resetPlan(slot);
  };
  return {
    last,
    undo() {
      if (!last) return;
      if (last.had) setPlan(last.slot, last.before); else resetPlan(last.slot);
      put(all.slice(0, -1));
    },
    /** Writes other exercises, or another order, and offers the way back. */
    change: (slot: Slot, moves: Move[], text: string, where: Where) => take(slot, text, where, withMoves(plans[slot], moves)),
    reset: (slot: Slot) => take(slot, 'Back to the original workout.', 'all'),
    /** Writes one exercise's sets. */
    adjust: (slot: Slot, move: Move, text: string) =>
      take(slot, text, { id: move.id }, withMoves(plans[slot], plans[slot].moves.map(item => item.id === move.id ? move : item)), move.id),
  };
}
