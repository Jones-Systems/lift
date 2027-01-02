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
  unavailable: 'Your week isn’t available yet. Check back after the next update.',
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
  pickDay: 'Pick a different day or time',
  time: 'Time',
  anyTime: 'Any time',
  exactTime: 'Exact time',
  saveTime: 'Save time',
  timeSaved: (plan: string, time: string) => `${plan} time updated. ${time}.`,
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
  weeklyNote: 'Days before this keep the plan they have. Sessions you added or moved one at a time stay, and skipped days stay skipped. Sessions pushed back or moved in a date range can change.',
  weeklyChanged: (now: string) => `Your weekly schedule changed since you opened this. It’s now ${now}.`,
  weeklyReview: 'Show the current schedule',
  weekChanged: 'Your week changed since you opened this. Your edits are still here. Check them before you save.',
  weekReview: 'Keep editing',
  weeklyStarting: (week: string, day: string) => `${week}, starting ${day}`,
  archivedDays: (days: readonly string[]) => days.length === 1 ? `The plan for ${days[0]} isn’t available anymore, so that day is off.`
    : `The plans for ${days.join(' and ')} aren’t available anymore, so those days are off.`,
  currentPlan: 'Current plan',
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
  schedule_update_required: 'Update the app to make this change.',
  schedule_session_ambiguous: 'That day has more than one session. Pick the session to change.',
  schedule_session_finished: 'You’ve already done a session on that day, so it stays there.',
  schedule_session_started: 'You’ve started a session on that day, so it stays there.',
  put_back_conflict: 'That session was started, done or changed since, so it stays as it is.',
  schedule_undo_not_latest: 'Something changed after that, so it can’t be undone. Make a new change instead.',
  schedule_session_limit: 'There are too many sessions around that day. Remove one first.',
  schedule_weekly_limit: 'Too many weekly changes are waiting to start. Pick an earlier start date.',
  schedule_change_limit: 'Your week has too many one-off changes. Change your weekly schedule instead.',
  schedule_change_not_found: 'That change was already undone.',
  schedule_move_too_far: 'Pick a day within the next two months.',
  schedule_add_too_far: 'Pick a day within the next year.',
  schedule_date_too_far: 'Pick a day within the next year.',
  schedule_effective_too_far: 'Pick a start date within the next year.',
  plan_archived: 'That plan isn’t available anymore.',
  unknown_schedule_plan: 'That plan isn’t available anymore.',
  shift_overflow: YW.overflowServer,
});
/** Schedule wording for a refusal; anything else keeps the app's shared error copy. */
export const failureText = (error: unknown, shared: (error: unknown) => string): string =>
  (error instanceof ApiError && Object.hasOwn(FAILURE, error.code) ? FAILURE[error.code] : null) ?? shared(error);

/** An API from before this screen refuses the full answer it asks for. */
export const notAvailable = (error: unknown): boolean =>
  error instanceof ApiError && (error.status === 404 || (error.status === 422 && error.code === 'invalid_request'));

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

export type DayAction = { kind: 'move'; toDate: CivilDate } | { kind: 'putBack'; changeId: string };
/** How this session can be put back: a skip restored, or a moved session returned to its own day. */
export function putBackFor(view: Schedule, day: ScheduleDay): DayAction | null {
  const change = view.changes.find(entry => entry.id === day.changeId);
  if (day.status === 'skipped') return change?.kind === 'skip' ? { kind: 'putBack', changeId: change.id } : null;
  return day.movedFrom && day.movedFrom >= view.today ? { kind: 'move', toDate: day.movedFrom } : null;
}

/** The change that added this extra session. Its id names it wherever the session was moved since. */
export const addedBy = (day: ScheduleDay): string | null => day.added && day.sessionId?.startsWith('a:') ? day.sessionId.slice(2) : null;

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
/** The weekly schedule in one line, with its plans, for comparing it with an open draft. */
export const weeklyNow = (view: Schedule, name: (planId: string) => string): string => {
  const week = WEEKDAYS.flatMap(day => { const entry = view.template.find(item => item.weekday === day.value); return entry ? [`${day.short} ${name(entry.planId)}`] : []; }).join(', ')
    || YW.noDays.toLowerCase();
  return view.effectiveFrom && view.effectiveFrom > view.today ? YW.weeklyStarting(week, short(view.effectiveFrom)) : week;
};
export const short = (date: CivilDate) => formatDay(date, 'short');

export type WeekTarget = { date: string; sessionId: string; planId: string; revision: number };

export function requestedSession(view: Schedule, target: WeekTarget) {
  if (view.revision !== target.revision || target.date < view.today) return;
  return view.days.find(day => day.sessionId === target.sessionId && day.planId === target.planId &&
    day.date === target.date && day.status === 'planned');
}

/** After a reload (including a lost receipt), only a move still present on the server can offer Undo.
 * The server also checks for later template edits and workouts started since the read. */
export function latestMove(view: Schedule) {
  const last = view.changes.at(-1);
  if (last?.kind !== 'move' || !last.sessionId || last.fromDate < view.today || last.toDate < view.today) return;
  const day = view.days.find(row => row.sessionId === last.sessionId && row.date === last.toDate && row.changeId === last.id);
  if (!day || day.status !== 'planned' || view.days.some(row => row.changeId === last.id && row.status === 'done')) return;
  return { kind: 'info' as const, text: YW.moved(day.planName, short(day.date)), undo: { changeId: last.id, revision: view.revision } };
}
