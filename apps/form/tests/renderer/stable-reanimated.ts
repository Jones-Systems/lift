// A stable, observable stand-in for react-native-reanimated, used by suites that need to see where the wheel's
// band is. The shared mock in setup.ts builds a new `useSharedValue` on every render and runs animation
// callbacks before the value is assigned, so a test cannot read an offset or tell a settled row from a rejected one.
// This one keeps one shared value per hook, applies an animation's destination at once, defers its completion
// callback until the test calls `flushAnimations()` (as the UI thread would), reports `finished: false` when an
// animation is interrupted, re-evaluates animated styles when any shared value changes, and runs reactions.
// Everything it does not override comes from Reanimated's own mock.
/* eslint-disable @typescript-eslint/no-explicit-any */
const React = require('react');
const base = require('react-native-reanimated/mock');

const listeners = new Set<() => void>();
const live = new Set<StableShared>();
const notify = () => { for (const listener of [...listeners]) listener(); };

class StableAnimation {
  constructor(readonly kind: 'timing' | 'decay', readonly spec: any, readonly callback?: (finished?: boolean) => void) {}
}

/** Where a decay at `velocity` (pt/s) comes to rest, clamped like Reanimated's `clamp` option. */
function decayEnd(from: number, spec: any): number {
  const rate = spec.deceleration ?? 0.998;
  const end = from + (spec.velocity * rate) / (1 - rate) / 1000;
  const [low, high] = spec.clamp ?? [-Infinity, Infinity];
  return Math.min(high, Math.max(low, end));
}

class StableShared {
  private current: any;
  pending: { animation: StableAnimation; from: number; to: number } | null = null;
  constructor(initial: any) { this.current = initial; live.add(this); }
  get value() { return this.current; }
  set value(next: any) {
    this.interrupt();
    if (next instanceof StableAnimation) {
      const to = next.kind === 'timing' ? next.spec.to : decayEnd(this.current, next.spec);
      this.pending = { animation: next, from: this.current, to };
      this.current = to;
    } else {
      this.current = next;
    }
    notify();
  }
  get() { return this.current; }
  set(next: any) { this.value = typeof next === 'function' ? next(this.current) : next; }
  /** Stops a running animation where it is; its callback hears `finished: false`. */
  interrupt() {
    const pending = this.pending;
    this.pending = null;
    pending?.animation.callback?.(false);
  }
  finish(): boolean {
    const pending = this.pending;
    if (!pending) return false;
    this.pending = null;
    this.current = pending.to;
    pending.animation.callback?.(true);
    return true;
  }
}

/** Completes every running animation (and any the completion callbacks start), calling the callbacks with `finished: true`. */
export function flushAnimations(): void {
  for (let round = 0; round < 20; round += 1) {
    let any = false;
    for (const shared of [...live]) any = shared.finish() || any;
    notify();
    if (!any) return;
  }
}

/** Puts every running animation `fraction` of the way from where it started to where it is heading (an in-flight look). */
export function animationProgress(fraction: number): void {
  for (const shared of live) {
    if (shared.pending) (shared as any).current = shared.pending.from + (shared.pending.to - shared.pending.from) * fraction;
  }
  notify();
}

export function hasRunningAnimation(): boolean {
  return [...live].some((shared) => shared.pending !== null);
}

export function resetAnimations(): void { live.clear(); listeners.clear(); }

function useSharedValue(initial: any) {
  const ref = React.useRef(null);
  if (ref.current === null) ref.current = new StableShared(initial);
  return ref.current;
}

function useAnimatedStyle(factory: () => unknown) {
  const [, bump] = React.useReducer((n: number) => n + 1, 0);
  const style = factory();
  const last = React.useRef('');
  last.current = JSON.stringify(style);
  const latest = React.useRef(factory);
  latest.current = factory;
  React.useEffect(() => {
    const check = () => { if (JSON.stringify(latest.current()) !== last.current) bump(); };
    listeners.add(check);
    return () => { listeners.delete(check); };
  }, []);
  return style;
}

function useAnimatedReaction(prepare: () => unknown, react: (next: any, previous: any) => void) {
  const latest = React.useRef({ prepare, react });
  latest.current = { prepare, react };
  React.useEffect(() => {
    let previous: { value: unknown } | null = null;
    const run = () => {
      const next = latest.current.prepare();
      if (previous === null || !Object.is(next, previous.value)) {
        const before = previous ? previous.value : null;
        previous = { value: next };
        latest.current.react(next, before);
      }
    };
    run();
    listeners.add(run);
    return () => { listeners.delete(run); };
  }, []);
}

export const stableReanimated = {
  ...base,
  __esModule: true,
  useSharedValue,
  useAnimatedStyle,
  useAnimatedReaction,
  cancelAnimation: (shared: StableShared) => { shared.interrupt(); },
  withTiming: (to: number, config?: unknown, callback?: (finished?: boolean) => void) => new StableAnimation('timing', { to, config }, callback),
  withDecay: (config: unknown, callback?: (finished?: boolean) => void) => new StableAnimation('decay', config, callback),
};
