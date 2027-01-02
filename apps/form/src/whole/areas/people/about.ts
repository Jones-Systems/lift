// What Coach keeps about someone, in their own words. They can change or delete any of it.
import type { LimitWord } from '../../core/care';
import { longDay } from '../../core/dates';
import type { Facts } from '../../core/types';

export type About = { notes: string[]; /** Coach may work things out from the workouts. */ notice: boolean; /** Words a link opens Coach with. */ begin?: string;
  /** The plan was made from these in the first conversation, so it follows them. */ chat?: boolean; /** What each sentence, limit and sore spot means, for first/on20/keep.ts. */ meant?: Record<string, object> };
export const aboutStart: About = { notes: ['I train at home, with two dumbbells and a bench', 'Mornings suit me best'], notice: true };
/** The answers set-up gives for each of the eight, and how the chosen one is read back. */
export const hardWords: readonly { id: LimitWord | 'fine'; label: string; read: string }[] = [{ id: 'fine', label: 'Fine', read: 'Fine for you' }, { id: 'help', label: 'I can with help', read: 'You can with help' }, { id: 'rather', label: 'I’d rather not', read: 'You’d rather not' }, { id: 'cant', label: 'I can’t', read: 'You can’t' }];
/** The days someone really trains, from what they logged. */
export function usualDays(f: Pick<Facts, 'sessions'>): string | null {
  const count = new Map<string, number>(), full = f.sessions.filter((s) => !s.snack); if (full.length < 6) return null;
  for (const s of full) count.set(longDay(s.date), (count.get(longDay(s.date)) ?? 0) + 1);
  const days = [...count].filter(([, n]) => n >= full.length / 5).map(([d]) => d), order = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']; days.sort((a, b) => order.indexOf(a) - order.indexOf(b));
  return days.length ? `You usually train on ${days.length > 1 ? `${days.slice(0, -1).join(', ')} and ${days.at(-1)}` : days[0]}.` : null;
}
