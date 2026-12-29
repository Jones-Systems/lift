import { weekday, type Ahead, type DayMark } from '../model';
import { useDawn } from '../state';

/** A workout on a day still to come, or today's own. */
export type Coming = Pick<Ahead, 'plan' | 'date' | 'slot' | 'moved'>;

/** What each day holds, so every calendar says the same. */
export function useDays() {
  const { week, coming, plan, profile, schedule, reschedule, now } = useDawn();
  const today = weekday(new Date(now));
  // Days from this Monday to wherever today's workout waits. Nothing waits once it is done, or while training is paused.
  const waiting = reschedule && today + schedule.day;
  const extra = !profile.days.includes(today);
  return {
    waiting,
    /** Today is not one of the person's training days, so its workout is an offer. */
    extra,
    week: extra ? week.map(day => day.today ? { ...day, planned: false } : day) : week,
    holds: (day: DayMark): readonly Coming[] => day.done ? [] : day.today && waiting === today ? [{ plan, date: day.date, slot: 'a' }]
      : coming.filter(item => item.date.toDateString() === day.date.toDateString()),
  };
}

const say = (date: Date, options: Intl.DateTimeFormatOptions) => date.toLocaleDateString('en-US', options);
export const dayNames = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;
export const longDate = (date: Date) => say(date, { weekday: 'long', month: 'long', day: 'numeric' });
export const shortDate = (date: Date) => say(date, { weekday: 'short', month: 'short', day: 'numeric' });
export const monthDay = (date: Date) => say(date, { month: 'short', day: 'numeric' });
export const shortDay = (date: Date) => say(date, { weekday: 'short' });

/** `Monday, Wednesday and Friday`, with short names when there are many. */
export function daysText(days: readonly number[], short = days.length > 3) {
  const words = days.map(day => short ? dayNames[day].slice(0, 3) : dayNames[day]);
  return words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`;
}

/** What a day holds, in words. `waiting` is true where today's workout is, which may be another day. */
export function dayWords({ done, planned, snack, today }: DayMark, waiting = false) {
  const parts = [
    done ? 'workout done' : waiting && !today ? 'today’s workout, moved here'
      : planned ? today ? 'workout today' : 'workout planned' : waiting && 'an extra workout, if you’d like',
    snack && 'exercise snack',
  ];
  return parts.filter(Boolean).join(', ') || (today ? 'nothing planned' : 'rest day');
}
