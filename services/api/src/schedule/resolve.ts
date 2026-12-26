import { assertCivilDate } from '../activity/calendar.js';
import type { ScheduleChange, ScheduleDay, ScheduleDocument, ScheduleTime, TemplateEntry } from './schemas.js';

/**
 * Pure resolution: one ordered log of dated changes and weekly saves into sessions.
 *
 * Dates are civil dates in the document zone; this module never sees an instant. The log is replayed in stored
 * order, so removing the latest change yields exactly the previous resolution. It decides only days that are still
 * open; the service keeps the others as records. A weekly save touches only sessions of its own weeks that no dated
 * change has placed. Archiving a plan hides its sessions but preserves what earlier changes did to other plans.
 * A day may hold more than one session: the weekly plan's first, then one-off sessions in the
 * order they were added.
 */
export type ResolvePlan = Readonly<{ name: string }>;
export type ScheduleLog = Readonly<{
  template: readonly TemplateEntry[]; changes: readonly ScheduleChange[]; saves?: ScheduleDocument['saves']; fixed?: ScheduleDocument['fixed'];
}>;
type Plans = ReadonlyMap<string, ResolvePlan>;
/** A workout on its civil day: completed ones on the day they were completed, active ones on the day they started. */
export type Workout = Readonly<{ id: string; date: string; planId: string; active?: boolean }>;
export type ResolveInput = ScheduleLog & Readonly<{
  /** Plans whose sessions are visible in the result. */
  plans: Plans;
  workouts: readonly Workout[];
  /** First civil day on which the generated template could have existed. */
  templateFrom?: string;
  from: string;
  to: string;
  /** Sessions kept as records, which the log no longer decides. */
  hidden?: ReadonlySet<string>;
  /** Schedules stored before session ids show one workout on every session of its plan that day. */
  shared?: boolean;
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

const msPerDay = 86_400_000;
/** One replay converts the same few hundred dates many times, so both directions are remembered. */
const remembered = <K, V>(convert: (key: K) => V) => {
  const known = new Map<K, V>();
  return (key: K): V => {
    let value = known.get(key);
    if (value === undefined) { if (known.size >= 5000) known.clear(); known.set(key, value = convert(key)); }
    return value;
  };
};
export const dayNumber = remembered((date: string): number => {
  assertCivilDate(date);
  return Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10))) / msPerDay;
});
export const civilFromDay = remembered((day: number): string => new Date(day * msPerDay).toISOString().slice(0, 10));
/** ISO weekday, Monday 1 to Sunday 7; day 0 (1970-01-01) was a Thursday. */
export function weekdayOf(day: number): number { return ((day % 7) + 7 + 3) % 7 + 1; }


/** Stable session id: `t:<original date>:<planId>` or `a:<add change id>`. */
export const idOf = (slot: Slot) => slot.addedBy ? `a:${slot.addedBy}` : `t:${civilFromDay(slot.origin)}:${slot.planId}`;
const byDay = (a: Slot, b: Slot) => a.date - b.date || a.order - b.order || a.origin - b.origin || (a.planId < b.planId ? -1 : a.planId > b.planId ? 1 : 0);
export const ref = (slot: Slot): SessionRef => ({ sessionId: idOf(slot), date: civilFromDay(slot.date), planId: slot.planId, originDate: civilFromDay(slot.origin),
  ...(slot.changeId ? { changeId: slot.changeId } : {}) });

/** How many days push backs can carry one session, in total. */
export const pushedDays = (changes: readonly ScheduleChange[]): number => changes.reduce((total, change) =>
  total + (change.kind === 'shift' ? change.days : change.kind === 'move' && change.onConflict === 'shift' ? 1 : 0), 0);

type OriginSpan = readonly [first: number, last: number];
/** Replay also needs the end of a bounded shift, which has its own validation on create. */
export const replayDays = (change: ScheduleChange) =>
  [...changeDates(change), ...(change.kind === 'shift' && change.until ? [change.until] : [])].map(dayNumber);

/**
 * The original weekly days that can matter to [first, last]: those a push back can carry into it, and those that
 * can be on a day some change names. A session reaches any other day only through such a change, so a wider window
 * never resolves a day differently.
 */
function weeklyDays(changes: readonly ScheduleChange[], first: number, last: number, extraOrigins: readonly OriginSpan[]): number[] {
  const reach = pushedDays(changes);
  const spans = [[first - reach, last], ...extraOrigins, ...changes.map(change => {
    const named = replayDays(change);
    return [Math.min(...named) - reach, Math.max(...named)];
  })].sort((a, b) => a[0]! - b[0]!);
  const days: number[] = [];
  for (const [start, end] of spans) for (let day = Math.max(start!, (days.at(-1) ?? -Infinity) + 1); day <= end!; day++) days.push(day);
  return days;
}

/** Replay [first, last] and any additional weekly origins needed to validate distant changes. More entries can be applied to continue it. */
export function timeline(log: ScheduleLog, plans: Plans, first: number, last: number, extraOrigins: readonly OriginSpan[] = []) {
  const days = weeklyDays(log.changes, first, last, extraOrigins);
  let slots: Slot[] = [], order = 0;
  // Older documents excluded archived plans before replay. On the first write, fixed.before captures
  // that starting week. Later saves and adds were checked when written, so replay them in full:
  // dropping a swap's source here would move every displaced session back to its old day.
  const participates = (planId: string) => !!log.fixed || plans.has(planId);
  const weekly = (template: readonly TemplateEntry[]) => template.reduce<(TemplateEntry | undefined)[]>((week, entry) => { if (participates(entry.planId)) week[entry.weekday] = entry; return week; }, new Array(8).fill(undefined));
  const session = (day: number, entry: TemplateEntry): Slot =>
    ({ origin: day, date: day, planId: entry.planId, skipped: false, order: 0, ...(entry.time ? { time: entry.time } : {}) });
  const weekdays = days.map(weekdayOf), base = weekly(log.fixed?.before ?? log.template);
  for (const [index, day] of days.entries()) { const entry = base[weekdays[index]!]; if (entry) slots.push(session(day, entry)); }

  const save = (template: readonly TemplateEntry[], effectiveFrom: string) => {
    const from = dayNumber(effectiveFrom), entries = weekly(template), kept: Slot[] = [], present = new Set<number>(), carried = new Map<number, Slot>();
    for (const slot of slots) {
      const own = !slot.addedBy && slot.origin >= from, entry = own ? entries[weekdayOf(slot.origin)] : undefined, same = entry?.planId === slot.planId;
      if (own && !same && !slot.placed && slot.date >= from) {
        // This week no longer has the session. A skip or a time chosen for its day stays with that day's new session.
        if (slot.date === slot.origin && (slot.skipped || slot.timed)) carried.set(slot.origin, slot);
        continue;
      }
      if (own && same) {
        present.add(slot.origin);
        if (!slot.timed && slot.date >= from) { if (entry!.time) slot.time = entry!.time; else delete slot.time; }
      }
      kept.push(slot);
    }
    for (let index = days.length - 1; index >= 0 && days[index]! >= from; index--) {
      const day = days[index]!, entry = entries[weekdays[index]!];
      if (!entry || present.has(day)) continue;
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

  const apply = (change: ScheduleChange) => {
    order++;
    if (change.kind === 'add') {
      if (!participates(change.planId)) return;
      const to = dayNumber(change.toDate);
      slots.push({ addedBy: change.id, origin: to, date: to, planId: change.planId, skipped: false, changeId: change.id, order });
      return;
    }
    if (change.kind === 'putBack') {
      const extra = slots.findIndex(slot => slot.addedBy === change.changeId);
      if (extra >= 0) { slots.splice(extra, 1); return; }
      // Only a session still carrying the skip is restored; anything later has altered it.
      const slot = slots.find(entry => entry.skipped && entry.changeId === change.changeId);
      if (slot) { slot.skipped = false; slot.changeId = change.id; }
      return;
    }
    const from = dayNumber(change.fromDate);
    if (change.kind === 'shift') {
      const until = change.until === undefined ? Infinity : dayNumber(change.until);
      for (const slot of slots) {
        if (slot.skipped || slot.date < from || slot.date > until) continue;
        slot.date += change.days; slot.changeId = change.id;
      }
      return;
    }
    // Changes stored before session ids name only a date: they mean its first session.
    const onDate = slots.filter(slot => slot.date === from && !slot.skipped).sort(byDay);
    const source = change.sessionId === undefined ? onDate[0] : onDate.find(slot => idOf(slot) === change.sessionId);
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

  const anchored = new Map<string | null, NonNullable<ScheduleDocument['saves']>>();
  for (const entry of log.saves ?? []) anchored.set(entry.after, [...anchored.get(entry.after) ?? [], entry]);
  const saves = (after: string | null) => { for (const entry of anchored.get(after) ?? []) save(entry.template, entry.effectiveFrom); };
  saves(null);
  for (const change of log.changes) { apply(change); saves(change.id); }
  /** A copy of the sessions dated in [from, to], in day order: by date, the weekly plan's before one-offs, one-offs by creation. */
  const sessions = (from: number, to: number): Slot[] =>
    slots.filter(slot => slot.date >= from && slot.date <= to && plans.has(slot.planId)).map(slot => ({ ...slot })).sort(byDay);
  return { apply, save, sessions };
}

/** Each workout belongs to one session of its plan that day: the first planned one, else a skipped one. */
export function assign(slots: readonly Slot[], workouts: readonly Workout[], shared = false): Map<Slot, Workout> {
  const found = new Map<Slot, Workout>();
  const taken = new Set<string>();
  for (const active of [false, true]) for (const workout of workouts) {
    if (!!workout.active !== active || taken.has(workout.id)) continue;
    const day = dayNumber(workout.date), own = slots.filter(slot => slot.date === day && slot.planId === workout.planId && !found.has(slot));
    const slot = own.find(entry => !entry.skipped) ?? own[0];
    for (const entry of shared ? own : slot ? [slot] : []) { found.set(entry, workout); taken.add(workout.id); }
  }
  return found;
}

export function resolveSchedule(input: ResolveInput): ScheduleDay[] {
  const first = dayNumber(input.from), last = dayNumber(input.to);
  const slots = timeline(input, input.plans, first, last).sessions(first, last).filter(slot => !input.hidden?.has(idOf(slot)));
  const workouts = assign(slots, input.workouts, input.shared);
  // Match workouts first. Neither a workout nor an explicit change is a generated suggestion.
  const floor = input.templateFrom ? dayNumber(input.templateFrom) : -Infinity;
  return slots.filter(slot => slot.date >= floor || slot.changeId || workouts.has(slot)).map(slot => {
    const workout = workouts.get(slot);
    return { date: civilFromDay(slot.date), sessionId: idOf(slot), planId: slot.planId, planName: input.plans.get(slot.planId)!.name,
      status: workout && !workout.active ? 'done' : slot.skipped ? 'skipped' : 'planned',
      ...(slot.date !== slot.origin ? { movedFrom: civilFromDay(slot.origin) } : {}),
      ...(slot.time ? { time: slot.time } : {}), ...(slot.changeId ? { changeId: slot.changeId } : {}),
      ...(slot.addedBy ? { added: true as const } : {}) };
  });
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
