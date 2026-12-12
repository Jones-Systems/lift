// The Reschedule sheet's state machine and view model. Pure: no React, no transport. The component drives
// the controller (`submit` / `retry`) when a transition yields `saving`, and dispatches the controller's result back.
// The champion spec §4.4 is the source; two deliberate deltas: `confirm` carries the loaded week (intentFor needs it),
// and a single-choice review (weekly: swap only) opens with that choice already selected.
import type { Schedule, ScheduleConflictChoice, ScheduleDay, ScheduleTemplateEntry, ScheduleTime, ScheduleWeekday } from '../../api/domain';
import type { ServerError } from '../training/model';
import type { AcknowledgedChange, ScheduleIntent, ScheduleResult } from './controller';
import { SC, FAILURE_COPY } from './copy';
import { addDays, formatDay, formatTime, isoWeekday, mondayOf, sameTime, type CivilDate } from './dates';
import { applyPreview, applyTemplatePreview, movedSessions, occupantOn } from './preview';
import { weekdayLong, weekdayShort } from './today';

export type RescheduleDraft = Readonly<{
  /** Frozen at open. */
  source: ScheduleDay;
  /** isoWeekday(source.movedFrom ?? source.date). */
  sourceWeekday: ScheduleWeekday;
  /** The template entry backing the session; weekly scope exists only when this is set. */
  templateEntry: ScheduleTemplateEntry | null;
  scope: 'once' | 'weekly';
  /** Once target (default source.date). */
  date: CivilDate;
  /** Weekly target (default sourceWeekday). */
  weekday: ScheduleWeekday;
  /** Default source.time ?? any. */
  time: ScheduleTime;
}>;
/** `weekly` opens the weekly schedule; `keepTime` puts the draft back on the time it started from. */
export type SheetNotice = { tone: 'info' | 'warning' | 'error'; text: string; action?: 'weekly' | 'keepTime' };
export type RescheduleState =
  | { step: 'edit'; draft: RescheduleDraft; notice: SheetNotice | null; blocked: boolean }
  | { step: 'review'; draft: RescheduleDraft; occupant: ScheduleDay; choices: readonly ScheduleConflictChoice[];
      choice: ScheduleConflictChoice | null }
  | { step: 'saving'; draft: RescheduleDraft; intent: ScheduleIntent; choice: ScheduleConflictChoice | null }
  | { step: 'unknown'; draft: RescheduleDraft; intent: ScheduleIntent; choice: ScheduleConflictChoice | null }
  | { step: 'failed'; draft: RescheduleDraft; error: ServerError; terminal: boolean }
  | { step: 'saved'; receipt: AcknowledgedChange };
export type RescheduleEvent =
  | { type: 'pickDate'; date: CivilDate } | { type: 'pickWeekday'; weekday: ScheduleWeekday }
  | { type: 'pickTime'; time: ScheduleTime } | { type: 'setScope'; scope: 'once' | 'weekly' }
  | { type: 'submit'; view: Schedule } | { type: 'skip' }
  | { type: 'choose'; choice: ScheduleConflictChoice } | { type: 'confirm'; view: Schedule } | { type: 'back' }
  | { type: 'result'; result: ScheduleResult; view: Schedule } | { type: 'retry' };

/** After one of these only Close remains: the session or its plan is gone. */
export const TERMINAL_CODES: readonly string[] = Object.freeze([
  'schedule_no_session_on_date', 'schedule_session_finished', 'plan_archived', 'unknown_schedule_plan', 'session_changed',
]);

const ANY: ScheduleTime = Object.freeze({ kind: 'any' });

export function openReschedule(view: Schedule, source: ScheduleDay): RescheduleState {
  const sourceWeekday = isoWeekday(source.movedFrom ?? source.date);
  const templateEntry = view.template.find(entry => entry.weekday === sourceWeekday && entry.planId === source.planId) ?? null;
  return { step: 'edit', notice: null, blocked: false, draft: {
    source, sourceWeekday, templateEntry, scope: 'once', date: source.date, weekday: sourceWeekday, time: source.time ?? ANY } };
}

/* ---------------- draft helpers ---------------- */

/** Weekly scope edits the template entry, so its time is compared with the entry's, not the (possibly one-day) session's. */
const timeChanged = (draft: RescheduleDraft): boolean => sameTime(draft.time,
  draft.scope === 'weekly' ? draft.templateEntry?.time : draft.source.time) === false;
const dateChanged = (draft: RescheduleDraft): boolean => draft.date !== draft.source.date;
const weekdayChanged = (draft: RescheduleDraft): boolean => draft.weekday !== draft.sourceWeekday;
export const isChanged = (draft: RescheduleDraft): boolean => draft.scope === 'weekly'
  ? weekdayChanged(draft) || timeChanged(draft) : dateChanged(draft) || timeChanged(draft);

/** Primary button label; null while the draft equals its source (the button is disabled with `Nothing to change yet`). */
export function primaryLabel(draft: RescheduleDraft): string | null {
  if (!isChanged(draft)) return null;
  const time = formatTime(draft.time) ?? SC.timeAny;
  if (draft.scope === 'weekly') {
    return weekdayChanged(draft)
      ? `Move every ${weekdayShort(draft.sourceWeekday)} to ${weekdayShort(draft.weekday)}`
      : `Change every ${weekdayShort(draft.sourceWeekday)}`;
  }
  if (dateChanged(draft)) {
    const day = formatDay(draft.date, 'weekday');
    return timeChanged(draft) ? `Move to ${day}, ${time}` : `Move to ${day}`;
  }
  return 'Change time';
}

/** The live summary under the options. */
export function summaryLine(draft: RescheduleDraft): string {
  if (!isChanged(draft)) return SC.nothingToChange;
  const plan = draft.source.planName, time = formatTime(draft.time);
  if (draft.scope === 'weekly') {
    const weekday = weekdayLong(draft.weekday);
    return weekdayChanged(draft) ? SC.summaryWeekly(plan, weekday, time) : SC.summaryWeeklyTime(plan, weekday, time ?? 'any time');
  }
  const day = formatDay(draft.date, 'short');
  return dateChanged(draft) ? SC.summaryMove(plan, day, time) : SC.summaryTime(plan, time ?? 'any time', day);
}

/** The write for the draft, or null when nothing would change. `choice` resolves a collision. */
export function intentFor(draft: RescheduleDraft, view: Schedule, choice: ScheduleConflictChoice | null): ScheduleIntent | null {
  if (!isChanged(draft)) return null;
  if (draft.scope === 'weekly') {
    if (!draft.templateEntry) return null;
    const next = applyTemplatePreview(view.template, draft.sourceWeekday, draft.weekday, timeChanged(draft) ? draft.time : undefined, choice === 'swap');
    const same = JSON.stringify(sortedTemplate(next)) === JSON.stringify(sortedTemplate(view.template));
    return same ? null : { scope: 'weekly', template: next, previous: view.template };
  }
  const from = draft.source.date;
  if (!dateChanged(draft)) return { scope: 'once', change: { kind: 'time', fromDate: from, time: draft.time } };
  return { scope: 'once', change: { kind: 'move', fromDate: from, toDate: draft.date,
    ...(timeChanged(draft) ? { time: draft.time } : {}), ...(choice ? { onConflict: choice } : {}) } };
}
const sortedTemplate = (template: readonly ScheduleTemplateEntry[]) => [...template].sort((a, b) => a.weekday - b.weekday);

/** The session already on the weekly target, as a day of the loaded week (so the review can name it). */
function weeklyOccupant(draft: RescheduleDraft, view: Schedule): ScheduleDay | null {
  if (!draft.templateEntry || !weekdayChanged(draft)) return null;
  const entry = view.template.find(item => item.weekday === draft.weekday);
  if (!entry) return null;
  const onWeekday = (day: ScheduleDay) => day.planId === entry.planId && isoWeekday(day.movedFrom ?? day.date) === entry.weekday;
  const found = view.days.find(day => onWeekday(day) && day.status !== 'skipped') ?? view.days.find(onWeekday);
  if (found) return found;
  const monday = mondayOf(view.today), date = addDays(monday, entry.weekday - 1);
  return { date: date < view.today ? addDays(date, 7) : date, planId: entry.planId,
    planName: view.days.find(day => day.planId === entry.planId)?.planName ?? 'Another session', status: 'planned' };
}

/** The collision this draft would hit in the loaded week, or null. */
export function collisionFor(draft: RescheduleDraft, view: Schedule): { occupant: ScheduleDay; choices: readonly ScheduleConflictChoice[] } | null {
  if (draft.scope === 'weekly') {
    const occupant = weeklyOccupant(draft, view);
    return occupant ? { occupant, choices: ['swap'] } : null;
  }
  if (!dateChanged(draft)) return null;
  const occupant = occupantOn(view.days, draft.date, draft.source);
  return occupant ? { occupant, choices: ['swap', 'shift'] } : null;
}

/* ---------------- failure copy ---------------- */

/** Definite server codes with fixed sheet copy (§2.5); anything else uses the caller's `fallback`. */
export function failureNotice(error: ServerError, fallback: (error: ServerError) => string): SheetNotice {
  const action = error.code === 'schedule_change_limit' ? 'weekly' as const
    : error.code === 'schedule_time_unsupported' ? 'keepTime' as const : null;
  return { tone: 'error', text: FAILURE_COPY[error.code] ?? fallback(error), ...(action ? { action } : {}) };
}

/** The time the draft started from: the weekly entry's for the weekly scope, else the session's (any time when unset). */
export function keptTime(draft: RescheduleDraft): ScheduleTime {
  return (draft.scope === 'weekly' ? draft.templateEntry?.time : draft.source.time) ?? ANY;
}

/* ---------------- the reducer ---------------- */

const edit = (draft: RescheduleDraft, notice: SheetNotice | null = null, blocked = false): RescheduleState =>
  ({ step: 'edit', draft, notice, blocked });

function applyEdit(draft: RescheduleDraft, event: RescheduleEvent): RescheduleDraft | null {
  switch (event.type) {
    case 'pickDate': return draft.scope === 'once' ? { ...draft, date: event.date } : null;
    case 'pickWeekday': return draft.scope === 'weekly' ? { ...draft, weekday: event.weekday } : null;
    case 'pickTime': return { ...draft, time: event.time };
    case 'setScope':
      if (event.scope === draft.scope || (event.scope === 'weekly' && !draft.templateEntry)) return null;
      return { ...draft, scope: event.scope };
    default: return null;
  }
}

export function reduceReschedule(state: RescheduleState, event: RescheduleEvent): RescheduleState {
  // A non-terminal failure keeps the draft: any further action starts again from the edit step.
  if (state.step === 'failed') {
    if (state.terminal || event.type === 'result' || event.type === 'retry') return state;
    return reduceReschedule(edit(state.draft), event);
  }
  switch (state.step) {
    case 'edit': {
      const { draft } = state;
      if (event.type === 'pickDate' || event.type === 'pickWeekday' || event.type === 'pickTime' || event.type === 'setScope') {
        if (state.blocked) return state;
        const next = applyEdit(draft, event);
        return next ? edit(next) : state;
      }
      if (event.type === 'skip') {
        if (state.blocked || draft.scope !== 'once') return state;
        return { step: 'saving', draft, choice: null, intent: { scope: 'once', change: { kind: 'skip', fromDate: draft.source.date } } };
      }
      if (event.type === 'submit') {
        if (state.blocked || !isChanged(draft)) return state;
        const collision = collisionFor(draft, event.view);
        if (collision) {
          return { step: 'review', draft, occupant: collision.occupant, choices: collision.choices,
            choice: collision.choices.length === 1 ? collision.choices[0] : null };
        }
        const intent = intentFor(draft, event.view, null);
        return intent ? { step: 'saving', draft, intent, choice: null } : state;
      }
      return state;
    }
    case 'review': {
      if (event.type === 'choose') return state.choices.includes(event.choice) ? { ...state, choice: event.choice } : state;
      if (event.type === 'back') return edit(state.draft);
      if (event.type === 'confirm') {
        if (state.choice === null) return state;
        const intent = intentFor(state.draft, event.view, state.choice);
        return intent ? { step: 'saving', draft: state.draft, intent, choice: state.choice } : state;
      }
      return state;
    }
    case 'saving': return event.type === 'result' ? reduceResult(state, event.result) : state;
    case 'unknown': return event.type === 'retry' ? { ...state, step: 'saving' } : state;
    default: return state;
  }
}

function reduceResult(state: Extract<RescheduleState, { step: 'saving' }>, result: ScheduleResult): RescheduleState {
  const { draft } = state;
  switch (result.status) {
    case 'saved': return { step: 'saved', receipt: result.receipt };
    case 'occupied': {
      if (!result.occupant) return edit(draft, { tone: 'info', text: SC.dayIsFree(formatDay(draft.date, 'short')) });
      return { step: 'review', draft, occupant: result.occupant, choice: null,
        choices: draft.scope === 'weekly' ? ['swap'] : ['swap', 'shift'] };
    }
    case 'stale':
      return result.sourceGone
        ? edit(draft, { tone: 'info', text: SC.sourceGone }, true)
        : edit(draft, { tone: 'info', text: SC.stale });
    case 'unknown': return { step: 'unknown', draft, intent: state.intent, choice: state.choice };
    case 'undone': return state;
    case 'failed': return { step: 'failed', draft, error: result.error, terminal: TERMINAL_CODES.includes(result.error.code) };
  }
}

/* ---------------- sheet view model ---------------- */

export type DayChip = {
  date: CivilDate; weekday: ScheduleWeekday; narrow: string; dayNumber: string;
  isPast: boolean; isCurrent: boolean; selected: boolean; occupant: ScheduleDay | null; label: string;
};
export type DayRow = { title: string; cells: DayChip[] };

/** Two Mon–Sun rows (this week, next week). Cells before today are `passed`. Reads the loaded week only. */
export function dayRows(view: Schedule, draft: RescheduleDraft): DayRow[] {
  const monday = mondayOf(view.today);
  return [SC.thisWeek, SC.nextWeek].map((title, week) => ({ title, cells: Array.from({ length: 7 }, (_, index): DayChip => {
    const date = addDays(monday, week * 7 + index);
    const isPast = date < view.today, isCurrent = date === draft.source.date, selected = date === draft.date;
    const occupant = isPast ? null : occupantOn(view.days, date, draft.source);
    const parts = [formatDay(date, 'long')];
    if (isCurrent) parts.push(SC.currentDay);
    if (isPast) parts.push(SC.passed);
    else if (occupant) parts.push(`${SC.occupiedDay}: ${occupant.planName}`);
    if (selected) parts.push('selected');
    return { date, weekday: isoWeekday(date), narrow: formatDay(date, 'narrow'), dayNumber: String(Number(date.slice(8))),
      isPast, isCurrent, selected, occupant, label: parts.join(', ') };
  }) }));
}

/** Large-text alternative: one row per selectable date, `Thu, Dec 10 · Full body B`. */
export function dayList(view: Schedule, draft: RescheduleDraft): { date: CivilDate; title: string; detail?: string; selected: boolean; current: boolean }[] {
  return dayRows(view, draft).flatMap(row => row.cells).filter(cell => !cell.isPast).map(cell => ({
    date: cell.date, title: formatDay(cell.date, 'short'), selected: cell.selected, current: cell.isCurrent,
    ...(cell.occupant ? { detail: cell.occupant.planName } : cell.isCurrent ? { detail: SC.currentDay } : {}) }));
}

export type WeekdayChip = { weekday: ScheduleWeekday; narrow: string; isCurrent: boolean; selected: boolean; occupied: boolean; label: string };
/** Weekly scope: one row of seven weekday chips, occupied where the template already has another entry. */
export function weekdayChips(view: Schedule, draft: RescheduleDraft): WeekdayChip[] {
  return ([1, 2, 3, 4, 5, 6, 7] as const).map(weekday => {
    const occupied = view.template.some(entry => entry.weekday === weekday && !(weekday === draft.sourceWeekday && entry.planId === draft.source.planId));
    const isCurrent = weekday === draft.sourceWeekday, selected = weekday === draft.weekday;
    const parts = [weekdayLong(weekday)];
    if (isCurrent) parts.push(SC.currentDay);
    if (occupied) parts.push(SC.occupiedDay);
    if (selected) parts.push('selected');
    return { weekday, narrow: weekdayLong(weekday).slice(0, 1), isCurrent, selected, occupied, label: parts.join(', ') };
  });
}

/* ---------------- time ---------------- */

export const TIME_BANDS = [
  { kind: 'any', label: SC.timeAny }, { kind: 'morning', label: SC.timeMorning },
  { kind: 'afternoon', label: SC.timeAfternoon }, { kind: 'evening', label: SC.timeEvening },
] as const;

/** The band segment to show selected: none while an exact time is set. */
export const bandOf = (time: ScheduleTime): (typeof TIME_BANDS)[number]['kind'] | null => (time.kind === 'exact' ? null : time.kind);

/** The exact time TimeField opens on: the current exact time, else a sensible clock time for the band. */
export function exactDefault(time: ScheduleTime): string {
  if (time.kind === 'exact') return time.at;
  return time.kind === 'morning' ? '07:00' : time.kind === 'afternoon' ? '12:30' : '18:00';
}

/* ---------------- review ---------------- */

export type CompareRow = { label: string; planName: string };
export type ReviewCompare = { before: CompareRow[]; after: CompareRow[]; more: boolean };
const EMPTY_COMPARE: ReviewCompare = Object.freeze({ before: [], after: [], more: false }) as ReviewCompare;

/** Before/After blocks for the collision review. Empty until a choice is made. */
export function reviewCompare(draft: RescheduleDraft, view: Schedule, choice: ScheduleConflictChoice | null): ReviewCompare {
  if (!choice) return EMPTY_COMPARE;
  const intent = intentFor(draft, view, choice);
  if (!intent) return EMPTY_COMPARE;
  if (intent.scope === 'once') {
    const moved = movedSessions(view.days, applyPreview(view.days, intent.change));
    const shown = choice === 'shift' ? moved.slice(0, 3) : moved;
    return {
      before: shown.map(entry => ({ label: formatDay(entry.from, 'short'), planName: entry.planName })),
      after: [...shown].sort((a, b) => (a.to < b.to ? -1 : a.to > b.to ? 1 : 0))
        .map(entry => ({ label: formatDay(entry.to, 'short'), planName: entry.planName })),
      more: choice === 'shift' && moved.length > shown.length,
    };
  }
  const planName = (entry: ScheduleTemplateEntry) => view.days.find(day => day.planId === entry.planId)?.planName ?? 'Session';
  const touched = (template: readonly ScheduleTemplateEntry[]) => sortedTemplate(template)
    .filter(entry => entry.weekday === draft.sourceWeekday || entry.weekday === draft.weekday)
    .map(entry => ({ label: weekdayLong(entry.weekday), planName: planName(entry) }));
  return { before: touched(view.template), after: touched(intent.template), more: false };
}
