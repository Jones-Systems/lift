import type { Host, PlannedMove, Prefs } from '../contract';
import { movementById } from './movements';
import { held } from './sample';

/** Pounds to begin a movement with when it is new to someone: light, and lighter still where the arms reach out. */
const starts: Record<string, number> = { 'goblet-squat': 10, 'dumbbell-hinge': 8, 'floor-press': 8, 'supported-row': 10, 'bent-over-row': 8, 'reverse-fly': 3, 'overhead-press': 5,
  'side-raise': 3, 'hammer-curl': 5, 'bicep-curl': 5, 'triceps-kickback': 3, 'overhead-triceps': 5, 'suitcase-carry': 10 };
export const startLoad = (id: string) => movementById[id].gear.includes('dumbbells') ? starts[id] ?? 5 : null;
/** What to say once it is in, with the weight it starts at. */
export const swapped = (id: string, unit: Prefs['unit']) => {
  const load = startLoad(id);
  return `${movementById[id].name} is in instead${load === null ? '' : `, starting at ${held(id, load, unit)}`}`;
};

/** Puts another movement in the same place of a workout, keeping the sets but never the old weight. Returns the undo. */
export function swapMove(host: Host, workoutId: string, key: string, id: string) {
  const old = host.workouts.find(w => w.id === workoutId)?.moves.find(m => m.key === key);
  const next = movementById[id];
  if (!old || !next) return undefined;
  const load = startLoad(id);
  const move: PlannedMove = { key, id, sets: old.sets.map(set =>
    ({ reps: next.start.seconds ? null : set.reps ?? next.start.reps ?? 8, seconds: next.start.seconds ?? null, load })) };
  return host.swap(workoutId, key, move);
}
