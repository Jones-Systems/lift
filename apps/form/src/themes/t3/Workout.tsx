// The Workout tab: ready, under way, or finished. Opening it never starts anything.
import { useDemo } from '../t3t4-core/app';
import { FinishView } from './WorkoutFinish';
import { LiveView } from './WorkoutLive';
import { ReadyView } from './WorkoutReady';

export function Workout() {
  const { session } = useDemo().state;
  if (!session) return <ReadyView />;
  return session.phase === 'finished' ? <FinishView session={session} /> : <LiveView session={session} />;
}
