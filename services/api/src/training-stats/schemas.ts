import { z } from 'zod';
import { DomainError } from '../errors.js';
import { assertTimeZone } from '../activity/calendar.js';
import { resourceId } from '../schemas.js';
import type { MovementGroup } from './movement-groups.js';

export const statsBuckets = ['week', 'month', 'year'] as const;
export type StatsBucket = typeof statsBuckets[number];

type Query = Record<string, string | undefined>;
function parse<T>(schema: z.ZodType<T>, query: Query): T {
  const result = schema.safeParse(query);
  if (!result.success) throw new DomainError(422, 'invalid_request', 'Check the query parameters.', result.error.issues.map(x => ({ path: x.path, message: x.message })));
  return result.data;
}
/** A missing or unknown IANA zone is 422 `invalid_zone`. */
export function statsZone(value: string | undefined): string {
  if (value === undefined || value === '') throw new DomainError(422, 'invalid_zone', 'Supply an IANA time zone.');
  try { return assertTimeZone(value); } catch { throw new DomainError(422, 'invalid_zone', 'Supply an IANA time zone.'); }
}
const count = (min: number, max: number, fallback: number) => z.string().regex(/^\d{1,4}$/).optional()
  .transform(value => value === undefined ? fallback : Number(value)).pipe(z.number().int().min(min).max(max));

export const TRENDS_MAX_RECORDS = 500;
export function trendsQuery(query: Query) {
  const value = parse(z.object({ bucket: z.enum(statsBuckets).default('week'), count: count(1, 104, 6), records: count(1, TRENDS_MAX_RECORDS, 10), exercise: resourceId.optional() }), query);
  return { ...value, zone: statsZone(query.zone) };
}

/** Same shape as `GET /v1/stats`: present only when a source-prescription set contributed. */
export type StatsCoverage = { repetitionSets: number; loadSets: number; practiceSets: number };
export type BucketMetrics = {
  confirmedSets: number; repetitions: number | null; volumeKg: number | null; coverage?: StatsCoverage;
};
export type SeriesItem = BucketMetrics & { start: string; completedSessions: number };
export type Streak = { weeks: number; activeThisWeek: boolean };
export type SeriesResponse = {
  bucket: StatsBucket; items: SeriesItem[]; streak: Streak;
  allTime: BucketMetrics & { completedSessions: number };
  units: { load: 'kg'; volume: 'kg-repetitions' }; includesActiveConfirmedSets: true;
};
export type RecordKind = 'weight' | 'e1rm';
export type RecordEvent = {
  exerciseId: string; date: string; sessionId: string; setId: string; kind: RecordKind;
  weightKg: number; reps: number; e1rmKg: number | null; previousKg: number | null;
};
export type E1rmBasis = { formula: 'epley'; maxReps: number; label: 'estimated' };
export type RecordsResponse = { items: RecordEvent[]; hasMore: boolean; e1rm: E1rmBasis; coverage?: StatsCoverage };
/** The set a figure comes from, with that set's own date: a workout can hold sets from more than one day. */
export type BestSet = { setId: string; date: string; reps: number };
/** `isRecord` is about this set, never about another set in the same workout. */
export type BestLoad = BestSet & { weightKg: number; isRecord: boolean };
export type ExerciseSeriesPoint = {
  date: string; sessionId: string; status: 'active' | 'completed'; confirmedSets: number;
  /** Null without a measured load: body weight alone is not a load of zero. */
  heaviest: BestLoad | null; e1rm: (BestLoad & { e1rmKg: number }) | null; volumeKg: number | null;
  /** Over every set, with or without a measured load. */
  mostReps: (BestSet & { measuredLoad: boolean }) | null; coverage?: StatsCoverage;
};
export type ExerciseSeriesResponse = { exerciseId: string; items: ExerciseSeriesPoint[]; e1rm: E1rmBasis };
export type GroupStatus = 'below' | 'within' | 'above';
export type GroupsResponse = {
  week: string; basis: 'movement_pattern_default'; typicalRange: { min: number; max: number };
  /** Every group in display order; `intensity` = min(1, sets ÷ typicalRange.max) for a heatmap. */
  items: { group: MovementGroup; confirmedSets: number; status: GroupStatus; intensity: number }[];
  unmapped: { exerciseId: string; confirmedSets: number }[];
};
/** Everything the Trends screen shows, read at one moment, so no two figures can disagree. */
export type TrendsResponse = {
  favorites: { revision: number; order: string[] };
  zone: string;
  /** The server's civil date in `zone`; the last item of `series`, the streak and `groups` are about this date. */
  today: string;
  series: SeriesResponse; records: RecordsResponse; groups: GroupsResponse;
  exercises: { exerciseId: string; confirmedSets: number }[];
  /** The requested movement, or the most logged one when it has no confirmed set (any more). Null when nothing is logged. */
  exercise: ExerciseSeriesResponse | null;
};
