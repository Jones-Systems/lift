import { useMemo } from 'react';
import { civil } from '../../journeys/dates';
import type { Finished, Host, Live, PlannedMove, PlannedSet, PlannedWorkout } from '../contract';
import { useHost } from '../nav';
import { movementById } from './movements';
import { samplePast } from './past';

const before = samplePast();
/** Everything finished: today's sessions first, then the made-up half year before. */
export function usePast(): Finished[] {
  const { finished } = useHost();
  return useMemo(() => [...finished, ...before], [finished]);
}
/** The finished session of a plan, on whichever day it was done. */
export const sessionOf = (past: Finished[], plan?: PlannedWorkout) => plan && (past.find(row => row.workoutId === plan.id && !row.left) ?? past.find(row => row.workoutId === plan.id));
/** Sets already done of a movement, in the workout under way or in one that stopped early and can still be carried on. */
export const doneIn = (state: Pick<Host, 'live' | 'finished'>, workoutId: string, key: string) =>
  (state.live?.workoutId === workoutId ? state.live : state.finished.find(row => row.workoutId === workoutId && row.left)?.left)?.done[key] ?? [];
export const liveFor = (plan: PlannedWorkout): Live => ({ workoutId: plan.id, at: 0, done: {}, startedAt: Date.now() });
export const setsDone = (live: Live) => Object.values(live.done).reduce((sum, sets) => sum + sets.length, 0);
/** Time under way, without the pauses. */
export const spent = (live: Live, now: number) => Math.max(0, (live.pausedAt ?? now) - live.startedAt);
export const allDone = (plan: PlannedWorkout, live: Live) => plan.moves.every(move => (live.done[move.key]?.length ?? 0) >= move.sets.length);
export const setsPlanned = (plan: PlannedWorkout) => plan.moves.reduce((sum, move) => sum + move.sets.length, 0);
/** About how long a plan takes: four seconds a repeat, the rests, and half a minute to set up. */
export function minutesFor(moves: PlannedMove[], rest: number) {
  const seconds = moves.reduce((sum, move) => sum + 30 + move.sets.reduce((all, set) =>
    all + (set.seconds ?? (set.reps ?? 0) * 4) * (movementById[move.id]?.perSide ? 2 : 1) + rest, 0), 0);
  return Math.round(seconds / 60);
}
/** Everything held and moved: a weight in each hand counts twice, and so does a movement done on each side. */
const lifted = (id: string, sets: PlannedSet[]) => {
  const item = movementById[id];
  const times = (item?.perSide ? 2 : 1) * (item?.loadLabel.startsWith('Each') ? 2 : 1);
  return sets.reduce((sum, set) => sum + (set.reps ?? 0) * (set.load ?? 0) * times, 0);
};
/** What the finished sets add up to. Minutes are never less than one. */
export function sumUp(plan: PlannedWorkout, live: Live, now = Date.now()): Finished {
  const minutes = Math.max(1, Math.round(spent(live, now) / 60000));
  return { id: 'live-' + live.startedAt, date: civil(now), name: plan.name, minutes, weight: Math.round(plan.moves.reduce((sum, move) => sum + lifted(move.id, live.done[move.key] ?? []), 0)),
    moves: plan.moves.filter(move => live.done[move.key]?.length).map(move => move.id), snack: plan.minutes < 10,
    workoutId: plan.id, sets: setsDone(live), of: setsPlanned(plan), left: allDone(plan, live) ? undefined : { ...live, pausedAt: live.pausedAt ?? now } };
}
