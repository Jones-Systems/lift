// Fictional training history, generated the same way every time: about 15 months of workouts that slowly get heavier,
// a two-week gap in the summer, and short exercise snacks in between. No account, no network, nothing stored.
import { EXERCISES, numberText, setVolume, type ExerciseId } from './library';

export type LoggedSet = { reps: number; kg: number };
export type HistoryItem = { exerciseId: ExerciseId; sets: LoggedSet[] };
export type HistoryEntry = {
  id: string;
  /** Days since TODAY, negative in the past. */
  day: number;
  kind: 'workout' | 'snack';
  title: string;
  minutes: number;
  items: HistoryItem[];
  /** How it felt, when the person said so. */
  feeling?: Feeling;
};
export type Feeling = 'light' | 'good' | 'tough';
export const FEELING_LABEL: Record<Feeling, string> = { light: 'Felt easy', good: 'Felt good', tough: 'Felt tough' };

const DAY_MS = 86400000;
/** The demo's fixed "today": Wednesday, October 7. */
const TODAY = Date.UTC(2026, 9, 7);
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] as const;
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;

export function dateOf(day: number) {
  const date = new Date(TODAY + day * DAY_MS);
  const weekday = WEEKDAYS[date.getUTCDay()];
  const month = MONTHS[date.getUTCMonth()];
  return {
    weekday, weekdayShort: weekday.slice(0, 3), date: date.getUTCDate(), month, monthShort: month.slice(0, 3),
    year: date.getUTCFullYear(), monthIndex: date.getUTCMonth(),
  };
}
/** `Wednesday, October 7`. */
export function longDate(day: number): string {
  const d = dateOf(day);
  return `${d.weekday}, ${d.month} ${d.date}`;
}
/** `Wed, Oct 7`. */
export function shortDate(day: number): string {
  const d = dateOf(day);
  return `${d.weekdayShort}, ${d.monthShort} ${d.date}`;
}
/** `Today`, `Yesterday`, `2 days ago`, else the short date. */
export function relativeDate(day: number): string {
  if (day === 0) return 'Today';
  if (day === -1) return 'Yesterday';
  if (day < 0 && day > -7) return `${-day} days ago`;
  return shortDate(day);
}
/** Monday of the week `day` falls in (today is a Wednesday, so this week's Monday is -2). */
export const mondayOf = (day: number) => Math.floor((day + 2) / 7) * 7 - 2;

const half = (value: number) => Math.round(value * 2) / 2;
/** Load for an exercise `weeksAgo` weeks back: 60% of today's at the start, in half-kilogram steps. */
function loadThen(id: ExerciseId, weeksAgo: number, total: number): number {
  const today = EXERCISES[id].kg;
  return today === 0 ? 0 : half(today * (0.6 + 0.4 * (1 - weeksAgo / total)));
}

const TEMPLATES: Record<'full' | 'lower' | 'upper', { title: string; moves: [ExerciseId, number][] }> = {
  full: { title: 'Full-body strength', moves: [['goblet-squat', 3], ['floor-press', 3], ['one-arm-row', 3], ['romanian-deadlift', 1], ['calf-raise', 1]] },
  lower: { title: 'Legs and balance', moves: [['goblet-squat', 3], ['romanian-deadlift', 3], ['split-squat', 2], ['calf-raise', 2]] },
  upper: { title: 'Push and pull', moves: [['floor-press', 3], ['one-arm-row', 3], ['overhead-press', 2], ['bicep-curl', 2]] },
};

const LIFETIME_WEEKS = 64;

function build(): HistoryEntry[] {
  const entries: HistoryEntry[] = [];
  // Workouts per week, oldest pattern repeating; the last four weeks are 2, 2, 3, then Monday of this week.
  const rhythm = [2, 3, 2, 2, 3, 1, 3, 2];
  for (let weeksAgo = LIFETIME_WEEKS; weeksAgo >= 0; weeksAgo -= 1) {
    const monday = -2 - weeksAgo * 7;
    const away = weeksAgo >= 13 && weeksAgo <= 14;
    const count = away ? 0 : weeksAgo === 0 ? 1 : weeksAgo === 1 ? 3 : weeksAgo <= 3 ? 2 : rhythm[weeksAgo % rhythm.length];
    const days = count === 1 ? [0] : count === 2 ? [0, 4] : [0, 2, 4];
    for (let n = 0; n < count; n += 1) {
      const kind = (['full', 'lower', 'upper'] as const)[(weeksAgo * 2 + n) % 3];
      const template = TEMPLATES[weeksAgo === 0 ? 'full' : kind];
      const items = template.moves.map(([exerciseId, sets], m) => ({
        exerciseId,
        sets: Array.from({ length: sets }, (_, s) => ({
          reps: EXERCISES[exerciseId].reps - ((weeksAgo + m + s) % 5 === 0 ? 2 : 0),
          kg: loadThen(exerciseId, weeksAgo, LIFETIME_WEEKS),
        })),
      }));
      entries.push({
        id: `w${weeksAgo}-${n}`, day: monday + days[n], kind: 'workout', title: template.title,
        minutes: 28 + ((weeksAgo * 5 + n * 3) % 10), items, feeling: (['good', 'tough', 'good', 'light'] as const)[(weeksAgo + n) % 4],
      });
    }
    // Snacks started in the spring and are more frequent lately.
    const snackDays = away || weeksAgo > 26 ? [] : weeksAgo === 0 ? [1] : weeksAgo < 8 ? [1, 3, 5] : [3];
    snackDays.forEach((offset, n) => {
      const pick = ([['calf-raise', 'Kettle calf raises', 2], ['wall-push-up', 'Wall push-ups', 3], ['glute-bridge', 'Morning bridges', 4]] as const)[(weeksAgo + n) % 3];
      entries.push({
        id: `s${weeksAgo}-${n}`, day: monday + offset, kind: 'snack', title: pick[1], minutes: pick[2],
        items: [{ exerciseId: pick[0], sets: [{ reps: EXERCISES[pick[0]].reps, kg: 0 }] }],
      });
    });
  }
  return entries.sort((a, b) => b.day - a.day);
}

/** Newest first. */
export const SAMPLE_HISTORY: readonly HistoryEntry[] = build();

export const itemVolume = (item: HistoryItem) => item.sets.reduce((sum, set) => sum + setVolume(item.exerciseId, set), 0);
export const entryVolume = (entry: HistoryEntry) => entry.items.reduce((sum, item) => sum + itemVolume(item), 0);
export const entrySets = (entry: HistoryEntry) => entry.items.reduce((sum, item) => sum + item.sets.length, 0);

/* ---------------- charts ---------------- */

export type Metric = 'weight' | 'minutes';
export const METRIC_LABEL: Record<Metric, string> = { weight: 'Weight lifted', minutes: 'Minutes moved' };
/** week = the seven days of this week; month = the last five weeks; lifetime = every month so far. */
export type Range = 'week' | 'month' | 'lifetime';
export const RANGES: readonly Range[] = ['week', 'month', 'lifetime'];
export const RANGE_LABEL: Record<Range, string> = { week: 'Week', month: 'Month', lifetime: 'Lifetime' };
export type ChartFilter = 'all' | 'snacks' | ExerciseId;

export type ChartPart = { key: ExerciseId | 'workouts' | 'snacks'; value: number };
export type ChartPoint = {
  id: string;
  /** Axis label, at most five characters. */
  label: string;
  /** Spoken and detail label: `Week of September 28`. */
  longLabel: string;
  value: number;
  /** What the value is made of, largest first: exercises for weight, workouts and snacks for minutes. */
  parts: ChartPart[];
  workouts: number;
  snacks: number;
  /** The bar holding today. */
  current: boolean;
  /** A day of this week that has not come yet. */
  future: boolean;
};

function bucket(entries: readonly HistoryEntry[], metric: Metric, filter: ChartFilter, inside: (day: number) => boolean) {
  const parts = new Map<ChartPart['key'], number>();
  let workouts = 0;
  let snacks = 0;
  for (const entry of entries) {
    if (!inside(entry.day)) continue;
    if (filter === 'snacks' ? entry.kind !== 'snack' : filter !== 'all' && !entry.items.some((item) => item.exerciseId === filter)) continue;
    if (entry.kind === 'snack') snacks += 1;
    else workouts += 1;
    if (metric === 'minutes') {
      const key = entry.kind === 'snack' ? 'snacks' : 'workouts';
      const sets = entrySets(entry);
      const share = filter === 'all' || filter === 'snacks' || sets === 0 ? 1
        : entry.items.filter((item) => item.exerciseId === filter).reduce((sum, item) => sum + item.sets.length, 0) / sets;
      parts.set(key, (parts.get(key) ?? 0) + entry.minutes * share);
    } else {
      for (const item of entry.items) {
        if (filter !== 'all' && filter !== 'snacks' && item.exerciseId !== filter) continue;
        const volume = itemVolume(item);
        if (volume > 0) parts.set(item.exerciseId, (parts.get(item.exerciseId) ?? 0) + volume);
      }
    }
  }
  const list = [...parts].map(([key, value]) => ({ key, value: Math.round(value) })).sort((a, b) => b.value - a.value);
  return { parts: list, value: list.reduce((sum, part) => sum + part.value, 0), workouts, snacks };
}

export function chartPoints(entries: readonly HistoryEntry[], metric: Metric, range: Range, filter: ChartFilter = 'all'): ChartPoint[] {
  if (range === 'week') {
    return Array.from({ length: 7 }, (_, i) => {
      const day = -2 + i;
      const d = dateOf(day);
      return { id: `d${day}`, label: d.weekdayShort, longLabel: longDate(day), current: day === 0, future: day > 0, ...bucket(entries, metric, filter, (x) => x === day) };
    });
  }
  if (range === 'month') {
    return Array.from({ length: 5 }, (_, i) => {
      const monday = -2 - (4 - i) * 7;
      const d = dateOf(monday);
      return {
        id: `k${monday}`, label: `${d.monthShort} ${d.date}`, longLabel: i === 4 ? 'This week' : `Week of ${d.month} ${d.date}`, current: i === 4, future: false,
        ...bucket(entries, metric, filter, (x) => x >= monday && x < monday + 7),
      };
    });
  }
  const first = entries.reduce((min, entry) => Math.min(min, entry.day), 0);
  const from = dateOf(first);
  const now = dateOf(0);
  const months = (now.year - from.year) * 12 + now.monthIndex - from.monthIndex + 1;
  return Array.from({ length: months }, (_, i) => {
    const monthIndex = (from.monthIndex + i) % 12;
    const year = from.year + Math.floor((from.monthIndex + i) / 12);
    return {
      id: `m${year}-${monthIndex}`, label: MONTHS[monthIndex].slice(0, 3), longLabel: `${MONTHS[monthIndex]} ${year}`, current: i === months - 1, future: false,
      ...bucket(entries, metric, filter, (x) => { const d = dateOf(x); return d.monthIndex === monthIndex && d.year === year; }),
    };
  });
}

export const chartTotal = (points: readonly ChartPoint[]) => points.reduce((sum, point) => sum + point.value, 0);

/** `1,240 kg` or `94 min`. */
export function metricText(metric: Metric, value: number): string {
  return metric === 'weight' ? `${numberText(Math.round(value))} kg` : `${numberText(Math.round(value))} min`;
}
/** Short enough to sit above a bar: `940`, `1.2k`, `12k`. */
export function barText(value: number): string {
  if (value < 1000) return String(Math.round(value));
  const thousands = value / 1000;
  return `${thousands < 10 ? Math.round(thousands * 10) / 10 : Math.round(thousands)}k`;
}
/** A friendly size for a weight, for the finish moment and lifetime totals. */
export function weightLike(kg: number): string {
  const things: [number, string][] = [
    [60000, 'a loaded passenger jet'], [12000, 'a city bus'], [7000, 'three delivery vans'], [4400, 'two delivery vans'], [2200, 'a delivery van'], [1200, 'a small car'],
    [850, 'two grand pianos'], [450, 'a grand piano'], [200, 'an upright piano'], [100, 'a full-size fridge'], [60, 'a washing machine'], [0, 'a full suitcase'],
  ];
  return (things.find(([from]) => kg >= from) ?? things[things.length - 1])[1];
}
/** Exercises that ever carried weight, most-lifted first: the useful filters for the weight chart. */
export function liftedExercises(entries: readonly HistoryEntry[]): ExerciseId[] {
  return bucket(entries, 'weight', 'all', () => true).parts.map((part) => part.key as ExerciseId);
}
/** Consecutive weeks, ending with this one, that hold at least one workout. */
export function weekStreak(entries: readonly HistoryEntry[]): number {
  const weeks = new Set(entries.filter((entry) => entry.kind === 'workout').map((entry) => mondayOf(entry.day)));
  let count = 0;
  for (let monday = -2; weeks.has(monday); monday -= 7) count += 1;
  return count;
}
