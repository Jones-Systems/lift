import type { Entry, Profile, Session } from '../contract';
import type { Guard, Offer } from './coachWords';
import { edit, type PaceMove, type PacePlan } from './model';

/** What an open workout remembers about exercises that were skipped and changes that can be undone, in the shape the workout keeps. A change without a plan is a corrected set. */
type Skip = { id: string; name: string; at: number; part: boolean };
type Change = { words: string; plan?: PacePlan; skipped?: readonly Skip[]; count?: number; value?: Entry; rest?: number };
type Held = Session & { skipped?: readonly Skip[]; changes?: readonly Change[] };

const doneOf = (entries: readonly Entry[], id: string) => entries.filter(entry => entry.moveId === id).length;
const some = (moves: PaceMove[]) => moves.filter(move => move.targets.length).map(move => ({ ...move, sets: move.targets.length }));

/** The part of a workout that is still to come, after the logged sets. */
export function leftOf(plan: PacePlan, entries: readonly Entry[]): PacePlan {
  const moves = some(plan.moves.map(move => ({ ...move, targets: move.targets.slice(doneOf(entries, move.id)) })));
  return { ...plan, moves, total: moves.reduce((sum, move) => sum + move.sets, 0) };
}

/** The open workout with an offer made to the sets still to come. Logged sets stay exactly as they are. */
export function changeRest(session: Session, offer: Offer, guard: Guard): PacePlan {
  const plan = session.plan as PacePlan;
  const kept = some(plan.moves.map(move => ({ ...move, targets: move.targets.slice(0, doneOf(session.entries, move.id)) })));
  const left = leftOf(plan, session.entries);
  if (!left.moves.length) return plan;
  const next = (offer.rest ?? offer.make)(left, { ...guard, taken: kept.map(move => move.id) });
  if (next === left) return plan;
  // The exercise someone is halfway through goes on as one exercise.
  const moves = [
    ...kept.map(move => ({ ...move, targets: [...move.targets, ...next.moves.find(item => item.id === move.id)?.targets ?? []] })),
    ...next.moves.filter(move => !kept.some(item => item.id === move.id)),
  ];
  // Setting nothing on the first set adds up the totals again.
  const whole = edit.set({ ...plan, moves }, moves[0].id, 0, {});
  return whole.total === plan.total ? { ...whole, minutes: plan.minutes } : whole;
}

/** Where a skipped exercise stood, once the exercises around it have changed. */
function moved(skips: readonly Skip[], before: PacePlan, after: PacePlan): Skip[] {
  const place = (id?: string) => after.moves.findIndex(move => move.id === id);
  return skips.map(skip => {
    if (skip.at >= before.moves.length) return { ...skip, at: after.moves.length };
    const same = place(before.moves[skip.at].id);
    return { ...skip, at: same >= 0 ? same : place(before.moves[skip.at - 1]?.id) + 1 };
  });
}

/** Puts a changed plan under the open workout. The workout then says what changed in its own line, with its own Undo. */
export function replan(session: Session, plan: PacePlan, words: string): Session {
  const { pending, skipped = [], changes = [], ...open } = session as Held;
  const before = open.plan as PacePlan;
  const change: Change = { words, plan: before, skipped, count: open.entries.length, value: pending?.value, rest: 0 };
  const held: Held = { ...open, plan, skipped: moved(skipped, before, plan), changes: [...changes, change] };
  return held;
}

/** Takes one changed plan back out of an open workout. Sets that were corrected since then stay corrected. */
export function putBack(session: Session, before: PacePlan, unit: Profile['unit']): Session {
  const { pending: _pending, changes = [], skipped = [], ...open } = session as Held;
  const at = changes.findLastIndex(change => change.plan === before);
  const change = changes[at];
  const value = change?.count === open.entries.length ? change.value : undefined;
  const held: Held = {
    ...open, plan: before, skipped: change?.skipped ?? moved(skipped, open.plan as PacePlan, before), changes: changes.filter((_, i) => i !== at),
    ...(value ? { pending: { count: open.entries.length, value, unit } } : {}),
  };
  return held;
}
