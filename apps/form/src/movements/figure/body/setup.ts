// What stands beside the person, and what their hands do with it, for movements planned outside the library. Other files add their own.
export const walls = new Set(['wall-sit', 'wall-push-up', 'check-shoulders', 'check-ankles-left', 'check-ankles-right', 'check-lean-left', 'check-lean-right']), chairs = new Set(['sit-to-stand', 'single-leg-sit', 'check-chair']), /** A kitchen counter, closed in front. */ counters = new Set<string>();
/** Movements whose hands rest flat: on a wall, or on top of what they lean on. */
export const handsOn = new Map<string, 'wall' | 'floor'>();
