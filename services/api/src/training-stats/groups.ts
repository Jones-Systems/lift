import type { Sqlite } from '../storage.js';
import { addCalendarDays } from '../activity/calendar.js';
import { MOVEMENT_GROUPS, MOVEMENT_GROUP_BASIS, PATTERN_GROUPS, TYPICAL_WEEKLY_SETS, assertWeeklySetRange, movementPatternOf,
  type MovementGroup, type WeeklySetRange } from './movement-groups.js';
import { civilDates, readConfirmedSets, weekStart } from './service.js';
import type { GroupStatus, GroupsResponse } from './schemas.js';

/**
 * Confirmed sets per movement group for one Monday-to-Sunday week, dated by when each set was logged.
 * A set counts once for each group its movement pattern maps to; a movement with no mapped pattern is
 * reported under `unmapped` with its set count, never dropped.
 */
export function createMovementGroupStats(db: Sqlite, options: { now?: () => number; typicalRange?: WeeklySetRange } = {}) {
  const now = options.now ?? Date.now;
  const typicalRange = assertWeeklySetRange(options.typicalRange ?? TYPICAL_WEEKLY_SETS);
  return Object.freeze({
    week(accountId: string, query: { zone: string; week?: string | undefined }): GroupsResponse {
      return db.transaction(() => {
        const date = civilDates(query.zone), week = query.week ?? weekStart(date(now())), end = addCalendarDays(week, 6);
        const patterns = new Map((db.prepare('SELECT id,data FROM exercises').all() as { id: string; data: string }[])
          .map(row => [row.id, movementPatternOf(JSON.parse(row.data))]));
        const groups = new Map<MovementGroup, number>(MOVEMENT_GROUPS.map(group => [group, 0])), unmapped = new Map<string, number>();
        for (const set of readConfirmedSets(db, accountId)) {
          const day = date(set.createdAt); if (day < week || day > end) continue;
          const pattern = patterns.get(set.exerciseId) ?? null;
          if (pattern === null) { unmapped.set(set.exerciseId, (unmapped.get(set.exerciseId) ?? 0) + 1); continue; }
          for (const group of PATTERN_GROUPS[pattern]!) groups.set(group, groups.get(group)! + 1);
        }
        const status = (sets: number): GroupStatus => sets < typicalRange.min ? 'below' : sets > typicalRange.max ? 'above' : 'within';
        return { week, zone: query.zone, basis: MOVEMENT_GROUP_BASIS, typicalRange: { ...typicalRange },
          items: MOVEMENT_GROUPS.map(group => {
            const confirmedSets = groups.get(group)!;
            return { group, confirmedSets, status: status(confirmedSets), intensity: Math.round(Math.min(1, confirmedSets / typicalRange.max) * 100) / 100 };
          }),
          unmapped: [...unmapped.entries()].sort(([a], [b]) => a < b ? -1 : 1).map(([exerciseId, confirmedSets]) => ({ exerciseId, confirmedSets })) };
      })();
    },
  });
}
