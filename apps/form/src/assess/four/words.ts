import { sayMove } from '../../whole/core/facts';
import type { PlannedMove } from '../../whole/core/types';

/** "2 sets, 6 reps" */
export const amount = (m: PlannedMove) => sayMove({ ...m, find: undefined });
/** "a, b and c" */
export const listed = (names: readonly string[]) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);
/** Said in the middle of a line: "going down stairs". */
export const part = Object.assign((words: string) => words[0].toLowerCase() + words.slice(1), { /** Where a slider is, for a screen reader. */ way: (x: number) => (x < 0.05 ? 'The start' : x > 0.95 ? 'The end' : Math.abs(x - 0.5) < 0.08 ? 'The middle' : x < 0.5 ? 'Before the middle' : 'After the middle') });
/** Why a check was left out, as a whole sentence. */
export const whyOut = (why: string) => (/^We /.test(why) ? `${why}.` : `${why}, so we left it out.`);
/** "Seven", for a number of checks. */
export const many = (n: number) => ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven'][n] ?? String(n);
