// The moving geometry of the Progress marks, with no drawing in it. One clock drives every bar: each bar reads its own
// place on a damped spring from it, so a whole chart that shoots up and morphs costs a handful of moving nodes.
import { chartPoints, dateOf, type ChartFilter, type ChartPart, type ChartPoint, type HistoryEntry, type Metric, type Range } from '../core/history';
import type { ExerciseId } from '../core/library';

/** What the chart shows. `workouts` leaves the exercise snacks out of the minutes. */
export type Pick = ChartFilter | 'workouts';

export type Bar = {
  /** Centre and full width. */
  x: number;
  w: number;
  /** Heights of the stacked parts, bottom first, true to their values. The last two are always workouts and exercise snacks. */
  parts: number[];
};
export type Morph = { from: Bar[]; to: Bar[]; /** Clock time the change began. */ at: number; /** The first bar on screen moves first. */ lead: number };

export const STAGGER_MS = 45;
export const SETTLE_MS = 1100;
const SPEED = 12.5;
/** Passes its mark by about 4% once, and rests. */
const DAMPING = 0.71;
const SWING = SPEED * Math.sqrt(1 - DAMPING * DAMPING);

/** 0 to 1 on a spring, `ms` after it was let go. */
export function springAt(ms: number): number {
  'worklet';
  if (ms <= 0) return 0;
  const t = ms / 1000;
  return 1 - Math.exp(-DAMPING * SPEED * t) * (Math.cos(SWING * t) + ((DAMPING * SPEED) / SWING) * Math.sin(SWING * t));
}

const between = (a: number, b: number, p: number) => {
  'worklet';
  return a + (b - a) * p;
};

/** Every bar as it stands at `clock`. */
export function barsAt(morph: Morph, clock: number): (Bar & { rush: number })[] {
  'worklet';
  return morph.to.map((to, i) => {
    const from = morph.from[i];
    const ms = clock - morph.at - Math.max(0, i - morph.lead) * STAGGER_MS;
    const p = springAt(ms);
    let travel = 0;
    for (let k = 0; k < to.parts.length; k += 1) travel += Math.abs(to.parts[k] - from.parts[k]);
    return {
      x: between(from.x, to.x, p), w: Math.max(0, between(from.w, to.w, p)), parts: to.parts.map((part, k) => Math.max(0, between(from.parts[k], part, p))),
      // How fast it is going, so a rushing bar draws itself thinner and a landing one is its full width.
      rush: Math.min(0.16, Math.abs(springAt(ms + 16) - p) * travel * 0.012),
    };
  });
}

/** Round shoulders, and feet just soft enough to stand on. Only the whole bar has them; its parts meet in flat joins. */
const SHOULDER = 14;
const HEEL = 5;
const GAP = 2;
/** Exercise snacks are an open space in the bar, this far in from its edge. */
export const EDGE = 2;

/** The slice of a whole bar between two heights above its base, `trim` in from the edge all round. */
export function slice(x: number, base: number, wide: number, tall: number, from: number, to: number, trim = 0): string {
  'worklet';
  const [half, total, low, high] = [wide / 2 - trim, tall - trim, from + trim, to - trim];
  if (high - low < 0.5 || half <= 0) return '';
  const heel = Math.min(HEEL - trim, half, total * 0.3);
  const shoulder = Math.min(SHOULDER - trim, half, total * 0.7);
  const straight = total - shoulder;
  const inset = (at: number) => {
    if (at < heel) return heel - Math.sqrt(Math.max(0, heel * heel - (heel - at) ** 2));
    if (at > straight) return shoulder - Math.sqrt(Math.max(0, shoulder * shoulder - (at - straight) ** 2));
    return 0;
  };
  const point = (side: number, at: number) => `${(x + side * (half - inset(at))).toFixed(2)} ${(base - at).toFixed(2)}`;
  const arc = (r: number, side: number, at: number) => `A${r.toFixed(2)} ${r.toFixed(2)} 0 0 1 ${point(side, at)}`;
  const knee = Math.min(high, Math.max(low, heel));
  const neck = Math.max(low, Math.min(high, straight));
  let d = `M${point(-1, low)}`;
  if (low < heel) d += arc(heel, -1, knee);
  d += `L${point(-1, neck)}`;
  if (high > straight) d += arc(shoulder, -1, high);
  d += `L${point(1, high)}`;
  if (high > straight) d += arc(shoulder, 1, neck);
  d += `L${point(1, knee)}`;
  if (low < heel) d += arc(heel, 1, low);
  return `${d}Z`;
}

export type Drawing = { d: string[]; tops: { x: number; y: number }[] };

/** One path per part for the whole chart, bottom part first. */
export function draw(morph: Morph, clock: number, base: number): Drawing {
  'worklet';
  const bars = barsAt(morph, clock);
  const series = bars.length ? bars[0].parts.length : 0;
  const d: string[] = [];
  for (let k = 0; k < series; k += 1) d.push('');
  const tops: { x: number; y: number }[] = [];
  for (const bar of bars) {
    let total = 0;
    for (const part of bar.parts) total += part;
    tops.push({ x: bar.x, y: base - total });
    const wide = bar.w * (1 - bar.rush);
    const snacks = bar.parts[series - 1];
    let low = 0;
    for (let k = 0; k < series - 1; k += 1) {
      const high = low + bar.parts[k];
      // The gap comes off the top of every part that has another on it, so all of them stay true to each other.
      if (bar.parts[k] > 0.5) d[k] += slice(bar.x, base, wide, total, low, high < total - 0.5 && bar.parts[k] > GAP * 2 ? high - GAP : high);
      low = high;
    }
    if (snacks > 0.5) {
      const workouts = bar.parts[series - 2];
      d[series - 2] = `${d[series - 2]}${slice(bar.x, base, wide, total, low - workouts, total)}`;
      d[series - 1] += slice(bar.x, base, wide, total, low, total, EDGE);
    }
  }
  return { d, tops };
}

/**
 * Gives two charts the same number of bars, so each one has somewhere to come from. A new bar starts where the old spacing
 * would have put it and an old one leaves to where the new spacing would, so none of them ever cross.
 */
export function pair(from: readonly Bar[], to: readonly Bar[], end: boolean): { from: Bar[]; to: Bar[] } {
  const shift = end ? from.length - to.length : 0;
  const place = (bars: readonly Bar[], i: number) => bars[0].x + i * (bars[1].x - bars[0].x);
  const flat = (bar: Bar, x: number): Bar => ({ ...bar, x, parts: bar.parts.map(() => 0) });
  const starts = to.map((bar, i) => from[i + shift] ?? flat(bar, place(from, i + shift)));
  const gone = from.map((bar, i) => ({ bar, at: i - shift })).filter(({ at }) => at < 0 || at >= to.length);
  return { from: [...starts, ...gone.map(({ bar }) => bar)], to: [...to, ...gone.map(({ bar, at }) => flat(bar, place(to, at)))] };
}

/* ---------------- what the numbers say ---------------- */

export function pointsFor(entries: readonly HistoryEntry[], metric: Metric, range: Range, pick: Pick): ChartPoint[] {
  if (pick !== 'workouts') return chartPoints(entries, metric, range, pick);
  return chartPoints(entries.filter((entry) => entry.kind === 'workout'), metric, range);
}

/** The same entries as if today were `days` ago, so two stretches of time are compared at the same point in their week. */
export const earlier = (entries: readonly HistoryEntry[], days: number) =>
  entries.filter((entry) => entry.day + days <= 0).map((entry) => ({ ...entry, day: entry.day + days }));

/** All the parts of some points added together, largest first. */
export function partsOf(points: readonly ChartPoint[]): ChartPart[] {
  const sum = new Map<ChartPart['key'], number>();
  points.forEach((point) => point.parts.forEach((part) => sum.set(part.key, (sum.get(part.key) ?? 0) + part.value)));
  return [...sum].map(([key, value]) => ({ key, value })).sort((a, b) => b.value - a.value);
}

/** The heaviest load in the first and in the latest workout that had each movement. */
export function growth(entries: readonly HistoryEntry[], id: ExerciseId): { first: number; latest: number; since: string } | null {
  const loads = entries.flatMap((entry) => entry.items.filter((item) => item.exerciseId === id).map((item) => ({ day: entry.day, kg: Math.max(0, ...item.sets.map((set) => set.kg)) }))).filter((load) => load.kg > 0);
  if (loads.length < 2) return null;
  const latest = loads.reduce((a, b) => (b.day > a.day ? b : a));
  const first = loads.reduce((a, b) => (b.day < a.day ? b : a));
  const { month, year } = dateOf(first.day);
  return { first: first.kg, latest: latest.kg, since: `${month} ${year}` };
}
