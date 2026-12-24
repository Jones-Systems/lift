/**
 * The schedule decoder of apps already installed, copied unchanged from apps/form/src/api/schedule.ts at b11dddf2.
 * It refuses any key it does not know. Do not update it with the app: it stands for phones that have not updated.
 */
type ScheduleTime = { kind: 'any' | 'morning' | 'afternoon' | 'evening' } | { kind: 'exact'; at: string };
type ScheduleConflictChoice = 'swap' | 'shift';
type ScheduleTemplateEntry = { weekday: 1 | 2 | 3 | 4 | 5 | 6 | 7; planId: string; time?: ScheduleTime };
type ScheduleChange = { id: string; createdAt: string; fromDate: string } & (
  | { kind: 'move'; toDate: string; onConflict?: ScheduleConflictChoice; time?: ScheduleTime }
  | { kind: 'skip' } | { kind: 'shift'; days: number } | { kind: 'time'; time: ScheduleTime });
type ScheduleDay = { date: string; planId: string; planName: string; status: 'planned' | 'done' | 'skipped';
  movedFrom?: string; time?: ScheduleTime; changeId?: string };
type Schedule = { revision: number; derived: boolean; zone: string; today: string;
  template: ScheduleTemplateEntry[]; changes: ScheduleChange[]; days: ScheduleDay[] };
type ScheduleTemplateReceipt = { revision: number; zone: string; template: ScheduleTemplateEntry[] };
type ScheduleChangeReceipt = { revision: number; change: ScheduleChange };
type ScheduleUndoReceipt = { revision: number; removed: ScheduleChange };
class ApiError extends Error {
  constructor(readonly status: number, readonly code: string, message: string) { super(message); }
}
const SCHEDULE_CONFLICT_CHOICES: readonly ScheduleConflictChoice[] = Object.freeze(['swap', 'shift']);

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
  const base = record(value, ['id', 'createdAt', 'kind', 'fromDate'], ['toDate', 'onConflict', 'days', 'time']);
  const common = { id: text(base.id), createdAt: text(base.createdAt), fromDate: date(base.fromDate) };
  if (base.kind === 'move') {
    const row = record(value, ['id', 'createdAt', 'kind', 'fromDate', 'toDate'], ['onConflict', 'time']);
    if (Object.hasOwn(row, 'onConflict') && !SCHEDULE_CONFLICT_CHOICES.includes(row.onConflict as ScheduleConflictChoice)) return invalid();
    return { ...common, kind: 'move', toDate: date(row.toDate),
      ...(Object.hasOwn(row, 'onConflict') ? { onConflict: row.onConflict as ScheduleConflictChoice } : {}),
      ...(Object.hasOwn(row, 'time') ? { time: time(row.time) } : {}) };
  }
  if (base.kind === 'skip') { record(value, ['id', 'createdAt', 'kind', 'fromDate']); return { ...common, kind: 'skip' }; }
  if (base.kind === 'shift') return { ...common, kind: 'shift', days: count(record(value, ['id', 'createdAt', 'kind', 'fromDate', 'days']).days, 1, 7) };
  if (base.kind === 'time') return { ...common, kind: 'time', time: time(record(value, ['id', 'createdAt', 'kind', 'fromDate', 'time']).time) };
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
