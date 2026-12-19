// One schedule controller per account session, owned by the shell. Framework free: snapshot/subscribe like
// settings/model.ts, generation fencing, single-flight writes and a retained retry that resends the SAME payload,
// revision and key. A result is applied locally only after the server acknowledged it, and never optimistically.
import type { FormResources } from '../../api/resources';
import type { Schedule, ScheduleChange, ScheduleChangeInput, ScheduleDay, ScheduleTemplateEntry } from '../../api/domain';
import type { Remote, ServerError } from '../training/model';
import { changeCarriesTime, isShapeRejection, SCHEDULE_TIME_UNSUPPORTED_CODE, templateCarriesTime } from './compat';
import { addDays, mondayOf, type CivilDate } from './dates';
import { applyPreview, dayKey, movedSessions, occupantOn } from './preview';
import { describeChange, type ChangeSummary } from './today';

export type ScheduleIntent =
  | { scope: 'once'; change: ScheduleChangeInput }
  | { scope: 'weekly'; template: ScheduleTemplateEntry[]; previous: ScheduleTemplateEntry[] };
export type AcknowledgedChange =
  | { kind: 'change'; revision: number; change: ScheduleChange; summary: ChangeSummary }
  | { kind: 'template'; revision: number; zone: string; template: ScheduleTemplateEntry[];
      previous: ScheduleTemplateEntry[]; summary: ChangeSummary };
export type ScheduleResult =
  | { status: 'saved'; receipt: AcknowledgedChange }
  | { status: 'undone'; receipt: AcknowledgedChange }
  /** A move hit a date the server says is taken. `occupant` is null when the refreshed week shows the date is free now. */
  | { status: 'occupied'; occupant: ScheduleDay | null }
  | { status: 'stale'; sourceGone: boolean }
  | { status: 'unknown' }
  | { status: 'failed'; error: ServerError };
export type ScheduleOperation = ScheduleIntent | { scope: 'undo'; of: AcknowledgedChange };
/** Only 'pending' (a write in flight) and 'unknown' (confirmable with `retry`) are ever held; every other outcome is a ScheduleResult. */
export type ScheduleCommand = { intent: ScheduleOperation; state: { status: 'pending' } | { status: 'unknown'; error: ServerError } };
export type ScheduleSnapshot = Readonly<{ view: Remote<Schedule>; command: ScheduleCommand | null; busy: boolean }>;
export interface ScheduleController {
  /** Referentially stable until the next emit. */
  snapshot(): ScheduleSnapshot;
  subscribe(listener: () => void): () => void;
  refresh(): Promise<void>;
  submit(intent: ScheduleIntent, source?: ScheduleDay): Promise<ScheduleResult>;
  /** Only while `command.state` is 'unknown': resends the retained payload, revision and key. */
  retry(): Promise<ScheduleResult>;
  /** Reverses exactly the acknowledged `receipt`; fails with `undo_unavailable` once the week has changed since. */
  undo(receipt: AcknowledgedChange): Promise<ScheduleResult>;
  /** Abandons an unconfirmed command (the next refresh shows what the server holds). */
  discard(): void;
  dispose(): void;
}
export type ScheduleControllerDeps = {
  resources: Pick<FormResources, 'schedule' | 'changeSchedule' | 'undoScheduleChange' | 'saveScheduleTemplate'>;
  isCurrent: () => boolean;
  onUnauthenticated: () => void;
  /** The command key for one write. */
  newKey: () => string;
  /** The device zone; only seeds a schedule that does not exist yet. */
  zone: () => string;
  /** The device's civil date; seeds the first window before the schedule's own `today` is known. */
  today: () => CivilDate;
};

const failure = (code: string, message: string): ServerError => ({ status: 0, code, message, effectUnknown: false });
export const SESSION_CHANGED = failure('session_changed', 'The account session changed. Check the original account before repeating a change.');
export const SCHEDULE_BUSY = failure('schedule_busy', 'Another schedule change is still being confirmed.');
export const SCHEDULE_NOT_READY = failure('schedule_unavailable', 'Your week isn’t loaded yet.');
export const UNDO_UNAVAILABLE = failure('undo_unavailable', 'Your week changed since then, so this can’t be undone here.');

/** Duck-typed so the controller loads without the transport: an ApiError carries exactly these fields. */
function toServerError(error: unknown): ServerError {
  const e = error as Partial<ServerError> | null;
  if (e && typeof e === 'object' && typeof e.code === 'string') {
    return { status: typeof e.status === 'number' ? e.status : 0, code: e.code,
      message: typeof e.message === 'string' ? e.message : 'Something went wrong.', effectUnknown: e.effectUnknown === true };
  }
  return { status: 0, code: 'client_error', message: error instanceof Error ? error.message : 'Something went wrong.', effectUnknown: false };
}
/** A write that may have applied: the transport lost it, or the server failed. Retry resends the same payload. */
const isUncertain = (e: ServerError) => e.effectUnknown || e.status === 0 || e.status >= 500;
const isOccupied = (e: ServerError) => e.status === 409 && e.code === 'schedule_date_occupied';
/** A write that sets a time of day, which a server from before time-of-day changes refuses as `invalid_request`. */
const carriesTime = (op: ScheduleOperation) => op.scope === 'once' ? changeCarriesTime(op.change)
  : op.scope === 'weekly' ? templateCarriesTime(op.template, op.previous) : false;
const templateKey = (template: readonly ScheduleTemplateEntry[]) => JSON.stringify([...template]
  .sort((a, b) => a.weekday - b.weekday)
  .map(entry => [entry.weekday, entry.planId, entry.time?.kind ?? 'any', entry.time?.kind === 'exact' ? entry.time.at : null]));
const sameTemplate = (a: readonly ScheduleTemplateEntry[], b: readonly ScheduleTemplateEntry[]) => templateKey(a) === templateKey(b);

/** A week with nothing in it, for summaries of a receipt that arrives when the week is not loaded. */
const EMPTY_WEEK: Schedule = Object.freeze({ revision: 0, derived: true, zone: 'UTC', today: '1970-01-01', template: [], changes: [], days: [] }) as Schedule;

type Raw = { revision: number; change?: ScheduleChange; removed?: ScheduleChange; template?: ScheduleTemplateEntry[]; zone?: string };
/** What one write needs to be resent unchanged. */
type Attempt = { operation: ScheduleOperation; source?: ScheduleDay; send: () => Promise<Raw> };

export function createScheduleController(deps: ScheduleControllerDeps): ScheduleController {
  let generation = 0;
  let disposed = false;
  let view: Remote<Schedule> = { status: 'loading' };
  let command: ScheduleCommand | null = null;
  let busy = false;
  let flight: Promise<void> | null = null;
  let again = false;
  let retained: Attempt | null = null;
  /** The window the loaded week was fetched for; a locally applied change drops what it pushes past either end. */
  let loaded: { from: CivilDate; to: CivilDate } | null = null;
  let current: ScheduleSnapshot = Object.freeze({ view, command, busy });
  const listeners = new Set<() => void>();
  const live = (g: number) => !disposed && g === generation;
  const gone: ScheduleResult = { status: 'failed', error: SESSION_CHANGED };

  const emit = () => {
    if (disposed) return;
    current = Object.freeze({ view, command, busy });
    for (const listener of [...listeners]) listener();
  };

  function dispose() {
    if (disposed) return;
    disposed = true; generation++; retained = null; command = null; busy = false; listeners.clear();
  }

  /** The 16-day window: the day before this week's Monday through the Monday after next, absorbing device/schedule zone skew. */
  const windowFor = (anchor: CivilDate) => { const from = addDays(mondayOf(anchor), -1); return { from, to: addDays(from, 15) }; };

  async function fetchOnce(g: number) {
    let anchor = view.status === 'ready' ? view.value.today : deps.today();
    if (view.status === 'ready') view = { ...view, refreshing: true, refreshError: null };
    else if (view.status === 'error') view = { status: 'loading' };
    emit();
    try {
      let { from, to } = windowFor(anchor);
      let value = await deps.resources.schedule(from, to, deps.zone());
      if (!live(g)) return;
      // The schedule's own today decides the window; refetch once when it lands in another week than the device's.
      if (mondayOf(value.today) !== mondayOf(anchor)) {
        anchor = value.today; ({ from, to } = windowFor(anchor));
        value = await deps.resources.schedule(from, to, deps.zone());
        if (!live(g)) return;
      }
      loaded = { from, to };
      view = { status: 'ready', value, refreshing: false, refreshError: null };
    } catch (error) {
      if (!live(g)) return;
      const e = toServerError(error);
      if (e.code === 'session_changed') { dispose(); return; }
      if (e.status === 401) deps.onUnauthenticated();
      view = view.status === 'ready' ? { ...view, refreshing: false, refreshError: e } : { status: 'error', error: e };
    }
    emit();
  }

  function refresh(): Promise<void> {
    if (disposed) return Promise.resolve();
    // A request during a flight refetches exactly once after it settles, however many arrive.
    if (flight) { again = true; return flight; }
    const g = generation;
    flight = (async () => {
      try { do { again = false; await fetchOnce(g); } while (again && live(g)); }
      finally { if (live(g)) flight = null; }
    })();
    return flight;
  }

  const readyValue = () => (view.status === 'ready' ? view.value : null);
  const withWeek = (patch: (week: Schedule) => Schedule) => {
    const week = readyValue();
    if (week) view = { status: 'ready', value: patch(week), refreshing: true, refreshError: null };
  };

  /** Applies an acknowledged write to the loaded week; the follow-up refresh then replaces it with the server's truth. */
  function succeed(attempt: Attempt, raw: Raw): ScheduleResult {
    const before = readyValue(), op = attempt.operation;
    if (op.scope === 'undo') {
      const receipt = op.of;
      withWeek(week => receipt.kind === 'change'
        ? { ...week, revision: raw.revision, changes: week.changes.filter(change => change.id !== receipt.change.id) }
        : { ...week, revision: raw.revision, template: raw.template ?? receipt.previous });
      return { status: 'undone', receipt };
    }
    if (op.scope === 'weekly') {
      const template = raw.template ?? op.template, zone = raw.zone ?? before?.zone ?? deps.zone();
      withWeek(week => ({ ...week, revision: raw.revision, template }));
      return { status: 'saved', receipt: { kind: 'template', revision: raw.revision, zone, template, previous: op.previous,
        summary: describeChange(before ?? EMPTY_WEEK, op, []) } };
    }
    const change = raw.change as ScheduleChange;
    let moved: ReturnType<typeof movedSessions> = [];
    if (before) {
      const preview = applyPreview(before.days, op.change, change.id, loaded ?? undefined);
      moved = movedSessions(before.days, preview);
      withWeek(week => ({ ...week, revision: raw.revision, changes: [...week.changes, change],
        days: preview.map(({ key: _key, ...day }) => day) }));
    }
    return { status: 'saved', receipt: { kind: 'change', revision: raw.revision, change,
      summary: describeChange(before ?? EMPTY_WEEK, op, moved) } };
  }

  /** The outcome of a write the server (or the network) did not acknowledge. */
  async function fail(attempt: Attempt, error: unknown, g: number): Promise<ScheduleResult> {
    const e = toServerError(error), op = attempt.operation;
    const settle = () => { retained = null; busy = false; command = null; };
    if (e.code === 'session_changed') { dispose(); return { status: 'failed', error: e }; }
    if (e.status === 401) { settle(); emit(); deps.onUnauthenticated(); return { status: 'failed', error: e }; }
    // An older server: nothing was written, so this is a definite failure with its own copy, never a retry.
    if (isShapeRejection(e) && carriesTime(op)) {
      settle(); emit();
      return { status: 'failed', error: { ...e, code: SCHEDULE_TIME_UNSUPPORTED_CODE, message: 'This server can’t change the time of day yet.' } };
    }

    if (op.scope === 'once' && op.change.kind === 'move' && isOccupied(e)) {
      settle(); emit(); await refresh();
      if (!live(g)) return gone;
      return { status: 'occupied', occupant: occupantOn(readyValue()?.days ?? [], op.change.toDate, attempt.source) };
    }
    if (e.code === 'stale_revision') {
      settle(); emit(); await refresh();
      if (!live(g)) return gone;
      const week = readyValue();
      // A template write has no key, so a resend after a lost reply comes back stale: the refreshed week then already holds it.
      if (op.scope === 'weekly' && week && sameTemplate(week.template, op.template)) {
        return { status: 'saved', receipt: { kind: 'template', revision: week.revision, zone: week.zone, template: week.template,
          previous: op.previous, summary: describeChange(week, op, []) } };
      }
      if (op.scope === 'undo') {
        if (op.of.kind === 'template' && week && sameTemplate(week.template, op.of.previous)) return { status: 'undone', receipt: op.of };
        return { status: 'failed', error: UNDO_UNAVAILABLE };
      }
      const source = attempt.source;
      // Gone means this session is no longer planned on the date the sheet was opened for (moved, skipped or removed).
      const sourceGone = !!source && (!week || !week.days.some(day =>
        day.status !== 'skipped' && day.date === source.date && dayKey(day) === dayKey(source)));
      return { status: 'stale', sourceGone };
    }
    if (op.scope === 'undo' && e.code === 'schedule_change_not_found') {
      settle(); emit(); void refresh();
      return { status: 'failed', error: UNDO_UNAVAILABLE };
    }
    if (isUncertain(e)) {
      retained = attempt; busy = false;
      command = { intent: op, state: { status: 'unknown', error: { ...e, effectUnknown: true } } };
      emit();
      return { status: 'unknown' };
    }
    settle(); emit();
    return { status: 'failed', error: e };
  }

  async function run(attempt: Attempt): Promise<ScheduleResult> {
    const g = generation;
    busy = true; command = { intent: attempt.operation, state: { status: 'pending' } }; emit();
    let raw: Raw;
    try { raw = await attempt.send(); } catch (error) { return live(g) ? fail(attempt, error, g) : gone; }
    if (!live(g)) return gone;
    const result = succeed(attempt, raw);
    retained = null; busy = false; command = null; emit();
    void refresh();
    return result;
  }

  const blocked = (): ScheduleResult | null => {
    if (disposed || !deps.isCurrent()) return gone;
    if (busy || command?.state.status === 'unknown') return { status: 'failed', error: SCHEDULE_BUSY };
    return null;
  };

  async function submit(intent: ScheduleIntent, source?: ScheduleDay): Promise<ScheduleResult> {
    const stop = blocked();
    if (stop) return stop;
    const week = readyValue();
    if (!week) return { status: 'failed', error: SCHEDULE_NOT_READY };
    // Revision, zone and key are frozen here, so a retry resends exactly this write.
    const frozen = { revision: week.revision, zone: week.zone }, key = deps.newKey();
    return run({ operation: intent, source, send: () => intent.scope === 'once'
      ? deps.resources.changeSchedule(frozen, intent.change, key)
      : deps.resources.saveScheduleTemplate(frozen, intent.template) });
  }

  async function undo(receipt: AcknowledgedChange): Promise<ScheduleResult> {
    const stop = blocked();
    if (stop) return stop;
    const key = deps.newKey();
    return run({ operation: { scope: 'undo', of: receipt }, send: () => receipt.kind === 'change'
      ? deps.resources.undoScheduleChange({ revision: receipt.revision }, receipt.change.id, key)
      : deps.resources.saveScheduleTemplate({ revision: receipt.revision, zone: receipt.zone }, receipt.previous) });
  }

  async function retry(): Promise<ScheduleResult> {
    if (disposed || !deps.isCurrent()) return gone;
    if (busy || !retained || command?.state.status !== 'unknown') return { status: 'failed', error: SCHEDULE_BUSY };
    return run(retained);
  }

  function discard() {
    if (disposed || busy || command?.state.status !== 'unknown') return;
    retained = null; command = null; emit(); void refresh();
  }

  return {
    snapshot: () => current,
    subscribe(listener) { listeners.add(listener); return () => { listeners.delete(listener); }; },
    refresh, submit, retry, undo, discard, dispose,
  };
}
