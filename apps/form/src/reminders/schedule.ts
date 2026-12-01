// Pure reminder schedule rules. No React, native or network imports: the port, sync and Settings share these.
import type { Preferences } from '../api/domain';

/** ISO 8601 weekday: 1 is Monday, 7 is Sunday. */
export type IsoWeekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type ReminderTime = Readonly<{ hour: number; minute: number }>;
export type ReminderPlan = Readonly<{ weekdays: readonly IsoWeekday[]; hour: number; minute: number }>;
/**
 * Optional explicit training days and time. The mounted app has no weekday or time-of-day schedule yet, so today the
 * weekdays are spread from trainingDaysPerWeek and the time is the default. A future schedule contract passes its own.
 */
export type ReminderScheduleInput = Readonly<{ weekdays?: readonly number[]; time?: ReminderTime }>;

export const DEFAULT_REMINDER_TIME: ReminderTime = Object.freeze({ hour: 18, minute: 0 });
export const REMINDER_CONTENT = Object.freeze({
  title: 'Time to train',
  body: 'Your Form workout is ready when you are.',
});

// Evenly spread training days, starting Monday, with rest days between sessions where the count allows it.
const SPREAD: Readonly<Record<number, readonly IsoWeekday[]>> = Object.freeze({
  1: [1], 2: [2, 4], 3: [1, 3, 5], 4: [1, 2, 4, 5], 5: [1, 2, 3, 4, 5], 6: [1, 2, 3, 4, 5, 6], 7: [1, 2, 3, 4, 5, 6, 7],
});
const SHORT_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function trainingWeekdays(daysPerWeek: number): IsoWeekday[] {
  if (typeof daysPerWeek !== 'number' || !Number.isFinite(daysPerWeek)) return [];
  const count = Math.round(daysPerWeek);
  return count >= 1 && count <= 7 ? [...SPREAD[count]] : [];
}

function validTime(time: ReminderTime | undefined): ReminderTime {
  return time && Number.isInteger(time.hour) && time.hour >= 0 && time.hour <= 23 &&
    Number.isInteger(time.minute) && time.minute >= 0 && time.minute <= 59 ? time : DEFAULT_REMINDER_TIME;
}

/** The reminders Form should have scheduled for these saved preferences, or null when none should exist. */
export function reminderPlan(
  prefs: Pick<Preferences, 'remindersEnabled' | 'trainingDaysPerWeek'>, schedule?: ReminderScheduleInput,
): ReminderPlan | null {
  if (prefs.remindersEnabled !== true) return null;
  const explicit = schedule?.weekdays?.filter((day): day is IsoWeekday => Number.isInteger(day) && day >= 1 && day <= 7);
  const weekdays = explicit && explicit.length ? [...new Set(explicit)].sort((a, b) => a - b) : trainingWeekdays(prefs.trainingDaysPerWeek);
  if (!weekdays.length) return null;
  const { hour, minute } = validTime(schedule?.time);
  return Object.freeze({ weekdays: Object.freeze(weekdays), hour, minute });
}

/** Stable identity for comparing what is scheduled with what should be. */
export function planKey(plan: ReminderPlan | null): string {
  return plan ? `${plan.weekdays.join(',')}@${plan.hour}:${plan.minute}` : 'none';
}

export function formatReminderTime({ hour, minute }: ReminderTime): string {
  const suffix = hour < 12 ? 'AM' : 'PM';
  const h = hour % 12 === 0 ? 12 : hour % 12;
  return `${h}:${String(minute).padStart(2, '0')} ${suffix}`;
}

/** "Mon, Wed and Fri at 6:00 PM"; "Every day at 6:00 PM". */
export function describePlan(plan: ReminderPlan): string {
  const days = plan.weekdays.length === 7 ? 'Every day' : plan.weekdays.map(day => SHORT_DAYS[day - 1])
    .reduce((text, day, index, all) => index === 0 ? day : `${text}${index === all.length - 1 ? ' and ' : ', '}${day}`, '');
  return `${days} at ${formatReminderTime(plan)}`;
}

/** Native weekly trigger weekday: 1 is Sunday, 7 is Saturday. */
export function nativeWeekday(day: IsoWeekday): number {
  return (day % 7) + 1;
}
