// The moving geometry of the Progress marks, with no drawing in it. One clock drives every bar: each bar reads its own
// place on a damped spring from it, so a whole chart that shoots up, wobbles and morphs costs a handful of moving nodes.
import { chartPoints, dateOf, type ChartFilter, type ChartPart, type ChartPoint, type HistoryEntry, type Metric, type Range } from '../core/history';
import type { ExerciseId } from '../core/library';

/** What the chart shows. `workouts` leaves the exercise snacks out of the minutes. */
export type Pick = ChartFilter | 'workouts';

export type Bar = {
  /** Centre and full width. */
  x: number;
  w: number;
  /** Heights of the stacked parts, bottom first. */
  parts: number[];
  /** Height of the snacks on top, and how many balls they are drawn as; 0 balls draws one cap. */
  snack: number;
  balls: number;
};
export type Morph = { from: Bar[]; to: Bar[]; /** Clock time the change began. */ at: number; /** The first bar on screen moves first. */ lead: number };

export const STAGGER_MS = 45;
export const SETTLE_MS = 1300;
/** Thinner than any real part, so what is left of one that is wobbling away does not show. */
const SLIVER = 3;
const SPEED = 13.4;
const DAMPING = 0.5;
const SWING = SPEED * Math.sqrt(1 - DAMPING * DAMPING);

/** 0 to 1 on a spring that overshoots and wobbles, `ms` after it was let go. */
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
      x: between(from.x, to.x, p), w: Math.max(0, between(from.w, to.w, p)),
      parts: to.parts.map((part, k) => Math.max(0, between(from.parts[k], part, p))),
      snack: Math.max(0, between(from.snack, to.snack, p)), balls: to.balls || (to.snack ? 0 : from.balls),
      // How fast it is going, so a rushing bar stretches thin and a landing one is its full width.
      rush: Math.min(0.22, Math.abs(springAt(ms + 16) - p) * travel * 0.014),
    };
  });
}

/** A round-ended bar `h` tall; one shorter than it is wide becomes a ball, and a low part keeps the bar's own round foot. */
function pill(x: number, base: number, h: number, r: number): string {
  'worklet';
  const f = (n: number) => n.toFixed(1);
  if (h >= r * 2) return `M${f(x - r)} ${f(base - r)}V${f(base - h + r)}A${f(r)} ${f(r)} 0 0 1 ${f(x + r)} ${f(base - h + r)}V${f(base - r)}A${f(r)} ${f(r)} 0 0 1 ${f(x - r)} ${f(base - r)}Z`;
  const a = Math.sqrt(Math.max(0, r * r - (r - h / 2) ** 2));
  const y = f(base - h / 2);
  return `M${f(x - a)} ${y}A${f(r)} ${f(r)} 0 0 1 ${f(x + a)} ${y}A${f(r)} ${f(r)} 0 0 1 ${f(x - a)} ${y}Z`;
}

export type Drawing = { d: string[]; snack: string; tops: { x: number; y: number }[] };

/** One path per part for the whole chart (each reaches down to the base, so lower parts are painted over higher ones), plus the snacks. */
export function draw(morph: Morph, clock: number, base: number): Drawing {
  'worklet';
  const bars = barsAt(morph, clock);
  const series = bars.length ? bars[0].parts.length : 0;
  const d: string[] = [];
  for (let k = 0; k < series; k += 1) d.push('');
  let snack = '';
  const tops: { x: number; y: number }[] = [];
  for (const bar of bars) {
    let total = 0;
    for (const part of bar.parts) total += part;
    const r = (Math.min(bar.w, total) / 2) * (1 - bar.rush);
    let reach = 0;
    for (let k = 0; k < series; k += 1) {
      reach += bar.parts[k];
      if (bar.parts[k] > SLIVER) d[k] += pill(bar.x, base, reach, r);
    }
    if (bar.snack > 0.4) {
      const foot = base - total - (total > 0.4 ? 2 : 0);
      if (bar.balls) {
        const size = bar.snack;
        const step = size + 1;
        for (let n = 0; n < bar.balls; n += 1) snack += pill(bar.x + (n - (bar.balls - 1) / 2) * step, foot, size, size / 2);
      } else snack += pill(bar.x, foot, bar.snack, Math.min(bar.w, bar.snack) / 2);
      total += bar.snack + 2;
    }
    tops.push({ x: bar.x, y: base - total });
  }
  return { d, snack, tops };
}

/** Gives two charts the same number of bars, so each one has somewhere to come from. Bars that have gone sink into the base. */
export function pair(from: readonly Bar[], to: readonly Bar[], end: boolean): { from: Bar[]; to: Bar[] } {
  const flat = (bar: Bar): Bar => ({ ...bar, parts: bar.parts.map(() => 0), snack: 0, balls: 0 });
  const shift = end ? from.length - to.length : 0;
  const starts = to.map((bar, i) => from[i + shift] ?? flat(bar));
  const gone = from.filter((_, i) => i - shift < 0 || i - shift >= to.length);
  return { from: [...starts, ...gone], to: [...to, ...gone.map(flat)] };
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
