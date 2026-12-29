import { useMemo } from 'react';
import { civil, dayText, monday, shift } from '../dates';
import type { Journey } from '../model';
import type { Move, Unit } from '../port';
import { completed, count, startOf, summarize, weightText, type MovementHistory, type Period, type Workout } from '../progress/records';
import { shownLoad } from '../weight';
import type { Credit, Snack } from './store';

export const metrics = ['lifted', 'minutes', 'sessions'] as const;
export type Metric = (typeof metrics)[number];
export const metricName: Record<Metric, string> = { lifted: 'Lifted', minutes: 'Minutes', sessions: 'Sessions' };
export const spans = ['Week', 'Month', 'Lifetime'] as const;
export type SpanName = (typeof spans)[number];

/** One amount in two parts: full workouts, and the short exercise snacks around them. */
export type Amount = { main: number; snack: number };
export type Act = { day: string; name: string; snack: boolean; lifted: number; minutes: number; sets: number };

/** The one way a workout's time becomes minutes, everywhere: whole minutes, and never less than one. */
export const minutesOf = (row: Pick<Workout, 'seconds'>) => row.seconds === null ? null : Math.max(1, Math.round(row.seconds / 60));

const pounds = (sets: { kg: number | null; reps: number | null }[], unit: Unit) =>
  sets.reduce((sum, set) => sum + (set.kg && set.reps ? shownLoad(set.kg, unit) * set.reps : 0), 0);
/** What a snack's counted sets lifted, in the person's own unit. Sets done by the clock have no reps to count. */
export const snackLifted = (snack: Snack, unit: Unit) => pounds(snack.sets ?? [], unit);
/** The same, less the sets that a finished workout already counts. */
export const snackOwn = (snack: Snack, credit: Credit | undefined, rows: Workout[], unit: Unit) =>
  snackLifted(snack, unit) - (credit?.session && rows.some(row => row.session.id === credit.session) ? pounds(credit.moved ?? snack.sets ?? [], unit) : 0);

/**
 * Every finished workout and snack as one simple list, oldest first. A finished 5-minute block counts as a snack. Sets a
 * snack handed to a workout are lifted once, there.
 */
export function activity(rows: Workout[], snacks: Snack[], credits: Record<string, Credit>, unit: Unit, today: string): Act[] {
  return [
    ...rows.map(row => ({ day: row.day, name: row.session.routine.name, snack: row.session.routine.minutes === 5,
      lifted: row.lifted, minutes: minutesOf(row) ?? 0, sets: row.session.sets.length })),
    ...snacks.map(row => ({ day: row.day, name: row.name, snack: true, lifted: snackOwn(row, credits[row.id], rows, unit), minutes: row.minutes, sets: row.sets?.length ?? 0 })),
  ].filter(act => act.day <= today).sort((a, b) => a.day.localeCompare(b.day));
}
/** Finished workouts, oldest first, worked out again only when something new is saved. */
export function useRows(j: Journey) {
  const { history, receipt, prefs: { unit }, schedule } = j.data;
  const { zone, today = civil() } = schedule?.value ?? {};
  const rows = useMemo(() => completed({ history, receipt }, unit, zone), [history, receipt, unit, zone]);
  return { rows, today };
}

const sizeOf = (act: Act, metric: Metric) => metric === 'sessions' ? 1 : act[metric];
export function amountOf(acts: Act[], metric: Metric): Amount {
  const sum = (snack: boolean) => acts.reduce((total, act) => act.snack === snack ? total + sizeOf(act, metric) : total, 0);
  // Weight is never split: a short block lifts just as much as it lifts.
  return metric === 'lifted' ? { main: sum(false) + sum(true), snack: 0 } : { main: sum(false), snack: sum(true) };
}
export const whole = ({ main, snack }: Amount) => main + snack;
export const amountText = (value: number, metric: Metric, unit: Unit) => metric === 'lifted' ? `${weightText(value)} ${unit}`
  : metric === 'minutes' ? count(Math.round(value), 'minute') : count(Math.round(value), 'session');

export type Bucket = {
  key: string; start: string; end: string;
  /** Short name under the mark, spoken name, and whether it includes today or is still ahead. */
  label: string; name: string; now: boolean; ahead: boolean; acts: Act[];
};
export type Span = { title: string; dates: string; start: string; end: string; current: boolean; buckets: Bucket[] };

const short = (day: string) => dayText(day, { month: 'short', day: 'numeric' });
export function rangeText(start: string, end: string) {
  if (start === end) return short(start);
  return short(start) + '–' + (start.slice(0, 7) === end.slice(0, 7) ? Number(end.slice(-2)) : short(end));
}
const within = (acts: Act[], start: string, end: string) => acts.filter(act => act.day >= start && act.day <= end);
const monthStart = (today: string, back: number) => {
  const index = Number(today.slice(0, 4)) * 12 + Number(today.slice(5, 7)) - 1 + back;
  return Math.floor(index / 12) + '-' + String(index % 12 + 1).padStart(2, '0') + '-01';
};
const monthEnd = (first: string) => shift(monthStart(first, 1), -1);

function bucket(acts: Act[], today: string, start: string, end: string, label: string, name: string): Bucket {
  return { key: start, start, end, label, name, now: start <= today && today <= end, ahead: start > today, acts: within(acts, start, end) };
}
/** Monday to Sunday, one mark a day. `back` is 0 for this week, -1 for last week. */
function weekSpan(acts: Act[], today: string, back: number): Span {
  const start = shift(monday(today), back * 7), end = shift(start, 6);
  return { start, end, current: !back, dates: rangeText(start, end),
    title: back === 0 ? 'This week' : back === -1 ? 'Last week' : rangeText(start, end),
    buckets: Array.from({ length: 7 }, (_, i) => {
      const day = shift(start, i);
      return bucket(acts, today, day, day, dayText(day, { weekday: 'short' }), dayText(day));
    }) };
}
/** One calendar month, one mark a week. The first and last weeks stop at the month's edge. */
function monthSpan(acts: Act[], today: string, back: number): Span {
  const start = monthStart(today, back), end = monthEnd(start);
  const buckets: Bucket[] = [];
  for (let from = start; from <= end;) {
    const sunday = shift(monday(from), 6), to = sunday < end ? sunday : end;
    buckets.push(bucket(acts, today, from, to, Number(from.slice(-2)) + (from === to ? '' : '–' + Number(to.slice(-2))), rangeText(from, to)));
    from = shift(to, 1);
  }
  return { start, end, current: !back, buckets, dates: rangeText(start, end),
    title: dayText(start, { month: 'long', ...(start.slice(0, 4) !== today.slice(0, 4) && { year: 'numeric' }) }) };
}
const most = 14;
/** Everything since the first entry, in weeks at first and in months once there are many. */
function lifetimeSpan(acts: Act[], today: string): Span {
  const first = acts[0]?.day ?? today, start = monday(first);
  const weeks = Math.round((Date.parse(monday(today)) - Date.parse(start)) / 604_800_000) + 1;
  const buckets: Bucket[] = [];
  if (weeks <= most) {
    for (let i = 0; i < weeks; i++) {
      const from = shift(start, i * 7), to = shift(from, 6);
      const month = dayText(to < today ? to : today, { month: 'short' });
      const fresh = !i || month !== dayText(shift(to, -7), { month: 'short' });
      buckets.push(bucket(acts, today, from, to, i && i === weeks - 1 ? 'Now' : fresh ? month : '', rangeText(from, to)));
    }
  } else {
    const months = (Number(today.slice(0, 4)) - Number(first.slice(0, 4))) * 12 + Number(today.slice(5, 7)) - Number(first.slice(5, 7)) + 1;
    const step = Math.ceil(months / 12);
    for (let i = 0; i < months; i += step) {
      const from = monthStart(first, i), to = monthEnd(monthStart(first, Math.min(months, i + step) - 1));
      const name = dayText(from, { month: 'long', year: 'numeric' });
      buckets.push(bucket(acts, today, from, to, dayText(from, { month: step > 3 ? undefined : 'short', year: step > 3 ? 'numeric' : undefined }), name));
    }
  }
  return { start: first, end: today, current: true, title: 'Since ' + short(first), dates: rangeText(first, today), buckets };
}
export function spanOf(name: SpanName, acts: Act[], today: string, back = 0): Span {
  return name === 'Week' ? weekSpan(acts, today, back) : name === 'Month' ? monthSpan(acts, today, back) : lifetimeSpan(acts, today);
}
/** Open on the closest view that already has something to show, so Progress never starts on an empty chart. */
export function bestSpan(acts: Act[], today: string): SpanName {
  const busy = (name: SpanName) => spanOf(name, acts, today).buckets.filter(row => row.acts.some(act => act.lifted || !act.snack)).length;
  return busy('Week') >= 3 ? 'Week' : busy('Month') >= 3 ? 'Month' : 'Lifetime';
}

export type Compared = { trend: 'up' | 'level' | 'easy' | 'none'; text: string };
/** A kind comparison with the period before. An unfinished period is compared with the same point last time. */
export function compared(name: SpanName, acts: Act[], today: string, back: number, metric: Metric, unit: Unit): Compared {
  const span = spanOf(name, acts, today, back), before = spanOf(name, acts, today, back - 1);
  const period = name.toLowerCase();
  const reached = shift(before.start, Math.round((Date.parse(today) - Date.parse(span.start)) / 86_400_000));
  const partway = span.current && reached < before.end;
  const rival = name === 'Week' ? (partway ? 'this point last week' : span.current ? 'last week' : 'the week before')
    : (partway ? 'this point in ' : '') + before.title;
  const now = whole(amountOf(within(acts, span.start, span.end), metric));
  const then = whole(amountOf(within(acts, before.start, partway ? reached : before.end), metric));
  if (!now) return { trend: 'none', text: span.current ? `A fresh ${period}, with plenty of room in it.` : `A quiet ${period}. Rest counts too.` };
  if (!then) return { trend: 'up', text: acts[0].day >= span.start ? `Your very first ${period}. A good start.` : `Back at it after a quiet ${period}.` };
  const gap = Math.round(now) - Math.round(then);
  if (!gap) return { trend: 'level', text: `Right level with ${rival}.` };
  const size = amountText(Math.abs(gap), metric, unit);
  return gap > 0 ? { trend: 'up', text: `${size} more than ${rival}.` }
    : { trend: 'easy', text: `A lighter ${period}: ${size} ${metric === 'lifted' ? 'less' : 'fewer'} than ${rival}.` };
}

export type Step = { day: string; value: number; text: string };
export type Story = {
  /** What rose: the weight, the reps, or simply everything moved so far. */
  kind: 'load' | 'reps' | 'total' | 'first'; headline: string; line: string; steps: Step[];
};
export type Exercise = {
  id: string; move: Move; times: number; lifted: number; reps: number; best: string; story: Story;
};

/** A stair needs no hundredths: 9.07 kg reads as 9.1. */
const plain = (value: number) => weightText(Math.round(value * 10) / 10);
/** Keeps the first moment and the latest few, so a long climb still fits. */
const trimmed = (steps: Step[], keep: number) => steps.length <= keep ? steps : [steps[0], ...steps.slice(1 - keep)];
export const stepLimit = 5;

function storyOf({ history, series }: MovementHistory, unit: Unit): Story {
  const since = history[0].row.day;
  const from = 'since ' + short(since);
  const loads = [...series.values()].filter(row => row.metric.key.endsWith('"heaviest"]')).sort((a, b) => b.points.length - a.points.length)[0];
  const raises: Step[] = [];
  for (const { row, value } of loads?.points ?? []) {
    if (!raises.length || value > raises[raises.length - 1].value) raises.push({ day: row.day, value, text: plain(value) + ' ' + unit });
  }
  if (raises.length > 1) {
    const top = raises[raises.length - 1];
    return { kind: 'load', steps: trimmed(raises, stepLimit), headline: `${plain(raises[0].value)} → ${top.text}`,
      line: `The weight went up ${raises.length === 2 ? 'once' : raises.length === 3 ? 'twice' : raises.length - 1 + ' times'} ${from}` };
  }
  const best: Step[] = [];
  for (const { row, sets } of history) {
    const reps = Math.max(0, ...sets.map(result => result.set.reps ?? 0));
    if (reps && (!best.length || reps > best[best.length - 1].value)) best.push({ day: row.day, value: reps, text: count(reps, 'rep') });
  }
  if (best.length > 1) return { kind: 'reps', steps: trimmed(best, stepLimit), headline: `${best[0].value} → ${best[best.length - 1].text}`,
    line: `More reps in your best set ${from}` };
  const size = (item: (typeof history)[number]) => item.sets.reduce((sum, result) => sum + (loads ? result.volume?.amount ?? 0 : result.set.reps ?? 0), 0);
  const label = (value: number) => loads ? weightText(value) + ' ' + unit : count(value, 'rep');
  const total = history.reduce((sum, item) => sum + size(item), 0);
  if (history.length < 2 || !total) return { kind: 'first', headline: raises[0]?.text ?? best[0]?.text ?? count(history[0].sets.length, 'set'),
    line: `Your starting point, ${short(since)}`, steps: [raises[0] ?? best[0] ?? { day: since, value: 1, text: 'Start' }] };
  const chunk = Math.max(1, Math.ceil(history.length / 4));
  let running = 0;
  const steps = Array.from({ length: Math.ceil(history.length / chunk) }, (_, i) => {
    const part = history.slice(i * chunk, (i + 1) * chunk);
    running += part.reduce((sum, item) => sum + size(item), 0);
    return { day: part[part.length - 1].row.day, value: running, text: label(running) };
  });
  return { kind: 'total', headline: label(total), line: `Everything you’ve moved ${from}`, steps };
}

type Result = MovementHistory['history'][number]['sets'][number];
const setText = ({ heaviest, set }: Result, unit: Unit) => heaviest ? `${plain(heaviest.value)} ${unit}` + (set.reps ? ` × ${set.reps}` : '') : set.reps ? count(set.reps, 'rep') : '';
const beats = (a: Result, b: Result) => (a.heaviest?.value ?? 0) - (b.heaviest?.value ?? 0) || (a.set.reps ?? 0) - (b.set.reps ?? 0);

/** Favorites first in the person's order, then whatever is done most often. */
export function exercisesOf(rows: Workout[], period: Period, today: string, unit: Unit, favourites: string[]): Exercise[] {
  const start = startOf(period, today);
  const often = summarize(rows).movements;
  const { movements } = summarize(rows.filter(row => row.day >= start && row.day <= today));
  const rank = (id: string) => { const at = favourites.indexOf(id); return at < 0 ? favourites.length : at; };
  return [...often.values()].map(({ move, history }) => {
    const inside = movements.get(move.id);
    const sets = inside?.history.flatMap(item => item.sets) ?? [];
    const top = [...sets].sort((a, b) => beats(b, a))[0];
    return {
      id: move.id, move, times: history.length, reps: sets.reduce((sum, item) => sum + (item.set.reps ?? 0), 0),
      lifted: sets.reduce((sum, item) => sum + (item.volume?.amount ?? 0), 0),
      best: top ? setText(top, unit) : '',
      story: inside ? storyOf(inside, unit) : { kind: 'first' as const, headline: 'Resting', line: 'Nothing logged in this stretch', steps: [] },
    };
  }).sort((a, b) => rank(a.id) - rank(b.id) || b.times - a.times);
}

/** Exercises that set a new heaviest set, by workout id. One pass, oldest first. */
export function bestsBySession(rows: Workout[]) {
  const top = new Map<string, number>(), found = new Map<string, Set<string>>();
  for (const row of rows) for (const { move, results } of row.groups) {
    if (!move) continue;
    for (const { heaviest } of results) {
      if (!heaviest) continue;
      const key = move.id + heaviest.key, before = top.get(key);
      if (before !== undefined && heaviest.value > before) {
        const marks = found.get(row.session.id) ?? new Set<string>();
        found.set(row.session.id, marks.add(move.id));
      }
      if (before === undefined || heaviest.value > before) top.set(key, heaviest.value);
    }
  }
  return found;
}
