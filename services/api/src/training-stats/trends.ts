import { progressFavorites } from './favorites.js';
import type { Sqlite } from '../storage.js';
import { createMovementGroupStats } from './groups.js';
import type { WeeklySetRange } from './movement-groups.js';
import type { trendsQuery, TrendsResponse } from './schemas.js';
import { civilDates, createTrainingStatsService } from './service.js';

const EXERCISE_SESSIONS = 12;

/** One clock reading and one read transaction for the whole screen: a set edited meanwhile changes all of it or none of it. */
export function readTrends(db: Sqlite, accountId: string, query: ReturnType<typeof trendsQuery>,
  options: { now?: () => number; typicalRange?: WeeklySetRange } = {}): TrendsResponse {
  const at = (options.now ?? Date.now)(), clock = { ...options, now: () => at }, { zone } = query;
  const stats = createTrainingStatsService(db, clock), groups = createMovementGroupStats(db, clock);
  return db.transaction((): TrendsResponse => {
    const series = stats.series(accountId, query);
    const exercises = stats.exercises(accountId);
    const exerciseId = exercises.find(x => x.exerciseId === query.exercise)?.exerciseId ?? exercises[0]?.exerciseId;
    return { favorites: progressFavorites(db, accountId), zone, today: civilDates(zone)(at), series,
      records: stats.records(accountId, { zone, limit: query.records }), groups: groups.week(accountId, { zone }), exercises,
      exercise: exerciseId === undefined ? null : stats.exerciseSeries(accountId, exerciseId, { zone, limit: EXERCISE_SESSIONS }) };
  })();
}
