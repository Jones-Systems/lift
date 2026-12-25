// Pure reminder schedule rules. No React, native or network imports: the port, sync and Settings share these.
import type { Preferences } from '../api/domain';

/** ISO 8601 weekday: 1 is Monday, 7 is Sunday. */
export type IsoWeekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type ReminderTime = Readonly<{ hour: number; minute: number }>;
export type ReminderPlan = Readonly<{ weekdays: readonly IsoWeekday[]; hour: number; minute: number }>;
/** The days and time a person picked. Without one, days are spread from trainingDaysPerWeek at the default time. */
export type ReminderChoice = ReminderPlan;

export const DEFAULT_REMINDER_TIME: ReminderTime = Object.freeze({ hour: 18, minute: 0 });
// Sent by the phone every week without asking the server, so it must hold with no plan, offline or after today's workout.
export const REMINDER_CONTENT = Object.freeze({
  title: 'Time to train',
  body: 'Open Form when you’re ready.',
});

// Evenly spread training days, starting Monday, with rest days between sessions where the count allows it.
const SPREAD: Readonly<Record<number, readonly IsoWeekday[]>> = Object.freeze({
  1: [1], 2: [2, 4], 3: [1, 3, 5], 4: [1, 2, 4, 5], 5: [1, 2, 3, 4, 5], 6: [1, 2, 3, 4, 5, 6], 7: [1, 2, 3, 4, 5, 6, 7],
});
export const SHORT_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function trainingWeekdays(daysPerWeek: number): IsoWeekday[] {
  if (typeof daysPerWeek !== 'number' || !Number.isFinite(daysPerWeek)) return [];
  const count = Math.round(daysPerWeek);
  return count >= 1 && count <= 7 ? [...SPREAD[count]] : [];
}

const within = (value: unknown, min: number, max: number) => Number.isInteger(value) && (value as number) >= min && (value as number) <= max;

export function isReminderChoice(value: unknown): value is ReminderChoice {
  const row = value as Partial<ReminderChoice> | null;
  return !!row && typeof row === 'object' && within(row.hour, 0, 23) && within(row.minute, 0, 59) &&
    Array.isArray(row.weekdays) && row.weekdays.length > 0 && new Set(row.weekdays).size === row.weekdays.length &&
    row.weekdays.every(day => within(day, 1, 7));
}

/** What reminders use now, or would use once turned on. null only when there is no choice and no valid training days. */
export function reminderTimes(trainingDaysPerWeek: number, choice: ReminderChoice | null = null): ReminderPlan | null {
  const weekdays = choice ? [...choice.weekdays].sort((a, b) => a - b) : trainingWeekdays(trainingDaysPerWeek);
  if (!weekdays.length) return null;
  const { hour, minute } = choice ?? DEFAULT_REMINDER_TIME;
  return Object.freeze({ weekdays: Object.freeze(weekdays), hour, minute });
}

/** The reminders Form should have scheduled for these saved preferences, or null when none should exist. */
export function reminderPlan(
  prefs: Pick<Preferences, 'remindersEnabled' | 'trainingDaysPerWeek'>, choice: ReminderChoice | null = null,
): ReminderPlan | null {
  return prefs.remindersEnabled === true ? reminderTimes(prefs.trainingDaysPerWeek, choice) : null;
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
