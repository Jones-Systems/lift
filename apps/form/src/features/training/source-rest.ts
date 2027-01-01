export type SourceRest = Readonly<{
  occurrenceId: string;
  /** The total for this rest. After a ±15 s adjustment it is the adjusted total, never less than the time left. */
  durationSeconds: number;
  remainingMs: number;
  status: 'running' | 'paused' | 'finished';
}>;

export type RestTiming = {
  now: () => number;
  wallNow: () => number;
  subscribe: (tick: () => void) => () => void;
};

export const monotonicRestTiming: RestTiming = {
  now: () => globalThis.performance?.now() ?? NaN,
  wallNow: () => Date.now(),
  subscribe: tick => {
    const interval = setInterval(tick, 250);
    return () => clearInterval(interval);
  },
};

type Occurrence = { id: string; target: { native: { rest_seconds: number } } };

const MAX_REST_SECONDS = 10800;
const MAX_REST_MS = MAX_REST_SECONDS * 1000;
const MAX_ADJUST_SECONDS = 600;
const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n));

/** Source rest: the duration comes from the occurrence's native `rest_seconds`, matched exactly once. */
export function createSourceRest(occurrences: readonly Occurrence[], isCurrent: () => boolean,
  changed: () => void, timing: RestTiming = monotonicRestTiming) {
  const targets = occurrences.map(item => ({ id: item.id, seconds: item.target?.native?.rest_seconds }));
  return createRestController(id => {
    const matches = targets.filter(item => item.id === id);
    return matches.length === 1 ? matches[0].seconds : undefined;
  }, isCurrent, changed, timing);
}

/**
 * Rest controller over any duration source. `restFor` returns the seconds for an occurrence, or undefined to
 * refuse the start. One generation fence and one subscription serve every state; `adjust` moves the deadline
 * by whole seconds without ever resubscribing a running timer.
 */
export function createRestController(restFor: (occurrenceId: string) => number | undefined, isCurrent: () => boolean,
  changed: () => void, timing: RestTiming = monotonicRestTiming) {
  let value: SourceRest | null = null, endsAt = 0, lastNow = -Infinity, lastWall = -Infinity;
  let unsubscribe: (() => void) | null = null, generation = 0, disposed = false;
  const stop = () => { generation++; const cleanup = unsubscribe; unsubscribe = null; cleanup?.(); };
  const dispose = () => { disposed = true; stop(); value = null; };
  const current = () => {
    if (disposed) return false;
    if (!isCurrent()) { dispose(); return false; }
    return true;
  };
  const now = () => {
    let next: number, wall: number;
    try { next = timing.now(); wall = timing.wallNow(); } catch { return null; }
    if (!Number.isFinite(next) || next < 0 || next < lastNow
      || !Number.isFinite(wall) || wall < 0 || wall < lastWall) return null;
    lastNow = next; lastWall = wall;
    return wall;
  };
  const publish = (next: SourceRest | null) => { value = next; changed(); };
  const tick = () => {
    if (!current() || value?.status !== 'running') return;
    const time = now();
    if (time === null) { stop(); publish(null); return; }
    const left = Math.max(0, endsAt - time);
    if (!left) stop();
    if (left !== value.remainingMs) publish(Object.freeze({ ...value, remainingMs: left, status: left ? 'running' : 'finished' }));
  };
  const listen = () => {
    const subscribedGeneration = generation;
    unsubscribe = timing.subscribe(() => { if (subscribedGeneration === generation) tick(); });
  };
  const start = (occurrenceId: string): boolean => {
    if (!current() || typeof occurrenceId !== 'string' || !occurrenceId) return false;
    const duration = restFor(occurrenceId);
    if (typeof duration !== 'number' || !Number.isSafeInteger(duration) || duration < 0 || duration > MAX_REST_SECONDS) return false;
    const time = now(); if (time === null) return false;
    stop(); const remaining = duration * 1000; endsAt = time + remaining;
    publish(Object.freeze({ occurrenceId, durationSeconds: duration, remainingMs: remaining, status: remaining ? 'running' : 'finished' }));
    if (remaining) listen();
    return true;
  };
  const pause = (): boolean => {
    if (!current() || value?.status !== 'running') return false;
    tick();
    if (value?.status !== 'running') return false;
    stop(); publish(Object.freeze({ ...value, status: 'paused' }));
    return true;
  };
  const resume = (): boolean => {
    if (!current() || value?.status !== 'paused') return false;
    const time = now(); if (time === null) return false;
    endsAt = time + value.remainingMs;
    publish(Object.freeze({ ...value, status: 'running' })); listen();
    return true;
  };
  const dismiss = (): boolean => {
    if (!current()) return false;
    stop(); publish(null); return true;
  };
  /** The adjusted total never reads shorter than the time left, and stays inside the rest bounds. */
  const adjustedTotal = (total: number, delta: number, remainingMs: number) =>
    clamp(Math.max(total + delta, Math.ceil(remainingMs / 1000)), 1, MAX_REST_SECONDS);
  /** Moves the rest by a whole number of seconds (0 < |delta| ≤ 600). Returns false when nothing could change. */
  const adjust = (deltaSeconds: number): boolean => {
    if (!current() || !value) return false;
    if (!Number.isSafeInteger(deltaSeconds) || deltaSeconds === 0 || Math.abs(deltaSeconds) > MAX_ADJUST_SECONDS) return false;
    const deltaMs = deltaSeconds * 1000;
    if (value.status === 'running') {
      tick();
      if (value?.status !== 'running') return false;
      const time = now(); if (time === null) return false;
      const remaining = clamp(Math.max(0, endsAt - time) + deltaMs, 0, MAX_REST_MS);
      endsAt = time + remaining;
      if (remaining === 0) { stop(); publish(Object.freeze({ ...value, remainingMs: 0, status: 'finished' })); return true; }
      publish(Object.freeze({ ...value, remainingMs: remaining, status: 'running',
        durationSeconds: adjustedTotal(value.durationSeconds, deltaSeconds, remaining) }));
      return true;
    }
    if (value.status === 'paused') {
      const remaining = clamp(value.remainingMs + deltaMs, 0, MAX_REST_MS);
      if (remaining === 0) { publish(Object.freeze({ ...value, remainingMs: 0, status: 'finished' })); return true; }
      publish(Object.freeze({ ...value, remainingMs: remaining,
        durationSeconds: adjustedTotal(value.durationSeconds, deltaSeconds, remaining) }));
      return true;
    }
    // Finished: only adding time restarts it, as a fresh rest of exactly that length.
    if (deltaSeconds < 0) return false;
    const time = now(); if (time === null) return false;
    stop(); endsAt = time + deltaMs;
    publish(Object.freeze({ ...value, remainingMs: deltaMs, durationSeconds: deltaSeconds, status: 'running' }));
    listen();
    return true;
  };
  return { snapshot: () => value, start, pause, resume, dismiss, dispose, adjust };
}
