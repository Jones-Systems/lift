import type { Profile } from '../contract';
import { edit, moveWords, type PaceMove, type PacePlan } from './model';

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

export const sameMoves = (a: PacePlan, b: PacePlan) => JSON.stringify(a.moves) === JSON.stringify(b.moves);

/** Each difference between two versions of a workout, in a few words. */
export function changeWords(before: PacePlan, after: PacePlan, unit: Profile['unit']) {
  const [old, now] = [before.moves, after.moves];
  const inOld = (id: string) => old.find(move => move.id === id);
  const kept = (list: readonly PaceMove[], other: readonly PaceMove[]) => list.filter(move => other.some(one => one.id === move.id)).map(move => move.id).join();
  const replaced = new Set<string>();
  const words = now.flatMap((move, i) => {
    const was = inOld(move.id);
    if (!was) {
      const gone = old[i] && !now.some(other => other.id === old[i].id) ? old[i] : undefined;
      if (gone) replaced.add(gone.id);
      return [gone ? `${move.name} instead of ${gone.name.toLowerCase()}` : `${move.name} added`];
    }
    if (JSON.stringify(was.targets) === JSON.stringify(move.targets)) return [];
    const facts = moveWords(was, unit).split(' · ');
    const fresh = moveWords(move, unit).split(' · ').filter(fact => !facts.includes(fact));
    return [`${move.name} ${fresh.length ? `is now ${fresh.join(', ')}` : 'has new sets'}`];
  });
  for (const move of old) if (!replaced.has(move.id) && !now.some(other => other.id === move.id)) words.push(`${move.name} taken out`);
  if (kept(old, now) !== kept(now, old)) words.push('A new order');
  return words;
}

/** Two changes are named. Beyond that, the rest are counted. */
export const changeLine = (words: string[]) => words.length > 2 ? `${words[0]}, and ${words.length - 1} more changes` : words.join('. ');

const edits = new WeakMap<PacePlan, PacePlan>();
/** Remembers how the workout was before it was edited, so the plan can say what changed and take it back. */
export const keepEdit = (before: PacePlan, after: PacePlan) => { edits.set(after, before); };
export const editBefore = (after: PacePlan) => edits.get(after);
export const forgetEdit = (after: PacePlan) => { edits.delete(after); };
