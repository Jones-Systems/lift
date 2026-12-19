// The Try figure's rep driver, as pure frame math: one squat clip per logged rep, a bounded catch-up when taps
// outrun the figure, and a clear "caught up" answer so the frame callback can stop instead of idling. The
// functions are worklets (they run on the UI thread inside the frame callback) and plain functions in tests.
import { CATCH_UP_SPEED, CLIP_HOLD, REP_MS } from './motionLocal';

/** The frame length assumed when the first frame reports no elapsed time. */
export const FRAME_MS = 16;

export type RepFrame = { phase: number; progress: number };

/**
 * One frame of the driver. `phase` counts reps played (2.5 is halfway through the third); `target` is the reps
 * logged. Returns the new phase and the clip progress, or null when the figure is already caught up (nothing to
 * draw, and the callback should stop). Taps more than one rep ahead play at `CATCH_UP_SPEED`; the last rep plays
 * at its own pace. Each rep skips the clip's opening stand hold.
 */
export function advanceRep(phase: number, target: number, elapsedMs: number | null): RepFrame | null {
  'worklet';
  const behind = target - phase;
  if (behind <= 0) return null;
  const speed = behind > 1 ? CATCH_UP_SPEED : 1;
  const next = Math.min(target, phase + ((elapsedMs ?? FRAME_MS) / REP_MS) * speed);
  const fraction = next % 1;
  return { phase: next, progress: fraction === 0 ? 0 : CLIP_HOLD + fraction * (1 - CLIP_HOLD) };
}

/** Whether the frame callback should run: the driver is on, a rep was logged and the figure has not caught up. */
export function repDriverShouldRun(enabled: boolean, target: number, phase: number): boolean {
  'worklet';
  return enabled && target > 0 && phase < target;
}
