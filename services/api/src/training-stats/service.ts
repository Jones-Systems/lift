import type { Sqlite } from '../storage.js';
import { DomainError } from '../errors.js';
import { addCalendarDays, assertCivilDate, isoWeekday } from '../activity/calendar.js';
import { e1rmBasis, estimateOneRepMax, roundKg } from './e1rm.js';
import type {
  BucketMetrics, ExerciseSeriesPoint, ExerciseSeriesResponse, RecordEvent, RecordsResponse, SeriesItem, SeriesResponse,
  StatsBucket, StatsCoverage, Streak,
} from './schemas.js';

// Read-only aggregation over `performed_sets`, `session_occurrences` and `workout_sessions`. Only
// `confirmed` sets count; draft and voided sets never do. Confirmed sets in an active session count,
// as in `GET /v1/stats`. The account's confirmed sets are read once per request through the existing
// `confirmed_sets(account_id,status,session_id)` index; no migration or new index is required.
//
// Dates: a set is dated by when it was logged (`created_at`); a finished workout by `completed_at`;
// an exercise-series point by its session's `started_at`. Each becomes a civil date in the requested
// IANA zone, so a daylight-saving change never moves an instant into another bucket. Weeks run Monday
// to Sunday.
//
// Load: legacy sets carry `weight_kg`. Source-prescription sets have no `weight_kg`, so they add to
// set and repetition counts while load figures become null and a `coverage` block reports the split,
// matching `GET /v1/stats`.

export type ConfirmedSet = {
  setId: string; sessionId: string; createdAt: string; exerciseId: string;
  reps: number | null; weightKg: number | null; source: boolean; practice: boolean;
  startedAt: string; sessionStatus: 'active' | 'completed';
};
type SessionRow = { id: string; status: 'active' | 'completed'; startedAt: string; completedAt: string | null };

/**
 * Streak inputs. A week counts when it holds at least one finished workout, judged by the date it was
 * actually finished, so the plan it came from and any schedule change are irrelevant: a moved,
 * swapped or shifted session that is finished on its new day still counts, and a skipped plan day
 * counts against nothing. `StreakCredits` lets the schedule module also credit the week a moved
 * session was originally planned in (see `TrainingStatsOptions.streakCredits`).
 */
export type StreakCompletion = { date: string };
/** Extra civil dates to credit, such as each resolved schedule day's `movedFrom` when it is `done`. */
export type StreakCredits = (accountId: string, zone: string) => readonly string[];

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
 * Consecutive weeks ending this week or last week that contain a completion or credit. The current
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

class Totals {
  confirmedSets = 0; repetitionSets = 0; repetitions = 0; loadSets = 0; volume = 0; sourceSets = 0; practiceSets = 0;
  add(set: ConfirmedSet): void {
    this.confirmedSets++;
    if (set.source) this.sourceSets++;
    if (set.practice) this.practiceSets++;
    if (set.reps !== null) { this.repetitionSets++; this.repetitions += set.reps; }
    if (set.weightKg !== null && set.reps !== null) { this.loadSets++; this.volume += set.reps * set.weightKg; }
  }
  coverage(): StatsCoverage { return { repetitionSets: this.repetitionSets, loadSets: this.loadSets, practiceSets: this.practiceSets }; }
  present(): BucketMetrics {
    return { confirmedSets: this.confirmedSets,
      repetitions: this.repetitionSets === this.confirmedSets ? this.repetitions : null,
      volumeKg: this.loadSets === this.confirmedSets ? roundKg(this.volume) : null,
      ...(this.sourceSets > 0 ? { coverage: this.coverage() } : {}) };
  }
}

export function readConfirmedSets(db: Sqlite, accountId: string, exerciseId?: string): ConfirmedSet[] {
  const source = (db.prepare('PRAGMA table_info(performed_sets)').all() as { name: string }[]).some(column => column.name === 'performance');
  const reps = source ? "CASE WHEN s.performance IS NULL THEN s.reps WHEN json_extract(s.performance,'$.kind')='repetitions' THEN json_extract(s.performance,'$.reps') END" : 's.reps';
  const rows = db.prepare(`SELECT s.id AS setId,s.session_id AS sessionId,s.created_at AS createdAt,o.exercise_id AS exerciseId,
      ${reps} AS reps,s.weight_kg AS weightKg,${source ? 's.performance IS NOT NULL' : '0'} AS source,
      ${source ? "coalesce(json_extract(s.performance,'$.kind')='controlled-practice',0)" : '0'} AS practice,
      w.started_at AS startedAt,w.status AS sessionStatus
    FROM performed_sets s
    JOIN session_occurrences o ON o.account_id=s.account_id AND o.session_id=s.session_id AND o.id=s.occurrence_id
    JOIN workout_sessions w ON w.account_id=s.account_id AND w.id=s.session_id
    WHERE s.account_id=? AND s.status='confirmed' AND (? IS NULL OR o.exercise_id=?)
    ORDER BY s.created_at,s.id`).all(accountId, exerciseId ?? null, exerciseId ?? null) as (Omit<ConfirmedSet, 'source' | 'practice'> & { source: number; practice: number })[];
  return rows.map(row => ({ ...row, source: !!row.source, practice: !!row.practice }));
}
function readSessions(db: Sqlite, accountId: string): SessionRow[] {
  return db.prepare('SELECT id,status,started_at AS startedAt,completed_at AS completedAt FROM workout_sessions WHERE account_id=? ORDER BY started_at,id')
    .all(accountId) as SessionRow[];
}

/** Records in logged order, so a later lighter set is never a record. The first loaded set of a movement sets its baseline record (`previousKg: null`). */
export function detectRecords(sets: readonly ConfirmedSet[], date: (instant: string) => string): RecordEvent[] {
  const best = new Map<string, { weight: number | null; e1rm: number | null }>(), events: RecordEvent[] = [];
  for (const set of sets) {
    if (set.weightKg === null || set.reps === null || set.weightKg <= 0) continue;
    const state = best.get(set.exerciseId) ?? { weight: null, e1rm: null }; best.set(set.exerciseId, state);
    const e1rmKg = estimateOneRepMax(set.weightKg, set.reps), base = { exerciseId: set.exerciseId, date: date(set.createdAt),
      sessionId: set.sessionId, setId: set.setId, weightKg: set.weightKg, reps: set.reps, e1rmKg };
    if (state.weight === null || set.weightKg > state.weight) { events.push({ ...base, kind: 'weight', previousKg: state.weight }); state.weight = set.weightKg; }
    if (e1rmKg !== null && (state.e1rm === null || e1rmKg > state.e1rm)) { events.push({ ...base, kind: 'e1rm', previousKg: state.e1rm }); state.e1rm = e1rmKg; }
  }
  return events;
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
  /**
   * Integration point for rescheduling (W3-SCHED-API). Returns extra civil dates whose weeks count
   * toward the streak, intended to be the original date (`movedFrom`) of each moved session that was
   * finished, so moving a session across a week boundary cannot leave its original week empty.
   * Omitted (the default), streaks read finished workouts only and never the schedule document.
   */
  streakCredits?: StreakCredits;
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
        const buckets = new Map(starts.map(start => [start, { totals: new Totals(), completedSessions: 0 }]));
        const allTime = new Totals(); let completedSessions = 0;
        for (const set of readConfirmedSets(db, accountId)) {
          allTime.add(set); buckets.get(bucketStart(date(set.createdAt), query.bucket))?.totals.add(set);
        }
        const completions: StreakCompletion[] = [];
        for (const session of readSessions(db, accountId)) {
          if (session.status !== 'completed' || !session.completedAt) continue;
          const finished = date(session.completedAt); completedSessions++; completions.push({ date: finished });
          const bucket = buckets.get(bucketStart(finished, query.bucket)); if (bucket) bucket.completedSessions++;
        }
        for (const credit of options.streakCredits?.(accountId, query.zone) ?? []) completions.push({ date: assertCivilDate(credit) });
        const items: SeriesItem[] = starts.map(start => {
          const bucket = buckets.get(start)!;
          return { start, completedSessions: bucket.completedSessions, ...bucket.totals.present() };
        });
        return { bucket: query.bucket, zone: query.zone, items, streak: weeklyStreak(completions, today),
          allTime: { completedSessions, ...allTime.present() }, units: { load: 'kg', volume: 'kg-repetitions' }, includesActiveConfirmedSets: true };
      });
    },
    records(accountId: string, query: { zone: string; limit: number; before?: string | undefined }): RecordsResponse {
      return read(() => {
        const date = civilDates(query.zone), sets = readConfirmedSets(db, accountId);
        const newest = detectRecords(sets, date).reverse();
        let from = 0;
        if (query.before !== undefined) {
          const cursor = decodeCursor(query.before);
          const index = newest.findIndex(event => event.setId === cursor.setId && event.kind === cursor.kind);
          if (index < 0) throw new DomainError(422, 'invalid_cursor');
          from = index + 1;
        }
        const items = newest.slice(from, from + query.limit), last = items.at(-1);
        const totals = new Totals(); for (const set of sets) totals.add(set);
        return { zone: query.zone, items, nextBefore: from + query.limit < newest.length && last ? encodeCursor({ setId: last.setId, kind: last.kind }) : null,
          e1rm: { ...e1rmBasis }, ...(totals.sourceSets > 0 ? { coverage: totals.coverage() } : {}) };
      });
    },
    exerciseSeries(accountId: string, exerciseId: string, query: { zone: string; limit: number }): ExerciseSeriesResponse {
      return read(() => {
        if (!db.prepare('SELECT 1 FROM exercises WHERE id=?').get(exerciseId)) throw new DomainError(404, 'not_found');
        const date = civilDates(query.zone), sets = readConfirmedSets(db, accountId, exerciseId);
        const recordSessions = new Set(detectRecords(sets, date).map(event => event.sessionId));
        const sessions = new Map<string, { startedAt: string; status: 'active' | 'completed'; sets: ConfirmedSet[] }>();
        for (const set of sets) {
          const entry = sessions.get(set.sessionId) ?? { startedAt: set.startedAt, status: set.sessionStatus, sets: [] };
          entry.sets.push(set); sessions.set(set.sessionId, entry);
        }
        const points: ExerciseSeriesPoint[] = [...sessions.entries()]
          .sort(([a, x], [b, y]) => x.startedAt < y.startedAt ? -1 : x.startedAt > y.startedAt ? 1 : a < b ? -1 : a > b ? 1 : 0)
          .map(([sessionId, entry]) => {
            const totals = new Totals(); let top: ConfirmedSet | null = null, e1rmKg: number | null = null, mostReps: number | null = null;
            for (const set of entry.sets) {
              totals.add(set);
              if (set.reps !== null) mostReps = Math.max(mostReps ?? 0, set.reps);
              if (set.weightKg === null || set.reps === null) continue;
              if (!top || set.weightKg > top.weightKg! || (set.weightKg === top.weightKg && set.reps > top.reps!)) top = set;
              const estimate = estimateOneRepMax(set.weightKg, set.reps);
              if (estimate !== null && set.weightKg > 0) e1rmKg = Math.max(e1rmKg ?? 0, estimate);
            }
            const metrics = totals.present();
            return { date: date(entry.startedAt), sessionId, status: entry.status, confirmedSets: metrics.confirmedSets,
              topWeightKg: top ? top.weightKg : null, topReps: top ? top.reps : mostReps, e1rmKg, volumeKg: metrics.volumeKg,
              isRecord: recordSessions.has(sessionId), ...(metrics.coverage ? { coverage: metrics.coverage } : {}) };
          });
        return { exerciseId, zone: query.zone, items: points.slice(-query.limit), e1rm: { ...e1rmBasis } };
      });
    },
  });
}
export type TrainingStatsService = ReturnType<typeof createTrainingStatsService>;
