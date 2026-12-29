import { atOf, dayText, shift, timeText } from '../dates';
import type { Journey } from '../model';
import { todayOf } from './SnackCredits';
import { nextReminder, reminderTimes, suggestSnack, type Reminders } from './SnackModel';
import { useExtras } from './store';

export const clockOf = (minute: number) => timeText({ kind: 'exact', at: atOf(minute) });
export const nowMinute = (at = new Date()) => at.getHours() * 60 + at.getMinutes();
/** "today at 1:00 PM", "tomorrow at 1:00 PM" or "Thursday at 1:00 PM". */
export const whenText = ({ day, at }: { day: string; at: number }, today: string) =>
  `${day === today ? 'today' : day === shift(today, 1) ? 'tomorrow' : dayText(day, { weekday: 'long' })} at ${clockOf(at)}`;
/** Puts every choice back the way it was, including the ones that were empty. */
export const restored = (before: Reminders): Partial<Reminders> => ({ paused: undefined, later: undefined, ...before });

const short = (day: number) => dayText(shift('2024-01-01', day - 1), { weekday: 'short' });
export const dayName = (day: number, weekday: 'short' | 'long' | 'narrow' = 'long') => dayText(shift('2024-01-01', day - 1), { weekday });
export function daysText(days: number[]) {
  const set = [...days].sort((a, b) => a - b), key = set.join('');
  const run = set.length > 2 && set[set.length - 1] - set[0] === set.length - 1;
  return key === '1234567' ? 'every day' : key === '67' ? 'on weekends' : run ? `${dayName(set[0])} to ${dayName(set[set.length - 1])}` : 'on ' + set.map(short).join(', ');
}
export const timesText = (rules: Reminders) => {
  const at = reminderTimes(rules).map(clockOf);
  return at.length < 2 ? at.join('') : at.slice(0, -1).join(', ') + ' and ' + at[at.length - 1];
};

/** The next moment Form would ask, and what it would suggest. */
export function useNextReminder(j: Journey, rules?: Reminders) {
  const { reminders, snacks } = useExtras();
  const today = todayOf(j), days = j.data.schedule?.value?.days ?? [], chosen = rules ?? reminders;
  const next = nextReminder(chosen, today, nowMinute(), day => days.some(item => item.date === day && item.status === 'planned'), shift);
  const plan = suggestSnack(snacks, chosen.bare);
  return { today, next, plan };
}
