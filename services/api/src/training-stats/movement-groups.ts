// General-fitness product defaults, not an appraised anatomy source or a prescription. The owner can
// change the map or the range here without other code changes. Catalog qualification muscle roles
// (`not_appraised`) are deliberately neither read nor changed.

export const MOVEMENT_GROUP_BASIS = 'movement_pattern_default' as const;

/** Display and heatmap order. Every group is always present in a response, including zeros. */
export const MOVEMENT_GROUPS = ['quads', 'glutes', 'hamstrings', 'chest', 'shoulders', 'triceps', 'back', 'biceps', 'calves'] as const;
export type MovementGroup = typeof MOVEMENT_GROUPS[number];

/** Movement pattern → groups. A confirmed set counts once for each mapped group. */
export const PATTERN_GROUPS: Readonly<Record<string, readonly MovementGroup[]>> = Object.freeze({
  squat: Object.freeze(['quads', 'glutes'] as const),
  press: Object.freeze(['chest', 'shoulders', 'triceps'] as const),
  row: Object.freeze(['back', 'biceps'] as const),
  hinge: Object.freeze(['hamstrings', 'glutes', 'back'] as const),
  calf: Object.freeze(['calves'] as const),
});

/** Typical weekly working sets per group, shown as "typical range". */
export const TYPICAL_WEEKLY_SETS = Object.freeze({ min: 10, max: 20 });
export type WeeklySetRange = Readonly<{ min: number; max: number }>;

export function assertWeeklySetRange(range: WeeklySetRange): WeeklySetRange {
  if (!Number.isSafeInteger(range.min) || !Number.isSafeInteger(range.max) || range.min < 0 || range.max < 1 || range.min > range.max || range.max > 100)
    throw new Error('Weekly set range must be whole sets with 0 ≤ min ≤ max ≤ 100');
  return Object.freeze({ min: range.min, max: range.max });
}

/**
 * The catalog's movement pattern. An explicit `movementPattern` wins; the public seed records its
 * pattern as `provenance.sourceItemId`. Anything not in PATTERN_GROUPS is reported as unmapped.
 */
export function movementPatternOf(exercise: unknown): string | null {
  if (!exercise || typeof exercise !== 'object') return null;
  const value = exercise as { movementPattern?: unknown; provenance?: { sourceItemId?: unknown } };
  const pattern = typeof value.movementPattern === 'string' ? value.movementPattern
    : typeof value.provenance?.sourceItemId === 'string' ? value.provenance.sourceItemId : null;
  return pattern !== null && Object.hasOwn(PATTERN_GROUPS, pattern) ? pattern : null;
}
