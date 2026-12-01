import { randomUUID } from 'node:crypto';
import { assertCivilDate, assertTimeZone, dayBoundaries, localDate } from '../activity/calendar.js';
import type { Domain } from '../domain.js';
import { DomainError, revision } from '../errors.js';
import { assertAccountActive } from '../lifecycle/guards.js';
import type { Preferences } from '../schemas.js';
import { changeDates, civilFromDay, crowdedDates, dayNumber, derivedWeekdays, plannedOn, resolveSchedule, type ResolvePlan } from './resolve.js';
import { scheduleChangesMax, scheduleDocument, scheduleDocumentKind, scheduleHorizonDays, scheduleMoveMaxDays, scheduleRangeMaxDays,
  type ChangeCreate, type ScheduleChange, type ScheduleDocument, type ScheduleView, type TemplateEntry, type TemplatePut } from './schemas.js';

type Row = { revision: number; data: string };
type Current = { revision: number; derived: boolean; document: ScheduleDocument };
export type ScheduleQuery = Readonly<{ from: string; to: string; zone?: string | undefined }>;
export type ScheduleService = ReturnType<typeof createScheduleService>;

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
    const state = current(accountId, query.zone), { zone, template, changes } = state.document;
    const plans = activePlans(accountId);
    const days = resolveSchedule({ template, changes, plans, finished: finishedOn(accountId, zone, from, to), from, to });
    return { revision: state.revision, derived: state.derived, zone, today: today(zone), template, changes, days };
  }

  function putTemplate(accountId: string, input: TemplatePut) {
    const zone = assertTimeZone(input.zone);
    const state = current(accountId, zone);
    revision(state.revision, input.expectedRevision);
    const plans = activePlans(accountId);
    for (const entry of input.template) requireActive(accountId, plans, entry.planId);
    const template = [...input.template].sort((a, b) => a.weekday - b.weekday);
    const next = write(accountId, state, { ...state.document, zone, template });
    return { revision: next, zone, template };
  }

  function addChange(accountId: string, input: ChangeCreate) {
    const state = current(accountId, input.zone);
    revision(state.revision, input.expectedRevision);
    const { zone, template, changes } = state.document;
    if (changes.length >= scheduleChangesMax) throw new DomainError(422, 'schedule_change_limit');
    const plans = activePlans(accountId);
    notPast(zone, ...changeDates(input));
    const now = today(zone);
    const occupied = (date: string, choices: readonly string[]) => {
      const occupant = plannedOn(template, changes, plans, date)[0];
      if (occupant) throw new DomainError(409, 'schedule_date_occupied', 'That day already has a session.', { date, planId: occupant.planId, choices });
    };
    if (input.kind === 'add') {
      requireActive(accountId, plans, input.planId);
      if (dayNumber(input.toDate) - dayNumber(now) > scheduleHorizonDays) throw new DomainError(422, 'schedule_add_too_far');
      if (input.onConflict === undefined) occupied(input.toDate, ['shift']);
    } else {
      if (input.kind === 'move') {
        const distance = Math.abs(dayNumber(input.toDate) - dayNumber(input.fromDate));
        if (distance === 0) throw new DomainError(422, 'schedule_move_same_date');
        if (distance > scheduleMoveMaxDays) throw new DomainError(422, 'schedule_move_too_far');
      }
      if (input.kind === 'shift' && input.until !== undefined) {
        if (assertCivilDate(input.until) < input.fromDate) throw new DomainError(422, 'schedule_shift_until_before_start');
        if (dayNumber(input.until) - dayNumber(input.fromDate) > scheduleHorizonDays) throw new DomainError(422, 'schedule_shift_until_too_far');
      }
      const source = plannedOn(template, changes, plans, input.fromDate);
      if (input.kind !== 'shift' && !source.length) throw new DomainError(409, 'schedule_no_session_on_date');
      // A session already finished today stays where it was done.
      if (input.fromDate === now && source.length && finishedOn(accountId, zone, now, now).has(`${now}|${source[0]!.planId}`))
        throw new DomainError(409, 'schedule_session_finished');
      if (input.kind === 'move' && input.onConflict === undefined) occupied(input.toDate, ['swap', 'shift']);
    }
    const { expectedRevision: _expected, zone: _zone, ...fields } = input;
    const change = { id: randomUUID(), createdAt: new Date(clock()).toISOString(), ...fields } as ScheduleChange;
    const nextChanges = [...changes, change];
    if (change.kind === 'shift' && change.until !== undefined) {
      // A bounded shift can land its last sessions on days after `until` that keep their own session.
      const window = [change.fromDate, civilFromDay(dayNumber(change.until) + change.days)] as const;
      const before = new Set(crowdedDates(template, changes, plans, ...window).map(entry => entry.date));
      const collision = crowdedDates(template, nextChanges, plans, ...window).find(entry => !before.has(entry.date));
      if (collision) throw new DomainError(409, 'schedule_shift_collides', 'That day already has a session.', collision);
    }
    const next = write(accountId, state, { zone, template, changes: nextChanges });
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
