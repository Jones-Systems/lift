import { loadLabel } from '../features/training/model';
import type { Move, Profile } from './contract';

export const count = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** What the exercise is done with, so nobody has to guess: a weight in their own unit, or their own body. */
export function loadOf(move: Pick<Move, 'weighted' | 'kg'>, unit: Profile['unit']) {
  return !move.weighted ? 'Body weight' : move.kg > 0 ? loadLabel(move.kg, unit) : 'No added weight';
}
