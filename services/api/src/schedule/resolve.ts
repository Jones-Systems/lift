import { assertCivilDate } from '../activity/calendar.js';
import type { PreviousTemplate, ScheduleChange, ScheduleDay, ScheduleDocument, ScheduleTime, TemplateEntry } from './schemas.js';

/**
 * Pure resolution: weekly templates plus ordered changes plus finished workouts into days.
 *
 * Dates are civil dates in the document zone; this module never sees an instant. Every change is
 * applied in stored order, so removing the latest change yields exactly the previous resolution.
 * A change whose source session no longer exists (an earlier change was undone, or its plan was
 * archived) has no effect rather than failing the read. A day may hold more than one session: the
 * template's session first, then one-off sessions in the order they were added.
 */
export type ResolvePlan = Readonly<{ name: string }>;
/** The current template with its effective date and the earlier templates it replaced. */
export type TemplateSource = readonly TemplateEntry[] | Readonly<{
  template: readonly TemplateEntry[]; effectiveFrom?: string | undefined; previous?: readonly PreviousTemplate[] | undefined;
  templateSavedAt?: string | undefined; introduced?: ScheduleDocument['introduced'];
}>;
export type ResolveInput = Readonly<{
  template: readonly TemplateEntry[];
  effectiveFrom?: string | undefined;
  previous?: readonly PreviousTemplate[] | undefined;
  templateSavedAt?: string | undefined;
  introduced?: ScheduleDocument['introduced'];
  changes: readonly ScheduleChange[];
  /** Active (non-archived) plans by id. Template entries for other plans are dropped. */
  plans: ReadonlyMap<string, ResolvePlan>;
  /** `${date}|${planId}` once per finished workout, by its civil completion date. */
  finished: Iterable<string>;
  from: string;
  to: string;
}>;
type Slot = {
  /** Stable session id: `t:<template date>:<planId>` or `a:<add change id>`. */
  id: string; origin: number; date: number; planId: string; skipped: boolean; time?: ScheduleTime; changeId?: string;
  /** 0 for template sessions, else the one-off's position in the change list plus one. */
  order: number; added?: true;
  /** When a template save introduced this session; absent when it was always there. */
  since?: string;
};
export type SessionRef = { sessionId: string; date: string; planId: string; originDate: string; changeId?: string };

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
  }
  return total;
}

/** The template entry governing one date: earlier templates before their `until`, then the current one. */
function entryFor(source: TemplateSource, plans: ReadonlyMap<string, ResolvePlan>): (day: number) => TemplateEntry | undefined {
  const periods = Array.isArray(source) ? { template: source as readonly TemplateEntry[] } : source as Exclude<TemplateSource, readonly TemplateEntry[]>;
  const byWeekday = (template: readonly TemplateEntry[]) =>
    new Map(template.filter(entry => plans.has(entry.planId)).map(entry => [entry.weekday, entry]));
  const earlier = (periods.previous ?? []).map(period => ({ until: dayNumber(period.until), entries: byWeekday(period.template) }));
  const current = byWeekday(periods.template), from = periods.effectiveFrom ? dayNumber(periods.effectiveFrom) : -Infinity;
  return day => {
    for (const period of earlier) if (day < period.until) return period.entries.get(weekdayOf(day));
    return day >= from ? current.get(weekdayOf(day)) : undefined;
  };
}

const periodsOf = (source: TemplateSource) =>
  (Array.isArray(source) ? { template: source as readonly TemplateEntry[] } : source) as Exclude<TemplateSource, readonly TemplateEntry[]>;
export const templateSessionId = (day: number, planId: string) => `t:${civilFromDay(day)}:${planId}`;

export function applyChanges(source: TemplateSource, changes: readonly ScheduleChange[],
  plans: ReadonlyMap<string, ResolvePlan>, first: number, last: number): Slot[] {
  const margin = reach(changes), entry = entryFor(source, plans), periods = periodsOf(source);
  const effectiveFrom = periods.effectiveFrom ? dayNumber(periods.effectiveFrom) : -Infinity;
  const introduced = new Map((periods.introduced ?? []).map(({ weekday, at }) => [weekday, at]));
  // A shift or swap made before a weekly change displaces the sessions it knew, never ones that save introduced.
  const displaces = (change: ScheduleChange, slot: Slot) => !slot.skipped && (slot.since === undefined || change.createdAt >= slot.since);
  const slots: Slot[] = [];
  for (let day = first - margin; day <= last + margin; day++) {
    const found = entry(day), since = day >= effectiveFrom ? introduced.get(weekdayOf(day)) : undefined;
    if (found) slots.push({ id: templateSessionId(day, found.planId), origin: day, date: day, planId: found.planId, skipped: false, order: 0,
      ...(found.time ? { time: found.time } : {}), ...(since ? { since } : {}) });
  }
  const plannedAt = (day: number, except?: Slot) => slots.find(slot => slot !== except && !slot.skipped && slot.date === day);
  const kinds = new Map(changes.map(change => [change.id, change.kind]));
  changes.forEach((change, index) => {
    if (change.kind === 'add') {
      // A one-off session joins resolution as its own slot, so later changes can move or skip it too.
      if (!plans.has(change.planId)) return;
      const to = dayNumber(change.toDate);
      slots.push({ id: `a:${change.id}`, origin: to, date: to, planId: change.planId, skipped: false, changeId: change.id, order: index + 1, added: true });
      return;
    }
    if (change.kind === 'putBack') {
      // Only a session still carrying the target change is put back; anything later has altered it.
      const target = slots.findIndex(slot => slot.changeId === change.changeId);
      if (target < 0) return;
      const slot = slots[target]!, kind = kinds.get(change.changeId);
      if (kind === 'skip' && slot.skipped) { slot.skipped = false; slot.changeId = change.id; }
      else if (kind === 'add' && slot.added) slots.splice(target, 1);
      return;
    }
    const from = dayNumber(change.fromDate);
    if (change.kind === 'shift') {
      const until = change.until === undefined ? Infinity : dayNumber(change.until);
      for (const slot of slots) if (displaces(change, slot) && slot.date >= from && slot.date <= until) { slot.date += change.days; slot.changeId = change.id; }
      return;
    }
    let source = change.sessionId === undefined ? plannedAt(from)
      : slots.find(slot => slot.id === change.sessionId && !slot.skipped && slot.date === from);
    // A dated change made before the current template was saved wins over that template: a skip or a
    // time still applies to the new template's session that day, and a moved template session keeps its plan.
    if (!source && change.sessionId?.startsWith('t:') && periods.templateSavedAt !== undefined
      && change.createdAt < periods.templateSavedAt && from >= effectiveFrom) {
      if (change.kind !== 'move') {
        if (dayNumber(change.sessionId.slice(2, 12)) === from) source = slots.find(slot => !slot.added && !slot.skipped && slot.origin === from && slot.date === from);
      } else if (change.planId !== undefined && plans.has(change.planId)) {
        source = { id: change.sessionId, origin: dayNumber(change.sessionId.slice(2, 12)), date: from, planId: change.planId, skipped: false, order: 0 };
        slots.push(source);
      }
    }
    if (!source) return;
    if (change.kind === 'skip') { source.skipped = true; source.changeId = change.id; return; }
    if (change.kind === 'time') { source.time = change.time; source.changeId = change.id; return; }
    const to = dayNumber(change.toDate);
    if (plannedAt(to, source)) {
      if (change.onConflict === 'swap') {
        for (const slot of slots) if (slot !== source && displaces(change, slot) && slot.date === to) { slot.date = from; slot.changeId = change.id; }
      } else if (change.onConflict === 'shift') {
        for (const slot of slots) if (slot !== source && displaces(change, slot) && slot.date >= to) { slot.date += 1; slot.changeId = change.id; }
      }
    }
    source.date = to; source.changeId = change.id;
    if (change.time) source.time = change.time;
  });
  return slots;
}

/** Stable day order: by date, the template's session before one-offs, one-offs by creation. */
const byDay = (a: Slot, b: Slot) => a.date - b.date || a.order - b.order || a.origin - b.origin;

export function resolveSchedule(input: ResolveInput): ScheduleDay[] {
  const first = dayNumber(input.from), last = dayNumber(input.to);
  const slots = applyChanges(input, input.changes, input.plans, first, last)
    .filter(slot => slot.date >= first && slot.date <= last).sort(byDay);
  // Each finished workout completes one session of its plan that day: the first planned one, else a skipped one.
  const remaining = new Map<string, number>(), done = new Set<Slot>();
  for (const key of input.finished) remaining.set(key, (remaining.get(key) ?? 0) + 1);
  for (const skipped of [false, true]) for (const slot of slots) {
    const key = `${civilFromDay(slot.date)}|${slot.planId}`, left = remaining.get(key) ?? 0;
    if (slot.skipped === skipped && left > 0) { done.add(slot); remaining.set(key, left - 1); }
  }
  return slots.map(slot => {
    const status = done.has(slot) ? 'done' : slot.skipped ? 'skipped' : 'planned';
    return { date: civilFromDay(slot.date), sessionId: slot.id, planId: slot.planId, planName: input.plans.get(slot.planId)!.name, status,
      ...(slot.date !== slot.origin ? { movedFrom: civilFromDay(slot.origin) } : {}),
      ...(slot.time ? { time: slot.time } : {}), ...(slot.changeId ? { changeId: slot.changeId } : {}),
      ...(slot.added ? { added: true as const } : {}) };
  });
}

const ref = (slot: Slot): SessionRef => ({ sessionId: slot.id, date: civilFromDay(slot.date), planId: slot.planId, originDate: civilFromDay(slot.origin),
  ...(slot.changeId ? { changeId: slot.changeId } : {}) });

/** Planned (not skipped) sessions on one date after every change, for write-time checks. */
export function plannedOn(source: TemplateSource, changes: readonly ScheduleChange[],
  plans: ReadonlyMap<string, ResolvePlan>, date: string): SessionRef[] {
  const day = dayNumber(date);
  return applyChanges(source, changes, plans, day, day).filter(slot => !slot.skipped && slot.date === day).sort(byDay).map(ref);
}

/** The session on `date` carrying `changeId` after every change, if any. */
export function sessionCarrying(source: TemplateSource, changes: readonly ScheduleChange[],
  plans: ReadonlyMap<string, ResolvePlan>, date: string, changeId: string): SessionRef | undefined {
  const day = dayNumber(date);
  const slot = applyChanges(source, changes, plans, day, day).find(entry => entry.changeId === changeId && entry.date === day);
  return slot ? ref(slot) : undefined;
}

/** One session by its stable id after every change, wherever it has moved. */
export function sessionById(source: TemplateSource, changes: readonly ScheduleChange[], plans: ReadonlyMap<string, ResolvePlan>,
  id: string): SessionRef | undefined {
  const anchor = id.startsWith('t:') ? id.slice(2, 12)
    : changes.find((change): change is Extract<ScheduleChange, { kind: 'add' }> => change.kind === 'add' && `a:${change.id}` === id)?.toDate;
  if (anchor === undefined) return undefined;
  const day = dayNumber(anchor), slot = applyChanges(source, changes, plans, day, day).find(entry => entry.id === id);
  return slot ? ref(slot) : undefined;
}

export type PutBackTarget = { session: SessionRef } | { supersededBy: string | null };
/**
 * Where Put back of `target` (a skip or one-off add) stands: the session it still governs, or the
 * later change that superseded it (null when the target no longer had any session to govern).
 */
export function putBackTarget(source: TemplateSource, changes: readonly ScheduleChange[], plans: ReadonlyMap<string, ResolvePlan>,
  target: Extract<ScheduleChange, { kind: 'skip' | 'add' }>): PutBackTarget {
  const index = changes.indexOf(target), date = target.kind === 'skip' ? target.fromDate : target.toDate, day = dayNumber(date);
  const then = applyChanges(source, changes.slice(0, index + 1), plans, day, day).find(slot => slot.changeId === target.id && slot.date === day);
  if (!then) return { supersededBy: null };
  const now = applyChanges(source, changes, plans, day, day).find(slot => slot.id === then.id);
  if (now?.changeId === target.id && now.date === day) return { session: ref(now) };
  if (now?.changeId) return { supersededBy: now.changeId };
  const later = changes.slice(index + 1).findLast(change => change.kind === 'putBack' && change.changeId === target.id);
  return { supersededBy: later?.id ?? null };
}

/** Planned sessions a shift bounded by `until` would push past it, with the date each would land on. */
export function shiftOverflow(source: TemplateSource, changes: readonly ScheduleChange[], plans: ReadonlyMap<string, ResolvePlan>,
  shift: Readonly<{ fromDate: string; until: string; days: number }>): (SessionRef & { toDate: string })[] {
  const first = dayNumber(shift.fromDate), last = dayNumber(shift.until);
  return applyChanges(source, changes, plans, first, last)
    .filter(slot => !slot.skipped && slot.date >= first && slot.date <= last && slot.date + shift.days > last)
    .sort(byDay).map(slot => ({ ...ref(slot), toDate: civilFromDay(slot.date + shift.days) }));
}

/** Every date a change names, for the past-date rule on create and on undo. */
export function changeDates(change: Readonly<{ kind: string; fromDate?: string | undefined; toDate?: string | undefined }>): string[] {
  return [change.fromDate, change.toDate].filter((date): date is string => date !== undefined);
}

/** Spread training days through the week; the first read derives this and writes nothing. */
export function derivedWeekdays(daysPerWeek: number): number[] {
  const spread: Record<number, number[]> = { 1: [1], 2: [1, 4], 3: [1, 3, 5], 4: [1, 2, 4, 5], 5: [1, 2, 3, 4, 5], 6: [1, 2, 3, 4, 5, 6], 7: [1, 2, 3, 4, 5, 6, 7] };
  return spread[Math.min(7, Math.max(1, Math.trunc(daysPerWeek)))] ?? [1, 3, 5];
}
