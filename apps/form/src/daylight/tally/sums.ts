// Adding up what was logged, for the numbers page.
import { addDays, monday, monthName, sayDay, shortDate, shortDay, TODAY } from '../../whole/core/dates';
import { countSets, nameOf, sayLoad, totalLifted } from '../../whole/core/facts';
import type { Facts, Session, SetGoal } from '../../whole/core/types';

export type Span = 'week' | 'month' | 'all';
export type What = 'weight' | 'sets' | 'minutes' | 'workouts';
export type Column = { key: string; label: string; /** Said when it is picked. */ long: string; value: number };
export const whats: Record<What, { label: string; of: (s: Session) => number; unit: (n: number, units: 'lb' | 'kg') => string }> = {
  weight: { label: 'Weight', of: (s) => totalLifted(s.moves), unit: (_, units) => `${units} lifted` }, sets: { label: 'Sets', of: (s) => countSets(s.moves), unit: (n) => (n === 1 ? 'set' : 'sets') },
  minutes: { label: 'Minutes', of: (s) => s.minutes, unit: () => 'minutes' }, workouts: { label: 'Workouts', of: () => 1, unit: (n) => (n === 1 ? 'workout' : 'workouts') },
};
const inUnits = (n: number, what: What, units: 'lb' | 'kg') => (what === 'weight' && units === 'kg' ? Math.round(n / 2.205) : n);
/** The first day a span covers. A month is this week and the four before it. */
export const since = (span: Span, sessions: readonly Session[]) => (span === 'week' ? monday(TODAY) : span === 'month' ? addDays(monday(TODAY), -28) : sessions.at(-1)?.date ?? TODAY);
export const within = (span: Span, sessions: readonly Session[]) => { const from = since(span, sessions); return sessions.filter((x) => x.date >= from); };
export function columns(span: Span, what: What, sessions: readonly Session[], units: 'lb' | 'kg'): Column[] {
  const sum = (from: string, to: string) => inUnits(sessions.filter((x) => x.date >= from && x.date < to).reduce((n, x) => n + whats[what].of(x), 0), what, units), week = monday(TODAY);
  if (span === 'week') return Array.from({ length: 7 }, (_, i) => { const d = addDays(week, i); return { key: d, label: shortDay(d), long: sayDay(d), value: sum(d, addDays(d, 1)) }; });
  if (span === 'month') return Array.from({ length: 5 }, (_, i) => { const d = addDays(week, (i - 4) * 7); return { key: d, label: shortDate(d), long: i === 4 ? 'This week' : `Week of ${shortDate(d)}`, value: sum(d, addDays(d, 7)) }; });
  const from = since('all', sessions), out: Column[] = []; let y = Number(from.slice(0, 4)), m = Number(from.slice(5, 7));
  for (let n = 0; n < 24; n += 1) { const at = `${y}-${String(m).padStart(2, '0')}-01`; if (at > TODAY) break; m += 1; if (m > 12) { m = 1; y += 1; } out.push({ key: at, label: monthName(at), long: `${monthName(at)} ${at.slice(0, 4)}`, value: sum(at, `${y}-${String(m).padStart(2, '0')}-01`) }); }
  return out.slice(-12);
}

/* ---------------- one movement ---------------- */

const worth = (s: SetGoal) => (s.load ?? 0) * 1000 + (s.reps ?? s.secs ?? 0);
/** The heaviest set, or the longest one when it is body weight. */
export const bestOf = (sets: readonly SetGoal[]) => sets.reduce((a, b) => (worth(b) > worth(a) ? b : a));
export type Times = { date: string; session: string; sets: SetGoal[]; best: SetGoal }[];
/** Every movement someone has done in a span, most often first. */
export function byMovement(sessions: readonly Session[]): { id: string; times: Times }[] {
  const all = new Map<string, Times>(); for (const x of sessions) for (const m of x.moves) if (m.sets.length) all.set(m.id, [...(all.get(m.id) ?? []), { date: x.date, session: x.id, sets: m.sets, best: bestOf(m.sets) }]);
  return [...all].map(([id, times]) => ({ id, times })).sort((a, b) => b.times.length - a.times.length || nameOf(a.id).localeCompare(nameOf(b.id)));
}
/** What its line follows: the weight, or the reps or seconds of the best set. */
export const follows = (times: Times) => { const loaded = times.some((t) => t.best.load); return (t: Times[number]) => (loaded ? t.best.load ?? 0 : t.best.reps ?? t.best.secs ?? 0); };
/** "+10 lb" from the first time to the latest. Empty with one time, or when nothing changed. */
export function changed(id: string, times: Times, units: 'lb' | 'kg'): { text: string; up: boolean } | null {
  if (times.length < 2) return null; const of = follows(times), d = of(times[0]) - of(times.at(-1)!); if (!d) return null; const n = Math.abs(d), loaded = times.some((t) => t.best.load);
  return { up: d > 0, text: `${d > 0 ? '+' : '−'}${loaded ? sayLoad({ load: n }, id, units).replace(' each', '') : `${n} ${times[0].best.secs !== undefined ? 'sec' : n === 1 ? 'rep' : 'reps'}`}` };
}

/* ---------------- body weight ---------------- */

export type Weighed = { date: string; lb: number };
/** Made-up mornings on the scale, until someone adds their own. */
export const sampleWeights: Weighed[] = [171, 170, 170.5, 169.5, 169, 168.5, 168].map((lb, i) => ({ date: addDays(TODAY, (i - 6) * 12 - 2), lb })).reverse();
export const weightsOf = (f: Pick<Facts, 'areas'>): Weighed[] => (f.areas.tally?.weights as Weighed[] | undefined) ?? sampleWeights;
