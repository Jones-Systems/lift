import { edit, type PaceMove, type PacePlan } from './model';

/** The same plan with these exercises in it, with its sets, minutes and colours counted again. */
export const withMoves = (plan: PacePlan, moves: PaceMove[]): PacePlan => edit.set({ ...plan, moves }, '', 0, {});

/** Puts one exercise back in place of the one that took over from it, and leaves every other change alone. */
export const putBack = (plan: PacePlan, id: string, before: PaceMove) =>
  withMoves(plan, plan.moves.map(move => move.id === id ? before : move));

/** Returns a removed exercise to the place it had, or as close to it as the plan allows now. */
export const restore = (plan: PacePlan, move: PaceMove, at: number) =>
  withMoves(plan, [...plan.moves.slice(0, at), move, ...plan.moves.slice(at)]);

/** Takes out one set, whichever it is. The last one stays. */
export const dropSet = (plan: PacePlan, id: string, index: number) =>
  withMoves(plan, plan.moves.map(move => move.id === id && move.targets.length > 1 ? { ...move, targets: move.targets.filter((_, i) => i !== index) } : move));

export const setTargets = (plan: PacePlan, id: string, targets: PaceMove['targets']) =>
  withMoves(plan, plan.moves.map(move => move.id === id ? { ...move, targets } : move));
