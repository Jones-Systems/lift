// Every figure shown on Progress and History, derived from one list of entries. Fictional and deterministic: a year of
// invented workouts and short exercise snacks, plus whatever the demo saves. Pure functions only, so each is testable.
import { AREAS, movement, type Area, type PlanItem, type SetSpec } from './data';

export type LoggedMove = { move: PlanItem['move']; sets: SetSpec[] };
export type Entry = {
  id: string; kind: 'workout' | 'snack'; title: string;
  /** Days before the demo's today (0 is today). */
  ago: number;
  minutes: number; sets: number; kg: number;
  byArea: Record<Area, number>;
  /** What was done, when the entry has a set-by-set record. */
  moves: LoggedMove[];
};
export type RangeId = 'week' | 'month' | 'life';
export const RANGES: readonly { id: RangeId; label: string; long: string }[] = [
  { id: 'week', label: 'Weeks', long: 'the last 8 weeks' },
  { id: 'month', label: 'Months', long: 'the last 12 months' },
  { id: 'life', label: 'Lifetime', long: 'since you began' },
];
export type Metric = 'kg' | 'min';
export type Filter = 'All' | Area;
export const FILTERS: readonly Filter[] = ['All', ...AREAS];

const DAY = 86_400_000;
/** Wednesday, October 7, 2026: the demo's today. */
const TODAY_UTC = Date.UTC(2026, 9, 7);
const TODAY_WEEKDAY = 2; // Monday is 0
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;
const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] as const;
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const dateOf = (ago: number) => new Date(TODAY_UTC - ago * DAY);
export const dayLabel = (ago: number): string => {
  const d = dateOf(ago);
  return `${WEEKDAYS[d.getUTCDay()]}, ${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`;
};
export const dayOfMonth = (ago: number): string => String(dateOf(ago).getUTCDate());
export const weekdayOf = (ago: number): string => WEEKDAYS[dateOf(ago).getUTCDay()];
export const monthLabel = (ago: number): string => {
  const d = dateOf(ago);
  return `${MONTHS_LONG[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
};
export const weekOf = (ago: number): number => Math.floor((ago + (6 - TODAY_WEEKDAY)) / 7);

export const setKg = (move: PlanItem['move'], set: SetSpec): number => (movement(move).timed ? 0 : set.reps * set.kg * (movement(move).each ? 2 : 1));
export function kgByArea(moves: readonly LoggedMove[]): Record<Area, number> {
  const out: Record<Area, number> = { Legs: 0, Push: 0, Pull: 0, Core: 0 };
  for (const m of moves) for (const set of m.sets) out[movement(m.move).area] += setKg(m.move, set);
  return out;
}
export const sumAreas = (by: Record<Area, number>): number => AREAS.reduce((sum, area) => sum + by[area], 0);

function fixtureMoves(lift: number): LoggedMove[] {
  return [
    { move: 'squat', sets: [{ reps: 10, kg: lift }, { reps: 10, kg: lift }, { reps: 8, kg: lift + 2 }] },
    { move: 'press', sets: [{ reps: 10, kg: lift - 4 }, { reps: 10, kg: lift - 4 }, { reps: 8, kg: lift - 2 }] },
    { move: 'row', sets: [{ reps: 12, kg: lift - 2 }, { reps: 12, kg: lift - 2 }, { reps: 10, kg: lift }] },
    { move: 'hinge', sets: [{ reps: 10, kg: lift + 2 }] },
    { move: 'calf', sets: [{ reps: 12, kg: 0 }] },
  ];
}
function legMoves(lift: number): LoggedMove[] {
  return [
    { move: 'split', sets: [{ reps: 8, kg: 0 }, { reps: 8, kg: lift - 8 }] },
    { move: 'bridge', sets: [{ reps: 12, kg: 0 }, { reps: 12, kg: 0 }] },
    { move: 'hinge', sets: [{ reps: 10, kg: lift + 2 }, { reps: 10, kg: lift + 2 }] },
    { move: 'calf', sets: [{ reps: 12, kg: 0 }, { reps: 12, kg: 0 }] },
  ];
}
function upperMoves(lift: number): LoggedMove[] {
  return [
    { move: 'wallpush', sets: [{ reps: 12, kg: 0 }, { reps: 12, kg: 0 }] },
    { move: 'row', sets: [{ reps: 12, kg: lift - 2 }, { reps: 12, kg: lift - 2 }, { reps: 10, kg: lift }] },
    { move: 'overhead', sets: [{ reps: 8, kg: lift - 7 }, { reps: 8, kg: lift - 7 }] },
    { move: 'curl', sets: [{ reps: 10, kg: lift - 6 }, { reps: 10, kg: lift - 6 }] },
  ];
}

export function workoutEntry(id: string, title: string, ago: number, minutes: number, moves: LoggedMove[]): Entry {
  const byArea = kgByArea(moves);
  return { id, kind: 'workout', title, ago, minutes, moves, byArea, kg: sumAreas(byArea), sets: moves.reduce((n, m) => n + m.sets.length, 0) };
}
export function snackEntry(id: string, title: string, ago: number, minutes: number): Entry {
  return { id, kind: 'snack', title, ago, minutes, moves: [], byArea: { Legs: 0, Push: 0, Pull: 0, Core: 0 }, kg: 0, sets: 0 };
}

/** A year of invented history, newest first: weights climb slowly, some weeks are quiet, and snacks fill the gaps. */
export const HISTORY: readonly Entry[] = (() => {
  const out: Entry[] = [];
  const minutes = [31, 35, 33, 35, 30, 34, 32, 36, 29, 33] as const;
  for (let ago = 1; ago <= 371; ago += 1) {
    const weekday = (dateOf(ago).getUTCDay() + 6) % 7; // Monday is 0
    const week = weekOf(ago);
    const lift = week < 10 ? 12 : week < 26 ? 10 : 8;
    const quiet = week % 9 === 5;
    const n = out.length;
    if (weekday === 0) out.push(workoutEntry(`w${ago}`, 'Full-body strength', ago, minutes[n % 10], fixtureMoves(lift)));
    else if (weekday === 2 && !quiet && week % 4 !== 1) out.push(workoutEntry(`w${ago}`, 'Easy upper body', ago, minutes[n % 10] - 5, upperMoves(lift)));
    else if (weekday === 4 && !quiet) out.push(workoutEntry(`w${ago}`, 'Legs and balance', ago, minutes[n % 10] - 3, legMoves(lift)));
    else if (weekday === 1 || (weekday === 5 && week % 2 === 0) || (weekday === 3 && week % 3 === 0)) {
      out.push(snackEntry(`s${ago}`, weekday === 1 ? 'Wall push-ups' : weekday === 5 ? 'Calf raises' : 'Glute bridges', ago, weekday === 3 ? 3 : 2));
    }
  }
  return out;
})();

export type Totals = { kg: number; minutes: number; snackMinutes: number; workouts: number; snacks: number; sets: number };
export function totalsOf(entries: readonly Entry[], filter: Filter = 'All'): Totals {
  const out: Totals = { kg: 0, minutes: 0, snackMinutes: 0, workouts: 0, snacks: 0, sets: 0 };
  for (const e of entries) {
    out.kg += filter === 'All' ? e.kg : e.byArea[filter];
    out.minutes += e.minutes;
    if (e.kind === 'snack') { out.snackMinutes += e.minutes; out.snacks += 1; } else { out.workouts += 1; out.sets += e.sets; }
  }
  return out;
}

/** One bar or point. `snack` is the part of `value` that came from snacks (minutes only). `long` reads well aloud. */
export type Point = { key: string; label: string; long: string; value: number; snack: number; current: boolean };
const valueOf = (e: Entry, metric: Metric, filter: Filter) => (metric === 'min' ? e.minutes : filter === 'All' ? e.kg : e.byArea[filter]);

/** Oldest first. Weeks and months are totals; Lifetime is a running total by month, so it only ever climbs. */
export function series(entries: readonly Entry[], range: RangeId, metric: Metric, filter: Filter): Point[] {
  const add = (list: readonly Entry[]) => ({
    value: list.reduce((n, e) => n + valueOf(e, metric, filter), 0),
    snack: metric === 'min' ? list.reduce((n, e) => n + (e.kind === 'snack' ? e.minutes : 0), 0) : 0,
  });
  if (range === 'week') {
    return Array.from({ length: 8 }, (_, i) => {
      const week = 7 - i;
      const monday = dateOf(week * 7 + TODAY_WEEKDAY);
      const label = `${MONTHS[monday.getUTCMonth()]} ${monday.getUTCDate()}`;
      return { key: `w${week}`, label, long: week === 0 ? 'This week, so far' : `Week of ${label}`, current: week === 0, ...add(entries.filter((e) => weekOf(e.ago) === week)) };
    });
  }
  const months = Array.from({ length: 12 }, (_, i) => {
    const date = new Date(Date.UTC(2026, 9 - (11 - i), 1));
    const list = entries.filter((e) => { const d = dateOf(e.ago); return d.getUTCFullYear() === date.getUTCFullYear() && d.getUTCMonth() === date.getUTCMonth(); });
    return { key: `m${i}`, label: MONTHS[date.getUTCMonth()], long: i === 11 ? 'This month, so far' : `${MONTHS_LONG[date.getUTCMonth()]} ${date.getUTCFullYear()}`, current: i === 11, ...add(list) };
  });
  if (range === 'month') return months;
  const inside = months.reduce((n, m) => n + m.value, 0);
  const insideSnack = months.reduce((n, m) => n + m.snack, 0);
  const all = add(entries);
  let value = all.value - inside;
  let snack = all.snack - insideSnack;
  return months.map((m) => { value += m.value; snack += m.snack; return { ...m, value, snack, long: m.current ? 'So far' : `By the end of ${m.long}` }; });
}

/** Whole percentages of the weight lifted per area. They always add up to 100. */
export function shares(entries: readonly Entry[]): Record<Area, number> {
  const kg = AREAS.map((area) => totalsOf(entries, area).kg);
  const all = kg.reduce((n, x) => n + x, 0);
  const exact = kg.map((x) => (all > 0 ? (x / all) * 100 : 0));
  const out = exact.map(Math.floor);
  const spare = all > 0 ? 100 - out.reduce((n, x) => n + x, 0) : 0;
  exact.map((x, i) => ({ i, rest: x - Math.floor(x) })).sort((a, b) => b.rest - a.rest).slice(0, spare).forEach(({ i }) => { out[i] += 1; });
  return Object.fromEntries(AREAS.map((area, i) => [area, out[i]])) as Record<Area, number>;
}

/** Entries grouped by month, newest first, with a total per month: what History shows. */
export function byMonth(entries: readonly Entry[]): { month: string; entries: Entry[]; totals: Totals }[] {
  const groups = new Map<string, Entry[]>();
  for (const e of [...entries].sort((a, b) => a.ago - b.ago)) {
    const key = monthLabel(e.ago);
    groups.set(key, [...(groups.get(key) ?? []), e]);
  }
  return [...groups].map(([month, list]) => ({ month, entries: list, totals: totalsOf(list) }));
}

export const whole = (n: number): string => Math.round(n).toLocaleString('en-US');
/** 1,240 kg stays whole; 24,800 kg becomes "24.8 t" only where a chart label has no room. */
export const compactKg = (n: number): string => (n >= 1000 ? `${(n / 1000).toFixed(n >= 100_000 ? 0 : 1)}k` : whole(n));
export function hoursText(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return h === 0 ? `${m} min` : m === 0 ? `${h} hr` : `${h} hr ${m} min`;
}

/** The usual full week or month in a series. The one still going is left out, so it never drags the number down. */
export function usual(points: readonly Point[]): number {
  const full = points.filter((p) => !p.current);
  return full.length === 0 ? 0 : full.reduce((n, p) => n + p.value, 0) / full.length;
}

/** Movements whose heaviest set has gone up since the first time they were recorded, biggest step first. */
export function gains(entries: readonly Entry[]): { move: PlanItem['move']; from: number; to: number }[] {
  const seen = new Map<PlanItem['move'], { from: number; to: number }>();
  for (const e of [...entries].sort((a, b) => b.ago - a.ago)) {
    for (const m of e.moves) {
      const top = Math.max(0, ...m.sets.map((set) => set.kg));
      if (top === 0) continue;
      const was = seen.get(m.move);
      if (was) was.to = top; else seen.set(m.move, { from: top, to: top });
    }
  }
  return [...seen].map(([move, g]) => ({ move, ...g })).filter((g) => g.to > g.from).sort((a, b) => (b.to - b.from) - (a.to - a.from) || b.to - a.to);
}
