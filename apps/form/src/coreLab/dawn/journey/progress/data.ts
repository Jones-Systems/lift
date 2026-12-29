import { displayLoad, formatNumber, weekStart } from '../../../../features/training/model';
import type { FigureMovement } from '../../../../features/shared/illustration';
import type { Entry, Profile, Session } from '../../../contract';
import { heaviestSet, savedWorkouts, type Saved } from '../../../progress/model';
import { countOf, type Snack } from '../model';

export type Unit = Profile['unit'];
export type Period = 'week' | 'month' | 'life';
export type Measure = 'weight' | 'minutes';
/** One bar's worth of calendar: a day, a week inside a month, or a month. `end` is not included. */
export type Bucket = {
  start: number; end: number; tick: readonly [string, string]; name: string; short: string;
  ahead: boolean; now: boolean; workouts: Saved[]; snacks: Snack[];
};
export type Span = { title: string; range: string; spoken: string; buckets: Bucket[]; earlier: boolean; later: boolean };
export type Mover = { id: string; name: string; movement: FigureMovement; weighted: boolean; kg: number; workouts: number };

const day = (date: Date, days: number) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
const month = (date: Date, months = 0) => new Date(date.getFullYear(), date.getMonth() + months, 1);
const say = (date: Date | number, options: Intl.DateTimeFormatOptions) => new Date(date).toLocaleDateString('en-US', options);
export const fullDate = (at: number) => say(at, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
export const shortDay = (at: number) => say(at, { weekday: 'short', month: 'short', day: 'numeric' });

/** `Dec 7 to 13`, naming the second month or the years only when they are needed. */
export function rangeText(from: Date, to: Date, now: Date, style: 'short' | 'long' = 'short') {
  const across = from.getFullYear() !== to.getFullYear();
  const year = across || to.getFullYear() !== now.getFullYear();
  const start = say(from, { month: style, day: 'numeric', year: across ? 'numeric' : undefined });
  const end = across || from.getMonth() !== to.getMonth() ? say(to, { month: style, day: 'numeric' }) : `${to.getDate()}`;
  return `${start} to ${end}${year ? `, ${to.getFullYear()}` : ''}`;
}

/** Where the bar that holds this moment begins, so every total uses the same local borders. */
function borderOf(period: Period, at: number) {
  const date = new Date(at);
  if (period === 'week') return day(date, 0).getTime();
  if (period === 'life') return month(date).getTime();
  return Math.max(weekStart(date).getTime(), month(date).getTime());
}

function firstMoment(workouts: readonly Saved[], snacks: readonly Snack[]) {
  return Math.min(...workouts.map(item => item.savedAt), ...snacks.map(item => item.at));
}

const within = <T,>(items: readonly T[], at: (item: T) => number, from: number, to: number) => items.filter(item => at(item) >= from && at(item) < to);

export function spanOf(period: Period, back: number, now: number, workouts: readonly Saved[], snacks: readonly Snack[]): Span {
  const today = new Date(now);
  const first = new Date(firstMoment(workouts, snacks));
  const edges: Date[] = [];
  let head: Pick<Span, 'title' | 'range' | 'spoken'>;
  if (period === 'week') {
    const monday = day(weekStart(today), -7 * back);
    for (let i = 0; i <= 7; i++) edges.push(day(monday, i));
    const title = back === 0 ? 'This week' : back === 1 ? 'Last week' : `${back} weeks ago`;
    head = { title, range: rangeText(monday, edges[6], today), spoken: `${title.toLowerCase()}, ${rangeText(monday, edges[6], today, 'long')}` };
  } else if (period === 'month') {
    const start = month(today, -back), end = month(start, 1);
    for (let edge = start; edge < end; edge = day(weekStart(edge), 7)) edges.push(edge);
    edges.push(end);
    const full = say(start, { month: 'long', year: 'numeric' });
    const near = back === 0 ? 'This month' : back === 1 ? 'Last month' : '';
    head = near ? { title: near, range: full, spoken: `${near.toLowerCase()}, ${full}` } : { title: full, range: '', spoken: full };
  } else {
    const start = month(first), months = (today.getFullYear() - start.getFullYear()) * 12 + today.getMonth() - start.getMonth() + 1;
    for (let i = 0; i <= months; i++) edges.push(month(start, i));
    const since = say(first, { month: 'long', day: 'numeric', year: 'numeric' });
    head = { title: 'All together', range: `Since ${since}`, spoken: `since ${since}` };
  }
  const buckets = edges.slice(0, -1).map((from, i): Bucket => {
    const start = from.getTime(), end = edges[i + 1].getTime(), last = day(edges[i + 1], -1);
    const one = from.getTime() === last.getTime();
    return {
      start, end, ahead: start > now, now: start <= now && now < end,
      workouts: within(workouts, item => item.savedAt, start, end), snacks: within(snacks, item => item.at, start, end),
      ...period === 'week' ? {
        tick: [say(from, { weekday: 'short' }), `${from.getDate()}`] as const, short: shortDay(start), name: say(from, { weekday: 'long', month: 'long', day: 'numeric' }),
      } : period === 'month' ? {
        tick: [one ? `${from.getDate()}` : `${from.getDate()}–${last.getDate()}`, say(from, { month: 'short' })] as const,
        short: one ? say(from, { month: 'short', day: 'numeric' }) : rangeText(from, last, today),
        name: one ? say(from, { month: 'long', day: 'numeric' }) : rangeText(from, last, today, 'long'),
      } : {
        tick: [say(from, { month: 'short' }), i === 0 || from.getMonth() === 0 ? `${from.getFullYear()}` : ''] as const,
        short: say(from, { month: 'long', year: 'numeric' }), name: say(from, { month: 'long', year: 'numeric' }),
      },
    };
  });
  return { ...head, buckets, earlier: period !== 'life' && first < edges[0], later: period !== 'life' && back > 0 };
}

/** What the chart counts: weight, plain reps for movements that never use added weight, or minutes. */
type Count = 'weight' | 'reps' | 'minutes';
type Amount = { main: number; extra: number };
const entriesOf = (workout: Session, only: string | null) => only ? workout.entries.filter(entry => entry.moveId === only) : workout.entries;

// Each workout and snack is rounded once, here. Everything else adds these whole numbers, so bars, totals and History always agree.
export const minutesOf = (seconds: number) => seconds > 0 ? Math.max(1, Math.round(seconds / 60)) : 0;
/** Half a minute is the least that adds a minute to the week. Anything shorter still counts as a snack. */
export const snackMinutes = (seconds: number) => seconds < 30 ? 0 : minutesOf(seconds);
export const weightOf = (workout: Session, unit: Unit, only: string | null = null) =>
  Math.round(displayLoad(entriesOf(workout, only).reduce((sum, entry) => sum + entry.reps * entry.kg, 0), unit));
const sumOf = <T,>(items: readonly T[], value: (item: T) => number) => items.reduce((sum, item) => sum + value(item), 0);

export function countFor(measure: Measure, only: string | null, workouts: readonly Saved[]): Count {
  if (measure === 'minutes') return 'minutes';
  return workouts.some(workout => entriesOf(workout, only).some(entry => entry.kg > 0)) ? 'weight' : 'reps';
}

export function amountOf(count: Count, only: string | null, workouts: readonly Saved[], snacks: readonly Snack[], unit: Unit): Amount {
  if (count === 'minutes') return { main: sumOf(workouts, item => minutesOf(item.seconds)), extra: sumOf(snacks, item => snackMinutes(item.seconds)) };
  return { main: sumOf(workouts, item => count === 'weight' ? weightOf(item, unit, only) : sumOf(entriesOf(item, only), entry => entry.reps)), extra: 0 };
}

/** The tallest bar in the whole history, so stepping back compares like with like. */
export function peakOf(period: Period, count: Count, only: string | null, workouts: readonly Saved[], snacks: readonly Snack[], unit: Unit) {
  const totals = new Map<number, number>();
  const add = (at: number, amount: Amount) => {
    const key = borderOf(period, at);
    totals.set(key, (totals.get(key) ?? 0) + amount.main + amount.extra);
  };
  for (const item of workouts) add(item.savedAt, amountOf(count, only, [item], [], unit));
  for (const item of snacks) add(item.at, amountOf(count, only, [], [item], unit));
  return Math.max(0, ...totals.values());
}

export const unitOf = (count: Count, value: number, unit: Unit) => count === 'minutes' ? 'min' : count === 'weight' ? unit : value === 1 ? 'rep' : 'reps';
export const spokenUnit = (count: Count, value: number, unit: Unit) => count === 'minutes' ? value === 1 ? 'minute' : 'minutes' : unitOf(count, value, unit);
/** Numbers above bars stay narrow: `12.6k` past ten thousand. */
export const compact = (value: number) => value >= 10000 ? `${formatNumber(Math.round(value / 100) / 10)}k` : formatNumber(value);
export const minutesText = (minutes: number) => `${formatNumber(minutes)} min`;
export const weightText = (weight: number, unit: Unit) => weight ? `${formatNumber(weight)} ${unit}` : 'bodyweight';

export const tally = (workouts: number, snacks: number) =>
  [workouts ? countOf(workouts, 'workout') : '', snacks ? countOf(snacks, 'snack') : ''].filter(Boolean).join(', ');

/** Every movement in the history, most practised first. */
export function movers(workouts: readonly Saved[]): Mover[] {
  const found = new Map<string, Mover>();
  for (const workout of workouts) {
    const seen = new Set<string>();
    for (const { moveId, kg } of workout.entries) {
      const move = workout.plan.moves.find(item => item.id === moveId);
      if (!move) continue;
      const item = found.get(moveId) ?? { id: moveId, name: move.name, movement: move.movement, weighted: false, kg: 0, workouts: 0 };
      if (kg > 0 && !item.weighted) { item.weighted = true; item.kg = kg; }
      if (!seen.has(moveId)) item.workouts++;
      seen.add(moveId);
      found.set(moveId, item);
    }
  }
  return [...found.values()].sort((a, b) => b.workouts - a.workouts);
}

export type Step = { at: number; value: number; kg: number; reps: number };
const RECENT = 12;
/** One movement over time, oldest first: its heaviest set in each workout, or its best reps when it never uses weight. */
export function steps(mover: Mover, workouts: readonly Saved[]): Step[] {
  return workouts.flatMap((workout): Step[] => {
    const sets = entriesOf(workout, mover.id);
    if (!sets.length) return [];
    const best = heaviestSet(sets) ?? sets.reduce((most, entry) => entry.reps > most.reps ? entry : most);
    return [{ at: workout.savedAt, kg: best.kg, reps: best.reps, value: mover.weighted ? best.kg : best.reps }];
  }).sort((a, b) => a.at - b.at).slice(-RECENT);
}

/** The best set of every exercise, in the order they are practised. */
export type Best = { mover: Mover; set: Entry; at: number; line: Step[] };
export function bestSets(all: readonly Mover[], workouts: readonly Saved[]): Best[] {
  return all.flatMap((mover): Best[] => {
    let best: { set: Entry; at: number } | undefined;
    for (const workout of workouts) {
      const own = entriesOf(workout, mover.id);
      const set = heaviestSet(own) ?? own.reduce<Entry | undefined>((most, entry) => !most || entry.reps > most.reps ? entry : most, undefined);
      if (set && (!best || set.kg > best.set.kg || (set.kg === best.set.kg && set.reps > best.set.reps))) best = { set, at: workout.savedAt };
    }
    return best ? [{ mover, ...best, line: steps(mover, workouts) }] : [];
  });
}

export const mondayOf = (now: number, back = 0) => day(weekStart(new Date(now)), -7 * back);

/** What one week or month holds, for standing it beside the one before. With one exercise named, only what belongs to it. */
export type Sum = { workouts: number; snacks: number; weight: number; reps: number; sets: number; active: number; extra: number };
export function sumUp(buckets: readonly Bucket[], unit: Unit, only: string | null = null): Sum {
  const workouts = buckets.flatMap(item => item.workouts).filter(item => !only || entriesOf(item, only).length > 0), snacks = only ? [] : buckets.flatMap(item => item.snacks);
  const time = amountOf('minutes', null, workouts, snacks, unit), sets = workouts.flatMap(item => entriesOf(item, only));
  return {
    workouts: workouts.length, snacks: snacks.length, weight: sumOf(workouts, item => weightOf(item, unit, only)),
    reps: sumOf(sets, entry => entry.reps), sets: sets.length, active: time.main, extra: time.extra,
  };
}

/** `3 workouts and 4 snacks` */
export const bothOf = (workouts: number, snacks: number) =>
  [workouts || !snacks ? countOf(workouts, 'workout') : '', snacks ? countOf(snacks, 'snack') : ''].filter(Boolean).join(' and ');

/** A week or month beside the one before it, in plain words: a title, then what was done in both. Never a score. */
export function comparison(now: Sum, before: Sum, noun: 'week' | 'month', back: number, name: string, exercise?: string): readonly [string, string] {
  const past = back > 0, last = past ? `the ${noun} before` : `last ${noun}`, own = past ? name : `This ${noun} so far`;
  const then = last.charAt(0).toUpperCase() + last.slice(1);
  if (exercise) {
    const times = (sum: Sum) => `in ${countOf(sum.workouts, 'workout')}`;
    return [back > 1 ? `${exercise}, ${name}` : `${exercise} ${past ? 'last' : 'this'} ${noun}`, now.workouts
      ? `You did it ${times(now)}. ${then} ${before.workouts ? `you did it ${times(before)}` : 'you didn’t do it'}.`
      : before.workouts ? `You ${past ? 'didn’t do it' : 'haven’t done it yet'}. ${then} you did it ${times(before)}.` : `You ${past ? 'didn’t do it then' : 'haven’t done it yet'}, or ${last}.`];
  }
  const any = now.workouts + now.snacks, had = before.workouts + before.snacks;
  if (!any) return [own, `No workouts or snacks${past ? '' : ' yet'}${had ? `. ${then} you did ${bothOf(before.workouts, before.snacks)}` : `, and none ${last}`}.`];
  const title = !had || now.workouts < before.workouts || !now.workouts ? own : now.workouts > before.workouts ? `More workouts than ${last}` : `As many workouts as ${last}`;
  return [title, `You did ${bothOf(now.workouts, now.snacks)}${past || title === own ? '' : ' so far'}. ${had ? `${then} you did ${bothOf(before.workouts, before.snacks)}` : `Nothing is saved from ${last}`}.`];
}

export { savedWorkouts };
export type { Saved };
