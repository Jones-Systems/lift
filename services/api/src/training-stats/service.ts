import { hash, type Sqlite } from '../storage.js';
import { DomainError } from '../errors.js';
import { addCalendarDays, assertCivilDate, firstInstantOnOrAfter, isoWeekday } from '../activity/calendar.js';
import { E1RM_MAX_REPS, e1rmBasis, estimateOneRepMax, roundKg } from './e1rm.js';
import type {
  BestLoad, BucketMetrics, ExerciseSeriesPoint, ExerciseSeriesResponse, RecordEvent, RecordsResponse, SeriesItem, SeriesResponse,
  StatsBucket, StatsCoverage, Streak,
} from './schemas.js';

// Read-only aggregation over `performed_sets`, `session_occurrences` and `workout_sessions`. Only
// `confirmed` sets count; draft and voided sets never do. Confirmed sets in an active session count,
// as in `GET /v1/stats`. SQLite does the totalling, so a long history is never copied into JavaScript.
//
// Bounds: a set is logged while its session is active, so sets in a period belong to sessions that
// started before its end and had not finished before its start. Those sessions are found through
// `workout_history(account_id,started_at)` and their sets through `confirmed_sets(account_id,status,
// session_id)`; no migration or new index is required.
//
// Dates: a set is dated by when it was logged (`created_at`); a finished workout by `completed_at`;
// an exercise-series point by its session's `started_at`, and each best set in it by that set. Periods begin at the first instant of a
// civil date in the requested IANA zone, so a daylight-saving change never moves an instant into another bucket. Weeks run Monday
// to Sunday.
//
// Load: legacy sets carry `weight_kg`. Source-prescription sets have no `weight_kg`, so they add to
// set and repetition counts while load figures become null and a `coverage` block reports the split,
// matching `GET /v1/stats`.

export type ConfirmedSet = {
  setId: string; sessionId: string; createdAt: string; exerciseId: string;
  reps: number | null; weightKg: number | null; source: boolean; practice: boolean;
};

/**
 * Streak inputs. A week counts when it holds at least one finished workout, judged by the date it was
 * actually finished, so the plan it came from and any schedule change are irrelevant: a moved,
 * swapped or shifted session that is finished on its new day still counts, and a skipped plan day
 * counts against nothing. The schedule document is never read here.
 */
export type StreakCompletion = { date: string };

export function weekStart(date: string): string { return addCalendarDays(date, 1 - isoWeekday(date)); }
export function bucketStart(date: string, bucket: StatsBucket): string {
  assertCivilDate(date);
  return bucket === 'week' ? weekStart(date) : bucket === 'month' ? `${date.slice(0, 7)}-01` : `${date.slice(0, 4)}-01-01`;
}
export function previousBucket(start: string, bucket: StatsBucket): string {
  if (bucket === 'week') return addCalendarDays(start, -7);
  const year = Number(start.slice(0, 4)), month = Number(start.slice(5, 7));
  if (bucket === 'year') return `${String(year - 1).padStart(4, '0')}-01-01`;
  return month === 1 ? `${String(year - 1).padStart(4, '0')}-12-01` : `${start.slice(0, 4)}-${String(month - 1).padStart(2, '0')}-01`;
}

/**
 * Consecutive weeks ending this week or last week that contain a completion. The current
 * week adds one when it is active and never breaks the streak before it ends.
 */
export function weeklyStreak(completions: readonly StreakCompletion[], today: string): Streak {
  const weeks = new Set(completions.map(entry => weekStart(entry.date)));
  const current = weekStart(today), activeThisWeek = weeks.has(current);
  let count = 0;
  for (let week = activeThisWeek ? current : addCalendarDays(current, -7); weeks.has(week); week = addCalendarDays(week, -7)) count++;
  return { weeks: count, activeThisWeek };
}

/** Cached per-zone civil-date conversion (the zone is validated by the route first). */
export function civilDates(zone: string): (instant: string | number) => string {
  const formatter = new Intl.DateTimeFormat('en-US-u-ca-iso8601-nu-latn', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' });
  const cache = new Map<string, string>();
  return instant => {
    const at = new Date(instant);
    if (!Number.isFinite(at.getTime())) throw new DomainError(422, 'invalid_activity_instant');
    const key = String(at.getTime()); const known = cache.get(key); if (known) return known;
    const parts = formatter.formatToParts(at), part = (type: string) => parts.find(x => x.type === type)?.value;
    const value = assertCivilDate(`${part('year')}-${part('month')}-${part('day')}`);
    cache.set(key, value); return value;
  };
}

type Metrics = { confirmedSets: number; repetitionSets: number; repetitions: number; loadSets: number; volumeKg: number; sourceSets: number; practiceSets: number };
const noMetrics: Metrics = { confirmedSets: 0, repetitionSets: 0, repetitions: 0, loadSets: 0, volumeKg: 0, sourceSets: 0, practiceSets: 0 };
const coverageOf = (value: Metrics): StatsCoverage => ({ repetitionSets: value.repetitionSets, loadSets: value.loadSets, practiceSets: value.practiceSets });
const present = (value: Metrics): BucketMetrics => ({ confirmedSets: value.confirmedSets,
  repetitions: value.repetitionSets === value.confirmedSets ? value.repetitions : null,
  volumeKg: value.loadSets === value.confirmedSets ? roundKg(value.volumeKg) : null,
  ...(value.sourceSets > 0 ? { coverage: coverageOf(value) } : {}) });

/** SQL for one set `s`. Databases without the source-prescription migration have no `performance` column. */
function setColumns(db: Sqlite) {
  const source = (db.prepare('PRAGMA table_info(performed_sets)').all() as { name: string }[]).some(column => column.name === 'performance');
  const reps = source ? "CASE WHEN s.performance IS NULL THEN s.reps WHEN json_extract(s.performance,'$.kind')='repetitions' THEN json_extract(s.performance,'$.reps') END" : 's.reps';
  const isSource = source ? 's.performance IS NOT NULL' : '0';
  const practice = source ? "coalesce(json_extract(s.performance,'$.kind')='controlled-practice',0)" : '0';
  return { reps, isSource, practice, metrics: `count(*) AS confirmedSets,count(${reps}) AS repetitionSets,coalesce(sum(${reps}),0) AS repetitions,
    count(s.weight_kg*${reps}) AS loadSets,coalesce(sum(s.weight_kg*${reps}),0) AS volumeKg,
    coalesce(sum(${isSource}),0) AS sourceSets,coalesce(sum(${practice}),0) AS practiceSets` };
}
function allMetrics(db: Sqlite, accountId: string): Metrics {
  return db.prepare(`SELECT ${setColumns(db).metrics} FROM performed_sets s WHERE s.account_id=? AND s.status='confirmed'`).get(accountId) as Metrics;
}

/** Sets logged from `@from` up to `@to`, reached through the sessions that were open in that time. `CROSS JOIN` keeps SQLite to that order. */
const setsBetween = `workout_sessions w INDEXED BY workout_history CROSS JOIN performed_sets s ON s.account_id=w.account_id AND s.status='confirmed' AND s.session_id=w.id
  WHERE w.account_id=@accountId AND w.started_at<@to AND (w.completed_at IS NULL OR w.completed_at>=@from) AND s.created_at>=@from AND s.created_at<@to`;

/** The first instant of a civil date in the zone, in the stored timestamp format. */
export const instantOf = (date: string, zone: string): string => new Date(firstInstantOnOrAfter(date, zone)).toISOString();

export function countSetsByExercise(db: Sqlite, accountId: string, from: string, to: string): { exerciseId: string; confirmedSets: number }[] {
  return db.prepare(`SELECT o.exercise_id AS exerciseId,sum(x.n) AS confirmedSets FROM
      (SELECT s.session_id,s.occurrence_id,count(*) AS n FROM ${setsBetween} GROUP BY s.session_id,s.occurrence_id) x
      CROSS JOIN session_occurrences o ON o.account_id=@accountId AND o.session_id=x.session_id AND o.id=x.occurrence_id
    GROUP BY o.exercise_id ORDER BY o.exercise_id`).all({ accountId, from, to }) as { exerciseId: string; confirmedSets: number }[];
}

function readSessionSets(db: Sqlite, accountId: string, exerciseId: string, sessionId: string): ConfirmedSet[] {
  const { reps, isSource, practice } = setColumns(db);
  const rows = db.prepare(`SELECT s.id AS setId,s.session_id AS sessionId,s.created_at AS createdAt,o.exercise_id AS exerciseId,
      ${reps} AS reps,s.weight_kg AS weightKg,${isSource} AS source,${practice} AS practice
    FROM performed_sets s JOIN session_occurrences o ON o.account_id=s.account_id AND o.session_id=s.session_id AND o.id=s.occurrence_id
    WHERE s.account_id=? AND s.status='confirmed' AND s.session_id=? AND o.exercise_id=? ORDER BY s.created_at,s.id`)
    .all(accountId, sessionId, exerciseId) as (Omit<ConfirmedSet, 'source' | 'practice'> & { source: number; practice: number })[];
  return rows.map(row => ({ ...row, source: !!row.source, practice: !!row.practice }));
}
function totalSets(sets: readonly ConfirmedSet[]): Metrics {
  const total = { ...noMetrics };
  for (const set of sets) {
    total.confirmedSets++;
    if (set.source) total.sourceSets++;
    if (set.practice) total.practiceSets++;
    if (set.reps !== null) { total.repetitionSets++; total.repetitions += set.reps; }
    if (set.weightKg !== null && set.reps !== null) { total.loadSets++; total.volumeKg += set.reps * set.weightKg; }
  }
  return total;
}

/**
 * Records, newest first. Each set is compared with every earlier set of its movement in logged order,
 * so a later lighter set is never a record, and the first loaded set is the baseline (`previousKg: null`).
 * Weight and estimated maximum are separate records: a heavier set can lower the estimate.
 */
export function readRecords(db: Sqlite, accountId: string, exerciseId: string | null = null): Omit<RecordEvent & { createdAt: string }, 'date'>[] {
  // The same Epley estimate as `estimateOneRepMax`, so equal lifts compare equal.
  const rounded = (value: string) => `CAST((${value})*100+0.5 AS INTEGER)/100.0`;
  const rows = db.prepare(`WITH loaded AS (SELECT s.id AS setId,s.session_id AS sessionId,s.created_at AS createdAt,o.exercise_id AS exerciseId,s.reps,s.weight_kg AS weightKg,
      CASE WHEN s.reps=1 THEN ${rounded('s.weight_kg')} WHEN s.reps BETWEEN 2 AND ${E1RM_MAX_REPS} THEN ${rounded('s.weight_kg*(1+s.reps/30.0)')} END AS e1rmKg
      FROM performed_sets s CROSS JOIN session_occurrences o ON o.account_id=s.account_id AND o.session_id=s.session_id AND o.id=s.occurrence_id
      WHERE s.account_id=@accountId AND s.status='confirmed' AND s.weight_kg>0 AND s.reps IS NOT NULL AND (@exerciseId IS NULL OR o.exercise_id=@exerciseId)),
    compared AS (SELECT *,max(weightKg) OVER earlier AS weightBefore,max(e1rmKg) OVER earlier AS e1rmBefore FROM loaded
      WINDOW earlier AS (PARTITION BY exerciseId ORDER BY createdAt,setId ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING))
    SELECT * FROM compared WHERE weightBefore IS NULL OR weightKg>weightBefore OR (e1rmKg IS NOT NULL AND (e1rmBefore IS NULL OR e1rmKg>e1rmBefore))
    ORDER BY createdAt DESC,setId DESC`).all({ accountId, exerciseId }) as
    { setId: string; sessionId: string; createdAt: string; exerciseId: string; reps: number; weightKg: number; e1rmKg: number | null; weightBefore: number | null; e1rmBefore: number | null }[];
  return rows.flatMap(({ weightBefore, e1rmBefore, ...set }) => [
    ...(set.e1rmKg !== null && (e1rmBefore === null || set.e1rmKg > e1rmBefore) ? [{ ...set, kind: 'e1rm' as const, previousKg: e1rmBefore }] : []),
    ...(weightBefore === null || set.weightKg > weightBefore ? [{ ...set, kind: 'weight' as const, previousKg: weightBefore }] : []),
  ]);
}

type Cursor = { setId: string; kind: 'weight' | 'e1rm' };
const encodeCursor = (value: Cursor) => Buffer.from(JSON.stringify(value)).toString('base64url');
function decodeCursor(value: string): Cursor {
  try {
    if (!/^[A-Za-z0-9_-]+$/.test(value)) throw new Error();
    const parsed = JSON.parse(Buffer.from(value, 'base64url').toString('utf8')) as Cursor;
    if (!parsed || typeof parsed.setId !== 'string' || !/^[a-zA-Z0-9_-]{1,80}$/.test(parsed.setId) || !['weight', 'e1rm'].includes(parsed.kind)) throw new Error();
    return { setId: parsed.setId, kind: parsed.kind };
  } catch { throw new DomainError(422, 'invalid_cursor'); }
}

export type TrainingStatsOptions = Readonly<{
  /** Clock for "this week"; tests inject a fixed instant. */
  now?: () => number;
}>;

export function createTrainingStatsService(db: Sqlite, options: TrainingStatsOptions = {}) {
  const now = options.now ?? Date.now;
  const read = <T>(effect: () => T): T => db.transaction(effect)();
  return Object.freeze({
    series(accountId: string, query: { bucket: StatsBucket; zone: string; count: number }): SeriesResponse {
      return read(() => {
        const date = civilDates(query.zone), today = date(now());
        const starts: string[] = [bucketStart(today, query.bucket)];
        while (starts.length < query.count) starts.unshift(previousBucket(starts[0]!, query.bucket));
        // Each period runs from its first instant to the next period's; later periods never hold a set.
        const from = starts.map(start => instantOf(start, query.zone)), to = instantOf(addCalendarDays(today, 1), query.zone);
        const bounds = Object.fromEntries(from.map((instant, i) => [`b${i}`, instant]));
        const period = (column: string) => `CASE ${from.map((_, i) => `WHEN ${column}>=@b${i} THEN ${i}`).reverse().join(' ')} END`;
        const metrics = new Map((db.prepare(`SELECT ${period('s.created_at')} AS period,${setColumns(db).metrics} FROM ${setsBetween} GROUP BY period`)
          .all({ ...bounds, accountId, from: from[0], to }) as (Metrics & { period: number })[]).map(row => [row.period, row]));
        const finished = new Map((db.prepare(`SELECT ${period('completed_at')} AS period,count(*) AS sessions FROM workout_sessions
          WHERE account_id=@accountId AND status='completed' AND completed_at>=@from AND completed_at<@to GROUP BY period`)
          .all({ ...bounds, accountId, from: from[0], to }) as { period: number; sessions: number }[]).map(row => [row.period, row.sessions]));
        const items: SeriesItem[] = starts.map((start, i) => ({ start, completedSessions: finished.get(i) ?? 0, ...present(metrics.get(i) ?? noMetrics) }));
        const completions = (db.prepare("SELECT completed_at FROM workout_sessions WHERE account_id=? AND status='completed' AND completed_at IS NOT NULL")
          .pluck().all(accountId) as string[]).map(instant => ({ date: date(instant) }));
        return { bucket: query.bucket, zone: query.zone, items, streak: weeklyStreak(completions, today),
          allTime: { completedSessions: completions.length, ...present(allMetrics(db, accountId)) }, units: { load: 'kg', volume: 'kg-repetitions' }, includesActiveConfirmedSets: true };
      });
    },
    records(accountId: string, query: { zone: string; limit: number; before?: string | undefined }): RecordsResponse {
      return read(() => {
        const date = civilDates(query.zone), newest = readRecords(db, accountId);
        let from = 0;
        if (query.before !== undefined) {
          const cursor = decodeCursor(query.before);
          const index = newest.findIndex(event => event.setId === cursor.setId && event.kind === cursor.kind);
          if (index < 0) throw new DomainError(422, 'invalid_cursor');
          from = index + 1;
        }
        const items = newest.slice(from, from + query.limit).map(({ createdAt, ...event }): RecordEvent => ({ ...event, date: date(createdAt) })), last = items.at(-1);
        const totals = allMetrics(db, accountId);
        return { zone: query.zone, version: hash(newest.map(x => [x.kind, x.setId, x.weightKg, x.reps, x.previousKg].join()).join(';')), items, nextBefore: from + query.limit < newest.length && last ? encodeCursor({ setId: last.setId, kind: last.kind }) : null,
          e1rm: { ...e1rmBasis }, ...(totals.sourceSets > 0 ? { coverage: coverageOf(totals) } : {}) };
      });
    },
    exerciseSeries(accountId: string, exerciseId: string, query: { zone: string; limit: number }): ExerciseSeriesResponse {
      return read(() => {
        if (!db.prepare('SELECT 1 FROM exercises WHERE id=?').get(exerciseId)) throw new DomainError(404, 'not_found');
        const date = civilDates(query.zone), records = readRecords(db, accountId, exerciseId);
        const recordSets = new Set(records.map(event => `${event.kind}:${event.setId}`));
        const best = (set: ConfirmedSet & { weightKg: number; reps: number }, kind: RecordEvent['kind']): BestLoad =>
          ({ setId: set.setId, date: date(set.createdAt), weightKg: set.weightKg, reps: set.reps, isRecord: recordSets.has(`${kind}:${set.setId}`) });
        const sessions = db.prepare(`SELECT w.id,w.status,w.started_at AS startedAt FROM workout_sessions w WHERE w.account_id=? AND EXISTS (
            SELECT 1 FROM session_occurrences o JOIN performed_sets s ON s.account_id=o.account_id AND s.status='confirmed' AND s.session_id=o.session_id AND s.occurrence_id=o.id
            WHERE o.account_id=w.account_id AND o.session_id=w.id AND o.exercise_id=?)
          ORDER BY w.started_at DESC,w.id DESC LIMIT ?`).all(accountId, exerciseId, query.limit) as { id: string; status: 'active' | 'completed'; startedAt: string }[];
        const items = sessions.reverse().map((session): ExerciseSeriesPoint => {
            const sets = readSessionSets(db, accountId, exerciseId, session.id);
            // The first set to reach a value holds it, as in the records list.
            let heaviest: ExerciseSeriesPoint['heaviest'] = null, e1rm: ExerciseSeriesPoint['e1rm'] = null, mostReps: ExerciseSeriesPoint['mostReps'] = null;
            for (const set of sets) {
              const { reps, weightKg } = set, measuredLoad = weightKg !== null && weightKg > 0;
              if (reps === null) continue;
              if (!mostReps || reps > mostReps.reps) mostReps = { setId: set.setId, date: date(set.createdAt), reps, measuredLoad };
              if (!measuredLoad) continue;
              const loaded = { ...set, reps, weightKg }, e1rmKg = estimateOneRepMax(weightKg, reps);
              if (!heaviest || weightKg > heaviest.weightKg) heaviest = best(loaded, 'weight');
              if (e1rmKg !== null && (!e1rm || e1rmKg > e1rm.e1rmKg)) e1rm = { ...best(loaded, 'e1rm'), e1rmKg };
            }
            const metrics = present(totalSets(sets));
            return { date: date(session.startedAt), sessionId: session.id, status: session.status, confirmedSets: metrics.confirmedSets,
              heaviest, e1rm, volumeKg: heaviest ? metrics.volumeKg : null, mostReps, ...(metrics.coverage ? { coverage: metrics.coverage } : {}) };
          });
        return { exerciseId, zone: query.zone, items, e1rm: { ...e1rmBasis } };
      });
    },
  });
}
export type TrainingStatsService = ReturnType<typeof createTrainingStatsService>;
