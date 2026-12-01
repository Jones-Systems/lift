import { ApiError } from './transport';
import type {
  Schedule, ScheduleChange, ScheduleChangeReceipt, ScheduleConflictChoice, ScheduleDay, ScheduleTemplateEntry,
  ScheduleTemplateReceipt, ScheduleTime, ScheduleUndoReceipt,
} from './domain';

/** A move onto an occupied day returns 409 with exactly these choices. A one-off add may share a day. */
export const SCHEDULE_CONFLICT_CODE = 'schedule_date_occupied';
export const SCHEDULE_CONFLICT_CHOICES: readonly ScheduleConflictChoice[] = Object.freeze(['swap', 'shift']);
export const SCHEDULE_RANGE_MAX_DAYS = 62;
export function isScheduleConflict(error: unknown): error is ApiError {
  return error instanceof ApiError && error.status === 409 && error.code === SCHEDULE_CONFLICT_CODE;
}

const invalid = (): never => {
  throw new ApiError(502, 'invalid_response', 'The server result could not be confirmed. Refresh before changing this action.');
};
const record = (value: unknown, keys: readonly string[], optional: readonly string[] = []): Record<string, unknown> => {
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.getPrototypeOf(value) !== Object.prototype) return invalid();
  const row = value as Record<string, unknown>;
  for (const key of Object.keys(row)) if (!keys.includes(key) && !optional.includes(key)) return invalid();
  for (const key of keys) if (!Object.hasOwn(row, key)) return invalid();
  return row;
};
const text = (value: unknown, pattern?: RegExp): string =>
  typeof value === 'string' && value.length > 0 && value.length <= 200 && (!pattern || pattern.test(value)) ? value : invalid();
const date = (value: unknown) => text(value, /^\d{4}-\d{2}-\d{2}$/);
const count = (value: unknown, min: number, max: number): number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max ? value : invalid();
const list = <T>(value: unknown, item: (entry: unknown) => T, max = 500): T[] =>
  Array.isArray(value) && value.length <= max ? value.map(item) : invalid();

/** Stable session id: `t:<template date>:<planId>` or `a:<add change id>`. */
const SESSION_ID = /^(?:t:\d{4}-\d{2}-\d{2}:[a-zA-Z0-9_-]{1,80}|a:[0-9a-f-]{36})$/;
const session = (row: Record<string, unknown>) => Object.hasOwn(row, 'sessionId') ? { sessionId: text(row.sessionId, SESSION_ID) } : {};

function time(value: unknown): ScheduleTime {
  const row = record(value, ['kind'], ['at']);
  if (row.kind === 'exact') return { kind: 'exact', at: text(record(value, ['kind', 'at']).at, /^(?:[01]\d|2[0-3]):[0-5]\d$/) };
  if (Object.hasOwn(row, 'at') || !['any', 'morning', 'afternoon', 'evening'].includes(row.kind as string)) return invalid();
  return { kind: row.kind as 'any' | 'morning' | 'afternoon' | 'evening' };
}
function entry(value: unknown): ScheduleTemplateEntry {
  const row = record(value, ['weekday', 'planId'], ['time']);
  return { weekday: count(row.weekday, 1, 7) as ScheduleTemplateEntry['weekday'], planId: text(row.planId),
    ...(Object.hasOwn(row, 'time') ? { time: time(row.time) } : {}) };
}
export function decodeScheduleChange(value: unknown): ScheduleChange {
  const base = record(value, ['id', 'createdAt', 'kind'], ['fromDate', 'toDate', 'onConflict', 'days', 'until', 'planId', 'changeId', 'sessionId']);
  const stored = { id: text(base.id), createdAt: text(base.createdAt) };
  if (base.kind === 'add') {
    const row = record(value, ['id', 'createdAt', 'kind', 'toDate', 'planId']);
    return { ...stored, kind: 'add', toDate: date(row.toDate), planId: text(row.planId) };
  }
  if (base.kind === 'putBack') {
    const row = record(value, ['id', 'createdAt', 'kind', 'changeId', 'fromDate']);
    return { ...stored, kind: 'putBack', changeId: text(row.changeId), fromDate: date(row.fromDate) };
  }
  const common = { ...stored, fromDate: date(base.fromDate) };
  if (base.kind === 'move') {
    const row = record(value, ['id', 'createdAt', 'kind', 'fromDate', 'toDate'], ['onConflict', 'sessionId', 'planId']);
    if (Object.hasOwn(row, 'onConflict') && !SCHEDULE_CONFLICT_CHOICES.includes(row.onConflict as ScheduleConflictChoice)) return invalid();
    return { ...common, kind: 'move', toDate: date(row.toDate), ...session(row),
      ...(Object.hasOwn(row, 'planId') ? { planId: text(row.planId) } : {}),
      ...(Object.hasOwn(row, 'onConflict') ? { onConflict: row.onConflict as ScheduleConflictChoice } : {}) };
  }
  if (base.kind === 'skip') return { ...common, kind: 'skip', ...session(record(value, ['id', 'createdAt', 'kind', 'fromDate'], ['sessionId'])) };
  if (base.kind === 'shift') {
    const row = record(value, ['id', 'createdAt', 'kind', 'fromDate', 'days'], ['until']);
    return { ...common, kind: 'shift', days: count(row.days, 1, 7), ...(Object.hasOwn(row, 'until') ? { until: date(row.until) } : {}) };
  }
  return invalid();
}
function day(value: unknown): ScheduleDay {
  const row = record(value, ['date', 'sessionId', 'planId', 'planName', 'status'], ['movedFrom', 'time', 'changeId', 'added']);
  if (!['planned', 'done', 'skipped'].includes(row.status as string)) return invalid();
  if (Object.hasOwn(row, 'added') && row.added !== true) return invalid();
  return { date: date(row.date), sessionId: text(row.sessionId, SESSION_ID), planId: text(row.planId), planName: text(row.planName), status: row.status as ScheduleDay['status'],
    ...(Object.hasOwn(row, 'movedFrom') ? { movedFrom: date(row.movedFrom) } : {}),
    ...(Object.hasOwn(row, 'time') ? { time: time(row.time) } : {}),
    ...(Object.hasOwn(row, 'changeId') ? { changeId: text(row.changeId) } : {}),
    ...(Object.hasOwn(row, 'added') ? { added: true as const } : {}) };
}
export function decodeSchedule(value: unknown): Schedule {
  const row = record(value, ['revision', 'derived', 'zone', 'today', 'template', 'changes', 'days'], ['effectiveFrom']);
  if (typeof row.derived !== 'boolean') return invalid();
  return { revision: count(row.revision, 0, Number.MAX_SAFE_INTEGER), derived: row.derived, zone: text(row.zone), today: date(row.today),
    template: list(row.template, entry, 7), ...(Object.hasOwn(row, 'effectiveFrom') ? { effectiveFrom: date(row.effectiveFrom) } : {}),
    changes: list(row.changes, decodeScheduleChange, 200), days: list(row.days, day, 200) };
}
export function decodeScheduleTemplateReceipt(value: unknown): ScheduleTemplateReceipt {
  const row = record(value, ['revision', 'zone', 'template'], ['effectiveFrom']);
  return { revision: count(row.revision, 1, Number.MAX_SAFE_INTEGER), zone: text(row.zone), template: list(row.template, entry, 7),
    ...(Object.hasOwn(row, 'effectiveFrom') ? { effectiveFrom: date(row.effectiveFrom) } : {}) };
}
export function decodeScheduleChangeReceipt(value: unknown): ScheduleChangeReceipt {
  const row = record(value, ['revision', 'change']);
  return { revision: count(row.revision, 1, Number.MAX_SAFE_INTEGER), change: decodeScheduleChange(row.change) };
}
export function decodeScheduleUndoReceipt(value: unknown): ScheduleUndoReceipt {
  const row = record(value, ['revision', 'removed']);
  return { revision: count(row.revision, 1, Number.MAX_SAFE_INTEGER), removed: decodeScheduleChange(row.removed) };
}
/** Query string for an inclusive civil-date window of at most 62 days. */
export function scheduleQuery(from: string, to: string, zone?: string): string {
  const params = [`from=${encodeURIComponent(from)}`, `to=${encodeURIComponent(to)}`];
  if (zone) params.push(`zone=${encodeURIComponent(zone)}`);
  return params.join('&');
}
