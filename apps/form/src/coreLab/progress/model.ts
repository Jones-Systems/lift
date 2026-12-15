import { KG_PER_LB, plural, weekStart } from '../../features/training/model';
import { rangeSince, TREND_LIMIT, type RangeId } from '../../features/training/progressModel';
import type { Entry, Move, Profile, Session } from '../contract';
import { liftedKg } from '../demoStore';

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

/** Weight moved across these workouts, in kg. Body-weight sets add nothing. */
export const lifted = (workouts: readonly Saved[]) => workouts.reduce((sum, workout) => sum + liftedKg(workout), 0);

/** The set with the most added weight; more reps break a tie. */
export function heaviestSet(entries: readonly Entry[]) {
  return entries.reduce<Entry | undefined>((best, entry) =>
    entry.kg > 0 && (!best || entry.kg > best.kg || (entry.kg === best.kg && entry.reps > best.reps)) ? entry : best, undefined);
}

/**
 * Weight moved by calendar period. Month and year follow the local calendar,
 * so the first workout of a month starts a new total.
 */
export function ledger(workouts: readonly Saved[], now: Date) {
  const month = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  const year = new Date(now.getFullYear(), 0, 1).getTime();
  let last: Saved | undefined;
  let first: Saved | undefined;
  for (const workout of workouts) {
    if (!last || workout.savedAt > last.savedAt) last = workout;
    if (!first || workout.savedAt < first.savedAt) first = workout;
  }
  return {
    all: lifted(workouts),
    year: lifted(workouts.filter(workout => workout.savedAt >= year)),
    month: lifted(workouts.filter(workout => workout.savedAt >= month)),
    last, lastKg: last ? liftedKg(last) : 0, first,
  };
}

export type TopSet = { at: number; kg: number; reps: number; name: string };

/** Each workout's heaviest set, oldest first, limited to the most recent points a trend draws. */
export function heaviestTrend(workouts: readonly Saved[]): TopSet[] {
  return workouts.flatMap(workout => {
    const top = heaviestSet(workout.entries);
    if (!top) return [];
    const name = workout.plan.moves.find(move => move.id === top.moveId)?.name ?? 'Movement';
    return [{ at: workout.savedAt, kg: top.kg, reps: top.reps, name }];
  }).sort((a, b) => a.at - b.at).slice(-TREND_LIMIT);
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
  // Totals across many workouts read in hours and minutes.
  if (minutes >= 60) return [`${Math.floor(minutes / 60)} hr`, minutes % 60 ? `${minutes % 60} min` : ''].filter(Boolean).join(' ');
  const rest = Math.floor(seconds % 60);
  return [minutes ? `${minutes} min` : '', rest || !minutes ? `${rest} sec` : ''].filter(Boolean).join(' ');
}

// Weights print the way the workout shows them, to the nearest half unit, so a
// converted 5 kg reads 11 lb, never 11.02 lb. A finer step is used only when two
// different saved weights would otherwise print the same or a weight would print as 0.
const PARTS_PER_UNIT = [2, 10, 100, 1000]; // halves, then tenths, hundredths and thousandths
export function weightLabels(choices: Series[], unit: Profile['unit']) {
  const weights = [...new Set(choices.map(item => item.kg))];
  const amount = (kg: number) => unit === 'kg' ? kg : kg / KG_PER_LB;
  const parts = PARTS_PER_UNIT.find(per => {
    const printed = weights.map(kg => Math.round(amount(kg) * per));
    return new Set(printed).size === weights.length && printed.every((value, i) => value > 0 || weights[i] === 0);
  }) ?? PARTS_PER_UNIT.at(-1)!;
  return (kg: number, weighted = false) => kg === 0 ? (weighted ? 'No added weight' : 'Body weight') :
    `${(Math.round(amount(kg) * parts) / parts).toLocaleString('en-US', { maximumFractionDigits: 3 })} ${unit}`;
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
