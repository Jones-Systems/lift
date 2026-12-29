// How sets are said in words, the same way everywhere on the Workout page.
import type { Block } from '../model';

export const amountWords = (reps: string, kg: number | null) => (kg === null ? `${reps}, bodyweight` : `${reps}, ${kg}\u00a0kg`);

/** "4 sets of 8, 16 kg", or every number when they differ. */
export function blockWords(block: Block) {
  const [one] = block.sets;
  const even = block.sets.every((set) => set.reps === one.reps && set.kg === one.kg && set.move === one.move);
  return even ? amountWords(`${block.sets.length} ${block.sets.length === 1 ? 'set' : 'sets'} of ${one.reps}`, one.kg)
    : `${block.sets.length} sets, ${block.sets.map((set) => set.reps).join(', ')} reps`;
}
export const thousands = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
