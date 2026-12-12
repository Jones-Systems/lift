// Today, the week strip, the Plan tab and change summaries, all derived from the server schedule.
// Framework free. Today resolves from `/v1/schedule` (`today` in the schedule zone), never from plan recency, except
// the labelled `fallback` when the schedule is unavailable.
import type { Plan, Preferences, Schedule, ScheduleDay, ScheduleTemplateEntry, WorkoutSession } from '../../api/domain';
import type { Remote, ServerError } from '../training/model';
import type { AcknowledgedChange, ScheduleIntent } from './controller';
import { addDays, formatDay, formatRange, formatTime, isoWeekday, mondayOf, type CivilDate } from './dates';
import type { movedSessions } from './preview';
import { SC } from './copy';

/** The error a host without a schedule controller reports, so Today shows its labelled fallback and no error line. */
export const SCHEDULE_UNSUPPORTED: ServerError = Object.freeze({
  status: 0, code: 'schedule_unsupported', message: 'Schedule unavailable here.', effectUnknown: false,
});
export const isScheduleUnsupported = (error: ServerError): boolean => error.code === SCHEDULE_UNSUPPORTED.code;

export type TodayCard =
  | { kind: 'loading' }
  | { kind: 'active'; session: WorkoutSession }
  | { kind: 'scheduled'; day: ScheduleDay; plan: Plan | null; next: ScheduleDay | null }
  | { kind: 'done'; day: ScheduleDay; next: ScheduleDay | null }
  | { kind: 'skipped'; day: ScheduleDay; restorable: boolean; next: ScheduleDay | null }
  | { kind: 'rest'; next: ScheduleDay | null; templateEmpty: boolean }
  | { kind: 'noPlan' }
  /** A completed account with no plans at all (v3 only; see `withFirstPlan`): Build my plan, or make your own. */
  | { kind: 'firstPlan' }
  | { kind: 'fallback'; plan: Plan; error: ServerError | null }
  /** A day other than today, selected in the strip. Past days are read only. */
  | { kind: 'preview'; date: CivilDate; day: ScheduleDay | null; plan: Plan | null; isPast: boolean; reschedulable: boolean };

/** Exact times first (earliest first), then morning < afternoon < evening, then any time or none. */
const timeOrder = (day: ScheduleDay): [number, string] => {
  const time = day.time;
  if (time?.kind === 'exact') return [0, time.at];
  return [time?.kind === 'morning' ? 1 : time?.kind === 'afternoon' ? 2 : time?.kind === 'evening' ? 3 : 4, ''];
};
function sortByTime(days: readonly ScheduleDay[]): ScheduleDay[] {
  return days.map((day, index) => ({ day, index, order: timeOrder(day) }))
    .sort((a, b) => a.order[0] - b.order[0] || a.order[1].localeCompare(b.order[1]) || a.index - b.index)
    .map(entry => entry.day);
}
/** The one day that represents a date: planned first, then done, then skipped; ties by time of day. */
export function primaryDay(days: readonly ScheduleDay[], date: CivilDate): ScheduleDay | null {
  const onDate = sortByTime(days.filter(day => day.date === date));
  return onDate.find(day => day.status === 'planned') ?? onDate.find(day => day.status === 'done')
    ?? onDate.find(day => day.status === 'skipped') ?? null;
}
const nextPlanned = (view: Schedule): ScheduleDay | null =>
  view.days.find(day => day.date > view.today && day.status === 'planned') ?? null;

export function resolveToday(input: {
  view: Remote<Schedule>; legacyPlans: readonly Plan[]; activePlan: Plan | null; active: WorkoutSession | null;
}): TodayCard {
  const { view, legacyPlans, activePlan, active } = input;
  if (active) return { kind: 'active', session: active };
  if (view.status === 'loading') return { kind: 'loading' };
  if (view.status === 'error') {
    return activePlan ? { kind: 'fallback', plan: activePlan, error: isScheduleUnsupported(view.error) ? null : view.error } : { kind: 'noPlan' };
  }
  const schedule = view.value, next = nextPlanned(schedule);
  const todays = sortByTime(schedule.days.filter(day => day.date === schedule.today));
  const planned = todays.find(day => day.status === 'planned');
  if (planned) return { kind: 'scheduled', day: planned, plan: legacyPlans.find(plan => plan.id === planned.planId) ?? null, next };
  const done = todays.find(day => day.status === 'done');
  if (done) return { kind: 'done', day: done, next };
  const skipped = todays.find(day => day.status === 'skipped');
  if (skipped) {
    const last = schedule.changes[schedule.changes.length - 1];
    return { kind: 'skipped', day: skipped, restorable: last?.kind === 'skip' && last.id === skipped.changeId, next };
  }
  if (legacyPlans.length === 0 && schedule.template.length === 0) return { kind: 'noPlan' };
  return { kind: 'rest', next, templateEmpty: schedule.template.length === 0 };
}

/**
 * The overlay for an account that has no plans at all. An active workout always wins; every other state (including
 * loading, no plan and the labelled fallback) reads "Your first plan isn't built yet." while the overlay is on.
 * `resolveToday`'s own order is not changed.
 */
export function withFirstPlan(card: TodayCard, firstPlan: boolean): TodayCard {
  return firstPlan && card.kind !== 'active' ? { kind: 'firstPlan' } : card;
}

/** The card for a date other than today. Planned future days can be rescheduled; past days are read only. */
export function dayPreview(view: Schedule, date: CivilDate, legacyPlans: readonly Plan[]): TodayCard {
  const day = primaryDay(view.days, date), isPast = date < view.today;
  return { kind: 'preview', date, day, isPast, plan: day ? legacyPlans.find(plan => plan.id === day.planId) ?? null : null,
    reschedulable: day?.status === 'planned' && !isPast };
}

/* ---------------- week strip ---------------- */

export type StripCell = {
  date: CivilDate; narrow: string; dayNumber: string; isToday: boolean; isPast: boolean;
  marker: 'planned' | 'done' | 'skipped' | 'none'; moved: boolean; day: ScheduleDay | null; label: string;
};

/** Spoken label: `Wednesday, December 9, today, Full body A, planned, evening` / `…, done` / `…, rest day` / `…, moved from Wednesday`. */
export function cellLabel(date: CivilDate, today: CivilDate, day: ScheduleDay | null): string {
  const parts = [formatDay(date, 'long')];
  if (date === today) parts.push('today');
  if (!day) { parts.push('rest day'); return parts.join(', '); }
  parts.push(day.planName);
  if (day.status === 'done') parts.push('done');
  else if (day.status === 'skipped') parts.push('skipped');
  else parts.push(day.movedFrom ? `moved from ${formatDay(day.movedFrom, 'weekdayLong')}` : 'planned');
  const time = formatTime(day.time);
  if (time && day.status === 'planned') parts.push(time.toLowerCase());
  return parts.join(', ');
}

export function weekStrip(view: Schedule): StripCell[] {
  const monday = mondayOf(view.today);
  return Array.from({ length: 7 }, (_, index) => {
    const date = addDays(monday, index), day = primaryDay(view.days, date);
    return { date, narrow: formatDay(date, 'narrow'), dayNumber: String(Number(date.slice(8))), isToday: date === view.today,
      isPast: date < view.today, marker: day ? day.status : 'none', moved: !!day?.movedFrom, day,
      label: cellLabel(date, view.today, day) };
  });
}

/** "1 of 3 done": sessions in the week of today that are done, out of those that are done or planned (skipped ones do not count). */
export function weekProgress(view: Schedule): { done: number; total: number } {
  const monday = mondayOf(view.today), sunday = addDays(monday, 6);
  const week = view.days.filter(day => day.date >= monday && day.date <= sunday && day.status !== 'skipped');
  return { done: week.filter(day => day.status === 'done').length, total: week.length };
}

/** The strip's content as plain text for Large text, where the strip itself is not drawn: `Mon ✓ · Wed • · Fri •`. */
export function compactWeek(cells: readonly StripCell[]): { text: string; label: string } {
  const sessions = cells.filter(cell => cell.marker !== 'none');
  const glyph = (cell: StripCell) => (cell.marker === 'done' ? '✓' : cell.marker === 'skipped' ? '○' : '•');
  return { text: sessions.map(cell => `${formatDay(cell.date, 'weekday')} ${glyph(cell)}`).join(' · '),
    label: sessions.map(cell => cell.label).join('. ') };
}

/* ---------------- plan tab ---------------- */

export type WeekRow = { date: CivilDate; day: ScheduleDay | null; isToday: boolean; isPast: boolean; reschedulable: boolean };
export type WeekSection = { title: string; range: string; rows: WeekRow[] };

export function weekSections(view: Schedule): [WeekSection, WeekSection] {
  const build = (title: string, monday: CivilDate): WeekSection => {
    const rows: WeekRow[] = [];
    for (let index = 0; index < 7; index++) {
      const date = addDays(monday, index);
      const onDate = sortByTime(view.days.filter(day => day.date === date));
      const row = (day: ScheduleDay | null): WeekRow => ({ date, day, isToday: date === view.today, isPast: date < view.today,
        reschedulable: day?.status === 'planned' && date >= view.today });
      if (onDate.length === 0) rows.push(row(null)); else for (const day of onDate) rows.push(row(day));
    }
    return { title, range: formatRange(monday, addDays(monday, 6)), rows };
  };
  const monday = mondayOf(view.today);
  return [build(SC.thisWeek, monday), build(SC.nextWeek, addDays(monday, 7))];
}

const WEEKDAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
export const weekdayShort = (weekday: number): string => WEEKDAY_SHORT[weekday - 1] ?? '';
const WEEKDAY_LONG = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;
export const weekdayLong = (weekday: number): string => WEEKDAY_LONG[weekday - 1] ?? '';

export function weekdaySummary(template: readonly ScheduleTemplateEntry[]): string {
  if (template.length === 0) return 'No days set';
  return [...template].sort((a, b) => a.weekday - b.weekday).map(entry => weekdayShort(entry.weekday)).join(', ');
}

/** The Settings schedule row: the loaded week when it is ready, otherwise the saved preference. */
export function scheduleRowValue(view: Remote<Schedule>, prefs: Pick<Preferences, 'trainingDaysPerWeek' | 'sessionMinutes'>): string {
  return view.status === 'ready'
    ? `${weekdaySummary(view.value.template)} · ${prefs.sessionMinutes} min`
    : `${prefs.trainingDaysPerWeek} days · ${prefs.sessionMinutes} min`;
}

/* ---------------- result summaries ---------------- */

export type ChangeSummary = { title: string; body?: string; undone: string };

const dayLabel = (date: CivilDate) => formatDay(date, 'short');

/** Toast copy for a change the server acknowledged (§2.6). `view` is the week before the change. */
export function describeChange(view: Schedule, intent: ScheduleIntent, moved: ReturnType<typeof movedSessions>): ChangeSummary {
  if (intent.scope === 'weekly') {
    return { title: SC.weeklyUpdated, body: weekdaySummary(intent.template), undone: SC.weeklyRestored };
  }
  const change = intent.change;
  const source = view.days.find(day => day.date === change.fromDate && day.status !== 'skipped')
    ?? view.days.find(day => day.date === change.fromDate);
  const planName = source?.planName ?? 'Session';
  if (change.kind === 'skip') {
    return { title: `Skipped ${dayLabel(change.fromDate)}`, body: planName, undone: `${planName} is back on ${dayLabel(change.fromDate)}` };
  }
  if (change.kind === 'time') {
    const label = formatTime(change.time) ?? 'any time';
    return { title: label === 'any time' ? 'Changed to any time' : `Changed to ${label}`,
      body: `${planName} · ${dayLabel(change.fromDate)}`, undone: SC.timeUndone };
  }
  if (change.kind === 'shift') {
    return { title: `Moved from ${dayLabel(change.fromDate)}`, body: SC.pushBackDetail(planName, dayLabel(addDays(change.fromDate, change.days))),
      undone: `Back on ${dayLabel(change.fromDate)}` };
  }
  const undone = `Back on ${dayLabel(change.fromDate)}`;
  if (change.onConflict === 'swap') {
    const other = moved.find(entry => entry.from === change.toDate);
    return { title: `Swapped ${formatDay(change.fromDate, 'weekday')} and ${formatDay(change.toDate, 'weekday')}`,
      body: `${planName} on ${formatDay(change.toDate, 'weekday')}${other ? ` · ${other.planName} on ${formatDay(change.fromDate, 'weekday')}` : ''}`, undone };
  }
  if (change.onConflict === 'shift') {
    return { title: `Moved to ${dayLabel(change.toDate)}`, body: 'Later sessions moved one day later.', undone };
  }
  if (change.toDate === view.today) return { title: SC.movedToday, body: planName, undone };
  const time = formatTime(change.time);
  return { title: `Moved to ${dayLabel(change.toDate)}`, body: time ? `${planName} · ${time}` : planName, undone };
}

/** Weekday word for a civil date; used for the Every {weekday} labels. */
export const weekdayOfDate = (date: CivilDate): string => weekdayLong(isoWeekday(date));

/**
 * Undo receipt for a skip that is still the latest change, so Today's Restore reuses the controller's undo.
 * Null when the skip is no longer the latest (Undo would reverse something else).
 */
export function restoreReceipt(view: Schedule, day: ScheduleDay): AcknowledgedChange | null {
  const last = view.changes[view.changes.length - 1];
  if (!last || last.kind !== 'skip' || last.id !== day.changeId) return null;
  return { kind: 'change', revision: view.revision, change: last, summary: describeChange(view, { scope: 'once', change: last }, []) };
}
