import { sameDay } from '../../../demoStore';
import { dayFrom } from '../model';

export function dayTitle(date: Date) {
  if (sameDay(date.getTime(), dayFrom(Date.now(), 1).getTime())) return 'Tomorrow';
  return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}
const full = (date: Date, part: 'long' | 'short') => date.toLocaleDateString('en-US', { weekday: part });
export const weekdayOf = (date: Date) => full(date, 'long');
export const monthDay = (date: Date) => date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
export const shortWeekday = (date: Date) => full(date, 'short');

const names = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
/** `Monday, Wednesday and Friday`. 0 is Monday. */
export function trainingDays(days: readonly number[]) {
  if (days.length === 7) return 'Every day';
  return listed([...days].sort((a, b) => a - b).map(day => names[day]));
}
export const listed = (words: readonly string[]) =>
  words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;
