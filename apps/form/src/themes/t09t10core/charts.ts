// Totals behind both themes' Progress screens: weight lifted and minutes, by week, month and lifetime, with filters.
// Pure functions over the demo history; each theme draws them its own way.
import { EXERCISES, isoDate, parseDate, recordKg, TODAY_ID, type Area, type HistoryRecord } from './data';

export type Range = 'week' | 'month' | 'lifetime';
export const RANGES: readonly { id: Range; label: string }[] = [{ id: 'week', label: 'Week' }, { id: 'month', label: 'Month' }, { id: 'lifetime', label: 'Lifetime' }];

export type Bucket = {
  id: string;
  /** Under the mark ("Mon", "Sep 7", "May"). */
  label: string;
  /** Spoken and shown when chosen ("Monday, October 5"). */
  long: string;
  kg: number;
  workoutMinutes: number;
  snackMinutes: number;
  workouts: number;
  snacks: number;
  /** Sets done without a weight, so bodyweight work is never shown as nothing. */
  bodySets: number;
  /** Holds today. */
  current: boolean;
  /** Hasn't happened yet. */
  future: boolean;
};

const DAY = 86_400_000;
const text = (iso: string, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-US', { ...options, timeZone: 'UTC' }).format(parseDate(iso));
export const dayLabel = (iso: string) => text(iso, { weekday: 'short' });
export const dateLabel = (iso: string) => text(iso, { month: 'short', day: 'numeric' });
export const longDate = (iso: string) => text(iso, { weekday: 'long', month: 'long', day: 'numeric' });
export const monthLabel = (iso: string) => text(iso, { month: 'long', year: 'numeric' });

/** Monday of the week holding `iso`. */
function monday(iso: string): number {
  const time = parseDate(iso).getTime();
  return time - ((new Date(time).getUTCDay() + 6) % 7) * DAY;
}

export function buckets(history: readonly HistoryRecord[], range: Range, area: Area | null = null, kind: 'all' | 'workouts' | 'snacks' = 'all'): Bucket[] {
  const make = (id: string, label: string, long: string, from: string, to: string): Bucket => {
    const inside = history.filter((record) => record.date >= from && record.date < to && (kind === 'all' || record.snack === (kind === 'snacks')));
    const minutes = (snack: boolean) => inside.filter((record) => record.snack === snack).reduce((sum, record) => sum + record.minutes, 0);
    return {
      id, label, long, kg: inside.reduce((sum, record) => sum + recordKg(record, area), 0),
      workoutMinutes: minutes(false), snackMinutes: minutes(true),
      workouts: inside.filter((record) => !record.snack).length, snacks: inside.filter((record) => record.snack).length,
      bodySets: inside.reduce((sum, record) => sum + record.items.reduce((sets, entry) => (area && EXERCISES[entry.exerciseId].area !== area ? sets : sets + entry.sets.filter((set) => !set.kg).length), 0), 0),
      current: from <= TODAY_ID && TODAY_ID < to, future: from > TODAY_ID,
    };
  };
  if (range === 'week') {
    const start = monday(TODAY_ID);
    return Array.from({ length: 7 }, (_, index) => {
      const from = isoDate(start + index * DAY);
      return make(from, dayLabel(from), longDate(from), from, isoDate(start + (index + 1) * DAY));
    });
  }
  if (range === 'month') {
    const start = monday(TODAY_ID) - 4 * 7 * DAY;
    return Array.from({ length: 5 }, (_, index) => {
      const from = isoDate(start + index * 7 * DAY);
      return make(from, dateLabel(from), `Week of ${text(from, { month: 'long', day: 'numeric' })}`, from, isoDate(start + (index + 1) * 7 * DAY));
    });
  }
  return Array.from({ length: 7 }, (_, index) => {
    const month = String(index + 4).padStart(2, '0');
    const next = String(index + 5).padStart(2, '0');
    const from = `2026-${month}-01`;
    return make(from, text(from, { month: 'short' }), text(from, { month: 'long', year: 'numeric' }), from, `2026-${next}-01`);
  });
}

export function totals(list: readonly Bucket[]) {
  return list.reduce((sum, bucket) => ({
    kg: sum.kg + bucket.kg, minutes: sum.minutes + bucket.workoutMinutes + bucket.snackMinutes, snackMinutes: sum.snackMinutes + bucket.snackMinutes,
    workouts: sum.workouts + bucket.workouts, snacks: sum.snacks + bucket.snacks, bodySets: sum.bodySets + bucket.bodySets,
  }), { kg: 0, minutes: 0, snackMinutes: 0, workouts: 0, snacks: 0, bodySets: 0 });
}

export const number = (value: number) => Math.round(value).toLocaleString('en-US');
/** "4.2k" for a mark's label when the full number would not fit. */
export const compact = (value: number) => (value < 1000 ? String(Math.round(value)) : `${(value / 1000).toFixed(value < 9950 ? 1 : 0)}k`);

/** When nothing in view was weighed, the chart counts bodyweight sets instead of showing an empty week. */
export function measured(list: readonly Bucket[]): { list: readonly Bucket[]; unit: 'kg' | 'sets' } {
  const sum = totals(list);
  return sum.kg || !sum.bodySets ? { list, unit: 'kg' } : { list: list.map((item) => ({ ...item, kg: item.bodySets })), unit: 'sets' };
}
const count = (value: number, word: string) => `${value} ${word}${value === 1 ? '' : 's'}`;
/** What stands out in the person's own numbers: their biggest day, week or month, or their bodyweight work when nothing was weighed. */
export function highlight(list: readonly Bucket[], range: Range): string {
  const sum = totals(list);
  if (!sum.kg) return sum.bodySets ? 'All done without weights' : 'Nothing here yet';
  const best = list.reduce((top, item) => (item.kg > top.kg ? item : top));
  return range === 'week' ? `${best.long.split(',')[0]} was your biggest day` : range === 'month' ? `Your biggest week began ${best.long.replace('Week of ', '')}` : `${best.long.split(' ')[0]} was your biggest month`;
}
/** One bar or point in words, once it is chosen. */
export function about(item: Bucket): string {
  const done = [item.workouts ? count(item.workouts, 'workout') : '', item.snacks ? count(item.snacks, 'snack') : ''].filter(Boolean).join(' and ');
  return done ? `${done}, ${count(item.workoutMinutes + item.snackMinutes, 'minute')}` : 'A day to rest';
}
/** How a finished workout compares with the last one of the same name. Only ever good news or a plain fact. */
export function sinceLast(record: HistoryRecord, history: readonly HistoryRecord[]): string | null {
  const before = history.find((other) => other.id !== record.id && other.title === record.title);
  const more = before ? recordKg(record) - recordKg(before) : 0;
  return !before ? null : more > 0 ? `${number(more)} kg more than last time` : more === 0 ? 'You matched your last time' : 'Another one in your history';
}

/** History grouped by month, newest first. */
export function byMonth(history: readonly HistoryRecord[]): { id: string; title: string; records: HistoryRecord[] }[] {
  const months: { id: string; title: string; records: HistoryRecord[] }[] = [];
  for (const record of history) {
    const id = record.date.slice(0, 7);
    const last = months[months.length - 1];
    if (last?.id === id) last.records.push(record);
    else months.push({ id, title: monthLabel(record.date), records: [record] });
  }
  return months;
}
