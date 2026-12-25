// The hold timer as plain steps over a clock that never jumps. The screen only draws what this says.
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

export type HoldTimer =
  | { readonly phase: 'idle'; readonly note: 'interrupted' | null }
  | { readonly phase: 'ready'; readonly startsAt: number; readonly seen: number }
  | { readonly phase: 'holding'; readonly startedAt: number; readonly seen: number }
  | { readonly phase: 'done'; readonly seconds: number; readonly ended: 'stopped' | 'limit' | 'interrupted' };

/** A longer silence than this means the phone slept or the app was held up, so the time after it was not watched. */
export const GAP_MS = 3_000;
export const IDLE: HoldTimer = { phase: 'idle', note: null };
const whole = (ms: number) => Math.max(0, Math.floor(ms / 1000));

export const startTimer = (now: number, getReady: number): HoldTimer => ({ phase: 'ready', startsAt: now + getReady * 1000, seen: now });

/** The app left the screen. A countdown is dropped; a hold keeps only the time that was watched. */
export function interruptTimer(timer: HoldTimer, now: number): HoldTimer {
  if (timer.phase === 'ready') return { phase: 'idle', note: 'interrupted' };
  if (timer.phase !== 'holding') return timer;
  const last = now - timer.seen > GAP_MS ? timer.seen : now;
  return { phase: 'done', seconds: whole(last - timer.startedAt), ended: 'interrupted' };
}

/** `stopsAt` null: only the person ends the hold. */
export function tickTimer(timer: HoldTimer, now: number, stopsAt: number | null): HoldTimer {
  if (timer.phase !== 'ready' && timer.phase !== 'holding') return timer;
  if (now - timer.seen > GAP_MS) return interruptTimer(timer, now);
  if (timer.phase === 'ready') return now >= timer.startsAt ? { phase: 'holding', startedAt: timer.startsAt, seen: now } : { ...timer, seen: now };
  return stopsAt !== null && now - timer.startedAt >= stopsAt * 1000 ? { phase: 'done', seconds: stopsAt, ended: 'limit' } : { ...timer, seen: now };
}

/** Stop during the countdown just puts the timer back. Nothing was held, so there is nothing to save. */
export function stopTimer(timer: HoldTimer, now: number, stopsAt: number | null): HoldTimer {
  if (timer.phase === 'ready') return IDLE;
  if (timer.phase !== 'holding') return timer;
  const ticked = tickTimer(timer, now, stopsAt);
  return ticked.phase === 'holding' ? { phase: 'done', seconds: whole(now - timer.startedAt), ended: 'stopped' } : ticked;
}

/** The number on screen: counting down to the start, then up. */
export function shownSeconds(timer: HoldTimer, now: number, stopsAt: number | null): number {
  if (timer.phase === 'ready') return Math.max(1, Math.ceil((timer.startsAt - now) / 1000));
  if (timer.phase === 'holding') return Math.min(stopsAt ?? Infinity, whole(now - timer.startedAt));
  return timer.phase === 'done' ? timer.seconds : 0;
}

export const monotonicNow = (): number => performance.now();
const TICK_MS = 200;

const noteOf = (timer: HoldTimer) => (timer.phase === 'idle' ? timer.note : undefined);

export function useHoldTimer(stopsAt: number | null, now: () => number = monotonicNow) {
  const timer = useRef<HoldTimer>(IDLE);
  const [shown, setShown] = useState<{ timer: HoldTimer; seconds: number }>({ timer: IDLE, seconds: 0 });
  const put = useCallback((next: HoldTimer) => {
    timer.current = next;
    const seconds = shownSeconds(next, now(), stopsAt);
    setShown((old) => (old.seconds === seconds && old.timer.phase === next.phase && noteOf(old.timer) === noteOf(next) && next.phase !== 'done' ? old : { timer: next, seconds }));
  }, [now, stopsAt]);
  const running = shown.timer.phase === 'ready' || shown.timer.phase === 'holding';
  useEffect(() => {
    if (!running) return;
    const tick = setInterval(() => put(tickTimer(timer.current, now(), stopsAt)), TICK_MS);
    const app = AppState.addEventListener('change', (state) => { if (state === 'background') put(interruptTimer(timer.current, now())); });
    return () => { clearInterval(tick); app.remove(); };
  }, [running, put, now, stopsAt]);
  return {
    ...shown,
    start: useCallback((getReady: number) => put(startTimer(now(), getReady)), [put, now]),
    stop: useCallback(() => { put(stopTimer(timer.current, now(), stopsAt)); return timer.current; }, [put, now, stopsAt]),
    reset: useCallback(() => put(IDLE), [put]),
  };
}
