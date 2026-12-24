// Trends view model. Pure helpers over the `/v1/stats/*` responses; the server owns every number.
import type { ExerciseSeries, MovementGroupWeek, StatsBucket, StatsBucketMetrics, StatsRecord, StatsSeries } from '../../api/domain';
import { displayLoad, formatNumber, loadLabel, plural } from '../training/model';

export type LoadUnit = 'kg' | 'lb';
export type TrendRange = StatsBucket | 'all';
/** Periods requested per range; the last one is always the current period. */
export const PERIODS: Record<StatsBucket, number> = { week: 6, month: 6, year: 5 };
export const bucketFor = (range: TrendRange): StatsBucket => range === 'all' ? 'week' : range;

/** The phone's IANA zone, or null when the runtime cannot name one; the caller never guesses UTC. */
export function deviceZone(): string | null {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone || null; } catch { return null; }
}

/** The civil date now in the zone; the week and month it falls in name the periods a loaded answer was for. */
export function civilToday(zone: string, now: Date): string {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  const part = (type: string) => parts.find(x => x.type === type)?.value;
  return `${part('year')}-${part('month')}-${part('day')}`;
}
export function periodKey(zone: string, today: string): string {
  const monday = new Date(`${today}T12:00:00.000Z`);
  monday.setUTCDate(monday.getUTCDate() - (monday.getUTCDay() + 6) % 7);
  return `${zone} ${monday.toISOString().slice(0, 10)} ${today.slice(0, 7)}`;
}

/** Civil dates are formatted as dates, never as instants, so the phone's offset cannot shift the day. */
function civil(date: string, options: Intl.DateTimeFormatOptions): string {
  return new Date(`${date}T12:00:00.000Z`).toLocaleDateString('en-US', { ...options, timeZone: 'UTC' });
}
export const dayLabel = (date: string) => civil(date, { month: 'short', day: 'numeric', year: 'numeric' });
export function periodLabel(start: string, bucket: StatsBucket): string {
  return bucket === 'week' ? civil(start, { month: 'numeric', day: 'numeric' })
    : bucket === 'month' ? civil(start, { month: 'short' }) : start.slice(0, 4);
}

export const isEmpty = (series: StatsSeries) => series.allTime.completedSessions === 0 && series.allTime.confirmedSets === 0;

export type PeriodTotals = StatsBucketMetrics & { completedSessions: number };
export function totalsFor(series: StatsSeries, range: TrendRange): PeriodTotals {
  return range === 'all' ? series.allTime : series.items[series.items.length - 1]!;
}

/** Years before the first logged one say nothing, so they are left out; two columns always remain. */
export function chartItems(series: StatsSeries): StatsSeries['items'] {
  if (series.bucket !== 'year') return series.items;
  const first = series.items.findIndex(item => item.completedSessions > 0 || item.confirmedSets > 0);
  return series.items.slice(Math.min(first < 0 ? series.items.length : first, Math.max(0, series.items.length - 2)));
}

export type PeriodMetric = 'workouts' | 'sets' | 'volume';
export type Bar = { key: string; label: string; value: number | null; text: string };
const short = (value: number) => value >= 10000 ? `${formatNumber(value / 1000)}k` : formatNumber(value);
export function bars(series: StatsSeries, metric: PeriodMetric, unit: LoadUnit): Bar[] {
  return chartItems(series).map(item => {
    const value = metric === 'workouts' ? item.completedSessions : metric === 'sets' ? item.confirmedSets
      : item.volumeKg === null ? null : displayLoad(item.volumeKg, unit);
    return { key: item.start, label: periodLabel(item.start, series.bucket), value, text: value === null ? '—' : short(value) };
  });
}

/* ---------------- records ---------------- */

export type Best = { label: string; previous: string | null };
export type RecordRow = { key: string; exerciseId: string; sessionId: string; date: string; reps: number; weight: Best | null; e1rm: Best | null };

/** One row per set: a set can be both the heaviest and the best estimate. An unchanged rounded value is not shown as "was". */
export function recordRows(items: readonly StatsRecord[], unit: LoadUnit): RecordRow[] {
  const rows = new Map<string, RecordRow>();
  for (const item of items) {
    const kg = item.kind === 'weight' ? item.weightKg : item.e1rmKg;
    if (kg === null) continue;
    const label = loadLabel(kg, unit), was = item.previousKg === null ? null : loadLabel(item.previousKg, unit);
    const row = rows.get(item.setId) ?? { key: item.setId, exerciseId: item.exerciseId, sessionId: item.sessionId, date: item.date,
      reps: item.reps, weight: null, e1rm: null };
    row[item.kind] = { label, previous: was === null ? null : was === label ? '' : was };
    rows.set(item.setId, row);
  }
  return [...rows.values()];
}

/* ---------------- one lift ---------------- */

export type LiftMetric = 'e1rm' | 'heaviest' | 'volume' | 'reps';
export const LIFT_METRIC_NAMES: Record<LiftMetric, string> = {
  e1rm: 'Estimated 1-rep max', heaviest: 'Heaviest', volume: 'Volume', reps: 'Most reps',
};
/** A movement logged only with body weight has no load to chart, so its reps are charted instead of zeros. */
export function liftMetrics(series: ExerciseSeries): LiftMetric[] {
  const some = (read: (point: ExerciseSeries['items'][number]) => number | null) => series.items.some(point => (read(point) ?? 0) > 0);
  const metrics: LiftMetric[] = [];
  if (some(point => point.e1rmKg)) metrics.push('e1rm');
  if (some(point => point.topWeightKg)) metrics.push('heaviest');
  if (some(point => point.volumeKg)) metrics.push('volume');
  return metrics.length ? metrics : some(point => point.topReps) ? ['reps'] : [];
}
export type LiftPoint = { key: string; date: string; value: number; text: string; record: boolean };
export function liftPoints(series: ExerciseSeries, metric: LiftMetric, unit: LoadUnit): LiftPoint[] {
  return series.items.flatMap(point => {
    const raw = metric === 'e1rm' ? point.e1rmKg : metric === 'heaviest' ? point.topWeightKg : metric === 'volume' ? point.volumeKg : point.topReps;
    if (raw === null) return [];
    const value = metric === 'reps' ? raw : displayLoad(raw, unit);
    return [{ key: point.sessionId, date: dayLabel(point.date), value, text: metric === 'reps' ? plural(raw, 'rep', 'reps') : loadLabel(raw, unit),
      record: metric === 'e1rm' ? point.isE1rmRecord : metric === 'heaviest' && point.isWeightRecord }];
  });
}

/* ---------------- movement groups ---------------- */

export function groupStatus(item: MovementGroupWeek['items'][number], range: MovementGroupWeek['typicalRange']): string {
  return item.status === 'below' ? `${range.min - item.confirmedSets} below typical`
    : item.status === 'above' ? `${item.confirmedSets - range.max} above typical` : 'Typical range';
}
/** Shared scale: the band never touches the right edge, and no bar is cut off. */
export const groupScale = (week: MovementGroupWeek) =>
  Math.max(week.typicalRange.max * 1.25, ...week.items.map(item => item.confirmedSets));
