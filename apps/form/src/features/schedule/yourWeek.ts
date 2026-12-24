// Wording and pure rules for the "Your week" screen. The server owns every rule; these only shape what is offered.
import { ApiError } from '../../api/transport';
import type { Schedule, ScheduleDay, ScheduleTemplateEntry, ScheduleWeekday } from '../../api/domain';
import { addDays, formatDay, formatRange, mondayOf, type CivilDate } from './dates';

export const YW = {
  title: 'Your week',
  thisWeek: 'This week',
  nextWeek: 'Next week',
  showLater: 'Show later weeks',
  today: 'Today',
  done: 'Done',
  skipped: 'Skipped',
  added: 'Added',
  rest: 'Rest',
  movedFrom: (day: string) => `Moved from ${day}`,
  loadFailed: 'Couldn’t load your week.',
  staleWeek: 'Showing your last loaded week.',
  tryAgain: 'Try again',
  undo: 'Undo',
  saveChanges: 'Save changes',
  unknown: 'We couldn’t confirm the change.',
  stale: 'Your week changed. Check the day and try again.',
  // One session
  reschedule: (plan: string) => `Reschedule ${plan}`,
  day: 'Day',
  moveTo: (day: string) => `Move to ${day}`,
  pickDay: 'Pick a different day',
  skip: 'Skip this session',
  takeOff: 'Remove this session',
  putBack: 'Put back',
  putBackOn: (day: string) => `Put back on ${day}`,
  skippedOn: (day: string) => `Skipped on ${day}.`,
  occupied: (day: string, plans: readonly string[]) => `${day} already has ${plans.join(' and ')}.`,
  swapDays: 'Swap days',
  swapDetail: (plans: readonly string[], day: string) => `${plans.join(' and ')} ${plans.length === 1 ? 'moves' : 'move'} to ${day}.`,
  pushBack: 'Push later sessions back a day',
  pushBackDetail: (plans: readonly string[], day: string) => `${plans.join(' and ')} ${plans.length === 1 ? 'moves' : 'move'} to ${day}, and every later session moves one day later.`,
  swapAndMove: 'Swap and move',
  pushAndMove: 'Push back and move',
  back: 'Back',
  // One extra session
  addTitle: 'Add a session',
  addNote: 'Only this day changes. Your weekly schedule stays the same.',
  plan: 'Plan',
  addAction: (day: string) => `Add to ${day}`,
  noPlans: 'Create a plan first, then add it here.',
  // A date range
  rangeTitle: 'Move sessions in a date range',
  from: 'From',
  through: 'Through',
  moveBy: 'Move later by',
  days: (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`,
  rangeAction: (n: number) => `Move ${n} ${n === 1 ? 'session' : 'sessions'}`,
  rangeEmpty: 'No sessions in these dates.',
  overflow: (until: string, sessions: readonly string[]) =>
    `${sessions.join(', ')} would land after ${until}. Choose a later end date or fewer days, or move every later session too.`,
  overflowServer: 'Some sessions would land after the end date. Choose a later end date or fewer days.',
  moveAllLater: 'Move every later session too',
  // The weekly schedule
  weekly: 'Weekly schedule',
  weeklyDays: 'Days',
  noDays: 'No days set',
  starts: 'Starts',
  startToday: 'Today',
  startNextWeek: 'Next week',
  startPick: 'Pick a date',
  startsOn: (day: string) => `Starts ${day}`,
  weeklyNote: 'Days before this keep the plan they have. Sessions you moved, skipped or added stay as you set them.',
  // Results
  moved: (plan: string, day: string) => `${plan} moved to ${day}.`,
  skippedResult: (plan: string) => `${plan} skipped.`,
  putBackResult: (plan: string) => `${plan} is back on your week.`,
  removedResult: (plan: string) => `${plan} removed.`,
  addedResult: (plan: string, day: string) => `${plan} added to ${day}.`,
  rangeResult: (n: number, days: number) => `${n} ${n === 1 ? 'session' : 'sessions'} moved ${days} ${days === 1 ? 'day' : 'days'} later.`,
  laterResult: (days: number) => `Every later session moved ${days} ${days === 1 ? 'day' : 'days'} later.`,
  weeklyResult: (day: string) => `Weekly schedule updated. It starts ${day}.`,
  weeklyTomorrow: (day: string) => `Weekly schedule updated. You’ve already trained today, so it starts ${day}.`,
  undone: 'Change undone.',
} as const;

const FAILURE: Readonly<Record<string, string>> = Object.freeze({
  stale_revision: YW.stale,
  schedule_date_in_past: 'That day has already passed. Pick today or later.',
  schedule_no_session_on_date: 'That session isn’t on this day anymore.',
  schedule_session_finished: 'You’ve already done a session on that day, so it stays there.',
  schedule_session_started: 'You’ve started a session on that day, so it stays there.',
  put_back_conflict: 'That session was started, done or changed since, so it stays as it is.',
  schedule_change_conflict: 'A later change leaves no room for that session, so this can’t be undone.',
  schedule_session_limit: 'There are too many sessions around that day. Remove one first.',
  schedule_weekly_limit: 'Too many weekly changes are waiting to start. Pick an earlier start date.',
  schedule_change_limit: 'Your week has too many one-off changes. Change your weekly schedule instead.',
  schedule_change_not_found: 'That change was already undone.',
  schedule_move_too_far: 'Pick a day within the next two months.',
  schedule_add_too_far: 'Pick a day within the next year.',
  schedule_effective_too_far: 'Pick a start date within the next year.',
  plan_archived: 'That plan isn’t available anymore.',
  unknown_schedule_plan: 'That plan isn’t available anymore.',
  shift_overflow: YW.overflowServer,
});
/** Schedule wording for a refusal; anything else keeps the app's shared error copy. */
export const failureText = (error: unknown, shared: (error: unknown) => string): string =>
  (error instanceof ApiError && Object.hasOwn(FAILURE, error.code) ? FAILURE[error.code] : null) ?? shared(error);

/** The longest read the server allows, starting a week early so it covers the schedule zone's week whatever the device zone is. */
export const readWindow = (deviceToday: CivilDate) => {
  const from = addDays(mondayOf(deviceToday), -7);
  return { from, to: addDays(from, 61) };
};
export const WEEKS_SHOWN = 2;
export const WEEKS_LOADED = 6;

export type WeekRow = { key: string; date: CivilDate; day: ScheduleDay | null; editable: boolean };
export type WeekSection = { title: string; rows: WeekRow[] };

export function weekSections(view: Schedule, weeks: number): WeekSection[] {
  const start = mondayOf(view.today);
  return Array.from({ length: weeks }, (_, week) => {
    const monday = addDays(start, week * 7), range = formatRange(monday, addDays(monday, 6));
    const name = week === 0 ? YW.thisWeek : week === 1 ? YW.nextWeek : null;
    const rows = Array.from({ length: 7 }, (_unused, offset) => addDays(monday, offset)).flatMap((date): WeekRow[] => {
      const days = view.days.filter(day => day.date === date);
      return days.length ? days.map((day, index) => ({ key: index ? `${date}-${index + 1}` : date, date, day,
        editable: date >= view.today && day.status !== 'done' })) : [{ key: date, date, day: null, editable: false }];
    });
    return { title: name ? `${name} · ${range}` : range, rows };
  });
}

export type DayAction = { kind: 'move'; toDate: CivilDate } | { kind: 'putBack' | 'remove'; changeId: string };
/** How this session can be put back: a skip restored, a one-off removed, or a moved session returned to its own day. */
export function putBackFor(view: Schedule, day: ScheduleDay): DayAction | null {
  const change = view.changes.find(entry => entry.id === day.changeId);
  if (day.status === 'skipped') return change?.kind === 'skip' ? { kind: 'putBack', changeId: change.id } : null;
  if (day.added && change?.kind === 'add') return { kind: 'remove', changeId: change.id };
  return day.movedFrom && day.movedFrom >= view.today ? { kind: 'move', toDate: day.movedFrom } : null;
}

/** Names of the sessions still planned on a day; swapping or pushing back moves all of them. */
export const plannedOn = (view: Schedule, date: CivilDate, except?: ScheduleDay): string[] =>
  view.days.filter(day => day.date === date && day.status !== 'skipped' && day !== except).map(day => day.planName);

/** Sessions a range move takes along, and the ones that would land after its end. */
export function rangePreview(view: Schedule, from: CivilDate, until: CivilDate, days: number) {
  const moving = view.days.filter(day => day.status !== 'skipped' && day.date >= from && day.date <= until);
  return { moving, overflow: moving.filter(day => addDays(day.date, days) > until) };
}

export const WEEKDAYS: readonly { value: ScheduleWeekday; short: string; long: string }[] = [
  { value: 1, short: 'Mon', long: 'Monday' }, { value: 2, short: 'Tue', long: 'Tuesday' }, { value: 3, short: 'Wed', long: 'Wednesday' },
  { value: 4, short: 'Thu', long: 'Thursday' }, { value: 5, short: 'Fri', long: 'Friday' }, { value: 6, short: 'Sat', long: 'Saturday' },
  { value: 7, short: 'Sun', long: 'Sunday' },
];
export const weeklySummary = (template: readonly ScheduleTemplateEntry[]): string =>
  WEEKDAYS.filter(day => template.some(entry => entry.weekday === day.value)).map(day => day.short).join(', ') || YW.noDays;
export const short = (date: CivilDate) => formatDay(date, 'short');
