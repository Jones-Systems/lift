// Totals behind both themes' Progress screens: weight lifted and minutes, by week, month and lifetime, with filters.
// Pure functions over the demo history; each theme draws them its own way.
import { isoDate, parseDate, recordKg, TODAY_ID, type Area, type HistoryRecord } from './data';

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
    workouts: sum.workouts + bucket.workouts, snacks: sum.snacks + bucket.snacks,
  }), { kg: 0, minutes: 0, snackMinutes: 0, workouts: 0, snacks: 0 });
}

export const number = (value: number) => Math.round(value).toLocaleString('en-US');
/** "4.2k" for a mark's label when the full number would not fit. */
export const compact = (value: number) => (value < 1000 ? String(Math.round(value)) : `${(value / 1000).toFixed(value < 9950 ? 1 : 0)}k`);

/** A friendly comparison that makes a big total easy to picture. */
export function picture(kg: number): string {
  const things: readonly [number, string, string][] = [[11000, 'a city bus', 'city buses'], [1300, 'a small car', 'small cars'], [420, 'a grand piano', 'grand pianos'], [70, 'a washing machine', 'washing machines'], [8, 'a full toolbox', 'full toolboxes']];
  for (const [weight, one, many] of things) {
    const count = Math.round(kg / weight);
    if (count >= 1) return count === 1 ? `About the weight of ${one}` : `About the weight of ${count} ${many}`;
  }
  return 'Every lift adds up';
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
