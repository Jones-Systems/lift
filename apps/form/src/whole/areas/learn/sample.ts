// The made-up person's goals, check-ins, camera checks and body weight. Nothing here is real.
import { addDays, TODAY } from '../../core/dates';
import type { Kept } from './data';

const ago = (days: number) => addDays(TODAY, -days);
export const learnSample: Kept = {
  where: { chair: 'effort', box: 'effort', stairs: 'effort', shelf: 'easy', socks: 'not', bag: 'easy', door: 'easy', bin: 'effort', floor: 'not' }, own: [],
  goals: ['chair', 'box', 'socks'], began: { chair: { date: ago(56), place: 'not' }, box: { date: ago(42), place: 'effort' }, socks: { date: ago(8), place: 'not' }, shelf: { date: ago(56), place: 'effort' } }, reached: [{ id: 'shelf', date: ago(20) }],
  every: 14, read: [],
  felt: [
    { id: 'f8', of: 'goblet-squat', date: ago(7), feel: 'easier', words: 'Heels stayed down the whole time.' },
    { id: 'f7', of: 'chair', date: ago(14), feel: 'easier', place: 'effort', words: 'No hands, but slow.', clip: 6 },
    { id: 'f6', of: 'box', date: ago(14), feel: 'same', place: 'effort', words: 'Fine once I bent my knees.' },
    { id: 'f5', of: 'shelf', date: ago(20), feel: 'easier', place: 'easy', words: 'Did it without thinking.' },
    { id: 'f4', of: 'chair', date: ago(28), feel: 'same', place: 'effort', words: 'Still pushed off with one hand.' },
    { id: 'f3', of: 'box', date: ago(28), feel: 'harder', place: 'effort', words: 'Stiff after a long drive.' },
    { id: 'f2', of: 'goblet-squat', date: ago(35), feel: 'same', words: 'Knees wanted to drift in.' },
    { id: 'f1', of: 'chair', date: ago(42), feel: 'easier', place: 'effort', words: 'Needed both armrests.', clip: 5 },
  ],
  checks: [
    { id: 'c5', move: 'goblet-squat', date: ago(7), reps: 10, good: [10, 8, 9] }, { id: 'c4', move: 'goblet-squat', date: ago(28), reps: 10, good: [9, 7, 9] }, { id: 'c3', move: 'goblet-squat', date: ago(56), reps: 10, good: [8, 4, 8] },
    { id: 'c2', move: 'dumbbell-hinge', date: ago(14), reps: 10, good: [8, 7, 9] }, { id: 'c1', move: 'dumbbell-hinge', date: ago(42), reps: 10, good: [7, 8, 6] },
  ],
  weights: [172, 171.5, 171.8, 170.9, 170.6, 171, 169.8, 169.5, 169.9, 168.8, 168.4, 168].map((lb, i) => ({ date: ago((11 - i) * 7 + 1), lb })).reverse(),
};
