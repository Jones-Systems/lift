// A stable, observable stand-in for react-native-reanimated, used by suites that need to see where the wheel's
// band is. The shared mock in setup.ts builds a new `useSharedValue` on every render and runs animation
// callbacks before the value is assigned, so a test cannot read an offset or tell a settled row from a rejected one.
// This one keeps one shared value per hook, applies an animation's destination at once, defers its completion
// callback until the test calls `flushAnimations()` (as the UI thread would), reports `finished: false` when an
// animation is interrupted, re-evaluates animated styles when any shared value changes, and runs reactions.
//
// `playFrames(hz)` is the other way to run animations: it rewinds them and steps them frame by frame at a refresh
// rate with Reanimated's own curves (`withTiming` with the real easing, `withDecay` as `rigidDecay` computes it), so a
// test can see how fast a motion goes and whether it lands where it was told to. Reanimated's mock turns every easing
// into the identity, so this file swaps in the real `Easing`; the model's rest point is never used to stand in for a decay.
// Everything else it does not override comes from Reanimated's own mock.
/* eslint-disable @typescript-eslint/no-explicit-any */
const React = require('react');
const base = require('react-native-reanimated/mock');
const { Easing: realEasing } = require('react-native-reanimated/src/Easing');

const listeners = new Set<() => void>();
const live = new Set<StableShared>();
const notify = () => { for (const listener of [...listeners]) listener(); };

class StableAnimation {
  constructor(readonly kind: 'timing' | 'decay', readonly spec: any, readonly callback?: (finished?: boolean) => void) {}
}

/** One frame of an animation: the value at `now` (ms) and whether the animation has finished. */
type Frame = (now: number) => { value: number; done: boolean };

/** Reanimated 4.5.1 `withTiming`: `from + (to - from) * easing(elapsed / duration)`, 300 ms and ease-in-out quad by default. */
function timingFrames(from: number, spec: any): Frame {
  const config = spec.config ?? {};
  const duration = config.duration ?? 300;
  const given = config.easing;
  const easing: (t: number) => number = typeof given === 'function' ? given
    : given && typeof given.factory === 'function' ? given.factory()
      : realEasing.inOut(realEasing.quad);
  let start: number | null = null;
  return (now) => {
    if (start === null) start = now;
    const elapsed = now - start;
    if (elapsed >= duration) return { value: spec.to, done: true };
    return { value: from + (spec.to - from) * easing(elapsed / duration), done: false };
  };
}

/**
 * Reanimated 4.5.1 `rigidDecay` (animation/decay/rigidDecay.ts), frame for frame: each frame multiplies the *previous*
 * frame's speed by `exp(-(1 - deceleration) * totalElapsed * 0.1)`, so the speed falls faster than `deceleration ** ms`
 * and the distance covered depends on the refresh rate. Native constants: VELOCITY_EPS 1, SLOPE_FACTOR 0.1.
 */
function decayFrames(from: number, config: any): Frame {
  const deceleration = config.deceleration ?? 0.998;
  const factor = config.velocityFactor ?? 1;
  const initial = config.velocity ?? 0;
  let state: { current: number; last: number; start: number; velocity: number } | null = null;
  return (now) => {
    if (state === null) state = { current: from, last: now, start: now, velocity: initial };
    const delta = Math.min(Math.max(now - state.last, 0), 64);
    const velocity = state.velocity * Math.exp(-(1 - deceleration) * (now - state.start) * 0.1);
    state.current += (velocity * factor * delta) / 1000;
    state.velocity = velocity;
    state.last = now;
    if (config.clamp) {
      if (initial < 0 && state.current <= config.clamp[0]) return { value: config.clamp[0], done: true };
      if (initial > 0 && state.current >= config.clamp[1]) return { value: config.clamp[1], done: true };
    }
    return { value: state.current, done: Math.abs(velocity) < 1 };
  };
}

function framesFor(animation: StableAnimation, from: number): Frame {
  return animation.kind === 'timing' ? timingFrames(from, animation.spec) : decayFrames(from, animation.spec);
}

/** Runs `frames` at `hz` until it finishes and returns every value it passed through, the first being `from`. */
function runToEnd(frames: Frame, from: number, hz: number, limitMs = 60000): number[] {
  const values = [from];
  const frameMs = 1000 / hz;
  for (let frame = 0; frame * frameMs <= limitMs; frame += 1) {
    const { value, done } = frames(frame * frameMs);
    if (frame > 0) values.push(value);
    if (done) break;
  }
  return values;
}

/** Where a decay from `from` comes to rest at `hz` frames per second, by Reanimated's own arithmetic. */
export function decayRest(from: number, config: unknown, hz = 60): number {
  return runToEnd(decayFrames(from, config), from, hz).at(-1) as number;
}

class StableShared {
  private current: any;
  pending: { animation: StableAnimation; from: number; to: number; frames?: Frame } | null = null;
  constructor(initial: any) { this.current = initial; live.add(this); }
  get value() { return this.current; }
  set value(next: any) {
    this.interrupt();
    if (next instanceof StableAnimation) {
      const to = next.kind === 'timing' ? next.spec.to : decayRest(this.current, next.spec);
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

/** The values one shared value passed through while `playFrames` ran, one per frame (the first is where it began). */
export type Trajectory = { values: number[]; frameMs: number };

/**
 * Rewinds every running animation and steps them all frame by frame at `hz` (Reanimated's curves, see the top of this
 * file), calling each completion callback in the frame its animation ends so a follow-up animation it starts is stepped
 * too. Returns one trajectory per shared value that moved, in the order they started. Call it inside `act`.
 */
export function playFrames(hz: number, limitMs = 20000): Trajectory[] {
  const frameMs = 1000 / hz;
  const tracks = new Map<StableShared, Trajectory>();
  const begin = (shared: StableShared) => {
    const pending = shared.pending;
    if (pending && !tracks.has(shared)) {
      (shared as any).current = pending.from;
      tracks.set(shared, { values: [pending.from], frameMs });
    }
  };
  for (const shared of live) begin(shared);
  for (let frame = 0; frame * frameMs <= limitMs; frame += 1) {
    const now = frame * frameMs;
    let any = false;
    for (const shared of [...live]) {
      begin(shared);
      const pending = shared.pending;
      if (!pending) continue;
      any = true;
      // An animation's first frame only starts it (its value is where it began), so it adds no sample.
      const first = !pending.frames;
      pending.frames ??= framesFor(pending.animation, pending.from);
      const { value, done } = pending.frames(now);
      (shared as any).current = value;
      if (!first || done) (tracks.get(shared) as Trajectory).values.push(value);
      if (done) {
        shared.pending = null;
        pending.animation.callback?.(true);
      }
    }
    notify();
    if (!any) break;
  }
  return [...tracks.values()];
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
  Easing: realEasing,
  useSharedValue,
  useAnimatedStyle,
  useAnimatedReaction,
  cancelAnimation: (shared: StableShared) => { shared.interrupt(); },
  withTiming: (to: number, config?: unknown, callback?: (finished?: boolean) => void) => new StableAnimation('timing', { to, config }, callback),
  withDecay: (config: unknown, callback?: (finished?: boolean) => void) => new StableAnimation('decay', config, callback),
};
