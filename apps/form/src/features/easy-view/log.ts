// Eight invented workouts behind Progress and History in Big view: Open Mat's own four weeks, with a weight for every set so
// each total on screen can be added up from the sets under it. Measures and words follow the Progress charts work: weight
// lifted is reps x weight, counted once per hand for a pair of dumbbells, and a body weight set is never shown as zero.
import { fixtures } from '../../variants/a/generatedfixtures';
import { MOVES, type Confirmed } from '../../variants/a/model';

export type LogSet = { reps: number; kg: number };
export type LogMove = { id: string; name: string; each: boolean; sets: readonly LogSet[] };
export type Workout = { id: string; weekday: string; date: string; week: number; minutes: number; moves: readonly LogMove[] };
export type Measure = 'workouts' | 'weight' | 'minutes';
export const MEASURES: readonly Measure[] = ['workouts', 'weight', 'minutes'];

/** Loads for each movement, oldest workout first; the last of each is Open Mat's fixture load. */
const LOADS: Record<string, readonly number[]> = {
  squat: [8, 8, 10, 10, 10, 12, 12, 12], press: [6, 6, 6, 6, 8, 8, 8, 8], row: [8, 8, 8, 10, 10, 10, 10, 10], hinge: [10, 10, 12, 12, 12, 12, 14, 14], calf: [0, 0, 0, 0, 0, 0, 0, 0],
};
const WEEKDAY: Record<string, string> = { Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday', Sat: 'Saturday', Sun: 'Sunday' };
const splitDay = (day: string) => { const [weekday, date] = day.split(', '); return { weekday: WEEKDAY[weekday] ?? weekday, date }; };

/** Newest first. */
export const WORKOUTS: readonly Workout[] = fixtures.history.map((record, index, all) => ({
  id: record.id, ...splitDay(record.day), week: record.week, minutes: record.min,
  moves: MOVES.map((move) => ({
    id: move.id, name: move.name, each: move.each,
    sets: Array.from({ length: move.full }, () => ({ reps: move.defReps, kg: LOADS[move.id][all.length - 1 - index] })),
  })),
}));

/** The workout just logged, in the same shape, so saving it changes every chart by exactly its own sets. */
export function workoutFrom(confirmed: readonly Confirmed[], minutes: number): Workout {
  const moves = MOVES.map((move, index) => ({
    id: move.id, name: move.name, each: move.each, sets: confirmed.filter((set) => set.move === index).map(({ reps, kg }) => ({ reps, kg })),
  })).filter((move) => move.sets.length);
  return { id: 'today', weekday: 'Wednesday', date: 'Oct 7', week: fixtures.thisWeek, minutes, moves };
}

export const setCount = (workout: Workout) => workout.moves.reduce((sum, move) => sum + move.sets.length, 0);
export const liftedIn = (workout: Workout) =>
  workout.moves.reduce((sum, move) => sum + move.sets.reduce((own, set) => own + set.reps * set.kg * (move.each ? 2 : 1), 0), 0);
export const amountOf = (workout: Workout, measure: Measure) => (measure === 'workouts' ? 1 : measure === 'weight' ? liftedIn(workout) : workout.minutes);

export type Week = { label: string; name: string; amount: number; now: boolean };
/** One column per week, and a total that is exactly their sum. */
export function weeksOf(log: readonly Workout[], measure: Measure): { weeks: Week[]; total: number } {
  const weeks = fixtures.weeks.map((start, week) => {
    const now = week === fixtures.thisWeek;
    const amount = log.filter((workout) => workout.week === week).reduce((sum, workout) => sum + amountOf(workout, measure), 0);
    return { label: now ? 'Now' : week === 0 || start.slice(0, 3) !== fixtures.weeks[week - 1].slice(0, 3) ? start : start.slice(4), name: now ? 'This week' : `Week of ${start}`, amount, now };
  });
  return { weeks, total: weeks.reduce((sum, week) => sum + week.amount, 0) };
}

const MINUTES = 60;
export const commas = (value: number) => String(Math.round(value)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
export const plural = (count: number, one: string) => `${commas(count)} ${one}${count === 1 ? '' : 's'}`;
export const timeText = (minutes: number) => (minutes < MINUTES ? `${minutes} min` : `${Math.floor(minutes / MINUTES)} h${minutes % MINUTES ? ` ${minutes % MINUTES} min` : ''}`);
export const loadText = (kg: number, each: boolean) => (kg === 0 ? 'Body weight' : `${kg} kg${each ? ' each hand' : ''}`);

/** The one sentence each chart answers, big number first. */
export const MEASURE_TEXT: Record<Measure, { short: string; icon: 'dumbbell' | 'clock-3' | 'calendar-days'; number: (total: number) => string; words: string; columns: string }> = {
  workouts: { short: 'Workouts', icon: 'calendar-days', number: (total) => commas(total), words: 'workouts in 4 weeks', columns: 'One stone is one workout' },
  weight: { short: 'Weight', icon: 'dumbbell', number: (total) => commas(total), words: 'kg lifted in 4 weeks', columns: 'Kilograms each week' },
  minutes: { short: 'Time', icon: 'clock-3', number: timeText, words: 'of moving in 4 weeks', columns: 'Minutes each week' },
};
