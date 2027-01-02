// The question on the progress page: what to show, of which movement, over how long. Its three words are the whole of it.
import { addDays, dateNumber, monday, monthName, sayDay, shortDate, shortDay, TODAY } from '../../whole/core/dates';
import { lifted, nameOf, timesDone } from '../../whole/core/facts';
import type { Facts, Session } from '../../whole/core/types';
import { low } from './say';

export type What = 'weight' | 'heaviest' | 'sets' | 'minutes' | 'workouts';
export type Span = 'week' | 'month' | 'quarter' | 'year' | 'all';
export type Question = { what: What; /** A movement, or `all`. */ move: string; span: Span };
export const usual: Question = { what: 'weight', move: 'all', span: 'quarter' };
/** Someone who trains without weights is asked about their sets, never shown a weight of nothing. */
const usesWeights = (f: Pick<Facts, 'sessions'>) => !f.sessions.length || f.sessions.some((s) => s.moves.some((m) => m.sets.some((x) => x.load)));
export const questionOf = (f: Pick<Facts, 'areas' | 'sessions'>): Question => ({ ...usual, ...(usesWeights(f) ? null : { what: 'sets' as const }), ...(f.areas.question as Partial<Question> | undefined) });
/** Minutes and workouts are of a whole day, and a heaviest set is of one movement. */
export function asked(f: Facts, want: Partial<Question>): Facts {
  const q = { ...questionOf(f), ...want };
  if (q.what === 'heaviest' && q.move === 'all') { if (want.move === 'all') q.what = 'weight'; else q.move = f.favorites[0] ?? f.sessions[0]?.moves[0]?.id ?? 'all'; }
  if (q.what === 'minutes' || q.what === 'workouts') { if (want.move && want.move !== 'all') q.what = 'heaviest'; else q.move = 'all'; }
  return { ...f, areas: { ...f.areas, question: q } };
}
export const sayWhat: Record<What, string> = { weight: 'the weight I lifted', heaviest: 'my heaviest set', sets: 'the sets I did', minutes: 'the minutes I trained', workouts: 'my workouts' };
export const saySpan: Record<Span, string> = { week: 'this week', month: 'a month', quarter: 'three months', year: 'a year', all: 'all time' };
export const sayMoveWord = (q: Question) => (q.move === 'all' ? (q.what === 'minutes' || q.what === 'workouts' ? 'everything' : 'every movement') : low(nameOf(q.move)));
/** Ready questions, in the words someone would use. */
export const questions = (f: Facts): { text: string; q: Question }[] => { const best = f.favorites.find((id) => timesDone(f, id).some((t) => t.sets.some((s) => s.load))); return [
  ...(best ? [{ text: `Is my ${low(nameOf(best))} getting heavier?`, q: { what: 'heaviest', move: best, span: 'quarter' } as Question }] : []),
  { text: 'How many minutes did I train this month?', q: { what: 'minutes', move: 'all', span: 'month' } }, { text: 'How often did I work out this year?', q: { what: 'workouts', move: 'all', span: 'year' } }, ...(usesWeights(f) ? [{ text: 'How much did I lift this week?', q: { what: 'weight', move: 'all', span: 'week' } as Question }] : []),
]; };

export type Bar = { key: string; label: string; long: string; value: number };
export type Answer = { bars: Bar[]; /** The one number that answers it. */ value: number; unit: string; /** What it is, in a few words. */ note: string; /** The sessions behind it, newest first. */ log: Session[]; say: (n: number) => string };
/** Counted from logged sets only. */
export function answerTo(f: Facts, q: Question): Answer {
  const mine = (s: Session) => (q.move === 'all' ? s.moves : s.moves.filter((m) => m.id === q.move)), loaded = (q.move === 'all' && usesWeights(f)) || timesDone(f, q.move).some((t) => t.sets.some((x) => x.load)), timed = q.move !== 'all' && timesDone(f, q.move)[0]?.sets[0]?.secs !== undefined;
  // A movement done with someone's own weight is counted in reps, or in seconds.
  const own = !loaded && (q.what === 'weight' || q.what === 'heaviest'), best = q.what === 'heaviest';
  const of = (s: Session): number => q.what === 'minutes' ? s.minutes : q.what === 'workouts' ? (s.snack ? 0 : 1) : q.what === 'sets' ? mine(s).reduce((n, m) => n + m.sets.length, 0)
    : own ? (best ? Math.max(0, ...mine(s).flatMap((m) => m.sets.map((x) => x.reps ?? x.secs ?? 0))) : mine(s).reduce((n, m) => n + m.sets.reduce((a, x) => a + (x.reps ?? x.secs ?? 0), 0), 0))
      : best ? Math.max(0, ...mine(s).flatMap((m) => m.sets.map((x) => x.load ?? 0))) : mine(s).reduce((n, m) => n + m.sets.reduce((a, x) => a + lifted(x, m.id), 0), 0);
  const week = monday(TODAY), oldest = f.sessions.at(-1)?.date ?? TODAY, from = q.span === 'week' ? week : q.span === 'month' ? addDays(week, -28) : q.span === 'quarter' ? addDays(week, -77) : q.span === 'year' ? monthStart(-11) : oldest < monthStart(-11) ? oldest : monthStart(-5);
  const log = f.sessions.filter((s) => s.date >= from && (q.move === 'all' || mine(s).length) && (q.what !== 'workouts' || !s.snack)), join = (list: readonly Session[]) => (best ? Math.max(0, ...list.map(of)) : list.reduce((n, s) => n + of(s), 0)), sum = (a: string, b: string) => join(log.filter((s) => s.date >= a && s.date < b));
  const bars: Bar[] = q.span === 'week' ? Array.from({ length: 7 }, (_, i) => { const d = addDays(week, i); return { key: d, label: shortDay(d)[0], long: sayDay(d), value: sum(d, addDays(d, 1)) }; })
    : q.span === 'month' || q.span === 'quarter' ? Array.from({ length: q.span === 'month' ? 5 : 12 }, (_, i, n = q.span === 'month' ? 5 : 12) => { const d = addDays(week, (i - n + 1) * 7); return { key: d, label: shortDate(d), long: i === n - 1 ? 'This week' : `Week of ${shortDate(d)}`, value: sum(d, addDays(d, 7)) }; })
      : Array.from({ length: q.span === 'year' ? 12 : 6 }, (_, i, n = q.span === 'year' ? 12 : 6) => { const d = monthStart(i - n + 1); return { key: d, label: monthName(d), long: `${monthName(d)} ${d.slice(0, 4)}`, value: sum(d, monthStart(i - n + 2)) }; });
  const unit = q.what === 'minutes' ? 'minutes' : q.what === 'workouts' ? 'workouts' : q.what === 'sets' ? 'sets' : own ? (timed ? 'seconds' : 'reps') : f.profile.units, scale = unit === 'kg' ? 1 / 2.205 : 1, say = (n: number) => !n ? 'Nothing' : `${Math.round(n * scale).toLocaleString('en-US')} ${n === 1 ? unit.replace(/s$/, '') : unit}`;
  const first = log.at(-1), last = log[0], grew = best && first && last ? of(last) - of(first) : 0;
  const note = best ? (log.length < 2 ? 'Your heaviest so far' : grew > 0 ? `${say(grew)} more than on ${shortDate(first!.date)}` : grew < 0 ? `${say(-grew)} less than on ${shortDate(first!.date)}. A lighter day still counts.` : `The same as on ${shortDate(first!.date)}`) : q.span === 'week' ? 'So far this week' : `Since ${first ? shortDate(first.date) : shortDate(from)}`;
  return { bars, value: Math.round(join(log) * scale), unit, note, log, say };
}
function monthStart(k: number) { return new Date(Date.UTC(Number(TODAY.slice(0, 4)), Number(TODAY.slice(5, 7)) - 1 + k, 1)).toISOString().slice(0, 10); }
export const dayMark = (iso: string) => ({ day: shortDay(iso), date: `${monthName(iso)} ${dateNumber(iso)}` });
