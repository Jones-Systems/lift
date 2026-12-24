import { randomUUID } from 'node:crypto';
import { assertCivilDate, assertTimeZone, dayBoundaries, localDate } from '../activity/calendar.js';
import type { Domain } from '../domain.js';
import { DomainError, revision } from '../errors.js';
import { assertAccountActive } from '../lifecycle/guards.js';
import type { Preferences } from '../schemas.js';
import { changeDates, civilFromDay, dayNumber, derivedWeekdays, disturbs, plannedOn, pushedDays, putBackTarget, replay, resolveSchedule, sessionById, visible,
  type ResolvePlan, type Slot, type Spill, type Workouts } from './resolve.js';
import { scheduleChangesMax, scheduleDocument, scheduleDocumentKind, scheduleHorizonDays, scheduleMoveMaxDays, scheduleRangeMaxDays, scheduleSavesMax, scheduleSessionsMax,
  type ChangeCreate, type ScheduleChange, type ScheduleDocument, type ScheduleView, type TemplateEntry, type TemplatePut } from './schemas.js';

type Row = { revision: number; data: string };
type Current = { revision: number; derived: boolean; document: ScheduleDocument };
export type ScheduleQuery = Readonly<{ from: string; to: string; zone?: string | undefined }>;
export type ScheduleService = ReturnType<typeof createScheduleService>;

const daysFrom = (date: string, days: number) => civilFromDay(dayNumber(date) + days);
const latest = (...dates: string[]) => dates.reduce((a, b) => a > b ? a : b);
const earliest = (...dates: string[]) => dates.reduce((a, b) => a < b ? a : b);
/** Every date a stored schedule names. */
const namedDates = (document: ScheduleDocument) => [...(document.saves ?? []).map(save => save.effectiveFrom),
  ...document.changes.flatMap(change => [...changeDates(change), ...(change.kind === 'shift' && change.until ? [change.until] : [])])];
/** The most sessions any one read could return. */
function fullestRead(slots: readonly Slot[]): number {
  let start = 0, most = 0;
  slots.forEach((slot, index) => { while (slot.date - slots[start]!.date >= scheduleRangeMaxDays) start++; most = Math.max(most, index - start + 1); });
  return most;
}
const newSpill = (before: ReadonlyMap<string, Spill[]>, after: ReadonlyMap<string, Spill[]>) => {
  for (const [changeId, sessions] of after) {
    const added = sessions.filter(session => !before.get(changeId)?.some(known => known.sessionId === session.sessionId));
    if (added.length) return { changeId, sessions: added };
  }
  return undefined;
};

/**
 * Streaks and statistics never read this document: they count finished workouts only, so moving,
 * skipping or shifting a planned session cannot change them.
 */
export function createScheduleService(domain: Domain, options: Readonly<{ clock?: () => number }> = {}) {
  const db = domain.db, clock = options.clock ?? Date.now;

  const activePlans = (accountId: string): Map<string, ResolvePlan & { legacy: boolean; updatedAt: string }> =>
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
    const candidates = [...activePlans(accountId)].sort(([aId, a], [bId, b]) =>
      Number(b.legacy) - Number(a.legacy) || b.updatedAt.localeCompare(a.updatedAt) || aId.localeCompare(bId));
    const planId = candidates[0]?.[0];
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
  const notPast = (zone: string, ...dates: string[]) => {
    const now = today(zone);
    for (const date of dates) if (assertCivilDate(date) < now) throw new DomainError(422, 'schedule_date_in_past');
  };
  /** Workouts by civil day: finished ones on the day they were completed, active ones on the day they were started. */
  const workoutsOn = (accountId: string, zone: string, from: string, to: string) => {
    const start = dayBoundaries(from, zone).dayStartAt, end = dayBoundaries(to, zone).dayEndAt;
    const on = (status: 'completed' | 'active', column: 'completed_at' | 'started_at') =>
      (db.prepare(`SELECT plan_id,${column} AS at FROM workout_sessions WHERE account_id=? AND status=? AND ${column}>=? AND ${column}<?`)
        .all(accountId, status, start, end) as { plan_id: string; at: string }[]).map(row => `${localDate(row.at, zone)}|${row.plan_id}`);
    return { finished: on('completed', 'completed_at'), active: on('active', 'started_at') } satisfies Workouts;
  };

  const requireActive = (accountId: string, plans: ReadonlyMap<string, unknown>, planId: string) => {
    if (plans.has(planId)) return;
    const known = db.prepare('SELECT archived FROM plans WHERE account_id=? AND id=?').get(accountId, planId) as { archived: number } | undefined;
    throw known ? new DomainError(409, 'plan_archived') : new DomainError(422, 'unknown_schedule_plan');
  };

  function read(accountId: string, query: ScheduleQuery): ScheduleView {
    const from = assertCivilDate(query.from), to = assertCivilDate(query.to);
    if (to < from) throw new DomainError(422, 'invalid_schedule_range');
    if (dayNumber(to) - dayNumber(from) + 1 > scheduleRangeMaxDays) throw new DomainError(422, 'schedule_range_too_large');
    if (query.zone !== undefined) assertTimeZone(query.zone);
    const state = current(accountId, query.zone), document = state.document, { zone, changes } = document, plans = activePlans(accountId);
    const days = resolveSchedule({ ...document, plans, finished: workoutsOn(accountId, zone, from, to).finished, from, to });
    const save = document.saves?.at(-1);
    return { revision: state.revision, derived: state.derived, zone, today: today(zone), template: save?.template ?? document.template,
      ...(save ? { effectiveFrom: save.effectiveFrom } : {}), changes, days };
  }

  /**
   * The one way to store a schedule. Compares every affected day before and after, and refuses the write when a
   * completed, started or past session would move, disappear or change; when an earlier bounded push back would no
   * longer fit; or when one read could hold more sessions than installed apps accept.
   */
  function store(accountId: string, state: Current, next: ScheduleDocument, plans: ReadonlyMap<string, ResolvePlan>, undone: readonly ScheduleChange[] = []): number {
    const { document } = state, now = today(document.zone), dates = [...namedDates(document), ...namedDates(next)];
    // An undo replays the changes made after it, which may name days that have passed since.
    const first = dayNumber(earliest(daysFrom(now, 1 - scheduleRangeMaxDays), ...undone.flatMap(changeDates)));
    const last = dayNumber(latest(now, ...dates)) + pushedDays(next.changes) + scheduleRangeMaxDays;
    const was = replay(document, plans, first, last), will = replay(next, plans, first, last);
    const before = visible(was.slots, plans, first, last), after = visible(will.slots, plans, first, last), end = dayNumber(now);
    const disturbed = disturbs(before.filter(slot => slot.date <= end), after.filter(slot => slot.date <= end),
      workoutsOn(accountId, document.zone, civilFromDay(first), now), now);
    if (disturbed) {
      const { reason, session } = disturbed, details = { date: session.date, sessionId: session.sessionId };
      if (reason === 'past') throw new DomainError(422, 'schedule_date_in_past', 'That would change a day that has passed.', details);
      throw reason === 'finished' ? new DomainError(409, 'schedule_session_finished', 'That would change a completed session.', details)
        : new DomainError(409, 'schedule_session_started', 'That would change a session in progress.', details);
    }
    const spill = newSpill(was.spills, will.spills);
    if (spill) throw new DomainError(409, 'schedule_change_conflict', 'A later push back has no room for that session. Undo the push back first.',
      { conflictingChangeId: spill.changeId, sessions: spill.sessions });
    const rows = fullestRead(after);
    if (rows > scheduleSessionsMax && rows > fullestRead(before)) throw new DomainError(422, 'schedule_session_limit', 'There are too many sessions around that day.');
    return write(accountId, state, next);
  }

  /**
   * Plans the weeks from `effectiveFrom` (default today); every earlier day stays as it was. Once any workout was
   * started or completed today, today stays too and the new plan starts tomorrow. An installed app cannot show or
   * send a start date, so its edit of a plan that is still waiting to start keeps that date.
   */
  function putTemplate(accountId: string, input: TemplatePut, options: Readonly<{ installedApp?: boolean }> = {}) {
    const zone = assertTimeZone(input.zone);
    const state = current(accountId, zone), { document } = state;
    revision(state.revision, input.expectedRevision);
    const plans = activePlans(accountId);
    for (const entry of input.template) requireActive(accountId, plans, entry.planId);
    const now = today(zone), waiting = options.installedApp ? document.saves?.at(-1)?.effectiveFrom : undefined;
    const wanted = input.effectiveFrom === undefined ? latest(now, waiting ?? now) : assertCivilDate(input.effectiveFrom);
    if (wanted < now) throw new DomainError(422, 'schedule_date_in_past');
    if (dayNumber(wanted) - dayNumber(now) > scheduleHorizonDays) throw new DomainError(422, 'schedule_effective_too_far');
    // A new zone may already be on another date; neither zone's today may lose what happened on it.
    const effectiveFrom = latest(wanted, ...[document.zone, zone].map(place => {
      const day = today(place), { finished, active } = workoutsOn(accountId, place, day, day);
      return finished.length + active.length || startedOn(accountId, place, day) ? daysFrom(day, 1) : day;
    }));
    const template = [...input.template].sort((a, b) => a.weekday - b.weekday), after = document.changes.at(-1)?.id ?? null;
    // With no change in between, a save replaces waiting ones it starts before.
    const kept = [...document.saves ?? []];
    while (kept.length && kept.at(-1)!.after === after && kept.at(-1)!.effectiveFrom >= effectiveFrom) kept.pop();
    const saves = fitSaves(document, kept, now, plans);
    const next = store(accountId, state, { ...document, zone, saves: [...saves, { template, effectiveFrom, after }] }, plans);
    return { revision: next, zone, template, effectiveFrom };
  }

  /** Whether any workout was started on one civil date, whatever became of it. */
  const startedOn = (accountId: string, zone: string, date: string): boolean => {
    const { dayStartAt, dayEndAt } = dayBoundaries(date, zone);
    return db.prepare('SELECT 1 FROM workout_sessions WHERE account_id=? AND started_at>=? AND started_at<? LIMIT 1').get(accountId, dayStartAt, dayEndAt) !== undefined;
  };

  /** Makes room for one more save by dropping the oldest, only while no day from the last read range on changes. */
  function fitSaves(document: ScheduleDocument, saves: NonNullable<ScheduleDocument['saves']>, now: string, plans: ReadonlyMap<string, ResolvePlan>) {
    if (saves.length < scheduleSavesMax) return saves;
    const rest = saves.slice(saves.length - scheduleSavesMax + 1), first = dayNumber(daysFrom(now, -scheduleRangeMaxDays));
    const last = dayNumber(latest(now, ...namedDates(document))) + pushedDays(document.changes) + scheduleRangeMaxDays;
    const days = (list: typeof saves) => JSON.stringify(visible(replay({ ...document, saves: list }, plans, first, last).slots, plans, first, last));
    if (days(saves) !== days(rest)) throw new DomainError(422, 'schedule_weekly_limit', 'There are too many weekly plans waiting to start.');
    return rest;
  }

  function addChange(accountId: string, input: ChangeCreate) {
    const state = current(accountId, input.zone);
    revision(state.revision, input.expectedRevision);
    const document = state.document, { zone, changes } = document;
    if (changes.length >= scheduleChangesMax) throw new DomainError(422, 'schedule_change_limit');
    const plans = activePlans(accountId);
    const now = today(zone);
    let filled: Record<string, string> = {}, conflictFree = false;
    if (input.kind === 'putBack') {
      // Put back names the change to reverse, or a session whose latest change is that skip or one-off.
      let priorId = 'changeId' in input ? input.changeId : undefined;
      if ('sessionId' in input) {
        const session = sessionById(document, plans, input.sessionId);
        if (!session) throw new DomainError(404, 'schedule_session_not_found');
        priorId = session.changeId;
      }
      const prior = changes.find(entry => entry.id === priorId);
      if (!prior && 'changeId' in input) throw new DomainError(404, 'schedule_change_not_found');
      if (!prior || (prior.kind !== 'skip' && prior.kind !== 'add')) throw new DomainError(422, 'put_back_unsupported');
      const date = prior.kind === 'skip' ? prior.fromDate : prior.toDate;
      notPast(zone, date);
      const target = putBackTarget(document, plans, prior);
      if (!('session' in target)) throw new DomainError(409, 'put_back_conflict', 'That session has changed since.',
        { changeId: prior.id, reason: 'superseded', ...(target.supersededBy ? { conflictingChangeId: target.supersededBy } : {}) });
      filled = { changeId: prior.id, fromDate: date };
    } else {
      notPast(zone, ...changeDates(input));
    }
    if (input.kind === 'add') {
      requireActive(accountId, plans, input.planId);
      if (dayNumber(input.toDate) - dayNumber(now) > scheduleHorizonDays) throw new DomainError(422, 'schedule_add_too_far');
    } else if (input.kind !== 'putBack') {
      if (input.kind === 'move') {
        const distance = Math.abs(dayNumber(input.toDate) - dayNumber(input.fromDate));
        if (distance === 0) throw new DomainError(422, 'schedule_move_same_date');
        if (distance > scheduleMoveMaxDays) throw new DomainError(422, 'schedule_move_too_far');
      }
      if (input.kind === 'shift' && input.until !== undefined) {
        if (assertCivilDate(input.until) < input.fromDate) throw new DomainError(422, 'schedule_shift_until_before_start');
        if (dayNumber(input.until) - dayNumber(input.fromDate) > scheduleHorizonDays) throw new DomainError(422, 'schedule_shift_until_too_far');
      }
      if (input.kind !== 'shift') {
        const onDate = plannedOn(document, plans, input.fromDate);
        const source = input.sessionId === undefined ? onDate[0] : onDate.find(entry => entry.sessionId === input.sessionId);
        if (!source) throw new DomainError(409, 'schedule_no_session_on_date');
        // Installed apps name only a date. Guessing which of several sessions they mean would change the wrong one.
        const single = (sessions: readonly unknown[], date: string) => {
          if (input.sessionId === undefined && sessions.length > 1) throw new DomainError(409, 'schedule_session_ambiguous',
            'That day has more than one session. Update the app to change one of them.', { date });
        };
        single(onDate, input.fromDate);
        if (input.kind === 'move') {
          const occupants = plannedOn(document, plans, input.toDate);
          if (input.onConflict !== undefined) single(occupants, input.toDate);
          else if (occupants[0]) throw new DomainError(409, 'schedule_date_occupied', 'That day already has a session.',
            { date: input.toDate, planId: occupants[0].planId, choices: ['swap', 'shift'] });
          conflictFree = !occupants.length;
        }
        // The change records the session it is for, so it keeps meaning that one whatever is saved later.
        filled = { sessionId: source.sessionId };
      }
    }
    const { expectedRevision: _expected, zone: _zone, ...fields } = input;
    if (conflictFree && 'onConflict' in fields) delete fields.onConflict;
    // A Put back is stored by the change it reverses, however it was addressed.
    const change = { id: randomUUID(), createdAt: new Date(clock()).toISOString(), ...(input.kind === 'putBack' ? { kind: 'putBack' } : fields),
      ...filled } as ScheduleChange;
    const proposed = { ...document, changes: [...changes, change] };
    if (change.kind === 'shift' && change.until !== undefined) {
      // Nothing is dropped or spilled: the person chooses the unbounded shift instead.
      const day = dayNumber(change.fromDate), sessions = replay(proposed, plans, day, day).spills.get(change.id);
      if (sessions) throw new DomainError(422, 'shift_overflow', 'Some sessions would move past the end date.',
        { until: change.until, sessions: [...sessions].sort((a, b) => a.date.localeCompare(b.date)) });
    }
    try {
      return { revision: store(accountId, state, proposed, plans), change };
    } catch (error) {
      const reason = change.kind !== 'putBack' || !(error instanceof DomainError) ? undefined
        : error.code === 'schedule_session_finished' ? 'logged' : error.code === 'schedule_session_started' ? 'started' : undefined;
      if (!reason) throw error;
      throw new DomainError(409, 'put_back_conflict', reason === 'logged' ? 'That session has been logged.' : 'That session has been started.',
        { changeId: (change as Extract<ScheduleChange, { kind: 'putBack' }>).changeId, reason });
    }
  }

  function removeChange(accountId: string, changeId: string, expectedRevision: number) {
    const state = current(accountId), { document } = state;
    revision(state.revision, expectedRevision);
    const index = document.changes.findIndex(entry => entry.id === changeId), change = document.changes[index];
    if (!change) throw new DomainError(404, 'schedule_change_not_found');
    notPast(document.zone, ...changeDates(change));
    // Weekly saves made after it keep their place in the order.
    const previous = document.changes[index - 1]?.id ?? null;
    const saves = document.saves?.map(save => save.after === changeId ? { ...save, after: previous } : save);
    const next = store(accountId, state, { ...document, changes: document.changes.filter(entry => entry !== change), ...(saves ? { saves } : {}) },
      activePlans(accountId), document.changes.slice(index));
    return { revision: next, removed: change };
  }

  return Object.freeze({ read, putTemplate, addChange, removeChange });
}
