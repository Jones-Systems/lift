import type { Schedule } from '../../../Reschedule';
import { dayFrom, weekday, type Ahead, type DayMark } from '../model';
import { useDawn } from '../state';

/** A workout on a day still to come, or today's own. */
export type Coming = Pick<Ahead, 'plan' | 'date' | 'slot' | 'moved'>;

/** What each day holds, so every calendar says the same. */
export function useDays() {
  const { week: marks, coming, active, plan, profile, schedule, reschedule, now } = useDawn();
  const today = weekday(new Date(now));
  // Days from this Monday to wherever today's workout waits. Nothing waits once it is done, or while training is paused.
  const waiting = reschedule && today + schedule.day;
  const extra = !profile.days.includes(today);
  const going = active ? active.entries.length / Math.max(1, active.plan.total) : 0;
  // The open workout counts as far as it has come.
  const week = marks.map(day => day.today ? { ...day, planned: day.planned && !extra, share: Math.max(day.share ?? 0, going) } : day);
  return {
    waiting,
    /** Today is not one of the person's training days, so its workout is an offer. */
    extra,
    week,
    holds: (day: DayMark): readonly Coming[] => day.done ? [] : day.today && waiting === today ? [{ plan: active?.plan ?? plan, date: day.date, slot: 'a' }]
      : coming.filter(item => item.date.toDateString() === day.date.toDateString()),
  };
}

const say = (date: Date, options: Intl.DateTimeFormatOptions) => date.toLocaleDateString('en-US', options);
export const dayNames = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;
export const longDate = (date: Date) => say(date, { weekday: 'long', month: 'long', day: 'numeric' });
export const shortDate = (date: Date) => say(date, { weekday: 'short', month: 'short', day: 'numeric' });
export const monthDay = (date: Date) => say(date, { month: 'short', day: 'numeric' });
export const shortDay = (date: Date) => say(date, { weekday: 'short' });

/** `tomorrow`, `on Friday evening` or `on Friday at 6:30 PM`, for today's workout on a later day. */
export function movedText({ day, period, time }: Schedule, now: number) {
  const on = day === 1 ? 'tomorrow' : `on ${say(dayFrom(now, day), { weekday: 'long' })}`;
  return `${on}${time ? ` at ${time}` : period === 'any' ? '' : ` ${period}`}`;
}
/** The day of a coming workout as people say it: `tomorrow`, `Friday` or `Mon, Jan 4`. */
export function dayText(date: Date, now: number) {
  const next = [1, 2, 3, 4, 5, 6].find(days => dayFrom(now, days).toDateString() === date.toDateString());
  return next === 1 ? 'tomorrow' : next ? say(date, { weekday: 'long' }) : shortDate(date);
}

/** `Monday, Wednesday and Friday`, with short names when there are many. */
export function daysText(days: readonly number[], short = days.length > 3) {
  const words = days.map(day => short ? dayNames[day].slice(0, 3) : dayNames[day]);
  return words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`;
}

/** What a day holds, in words. `waiting` is true where today's workout is, which may be another day. */
export function dayWords({ done, share = 0, planned, snack, today }: DayMark, waiting = false, two = false) {
  const parts = [
    share > 0 && share < 1 ? 'workout partly done' : done ? 'workout done' : waiting && !today ? 'today’s workout, moved here'
      : planned ? today ? 'workout today' : 'workout planned' : waiting && 'extra workout today',
    two && !done && 'another workout planned', snack && 'exercise snack',
  ];
  return parts.filter(Boolean).join(', ') || (today ? 'nothing planned' : 'rest day');
}
