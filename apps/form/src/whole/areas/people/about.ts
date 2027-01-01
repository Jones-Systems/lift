// What Coach keeps about someone, in their own words. They can change or delete any of it.
import { limits, type LimitId, type LimitWord } from '../../core/care';
import { longDay } from '../../core/dates';
import type { Facts } from '../../core/types';

export type About = { notes: string[]; /** Coach may work things out from the workouts. */ notice: boolean; /** Words a link opens Coach with. */ begin?: string };
export const aboutStart: About = { notes: ['I train at home, with two dumbbells and a bench', 'Mornings suit me best'], notice: true };
const asked: Record<LimitWord, string> = { cant: 'You can’t', help: 'You need help', rather: 'You’d rather not' };
/** What is hard for someone, as they answered it. */
export const sayHard = (id: LimitId, word: LimitWord) => ({ title: limits[id].name, sub: `${asked[word]}. From set-up` });
/** The days someone really trains, from what they logged. */
export function usualDays(f: Pick<Facts, 'sessions'>): string | null {
  const count = new Map<string, number>(), full = f.sessions.filter((s) => !s.snack); if (full.length < 6) return null;
  for (const s of full) count.set(longDay(s.date), (count.get(longDay(s.date)) ?? 0) + 1);
  const days = [...count].filter(([, n]) => n >= full.length / 5).map(([d]) => d), order = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']; days.sort((a, b) => order.indexOf(a) - order.indexOf(b));
  return days.length ? `You usually train on ${days.length > 1 ? `${days.slice(0, -1).join(', ')} and ${days.at(-1)}` : days[0]}.` : null;
}
