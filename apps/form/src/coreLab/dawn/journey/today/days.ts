import { weekday, type Ahead, type DayMark } from '../model';
import { useDawn } from '../state';

/** A workout on a day still to come, or today's own. */
export type Coming = Pick<Ahead, 'plan' | 'date' | 'slot' | 'moved'>;

/** What each day holds, so every calendar in Dawn says the same. */
export function useDays() {
  const { week, coming, plan, profile, schedule, reschedule, now } = useDawn();
  const today = weekday(new Date(now));
  // Days from this Monday to wherever today's workout waits. Nothing waits once it is done, or while training is paused.
  const sun = reschedule && today + schedule.day;
  const extra = !profile.days.includes(today);
  return {
    sun,
    /** Today is not one of the person's training days, so its workout is an offer. */
    extra,
    week: extra ? week.map(day => day.today ? { ...day, planned: false } : day) : week,
    holds: (day: DayMark): readonly Coming[] => day.done ? [] : day.today && sun === today ? [{ plan, date: day.date, slot: 'a' }]
      : coming.filter(item => item.date.toDateString() === day.date.toDateString()),
  };
}
