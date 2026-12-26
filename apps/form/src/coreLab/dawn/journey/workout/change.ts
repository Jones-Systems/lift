import { displayLoad, kgFromDisplay } from '../../../../features/training/model';
import type { Move, Profile, Session } from '../../../contract';
import { targetsOf, withMoves, withTargets, type Target } from '../model';

// Changes to the workout that is under way. Logged sets are never touched: a movement that already has
// some keeps exactly those, and only the sets still to come change. That keeps the order that saving checks.

const logged = (session: Session, moveId: string) => session.entries.filter(entry => entry.moveId === moveId).length;

function rebuild(session: Session, moveId: string, change: (move: Move, done: number) => Move[]): Session {
  const { pending: _draft, ...record } = session;
  const moves = session.plan.moves.flatMap(move => move.id === moveId ? change(move, logged(session, moveId)) : [move]);
  return { ...record, plan: withMoves(session.plan, moves) };
}

/** Ends a movement at the sets already logged. Nothing is left of it when none were. */
const cut = (move: Move, done: number): Move[] => done ? [withTargets(move, targetsOf(move).slice(0, done))] : [];

export const swapMove = (session: Session, moveId: string, to: Move) =>
  rebuild(session, moveId, (move, done) => [...cut(move, done), withTargets(to, targetsOf(to).slice(0, Math.max(1, move.sets - done)))]);

export const skipMove = (session: Session, moveId: string) => rebuild(session, moveId, cut);

/** Skipping needs something left to show for the workout: another movement, or a set already logged. */
export const canSkip = (session: Session, moveId: string) =>
  session.entries.length > 0 || session.plan.moves.some(move => move.id !== moveId);

export const retarget = (session: Session, moveId: string, ease: (target: Target) => Target) =>
  rebuild(session, moveId, (move, done) => [withTargets(move, targetsOf(move).map((target, i) => i < done ? target : ease(target)))]);

/** One dumbbell size down: 5 lb, or 2 kg. */
export function lighter(target: Target, unit: Profile['unit']): Target {
  const less = Math.max(0, displayLoad(target.kg, unit) - (unit === 'lb' ? 5 : 2));
  return { ...target, kg: kgFromDisplay(less, unit) };
}
export const fewer = (target: Target): Target => ({ ...target, reps: Math.max(1, target.reps - 2) });
