// Adding up what someone did, over a week, a month, a year and all of it.
import { addDays, dateNumber, daysBetween, monthName, sayDay, shortDate, shortDay, TODAY } from '../../core/dates';
import { lifted, plural, sayLoad, timesDone, totalLifted } from '../../core/facts';
import type { Facts, Session, SetGoal } from '../../core/types';

export type Span = 'week' | 'month' | 'year' | 'all';
export type Units = 'lb' | 'kg';
export const inUnits = (lb: number, units: Units) => (units === 'kg' ? lb / 2.205 : lb);
/** "33,640 lb" */
export const sayWeight = (lb: number, units: Units) => `${Math.round(inUnits(lb, units)).toLocaleString('en-US')} ${units}`;
/** "Dec 10 to 16", or "Dec 31 to Jan 6". Both days count. */
export const sayRange = (from: string, to: string) => (from === to ? sayDay(from) : `${shortDate(from)} to ${monthName(from) === monthName(to) ? dateNumber(to) : shortDate(to)}`);

/** A stretch of days. `to` counts. */
export type Slot = { key: string; from: string; to: string; label: string; long: string };
const monthStart = (back: number) => new Date(Date.UTC(Number(TODAY.slice(0, 4)), Number(TODAY.slice(5, 7)) - 1 - back, 1)).toISOString().slice(0, 10);
/** A month is four whole weeks that end today, so no bar is short only because its week has just begun. */
export function slots(span: Span, first: string): Slot[] {
  if (span === 'week') return Array.from({ length: 7 }, (_, i) => { const d = addDays(TODAY, i - 6); return { key: d, from: d, to: d, label: d === TODAY ? 'Today' : shortDay(d), long: sayDay(d) }; });
  if (span === 'month') return Array.from({ length: 4 }, (_, i) => { const from = addDays(TODAY, (i - 4) * 7 + 1), to = addDays(from, 6); return { key: from, from, to, label: shortDate(from), long: sayRange(from, to) }; });
  if (span === 'year') return Array.from({ length: 12 }, (_, i) => { const from = monthStart(11 - i), to = i === 11 ? TODAY : addDays(monthStart(10 - i), -1); return { key: from, from, to, label: monthName(from), long: `${monthName(from)} ${from.slice(0, 4)}${i === 11 ? ' so far' : ''}` }; });
  const weeks = Math.max(2, Math.ceil((daysBetween(first, TODAY) + 1) / 7)), step = Math.ceil(weeks / 12) * 7, count = Math.ceil((weeks * 7) / step);
  return Array.from({ length: count }, (_, i) => { const from = addDays(TODAY, (i - count) * step + 1), to = addDays(from, step - 1); return { key: from, from, to, label: shortDate(to), long: `By ${to === TODAY ? 'today' : shortDate(to)}` }; });
}
export const within = (sessions: readonly Session[], from: string, to: string) => sessions.filter((s) => s.date >= from && s.date <= to);

export type MeasureId = 'weight' | 'workouts' | 'minutes' | 'sets' | 'reps';
export type Measure = { id: MeasureId; /** Above the number. */ name: string; /** Under a small number. */ short: string; of: (s: Session) => number; say: (n: number, units: Units) => string; figure: (n: number, units: Units) => string };
const count = (n: number) => Math.round(n).toLocaleString('en-US');
/** What can be charted, for everything or for one movement. Minutes belong to a whole workout, so one movement shows its sets. */
export function measures(only?: string, loaded = true): Measure[] {
  const mine = (s: Session) => (only ? s.moves.filter((m) => m.id === only) : s.moves), each = (s: Session, of: (x: SetGoal, id: string) => number) => mine(s).reduce((n, m) => n + m.sets.reduce((k, x) => k + of(x, m.id), 0), 0);
  const weight: Measure = { id: 'weight', name: 'Weight lifted', short: 'lifted', of: (s) => totalLifted(mine(s)), say: sayWeight, figure: (n, u) => count(inUnits(n, u)) };
  const workouts: Measure = { id: 'workouts', name: only ? 'Workouts with it' : 'Workouts', short: 'workouts', of: (s) => (only ? Number(mine(s).length > 0) : s.snack ? 0 : 1), say: (n) => plural(n, 'workout'), figure: count };
  if (!only) return [weight, workouts, { id: 'minutes', name: 'Time moving', short: 'minutes', of: (s) => s.minutes, say: (n) => plural(n, 'minute'), figure: count }];
  const first: Measure = loaded ? weight : { id: 'reps', name: 'Reps', short: 'reps', of: (s) => each(s, (x) => x.reps ?? 0), say: (n) => plural(n, 'rep'), figure: count };
  return [first, workouts, { id: 'sets', name: 'Sets', short: 'sets', of: (s) => each(s, () => 1), say: (n) => plural(n, 'set'), figure: count }];
}
const sum = (sessions: readonly Session[], of: Measure['of']) => sessions.reduce((n, s) => n + of(s), 0);
export const SPAN_DAYS: Record<Span, number> = { week: 7, month: 28, year: 365, all: 0 };
const BEFORE: Record<Span, string> = { week: 'the 7 days before', month: 'the 4 weeks before', year: 'the year before', all: '' };
export type Window = { total: number; /** Said under the number. */ when: string; /** Against the same stretch before it. */ against: string; slots: (Slot & { value: number })[] };
/** One chart's worth of numbers. All of time adds up as it goes. */
export function look(sessions: readonly Session[], span: Span, m: Measure, units: Units): Window {
  const first = sessions.at(-1)?.date ?? TODAY; let run = 0;
  const list = slots(span, first).map((slot) => { const value = sum(within(sessions, slot.from, slot.to), m.of); run += value; return { ...slot, value: span === 'all' ? run : value }; });
  const total = span === 'all' ? sum(sessions, m.of) : list.reduce((n, x) => n + x.value, 0), from = list[0].from;
  if (span === 'all') return { total, when: `Since ${shortDate(first)}`, against: '', slots: list };
  const days = daysBetween(from, TODAY) + 1, earlier = within(sessions, addDays(from, -days), addDays(from, -1)), was = sum(earlier, m.of), more = total - was;
  const against = first > addDays(from, -days) && !earlier.length ? `You started on ${shortDate(first)}.` : Math.round(inUnits(Math.abs(more), units)) === 0 || more === 0 ? `The same as ${BEFORE[span]}.` : `${m.say(Math.abs(more), units)} ${more > 0 ? 'more' : m.id === 'weight' ? 'less' : 'fewer'} than ${BEFORE[span]}.`;
  return { total, when: span === 'year' ? 'Past 12 months' : span === 'month' ? `Past 4 weeks, ${sayRange(from, TODAY)}` : `Past 7 days, ${sayRange(from, TODAY)}`, against, slots: list };
}

/* ---------------- one movement ---------------- */

/** Movements someone has done: starred ones first, in their own order, then the ones done most. */
export function doneMovements(f: Pick<Facts, 'sessions' | 'favorites'>): { stars: string[]; rest: string[] } {
  const times = new Map<string, number>(); for (const s of f.sessions) for (const m of s.moves) times.set(m.id, (times.get(m.id) ?? 0) + 1);
  return { stars: f.favorites.filter((id) => times.has(id)), rest: [...times.keys()].filter((id) => !f.favorites.includes(id)).sort((a, b) => times.get(b)! - times.get(a)!) };
}
export type Time = { key: string; date: string; session: string; sets: SetGoal[]; best: SetGoal; /** Its heaviest set, or most reps or seconds. */ top: number; /** All its sets together. */ all: number };
export type Story = { kind: 'load' | 'reps' | 'secs'; times: Time[] };
/** Every time a movement was done, oldest first, by what matters for it. */
export function storyOf(f: Pick<Facts, 'sessions'>, id: string): Story {
  const done = timesDone(f, id), kind = done.some((x) => x.sets.some((y) => y.load)) ? 'load' : done[0]?.sets[0].secs !== undefined ? 'secs' : 'reps';
  const size = (x: SetGoal) => (kind === 'load' ? x.load ?? 0 : kind === 'secs' ? x.secs ?? 0 : x.reps ?? 0);
  return { kind, times: done.map((x) => { const best = x.sets.reduce((a, b) => (size(b) > size(a) || (size(b) === size(a) && (b.reps ?? 0) > (a.reps ?? 0)) ? b : a)); return { key: x.session, date: x.date, session: x.session, sets: x.sets, best, top: size(best), all: x.sets.reduce((n, y) => n + (kind === 'load' ? lifted(y, id) : size(y)), 0) }; }).reverse() };
}
export const sayTop = (kind: Story['kind'], n: number, id: string, units: Units) => (kind === 'load' ? sayLoad({ load: n }, id, units) || 'No weight' : kind === 'secs' ? `${n} sec` : plural(n, 'rep'));
/** "15 lb to 30 lb since Oct 21", or how often, when it stayed the same. */
export function sayStory(f: Pick<Facts, 'sessions' | 'profile'>, id: string): string {
  const { kind, times } = storyOf(f, id), first = times[0], last = times.at(-1); if (!first || !last) return 'Not done yet';
  const a = sayTop(kind, first.top, id, f.profile.units), b = sayTop(kind, last.top, id, f.profile.units);
  return times.length > 1 && last.top > first.top ? `${kind === 'load' ? a.split(' ')[0] : a.replace(/ reps?| sec/, '')} to ${b} since ${shortDate(first.date)}` : `${plural(times.length, 'time')}, last on ${shortDate(last.date)}`;
}
