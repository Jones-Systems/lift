// Live camera sessions: frames (and bar points) arrive one at a time. The bar is filtered as it comes
// with the same Kalman step the offline smoother uses, reps are counted on what has arrived so far,
// and finish() runs the full offline analysis on the session so live and post-set results agree.
import { createBarTracker } from './barPath';
import { analyzeLiftSet, findReps, type LiftSetInput } from './liftReview';
import type { BarTrackPoint, LiftSetAnalysis, PoseFrame, SmoothedBarPoint } from './types';

export type LiveUpdate = { bar: SmoothedBarPoint | null; reps: number };

export function createLiveLiftSession(options: Omit<LiftSetInput, 'frames' | 'bar'>) {
  const frames: PoseFrame[] = [];
  const bar: BarTrackPoint[] = [];
  let tracker: ReturnType<typeof createBarTracker> | null = null;
  return {
    /** Add the next frame (frames out of time order are ignored). Recounts reps over the session so far. */
    push(frame: PoseFrame, barPoint?: BarTrackPoint | null): LiveUpdate {
      if (frames.length && frame.t <= frames[frames.length - 1]!.t) return { bar: null, reps: 0 };
      frames.push(frame);
      let smoothed: SmoothedBarPoint | null = null;
      if (barPoint) {
        tracker ??= createBarTracker({ aspectRatio: frame.aspectRatio });
        bar.push(barPoint);
        smoothed = tracker.push(barPoint);
      }
      const reps = findReps(frames, options.exercise, { bar: tracker ? tracker.points() : null });
      return { bar: smoothed, reps: reps?.length ?? 0 };
    },
    /** The full analysis of everything pushed so far. */
    finish(): LiftSetAnalysis {
      return analyzeLiftSet({ ...options, frames, bar: bar.length ? bar : null, protocol: { ...options.protocol, mode: 'live' } });
    },
  };
}
