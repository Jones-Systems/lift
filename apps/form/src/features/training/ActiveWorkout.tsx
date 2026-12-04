// Legacy workout host: wires `useWorkout` to `WorkoutScreen`. Rendered by TrainingHome with `key={openSession.id}`.
import type { Exercise, Stats, WorkoutSession } from '../../api/domain';
import type { HomeSlotContext } from '../contract';
import { useWorkout } from './useWorkout';
import { WorkoutScreen } from './WorkoutScreen';

export function ActiveWorkout({ ctx, initial, exercises, loadUnit, stats, onUnauthenticated, onChanged, onLeave, onCompleted }: {
  ctx: HomeSlotContext; initial: WorkoutSession; exercises: Record<string, Exercise>; loadUnit: 'kg' | 'lb'; stats: Stats | null;
  onUnauthenticated: () => void; onChanged: () => void; onLeave: () => void; onCompleted: (session: WorkoutSession) => void;
  // Lane seam props (declared by Z0, consumed by lane I3, supplied by lane I2). Unread here so default behaviour is unchanged.
  /** I2: workoutShown && !homeCovered. I3 ANDs useAppActive(). Undefined → true (Z0 compatibility only; I2 always passes it). */
  presented?: boolean;
  /** I2: `today-workout:${initial.planId}`. I3: ContinuityTarget around the plan-name line only. */
  continuityId?: string;
  /** I3 reports the dock container height (pt) on layout change; I2 raises the toast offset. */
  onDockHeight?: (height: number) => void;
}) {
  const workout = useWorkout({ resources: ctx.resources, initial, onUnauthenticated, onCompleted, onChanged });
  // Leaving cannot discard a queued command or an unresolved completion key.
  const unresolved = workout.commands.length > 0 || workout.complete?.state.status === 'unknown' || workout.complete?.state.status === 'pending';
  return <WorkoutScreen resources={ctx.resources} appMode={ctx.appMode} workout={workout} exercises={exercises} loadUnit={loadUnit}
    stats={stats} onLeave={unresolved ? () => undefined : onLeave} onOpenCues={(exerciseId) => ctx.openCues(exerciseId, 'Workout')} />;
}
