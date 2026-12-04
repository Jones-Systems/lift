// Subscribes a component to the shell-owned schedule controller. Without one (a host that mounts the training
// slot without scheduling) the snapshot is a stable `schedule_unsupported` error: Today resolves to its labelled
// fallback and never waits on a controller that does not exist.
import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react';
import type { ScheduleController, ScheduleSnapshot } from './controller';
import { SCHEDULE_UNSUPPORTED } from './today';

const UNSUPPORTED: ScheduleSnapshot = Object.freeze({
  view: Object.freeze({ status: 'error' as const, error: SCHEDULE_UNSUPPORTED }), command: null, busy: false,
});
const noopSubscribe = (): (() => void) => () => undefined;
const unsupported = (): ScheduleSnapshot => UNSUPPORTED;

export function useSchedule(controller: ScheduleController | undefined): ScheduleSnapshot {
  return useSyncExternalStore(controller ? controller.subscribe : noopSubscribe, controller ? controller.snapshot : unsupported);
}

/**
 * Holds an acknowledged change until the sheet that made it has finished dismissing, then shows it. `release` goes to
 * `Sheet.onDismissed`; a timer covers platforms where the modal never reports its dismissal.
 */
export function useReceiptAfterDismiss<T>(show: (receipt: T) => void, fallbackMs = 600) {
  const pending = useRef<T | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef(show);
  latest.current = show;
  const release = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const receipt = pending.current;
    pending.current = null;
    if (receipt !== null) latest.current(receipt);
  }, []);
  const hold = useCallback((receipt: T) => {
    pending.current = receipt;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(release, fallbackMs);
  }, [release, fallbackMs]);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  return { hold, release };
}
