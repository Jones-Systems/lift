import { assertCivilDate } from '../activity/calendar.js';
import type { ScheduleChange, ScheduleDay, ScheduleTime, TemplateEntry } from './schemas.js';

/**
 * Pure resolution: template plus ordered changes plus finished workouts into days.
 *
 * Dates are civil dates in the document zone; this module never sees an instant. Every change is
 * applied in stored order, so removing the latest change yields exactly the previous resolution.
 * A change whose source session no longer exists (an earlier change was undone, or its plan was
 * archived) has no effect rather than failing the read.
 */
export type ResolvePlan = Readonly<{ name: string }>;
export type ResolveInput = Readonly<{
  template: readonly TemplateEntry[];
  changes: readonly ScheduleChange[];
  /** Active (non-archived) plans by id. Template entries for other plans are dropped. */
  plans: ReadonlyMap<string, ResolvePlan>;
  /** `${date}|${planId}` for each finished workout, by its civil completion date. */
  finished: ReadonlySet<string>;
  from: string;
  to: string;
}>;
type Slot = { origin: number; date: number; planId: string; skipped: boolean; time?: ScheduleTime; changeId?: string; added?: true };

const msPerDay = 86_400_000;
export function dayNumber(date: string): number {
  assertCivilDate(date);
  return Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10))) / msPerDay;
}
export function civilFromDay(day: number): string {
  return new Date(day * msPerDay).toISOString().slice(0, 10);
}
/** ISO weekday, Monday 1 to Sunday 7; day 0 (1970-01-01) was a Thursday. */
export function weekdayOf(day: number): number { return ((day % 7) + 7 + 3) % 7 + 1; }

/** The furthest any one session can travel, so generation covers every session that can enter the window. */
function reach(changes: readonly ScheduleChange[]): number {
  let total = 0;
  for (const change of changes) {
    if (change.kind === 'shift') total += change.days;
    else if (change.kind === 'move') total += Math.abs(dayNumber(change.toDate) - dayNumber(change.fromDate)) + 1;
    else if (change.kind === 'add') total += 1;
  }
  return total;
}

export function applyChanges(template: readonly TemplateEntry[], changes: readonly ScheduleChange[],
  plans: ReadonlyMap<string, ResolvePlan>, first: number, last: number): Slot[] {
  const margin = reach(changes);
  const byWeekday = new Map(template.filter(entry => plans.has(entry.planId)).map(entry => [entry.weekday, entry]));
  const slots: Slot[] = [];
  for (let day = first - margin; day <= last + margin; day++) {
    const entry = byWeekday.get(weekdayOf(day));
    if (entry) slots.push({ origin: day, date: day, planId: entry.planId, skipped: false, ...(entry.time ? { time: entry.time } : {}) });
  }
  const plannedAt = (day: number, except?: Slot) => slots.find(slot => slot !== except && !slot.skipped && slot.date === day);
  const shiftOnward = (day: number, except: Slot | undefined, changeId: string) => {
    for (const slot of slots) if (slot !== except && !slot.skipped && slot.date >= day) { slot.date += 1; slot.changeId = changeId; }
  };
  for (const change of changes) {
    if (change.kind === 'add') {
      // A one-off session joins resolution as its own slot, so later changes can move or skip it too.
      if (!plans.has(change.planId)) continue;
      const to = dayNumber(change.toDate);
      if (change.onConflict === 'shift' && plannedAt(to)) shiftOnward(to, undefined, change.id);
      slots.push({ origin: to, date: to, planId: change.planId, skipped: false, changeId: change.id, added: true });
      continue;
    }
    const from = dayNumber(change.fromDate);
    if (change.kind === 'shift') {
      const until = change.until === undefined ? Infinity : dayNumber(change.until);
      for (const slot of slots) if (!slot.skipped && slot.date >= from && slot.date <= until) { slot.date += change.days; slot.changeId = change.id; }
      continue;
    }
    const source = plannedAt(from);
    if (!source) continue;
    if (change.kind === 'skip') { source.skipped = true; source.changeId = change.id; continue; }
    const to = dayNumber(change.toDate);
    if (plannedAt(to, source)) {
      if (change.onConflict === 'swap') {
        for (const slot of slots) if (slot !== source && !slot.skipped && slot.date === to) { slot.date = from; slot.changeId = change.id; }
      } else if (change.onConflict === 'shift') shiftOnward(to, source, change.id);
    }
    source.date = to; source.changeId = change.id;
  }
  return slots;
}

export function resolveSchedule(input: ResolveInput): ScheduleDay[] {
  const first = dayNumber(input.from), last = dayNumber(input.to);
  return applyChanges(input.template, input.changes, input.plans, first, last)
    .filter(slot => slot.date >= first && slot.date <= last)
    .sort((a, b) => a.date - b.date || a.origin - b.origin)
    .map(slot => {
      const date = civilFromDay(slot.date);
      const status = input.finished.has(`${date}|${slot.planId}`) ? 'done' : slot.skipped ? 'skipped' : 'planned';
      return { date, planId: slot.planId, planName: input.plans.get(slot.planId)!.name, status,
        ...(slot.date !== slot.origin ? { movedFrom: civilFromDay(slot.origin) } : {}),
        ...(slot.time ? { time: slot.time } : {}), ...(slot.changeId ? { changeId: slot.changeId } : {}),
        ...(slot.added ? { added: true as const } : {}) };
    });
}

/** Planned (not skipped) sessions on one date after every change, for write-time conflict checks. */
export function plannedOn(template: readonly TemplateEntry[], changes: readonly ScheduleChange[],
  plans: ReadonlyMap<string, ResolvePlan>, date: string): { planId: string }[] {
  const day = dayNumber(date);
  return applyChanges(template, changes, plans, day, day).filter(slot => !slot.skipped && slot.date === day)
    .sort((a, b) => a.origin - b.origin).map(slot => ({ planId: slot.planId }));
}

/** Dates in an inclusive window holding more than one planned session, with the later session's plan. */
export function crowdedDates(template: readonly TemplateEntry[], changes: readonly ScheduleChange[],
  plans: ReadonlyMap<string, ResolvePlan>, from: string, to: string): { date: string; planId: string }[] {
  const first = dayNumber(from), last = dayNumber(to), seen = new Set<number>(), crowded: { date: string; planId: string }[] = [];
  const planned = applyChanges(template, changes, plans, first, last)
    .filter(slot => !slot.skipped && slot.date >= first && slot.date <= last)
    .sort((a, b) => a.date - b.date || a.origin - b.origin);
  for (const slot of planned) {
    if (seen.has(slot.date)) crowded.push({ date: civilFromDay(slot.date), planId: slot.planId });
    seen.add(slot.date);
  }
  return crowded;
}

/** Every date a change touches, for the past-date rule on create and on undo. */
export function changeDates(change: Readonly<{ kind: string; fromDate?: string; toDate?: string }>): string[] {
  return [change.fromDate, change.toDate].filter((date): date is string => date !== undefined);
}

/** Spread training days through the week; the first read derives this and writes nothing. */
export function derivedWeekdays(daysPerWeek: number): number[] {
  const spread: Record<number, number[]> = { 1: [1], 2: [1, 4], 3: [1, 3, 5], 4: [1, 2, 4, 5], 5: [1, 2, 3, 4, 5], 6: [1, 2, 3, 4, 5, 6], 7: [1, 2, 3, 4, 5, 6, 7] };
  return spread[Math.min(7, Math.max(1, Math.trunc(daysPerWeek)))] ?? [1, 3, 5];
}
