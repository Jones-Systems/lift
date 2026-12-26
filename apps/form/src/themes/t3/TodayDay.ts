// What one day holds, read the same way by every screen: what was really done first, then what is still planned.
import { DAYS, entriesOn, entryFor, TODAY, weekdayOf, workoutOn, type Day, type Entry, type State, type Workout } from '../t3t4-core/model';

export type DayStory = {
  /** The planned workout, while it is still to do. */ open?: Workout;
  /** Workouts to show as done here: those saved on this day, or this day's own workout when it was done early. */ made: Entry[];
  /** Exercise snacks recorded on this day. */ snacks: Entry[];
};
export function dayStory(state: State, day: Day): DayStory {
  const entries = entriesOn(state.history, day.ms);
  const planned = workoutOn(state, day.id);
  const saved = planned && entryFor(state.history, planned.id);
  const made = entries.filter((entry) => entry.kind === 'workout');
  return { open: planned && !saved && !day.past ? planned : undefined, made: made.length ? made : saved ? [saved] : [], snacks: entries.filter((entry) => entry.kind === 'snack') };
}
/** "Done today", "Done on Monday", or "Done early, on Wednesday" for a workout moved forward. */
export function doneLine(entry: Entry, day: Day): string {
  if (entry.ms !== day.ms) return entry.ms === TODAY ? 'Done early, today' : `Done early, on ${weekdayOf(entry.ms)}`;
  return entry.ms === TODAY ? 'Done today' : `Done on ${day.weekday}`;
}
/** Your workouts since Monday, for your place in the group. */
export const madeThisWeek = (state: State): number => state.history.filter((entry) => entry.kind === 'workout' && entry.ms >= DAYS[0].ms).length;
/** Keeps "push-up" in one piece at the end of a line. */
export const whole = (name: string): string => name.replace(/-/g, '\u2011');
