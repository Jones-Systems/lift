// The Workout tab: the trailhead until you press Start, then the walk itself, then the view from the top.
import { useDemo } from '../t3t4-core/app';
import { WorkoutLive } from './WorkoutLive';
import { WorkoutSummit } from './WorkoutSummit';
import { WorkoutTrailhead } from './WorkoutTrailhead';

export function Workout() {
  const { session } = useDemo().state;
  if (!session) return <WorkoutTrailhead />;
  return session.phase === 'finished' ? <WorkoutSummit /> : <WorkoutLive />;
}
