// Open Mat demo Progress for themes that opt into ranges, weight lifted and a date-first history. Fictional, local and
// derived from the same fixtures as the rest of the prototype; no account, network or persistence. A workout saved in
// the demo adds its real lifted weight (reps × kilograms of its confirmed sets); the fixture history and the earlier
// weeks are valued at the full plan's average kilograms per set. Pure functions only, so every figure is testable.
import { fixtures } from './generatedfixtures';

export type RangeId = '4w' | '12w' | 'all';
export const RANGE_OPTIONS: readonly { id: RangeId; label: string; weeks: number | null }[] = [
  { id: '4w', label: '4 weeks', weeks: 4 },
  { id: '12w', label: '12 weeks', weeks: 12 },
  { id: 'all', label: 'All time', weeks: null },
];
export const rangeLabel = (id: RangeId): string => RANGE_OPTIONS.find((option) => option.id === id)?.label ?? '4 weeks';

/** One workout as Progress sees it. `weeksAgo` is 0 for the current week. */
export type Entry = {
  id: string; day: string; month: string; year: number; minutes: number; sets: number; kg: number; weeksAgo: number; partial: boolean;
};
/** A record from the demo state (fixture history or a workout saved in this session). */
export type RecordLike = { id: string; day: string; min: number; sets: number; week: number; partial?: boolean; kg?: number };

const THIS_YEAR = 2026;
const THIS_MONTH = 'Oct';
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const DAY_MS = 86_400_000;
/** Monday of the current week in the demo (the fixture week is Oct 5–11). */
const THIS_MONDAY = Date.UTC(THIS_YEAR, 9, 5);

const FULL_SETS = fixtures.moves.reduce((sum, move) => sum + move.full, 0);
const FULL_KG = fixtures.moves.reduce((sum, move) => sum + move.full * move.defReps * move.kg, 0);
/** Average kilograms lifted per set across the full plan: what a recorded set without a measured weight is worth. */
export const KG_PER_SET = FULL_KG / FULL_SETS;

export const monthOf = (day: string): string => day.split(' ')[1] ?? THIS_MONTH;

function entryOn(index: number, weeksAgo: number, dayOffset: number, minutes: number, sets: number, partial = false): Entry {
  const date = new Date(THIS_MONDAY - weeksAgo * 7 * DAY_MS + dayOffset * DAY_MS);
  const month = MONTHS[date.getUTCMonth()];
  return {
    id: `e${index}`, day: `${WEEKDAYS[date.getUTCDay()]}, ${month} ${date.getUTCDate()}`, month, year: date.getUTCFullYear(),
    minutes, sets, kg: Math.round(sets * KG_PER_SET), weeksAgo, partial,
  };
}

/** Earlier history, newest first: two workouts a week for the eight weeks before the fixtures, then one a week back a year. */
const EARLIER: readonly Entry[] = (() => {
  const minutes = [33, 35, 31, 34, 32, 35, 30, 35, 34, 32, 33, 31] as const;
  const out: Entry[] = [];
  for (let weeksAgo = 4; weeksAgo <= 11; weeksAgo += 1) {
    for (const dayOffset of [4, 0]) {
      const i = out.length;
      out.push(entryOn(i, weeksAgo, dayOffset, minutes[i % minutes.length], i === 5 ? 8 : 11, i === 5));
    }
  }
  for (let weeksAgo = 12; weeksAgo <= 52; weeksAgo += 1) {
    if (weeksAgo % 4 === 3) continue; // a quiet week every month
    const i = out.length;
    out.push(entryOn(i, weeksAgo, 0, minutes[i % minutes.length], 11));
  }
  return out;
})();

export function entriesFrom(history: readonly RecordLike[]): Entry[] {
  const recent = history.map<Entry>((record) => ({
    id: record.id, day: record.day, month: monthOf(record.day), year: THIS_YEAR, minutes: record.min, sets: record.sets,
    kg: record.kg ?? Math.round(record.sets * KG_PER_SET), weeksAgo: fixtures.thisWeek - record.week, partial: !!record.partial,
  }));
  return [...recent, ...EARLIER];
}

export function inRange(entries: readonly Entry[], range: RangeId): Entry[] {
  const weeks = RANGE_OPTIONS.find((option) => option.id === range)?.weeks ?? null;
  return weeks === null ? [...entries] : entries.filter((entry) => entry.weeksAgo < weeks);
}

export type Totals = { workouts: number; sets: number; minutes: number; kg: number };
export function totalsOf(entries: readonly Entry[]): Totals {
  return entries.reduce<Totals>((sum, entry) => ({
    workouts: sum.workouts + 1, sets: sum.sets + entry.sets, minutes: sum.minutes + entry.minutes, kg: sum.kg + entry.kg,
  }), { workouts: 0, sets: 0, minutes: 0, kg: 0 });
}

/** Total weight lifted in the last workout, this month, this year and all time. */
export function weightLifted(entries: readonly Entry[]) {
  const newest = entries.reduce<Entry | null>((best, entry) => (!best || entry.weeksAgo < best.weeksAgo ? entry : best), null);
  const sum = (list: readonly Entry[]) => list.reduce((total, entry) => total + entry.kg, 0);
  return {
    workout: newest?.kg ?? 0,
    month: sum(entries.filter((entry) => entry.year === THIS_YEAR && entry.month === THIS_MONTH)),
    year: sum(entries.filter((entry) => entry.year === THIS_YEAR)),
    all: sum(entries),
  };
}

/** `current` marks the week (or month) in progress: always the last bar, and only that one. */
export type Bar = { label: string; count: number; current: boolean };
/** Workouts per week (4 and 12 weeks, oldest first) or per month (all time, the last 12 months, oldest first). */
export function barsFor(entries: readonly Entry[], range: RangeId): Bar[] {
  if (range !== 'all') {
    const weeks = range === '4w' ? 4 : 12;
    return Array.from({ length: weeks }, (_, i) => {
      const weeksAgo = weeks - 1 - i;
      const monday = new Date(THIS_MONDAY - weeksAgo * 7 * DAY_MS);
      return {
        label: `${MONTHS[monday.getUTCMonth()]} ${monday.getUTCDate()}`,
        count: entries.filter((entry) => entry.weeksAgo === weeksAgo).length,
        current: weeksAgo === 0,
      };
    });
  }
  const months = Array.from({ length: 12 }, (_, i) => {
    const date = new Date(Date.UTC(THIS_YEAR, 9 - (11 - i), 1));
    return { year: date.getUTCFullYear(), month: MONTHS[date.getUTCMonth()] };
  });
  return months.map(({ year, month }, i) => ({
    label: month, count: entries.filter((entry) => entry.year === year && entry.month === month).length, current: i === months.length - 1,
  }));
}

/** Thousands separators without a locale: 1100 → "1,100". */
export const grouped = (value: number): string => String(Math.round(value)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
export const kgText = (value: number): string => `${grouped(value)} kg`;
