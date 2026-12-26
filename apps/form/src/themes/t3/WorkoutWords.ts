// What the workout says about a set: plain facts first, compared with last time or with the set before it.
import { exerciseOf, loadText, plural, repsText, type Exercise, type SetPlan } from '../t3t4-core/model';

/** The name as people say it: "Floor press", not "Dumbbell floor press". */
export function plainName(exerciseId: string): string {
  const name = exerciseOf(exerciseId).name.replace(/^(Dumbbell|Standing|Forearm) /, '');
  return name[0].toUpperCase() + name.slice(1);
}
/** The same name in the middle of a sentence: "floor press", "Romanian deadlift". */
export function innerName(exerciseId: string): string {
  const name = plainName(exerciseId);
  return name.startsWith('Romanian') ? name : name[0].toLowerCase() + name.slice(1);
}
/** "10 reps at 12 kg", "12 reps, bodyweight" or "30 seconds". */
export function amountOf(exercise: Exercise, set: SetPlan): string {
  if (exercise.timed) return repsText(exercise, set.reps);
  return `${repsText(exercise, set.reps)}${set.kg > 0 ? ` at ${loadText(exercise, set.kg)}` : ', bodyweight'}`;
}
/** A set just logged beside the best one last time. Doing less is simply stated, never pointed at. */
export function besideLastTime(exercise: Exercise, set: SetPlan, before: SetPlan | null): string {
  if (!before || set.kg < before.kg) return `${amountOf(exercise, set)}.`;
  if (set.kg > before.kg) return `${loadText(exercise, set.kg)}, up ${set.kg - before.kg} from last time.`;
  if (set.reps > before.reps) return exercise.timed ? `${repsText(exercise, set.reps)}, ${set.reps - before.reps} longer than last time.` : `${repsText(exercise, set.reps)}, ${set.reps - before.reps} more than last time.`;
  return set.reps === before.reps ? `${set.kg > 0 ? loadText(exercise, set.kg) : repsText(exercise, set.reps)}, the same as last time.` : `${amountOf(exercise, set)}.`;
}
/** How the next set differs from the one just done. */
export function besideThisSet(exercise: Exercise, next: SetPlan, now: SetPlan): string {
  const how = next.kg !== now.kg ? (next.kg > now.kg ? 'a little heavier' : 'a little lighter') : next.reps === now.reps ? 'the same as before' : next.reps > now.reps ? 'a few more' : 'a few less';
  return next.kg !== now.kg ? `${loadText(exercise, next.kg)}, ${how}` : `${repsText(exercise, next.reps)}, ${how}`;
}
/** "34 minutes", never "0 minutes". */
export const minutesText = (seconds: number): string => plural(Math.max(1, Math.round(seconds / 60)), 'minute');
