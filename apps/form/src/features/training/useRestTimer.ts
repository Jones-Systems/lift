// Rest timer for the legacy workout (D3 §4.4, I9). A per-mount controller from ./source-rest drives an external
// store: the RestBar subscribes to ticks, so the workout screen re-renders only when the rest starts, stops or
// changes status, never once a second. Rest is local and in memory; it is never persisted or counted.
import { useEffect, useRef, useState } from 'react';
import { createRestController, monotonicRestTiming, type RestTiming, type SourceRest } from './source-rest';

/** Legacy plans carry no rest field, so every movement rests this long unless the person adjusted it (D-4). */
export const LEGACY_REST_SECONDS = 90;

export type RestStore = { subscribe(listener: () => void): () => void; snapshot(): SourceRest | null };

type View = Readonly<{ status: SourceRest['status'] | null; occurrenceId: string | null }>;
const NONE: View = { status: null, occurrenceId: null };

export function useRestTimer({ enabled, restFor, timing = monotonicRestTiming }: {
  /** Session active and completion not pending or unknown. */
  enabled: boolean;
  restFor: (occurrenceId: string) => number | undefined;
  timing?: RestTiming;
}): {
  store: RestStore;
  /** Re-renders the caller only when the status (or movement) changes, not on ticks. */
  status: SourceRest['status'] | null;
  occurrenceId: string | null;
  /** +1 on every successful start, resume or adjust: the ring restarts its drain on it. */
  epoch: number;
  /** +1 on every successful start only: announcements are keyed on it. */
  runId: number;
  start(occurrenceId: string): boolean;
  pause(): boolean;
  resume(): boolean;
  adjust(deltaSeconds: number): boolean;
  skip(): boolean;
} {
  const alive = useRef(true);
  const enabledRef = useRef(enabled); enabledRef.current = enabled;
  const restForRef = useRef(restFor); restForRef.current = restFor;
  const timingRef = useRef(timing); timingRef.current = timing;
  const controller = useRef<ReturnType<typeof createRestController> | null>(null);
  const listeners = useRef(new Set<() => void>());
  const view = useRef<View>(NONE);
  const [state, setState] = useState<View>(NONE);
  const [epoch, setEpoch] = useState(0);
  const [runId, setRunId] = useState(0);

  const store = useRef<RestStore>({
    subscribe: (listener) => { listeners.current.add(listener); return () => { listeners.current.delete(listener); }; },
    snapshot: () => controller.current?.snapshot() ?? null,
  }).current;

  const publish = () => {
    if (!alive.current) return;
    listeners.current.forEach((listener) => listener());
    const snapshot = controller.current?.snapshot() ?? null;
    const next: View = snapshot ? { status: snapshot.status, occurrenceId: snapshot.occurrenceId } : NONE;
    if (next.status === view.current.status && next.occurrenceId === view.current.occurrenceId) return;
    view.current = next;
    setState(next);
  };

  const teardown = () => {
    if (!controller.current) return;
    controller.current.dispose();
    controller.current = null;
    publish();
  };

  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; controller.current?.dispose(); controller.current = null; };
  }, []);

  // A completion that is pending or unknown (or a finished session) stops the rest at once.
  useEffect(() => { if (!enabled) teardown(); }, [enabled]);

  const ensure = () => {
    if (!enabledRef.current || !alive.current) return null;
    controller.current ??= createRestController(
      (id) => restForRef.current(id), () => alive.current && enabledRef.current, publish, timingRef.current);
    return controller.current;
  };

  const advance = (ok: boolean) => { if (ok) setEpoch((n) => n + 1); return ok; };

  return {
    store, status: state.status, occurrenceId: state.occurrenceId, epoch, runId,
    start: (occurrenceId) => {
      const ok = ensure()?.start(occurrenceId) ?? false;
      if (ok) setRunId((n) => n + 1);
      return advance(ok);
    },
    pause: () => controller.current?.pause() ?? false,
    resume: () => advance(controller.current?.resume() ?? false),
    adjust: (deltaSeconds) => advance(controller.current?.adjust(deltaSeconds) ?? false),
    skip: () => controller.current?.dismiss() ?? false,
  };
}
