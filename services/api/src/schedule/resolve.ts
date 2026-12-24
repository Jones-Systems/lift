import { assertCivilDate } from '../activity/calendar.js';
import type { ScheduleChange, ScheduleDay, ScheduleDocument, ScheduleTime, TemplateEntry } from './schemas.js';

/**
 * Pure resolution: one ordered log of dated changes and weekly saves, plus workouts, into days.
 *
 * Dates are civil dates in the document zone; this module never sees an instant. The log is replayed in stored
 * order, so removing the latest change yields exactly the previous resolution. A weekly save is an entry in that
 * log: it touches only sessions of its own weeks, on or after its start date, that no dated change has placed, so
 * it can neither reinterpret an earlier change nor alter an earlier day. A change whose session no longer exists
 * has no effect rather than failing the read. A day may hold more than one session: the weekly plan's first, then
 * one-off sessions in the order they were added.
 */
export type ResolvePlan = Readonly<{ name: string }>;
export type ScheduleLog = Readonly<{
  template: readonly TemplateEntry[]; changes: readonly ScheduleChange[]; saves?: ScheduleDocument['saves'];
}>;
type Plans = ReadonlyMap<string, ResolvePlan>;
/** `${date}|${planId}` once per workout: finished ones by completion date, active ones by start date. */
export type Workouts = Readonly<{ finished: Iterable<string>; active?: Iterable<string> }>;
export type ResolveInput = ScheduleLog & Readonly<{
  /** Active (non-archived) plans by id. Sessions of other plans are not shown. */
  plans: Plans;
  finished: Iterable<string>;
  from: string;
  to: string;
}>;
export type Slot = {
  /** The add change of a one-off session; a weekly session is identified by its original day and plan. */
  addedBy?: string;
  origin: number; date: number; planId: string; skipped: boolean; time?: ScheduleTime; changeId?: string;
  /** 0 for weekly sessions, else the one-off's position in the change list plus one. */
  order: number;
  /** A dated change chose this session's day, so a weekly save leaves it alone. */
  placed?: true;
  /** A dated change chose this session's time. */
  timed?: true;
};
export type SessionRef = { sessionId: string; date: string; planId: string; originDate: string; changeId?: string };
export type Spill = SessionRef & { toDate: string };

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


/** Stable session id: `t:<original date>:<planId>` or `a:<add change id>`. */
const idOf = (slot: Slot) => slot.addedBy ? `a:${slot.addedBy}` : `t:${civilFromDay(slot.origin)}:${slot.planId}`;
const byDay = (a: Slot, b: Slot) => a.date - b.date || a.order - b.order || a.origin - b.origin || (a.planId < b.planId ? -1 : a.planId > b.planId ? 1 : 0);
const ref = (slot: Slot): SessionRef => ({ sessionId: idOf(slot), date: civilFromDay(slot.date), planId: slot.planId, originDate: civilFromDay(slot.origin),
  ...(slot.changeId ? { changeId: slot.changeId } : {}) });

/** How many days push backs can carry one session, in total. */
export const pushedDays = (changes: readonly ScheduleChange[]): number => changes.reduce((total, change) =>
  total + (change.kind === 'shift' ? change.days : change.kind === 'move' && change.onConflict === 'shift' ? 1 : 0), 0);

/**
 * The original weekly days that can matter to [first, last]: those a push back can carry into it, and those that
 * can be on a day some change names. A session reaches any other day only through such a change, so a wider window
 * never resolves a day differently.
 */
function weeklyDays(changes: readonly ScheduleChange[], first: number, last: number): number[] {
  const reach = pushedDays(changes);
  const spans = [[first - reach, last], ...changes.map(change => {
    const named = [...changeDates(change), ...(change.kind === 'shift' && change.until ? [change.until] : [])].map(dayNumber);
    return [Math.min(...named) - reach, Math.max(...named)];
  })].sort((a, b) => a[0]! - b[0]!);
  const days: number[] = [];
  for (const [start, end] of spans) for (let day = Math.max(start!, (days.at(-1) ?? -Infinity) + 1); day <= end!; day++) days.push(day);
  return days;
}

export type Replayed = Readonly<{ slots: Slot[]; /** Sessions each bounded shift carried past its `until`, by change id. */ spills: ReadonlyMap<string, Spill[]> }>;

/** Replays the whole log. Archived plans take part, so archiving one never rearranges the others. */
export function replay(log: ScheduleLog, plans: Plans, first: number, last: number): Replayed {
  const days = weeklyDays(log.changes, first, last), spills = new Map<string, Spill[]>();
  let slots: Slot[] = [];
  const weekly = (template: readonly TemplateEntry[]) => new Map(template.map(entry => [entry.weekday, entry]));
  const session = (day: number, entry: TemplateEntry): Slot =>
    ({ origin: day, date: day, planId: entry.planId, skipped: false, order: 0, ...(entry.time ? { time: entry.time } : {}) });
  const base = weekly(log.template);
  for (const day of days) { const entry = base.get(weekdayOf(day)); if (entry) slots.push(session(day, entry)); }

  const save = (template: readonly TemplateEntry[], effectiveFrom: string) => {
    const from = dayNumber(effectiveFrom), entries = weekly(template), kept: Slot[] = [], present = new Set<string>(), carried = new Map<number, Slot>();
    for (const slot of slots) {
      const own = !slot.addedBy && slot.origin >= from, entry = own ? entries.get(weekdayOf(slot.origin)) : undefined, same = entry?.planId === slot.planId;
      if (own && !same && !slot.placed && slot.date >= from) {
        // This week no longer has the session. A skip or a time chosen for its day stays with that day's new session.
        if (slot.date === slot.origin && (slot.skipped || slot.timed)) carried.set(slot.origin, slot);
        continue;
      }
      if (own && same) {
        present.add(`${slot.origin}|${slot.planId}`);
        if (!slot.timed && slot.date >= from) { if (entry!.time) slot.time = entry!.time; else delete slot.time; }
      }
      kept.push(slot);
    }
    for (const day of days) {
      const entry = day >= from ? entries.get(weekdayOf(day)) : undefined;
      if (!entry || present.has(`${day}|${entry.planId}`)) continue;
      const slot = session(day, entry), earlier = carried.get(day);
      if (earlier) {
        slot.skipped = earlier.skipped;
        if (earlier.changeId) slot.changeId = earlier.changeId;
        if (earlier.timed) { slot.timed = true; if (earlier.time) slot.time = earlier.time; }
      }
      kept.push(slot);
    }
    slots = kept;
  };

  const kinds = new Map(log.changes.map(change => [change.id, change.kind]));
  const apply = (change: ScheduleChange, index: number) => {
    if (change.kind === 'add') {
      const to = dayNumber(change.toDate);
      slots.push({ addedBy: change.id, origin: to, date: to, planId: change.planId, skipped: false, changeId: change.id, order: index + 1 });
      return;
    }
    if (change.kind === 'putBack') {
      // Only a session still carrying the target change is put back; anything later has altered it.
      const slot = slots.find(entry => entry.changeId === change.changeId), kind = kinds.get(change.changeId);
      if (kind === 'skip' && slot?.skipped) { slot.skipped = false; slot.changeId = change.id; }
      else if (kind === 'add' && slot?.addedBy) slots.splice(slots.indexOf(slot), 1);
      return;
    }
    const from = dayNumber(change.fromDate);
    if (change.kind === 'shift') {
      const until = change.until === undefined ? Infinity : dayNumber(change.until);
      for (const slot of slots) {
        if (slot.skipped || slot.date < from || slot.date > until) continue;
        if (slot.date + change.days > until && plans.has(slot.planId))
          spills.set(change.id, [...spills.get(change.id) ?? [], { ...ref(slot), toDate: civilFromDay(slot.date + change.days) }]);
        slot.date += change.days; slot.changeId = change.id;
      }
      return;
    }
    // Changes stored before session ids name only a date: they mean its first session.
    const onDate = slots.filter(slot => slot.date === from && !slot.skipped).sort(byDay);
    const source = change.sessionId === undefined ? onDate.find(slot => plans.has(slot.planId)) ?? onDate[0] : onDate.find(slot => idOf(slot) === change.sessionId);
    if (!source) return;
    source.changeId = change.id;
    if (change.kind !== 'move') {
      if (change.kind === 'skip') source.skipped = true; else { source.time = change.time; source.timed = true; }
      if (source.date !== source.origin) source.placed = true;
      return;
    }
    const to = dayNumber(change.toDate), others = slots.filter(slot => slot !== source && !slot.skipped);
    const occupants = others.filter(slot => slot.date === to);
    if (change.onConflict === 'swap') for (const slot of occupants) { slot.date = from; slot.placed = true; slot.changeId = change.id; }
    else if (change.onConflict === 'shift' && occupants.length) for (const slot of others) if (slot.date >= to) { slot.date += 1; slot.changeId = change.id; }
    source.date = to; source.placed = true;
    if (change.time) { source.time = change.time; source.timed = true; }
  };

  const saves = (after: string | null) => { for (const entry of log.saves ?? []) if (entry.after === after) save(entry.template, entry.effectiveFrom); };
  saves(null);
  log.changes.forEach((change, index) => { apply(change, index); saves(change.id); });
  return { slots, spills };
}

/** Sessions of active plans in the window, in day order: by date, the weekly plan's before one-offs, one-offs by creation. */
export const visible = (slots: readonly Slot[], plans: Plans, first: number, last: number): Slot[] =>
  slots.filter(slot => slot.date >= first && slot.date <= last && plans.has(slot.planId)).sort(byDay);

/** Each workout belongs to one session of its plan that day: the first planned one, else a skipped one. */
function assign(slots: readonly Slot[], { finished, active = [] }: Workouts): Map<Slot, 'done' | 'active'> {
  const state = new Map<Slot, 'done' | 'active'>();
  for (const [kind, keys] of [['done', finished], ['active', active]] as const) {
    const remaining = new Map<string, number>();
    for (const key of keys) remaining.set(key, (remaining.get(key) ?? 0) + 1);
    if (!remaining.size) continue;
    for (const skipped of [false, true]) for (const slot of slots) {
      const key = `${civilFromDay(slot.date)}|${slot.planId}`, left = remaining.get(key) ?? 0;
      if (slot.skipped === skipped && left > 0 && !state.has(slot)) { state.set(slot, kind); remaining.set(key, left - 1); }
    }
  }
  return state;
}

export function resolveSchedule(input: ResolveInput): ScheduleDay[] {
  const first = dayNumber(input.from), last = dayNumber(input.to);
  const slots = visible(replay(input, input.plans, first, last).slots, input.plans, first, last), state = assign(slots, input);
  return slots.map(slot => ({
    date: civilFromDay(slot.date), sessionId: idOf(slot), planId: slot.planId, planName: input.plans.get(slot.planId)!.name,
    status: state.get(slot) === 'done' ? 'done' : slot.skipped ? 'skipped' : 'planned',
    ...(slot.date !== slot.origin ? { movedFrom: civilFromDay(slot.origin) } : {}),
    ...(slot.time ? { time: slot.time } : {}), ...(slot.changeId ? { changeId: slot.changeId } : {}),
    ...(slot.addedBy ? { added: true as const } : {}),
  }));
}

export type Disturbed = { reason: 'finished' | 'started' | 'past'; session: SessionRef };
/**
 * The first completed, active or past session a write would move, remove or alter, or past session it would create.
 * Every write, undo and weekly save goes through this one check; `before` and `after` cover the days up to today.
 */
export function disturbs(before: readonly Slot[], after: readonly Slot[], workouts: Workouts, today: string): Disturbed | undefined {
  const now = dayNumber(today), was = assign(before, workouts), is = assign(after, workouts), found: Disturbed[] = [];
  const next = new Map(after.map(slot => [idOf(slot), slot])), known = new Set(before.map(idOf));
  for (const slot of before) {
    const state = was.get(slot);
    if (!state && slot.date >= now) continue;
    const then = next.get(idOf(slot));
    if (then && then.date === slot.date && then.skipped === slot.skipped && is.get(then) === state
      && JSON.stringify(then.time) === JSON.stringify(slot.time)) continue;
    found.push({ reason: state === 'done' ? 'finished' : state === 'active' ? 'started' : 'past', session: ref(slot) });
  }
  for (const slot of after) if (slot.date < now && !known.has(idOf(slot))) found.push({ reason: 'past', session: ref(slot) });
  return found.find(entry => entry.reason !== 'past') ?? found[0];
}

/** Planned (not skipped) sessions on one date after the whole log, for write-time checks. */
export function plannedOn(log: ScheduleLog, plans: Plans, date: string): SessionRef[] {
  const day = dayNumber(date);
  return visible(replay(log, plans, day, day).slots, plans, day, day).filter(slot => !slot.skipped).map(ref);
}

/** One session by its stable id after the whole log, wherever it has moved. */
export function sessionById(log: ScheduleLog, plans: Plans, id: string): SessionRef | undefined {
  const anchor = id.startsWith('t:') ? id.slice(2, 12) : log.changes.flatMap(change => change.kind === 'add' && `a:${change.id}` === id ? [change.toDate] : [])[0];
  if (anchor === undefined) return undefined;
  const day = dayNumber(anchor), slot = replay(log, plans, day, day).slots.find(entry => idOf(entry) === id && plans.has(entry.planId));
  return slot ? ref(slot) : undefined;
}

export type PutBackTarget = { session: SessionRef } | { supersededBy: string | null };
/**
 * Where Put back of `target` (a skip or one-off add) stands: the session it still governs, or the later change that
 * superseded it (null when a weekly save removed the session, or it never had one).
 */
export function putBackTarget(log: ScheduleLog, plans: Plans, target: Extract<ScheduleChange, { kind: 'skip' | 'add' }>): PutBackTarget {
  const index = log.changes.indexOf(target), day = dayNumber(target.kind === 'skip' ? target.fromDate : target.toDate);
  const now = replay(log, plans, day, day).slots, current = now.find(slot => slot.changeId === target.id);
  if (current) return { session: ref(current) };
  const then = replay({ ...log, changes: log.changes.slice(0, index + 1) }, plans, day, day).slots.find(slot => slot.changeId === target.id);
  const altered = then && now.find(slot => idOf(slot) === idOf(then))?.changeId;
  return { supersededBy: altered ?? log.changes.findLast(change => change.kind === 'putBack' && change.changeId === target.id)?.id ?? null };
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
