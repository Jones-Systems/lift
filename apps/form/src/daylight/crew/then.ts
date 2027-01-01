// You, earlier. When nobody else is around, your own past workouts keep you company.
import { addDays, daysBetween, TODAY } from '../../whole/core/dates';
import { heaviest, nameOf, todays } from '../../whole/core/facts';
import type { Facts, Live, Session } from '../../whole/core/types';

export type Then = { session: Session; /** Under its mark. */ short: string; /** In a sentence or as a title. */ label: string };
const same = (f: Pick<Facts, 'sessions'>, name?: string) => { const all = f.sessions.filter((x) => !x.snack && x.date < TODAY), by = all.filter((x) => x.name === name); return by.length ? by : all; };
const ago = (iso: string) => { const d = daysBetween(iso, TODAY); return d === 7 ? 'A week ago' : d < 14 ? `${d} days ago` : d < 60 ? `${Math.round(d / 7)} weeks ago` : `${Math.round(d / 30)} months ago`; };
/** The last time, about a month back, and the very first time this person did today's workout. */
export function thens(f: Pick<Facts, 'sessions' | 'workouts'>): Then[] {
  const list = same(f, todays(f)?.name); if (!list.length) return [];
  const last = list[0], old = list[list.length - 1], month = list.find((x) => x.date <= addDays(TODAY, -28) && x !== old), out: Then[] = [{ session: last, short: 'Last', label: ago(last.date) }];
  if (month && month !== last) out.push({ session: month, short: 'Before', label: ago(month.date) });
  if (old !== last) out.push({ session: old, short: 'First', label: 'Where you started' });
  return out;
}
/** The same workout the last time, to train beside. */
export const beside = (f: Pick<Facts, 'sessions'>, live: Live): Session | undefined => f.sessions.find((x) => x.name === live.name && x.date < TODAY && !x.snack);
/** What grew most since an earlier workout: "Goblet squat went from 25 to 30 lb." Nothing when nothing did. */
export function grew(f: Pick<Facts, 'sessions' | 'workouts'>, from: Session): { id: string; was: number; now: number } | null {
  let best: { id: string; was: number; now: number } | null = null; const now = todays(f)?.moves ?? f.sessions[0]?.moves ?? [];
  for (const m of from.moves) { const then = heaviest([m])?.set.load, plan = now.find((x) => x.id === m.id), top = plan ? Math.max(0, ...plan.sets.map((x) => x.load ?? 0)) : 0; if (then && top > then && (!best || top - then > best.now - best.was)) best = { id: m.id, was: then, now: top }; }
  return best;
}
export const sayGrew = (g: NonNullable<ReturnType<typeof grew>>) => `${nameOf(g.id)} has gone from ${g.was} to ${g.now} lb since then.`;
