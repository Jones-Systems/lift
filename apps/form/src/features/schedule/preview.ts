// Client port of the server's single-change resolution (services/api/src/schedule/resolve.ts applyChanges).
//
// The server applies changes in stored order, so appending one change equals applying it to the current
// resolution. `applyPreview` therefore needs only the already-resolved `days` of the loaded window: the picker never
// targets dates outside it. Finished workouts are recovered from the days themselves (a 'done' day is a finished
// `${date}|${planId}`), and statuses are re-derived after the change exactly as the server does, so a session that
// moves off or onto a finished date changes status the same way. Anything else the client cannot know (a finished
// workout on a date no session occupied) arrives with the next refetch. A parity test runs identical fixtures
// through both implementations.
import type { ScheduleChangeInput, ScheduleDay, ScheduleTemplateEntry, ScheduleTime, ScheduleWeekday } from '../../api/domain';
import { addDays, dayNumber, type CivilDate } from './dates';

export type PreviewDay = Pick<ScheduleDay, 'date' | 'planId' | 'planName' | 'status' | 'movedFrom' | 'time' | 'changeId'> & { key: string };

/** Stable slot identity: the date a session originates from plus its plan. Survives being moved. */
export function dayKey(day: Pick<ScheduleDay, 'date' | 'movedFrom' | 'planId'>): string {
  return `${day.movedFrom ?? day.date}|${day.planId}`;
}

/**
 * First day on `date` whose status is not 'skipped' and which is not `except`. Done days count, as on the server
 * (`plannedOn`): a finished session still occupies its date.
 */
export function occupantOn(days: readonly ScheduleDay[], date: CivilDate, except?: ScheduleDay): ScheduleDay | null {
  const skip = except ? dayKey(except) : null;
  return days.find(day => day.date === date && day.status !== 'skipped' && dayKey(day) !== skip) ?? null;
}

type Slot = {
  date: CivilDate; origin: CivilDate; planId: string; planName: string; skipped: boolean;
  time?: ScheduleTime; changeId?: string; index: number;
};

const toSlot = (day: ScheduleDay, index: number): Slot => ({
  date: day.date, origin: day.movedFrom ?? day.date, planId: day.planId, planName: day.planName,
  skipped: day.status === 'skipped', index,
  ...(day.time !== undefined ? { time: day.time } : {}),
  ...(day.changeId !== undefined ? { changeId: day.changeId } : {}),
});

/**
 * Applies ONE new change to the resolved days of the loaded window. `changeId` (known once the server acknowledged the
 * change) is stamped on exactly the sessions the server stamps, so a later 'restorable' check needs no refetch.
 * With `bounds` (the window that was fetched) sessions pushed past either end are dropped, as the server's read does;
 * without it they are kept so a review can still name them.
 */
export function applyPreview(days: readonly ScheduleDay[], change: ScheduleChangeInput, changeId?: string,
  bounds?: { from: CivilDate; to: CivilDate }): PreviewDay[] {
  const slots = days.map(toSlot);
  const finished = new Set(days.filter(day => day.status === 'done').map(day => `${day.date}|${day.planId}`));
  const stamp = (slot: Slot) => { if (changeId !== undefined) slot.changeId = changeId; };
  // Sessions keep their original order on a date, like the server's slot order (generation order = origin order).
  const plannedAt = (date: CivilDate, except?: Slot) => slots
    .filter(slot => slot !== except && !slot.skipped && slot.date === date)
    .sort((a, b) => dayNumber(a.origin) - dayNumber(b.origin) || a.index - b.index)[0];

  const finish = (): PreviewDay[] => slots
    .filter(slot => !bounds || (slot.date >= bounds.from && slot.date <= bounds.to))
    .sort((a, b) => dayNumber(a.date) - dayNumber(b.date) || dayNumber(a.origin) - dayNumber(b.origin) || a.index - b.index)
    .map((slot): PreviewDay => {
      const status = finished.has(`${slot.date}|${slot.planId}`) ? 'done' : slot.skipped ? 'skipped' : 'planned';
      return { date: slot.date, planId: slot.planId, planName: slot.planName, status,
        ...(slot.origin !== slot.date ? { movedFrom: slot.origin } : {}),
        ...(slot.time ? { time: slot.time } : {}), ...(slot.changeId ? { changeId: slot.changeId } : {}),
        key: `${slot.origin}|${slot.planId}` };
    });

  if (change.kind === 'shift') {
    const from = dayNumber(change.fromDate);
    for (const slot of slots) if (!slot.skipped && dayNumber(slot.date) >= from) { slot.date = addDays(slot.date, change.days); stamp(slot); }
    return finish();
  }
  const source = plannedAt(change.fromDate);
  if (!source) return finish();
  if (change.kind === 'skip') { source.skipped = true; stamp(source); return finish(); }
  if (change.kind === 'time') { source.time = change.time; stamp(source); return finish(); }
  const to = change.toDate;
  if (plannedAt(to, source)) {
    if (change.onConflict === 'swap') {
      for (const slot of slots) if (slot !== source && !slot.skipped && slot.date === to) { slot.date = change.fromDate; stamp(slot); }
    } else if (change.onConflict === 'shift') {
      const target = dayNumber(to);
      for (const slot of slots) if (slot !== source && !slot.skipped && dayNumber(slot.date) >= target) { slot.date = addDays(slot.date, 1); stamp(slot); }
    }
  }
  source.date = to;
  stamp(source);
  if (change.time) source.time = change.time;
  return finish();
}

/** Sessions whose date differs between two resolutions, matched by slot identity, in date order. */
export function movedSessions(before: readonly ScheduleDay[], after: readonly PreviewDay[]):
  { planName: string; from: CivilDate; to: CivilDate }[] {
  const next = new Map(after.map(day => [day.key, day]));
  const moved: { planName: string; from: CivilDate; to: CivilDate }[] = [];
  for (const day of before) {
    const match = next.get(dayKey(day));
    if (match && match.date !== day.date) moved.push({ planName: day.planName, from: day.date, to: match.date });
  }
  return moved.sort((a, b) => dayNumber(a.from) - dayNumber(b.from));
}

/** Weekly scope: move the weekday entry (swapping with an occupant when asked), optionally changing its time. */
export function applyTemplatePreview(template: readonly ScheduleTemplateEntry[], from: ScheduleWeekday, to: ScheduleWeekday,
  time: ScheduleTime | undefined, swap: boolean): ScheduleTemplateEntry[] {
  const entries = [...template];
  const source = entries.find(entry => entry.weekday === from);
  if (!source) return entries.sort((a, b) => a.weekday - b.weekday);
  const moved: ScheduleTemplateEntry = { ...source, weekday: to, ...(time ? { time } : {}) };
  if (from === to) return entries.map(entry => (entry === source ? moved : entry)).sort((a, b) => a.weekday - b.weekday);
  const occupant = entries.find(entry => entry.weekday === to);
  // One session per weekday: an occupied target without a swap leaves the template unchanged.
  if (occupant && !swap) return entries.sort((a, b) => a.weekday - b.weekday);
  const next = entries.filter(entry => entry !== source && entry !== occupant);
  next.push(moved);
  if (occupant) next.push({ ...occupant, weekday: from });
  return next.sort((a, b) => a.weekday - b.weekday);
}
