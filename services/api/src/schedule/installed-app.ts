import { DomainError } from '../errors.js';
import type { ScheduleChange, ScheduleView } from './schemas.js';

/**
 * The answers apps installed before session ids can read. Those apps check every key and reject the whole answer when
 * one is unknown, so newer fields and newer change kinds are left out here. The days themselves stay complete: a
 * one-off session is an ordinary session to them. Requests with `include=sessions` get the full answers instead.
 */
const newerKind = (change: ScheduleChange) => change.kind === 'add' || change.kind === 'putBack';

export function installedAppChange(change: ScheduleChange): ScheduleChange {
  const { sessionId: _session, until: _until, ...known } = change as ScheduleChange & { sessionId?: string; until?: string };
  return known as ScheduleChange;
}

export function installedAppView(view: ScheduleView) {
  const { effectiveFrom: _from, changes, days, ...known } = view;
  // Without its change in the list, a day must not offer that change's id for undo.
  const hidden = new Set(changes.filter(newerKind).map(change => change.id));
  return { ...known, changes: changes.filter(change => !newerKind(change)).map(installedAppChange),
    days: days.map(({ sessionId: _session, added: _added, changeId, ...day }) => ({ ...day, ...(changeId && !hidden.has(changeId) ? { changeId } : {}) })) };
}

/**
 * Template, change and undo receipts. Stored receipts stay complete; only the answer is reduced. An answer about a
 * newer kind of change has no older shape, so it is refused; run inside the write, that refuses the write as well.
 */
export function installedAppReceipt(body: Record<string, unknown>): Record<string, unknown> {
  const { effectiveFrom: _from, ...known } = body;
  for (const key of ['change', 'removed'] as const) {
    const change = known[key] as ScheduleChange | undefined;
    if (!change) continue;
    if (newerKind(change)) throw new DomainError(409, 'schedule_update_required', 'Update the app to make this change.');
    known[key] = installedAppChange(change);
  }
  return known;
}
