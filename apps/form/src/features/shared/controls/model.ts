// Pure rules for the precision workout controls: weight steps and parsing, reschedule slots and collisions,
// and the volume ledger (total weight lifted per workout, month, year and all time). No React, no clock:
// callers pass "today" so every result is deterministic and testable.

/* ---------------- weight ---------------- */

export type WeightUnit = 'lb' | 'kg';

export type WeightRule = Readonly<{
  min: number;
  max: number;
  /** Wheel detent and keyboard-arrow step. */
  step: number;
  /** The ± buttons beside the value. */
  quick: number;
  /** Jump buttons inside the wheel sheet. */
  jumps: readonly number[];
}>;

export const WEIGHT_RULES: Readonly<Record<WeightUnit, WeightRule>> = {
  lb: { min: 0, max: 400, step: 2.5, quick: 5, jumps: [-10, -5, 5, 10] },
  kg: { min: 0, max: 200, step: 0.5, quick: 1, jumps: [-5, -2.5, 2.5, 5] },
};

const EPSILON = 1e-9;

function roundTo(value: number, step: number): number {
  return Math.round((value + EPSILON) / step) * step;
}

/** Clamps to the unit's range and rounds to its detent, so the wheel, ± and typed values always agree. */
export function snapWeight(value: number, unit: WeightUnit): number {
  const rule = WEIGHT_RULES[unit];
  if (!Number.isFinite(value)) return rule.min;
  const clamped = Math.min(rule.max, Math.max(rule.min, value));
  return Number(roundTo(clamped, rule.step).toFixed(2));
}

export function stepWeight(value: number, unit: WeightUnit, delta: number): number {
  return snapWeight(value + delta, unit);
}

export function canStep(value: number, unit: WeightUnit, delta: number): boolean {
  return stepWeight(value, unit, delta) !== snapWeight(value, unit);
}

/** Every detent on the wheel, lightest first. */
export function wheelValues(unit: WeightUnit): number[] {
  const rule = WEIGHT_RULES[unit];
  const count = Math.round((rule.max - rule.min) / rule.step) + 1;
  return Array.from({ length: count }, (_, i) => Number((rule.min + i * rule.step).toFixed(2)));
}

export function wheelIndex(value: number, unit: WeightUnit): number {
  const rule = WEIGHT_RULES[unit];
  return Math.round((snapWeight(value, unit) - rule.min) / rule.step);
}

export function valueAtIndex(index: number, unit: WeightUnit): number {
  const rule = WEIGHT_RULES[unit];
  const last = Math.round((rule.max - rule.min) / rule.step);
  const i = Math.min(last, Math.max(0, Math.round(index)));
  return Number((rule.min + i * rule.step).toFixed(2));
}

/** "25", "12.5"; never a trailing ".0". */
export function formatNumber(value: number): string {
  return String(Number(value.toFixed(2)));
}

export function formatWeight(value: number, unit: WeightUnit): string {
  return value === 0 ? 'Body weight' : `${formatNumber(value)} ${unit}`;
}

export function spokenWeight(value: number, unit: WeightUnit): string {
  if (value === 0) return 'body weight';
  return `${formatNumber(value)} ${unit === 'lb' ? (value === 1 ? 'pound' : 'pounds') : (value === 1 ? 'kilogram' : 'kilograms')}`;
}

export type WeightParse = { ok: true; value: number } | { ok: false; reason: string };

/** Typed entry: accepts "45", "47.5", "47,5" and a trailing unit; rejects anything off the unit's range or detent. */
export function parseWeight(text: string, unit: WeightUnit): WeightParse {
  const rule = WEIGHT_RULES[unit];
  const cleaned = text.trim().toLowerCase().replace(',', '.').replace(/\s*(lbs?|kgs?|pounds?|kilograms?)$/, '');
  if (!cleaned) return { ok: false, reason: 'Enter a weight.' };
  if (!/^\d+(\.\d+)?$/.test(cleaned)) return { ok: false, reason: 'Use numbers only, like 45 or 47.5.' };
  const value = Number(cleaned);
  if (value < rule.min || value > rule.max) return { ok: false, reason: `Use ${rule.min}–${rule.max} ${unit}.` };
  if (Math.abs(roundTo(value, rule.step) - value) > 1e-6) {
    return { ok: false, reason: `Use ${formatNumber(rule.step)} ${unit} steps (for example ${formatNumber(snapWeight(value, unit))}).` };
  }
  return { ok: true, value: snapWeight(value, unit) };
}

/* ---------------- reschedule ---------------- */

export const DAY_KEYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
export type DayKey = (typeof DAY_KEYS)[number];
export type DayPeriod = 'morning' | 'midday' | 'evening';

export type TimeChoice =
  | { kind: 'any' }
  | { kind: 'period'; period: DayPeriod }
  | { kind: 'exact'; minutes: number };

export type ScheduledItem = Readonly<{
  id: string;
  day: DayKey;
  title: string;
  /** Session length in minutes. */
  duration: number;
  time: TimeChoice;
  kind: 'strength' | 'mobility' | 'walk' | 'commitment';
}>;

/** Minutes after midnight, [start, end). */
export const PERIOD_RANGES: Readonly<Record<DayPeriod, readonly [number, number]>> = {
  morning: [6 * 60, 11 * 60],
  midday: [11 * 60, 14 * 60],
  evening: [17 * 60, 21 * 60],
};

export const PERIOD_LABELS: Readonly<Record<DayPeriod, string>> = { morning: 'Morning', midday: 'Midday', evening: 'Evening' };
export const PERIOD_HINTS: Readonly<Record<DayPeriod, string>> = { morning: '6–11 AM', midday: '11 AM–2 PM', evening: '5–9 PM' };

export function formatClock(minutes: number): string {
  const total = ((Math.round(minutes) % 1440) + 1440) % 1440;
  const h = Math.floor(total / 60);
  const m = total % 60;
  const suffix = h < 12 ? 'AM' : 'PM';
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:${String(m).padStart(2, '0')} ${suffix}`;
}

export function describeTime(time: TimeChoice): string {
  if (time.kind === 'any') return 'Any time';
  if (time.kind === 'period') return PERIOD_LABELS[time.period];
  return formatClock(time.minutes);
}

/** The window a session may occupy: an exact start plus its length, a whole period, or null for "any time". */
export function slotRange(time: TimeChoice, duration: number): readonly [number, number] | null {
  if (time.kind === 'any') return null;
  if (time.kind === 'period') return PERIOD_RANGES[time.period];
  return [time.minutes, time.minutes + duration];
}

export type Collision = Readonly<{
  item: ScheduledItem;
  /** overlap: the windows intersect; sameDay: shares the day without a clash; backToBack: strength on the next or previous day. */
  kind: 'overlap' | 'sameDay' | 'backToBack';
  message: string;
}>;

function overlaps(a: readonly [number, number], b: readonly [number, number]): boolean {
  return a[0] < b[1] && b[0] < a[1];
}

function dayIndex(day: DayKey): number {
  return DAY_KEYS.indexOf(day);
}

export const DAY_NAMES: Readonly<Record<DayKey, string>> = {
  mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday',
};

/**
 * What moving `movingId` to `day` at `time` would sit next to. Overlaps come first, then same-day items, then
 * strength sessions on adjacent days. Exact overlaps only exist when both windows are known; a period or "any
 * time" against another period is reported as sharing the day, never as a clash we cannot prove.
 */
export function collisionsFor(week: readonly ScheduledItem[], movingId: string, day: DayKey, time: TimeChoice): Collision[] {
  const moving = week.find((item) => item.id === movingId);
  if (!moving) return [];
  const mine = slotRange(time, moving.duration);
  const results: Collision[] = [];
  for (const item of week) {
    if (item.id === movingId) continue;
    if (item.day === day) {
      const theirs = slotRange(item.time, item.duration);
      const exactBoth = time.kind === 'exact' && item.time.kind === 'exact';
      const clash = mine && theirs && overlaps(mine, theirs) && (exactBoth || item.kind === 'commitment');
      results.push({
        item,
        kind: clash ? 'overlap' : 'sameDay',
        message: clash
          ? `Overlaps ${item.title} (${describeTime(item.time)}, ${item.duration} min).`
          : `${item.title} is also on ${DAY_NAMES[day]} (${describeTime(item.time).toLowerCase()}).`,
      });
    } else if (moving.kind === 'strength' && item.kind === 'strength' && Math.abs(dayIndex(item.day) - dayIndex(day)) === 1) {
      results.push({
        item,
        kind: 'backToBack',
        message: `Strength on ${DAY_NAMES[item.day]} too: back-to-back days are fine, so keep the second one lighter.`,
      });
    }
  }
  const order = { overlap: 0, sameDay: 1, backToBack: 2 } as const;
  return results.sort((a, b) => order[a.kind] - order[b.kind]);
}

/**
 * The first exact start at or after `from` (15-minute grid, within 5 AM–10 PM) that clears every timed item
 * on `day`, or null when the day has no such gap.
 */
export function nextFreeStart(week: readonly ScheduledItem[], movingId: string, day: DayKey, from: number): number | null {
  const moving = week.find((item) => item.id === movingId);
  if (!moving) return null;
  const busy = week
    .filter((item) => item.id !== movingId && item.day === day && item.time.kind === 'exact')
    .map((item) => slotRange(item.time, item.duration) as readonly [number, number]);
  for (let start = Math.ceil(from / 15) * 15; start + moving.duration <= 22 * 60; start += 15) {
    const range: readonly [number, number] = [start, start + moving.duration];
    if (start >= 5 * 60 && !busy.some((other) => overlaps(range, other))) return start;
  }
  return null;
}

export function moveItem(week: readonly ScheduledItem[], id: string, day: DayKey, time: TimeChoice): ScheduledItem[] {
  return week.map((item) => (item.id === id ? { ...item, day, time } : item));
}

/* ---------------- ledger ---------------- */

export type LoggedSet = Readonly<{ exercise: string; reps: number; weight: number }>;
export type LoggedWorkout = Readonly<{ id: string; date: string; title: string; minutes: number; sets: readonly LoggedSet[] }>;
export type BodyweightEntry = Readonly<{ date: string; weight: number }>;
export type LedgerRange = '4w' | '12w' | 'all';

export const RANGE_LABELS: Readonly<Record<LedgerRange, string>> = { '4w': '4 weeks', '12w': '12 weeks', all: 'All time' };
const RANGE_DAYS: Readonly<Record<Exclude<LedgerRange, 'all'>, number>> = { '4w': 28, '12w': 84 };

const DAY_MS = 86_400_000;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

/** Days since 1970-01-01 for an ISO date (UTC, so time zones never shift a workout to another day). */
export function dayNumber(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / DAY_MS);
}

export function isoFromDayNumber(n: number): string {
  return new Date(n * DAY_MS).toISOString().slice(0, 10);
}

export function addDays(iso: string, days: number): string {
  return isoFromDayNumber(dayNumber(iso) + days);
}

export function weekdayOf(iso: string): number {
  return new Date(dayNumber(iso) * DAY_MS).getUTCDay();
}

/** "Tue, Dec 15". */
export function formatDay(iso: string): string {
  const date = new Date(dayNumber(iso) * DAY_MS);
  return `${WEEKDAYS[date.getUTCDay()]}, ${MONTHS[date.getUTCMonth()]} ${date.getUTCDate()}`;
}

/** Date column parts for a date-first row: "DEC", "15", "Tue". */
export function dateParts(iso: string): { month: string; day: string; weekday: string; year: string } {
  const date = new Date(dayNumber(iso) * DAY_MS);
  return { month: MONTHS[date.getUTCMonth()], day: String(date.getUTCDate()), weekday: WEEKDAYS[date.getUTCDay()], year: String(date.getUTCFullYear()) };
}

/** ISO date for a short label such as "Mon, Oct 5" or "Oct 5" in `year`; null when it cannot be read. */
export function isoFromLabel(label: string, year: number): string | null {
  const match = /([A-Z][a-z]{2})\s+(\d{1,2})\s*$/.exec(label.trim());
  if (!match) return null;
  const month = (MONTHS as readonly string[]).indexOf(match[1]);
  if (month === -1) return null;
  return isoFromDayNumber(Math.round(Date.UTC(year, month, Number(match[2])) / DAY_MS));
}

export function monthKey(iso: string): string {
  return iso.slice(0, 7);
}

export function monthLabel(key: string): string {
  const [y, m] = key.split('-').map(Number);
  return `${MONTHS[m - 1]} ${y}`;
}

/** Total weight lifted in one workout: reps × load, summed. Body-weight sets add no external load. */
export function workoutVolume(workout: LoggedWorkout): number {
  return workout.sets.reduce((sum, set) => sum + set.reps * set.weight, 0);
}

export function inRange<T extends { date: string }>(items: readonly T[], range: LedgerRange, today: string): T[] {
  if (range === 'all') return items.filter((item) => dayNumber(item.date) <= dayNumber(today));
  const end = dayNumber(today);
  const start = end - RANGE_DAYS[range] + 1;
  return items.filter((item) => {
    const n = dayNumber(item.date);
    return n >= start && n <= end;
  });
}

export type VolumeBucket = Readonly<{ key: string; label: string; volume: number; workouts: number }>;

function bucket(workouts: readonly LoggedWorkout[], keyOf: (w: LoggedWorkout) => string, labelOf: (key: string) => string): VolumeBucket[] {
  const map = new Map<string, { volume: number; workouts: number }>();
  for (const w of workouts) {
    const key = keyOf(w);
    const current = map.get(key) ?? { volume: 0, workouts: 0 };
    map.set(key, { volume: current.volume + workoutVolume(w), workouts: current.workouts + 1 });
  }
  return [...map.entries()]
    .sort(([a], [b]) => (a < b ? 1 : a > b ? -1 : 0))
    .map(([key, value]) => ({ key, label: labelOf(key), ...value }));
}

export function volumeByMonth(workouts: readonly LoggedWorkout[]): VolumeBucket[] {
  return bucket(workouts, (w) => monthKey(w.date), monthLabel);
}

export function volumeByYear(workouts: readonly LoggedWorkout[]): VolumeBucket[] {
  return bucket(workouts, (w) => w.date.slice(0, 4), (key) => key);
}

export type HeaviestSet = Readonly<{ exercise: string; weight: number; reps: number; date: string }>;

export function heaviestSet(workouts: readonly LoggedWorkout[]): HeaviestSet | null {
  let best: HeaviestSet | null = null;
  for (const w of workouts) {
    for (const set of w.sets) {
      if (!best || set.weight > best.weight || (set.weight === best.weight && set.reps > best.reps)) {
        best = { exercise: set.exercise, weight: set.weight, reps: set.reps, date: w.date };
      }
    }
  }
  return best;
}

export type LedgerSummary = Readonly<{
  workouts: number;
  totalVolume: number;
  averageVolume: number;
  latest: { date: string; volume: number; title: string } | null;
  thisMonth: number;
  thisYear: number;
  allTime: number;
  heaviest: HeaviestSet | null;
}>;

/** Headline numbers for the selected range, plus the month, year and all-time totals that never depend on it. */
export function ledgerSummary(all: readonly LoggedWorkout[], range: LedgerRange, today: string): LedgerSummary {
  const past = inRange(all, 'all', today);
  const visible = inRange(past, range, today);
  const total = visible.reduce((sum, w) => sum + workoutVolume(w), 0);
  const latestWorkout = [...past].sort((a, b) => dayNumber(b.date) - dayNumber(a.date))[0];
  const sum = (list: readonly LoggedWorkout[]) => list.reduce((acc, w) => acc + workoutVolume(w), 0);
  return {
    workouts: visible.length,
    totalVolume: total,
    averageVolume: visible.length ? Math.round(total / visible.length) : 0,
    latest: latestWorkout ? { date: latestWorkout.date, volume: workoutVolume(latestWorkout), title: latestWorkout.title } : null,
    thisMonth: sum(past.filter((w) => monthKey(w.date) === monthKey(today))),
    thisYear: sum(past.filter((w) => w.date.slice(0, 4) === today.slice(0, 4))),
    allTime: sum(past),
    heaviest: heaviestSet(visible),
  };
}

export type TrendPoint = Readonly<{ date: string; value: number; detail: string }>;

/** Heaviest set of one exercise in each workout, oldest first. */
export function heaviestSetTrend(all: readonly LoggedWorkout[], exercise: string, range: LedgerRange, today: string, unit: WeightUnit): TrendPoint[] {
  return inRange(all, range, today)
    .filter((w) => w.sets.some((set) => set.exercise === exercise))
    .sort((a, b) => dayNumber(a.date) - dayNumber(b.date))
    .map((w) => {
      const top = w.sets.filter((set) => set.exercise === exercise).sort((a, b) => b.weight - a.weight || b.reps - a.reps)[0];
      return { date: w.date, value: top.weight, detail: `${top.reps} × ${formatWeight(top.weight, unit)}` };
    });
}

export function bodyweightTrend(entries: readonly BodyweightEntry[], range: LedgerRange, today: string, unit: WeightUnit): TrendPoint[] {
  return inRange(entries, range, today)
    .sort((a, b) => dayNumber(a.date) - dayNumber(b.date))
    .map((entry) => ({ date: entry.date, value: entry.weight, detail: `${formatNumber(entry.weight)} ${unit}` }));
}

export function trendChange(points: readonly TrendPoint[]): number {
  if (points.length < 2) return 0;
  return Number((points[points.length - 1].value - points[0].value).toFixed(2));
}

/** "312,480" with thousands separators; locale-independent so tests and screenshots agree. */
export function groupDigits(value: number): string {
  const rounded = Math.round(value);
  const sign = rounded < 0 ? '−' : '';
  return sign + String(Math.abs(rounded)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export function formatVolume(value: number, unit: WeightUnit): string {
  return `${groupDigits(value)} ${unit}`;
}

/** Volume per calendar week (Monday to Sunday), oldest first; the last week is the one containing `today`, so far. */
export function weeklyVolume(all: readonly LoggedWorkout[], weeks: number, today: string): { start: string; volume: number }[] {
  const end = dayNumber(today);
  const monday = end - ((weekdayOf(today) + 6) % 7);
  return Array.from({ length: weeks }, (_, i) => {
    const startN = monday - (weeks - 1 - i) * 7;
    const stopN = Math.min(startN + 6, end);
    const volume = all
      .filter((w) => {
        const n = dayNumber(w.date);
        return n >= startN && n <= stopN;
      })
      .reduce((sum, w) => sum + workoutVolume(w), 0);
    return { start: isoFromDayNumber(startN), volume };
  });
}
