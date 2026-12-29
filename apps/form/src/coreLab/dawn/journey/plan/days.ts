import { sameDay } from '../../../demoStore';
import type { Plan } from '../../../contract';
import { countOf, dayFrom } from '../model';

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
/** `20 minutes, 3 exercises, 7 sets`. Each number stays on the line of its own word. */
export const sizeOf = (plan: Plan) =>
  [countOf(plan.minutes, 'minute'), countOf(plan.moves.length, 'exercise'), countOf(plan.total, 'set')].map(part => part.replace(' ', '\u00a0')).join(', ');
export const listed = (words: readonly string[]) =>
  words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;
