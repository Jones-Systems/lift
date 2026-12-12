// Time-of-day compatibility with servers from before time-of-day changes. Framework and transport free, like the
// controller. Such a server does not know the `time` change kind, nor a `time` on a move or a weekly entry, and refuses
// the whole request as a plain `invalid_request` (400 or 422): nothing was written, so the draft is kept and the
// person is told the time can't change yet, with a one-tap way to keep the current time.
import type { ScheduleChangeInput, ScheduleTemplateEntry } from '../../api/domain';

/** Client-side code for a time-of-day write an older server refused. Never sent by a server. */
export const SCHEDULE_TIME_UNSUPPORTED_CODE = 'schedule_time_unsupported';

/** True when a one-off change sends a time of day: the `time` kind, or a move that also sets the time. */
export function changeCarriesTime(change: ScheduleChangeInput): boolean {
  return change.kind === 'time' || (change.kind === 'move' && change.time !== undefined);
}

/**
 * True when a weekly template sends a time of day the week it replaces never had. An older server never returns a
 * time, so only a template that newly adds one can be why it refuses the request.
 */
export function templateCarriesTime(template: readonly ScheduleTemplateEntry[], previous: readonly ScheduleTemplateEntry[]): boolean {
  return template.some(entry => entry.time !== undefined) && !previous.some(entry => entry.time !== undefined);
}

/** A definite refusal of the request's shape (not a conflict, a stale revision or a lost reply). */
export function isShapeRejection(error: { status: number; code: string; effectUnknown: boolean }): boolean {
  return !error.effectUnknown && (error.status === 400 || error.status === 422) && error.code === 'invalid_request';
}
