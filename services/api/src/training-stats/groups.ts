import { CUSTOM_EXERCISE_REF_ID } from '../custom-exercises/schemas.js';
import { isCustomId } from '../custom-exercises/resolution.js';
import { Domain } from '../domain.js';
import { assertAccountActive } from '../lifecycle/guards.js';
import type { Sqlite } from '../storage.js';
import { addCalendarDays } from '../activity/calendar.js';
import { MOVEMENT_GROUPS, MOVEMENT_GROUP_BASIS, PATTERN_GROUPS, TYPICAL_WEEKLY_SETS, assertWeeklySetRange, movementPatternOf,
  type MovementGroup, type WeeklySetRange } from './movement-groups.js';
import { civilDates, countSetsByExercise, instantOf, weekStart } from './service.js';
import type { GroupStatus, GroupsResponse } from './schemas.js';

/**
 * Confirmed sets per movement group for one Monday-to-Sunday week, dated by when each set was performed.
 * A set counts once for each group its movement pattern maps to; a movement with no mapped pattern is
 * reported under `unmapped` with its set count, never dropped.
 */
export function createMovementGroupStats(db: Sqlite, options: { now?: () => number; typicalRange?: WeeklySetRange } = {}) {
  const now = options.now ?? Date.now;
  const domain = new Domain(db);
  const typicalRange = assertWeeklySetRange(options.typicalRange ?? TYPICAL_WEEKLY_SETS);
  return Object.freeze({
    week(accountId: string, query: { zone: string; week?: string | undefined }): GroupsResponse {
      return db.transaction(() => {
        assertAccountActive(db, accountId);
        const week = query.week ?? weekStart(civilDates(query.zone)(now()));
        const patterns = new Map((db.prepare('SELECT id,data FROM exercises WHERE id<>?').all(CUSTOM_EXERCISE_REF_ID) as { id: string; data: string }[])
          .map(row => [row.id, movementPatternOf(JSON.parse(row.data))]));
        const frozen = new Map<string, Map<string, string | null>>();
        const groups = new Map<MovementGroup, number>(MOVEMENT_GROUPS.map(group => [group, 0])), unmapped = new Map<string, number>();
        for (const { sessionId, exerciseId, confirmedSets } of countSetsByExercise(db, accountId, instantOf(week, query.zone), instantOf(addCalendarDays(week, 7), query.zone))) {
          const custom = isCustomId(exerciseId);
          if (custom && !frozen.has(sessionId)) frozen.set(sessionId, new Map(domain.sessionCustomExercises(accountId, sessionId)
            .map(exercise => [exercise.id, movementPatternOf(exercise)])));
          const pattern = (custom ? frozen.get(sessionId) : patterns)?.get(exerciseId);
          if (!pattern) { unmapped.set(exerciseId, (unmapped.get(exerciseId) ?? 0) + confirmedSets); continue; }
          for (const group of PATTERN_GROUPS[pattern]!) groups.set(group, groups.get(group)! + confirmedSets);
        }
        const status = (sets: number): GroupStatus => sets < typicalRange.min ? 'below' : sets > typicalRange.max ? 'above' : 'within';
        return { week, basis: MOVEMENT_GROUP_BASIS, typicalRange: { ...typicalRange },
          items: MOVEMENT_GROUPS.map(group => {
            const confirmedSets = groups.get(group)!;
            return { group, confirmedSets, status: status(confirmedSets), intensity: Math.round(Math.min(1, confirmedSets / typicalRange.max) * 100) / 100 };
          }),
          unmapped: [...unmapped.entries()].sort(([a], [b]) => a < b ? -1 : 1).map(([exerciseId, confirmedSets]) => ({ exerciseId, confirmedSets })) };
      })();
    },
  });
}
