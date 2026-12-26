import { liftedKg } from '../demoStore';
import { DAY, dayStart, shortDate, weekStart, type PaceSession } from './model';

export type Show = 'all' | 'workouts' | 'snacks';
export type Week = { from: number; title: string; items: PaceSession[]; minutes: number; kg: number; workouts: number };

/** Saved work in weeks, newest first. Weeks with nothing in them are left out. */
export function weeksOf(history: readonly PaceSession[], show: Show, now: number): Week[] {
  const weeks = new Map<number, PaceSession[]>();
  for (const item of history) {
    if (show !== 'all' && !!item.snack !== (show === 'snacks')) continue;
    const from = weekStart(item.savedAt);
    weeks.set(from, [...weeks.get(from) ?? [], item]);
  }
  return [...weeks].sort(([a], [b]) => b - a).map(([from, items]) => {
    const ago = Math.round((weekStart(now) - from) / (7 * DAY));
    return {
      from, items, title: ago === 0 ? 'This week' : ago === 1 ? 'Last week' : `${shortDate(from)} to ${shortDate(dayStart(from, 6))}`,
      minutes: Math.round(items.reduce((sum, item) => sum + item.seconds, 0) / 60), kg: items.reduce((sum, item) => sum + liftedKg(item), 0),
      workouts: items.filter(item => !item.snack).length,
    };
  });
}

/** Sets of one workout, gathered by exercise in the order they were done. */
export function setsByMove(item: PaceSession) {
  const groups: { id: string; name: string; sets: PaceSession['entries'] }[] = [];
  for (const entry of item.entries) {
    const known = groups.find(group => group.id === entry.moveId);
    if (known) known.sets.push(entry);
    else groups.push({ id: entry.moveId, name: item.plan.moves.find(move => move.id === entry.moveId)?.name ?? 'Exercise', sets: [entry] });
  }
  return groups;
}
