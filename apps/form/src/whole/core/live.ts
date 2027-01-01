// Starting, leaving and finishing a workout, the same from every screen that can do it.
import { useCallback } from 'react';
import { beginWorkout, doneMoves, finishWorkout, stopWorkout } from './facts';
import { useForm } from './store';
import type { Workout } from './types';

export function useWorkout() {
  const { s, set, go, home, say } = useForm();
  /** Straight in. With a workout already open, back to that one. */
  const start = useCallback((w?: Pick<Workout, 'name' | 'moves'> & { id: string | null; snack?: boolean }) => {
    if (w && !s.live) set((facts) => beginWorkout(facts, w, Date.now()));
    go('workout');
  }, [s.live, set, go]);
  /** Saves what was logged and shows the finish. With nothing logged there is nothing to save. */
  const finish = useCallback(() => {
    if (!s.live || !doneMoves(s.live).length) { set(stopWorkout); home('today'); say('Nothing was logged, so nothing was saved.'); return; }
    set((facts) => finishWorkout(facts, Date.now())); go('finish');
  }, [s.live, set, home, say, go]);
  return { live: s.live, start, finish };
}
