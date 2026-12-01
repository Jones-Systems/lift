export { createTrainingStatsRoutes, type TrainingStatsRouteBindings } from './routes.js';
export { createTrainingStatsService, weeklyStreak, detectRecords, weekStart, bucketStart,
  type TrainingStatsOptions, type TrainingStatsService, type StreakCompletion, type StreakCredits } from './service.js';
export { createMovementGroupStats } from './groups.js';
export { E1RM_FORMULA, E1RM_MAX_REPS, epley, brzycki, estimateOneRepMax } from './e1rm.js';
export { MOVEMENT_GROUPS, MOVEMENT_GROUP_BASIS, PATTERN_GROUPS, TYPICAL_WEEKLY_SETS, movementPatternOf } from './movement-groups.js';
export type * from './schemas.js';
