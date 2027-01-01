// Plain sentences for these screens, to read and to hear. What is said out loud is the same advice, joined up the way a person talks.
import { nameOf, perSide, sayLoad } from '../../core/facts';
import type { SetGoal } from '../../core/types';
import { pairOf } from '../workout/moves';

type Units = 'lb' | 'kg';
export const times = (n: number) => (n === 1 ? '1 time' : `${n} times`);
/** "10 times", "8 times on each side", "For 30 seconds" */
export const amountOf = (set: SetGoal, id: string) => `${set.secs !== undefined ? `For ${set.secs} seconds` : times(set.reps ?? 0)}${perSide(id) ? ' on each side' : ''}`;
/** "25 lb", "20 lb in each hand", or nothing for body weight. */
export const weightOf = (set: SetGoal, id: string, units: Units) => { const said = sayLoad(set, id, units); return said && pairOf(id) ? said.replace(/ each$/, ' in each hand') : said; };
/** "10 times with 25 lb" */
export const doThis = (set: SetGoal, id: string, units: Units) => [amountOf(set, id), weightOf(set, id, units)].filter(Boolean).join(' with ');
const aloud = (words: string) => words.replace(/\blb\b/g, 'pounds').replace(/\bkg\b/g, 'kilograms');
const small = (words: string) => `${words.charAt(0).toLowerCase()}${words.slice(1)}`, JOIN = ['First, ', 'Then ', 'Also, '];

export const sayWorkout = (name: string, minutes: number, count: number) => [`Today is ${small(name)}.`, `It takes about ${minutes} minutes, and there ${count === 1 ? 'is 1 exercise' : `are ${count} exercises`}.`, 'When you’re ready, tap Start.'];
export const saySetAloud = (id: string, set: SetGoal, n: number, of: number, cues: readonly string[], units: Units, more: readonly string[] = []) => [
  n === 1 ? `Okay, this one is the ${small(nameOf(id))}.` : `This is set ${n} of ${of}.`, aloud(`${set.secs !== undefined ? 'Hold it' : 'Do it'} ${small(doThis(set, id, units))}.`), ...more,
  ...cues.map((x, i) => `${JOIN[Math.min(i, JOIN.length - 1)]}${small(x)}`), 'When you finish, tap Done.',
];
export const sayRestAloud = (next: string, set: SetGoal, id: string, units: Units) => ['That set is saved. Take a rest.', `Next is ${small(next)}.`, aloud(`Do it ${small(doThis(set, id, units))}.`), 'Tap Start when you feel ready.'];
