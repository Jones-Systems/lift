import { randomUUID } from 'node:crypto';
import { assertCivilDate, assertTimeZone, dayBoundaries, localDate } from '../activity/calendar.js';
import type { Domain } from '../domain.js';
import { DomainError, revision } from '../errors.js';
import { assertAccountActive } from '../lifecycle/guards.js';
import type { Preferences } from '../schemas.js';
import { changeDates, civilFromDay, dayNumber, derivedWeekdays, plannedOn, putBackTarget, resolveSchedule, sessionById, shiftOverflow, type ResolvePlan, type SessionRef } from './resolve.js';
import { scheduleChangesMax, scheduleDocument, scheduleDocumentKind, scheduleHorizonDays, scheduleMoveMaxDays, schedulePreviousTemplatesMax, scheduleRangeMaxDays,
  type ChangeCreate, type PreviousTemplate, type ScheduleChange, type ScheduleDocument, type ScheduleView, type TemplateEntry, type TemplatePut } from './schemas.js';

type Row = { revision: number; data: string };
type Current = { revision: number; derived: boolean; document: ScheduleDocument };
export type ScheduleQuery = Readonly<{ from: string; to: string; zone?: string | undefined }>;
export type ScheduleService = ReturnType<typeof createScheduleService>;

/**
 * Earlier templates after a new one takes effect on `from`: every period that started before `from`
 * ends there at the latest, and periods starting on or after it are replaced. Oldest periods beyond
 * the cap are dropped (they only describe long-past days); a leading empty template adds nothing.
 */
export function supersede(document: Readonly<Pick<ScheduleDocument, 'template' | 'effectiveFrom' | 'previous'>>, from: string): PreviousTemplate[] {
  // Each period covers [start, end); '' stands for "always" and sorts before every date.
  const periods: { template: TemplateEntry[]; start: string; end: string | null }[] = [];
  let start = '';
  for (const period of document.previous ?? []) { periods.push({ template: period.template, start, end: period.until }); start = period.until; }
  const opens = document.effectiveFrom && document.effectiveFrom > start ? document.effectiveFrom : start;
  if (opens > start) periods.push({ template: [], start, end: opens }); // days between periods had no template
  periods.push({ template: document.template, start: opens, end: null });
  const kept: PreviousTemplate[] = [];
  for (const period of periods) {
    if (period.start >= from) break;
    kept.push({ template: period.template, until: period.end === null || period.end > from ? from : period.end });
  }
  while (kept.length && !kept[0]!.template.length) kept.shift();
  return kept.slice(-schedulePreviousTemplatesMax);
}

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
  const finishedOn = (accountId: string, zone: string, from: string, to: string): string[] => {
    const start = dayBoundaries(from, zone).dayStartAt, end = dayBoundaries(to, zone).dayEndAt;
    const rows = db.prepare("SELECT plan_id,completed_at FROM workout_sessions WHERE account_id=? AND status='completed' AND completed_at>=? AND completed_at<?")
      .all(accountId, start, end) as { plan_id: string; completed_at: string }[];
    return rows.map(row => `${localDate(row.completed_at, zone)}|${row.plan_id}`);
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
    const state = current(accountId, query.zone), document = state.document, { zone, template, changes } = document;
    const plans = activePlans(accountId);
    const days = resolveSchedule({ template, effectiveFrom: document.effectiveFrom, previous: document.previous,
      templateSavedAt: document.templateSavedAt, introduced: document.introduced, changes, plans,
      finished: finishedOn(accountId, zone, from, to), from, to });
    return { revision: state.revision, derived: state.derived, zone, today: today(zone), template,
      ...(document.effectiveFrom ? { effectiveFrom: document.effectiveFrom } : {}), changes, days };
  }

  /** Whether any workout was started (in progress or finished) on one civil date. */
  const playedOn = (accountId: string, zone: string, date: string): boolean => {
    const { dayStartAt, dayEndAt } = dayBoundaries(date, zone);
    return db.prepare('SELECT 1 FROM workout_sessions WHERE account_id=? AND started_at>=? AND started_at<? LIMIT 1').get(accountId, dayStartAt, dayEndAt) !== undefined;
  };

  /**
   * Whether a workout already belongs to this session: 'logged' once finished, 'started' while in progress.
   * Workouts name a plan, not a session, so ones that another session of the same plan accounts for do not count.
   */
  const workoutFor = (accountId: string, document: ScheduleDocument, plans: ReadonlyMap<string, ResolvePlan>, session: SessionRef): 'logged' | 'started' | undefined => {
    const { dayStartAt, dayEndAt } = dayBoundaries(session.date, document.zone);
    const rows = db.prepare('SELECT status FROM workout_sessions WHERE account_id=? AND plan_id=? AND started_at>=? AND started_at<?')
      .all(accountId, session.planId, dayStartAt, dayEndAt) as { status: string }[];
    const others = plannedOn(document, document.changes, plans, session.date)
      .filter(entry => entry.planId === session.planId && entry.sessionId !== session.sessionId).length;
    if (rows.length <= others) return undefined;
    return rows.some(row => row.status === 'completed') ? 'logged' : 'started';
  };
  const refuseWorkout = (changeId: string, workout: 'logged' | 'started' | undefined) => {
    if (workout) throw new DomainError(409, 'put_back_conflict', workout === 'logged' ? 'That session has been logged.' : 'That session has been started.',
      { changeId, reason: workout });
  };

  /**
   * The new template governs sessions on or after `effectiveFrom` (default today). Earlier days keep
   * the template they were planned with. A day already played today keeps its plan, so the new
   * template then starts tomorrow.
   */
  function putTemplate(accountId: string, input: TemplatePut) {
    const zone = assertTimeZone(input.zone);
    const state = current(accountId, zone);
    revision(state.revision, input.expectedRevision);
    const plans = activePlans(accountId);
    for (const entry of input.template) requireActive(accountId, plans, entry.planId);
    const now = today(zone), explicit = input.effectiveFrom !== undefined;
    let from = explicit ? assertCivilDate(input.effectiveFrom!) : now;
    if (from < now) throw new DomainError(422, 'schedule_date_in_past');
    if (dayNumber(from) - dayNumber(now) > scheduleHorizonDays) throw new DomainError(422, 'schedule_effective_too_far');
    if (from === now && playedOn(accountId, zone, now)) from = civilFromDay(dayNumber(now) + 1);
    const template = [...input.template].sort((a, b) => a.weekday - b.weekday);
    // A derived template was only ever a suggestion; it is kept for earlier days only when asked to start later.
    const keepCurrent = !state.derived || from > now;
    const previous = keepCurrent ? supersede(state.document, from) : [];
    const savedAt = new Date(clock()).toISOString();
    const introduced = template.flatMap(({ weekday, planId }) => {
      if (!state.document.template.some(entry => entry.weekday === weekday && entry.planId === planId)) return [{ weekday, at: savedAt }];
      return state.document.introduced?.filter(entry => entry.weekday === weekday) ?? [];
    });
    const document: ScheduleDocument = { zone, template, ...(state.derived && !explicit && from === now ? {} : { effectiveFrom: from }),
      ...(previous.length ? { previous } : {}), templateSavedAt: savedAt, ...(introduced.length ? { introduced } : {}), changes: state.document.changes };
    const next = write(accountId, state, document);
    return { revision: next, zone, template, ...(document.effectiveFrom ? { effectiveFrom: document.effectiveFrom } : {}) };
  }

  function addChange(accountId: string, input: ChangeCreate) {
    const state = current(accountId, input.zone);
    revision(state.revision, input.expectedRevision);
    const document = state.document, { zone, changes } = document;
    if (changes.length >= scheduleChangesMax) throw new DomainError(422, 'schedule_change_limit');
    const plans = activePlans(accountId);
    const now = today(zone);
    let filled: Record<string, string> = {};
    if (input.kind === 'putBack') {
      // Put back names the change to reverse, or a session whose latest change is that skip or one-off.
      let priorId = 'changeId' in input ? input.changeId : undefined;
      if ('sessionId' in input) {
        const session = sessionById(document, changes, plans, input.sessionId);
        if (!session) throw new DomainError(404, 'schedule_session_not_found');
        priorId = session.changeId;
      }
      const prior = changes.find(entry => entry.id === priorId);
      if (!prior && 'changeId' in input) throw new DomainError(404, 'schedule_change_not_found');
      if (!prior || (prior.kind !== 'skip' && prior.kind !== 'add')) throw new DomainError(422, 'put_back_unsupported');
      const date = prior.kind === 'skip' ? prior.fromDate : prior.toDate;
      notPast(zone, date);
      const target = putBackTarget(document, changes, plans, prior);
      if (!('session' in target)) throw new DomainError(409, 'put_back_conflict', 'That session has changed since.',
        { changeId: prior.id, reason: 'superseded', ...(target.supersededBy ? { conflictingChangeId: target.supersededBy } : {}) });
      refuseWorkout(prior.id, workoutFor(accountId, document, plans, target.session));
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
      const onDate = plannedOn(document, changes, plans, input.fromDate);
      const source = input.kind === 'shift' || input.sessionId === undefined ? onDate[0] : onDate.find(entry => entry.sessionId === input.sessionId);
      if (input.kind !== 'shift' && !source) throw new DomainError(409, 'schedule_no_session_on_date');
      // A session already finished today stays where it was done, including one a shift or a move would displace.
      const done = new Set(resolveSchedule({ ...document, plans, finished: finishedOn(accountId, zone, now, now), from: now, to: now })
        .filter(day => day.status === 'done').map(day => day.sessionId));
      const displaced = input.kind === 'shift' ? onDate
        : input.kind === 'move' && input.onConflict !== undefined ? [source!, ...plannedOn(document, changes, plans, input.toDate)] : [source!];
      if (displaced.some(entry => done.has(entry.sessionId))) throw new DomainError(409, 'schedule_session_finished');
      // Moves, skips and time changes record the session they address, so they keep targeting it on shared days.
      if (input.kind === 'skip' || input.kind === 'time') filled = { sessionId: source!.sessionId };
      if (input.kind === 'move') filled = { sessionId: source!.sessionId, planId: source!.planId };
      if (input.kind === 'move' && input.onConflict === undefined) {
        const occupant = plannedOn(document, changes, plans, input.toDate)[0];
        if (occupant) throw new DomainError(409, 'schedule_date_occupied', 'That day already has a session.',
          { date: input.toDate, planId: occupant.planId, choices: ['swap', 'shift'] });
      }
      if (input.kind === 'shift' && input.until !== undefined) {
        // Nothing is dropped or spilled: the person chooses the unbounded shift instead.
        const sessions = shiftOverflow(document, changes, plans, { fromDate: input.fromDate, until: input.until, days: input.days });
        if (sessions.length) throw new DomainError(422, 'shift_overflow', 'Some sessions would move past the end date.', { until: input.until, sessions });
      }
    }
    const { expectedRevision: _expected, zone: _zone, ...fields } = input;
    // A Put back is stored by the change it reverses, however it was addressed.
    const change = { id: randomUUID(), createdAt: new Date(clock()).toISOString(), ...(input.kind === 'putBack' ? { kind: 'putBack' } : fields),
      ...filled } as ScheduleChange;
    const next = write(accountId, state, { ...document, changes: [...changes, change] });
    return { revision: next, change };
  }

  function removeChange(accountId: string, changeId: string, expectedRevision: number) {
    const state = current(accountId);
    revision(state.revision, expectedRevision);
    const change = state.document.changes.find(entry => entry.id === changeId);
    if (!change) throw new DomainError(404, 'schedule_change_not_found');
    notPast(state.document.zone, ...changeDates(change));
    // Undoing a one-off removes its session, so the Put back rule for a started or finished workout applies.
    if (change.kind === 'add') {
      const plans = activePlans(accountId), session = sessionById(state.document, state.document.changes, plans, `a:${change.id}`);
      if (session) refuseWorkout(change.id, workoutFor(accountId, state.document, plans, session));
    }
    const next = write(accountId, state, { ...state.document, changes: state.document.changes.filter(entry => entry !== change) });
    return { revision: next, removed: change };
  }

  return Object.freeze({ read, putTemplate, addChange, removeChange });
}
