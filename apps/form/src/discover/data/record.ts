import { useMemo } from 'react';
import { civil } from '../../journeys/dates';
import type { Finished, Live, PlannedSet, PlannedWorkout } from '../contract';
import { useHost } from '../nav';
import { samplePast } from './past';

const before = samplePast();
/** Everything finished: today's sessions first, then the made-up half year before. */
export function usePast(): Finished[] {
  const { finished } = useHost();
  return useMemo(() => [...finished, ...before], [finished]);
}
export const liveFor = (plan: PlannedWorkout): Live => ({ workoutId: plan.id, at: 0, done: {}, startedAt: Date.now() });
export const setsDone = (live: Live) => Object.values(live.done).reduce((sum, sets) => sum + sets.length, 0);
export const setsPlanned = (plan: PlannedWorkout) => plan.moves.reduce((sum, move) => sum + move.sets.length, 0);
const lifted = (sets: PlannedSet[]) => sets.reduce((sum, set) => sum + (set.reps ?? 0) * (set.load ?? 0), 0);
/** What the finished sets add up to. Minutes are never less than one. */
export function sumUp(plan: PlannedWorkout, live: Live, now = Date.now()): Finished {
  const minutes = Math.max(1, Math.round((now - live.startedAt) / 60000));
  return { id: 'live-' + live.startedAt, date: civil(now), name: plan.name, minutes, weight: Math.round(Object.values(live.done).reduce((sum, sets) => sum + lifted(sets), 0)),
    moves: plan.moves.filter(move => live.done[move.key]?.length).map(move => move.id), snack: minutes < 10 };
}
