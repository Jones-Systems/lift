/**
 * Frozen from apps/form/src/api at c3cada89. The decoder in schedule.ts rejects unknown keys.
 * Its domain.ts types and transport.ts error are inlined so updates to the app cannot change this test.
 */
export type Revision = { revision: number };
export type ScheduleWeekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type ScheduleTime = { kind: 'any' | 'morning' | 'afternoon' | 'evening' } | { kind: 'exact'; at: string };
export type ScheduleTemplateEntry = { weekday: ScheduleWeekday; planId: string; time?: ScheduleTime };
export type ScheduleConflictChoice = 'swap' | 'shift';
export type ScheduleChangeInput =
  | { kind: 'move'; fromDate: string; toDate: string; onConflict?: ScheduleConflictChoice }
  | { kind: 'skip'; fromDate: string }
  | { kind: 'shift'; fromDate: string; days: number };
export type ScheduleChange = ScheduleChangeInput & { id: string; createdAt: string };
export type ScheduleDay = {
  date: string; planId: string; planName: string; status: 'planned' | 'done' | 'skipped';
  movedFrom?: string; time?: ScheduleTime; changeId?: string;
};
export type Schedule = Revision & {
  derived: boolean; zone: string; today: string;
  template: ScheduleTemplateEntry[]; changes: ScheduleChange[]; days: ScheduleDay[];
};
export type ScheduleTemplateReceipt = Revision & { zone: string; template: ScheduleTemplateEntry[] };
export type ScheduleChangeReceipt = Revision & { change: ScheduleChange };
export type ScheduleUndoReceipt = Revision & { removed: ScheduleChange };
export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public effectUnknown = false,
    public originalEffectUnknown = false) {
    super(message);
    this.name = 'ApiError';
  }
}
/** A move onto an occupied day returns 409 with exactly these choices. */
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
  const base = record(value, ['id', 'createdAt', 'kind', 'fromDate'], ['toDate', 'onConflict', 'days']);
  const common = { id: text(base.id), createdAt: text(base.createdAt), fromDate: date(base.fromDate) };
  if (base.kind === 'move') {
    const row = record(value, ['id', 'createdAt', 'kind', 'fromDate', 'toDate'], ['onConflict']);
    if (Object.hasOwn(row, 'onConflict') && !SCHEDULE_CONFLICT_CHOICES.includes(row.onConflict as ScheduleConflictChoice)) return invalid();
    return { ...common, kind: 'move', toDate: date(row.toDate),
      ...(Object.hasOwn(row, 'onConflict') ? { onConflict: row.onConflict as ScheduleConflictChoice } : {}) };
  }
  if (base.kind === 'skip') { record(value, ['id', 'createdAt', 'kind', 'fromDate']); return { ...common, kind: 'skip' }; }
  if (base.kind === 'shift') return { ...common, kind: 'shift', days: count(record(value, ['id', 'createdAt', 'kind', 'fromDate', 'days']).days, 1, 7) };
  return invalid();
}
function day(value: unknown): ScheduleDay {
  const row = record(value, ['date', 'planId', 'planName', 'status'], ['movedFrom', 'time', 'changeId']);
  if (!['planned', 'done', 'skipped'].includes(row.status as string)) return invalid();
  return { date: date(row.date), planId: text(row.planId), planName: text(row.planName), status: row.status as ScheduleDay['status'],
    ...(Object.hasOwn(row, 'movedFrom') ? { movedFrom: date(row.movedFrom) } : {}),
    ...(Object.hasOwn(row, 'time') ? { time: time(row.time) } : {}),
    ...(Object.hasOwn(row, 'changeId') ? { changeId: text(row.changeId) } : {}) };
}
export function decodeSchedule(value: unknown): Schedule {
  const row = record(value, ['revision', 'derived', 'zone', 'today', 'template', 'changes', 'days']);
  if (typeof row.derived !== 'boolean') return invalid();
  return { revision: count(row.revision, 0, Number.MAX_SAFE_INTEGER), derived: row.derived, zone: text(row.zone), today: date(row.today),
    template: list(row.template, entry, 7), changes: list(row.changes, decodeScheduleChange, 200), days: list(row.days, day, 200) };
}
export function decodeScheduleTemplateReceipt(value: unknown): ScheduleTemplateReceipt {
  const row = record(value, ['revision', 'zone', 'template']);
  return { revision: count(row.revision, 1, Number.MAX_SAFE_INTEGER), zone: text(row.zone), template: list(row.template, entry, 7) };
}
export function decodeScheduleChangeReceipt(value: unknown): ScheduleChangeReceipt {
  const row = record(value, ['revision', 'change']);
  return { revision: count(row.revision, 1, Number.MAX_SAFE_INTEGER), change: decodeScheduleChange(row.change) };
}
export function decodeScheduleUndoReceipt(value: unknown): ScheduleUndoReceipt {
  const row = record(value, ['revision', 'removed']);
  return { revision: count(row.revision, 1, Number.MAX_SAFE_INTEGER), removed: decodeScheduleChange(row.removed) };
}
