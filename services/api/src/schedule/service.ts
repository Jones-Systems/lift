import { createHash, randomUUID } from 'node:crypto';
import { assertCivilDate, assertTimeZone, dayBoundaries, localDate } from '../activity/calendar.js';
import type { Domain } from '../domain.js';
import { DomainError, revision } from '../errors.js';
import { assertAccountActive } from '../lifecycle/guards.js';
import type { Preferences } from '../schemas.js';
import { assign, changeDates, civilFromDay, dayNumber, derivedWeekdays, idOf, pushedDays, ref, replayDays, resolveSchedule, timeline,
  type ResolvePlan, type Slot, type Workout } from './resolve.js';
import { scheduleChangesMax, scheduleDocument, scheduleDocumentKind, scheduleHorizonDays, scheduleMoveMaxDays, scheduleRangeMaxDays, scheduleSavesMax,
  scheduleSessionsMax, scheduleShiftMaxDays, type ChangeCreate, type FixedDays, type ScheduleChange, type ScheduleDay, type ScheduleDocument, type ScheduleView,
  type TemplateEntry, type TemplatePut } from './schemas.js';

type Row = { revision: number; data: string };
type Current = { revision: number; derived: boolean; document: ScheduleDocument };
export type ScheduleQuery = Readonly<{ from: string; to: string; zone?: string | undefined }>;
export type ScheduleService = ReturnType<typeof createScheduleService>;

const daysFrom = (date: string, days: number) => civilFromDay(dayNumber(date) + days);
const latest = (...dates: string[]) => dates.reduce((a, b) => a > b ? a : b);
const earliest = (...dates: string[]) => dates.reduce((a, b) => a < b ? a : b);
type Suggestible = Readonly<{ legacy: boolean; updatedAt: string }>;
/** The plan a suggested schedule uses comes first: the most recently updated one, simple plans before source plans. */
const bySuggestion = ([, a]: readonly [string, Suggestible], [, b]: readonly [string, Suggestible]) =>
  Number(b.legacy) - Number(a.legacy) || b.updatedAt.localeCompare(a.updatedAt);
const horizon = (now: string) => daysFrom(now, scheduleHorizonDays);
/** The most sessions any one read could return, from session days in order. */
function fullestRead(days: readonly number[]): number {
  let start = 0, most = 0;
  days.forEach((day, index) => { while (day - days[start]! >= scheduleRangeMaxDays) start++; most = Math.max(most, index - start + 1); });
  return most;
}
/** Derived schedules have no stored revision, so this stands in for one: it changes whenever the suggestion does. */
const derivedRevision = (template: readonly TemplateEntry[]) =>
  template.length ? 1_000_000_000 + createHash('sha256').update(JSON.stringify(template)).digest().readUInt32BE() : 0;
/** Requests over HTTP: reads give a derived schedule a revision that follows the suggested plan, and writes check it. */
type WriteOptions = Readonly<{ http?: boolean; installedApp?: boolean }>;
type Plans = ReadonlyMap<string, ResolvePlan>;
/** Everything a write needs from one replay: the open sessions before it, and the days it may no longer change. */
type Opened = Readonly<{ fixed: FixedDays; now: string; last: number; before: Slot[]; line: ReturnType<typeof timeline>;
  replay: (log: ScheduleDocument) => ReturnType<typeof timeline> }>;

/** Cover every read that can include a dated change, even after all stored pushes and one pending shift. */
function validationWindow(document: ScheduleDocument, now: string) {
  const horizonDay = dayNumber(horizon(now));
  const margin = pushedDays(document.changes) + scheduleShiftMaxDays + scheduleRangeMaxDays;
  const named = [...document.changes.flatMap(replayDays), ...(document.saves ?? []).map(save => dayNumber(save.effectiveFrom))];
  // Older logs can name days years apart. Include nearby weekly origins without expanding the gaps.
  const distant = named.filter(day => day > horizonDay).map(day => [day - margin, day + margin] as const);
  return { through: horizonDay + margin, distant, last: Math.max(horizonDay, ...named) + margin };
}

/**
 * Streaks and statistics never read this document: they count finished workouts only, so moving,
 * skipping or shifting a planned session cannot change them.
 */
export function createScheduleService(domain: Domain, options: Readonly<{
  clock?: () => number;
  registerArchiveHook?: boolean;
}> = {}) {
  const db = domain.db, clock = options.clock ?? Date.now;

  const activePlans = (accountId: string): Map<string, ResolvePlan & Suggestible> =>
    new Map(domain.plans(accountId).filter(plan => !plan.archived)
      .map(plan => [plan.id, { name: plan.name, legacy: !('schema' in plan), updatedAt: plan.updatedAt }]));

  const stored = (accountId: string): Row | undefined =>
    db.prepare('SELECT revision,data FROM documents WHERE account_id=? AND kind=?').get(accountId, scheduleDocumentKind) as Row | undefined;

  const decode = (row: Row): ScheduleDocument => {
    let value: unknown;
    try { value = JSON.parse(row.data) as unknown; } catch { throw new DomainError(503, 'stored_schedule_invalid'); }
    const parsed = scheduleDocument.safeParse(value);
    if (!parsed.success) throw new DomainError(503, 'stored_schedule_invalid');
    return parsed.data;
  };

  /** The derived template: the most recently updated active plan (legacy first) on spread weekdays. */
  const derive = (accountId: string, zone: string): ScheduleDocument => {
    const preferences = domain.document<Preferences>(accountId, 'preferences');
    const planId = [...activePlans(accountId)].sort((a, b) => bySuggestion(a, b) || a[0].localeCompare(b[0]))[0]?.[0];
    const template: TemplateEntry[] = planId ? derivedWeekdays(preferences.trainingDaysPerWeek).map(weekday => ({ weekday, planId })) : [];
    return { zone, template, changes: [] };
  };

  const current = (accountId: string, zone?: string): Current => {
    assertAccountActive(db, accountId);
    const row = stored(accountId);
    if (row) return { revision: row.revision, derived: false, document: decode(row) };
    return { revision: 0, derived: true, document: derive(accountId, assertTimeZone(zone ?? 'UTC')) };
  };

  const write = (accountId: string, state: Current, next: ScheduleDocument): number => {
    assertAccountActive(db, accountId);
    if (!db.inTransaction) throw new DomainError(503, 'schedule_transaction_required');
    const data = JSON.stringify(scheduleDocument.parse(next)), at = new Date(clock()).toISOString();
    if (state.derived) {
      if (stored(accountId)) throw new DomainError(409, 'stale_revision', 'Refresh the resource before editing.', { revision: stored(accountId)!.revision });
      db.prepare('INSERT INTO documents VALUES (?,?,1,?)').run(accountId, scheduleDocumentKind, data);
      db.prepare('INSERT INTO document_revisions VALUES (?,?,1,?,?)').run(accountId, scheduleDocumentKind, data, at);
      return 1;
    }
    const result = db.prepare('UPDATE documents SET data=?,revision=revision+1 WHERE account_id=? AND kind=? AND revision=?')
      .run(data, accountId, scheduleDocumentKind, state.revision);
    if (result.changes !== 1) throw new DomainError(409, 'stale_revision');
    db.prepare('INSERT INTO document_revisions VALUES (?,?,?,?,?)').run(accountId, scheduleDocumentKind, state.revision + 1, data, at);
    return state.revision + 1;
  };

  const today = (zone: string) => localDate(clock(), zone);
  /** Workouts by civil day in one zone, without those a record already holds or a zone change left behind. */
  const workoutsOn = (accountId: string, zone: string, from: string, to: string, fixed?: FixedDays): (Workout & { at: string })[] => {
    if (to < from) return [];
    const start = dayBoundaries(from, zone).dayStartAt, end = dayBoundaries(to, zone).dayEndAt;
    const held = new Set(fixed?.sessions.flatMap(session => session.workoutId ?? []));
    return (db.prepare(`SELECT id,plan_id,status,completed_at AS at FROM workout_sessions WHERE account_id=? AND status='completed' AND completed_at>=? AND completed_at<?
      UNION ALL SELECT id,plan_id,status,started_at AS at FROM workout_sessions WHERE account_id=? AND status='active' AND started_at>=? AND started_at<? ORDER BY at,id`)
      .all(accountId, start, end, accountId, start, end) as { id: string; plan_id: string; status: string; at: string }[])
      .filter(row => !held.has(row.id) && !(fixed?.workoutsFrom && row.at < fixed.workoutsFrom))
      .map(row => ({ id: row.id, planId: row.plan_id, at: row.at, date: localDate(row.at, zone), ...(row.status === 'active' ? { active: true } : {}) }));
  };
  const completed = (accountId: string, workoutId: string) =>
    (db.prepare('SELECT status FROM workout_sessions WHERE account_id=? AND id=?').get(accountId, workoutId) as { status: string } | undefined)?.status === 'completed';
  /** The first day the log still decides: today, unless a zone change moved the calendar back onto a passed day. */
  const openDay = (document: ScheduleDocument) => {
    const now = today(document.zone);
    return document.fixed ? latest(now, daysFrom(document.fixed.through, 1)) : now;
  };

  /**
   * The fixed days, with a workout recorded while in progress handed to the session of the later, still open day it was
   * completed on. Without such a session it keeps its record, as do workouts that were already completed when recorded.
   */
  const settled = (accountId: string, document: ScheduleDocument, plans: Plans): FixedDays | undefined => {
    const { fixed, zone } = document;
    if (!fixed) return undefined;
    const from = daysFrom(fixed.through, 1), now = openDay(document), crossed = new Map<string, string>();
    const rows = new Map((db.prepare(`SELECT id,started_at,completed_at FROM workout_sessions WHERE account_id=? AND status='completed' AND completed_at>=?`)
      .all(accountId, dayBoundaries(from, zone).dayStartAt) as { id: string; started_at: string; completed_at: string }[]).map(row => [row.id, row]));
    for (const session of fixed.sessions) {
      const row = session.workoutId ? rows.get(session.workoutId) : undefined;
      // A start on another date in this zone means the zone changed since, and the workout already has its day.
      if (row && localDate(row.started_at, zone) === session.date && localDate(row.completed_at, zone) > session.date) crossed.set(row.id, row.completed_at);
    }
    if (!crossed.size) return fixed;
    const without = (ids: ReadonlyMap<string, unknown>): FixedDays => ({ ...fixed, sessions: fixed.sessions.map(({ workoutId, ...session }) =>
      workoutId && !ids.has(workoutId) ? { ...session, workoutId } : session) });
    const kept = new Set(fixed.sessions.map(session => session.sessionId)), changedAt = new Map(document.changes.map(change => [change.id, change.createdAt]));
    const first = dayNumber(from), last = dayNumber(now), slots = timeline(document, plans, first, last).sessions(first, last).filter(slot => !kept.has(idOf(slot)));
    // A session added or changed after the workout was completed cannot take it from its record.
    return without(new Map([...assign(slots, workoutsOn(accountId, zone, from, now, without(crossed)))].flatMap(([slot, { id }]) =>
      crossed.has(id) && !(slot.changeId && changedAt.get(slot.changeId)! > crossed.get(id)!) ? [[id, slot] as const] : [])));
  };

  const requireActive = (accountId: string, plans: ReadonlyMap<string, unknown>, planId: string) => {
    if (plans.has(planId)) return;
    const known = db.prepare('SELECT archived FROM plans WHERE account_id=? AND id=?').get(accountId, planId) as { archived: number } | undefined;
    throw known ? new DomainError(409, 'plan_archived') : new DomainError(422, 'unknown_schedule_plan');
  };

  function templateFrom(accountId: string, template: readonly TemplateEntry[], zone: string) {
    const row = db.prepare(`SELECT a.created_at AS accountDate, min(p.created_at) AS planDate
      FROM form_accounts a LEFT JOIN plans p ON p.account_id=a.id AND p.id IN (SELECT value FROM json_each(?))
      WHERE a.id=? GROUP BY a.id`).get(JSON.stringify(template.map(entry => entry.planId)), accountId) as
      { accountDate: string; planDate: string | null };
    return latest(localDate(row.accountDate, zone), localDate(row.planDate ?? row.accountDate, zone));
  }

  /** Whether the days before the first record were only ever suggested. Older schedules began with a chosen weekly plan instead. */
  const beganSuggested = (accountId: string) => !stored(accountId) ||
    db.prepare("SELECT json_type(data,'$.fixed') FROM document_revisions WHERE account_id=? AND kind=? AND revision=1").pluck().get(accountId, scheduleDocumentKind) === 'object';

  /**
   * Passed days that were only suggested, each with the plan suggested on that day: as its first workout was recorded,
   * or else as the day ended. A plan edited since then changes the suggestion for later days only.
   */
  function suggested(accountId: string, template: readonly TemplateEntry[], zone: string, from: string, to: string): ScheduleDay[] {
    if (to < from) return [];
    const workouts = workoutsOn(accountId, zone, from, to), plans = new Map<string, ResolvePlan>(domain.plans(accountId).map(plan => [plan.id, { name: plan.name }]));
    const edits = (db.prepare(`SELECT plan_id AS planId,created_at AS updatedAt,json_extract(data,'$.archived') AS archived,json_type(data,'$.schema') AS source
      FROM plan_revisions WHERE account_id=? ORDER BY created_at,rowid`).all(accountId) as { planId: string; updatedAt: string; archived: number | null; source: string | null }[])
      .map(edit => ({ ...edit, legacy: edit.source === null, date: localDate(edit.updatedAt, zone) }));
    const known = new Map<string, Suggestible>(), spans: { from: string; to: string; template: readonly TemplateEntry[] }[] = [];
    const weekdays = template.length ? template : derivedWeekdays(domain.document<Preferences>(accountId, 'preferences').trainingDaysPerWeek).map(weekday => ({ weekday, planId: '' }));
    let next = 0;
    const pick = (until: (edit: (typeof edits)[number]) => boolean) => {
      for (; next < edits.length && until(edits[next]!); next++) {
        const edit = edits[next]!;
        if (edit.archived) known.delete(edit.planId); else known.set(edit.planId, edit);
      }
      return [...known].sort(bySuggestion)[0]?.[0];
    };
    for (let date = from; date <= to; date = daysFrom(date, 1)) {
      const played = workouts.find(workout => workout.date === date);
      const planId = (played && pick(edit => edit.updatedAt <= played.at)) ?? pick(edit => edit.date <= date);
      const week = planId ? weekdays.map(entry => ({ ...entry, planId })) : template, last = spans.at(-1);
      if (last && last.template[0]?.planId === week[0]?.planId) last.to = date; else spans.push({ from: date, to: date, template: week });
    }
    return spans.flatMap(span => resolveSchedule({ ...span, changes: [], plans, workouts, templateFrom: templateFrom(accountId, span.template, zone), shared: true }));
  }

  /** Days before the first record, which had no dated change. */
  function earlierDays(accountId: string, fixed: FixedDays, from: string, to: string): ScheduleDay[] {
    if (to < from) return [];
    if (beganSuggested(accountId)) return suggested(accountId, fixed.before, fixed.zone, from, to);
    return resolveSchedule({ template: fixed.before, changes: [], plans: new Map(domain.plans(accountId).map(plan => [plan.id, { name: plan.name }])),
      templateFrom: templateFrom(accountId, fixed.before, fixed.zone), workouts: workoutsOn(accountId, fixed.zone, from, to), from, to, shared: true });
  }

  function read(accountId: string, query: ScheduleQuery, options: WriteOptions = {}): ScheduleView {
    const from = assertCivilDate(query.from), to = assertCivilDate(query.to);
    if (to < from) throw new DomainError(422, 'invalid_schedule_range');
    if (dayNumber(to) - dayNumber(from) + 1 > scheduleRangeMaxDays) throw new DomainError(422, 'schedule_range_too_large');
    if (query.zone !== undefined) assertTimeZone(query.zone);
    const state = current(accountId, query.zone), { document } = state, { zone, changes } = document, plans = activePlans(accountId), fixed = settled(accountId, document, plans);
    const save = document.saves?.at(-1);
    let days: ScheduleDay[];
    if (!fixed) {
      const openFrom = state.derived ? latest(from, today(zone)) : from;
      days = [...state.derived ? suggested(accountId, document.template, zone, from, earliest(to, daysFrom(today(zone), -1))) : [],
        ...openFrom > to ? [] : resolveSchedule({ ...document, plans, templateFrom: templateFrom(accountId, document.template, zone),
          workouts: workoutsOn(accountId, zone, openFrom, to), from: openFrom, to, shared: true })];
    } else {
      const all = new Map<string, ResolvePlan>(domain.plans(accountId).map(plan => [plan.id, { name: plan.name }]));
      const beforeTo = earliest(to, daysFrom(fixed.from, -1)), openFrom = latest(from, daysFrom(fixed.through, 1));
      const earlier = earlierDays(accountId, fixed, from, beforeTo);
      const records = fixed.sessions.filter(session => session.date >= from && session.date <= to).map((session): ScheduleDay => {
        const { workoutId, skipped, ...day } = session as FixedDays['sessions'][number] & Pick<ScheduleDay, 'added'>;
        return { ...day, planName: all.get(day.planId)!.name, status: workoutId && completed(accountId, workoutId) ? 'done' : skipped ? 'skipped' : 'planned' } as ScheduleDay;
      });
      const open = openFrom > to ? [] : resolveSchedule({ ...document, plans, hidden: new Set(fixed.sessions.map(session => session.sessionId)),
        workouts: workoutsOn(accountId, zone, openFrom, to, fixed), from: openFrom, to });
      const order = new Map(changes.map((change, index) => [`a:${change.id}`, index + 1]));
      const position = (day: ScheduleDay) => order.get(day.sessionId) ?? 0;
      days = [...earlier, ...records, ...open].sort((a, b) => a.date.localeCompare(b.date) || position(a) - position(b)
        || (a.movedFrom ?? a.date).localeCompare(b.movedFrom ?? b.date) || a.planId.localeCompare(b.planId));
    }
    return { revision: options.http && state.derived ? derivedRevision(document.template) : state.revision, derived: state.derived, zone, today: today(zone),
      template: save?.template ?? document.template, ...(save ? { effectiveFrom: save.effectiveFrom } : {}), changes, days };
  }

  /** Replays the log once and writes down every day that has passed and every session whose workout has started. */
  function openLog(accountId: string, document: ScheduleDocument, plans: Plans, undone?: ScheduleChange): Opened {
    const now = openDay(document), was = settled(accountId, document, plans);
    const from = was ? daysFrom(was.through, 1) : earliest(now, ...document.changes.flatMap(changeDates));
    const first = dayNumber(from), { through, distant, last } = validationWindow(document, now);
    const replay = (log: ScheduleDocument) => timeline(log, plans, first - scheduleShiftMaxDays, through, distant);
    const line = replay(undone ? { ...document, changes: document.changes.slice(0, -1) } : document);
    const without = undone ? line.sessions(first, last) : undefined;
    if (undone) line.apply(undone);
    const known = new Set(was?.sessions.map(session => session.sessionId));
    const sessions = line.sessions(first, last).filter(slot => !known.has(idOf(slot)));
    const today = sessions.filter(slot => slot.date <= dayNumber(now)), workouts = assign(today, workoutsOn(accountId, document.zone, from, now, was), !was);
    const records = today.filter(slot => slot.date < dayNumber(now) || workouts.has(slot));
    const fixed: FixedDays = { ...was ?? { from, zone: document.zone, before: document.template.filter(entry => plans.has(entry.planId)) }, through: daysFrom(now, -1),
      sessions: [...was?.sessions ?? [], ...records.map(slot => ({ date: civilFromDay(slot.date), sessionId: idOf(slot), planId: slot.planId,
        ...(slot.skipped ? { skipped: true as const } : {}), ...(slot.date !== slot.origin ? { movedFrom: civilFromDay(slot.origin) } : {}),
        ...(slot.time ? { time: slot.time } : {}), ...(slot.changeId ? { changeId: slot.changeId } : {}), ...(slot.addedBy ? { added: true as const } : {}),
        ...(workouts.has(slot) ? { workoutId: workouts.get(slot)!.id } : {}) }))] };
    return { fixed, now, last, replay, before: line.sessions(dayNumber(now), last), line: without ? { ...line, sessions: (a, b) => without.filter(slot => slot.date >= a && slot.date <= b) } : line };
  }
  /** Sessions a write may still change, on or after today. */
  const openSessions = ({ fixed }: Opened, slots: readonly Slot[]) => {
    const kept = new Set(fixed.sessions.map(session => session.sessionId));
    return slots.filter(slot => !kept.has(idOf(slot)));
  };

  /** Stores a log whose open days are `after`. Refused when that would displace a session whose workout has started. */
  function store(accountId: string, state: Current, opened: Opened, next: ScheduleDocument, after: readonly Slot[]): number {
    const { fixed, now, before } = opened;
    for (const session of fixed.sessions) {
      if (!session.workoutId || session.date < now) continue;
      const old = before.find(slot => idOf(slot) === session.sessionId), slot = after.find(entry => idOf(entry) === session.sessionId);
      if (!old || (slot && slot.date === old.date && slot.skipped === old.skipped && JSON.stringify(slot.time) === JSON.stringify(old.time))) continue;
      refuseWorkout(accountId, session.workoutId);
    }
    const first = daysFrom(now, 1 - scheduleRangeMaxDays);
    const past = fixed.sessions.filter(session => session.date >= first).map(session => dayNumber(session.date));
    // Before the first fixed record, reads still include the old weekly plan, even for archived plans.
    past.push(...earlierDays(accountId, fixed, first, daysFrom(fixed.from, -1)).map(day => dayNumber(day.date)));
    const rows = (slots: readonly Slot[]) => fullestRead([...past, ...openSessions(opened, slots).map(slot => slot.date)].sort((a, b) => a - b));
    const count = rows(after);
    if (count > scheduleSessionsMax && count > rows(before)) throw new DomainError(422, 'schedule_session_limit', 'There are too many sessions around that day.');
    return write(accountId, state, { ...next, fixed: { ...fixed, ...next.fixed?.workoutsFrom ? { workoutsFrom: next.fixed.workoutsFrom } : {} } });
  }
  function refuseWorkout(accountId: string, workoutId: string): never {
    throw completed(accountId, workoutId) ? new DomainError(409, 'schedule_session_finished', 'That would change a completed session.')
      : new DomainError(409, 'schedule_session_started', 'That would change a session in progress.');
  }

  /** Archiving a plan takes its sessions off the open days, so earlier days are kept first and older requests go stale. */
  function beforePlanArchive(accountId: string, planId: string) {
    const row = stored(accountId);
    if (!row?.data.includes(planId)) return;
    const state = current(accountId), opened = openLog(accountId, state.document, activePlans(accountId));
    // The archive only removes open sessions. Started workouts stay in the fixed records.
    const recorded = new Set(opened.fixed.sessions.map(session => session.sessionId));
    const after = opened.before.filter(slot => slot.planId !== planId || recorded.has(idOf(slot)));
    store(accountId, state, opened, state.document, after);
  }
  if (options.registerArchiveHook !== false) domain.beforePlanArchive = beforePlanArchive;

  /** A derived schedule has no stored revision. Requests that name only a date must show which suggestion they saw. */
  const checkRevision = (state: Current, expected: number, options: WriteOptions, dateOnly = false) => {
    if (!options.http || !state.derived || (expected === 0 && !dateOnly)) return revision(state.revision, expected);
    revision(derivedRevision(state.document.template), expected);
  };

  /**
   * Plans the weeks from `effectiveFrom` (default today); every earlier day stays as it was. Once any workout was
   * started or completed today, today stays too and the new plan starts tomorrow. An installed app cannot show or
   * send a start date, so its edit of a plan that is still waiting to start keeps that date.
   */
  function putTemplate(accountId: string, input: TemplatePut, options: WriteOptions = {}) {
    const zone = assertTimeZone(input.zone);
    const state = current(accountId, zone), { document } = state;
    checkRevision(state, input.expectedRevision, options);
    const plans = activePlans(accountId);
    for (const entry of input.template) requireActive(accountId, plans, entry.planId);
    const now = today(zone), waiting = options.installedApp ? document.saves?.at(-1)?.effectiveFrom : undefined;
    const wanted = input.effectiveFrom === undefined ? latest(now, waiting ?? now) : assertCivilDate(input.effectiveFrom);
    if (wanted < now) throw new DomainError(422, 'schedule_date_in_past');
    if (wanted > horizon(now)) throw new DomainError(422, 'schedule_effective_too_far');
    // A new zone may already be on another date; neither zone's today may lose what happened on it.
    const effectiveFrom = latest(wanted, openDay(document), ...[document.zone, zone].map(place => {
      const day = today(place);
      return playedOn(accountId, place, day) ? daysFrom(day, 1) : day;
    }));
    const template = [...input.template].sort((a, b) => a.weekday - b.weekday), after = document.changes.at(-1)?.id ?? null;
    const opened = openLog(accountId, document, plans), first = dayNumber(opened.now);
    // With no change in between, a save replaces waiting ones it starts before.
    let kept = [...document.saves ?? []];
    while (kept.length && kept.at(-1)!.after === after && kept.at(-1)!.effectiveFrom >= effectiveFrom) kept.pop();
    let line = opened.line;
    if (kept.length !== (document.saves?.length ?? 0)) line = opened.replay({ ...document, saves: kept });
    if (kept.length >= scheduleSavesMax) {
      // Saves a later one replaced on days that have all passed decide nothing any more.
      const needed = kept.filter((_, index) => !kept.slice(index + 1).some(save => save.effectiveFrom <= opened.now));
      const shorter = opened.replay({ ...document, saves: needed });
      if (needed.length >= scheduleSavesMax || JSON.stringify(shorter.sessions(first, opened.last)) !== JSON.stringify(line.sessions(first, opened.last)))
        throw new DomainError(422, 'schedule_weekly_limit', 'There are too many weekly plans waiting to start.');
      kept = needed; line = shorter;
    }
    line.save(template, effectiveFrom);
    const next: ScheduleDocument = { ...document, zone, saves: [...kept, { template, effectiveFrom, after }],
      ...(zone !== document.zone ? { fixed: { ...opened.fixed, workoutsFrom: new Date(clock()).toISOString() } } : {}) };
    return { revision: store(accountId, state, opened, next, line.sessions(first, opened.last)), zone, template, effectiveFrom };
  }

  /** Whether any workout was started or completed on one civil date. */
  const playedOn = (accountId: string, zone: string, date: string): boolean => {
    const { dayStartAt: a, dayEndAt: b } = dayBoundaries(date, zone);
    return db.prepare('SELECT 1 FROM workout_sessions WHERE account_id=? AND ((started_at>=? AND started_at<?) OR (completed_at>=? AND completed_at<?)) LIMIT 1')
      .get(accountId, a, b, a, b) !== undefined;
  };

  function addChange(accountId: string, input: ChangeCreate, options: WriteOptions = {}) {
    const state = current(accountId, input.zone), { document } = state, { changes } = document;
    const dateOnly = input.kind === 'shift' ||
      ((input.kind === 'move' || input.kind === 'skip' || input.kind === 'time') && input.sessionId === undefined);
    checkRevision(state, input.expectedRevision, options, dateOnly);
    if (changes.length >= scheduleChangesMax) throw new DomainError(422, 'schedule_change_limit');
    const plans = activePlans(accountId), now = openDay(document);
    if (input.kind !== 'putBack') for (const date of changeDates(input)) {
      if (assertCivilDate(date) < now) throw new DomainError(422, 'schedule_date_in_past');
      if (date > horizon(now)) throw new DomainError(422, input.kind === 'add' ? 'schedule_add_too_far' : 'schedule_date_too_far');
    }
    if (input.kind === 'add') requireActive(accountId, plans, input.planId);
    if (input.kind === 'move') {
      const distance = Math.abs(dayNumber(input.toDate) - dayNumber(input.fromDate));
      if (distance === 0) throw new DomainError(422, 'schedule_move_same_date');
      if (distance > scheduleMoveMaxDays) throw new DomainError(422, 'schedule_move_too_far');
    }
    if (input.kind === 'shift' && input.until !== undefined) {
      if (assertCivilDate(input.until) < input.fromDate) throw new DomainError(422, 'schedule_shift_until_before_start');
      if (input.until > horizon(now)) throw new DomainError(422, 'schedule_shift_until_too_far');
    }
    const opened = openLog(accountId, document, plans), { before, fixed } = opened;
    const held = new Map(fixed.sessions.flatMap(session => session.workoutId && session.date >= now ? [[session.sessionId, session.workoutId]] : []));
    const plannedOn = (date: string) => before.filter(slot => !slot.skipped && slot.date === dayNumber(date));
    const { expectedRevision: _expected, zone: _zone, ...fields } = input;
    let filled: Record<string, unknown> = fields;
    if (input.kind === 'putBack') filled = { kind: 'putBack', ...putBack(input, before, held) };
    else if (input.kind === 'shift' && input.until !== undefined) {
      // Nothing is dropped or spilled: the person chooses the unbounded shift instead.
      const until = dayNumber(input.until), sessions = before.filter(slot => !slot.skipped && slot.date >= dayNumber(input.fromDate) && slot.date <= until && slot.date + input.days > until);
      if (sessions.length) throw new DomainError(422, 'shift_overflow', 'Some sessions would move past the end date.',
        { until: input.until, sessions: sessions.map(slot => ({ ...ref(slot), toDate: civilFromDay(slot.date + input.days) })) });
    } else if (input.kind === 'move' || input.kind === 'skip' || input.kind === 'time') {
      const onDate = plannedOn(input.fromDate), source = input.sessionId === undefined ? onDate[0] : onDate.find(slot => idOf(slot) === input.sessionId);
      if (!source) throw new DomainError(409, 'schedule_no_session_on_date');
      // Installed apps name only a date. Guessing which of several sessions they mean would change the wrong one.
      const single = (sessions: readonly unknown[], date: string) => {
        if (dateOnly && sessions.length > 1) throw new DomainError(409, 'schedule_session_ambiguous',
          'That day has more than one session. Update the app to change one of them.', { date });
      };
      single(onDate, input.fromDate);
      if (held.has(idOf(source))) refuseWorkout(accountId, held.get(idOf(source))!);
      // The change records the session it is for, so it keeps meaning that one whatever is saved later.
      filled = { ...fields, sessionId: idOf(source) };
      if (input.kind === 'move') {
        const occupants = plannedOn(input.toDate);
        if (input.onConflict !== undefined) single(occupants, input.toDate);
        else if (occupants[0]) throw new DomainError(409, 'schedule_date_occupied', 'That day already has a session.',
          { date: input.toDate, planId: occupants[0].planId, choices: ['swap', 'shift'] });
        if (!occupants.length) delete filled.onConflict;
      }
    }
    const change = { id: randomUUID(), createdAt: new Date(clock()).toISOString(), ...filled } as ScheduleChange;
    opened.line.apply(change);
    const next = store(accountId, state, opened, { ...document, changes: [...changes, change] }, opened.line.sessions(dayNumber(now), opened.last));
    return { revision: next, change };

    /** Put back restores a skipped session or takes a one-off off, wherever that session is now. */
    function putBack(target: Extract<ChangeCreate, { kind: 'putBack' }>, slots: readonly Slot[], workouts: ReadonlyMap<string, string>) {
      const named = 'sessionId' in target ? slots.find(slot => idOf(slot) === target.sessionId) : undefined;
      if ('sessionId' in target && !named) throw new DomainError(404, 'schedule_session_not_found');
      const prior = changes.find(entry => entry.id === ('changeId' in target ? target.changeId : named!.skipped ? named!.changeId : named!.addedBy));
      if (!prior && 'changeId' in target) throw new DomainError(404, 'schedule_change_not_found');
      if (!prior || (prior.kind !== 'skip' && prior.kind !== 'add')) throw new DomainError(422, 'put_back_unsupported');
      const session = slots.find(slot => prior.kind === 'add' ? slot.addedBy === prior.id : slot.skipped && slot.changeId === prior.id);
      if (!session) {
        if ((prior.kind === 'add' ? prior.toDate : prior.fromDate) < now) throw new DomainError(422, 'schedule_date_in_past');
        const altered = prior.kind === 'skip' ? slots.find(slot => idOf(slot) === prior.sessionId)?.changeId : undefined;
        const conflictingChangeId = altered ?? changes.findLast(change => change.kind === 'putBack' && change.changeId === prior.id)?.id;
        throw new DomainError(409, 'put_back_conflict', 'That session has changed since.',
          { changeId: prior.id, reason: 'superseded', ...(conflictingChangeId ? { conflictingChangeId } : {}) });
      }
      const workout = workouts.get(idOf(session));
      if (workout) {
        const reason = completed(accountId, workout) ? 'logged' : 'started';
        throw new DomainError(409, 'put_back_conflict', `That session has been ${reason}.`, { changeId: prior.id, reason });
      }
      return { changeId: prior.id, fromDate: civilFromDay(session.date) };
    }
  }

  /** Only the newest change can be undone, so nothing later was ever built on it. Older ones are reversed by a new change. */
  function removeChange(accountId: string, changeId: string, expectedRevision: number) {
    const state = current(accountId), { document } = state, now = openDay(document);
    revision(state.revision, expectedRevision);
    const change = document.changes.find(entry => entry.id === changeId);
    if (!change) throw new DomainError(404, 'schedule_change_not_found');
    for (const date of changeDates(change)) if (date < now) throw new DomainError(422, 'schedule_date_in_past');
    if (change !== document.changes.at(-1) || document.saves?.at(-1)?.after === changeId)
      throw new DomainError(409, 'schedule_undo_not_latest', 'Only the latest change can be undone. Make a new change instead.');
    const opened = openLog(accountId, document, activePlans(accountId), change);
    const next = store(accountId, state, opened, { ...document, changes: document.changes.slice(0, -1) }, opened.line.sessions(dayNumber(now), opened.last));
    return { revision: next, removed: change };
  }

  return Object.freeze({ read, putTemplate, addChange, removeChange });
}
