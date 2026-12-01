import { randomUUID } from 'node:crypto';
import { assertCivilDate, assertTimeZone, dayBoundaries, localDate } from '../activity/calendar.js';
import type { Domain } from '../domain.js';
import { DomainError, revision } from '../errors.js';
import { assertAccountActive } from '../lifecycle/guards.js';
import type { Preferences } from '../schemas.js';
import { changeDates, civilFromDay, dayNumber, derivedWeekdays, plannedOn, resolveSchedule, sessionCarrying, shiftOverflow, type ResolvePlan } from './resolve.js';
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
  const finishedOn = (accountId: string, zone: string, from: string, to: string): Set<string> => {
    const start = dayBoundaries(from, zone).dayStartAt, end = dayBoundaries(to, zone).dayEndAt;
    const rows = db.prepare("SELECT plan_id,completed_at FROM workout_sessions WHERE account_id=? AND status='completed' AND completed_at>=? AND completed_at<?")
      .all(accountId, start, end) as { plan_id: string; completed_at: string }[];
    return new Set(rows.map(row => `${localDate(row.completed_at, zone)}|${row.plan_id}`));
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
    const days = resolveSchedule({ template, effectiveFrom: document.effectiveFrom, previous: document.previous, changes, plans,
      finished: finishedOn(accountId, zone, from, to), from, to });
    return { revision: state.revision, derived: state.derived, zone, today: today(zone), template,
      ...(document.effectiveFrom ? { effectiveFrom: document.effectiveFrom } : {}), changes, days };
  }

  /** Workouts started (in progress or finished) on one civil date, as `${date}|${planId}` and the bare date. */
  const startedOn = (accountId: string, zone: string, date: string): Set<string> => {
    const { dayStartAt, dayEndAt } = dayBoundaries(date, zone);
    const rows = db.prepare('SELECT plan_id FROM workout_sessions WHERE account_id=? AND started_at>=? AND started_at<?')
      .all(accountId, dayStartAt, dayEndAt) as { plan_id: string }[];
    return new Set(rows.flatMap(row => [`${date}|${row.plan_id}`, date]));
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
    if (from === now && startedOn(accountId, state.document.zone, now).has(now)) from = civilFromDay(dayNumber(now) + 1);
    const template = [...input.template].sort((a, b) => a.weekday - b.weekday);
    // A derived template was only ever a suggestion; it is kept for earlier days only when asked to start later.
    const keepCurrent = !state.derived || from > now;
    const previous = keepCurrent ? supersede(state.document, from) : [];
    const document: ScheduleDocument = { zone, template, ...(state.derived && !explicit && from === now ? {} : { effectiveFrom: from }),
      ...(previous.length ? { previous } : {}), changes: state.document.changes };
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
    let target: { fromDate: string } | undefined;
    if (input.kind === 'putBack') {
      const prior = changes.find(entry => entry.id === input.changeId);
      if (!prior) throw new DomainError(404, 'schedule_change_not_found');
      if (prior.kind !== 'skip' && prior.kind !== 'add') throw new DomainError(422, 'put_back_unsupported');
      const date = prior.kind === 'skip' ? prior.fromDate : prior.toDate;
      notPast(zone, date);
      const session = sessionCarrying(document, changes, plans, date, prior.id);
      if (!session) throw new DomainError(409, 'put_back_conflict', 'That session has changed since.', { changeId: prior.id, reason: 'changed' });
      if (startedOn(accountId, zone, date).has(`${date}|${session.planId}`))
        throw new DomainError(409, 'put_back_conflict', 'That session has been started.', { changeId: prior.id, reason: 'started' });
      target = { fromDate: date };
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
      const source = plannedOn(document, changes, plans, input.fromDate);
      if (input.kind !== 'shift' && !source.length) throw new DomainError(409, 'schedule_no_session_on_date');
      // A session already finished today stays where it was done.
      if (input.fromDate === now && source.length && finishedOn(accountId, zone, now, now).has(`${now}|${source[0]!.planId}`))
        throw new DomainError(409, 'schedule_session_finished');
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
    const change = { id: randomUUID(), createdAt: new Date(clock()).toISOString(), ...fields, ...target } as ScheduleChange;
    const next = write(accountId, state, { ...document, changes: [...changes, change] });
    return { revision: next, change };
  }

  function removeChange(accountId: string, changeId: string, expectedRevision: number) {
    const state = current(accountId);
    revision(state.revision, expectedRevision);
    const change = state.document.changes.find(entry => entry.id === changeId);
    if (!change) throw new DomainError(404, 'schedule_change_not_found');
    notPast(state.document.zone, ...changeDates(change));
    const next = write(accountId, state, { ...state.document, changes: state.document.changes.filter(entry => entry !== change) });
    return { revision: next, removed: change };
  }

  return Object.freeze({ read, putTemplate, addChange, removeChange });
}
