// The sample person's calendar. Today is fixed, so every screen and every check agrees.
import type { DayId } from './types';

export const TODAY = '2027-01-06';
const DAY = 86_400_000;
const at = (iso: string) => new Date(`${iso}T12:00:00Z`);
export const dayIds: readonly DayId[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const LONG = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const MONTH = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const addDays = (iso: string, days: number) => new Date(at(iso).getTime() + days * DAY).toISOString().slice(0, 10);
export const daysBetween = (from: string, to: string) => Math.round((at(to).getTime() - at(from).getTime()) / DAY);
/** Monday is 0. */
export const weekday = (iso: string) => (at(iso).getUTCDay() + 6) % 7;
export const monday = (iso: string) => addDays(iso, -weekday(iso));
export const weekOf = (iso: string) => Array.from({ length: 7 }, (_, i) => addDays(monday(iso), i));
export const dateNumber = (iso: string) => at(iso).getUTCDate();
export const longDay = (iso: string) => LONG[weekday(iso)];
export const shortDay = (iso: string) => LONG[weekday(iso)].slice(0, 3);
/** "Jan 6" */
export const shortDate = (iso: string) => `${MONTH[at(iso).getUTCMonth()]} ${dateNumber(iso)}`;
export const monthName = (iso: string) => MONTH[at(iso).getUTCMonth()];
/** "Today", "Tomorrow", "Yesterday", or "Friday, Jan 8" */
export function sayDay(iso: string): string {
  const d = daysBetween(TODAY, iso);
  return d === 0 ? 'Today' : d === 1 ? 'Tomorrow' : d === -1 ? 'Yesterday' : `${longDay(iso)}, ${shortDate(iso)}`;
}
