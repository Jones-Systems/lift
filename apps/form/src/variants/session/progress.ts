// Totals and chart series, worked out from the recorded entries. Pure functions, no visual values.
import { addDays, countSets, daysBetween, grouped, monthName, movesWeight, shortDate, TODAY_DATE, WEEK, type Area, type Entry } from './catalog';

export type RangeId = 'week' | 'month' | 'lifetime';
export type Measure = 'weight' | 'minutes';
export type AreaFilter = 'all' | Exclude<Area, 'core'>;
export type MinutesFilter = 'all' | 'workouts' | 'snacks';
export const RANGES: readonly { id: RangeId; label: string }[] = [
  { id: 'week', label: 'Week' }, { id: 'month', label: 'Month' }, { id: 'lifetime', label: 'Lifetime' },
];
export const AREA_FILTERS: readonly { id: AreaFilter; label: string }[] = [
  { id: 'all', label: 'Everything' }, { id: 'legs', label: 'Legs' }, { id: 'push', label: 'Push' }, { id: 'pull', label: 'Pull' },
];
export const MINUTES_FILTERS: readonly { id: MinutesFilter; label: string }[] = [
  { id: 'all', label: 'Everything' }, { id: 'workouts', label: 'Workouts' }, { id: 'snacks', label: 'Snacks' },
];

export type ChartPoint = {
  id: string; label: string; long: string; value: number;
  /** For minutes only: the part of `value` that came from exercise snacks. */
  snacks: number;
  now: boolean; future: boolean;
};
export type Series = { points: ChartPoint[]; total: number; peak: number; unit: 'kg' | 'min'; caption: string; note: string };

const MONDAY = addDays(TODAY_DATE, -2);
const WEEKS_IN_MONTH_VIEW = 5;

type Bucket = Omit<ChartPoint, 'value' | 'snacks'> & { from: string; to: string };

function buckets(range: RangeId, entries: readonly Entry[]): Bucket[] {
  if (range === 'week') {
    return WEEK.map((day, index) => {
      const date = addDays(MONDAY, index);
      return { id: day.id, label: day.label, long: day.long, now: date === TODAY_DATE, future: date > TODAY_DATE, from: date, to: date };
    });
  }
  if (range === 'month') {
    return Array.from({ length: WEEKS_IN_MONTH_VIEW }, (_, index) => {
      const from = addDays(MONDAY, (index - WEEKS_IN_MONTH_VIEW + 1) * 7);
      const now = from === MONDAY;
      return { id: from, label: now ? 'Now' : shortDate(from), long: now ? 'This week' : `Week of ${shortDate(from)}`, now, future: false, from, to: addDays(from, 6) };
    });
  }
  const months = [...new Set(entries.map((entry) => entry.date.slice(0, 7)))].sort();
  return months.map((month) => ({
    id: month, label: monthName(`${month}-01`).slice(0, 3), long: `${monthName(`${month}-01`)} ${month.slice(0, 4)}`,
    now: TODAY_DATE.startsWith(month), future: false, from: `${month}-01`, to: `${month}-31`,
  }));
}

const CAPTION: Record<RangeId, string> = { week: 'this week', month: 'in five weeks', lifetime: 'since March' };

export function series(entries: readonly Entry[], choice: { range: RangeId; measure: Measure; area: AreaFilter; minutes: MinutesFilter }): Series {
  const points = buckets(choice.range, entries).map(({ from, to, ...bucket }) => {
    const inside = entries.filter((entry) => entry.date >= from && entry.date <= to);
    if (choice.measure === 'weight') {
      return { ...bucket, value: inside.reduce((sum, entry) => sum + movesWeight(entry.moves, choice.area), 0), snacks: 0 };
    }
    const snacks = choice.minutes === 'workouts' ? 0 : minutesOf(inside, 'snack');
    const workouts = choice.minutes === 'snacks' ? 0 : minutesOf(inside, 'workout');
    return { ...bucket, value: snacks + workouts, snacks };
  });
  const total = points.reduce((sum, point) => sum + point.value, 0);
  const peak = points.reduce((most, point) => Math.max(most, point.value), 0);
  return { points, total, peak, unit: choice.measure === 'weight' ? 'kg' : 'min', caption: CAPTION[choice.range], note: comparison(points, choice) };
}

const minutesOf = (entries: readonly Entry[], kind: Entry['kind']) => entries.reduce((sum, entry) => sum + (entry.kind === kind ? entry.minutes : 0), 0);

/** One friendly line about the numbers in view. It only says what the numbers show. */
function comparison(points: readonly ChartPoint[], { range, measure }: { range: RangeId; measure: Measure }): string {
  const best = points.reduce((top, point) => (point.value > top.value ? point : top), points[0]);
  const amount = (value: number) => (measure === 'weight' ? `${grouped(value)} kg` : `${grouped(value)} minutes`);
  if (!best?.value) return 'Nothing here yet. Your first one will show up right away.';
  const where = range === 'week' ? best.long.split(',')[0] : best.now ? (range === 'month' ? 'This week' : 'This month') : best.long;
  return `${where} was your biggest so far: ${amount(best.value)}.`.replace(/^(This \w+) was/, '$1 is');
}

/** Everyday comparisons for a lifetime total, so a big number means something. */
export function likeness(kg: number): string {
  const steps: readonly [number, string][] = [
    [150_000, 'a blue whale'], [40_000, 'a loaded truck'], [12_000, 'a city bus'], [5_000, 'an elephant'], [1_200, 'a small car'], [400, 'a grand piano'], [70, 'a washing machine'],
  ];
  const match = steps.find(([weight]) => kg >= weight);
  if (!match) return 'a good start';
  const times = Math.floor(kg / match[0]);
  return times > 1 ? `${times} times ${match[1]}` : match[1];
}

export type Totals = { workouts: number; snacks: number; minutes: number; kg: number; sets: number };
export function totals(entries: readonly Entry[], from = '0000'): Totals {
  const inside = entries.filter((entry) => entry.date >= from);
  return {
    workouts: inside.filter((entry) => entry.kind === 'workout').length,
    snacks: inside.filter((entry) => entry.kind === 'snack').length,
    minutes: inside.reduce((sum, entry) => sum + entry.minutes, 0),
    kg: inside.reduce((sum, entry) => sum + movesWeight(entry.moves), 0),
    sets: inside.reduce((sum, entry) => sum + countSets(entry.moves), 0),
  };
}
export const weekTotals = (entries: readonly Entry[]) => totals(entries, MONDAY);

export type HistoryFilter = 'all' | 'workout' | 'snack';
/** Newest first, grouped into "This week", "Last week" and then months. */
export function historyGroups(entries: readonly Entry[], filter: HistoryFilter = 'all'): { title: string; entries: Entry[] }[] {
  const groups: { title: string; entries: Entry[] }[] = [];
  for (const entry of entries) {
    if (filter !== 'all' && entry.kind !== filter) continue;
    const age = daysBetween(entry.date, MONDAY);
    const title = age <= 0 ? 'This week' : age <= 7 ? 'Last week' : entry.month;
    const last = groups[groups.length - 1];
    if (last?.title === title) last.entries.push(entry);
    else groups.push({ title, entries: [entry] });
  }
  return groups;
}
