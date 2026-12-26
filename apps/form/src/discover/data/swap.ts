import type { Host, PlannedMove } from '../contract';
import { movementById } from './movements';

/** Puts another movement in the same place of a workout, keeping the sets. Returns the undo. */
export function swapMove(host: Host, workoutId: string, key: string, id: string) {
  const old = host.workouts.find(w => w.id === workoutId)?.moves.find(m => m.key === key);
  const next = movementById[id];
  if (!old || !next) return undefined;
  const load = next.gear.includes('dumbbells') ? old.sets[0]?.load ?? 10 : null;
  const move: PlannedMove = { key, id, sets: old.sets.map(set =>
    ({ reps: next.start.seconds ? null : set.reps ?? next.start.reps ?? 8, seconds: next.start.seconds ?? null, load })) };
  return host.swap(workoutId, key, move);
}
