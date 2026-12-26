import { displayLoad, kgFromDisplay } from '../../../../features/training/model';
import type { Entry, Move, Plan, Profile, Session } from '../../../contract';
import { withMoves, type Target } from '../model';

// Changes to the workout that is under way. Logged sets are never touched: a movement that already has
// some keeps exactly those, and only the sets still to come change. That keeps the order that saving checks.

export type SetState = 'done' | 'now' | 'next';
export type MoveSet = Target & { state: SetState };

const loggedOf = (entries: readonly Entry[], moveId: string) => entries.filter(entry => entry.moveId === moveId);

/**
 * Every set of a movement with the numbers Confirm will log: what was done, the set in hand, then the sets to come.
 * A plan with its own numbers for a set leads. Otherwise the latest numbers carry on, as they do when logging.
 */
export function setsOf(move: Move, entries: readonly Entry[], draft?: Entry): MoveSet[] {
  const done = loggedOf(entries, move.id);
  const hand = draft?.moveId === move.id ? draft : undefined;
  const carried: Target = hand ?? done.at(-1) ?? { reps: move.reps, kg: move.weighted ? move.kg : 0 };
  return Array.from({ length: move.sets }, (_, i) => {
    const state = i < done.length ? 'done' : hand && i === done.length ? 'now' : 'next';
    const { reps, kg } = done[i] ?? (state === 'now' ? carried : move.targets?.[i] ?? carried);
    return { state, reps, kg };
  });
}

/** Sets chosen to be left out. They never count against the person, but no page calls them done. */
const leftOut = (plan: Plan) => plan.skipped ?? [];
export const skippedOf = (plan: Plan, moveId: string) =>
  leftOut(plan).reduce((sum, item) => sum + (item.id === moveId ? item.sets : 0), 0);
/** Every set this workout set out with, so the sun keeps one ray for each. */
export const raysOf = (plan: Plan) => leftOut(plan).reduce((sum, item) => sum + item.sets, plan.total);
/** `Squat can wait for another day.`, or nothing when every set is in. */
export function waiting(plan: Plan) {
  const names = [...new Set(leftOut(plan).map(item => item.name))];
  if (!names.length) return undefined;
  const last = names.pop();
  return `${names.length ? `${names.join(', ')} and ` : ''}${last} can wait for another day.`;
}

function rebuild(session: Session, moveId: string, change: (move: Move, done: number) => Move[]): Session {
  const { pending: _draft, ...record } = session;
  const moves = session.plan.moves.flatMap(move => move.id === moveId ? change(move, loggedOf(session.entries, moveId).length) : [move]);
  return { ...record, plan: withMoves(session.plan, moves) };
}

/** Ends a movement at the sets already logged. Nothing is left of it when none were. */
const cut = (move: Move, done: number): Move[] => done ? [{ ...move, sets: done, targets: move.targets?.slice(0, done) }] : [];

export const swapMove = (session: Session, moveId: string, to: Move) =>
  rebuild(session, moveId, (move, done) => [...cut(move, done), { ...to, sets: Math.max(1, move.sets - done) }]);

export function skipMove(session: Session, move: Move): Session {
  const short = rebuild(session, move.id, cut);
  const sets = session.plan.total - short.plan.total;
  return { ...short, plan: { ...short.plan, skipped: [...leftOut(session.plan), { id: move.id, name: move.name, sets }] } };
}

/** Skipping needs something left to show for the workout: another movement, or a set already logged. */
export const canSkip = (session: Session, moveId: string) =>
  session.entries.length > 0 || session.plan.moves.some(move => move.id !== moveId);

/** Eases every set still to come, starting from the numbers it would have had. */
export function retarget(session: Session, moveId: string, draft: Entry, ease: (target: Target) => Target): Session {
  const targets = (move: Move) => setsOf(move, session.entries, draft)
    .map(({ state, reps, kg }) => state === 'done' ? { reps, kg } : ease({ reps, kg }));
  return rebuild(session, moveId, move => [{ ...move, targets: targets(move) }]);
}

/** One dumbbell size down: 5 lb, or 2 kg. */
export function lighter(target: Target, unit: Profile['unit']): Target {
  const less = Math.max(0, displayLoad(target.kg, unit) - (unit === 'lb' ? 5 : 2));
  return { ...target, kg: kgFromDisplay(less, unit) };
}
export const fewer = (target: Target): Target => ({ ...target, reps: Math.max(1, target.reps - 2) });
