import type { Move, Plan, Profile } from '../../../contract';
import { withMoves, type Slot } from '../model';
import { useDawn } from '../state';

type Step = { slot: Slot; text: string; before: Plan; /** Whether the workout already held changes of its own. */ had: boolean; after?: Plan; profile: Profile };

// The last few changes, newest last, kept across screens like the line that offers Undo. A step counts only while its
// workout is still exactly what the step left behind, so a change made anywhere else ends the chain by itself.
let steps: Step[] = [];
const most = 6;

/** Changes to a workout that can be taken back one at a time. */
export function useSteps() {
  const { plans, setPlan, resetPlan, edited, profile, tell, hush } = useDawn();
  const latest = () => {
    const last = steps.at(-1);
    const holds = last && last.profile === profile && (last.after ? plans[last.slot] === last.after : !edited(last.slot));
    return holds ? last : undefined;
  };
  const offer = (step: Step) => tell(step.text, () => {
    if (step.had) setPlan(step.slot, step.before); else resetPlan(step.slot);
    steps = steps.filter(item => item !== step);
    const earlier = steps.at(-1);
    // The line is cleared right after this runs, so the change before it is offered a moment later.
    if (earlier) void Promise.resolve().then(() => offer(earlier));
  });
  const take = (slot: Slot, text: string, after?: Plan) => {
    const step: Step = { slot, text, before: plans[slot], had: edited(slot), after, profile };
    steps = [...(latest() ? steps : []), step].slice(-most);
    if (after) setPlan(slot, after); else resetPlan(slot);
    offer(step);
  };
  return {
    /** Writes other exercises, or another order, and offers the way back. */
    change: (slot: Slot, moves: Move[], text: string) => take(slot, text, withMoves(plans[slot], moves)),
    reset: (slot: Slot) => take(slot, 'Workout reset to the original plan.'),
    /** Writes one exercise's sets. Earlier changes can still be taken back, and keep these new numbers. */
    adjust(slot: Slot, move: Move) {
      const put = (plan: Plan) => withMoves(plan, plan.moves.map(item => item.id === move.id ? move : item));
      const after = put(plans[slot]);
      if (latest()) {
        let next = after;
        [...steps].reverse().filter(step => step.slot === slot).forEach(step => {
          step.after = next;
          step.before = next = put(step.before);
          step.had = true;
        });
      } else hush();
      setPlan(slot, after);
    },
  };
}
