import { DomainError } from '../errors.js';
import type { ScheduleChange, ScheduleView } from './schemas.js';

/**
 * Older apps reject the whole response on an unknown key. They understand time on a day, but not on a move
 * or as a separate change. One-off sessions still appear as ordinary days. Only `include=sessions` opts in
 * to the full change history and receipts.
 */
export function installedAppChange(change: ScheduleChange) {
  if (change.kind === 'move') {
    const { sessionId: _session, time: _time, ...move } = change;
    return move;
  }
  if (change.kind === 'skip') {
    const { sessionId: _session, ...skip } = change;
    return skip;
  }
  if (change.kind === 'shift') {
    const { until: _until, ...shift } = change;
    return shift;
  }
  return undefined;
}

export function installedAppView(view: ScheduleView) {
  const { effectiveFrom: _from, changes, days, ...known } = view;
  // Without its change in the list, a day must not offer that change's id for undo.
  const visible = changes.map(installedAppChange).filter(change => change !== undefined);
  const visibleIds = new Set(visible.map(change => change.id));
  return { ...known, changes: visible,
    days: days.map(({ sessionId: _session, added: _added, changeId, ...day }) => ({ ...day, ...(changeId && visibleIds.has(changeId) ? { changeId } : {}) })) };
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
    const visible = installedAppChange(change);
    if (!visible) throw new DomainError(409, 'schedule_update_required', 'Update the app to make this change.');
    known[key] = visible;
  }
  return known;
}
