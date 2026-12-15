import type { WorkoutSession } from '../../../api/domain';
import { formatNumber, isConfirmed, plural, startedTime, weekLabel } from '../../../features/training/model';

const VISIBLE_WORKOUTS = 5;
type Point = { id: string; startedAt: string; active: boolean; value: number };
type Series = { exerciseId: string; kg: number; points: Point[] };

// Compare the most reps in one confirmed set at the same recorded load. Display
// rounding can make two distinct loads look identical, so group before conversion.
export function highlight(sessions: readonly WorkoutSession[]) {
  const series = new Map<string, Series>();
  const workouts: Point[] = [];
  const seen = new Set<string>();
  const ordered = sessions.filter(s => Number.isFinite(Date.parse(s.startedAt)))
    .sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt));
  for (const session of ordered) {
    if (seen.has(session.id)) continue;
    seen.add(session.id);
    const point = { id: session.id, startedAt: session.startedAt, active: session.status === 'active' };
    const exercise = new Map(session.occurrences.map(o => [o.id, o.exerciseId]));
    let sets = 0;
    for (const set of session.sets) {
      if (!isConfirmed(set)) continue;
      sets++;
      const exerciseId = exercise.get(set.occurrenceId);
      if (!exerciseId) continue;
      const key = `${exerciseId}:${set.weightKg}`;
      let item = series.get(key);
      if (!item) {
        item = { exerciseId, kg: set.weightKg, points: [] };
        series.set(key, item);
      }
      const last = item.points.at(-1);
      if (last?.id === session.id) last.value = Math.max(last.value, set.reps);
      else if (item.points.length < VISIBLE_WORKOUTS) item.points.push({ ...point, value: set.reps });
    }
    if (sets && workouts.length < VISIBLE_WORKOUTS) workouts.push({ ...point, value: sets });
  }

  // Prefer the most recent repeat regardless of direction. With unrelated
  // workouts, show confirmed sets per workout instead of comparing unlike sets.
  if (!workouts.length) return null;
  const choices = [...series.values()];
  const movement = workouts.length === 1 ? choices[0] : choices.find(choice => choice.points.length > 1);
  const points = (movement?.points ?? workouts).reverse();
  const noun = movement ? 'rep' : 'set';
  const labels = pointDates(points);
  const latest = points[points.length - 1];
  const previous = points.at(-2);
  const when = labels[labels.length - 1];
  const earlier = labels.at(-2);
  const count = (value: number) => plural(value, noun, noun + 's');
  let insight: string;
  if (!previous || when === earlier || latest.active || previous.active) {
    insight = `You logged ${count(latest.value)}${movement ? ' in one set' : ''} on ${when}.`;
  } else if (latest.value === previous.value) {
    insight = `${count(latest.value)} on both ${earlier} and ${when}.`;
  } else {
    const change = Math.abs(latest.value - previous.value);
    const direction = latest.value > previous.value ? 'more' : 'fewer';
    insight = `${formatNumber(change)} ${direction} ${noun}${change === 1 ? '' : 's'} on ${when} than on ${earlier}.`;
  }
  return { movement, points, labels, insight, count };
}

function pointDates(points: Point[]) {
  const dates = points.map(p => new Date(p.startedAt));
  const years = new Set(dates.map(d => d.getFullYear())).size > 1;
  return dates.map((d, i) => {
    const date = years ? `${weekLabel(d)}, ${d.getFullYear()}` : weekLabel(d);
    const sameDay = dates.some((other, j) => j !== i && other.toDateString() === d.toDateString());
    return sameDay ? `${date} at ${startedTime(points[i].startedAt)}` : date;
  });
}
