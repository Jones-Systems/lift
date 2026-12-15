import type { Schedule, ScheduleChange, ScheduleDay, ScheduleTime, ScheduleWeekday } from '../../api/domain';
import { civil, monday, shift, weekday } from '../dates';
import type { Session, Setup } from '../port';

export function calendar(setup: Setup, history: Session[], changes: ScheduleChange[], today = civil(),
  times: Record<string, ScheduleTime> = {}): Schedule {
  const template = setup.days.map(day => ({ weekday: day as ScheduleWeekday, planId: 'sample-plan' }));
  const name = setup.minutes === 5 ? 'Quick block' : 'Full body';
  const start = shift(monday(today), -14);
  const days = new Map<string, ScheduleDay>();
  // Calendar operations use civil dates, never elapsed hours or the current UTC day.
  for (let n = 0; n < 56; n++) {
    const date = shift(start, n);
    if (setup.days.includes(weekday(date))) {
      days.set(date, { date, planId: 'sample-plan', planName: name, status: 'planned' });
    }
  }
  for (const change of changes) {
    const from = days.get(change.fromDate);
    if (change.kind === 'shift') {
      for (const d of [...days.values()].filter(d => d.date >= change.fromDate && d.status === 'planned').sort((a, b) => b.date.localeCompare(a.date))) {
        days.delete(d.date);
        const date = shift(d.date, change.days);
        days.set(date, { ...d, date, movedFrom: d.date, changeId: change.id });
      }
      continue;
    }
    if (!from || from.status !== 'planned') continue;
    if (change.kind === 'skip') {
      days.set(change.fromDate, { ...from, status: 'skipped', changeId: change.id });
      continue;
    }
    const existing = days.get(change.toDate);
    if (existing?.status === 'planned' && !change.onConflict) continue;
    days.delete(from.date);
    if (existing?.status === 'planned') {
      if (change.onConflict === 'shift') {
        // Match the schedule service: the occupied date and all later
        // planned workouts move one day. Traverse backwards to avoid overwriting.
        const later = [...days.values()].filter(d => d.date >= change.toDate && d.status === 'planned');
        for (const item of later.sort((a, b) => b.date.localeCompare(a.date))) {
          days.delete(item.date);
          const date = shift(item.date, 1);
          days.set(date, { ...item, date, movedFrom: item.date, changeId: change.id });
        }
      } else {
        days.set(from.date, { ...existing, date: from.date, movedFrom: existing.date, changeId: change.id });
      }
    }
    // Each move sets its own time of day; an earlier move's time never carries over.
    const { time: _earlier, ...moved } = from;
    const time = times[change.id];
    days.set(change.toDate, { ...moved, date: change.toDate, movedFrom: from.date, changeId: change.id,
      ...(time && time.kind !== 'any' ? { time } : {}) });
  }
  for (const completed of history) {
    if (!completed.completedAt || completed.sets.length === 0) continue;
    const date = civil(completed.completedAt);
    if (date < start || date > today) continue;
    days.set(date, { ...days.get(date), date, planId: completed.routine.id, planName: completed.routine.name, status: 'done' });
  }
  return {
    revision: changes.length + 1, derived: true, zone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
    today, template, changes, days: [...days.values()].sort((a, b) => a.date.localeCompare(b.date)),
  };
}
