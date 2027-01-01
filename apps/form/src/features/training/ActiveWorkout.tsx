// Workout host: wires `useWorkout` to `WorkoutScreen`. Rendered by TrainingHome with `key={openSession.id}`.
import type { Exercise, Stats, WorkoutSession } from '../../api/domain';
import type { HomeSlotContext } from '../contract';
import type { MovementPorts } from '../movement/ports';
import { foregroundRestTiming } from './foregroundRest';
import { useAppActive } from './useAppActive';
import { useSetBeats } from './useSetBeats';
import { useWorkout } from './useWorkout';
import { WorkoutScreen } from './WorkoutScreen';

export function ActiveWorkout({ ctx, initial, exercises, loadUnit, stats, onUnauthenticated, onChanged, onLeave, onCompleted, presented, continuityId, onDockHeight, movement }: {
  ctx: HomeSlotContext; initial: WorkoutSession; exercises: Record<string, Exercise>; loadUnit: 'kg' | 'lb'; stats: Stats | null;
  onUnauthenticated: () => void; onChanged: () => void; onLeave: () => void; onCompleted: (session: WorkoutSession) => void;
  // Lane seam props (declared by Z0, supplied by lane I2).
  /** I2: workoutShown && !homeCovered. ANDed here with the app being active. Undefined → true (Z0 compatibility only; I2 always passes it). */
  presented?: boolean;
  /** I2: `today-workout:${initial.planId}`. Wraps the plan-name line only. */
  continuityId?: string;
  /** Reports the dock container height (pt, footer padding included) on layout change; I2 raises the toast offset. */
  onDockHeight?: (height: number) => void;
  /** Form Check seams, bound by TrainingHome to this account session. Absent means no Check form entry. */
  movement?: MovementPorts | null;
}) {
  const appActive = useAppActive();
  // Haptics, announcements, the figure demo and the rest announcements all run only while the workout is really in view.
  const live = (presented ?? true) && appActive;
  const beats = useSetBeats({ initial, presented: live });
  const workout = useWorkout({
    resources: ctx.resources, initial, onUnauthenticated, onCompleted, onChanged, onAcknowledged: beats.onAcknowledged,
  });
  // Leaving cannot discard a queued command or an unresolved completion key.
  const unresolved = workout.commands.length > 0 || workout.complete?.state.status === 'unknown' || workout.complete?.state.status === 'pending';
  return <WorkoutScreen resources={ctx.resources} appMode={ctx.appMode} workout={workout} exercises={exercises} loadUnit={loadUnit}
    stats={stats} onLeave={unresolved ? () => undefined : onLeave} onOpenCues={(exerciseId) => ctx.openCues(exerciseId, 'Workout')}
    presented={live} beat={beats.beat} restTiming={foregroundRestTiming} continuityId={continuityId} onDockHeight={onDockHeight}
    movement={movement} />;
}
