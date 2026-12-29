import { DAY, dayStart, shortDate, weekStart, type PaceSession } from './model';
import { liftedIn, minutesIn } from './progressData';

export type Show = 'all' | 'workouts' | 'snacks';
export type Week = { from: number; title: string; items: PaceSession[]; minutes: number; lifted: number; workouts: number };

/** Saved work in weeks, newest first. Weeks with nothing in them are left out. Each total is the sum of what its rows show, without the ones in `out`. */
export function weeksOf(history: readonly PaceSession[], show: Show, now: number, unit: 'lb' | 'kg', out: readonly string[] = []): Week[] {
  const weeks = new Map<number, PaceSession[]>();
  for (const item of history) {
    if (show !== 'all' && !!item.snack !== (show === 'snacks')) continue;
    const from = weekStart(item.savedAt);
    weeks.set(from, [...weeks.get(from) ?? [], item]);
  }
  return [...weeks].sort(([a], [b]) => b - a).map(([from, items]) => {
    const counted = items.filter(item => !out.includes(item.id));
    const ago = Math.round((weekStart(now) - from) / (7 * DAY));
    return {
      from, items, title: ago === 0 ? 'This week' : ago === 1 ? 'Last week' : `${shortDate(from)} to ${shortDate(dayStart(from, 6))}`,
      minutes: minutesIn(counted), lifted: counted.reduce((sum, item) => sum + liftedIn(item, unit), 0),
      workouts: counted.filter(item => !item.snack).length,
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
