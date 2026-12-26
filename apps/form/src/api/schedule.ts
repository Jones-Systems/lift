import { isReplyWord, newerThanApp, replyFields, sentField } from './replyFields';
import { ApiError } from './transport';
import type {
  Schedule, ScheduleChange, ScheduleChangeInput, ScheduleChangeReceipt, ScheduleConflictChoice, ScheduleDay, ScheduleTemplateEntry,
  ScheduleTemplateReceipt, ScheduleTime, ScheduleUndoReceipt,
} from './domain';

/** A move onto an occupied day returns 409 with exactly these choices. */
export const SCHEDULE_CONFLICT_CODE = 'schedule_date_occupied';
export const SCHEDULE_CONFLICT_CHOICES: readonly ScheduleConflictChoice[] = Object.freeze(['swap', 'shift']);
export const SCHEDULE_RANGE_MAX_DAYS = 62;
export function isScheduleConflict(error: unknown): error is ApiError {
  return error instanceof ApiError && error.status === 409 && error.code === SCHEDULE_CONFLICT_CODE;
}

const invalid = (unknownWord?: unknown): never => {
  const error = new ApiError(502, 'invalid_response', 'The server result could not be confirmed. Refresh before changing this action.');
  throw isReplyWord(unknownWord) ? newerThanApp(error) : error;
};
/** Every field of a schedule this app knows. One in the wrong place refuses the reply. */
const NAMES = ['revision', 'derived', 'zone', 'today', 'template', 'changes', 'days', 'change', 'removed', 'weekday', 'planId', 'time', 'kind', 'at',
  'id', 'createdAt', 'fromDate', 'toDate', 'onConflict', 'date', 'planName', 'status', 'movedFrom', 'changeId',
  'sessionId', 'added', 'until', 'effectiveFrom'];
const record = (value: unknown, keys: readonly string[], optional: readonly string[] = []): Record<string, unknown> =>
  replyFields(value, keys, { optional, others: NAMES }) ?? invalid();
/** A reply that confirms a change is refused when it holds anything this app has never heard of. */
const receipt = (value: unknown): unknown => {
  if (value && typeof value === 'object') for (const name of Object.keys(value)) {
    if (!Array.isArray(value) && !NAMES.includes(name)) return invalid();
    receipt(sentField(value, name));
  }
  return value;
};
const text = (value: unknown, pattern?: RegExp): string =>
  typeof value === 'string' && value.length > 0 && value.length <= 200 && (!pattern || pattern.test(value)) ? value : invalid();
const date = (value: unknown) => text(value, /^\d{4}-\d{2}-\d{2}$/);
const count = (value: unknown, min: number, max: number): number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max ? value : invalid();
const list = <T>(value: unknown, item: (entry: unknown) => T, max: number): T[] =>
  Array.isArray(value) && value.length <= max ? value.map(item) : invalid();

function time(value: unknown): ScheduleTime {
  const row = record(value, ['kind'], ['at']);
  if (row.kind === 'exact') return { kind: 'exact', at: text(record(value, ['kind', 'at']).at, /^(?:[01]\d|2[0-3]):[0-5]\d$/) };
  if (Object.hasOwn(row, 'at')) return invalid();
  if (!['any', 'morning', 'afternoon', 'evening'].includes(row.kind as string)) return invalid(row.kind);
  return { kind: row.kind as 'any' | 'morning' | 'afternoon' | 'evening' };
}
function entry(value: unknown): ScheduleTemplateEntry {
  const row = record(value, ['weekday', 'planId'], ['time']);
  return { weekday: count(row.weekday, 1, 7) as ScheduleTemplateEntry['weekday'], planId: text(row.planId),
    ...(Object.hasOwn(row, 'time') ? { time: time(row.time) } : {}) };
}
/** Copies the optional keys that are present, each through its own check. */
function optional<T extends object>(row: Record<string, unknown>, checks: { [K in keyof T]-?: (value: unknown) => T[K] }): Partial<T> {
  const found: Partial<T> = {};
  for (const key of Object.keys(checks) as (keyof T & string)[]) if (Object.hasOwn(row, key)) found[key] = checks[key](row[key]);
  return found;
}
const choice = (value: unknown): ScheduleConflictChoice =>
  SCHEDULE_CONFLICT_CHOICES.includes(value as ScheduleConflictChoice) ? value as ScheduleConflictChoice : invalid(value);

export function decodeScheduleChange(value: unknown): ScheduleChange {
  const stored = ['id', 'createdAt', 'kind'];
  const kind = sentField(value, 'kind');
  const read = (keys: readonly string[], others: readonly string[] = []) => {
    const row = record(value, [...stored, ...keys], others);
    return { row, base: { id: text(row.id), createdAt: text(row.createdAt) } };
  };
  switch (kind) {
    case 'move': {
      const { row, base } = read(['fromDate', 'toDate'], ['onConflict', 'time', 'sessionId']);
      return { ...base, fromDate: date(row.fromDate), kind, toDate: date(row.toDate),
        ...optional<{ onConflict: ScheduleConflictChoice; time: ScheduleTime; sessionId: string }>(row, { onConflict: choice, time, sessionId: text }) };
    }
    case 'skip': {
      const { row, base } = read(['fromDate'], ['sessionId']);
      return { ...base, fromDate: date(row.fromDate), kind, ...optional<{ sessionId: string }>(row, { sessionId: text }) };
    }
    case 'shift': {
      const { row, base } = read(['fromDate', 'days'], ['until']);
      return { ...base, fromDate: date(row.fromDate), kind, days: count(row.days, 1, 7), ...optional<{ until: string }>(row, { until: date }) };
    }
    case 'time': {
      const { row, base } = read(['fromDate', 'time'], ['sessionId']);
      return { ...base, fromDate: date(row.fromDate), kind, time: time(row.time), ...optional<{ sessionId: string }>(row, { sessionId: text }) };
    }
    case 'add': {
      const { row, base } = read(['toDate', 'planId']);
      return { ...base, kind, toDate: date(row.toDate), planId: text(row.planId) };
    }
    case 'putBack': {
      const { row, base } = read(['changeId', 'fromDate']);
      return { ...base, kind, changeId: text(row.changeId), fromDate: date(row.fromDate) };
    }
    default: return invalid(kind);
  }
}
function day(value: unknown): ScheduleDay {
  const row = record(value, ['date', 'planId', 'planName', 'status'], ['movedFrom', 'time', 'changeId', 'sessionId', 'added']);
  if (!['planned', 'done', 'skipped'].includes(row.status as string)) return invalid(row.status);
  return { date: date(row.date), planId: text(row.planId), planName: text(row.planName), status: row.status as ScheduleDay['status'],
    ...optional<{ movedFrom: string; time: ScheduleTime; changeId: string; sessionId: string; added: true }>(row, { movedFrom: date, time,
      changeId: text, sessionId: text, added: value => value === true || invalid() }) };
}
export function decodeSchedule(value: unknown): Schedule {
  const row = record(value, ['revision', 'derived', 'zone', 'today', 'template', 'changes', 'days'], ['effectiveFrom']);
  if (typeof row.derived !== 'boolean') return invalid();
  return { revision: count(row.revision, 0, Number.MAX_SAFE_INTEGER), derived: row.derived, zone: text(row.zone), today: date(row.today),
    template: list(row.template, entry, 7), ...optional<{ effectiveFrom: string }>(row, { effectiveFrom: date }),
    changes: list(row.changes, decodeScheduleChange, 200), days: list(row.days, day, 200) };
}
export function decodeScheduleTemplateReceipt(value: unknown): ScheduleTemplateReceipt {
  const row = record(receipt(value), ['revision', 'zone', 'template'], ['effectiveFrom']);
  return { revision: count(row.revision, 1, Number.MAX_SAFE_INTEGER), zone: text(row.zone), template: list(row.template, entry, 7),
    ...optional<{ effectiveFrom: string }>(row, { effectiveFrom: date }) };
}
export function decodeScheduleChangeReceipt(value: unknown): ScheduleChangeReceipt {
  const row = record(receipt(value), ['revision', 'change']);
  return { revision: count(row.revision, 1, Number.MAX_SAFE_INTEGER), change: decodeScheduleChange(row.change) };
}
export function decodeScheduleUndoReceipt(value: unknown): ScheduleUndoReceipt {
  const row = record(receipt(value), ['revision', 'removed']);
  return { revision: count(row.revision, 1, Number.MAX_SAFE_INTEGER), removed: decodeScheduleChange(row.removed) };
}
/** Query string for an inclusive civil-date window of at most 62 days. */
export function scheduleQuery(from: string, to: string, zone?: string): string {
  const params = [`from=${encodeURIComponent(from)}`, `to=${encodeURIComponent(to)}`];
  if (zone) params.push(`zone=${encodeURIComponent(zone)}`);
  return params.join('&');
}

/* ---------------- one account's schedule, with a stable id for every session ---------------- */

type Revised = Pick<Schedule, 'revision'>;
export type ScheduleStore = Readonly<{
  read(from: string, to: string, zone: string): Promise<Schedule>;
  change(current: Revised & Pick<Schedule, 'zone'>, change: ScheduleChangeInput, key: string): Promise<ScheduleChangeReceipt>;
  undo(current: Revised, changeId: string, key: string): Promise<ScheduleUndoReceipt>;
  /** Days before `effectiveFrom` keep the plan they had. */
  saveWeekly(current: Revised & Pick<Schedule, 'zone'>, template: ScheduleTemplateEntry[], effectiveFrom: string, key: string): Promise<ScheduleTemplateReceipt>;
}>;
/** Asks for the full answer; without it the server leaves out what apps installed earlier could not read. */
const FULL = 'include=sessions';

function confirmsTime(wanted?: ScheduleTime, got?: ScheduleTime): boolean {
  return wanted?.kind === got?.kind && (wanted?.kind !== 'exact' || (got?.kind === 'exact' && wanted.at === got.at));
}

/** The server sorts by weekday. Each submitted day must be present exactly once. */
function confirmsTemplate(sent: ScheduleTemplateEntry[], saved: ScheduleTemplateEntry[]): boolean {
  if (sent.length !== saved.length) return false;
  const byDay = new Map(saved.map(entry => [entry.weekday, entry]));
  for (const entry of sent) {
    const match = byDay.get(entry.weekday);
    if (!match || match.planId !== entry.planId || !confirmsTime(entry.time, match.time)) return false;
    byDay.delete(entry.weekday);
  }
  return true;
}

/** The installed-app receipt can look valid after losing a move's time, session id or a shift's end date. */
function confirmsChange(sent: ScheduleChangeInput, saved: ScheduleChange): boolean {
  if (sent.kind !== saved.kind) return false;
  if ('fromDate' in sent && (!('fromDate' in saved) || sent.fromDate !== saved.fromDate)) return false;
  if ('sessionId' in sent && sent.sessionId && (!('sessionId' in saved) || sent.sessionId !== saved.sessionId)) return false;
  const wanted = 'time' in sent ? sent.time : undefined, got = 'time' in saved ? saved.time : undefined;
  if (!confirmsTime(wanted, got)) return false;
  switch (sent.kind) {
    // A date-only request can gain a session id. A move to an empty day loses its conflict choice.
    case 'move': return saved.kind === 'move' && sent.toDate === saved.toDate && (!saved.onConflict || sent.onConflict === saved.onConflict);
    case 'shift': return saved.kind === 'shift' && sent.days === saved.days && sent.until === saved.until;
    case 'add': return saved.kind === 'add' && sent.planId === saved.planId && sent.toDate === saved.toDate;
    case 'putBack': return saved.kind === 'putBack' && sent.changeId === saved.changeId;
    case 'time': case 'skip': return true;
  }
}

export function createScheduleStore(request: (path: string, method?: string, body?: unknown, key?: string) => Promise<unknown>,
  isCurrent: () => boolean): ScheduleStore {
  const call = async (path: string, method = 'GET', body?: unknown, key?: string): Promise<unknown> => {
    const changed = (effect: boolean) => new ApiError(409, 'session_changed',
      'The account session changed. Check the original account before repeating a change.', false, effect);
    if (!isCurrent()) throw changed(false);
    try {
      return await request(path, method, body, key);
    } finally {
      if (!isCurrent()) throw changed(method !== 'GET');
    }
  };
  /** A success that cannot be read may still have been stored, so it stays unconfirmed and can be repeated with its key. */
  const confirm = <T>(decode: (value: unknown) => T, result: unknown): T => {
    try { return decode(result); } catch (error) {
      if (error instanceof ApiError) throw new ApiError(error.status, error.code, error.message, true);
      throw error;
    }
  };
  return Object.freeze<ScheduleStore>({
    read: async (from, to, zone) => {
      const view = decodeSchedule(await call(`/v1/schedule?${scheduleQuery(from, to, zone)}&${FULL}`));
      // A date alone cannot identify one of several sessions on the same day.
      if (view.days.some(day => !day.sessionId)) return invalid();
      return view;
    },
    change: async (current, change, key) => confirm(value => {
      const result = decodeScheduleChangeReceipt(value);
      return confirmsChange(change, result.change) ? result : invalid();
    }, await call(`/v1/schedule/changes?${FULL}`, 'POST', { ...change, expectedRevision: current.revision, zone: current.zone }, key)),
    undo: async (current, changeId, key) => confirm(value => {
      const result = decodeScheduleUndoReceipt(value);
      return result.removed.id === changeId ? result : invalid();
    }, await call(`/v1/schedule/changes/${encodeURIComponent(changeId)}?expectedRevision=${current.revision}&${FULL}`, 'DELETE', undefined, key)),
    saveWeekly: async (current, template, effectiveFrom, key) => confirm(value => {
      const result = decodeScheduleTemplateReceipt(value);
      if (result.zone !== current.zone || !confirmsTemplate(template, result.template)) return invalid();
      // A started workout can push the actual start later than requested.
      return result.effectiveFrom && result.effectiveFrom >= effectiveFrom ? result : invalid();
    }, await call(`/v1/schedule/template?${FULL}`, 'PUT', { expectedRevision: current.revision, zone: current.zone, template, effectiveFrom }, key)),
  });
}
