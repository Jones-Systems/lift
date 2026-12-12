import { KG_PER_LB, plural, weekStart } from '../../features/training/model';
import { rangeSince, type RangeId } from '../../features/training/progressModel';
import type { Move, Profile, Session } from '../contract';

export type Saved = Session & { savedAt: number };
export type Point = { session: Saved; reps: number };
export type Series = { key: string; move: Move; kg: number; points: Point[] };

export function savedWorkouts(history: Session[]) {
  const seen = new Set<string>();
  return history.filter((workout): workout is Saved => {
    if (!Number.isFinite(workout.savedAt) || seen.has(workout.id)) return false;
    seen.add(workout.id);
    return true;
  });
}

export function inPeriod(workouts: Saved[], range: RangeId, now: Date) {
  const start = rangeSince(range, now);
  return start ? workouts.filter(item => item.savedAt >= start.getTime()) : workouts;
}

// The source is newest first. Each workout contributes at most one set to each
// movement and exact recorded load, even when several sets tie for most reps.
export function movementSeries(workouts: Saved[]) {
  const series = new Map<string, Series>();
  for (const session of workouts) {
    for (const { moveId, kg, reps } of session.entries) {
      const key = `${moveId}:${kg}`;
      let item = series.get(key);
      if (!item) {
        const move = session.plan.moves.find(m => m.id === moveId);
        if (!move) continue;
        item = { key, move, kg, points: [] };
        series.set(key, item);
      }
      const last = item.points.at(-1);
      if (last?.session.id === session.id) last.reps = Math.max(last.reps, reps);
      else item.points.push({ session, reps });
    }
  }
  for (const item of series.values()) item.points.reverse();
  return [...series.values()];
}

export function weekOf(workouts: Saved[], now: Date) {
  const monday = weekStart(now);
  return Array.from({ length: 7 }, (_, day) => {
    const date = new Date(monday);
    date.setDate(monday.getDate() + day);
    const end = new Date(date);
    end.setDate(date.getDate() + 1);
    const saved = workouts.filter(w => w.savedAt >= date.getTime() && w.savedAt < end.getTime());
    return { date, saved };
  });
}

export const count = (n: number, noun: string) => plural(n, noun, noun + 's');
export const partial = (workout: Saved) => workout.entries.length < workout.plan.total;
export const shortDate = (at: number | Date, year = false) =>
  new Date(at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: year ? 'numeric' : undefined });
export const time = (at: number) => new Date(at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

export function duration(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const rest = Math.floor(seconds % 60);
  return [minutes ? `${minutes} min` : '', rest || !minutes ? `${rest} sec` : ''].filter(Boolean).join(' ');
}

// Keep the editor's hundredths. Show a third digit when distinct kg entries
// would otherwise share a printed weight after unit conversion.
export function weightLabels(choices: Series[], unit: Profile['unit']) {
  const weights = [...new Set(choices.map(item => item.kg))];
  const amount = (kg: number) => unit === 'kg' ? kg : kg / KG_PER_LB;
  const printed = new Set(weights.map(kg => amount(kg).toFixed(2)));
  const digits = unit === 'kg' || printed.size < weights.length ? 3 : 2;
  return (kg: number, weighted = false) => kg === 0 ? (weighted ? 'No added weight' : 'Body weight') :
    `${amount(kg).toLocaleString('en-US', { maximumFractionDigits: digits })} ${unit}`;
}

export function comparison(points: Point[], index: number, load: string | null) {
  const current = points[index];
  const first = points[0];
  if (points.length === 1) {
    return `Repeat this movement ${load ? `at ${load}` : 'without added weight'} in another workout to compare reps.`;
  }
  if (index === 0) return `Your starting point for these ${count(points.length, 'workout')}.`;
  const earlier = new Date(first.session.savedAt);
  const later = new Date(current.session.savedAt);
  const when = earlier.toDateString() === later.toDateString()
    ? `at ${time(first.session.savedAt)}`
    : `on ${shortDate(earlier, earlier.getFullYear() !== later.getFullYear())}`;
  const change = current.reps - first.reps;
  const delta = change === 0 ? `You matched your set ${when}.` :
    `${Math.abs(change)} ${change > 0 ? 'more' : 'fewer'} than the ${first.reps} you did ${when}.`;
  return `${delta} ${load ? `Both sets at ${load}.` : 'No added weight either time.'}`;
}
