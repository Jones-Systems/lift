import { displayLoad, formatNumber, weekStart } from '../../../../features/training/model';
import type { FigureMovement } from '../../../../features/shared/illustration';
import type { Entry, Profile, Session } from '../../../contract';
import { heaviestSet, savedWorkouts, type Saved } from '../../../progress/model';
import { countOf, loadText, weekday, type Snack } from '../model';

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

export function firstMoment(workouts: readonly Saved[], snacks: readonly Snack[]) {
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
    const range = say(start, { month: 'long', year: 'numeric' });
    const title = back === 0 ? 'This month' : back === 1 ? 'Last month' : say(start, { month: 'long' });
    head = { title, range, spoken: `${title.toLowerCase()}, ${range}` };
  } else {
    // A brand new history still gets a few months of horizon ahead of it.
    const start = month(first), months = Math.max(3, (today.getFullYear() - start.getFullYear()) * 12 + today.getMonth() - start.getMonth() + 1);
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

/** What the chart counts: weight in kg, plain reps for movements that never use added weight, or seconds. */
export type Count = 'kg' | 'reps' | 'seconds';
export type Amount = { main: number; extra: number };
const entriesOf = (workout: Session, only: string | null) => only ? workout.entries.filter(entry => entry.moveId === only) : workout.entries;

export function countFor(measure: Measure, only: string | null, workouts: readonly Saved[]): Count {
  if (measure === 'minutes') return 'seconds';
  return workouts.some(workout => entriesOf(workout, only).some(entry => entry.kg > 0)) ? 'kg' : 'reps';
}

export function amountOf(count: Count, only: string | null, workouts: readonly Saved[], snacks: readonly Snack[]): Amount {
  if (count === 'seconds') return { main: workouts.reduce((sum, item) => sum + item.seconds, 0), extra: snacks.reduce((sum, item) => sum + item.seconds, 0) };
  return {
    main: workouts.reduce((sum, item) => sum + entriesOf(item, only).reduce((n, entry) => n + entry.reps * (count === 'kg' ? entry.kg : 1), 0), 0), extra: 0,
  };
}

/** The tallest bar in the whole history, so stepping back compares like with like. */
export function peakOf(period: Period, count: Count, only: string | null, workouts: readonly Saved[], snacks: readonly Snack[]) {
  const totals = new Map<number, number>();
  const add = (at: number, amount: Amount) => {
    const key = borderOf(period, at);
    totals.set(key, (totals.get(key) ?? 0) + amount.main + amount.extra);
  };
  for (const item of workouts) add(item.savedAt, amountOf(count, only, [item], []));
  for (const item of snacks) add(item.at, amountOf(count, only, [], [item]));
  return Math.max(0, ...totals.values());
}

/** Half units matter in a set and only clutter a total in the thousands. */
const totalOf = (kg: number, unit: Unit) => { const total = displayLoad(kg, unit); return total >= 1000 ? Math.round(total) : total; };

/** The number people read: whole minutes, or weight the way the rest of the app rounds it. */
export function shown(count: Count, amount: number, unit: Unit) {
  if (!amount) return 0;
  return count === 'seconds' ? Math.max(1, Math.round(amount / 60)) : count === 'kg' ? totalOf(amount, unit) : amount;
}
export const unitOf = (count: Count, value: number, unit: Unit) => count === 'seconds' ? 'min' : count === 'kg' ? unit : value === 1 ? 'rep' : 'reps';
export const spokenUnit = (count: Count, value: number, unit: Unit) => count === 'seconds' ? value === 1 ? 'minute' : 'minutes' : unitOf(count, value, unit);
/** Numbers above bars stay narrow: `12.6k` past ten thousand. */
export const compact = (value: number) => value >= 10000 ? `${formatNumber(Math.round(value / 100) / 10)}k` : formatNumber(value >= 100 ? Math.round(value) : value);
export const minutesText = (seconds: number) => `${formatNumber(shown('seconds', seconds, 'lb'))} min`;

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

/** The movement to open on: one whose line has come up, and among those the most practised. */
export function brightest(all: readonly Mover[], workouts: readonly Saved[]): Mover | undefined {
  const climbed = (mover: Mover) => {
    const line = steps(mover, workouts);
    return line.length > 1 && line[line.length - 1].value > line[0].value;
  };
  return all.find(mover => mover.weighted && climbed(mover)) ?? all.find(climbed) ?? all.find(mover => mover.weighted) ?? all[0];
}

export type DayTotal = { date: Date; seconds: number };
export type WeekTotal = { start: number; days: DayTotal[]; workouts: number; snacks: number; seconds: number };
export function weekTotal(monday: Date, workouts: readonly Saved[], snacks: readonly Snack[]): WeekTotal {
  const end = day(monday, 7).getTime(), start = monday.getTime();
  const own = within(workouts, item => item.savedAt, start, end), bites = within(snacks, item => item.at, start, end);
  const days = Array.from({ length: 7 }, (_, i) => ({ date: day(monday, i), seconds: 0 }));
  for (const item of own) days[weekday(new Date(item.savedAt))].seconds += item.seconds;
  for (const item of bites) days[weekday(new Date(item.at))].seconds += item.seconds;
  return { start, days, workouts: own.length, snacks: bites.length, seconds: days.reduce((sum, item) => sum + item.seconds, 0) };
}
export const mondayOf = (now: number, back = 0) => day(weekStart(new Date(now)), -7 * back);

/** How this week stands beside the last one. Always kind, never a score. */
export function kindWords(week: WeekTotal, last: WeekTotal, left: number, first: boolean): readonly [string, string] {
  const words = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven'];
  const workouts = `${words[week.workouts] ?? week.workouts} workout${week.workouts === 1 ? '' : 's'}`;
  const before = last.workouts || last.snacks ? `Last week held ${tally(last.workouts, last.snacks)}.` : '';
  if (!week.seconds) return ['A fresh week', before ? `${before} Begin anywhere you like.` : 'Begin anywhere you like, even with one minute.'];
  if (!week.workouts) return ['Moving already', `${countOf(week.snacks, 'snack')} so far. Every minute counts.`];
  if (first) return [`${workouts} in`, 'This is how it starts. Lovely to have you here.'];
  if (!last.seconds) return [`${workouts} this week`, 'That is a lovely way back in.'];
  if (week.workouts > last.workouts) return ['Brighter than last week', `${workouts} so far, up from ${(words[last.workouts] ?? `${last.workouts}`).replace('No', 'none').toLowerCase()}.`];
  if (week.workouts === last.workouts) {
    return week.seconds > last.seconds
      ? ['A little more than last week', `${workouts} again, and ${minutesText(week.seconds - last.seconds)} more movement.`]
      : ['In step with last week', `${workouts} again. Steady is what makes you stronger.`];
  }
  const gap = last.workouts - week.workouts;
  return left >= gap
    ? [`${workouts} so far`, `${words[gap] ?? gap} more would match last week. No hurry.`]
    : [`${workouts} this week`, 'Rest is part of getting stronger. You showed up.'];
}

export type News = { kind: 'set' | 'week' | 'total' | 'snacks'; big: string; words: string; mover?: Mover; days?: DayTotal[] };
// Everyday things people can picture, in kg, heaviest first.
const things: readonly [kg: number, one: string, many: string][] = [
  [11000, 'a school bus', 'school buses'], [4000, 'an elephant', 'elephants'], [1300, 'a small car', 'small cars'],
  [400, 'a grand piano', 'grand pianos'], [120, 'a baby elephant', 'baby elephants'], [30, 'a golden retriever', 'golden retrievers'], [4.5, 'a house cat', 'house cats'],
];
function pictured(kg: number) {
  const thing = things.find(([weight]) => kg >= weight);
  if (!thing) return 'Every set counts from here.';
  const times = Math.floor(kg / thing[0]);
  return times === 1 ? `Lifted so far. About as much as ${thing[1]}.` : `Lifted so far. About as much as ${times} ${thing[2]}.`;
}

export function goodNews(workouts: readonly Saved[], snacks: readonly Snack[], all: readonly Mover[], unit: Unit, now: number): News[] {
  const news: News[] = [];
  const top = workouts.reduce<{ set: Entry; at: number } | undefined>((best, item) => {
    const set = heaviestSet(item.entries);
    return set && (!best || set.kg > best.set.kg || (set.kg === best.set.kg && set.reps > best.set.reps)) ? { set, at: item.savedAt } : best;
  }, undefined);
  const mover = top && all.find(item => item.id === top.set.moveId);
  if (top && mover) news.push({ kind: 'set', big: `${loadText(top.set.kg, unit)} × ${top.set.reps}`, words: `Your best set yet: ${mover.name}, ${shortDay(top.at)}.`, mover });
  const mondays = new Set([...workouts.map(item => item.savedAt), ...snacks.map(item => item.at)].map(at => mondayOf(at).getTime()));
  if (mondays.size > 1) {
    const full = [...mondays].map(start => weekTotal(new Date(start), workouts, snacks)).reduce((best, week) => week.seconds > best.seconds ? week : best);
    news.push({
      kind: 'week', big: minutesText(full.seconds), days: full.days,
      words: `Your fullest week: ${rangeText(full.days[0].date, full.days[6].date, new Date(now))}, ${tally(full.workouts, full.snacks)}.`,
    });
  }
  const kg = amountOf('kg', null, workouts, []).main;
  if (kg) news.push({ kind: 'total', big: `${formatNumber(totalOf(kg, unit))} ${unit}`, words: pictured(kg) });
  const bites = snacks.reduce((sum, item) => sum + item.seconds, 0);
  if (bites) news.push({ kind: 'snacks', big: minutesText(bites), words: `Gained from ${countOf(snacks.length, 'snack')}, a little at a time.` });
  return news;
}

export { savedWorkouts };
export type { Saved };
