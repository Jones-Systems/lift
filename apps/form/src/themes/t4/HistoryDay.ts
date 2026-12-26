// What really happened on a day, always read from the history and never from the plan. Today, Plan and History share it.
import { DAYS, entriesOn, entryFor, shortDate, workoutOn, type Day, type Entry, type SetPlan, type State, type Workout } from '../t3t4-core/model';

const YEAR = new Date(DAYS[0].ms).getUTCFullYear();
/** "Wed, Oct 7", with the year when it is not this one. */
export function dated(ms: number): string {
  const year = new Date(ms).getUTCFullYear();
  return `${shortDate(ms)}${year === YEAR ? '' : `, ${year}`}`;
}

export type DayLog = {
  workout?: Workout;
  /** The saved entry for this day's workout, even when it was done on another day. */
  entry?: Entry;
  /** An exercise snack done on the day. */
  snack?: Entry;
  /** Any workout was done on the day itself. */
  moved: boolean;
};
export function logOf(state: State, day: Day): DayLog {
  const workout = workoutOn(state, day.id);
  const here = entriesOn(state.history, day.ms);
  const own = here.find((entry) => entry.kind === 'workout');
  return { workout, entry: (workout && entryFor(state.history, workout.id)) ?? (day.past ? own : undefined), snack: here.find((entry) => entry.kind === 'snack'), moved: !!own };
}
/** The sets really done for each of the workout's exercises; empty where there were none. */
export function setsIn(entry: Entry, workout: Workout): SetPlan[][] {
  const left = [...(entry.did ?? [])];
  return workout.items.map((row) => { const at = left.findIndex((one) => one.exerciseId === row.exerciseId); return at < 0 ? [] : left.splice(at, 1)[0].sets; });
}
/** How many exercises along the way the person got, counting to the last one they did. */
export const reached = (sets: readonly SetPlan[][]): number => sets.reduce((far, row, i) => (row.length ? i + 1 : far), 0);

/** A stretch of days to open History at, instead of a single entry. */
export const spanFocus = (from: number, to: number, title: string): string => `span:${from}:${to}:${title}`;
export function readSpan(focus: string | null): { from: number; to: number; title: string } | null {
  const [kind, from, to, ...title] = (focus ?? '').split(':');
  return kind === 'span' ? { from: Number(from), to: Number(to), title: title.join(':') } : null;
}
