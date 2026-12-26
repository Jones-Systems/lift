// What the numbers mean, in words: comparisons, the story of one bar, and what the total is made of.
import {
  chartPoints, chartTotal, dateOf, liftedExercises, metricText, mondayOf, type ChartFilter, type ChartPoint, type HistoryEntry, type Metric, type Range,
} from '../core/history';
import { EXERCISES, EXERCISE_IDS, numberText, type ExerciseId } from '../core/library';
import type { PlannedWorkout } from '../core/model';
import { countWord } from './words';

/** `goblet squat`, but `Romanian deadlift`: a name inside a sentence. */
export const nameInText = (id: ExerciseId) => { const { name } = EXERCISES[id]; return name.startsWith('Romanian') ? name : name[0].toLowerCase() + name.slice(1); };
const counted = (count: number, one: string, capital = false) => `${countWord(count, capital)} ${one}${count === 1 ? '' : 's'}`;
const isExercise = (key: string): key is ExerciseId => key in EXERCISES;

/** `6 hours and 25 minutes`, `42 minutes`. */
export function hoursText(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const left = minutes % 60;
  const short = `${left} ${left === 1 ? 'minute' : 'minutes'}`;
  if (!hours) return short;
  const long = `${numberText(hours)} ${hours === 1 ? 'hour' : 'hours'}`;
  return left ? `${long} and ${short}` : long;
}

/** Something everyday that takes about as long. */
function timeLike(minutes: number): string {
  if (minutes >= 2160) return `about ${counted(Math.round(minutes / 1440), 'whole day')} and nights`;
  if (minutes >= 180) return `about as long as ${counted(Math.round(minutes / 120), 'good film')}`;
  if (minutes >= 60) return 'about as long as a walk with a friend';
  if (minutes >= 20) return 'about as long as a pot of tea and a chat';
  return 'about as long as a cup of tea';
}

export type ThingName = 'jet' | 'bus' | 'van' | 'car' | 'grand' | 'upright' | 'fridge' | 'washer' | 'suitcase';
/** Everyday objects only, each with its own drawing. */
const HEAVY: readonly [number, ThingName, string][] = [
  [60000, 'jet', 'a loaded passenger jet'], [12000, 'bus', 'a city bus'], [7000, 'van', 'three delivery vans'], [4400, 'van', 'two delivery vans'], [2200, 'van', 'a delivery van'],
  [1200, 'car', 'a small car'], [850, 'grand', 'two grand pianos'], [450, 'grand', 'a grand piano'], [200, 'upright', 'an upright piano'], [100, 'fridge', 'a full-size fridge'], [60, 'washer', 'a washing machine'], [0, 'suitcase', 'a full suitcase'],
];

export type Compared = { /** What to draw beside the total; null for time, or when there is nothing yet. */ thing: ThingName | null; text: string };

/** The total set beside something you can picture, and beside the stretch before it. */
export function compare(entries: readonly HistoryEntry[], metric: Metric, range: Range, filter: ChartFilter, total: number): Compared {
  if (total <= 0) return { thing: null, text: range === 'week' ? 'This part of the page is still blank, and there’s plenty of week left.' : 'This part of the page is still blank. It fills in as you go.' };
  const heavy = HEAVY.find(([from]) => total >= from) ?? HEAVY[HEAVY.length - 1];
  const thing = metric === 'weight' ? heavy[1] : null;
  const like = metric === 'weight' ? `about as heavy as ${heavy[2]}` : timeLike(total);
  const start = like[0].toUpperCase() + like.slice(1);
  if (range === 'lifetime') {
    const count = entries.filter((entry) => entry.kind === 'workout').length;
    // Snacks and some movements came later than the first workout, so each has its own beginning.
    const matching = entries.filter((entry) => filter === 'all' || (filter === 'snacks' ? entry.kind === 'snack' : entry.items.some((item) => item.exerciseId === filter)));
    const first = dateOf(matching.reduce((min, entry) => Math.min(min, entry.day), 0));
    return { thing, text: `${start}, and all of it since ${first.month} ${first.year}.${filter === 'all' ? ` ${counted(count, 'workout', true)} so far.` : ''}` };
  }
  // The same number of days, one stretch earlier, so an unfinished week is never set against a whole one.
  const shift = range === 'week' ? 7 : 35;
  const earlier = entries.filter((entry) => entry.day <= -shift).map((entry) => ({ ...entry, day: entry.day + shift }));
  const before = chartTotal(chartPoints(earlier, metric, range, filter));
  const name = range === 'week' ? 'by this point last week' : 'in the five weeks before';
  const more = total - before;
  if (before <= 0) return { thing, text: `${start}. There was nothing written ${name}, so this is all new.` };
  if (Math.abs(more) < before * 0.02) return { thing, text: `${start}. Just about the same as ${name}.` };
  return { thing, text: more > 0 ? `${start}. That’s ${metricText(metric, more)} more than ${name}.` : `${start}. It was ${metricText(metric, before)} ${name}.` };
}

/** What happened in one bar, as a person would tell it. */
export function storyOf(point: ChartPoint, metric: Metric, filter: ChartFilter, plan: readonly PlannedWorkout[]): string {
  if (point.future) {
    const planned = plan.find((workout) => `d${workout.day}` === point.id);
    return planned ? `Still to come. ${planned.title} is pencilled in.` : 'Still to come. Nothing is planned.';
  }
  const visits = [point.workouts ? counted(point.workouts, 'workout') : '', point.snacks ? counted(point.snacks, 'exercise snack') : ''].filter(Boolean).join(' and ');
  if (!point.value) {
    if (point.snacks && !point.workouts) return `${counted(point.snacks, 'exercise snack', true)}, using just your body. It counts in your minutes.`;
    if (point.workouts || point.snacks) return `You moved here (${visits}) with no weights at all.`;
    return point.current ? 'Nothing written here yet.' : 'A rest day. Rest is part of getting stronger.';
  }
  const so = point.current ? ' so far' : '';
  if (metric === 'minutes') {
    const snacks = point.parts.find((part) => part.key === 'snacks')?.value ?? 0;
    if (filter === 'snacks' || !point.workouts) return `${metricText(metric, point.value).replace(' min', point.value === 1 ? ' minute' : ' minutes')}${so}, all from ${visits}.`;
    if (!snacks) return `${hoursText(point.value)}${so}, over ${visits}.`;
    return `${hoursText(point.value)}${so}. ${counted(point.workouts, 'workout', true)}, and ${counted(point.snacks, 'exercise snack')} that added ${snacks}.`;
  }
  const top = point.parts[0];
  const share = top && filter === 'all' && isExercise(top.key) ? ` The ${nameInText(top.key)} did the most, ${metricText(metric, top.value)}.` : '';
  return `${metricText(metric, point.value)}${so} over ${counted(point.workouts, 'workout')}.${share}`;
}

/** The bar worth talking about first: the fullest one. */
export const bestPoint = (points: readonly ChartPoint[]) => points.reduce((best, point) => (point.value > best.value ? point : best), points[0]);

export type Movement = { id: ExerciseId; value: number };
/** Each movement's part in this stretch, largest first. */
export function movements(entries: readonly HistoryEntry[], metric: Metric, range: Range, most = 6): Movement[] {
  const ids = metric === 'weight' ? liftedExercises(entries) : EXERCISE_IDS;
  return ids.map((id) => ({ id, value: chartTotal(chartPoints(entries, metric, range, id)) })).filter((one) => one.value > 0).sort((a, b) => b.value - a.value).slice(0, most);
}

/** Movements that appear anywhere in these entries, in the library's order. */
export const movementsIn = (entries: readonly HistoryEntry[]) => EXERCISE_IDS.filter((id) => entries.some((entry) => entry.items.some((item) => item.exerciseId === id)));

export type Week = { monday: number; workouts: number };
/** The last `count` weeks, oldest first, with how many workouts each held. */
export function recentWeeks(entries: readonly HistoryEntry[], count: number): Week[] {
  return Array.from({ length: count }, (_, i) => {
    const monday = -2 - (count - 1 - i) * 7;
    return { monday, workouts: entries.filter((entry) => entry.kind === 'workout' && mondayOf(entry.day) === monday).length };
  });
}
