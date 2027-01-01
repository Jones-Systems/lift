// FPL-03 motion engine: spring roles, the shared Reduce Motion settle rule and mid-flight cancellation across every
// shared transition. The Reanimated mock resolves an animation to its target at once, so these tests make each
// animation factory return an "in flight" marker instead: a shared value still holding a marker after Reduce Motion
// turned on would be orphaned travel. Nothing here proves how the motion looks or feels on a device.
import React, { type ReactElement } from 'react';
import { afterEach, describe, expect, jest, test } from '@jest/globals';
import { Text, View } from 'react-native';
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react-native';
import { ReduceMotion } from 'react-native-reanimated';
import {
  motionDuration, motionEasing, motionOpacity, motionSpring, springConfig, springDampingRatio, springOvershoot, type SpringPreset,
} from '../../src/features/shared/motion';
import { MotionProvider, useReduceMotionSettle } from '../../src/features/shared/motionProvider';
import { CompletionMoment, Entrance, PressFeedback, ProgressBar } from '../../src/features/shared/motionPrimitives';
import { StackTransition, TabTransition } from '../../src/features/shared/motionTransitions';
import { ContinuityProvider, ContinuitySource, ContinuityTarget, useContinuity } from '../../src/features/shared/motionContinuity';
import { Shake } from '../../src/features/shared/motionFeedback';
import * as motion from '../../src/features/shared/motion';

/** The Reanimated mock's functions these tests spy on, typed so `jest.spyOn` accepts them. */
type MockFn = (...args: unknown[]) => unknown;
const Reanimated = jest.requireMock('react-native-reanimated') as {
  useSharedValue: (initial: unknown) => { value: unknown };
  withSpring: MockFn;
  withTiming: MockFn;
  withSequence: MockFn;
  withRepeat: MockFn;
  withDelay: MockFn;
  cancelAnimation: MockFn;
};

type Flight = { inFlight: unknown };
const isFlight = (value: unknown): value is Flight => typeof value === 'object' && value !== null && 'inFlight' in value;

type Entry = { holder: { value: unknown }; initial: unknown; writes: unknown[] };

/** Records every shared value (creation order) so writes and cancellations can be checked per value. */
function recordSharedValues() {
  const log: Entry[] = [];
  jest.spyOn(Reanimated, 'useSharedValue').mockImplementation(((initial: unknown) => {
    const ref = React.useRef<{ value: unknown } | null>(null);
    if (!ref.current) {
      let current = initial;
      const writes: unknown[] = [];
      const holder = { get value() { return current; }, set value(next: unknown) { current = next; writes.push(next); } };
      log.push({ holder, initial, writes });
      ref.current = holder;
    }
    return ref.current;
  }) as never);
  return log;
}

/**
 * Every animation factory returns a marker, so a value that is animating stays visibly "in flight". A marker reads
 * as a mid-travel number (0.5) where code samples it, as a running animation's current value would.
 */
function holdAnimationsInFlight() {
  const marker = (toValue: unknown): Flight => ({ inFlight: toValue, valueOf: () => 0.5 } as Flight);
  jest.spyOn(Reanimated, 'withSpring').mockImplementation(((toValue: unknown) => marker(toValue)) as never);
  jest.spyOn(Reanimated, 'withTiming').mockImplementation(((toValue: unknown) => marker(toValue)) as never);
  jest.spyOn(Reanimated, 'withSequence').mockImplementation((() => marker('sequence')) as never);
  jest.spyOn(Reanimated, 'withRepeat').mockImplementation((() => marker('repeat')) as never);
  jest.spyOn(Reanimated, 'withDelay').mockImplementation(((_ms: number, next: unknown) => next) as never);
  return jest.spyOn(Reanimated, 'cancelAnimation').mockImplementation((() => undefined) as never);
}

const cancelledHolders = (cancel: ReturnType<typeof holdAnimationsInFlight>) => cancel.mock.calls.map((call) => call[0]);

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

/* ---------------- spring roles ---------------- */

describe('spring roles', () => {
  const utilitarian: SpringPreset[] = ['press', 'reveal', 'settle', 'sheet', 'gentle', 'instant', 'smooth', 'standard', 'page', 'morph'];

  test('the six roles exist with mass 1 and the utilitarian ones never overshoot', () => {
    for (const role of ['press', 'settle', 'reveal', 'sheet', 'celebrate', 'gentle'] as const) {
      expect(motionSpring[role].mass).toBe(1);
      expect(motionSpring[role].stiffness).toBeGreaterThan(0);
    }
    for (const preset of utilitarian) {
      expect(springOvershoot(preset)).toBe(0);
      expect(springConfig(preset, false).overshootClamping).toBe(true);
    }
  });

  test('press, reveal and settle are critically damped and ordered by response', () => {
    for (const role of ['press', 'reveal', 'settle'] as const) expect(springDampingRatio(role)).toBeCloseTo(1, 2);
    expect(motionSpring.press.stiffness).toBeGreaterThan(motionSpring.reveal.stiffness);
    expect(motionSpring.reveal.stiffness).toBeGreaterThan(motionSpring.settle.stiffness);
  });

  test('only milestone and pop presets may overshoot, and celebrate stays crisp rather than rubbery', () => {
    expect(springOvershoot('celebrate')).toBeGreaterThan(0.04);
    expect(springOvershoot('celebrate')).toBeLessThan(0.1);
    expect(springOvershoot('lively')).toBeGreaterThan(0);
    expect(springOvershoot('lively')).toBeLessThan(springOvershoot('celebrate'));
    expect(springOvershoot('snappy')).toBeLessThan(0.01);
    for (const preset of ['celebrate', 'lively', 'snappy', 'bouncy'] as const) {
      expect(springConfig(preset, false).overshootClamping).toBeUndefined();
    }
  });

  test('existing preset values and aliases are unchanged', () => {
    expect(springConfig('standard', false)).toMatchObject({ stiffness: 260, damping: 30, mass: 1 });
    expect(springConfig('bouncy', false)).toMatchObject(motionSpring.lively);
    expect(motionSpring.snappy).toEqual({ stiffness: 520, damping: 38, mass: 1 });
    expect(motionSpring.gentle).toEqual({ stiffness: 170, damping: 24, mass: 1 });
  });

  test('velocity is carried only when finite, and Reduce Motion completes every preset at once', () => {
    expect(springConfig('settle', false, -320).velocity).toBe(-320);
    expect('velocity' in springConfig('settle', false, Number.NaN)).toBe(false);
    expect(springConfig('celebrate', true).reduceMotion).toBe(ReduceMotion.Always);
    expect(springConfig('reveal', false).reduceMotion).toBe(ReduceMotion.Never);
  });

  test('exit and keyboard curves, opacity steps and new durations are tokens', () => {
    // Reanimated bezier easings are factories (objects), resolved on the UI thread.
    expect(motionEasing.exit).toBeDefined();
    expect(motionEasing.keyboard).toBeDefined();
    expect(motionEasing.exit).not.toBe(motionEasing.out);
    expect(motionOpacity.pressed).toBe(0.85);
    expect(motionOpacity.pressDim).toBeGreaterThan(motionOpacity.pressed);
    expect(motionOpacity.pressDim).toBeLessThan(1);
    expect(motionDuration.pulse).toBeGreaterThan(motionDuration.ceiling);
    expect(motionDuration.keyboard).toBeLessThanOrEqual(motionDuration.ceiling);
  });
});

/* ---------------- settle rule ---------------- */

describe('useReduceMotionSettle', () => {
  test('never settles on mount, settles once when Reduce Motion turns on, and never on turning it off', async () => {
    const settle = jest.fn();
    let reduce = false;
    const wrapper = ({ children }: { children: React.ReactNode }) => <MotionProvider reduceMotion={reduce}>{children}</MotionProvider>;
    const { result, rerender } = await renderHook(() => useReduceMotionSettle(settle), { wrapper });
    expect(result.current).toBe(false);
    expect(settle).not.toHaveBeenCalled();
    reduce = true;
    await rerender({});
    expect(result.current).toBe(true);
    expect(settle).toHaveBeenCalledTimes(1);
    await rerender({});
    expect(settle).toHaveBeenCalledTimes(1);
    reduce = false;
    await rerender({});
    expect(settle).toHaveBeenCalledTimes(1);
  });

  test('mounting under Reduce Motion does not settle', async () => {
    const settle = jest.fn();
    const wrapper = ({ children }: { children: React.ReactNode }) => <MotionProvider reduceMotion>{children}</MotionProvider>;
    await renderHook(() => useReduceMotionSettle(settle), { wrapper });
    expect(settle).not.toHaveBeenCalled();
  });
});

/* ---------------- mid-flight cancellation ---------------- */

const withMotion = (reduce: boolean, ui: ReactElement) => <MotionProvider reduceMotion={reduce}>{ui}</MotionProvider>;

describe('Reduce Motion turning on mid-flight lands every transition at rest', () => {
  test('StackTransition: an in-flight push is cancelled and lands at offset 0, opacity 1', async () => {
    const log = recordSharedValues();
    const cancel = holdAnimationsInFlight();
    const stack = (reduce: boolean, key: string, direction: 'push' | 'none') =>
      withMotion(reduce, <StackTransition routeKey={key} direction={direction} testID="stack"><Text>{key}</Text></StackTransition>);
    const view = await render(stack(false, 'a', 'none'));
    await view.rerender(stack(false, 'b', 'push'));
    const [offset, opacity] = log;
    expect(isFlight(offset.holder.value)).toBe(true);
    expect(isFlight(opacity.holder.value)).toBe(true);
    cancel.mockClear();
    await view.rerender(stack(true, 'b', 'push'));
    expect(cancelledHolders(cancel)).toEqual(expect.arrayContaining([offset.holder, opacity.holder]));
    expect(offset.holder.value).toBe(0);
    expect(opacity.holder.value).toBe(1);
  });

  test('StackTransition: a `none` swap mid-flight cancels the old travel instead of leaving it running', async () => {
    const log = recordSharedValues();
    const cancel = holdAnimationsInFlight();
    const stack = (key: string, direction: 'push' | 'none') =>
      withMotion(false, <StackTransition routeKey={key} direction={direction}><Text>{key}</Text></StackTransition>);
    const view = await render(stack('a', 'none'));
    await view.rerender(stack('b', 'push'));
    cancel.mockClear();
    await view.rerender(stack('c', 'none'));
    expect(cancelledHolders(cancel)).toEqual(expect.arrayContaining([log[0].holder, log[1].holder]));
    expect(log[0].holder.value).toBe(0);
    expect(log[1].holder.value).toBe(1);
  });

  test('TabTransition: an in-flight switch is cancelled and lands at rest; a second switch mid-flight continues', async () => {
    const log = recordSharedValues();
    const cancel = holdAnimationsInFlight();
    const tabs = (reduce: boolean, key: string) => withMotion(reduce, <TabTransition activeKey={key}><Text>{key}</Text></TabTransition>);
    const view = await render(tabs(false, 'a'));
    await view.rerender(tabs(false, 'b'));
    const [opacity, shift] = log;
    // The rest values are written first, then the animations; a mid-flight switch does not flash back to blank.
    expect(opacity.writes[0]).toBe(0);
    const before = opacity.writes.length;
    await view.rerender(tabs(false, 'c'));
    expect(opacity.writes.slice(before).every(isFlight)).toBe(true);
    cancel.mockClear();
    await view.rerender(tabs(true, 'c'));
    expect(cancelledHolders(cancel)).toEqual(expect.arrayContaining([opacity.holder, shift.holder]));
    expect(opacity.holder.value).toBe(1);
    expect(shift.holder.value).toBe(0);
  });

  test('Entrance: an in-flight entrance lands at rest and is never replayed when Reduce Motion turns off', async () => {
    const log = recordSharedValues();
    const cancel = holdAnimationsInFlight();
    const block = (reduce: boolean) => withMotion(reduce, <Entrance index={2}><Text>Block</Text></Entrance>);
    const view = await render(block(false));
    const [move, fade] = log;
    expect(isFlight(move.holder.value)).toBe(true);
    cancel.mockClear();
    await view.rerender(block(true));
    expect(cancelledHolders(cancel)).toEqual(expect.arrayContaining([move.holder, fade.holder]));
    expect(move.holder.value).toBe(1);
    expect(fade.holder.value).toBe(1);
    const writes = move.writes.length;
    await view.rerender(block(false));
    expect(move.writes.length).toBe(writes);
  });

  test('PressFeedback: Reduce Motion mid-press lands the scale at rest', async () => {
    const log = recordSharedValues();
    const cancel = holdAnimationsInFlight();
    const button = (reduce: boolean) => withMotion(reduce, <PressFeedback testID="press"><Text>Press</Text></PressFeedback>);
    const view = await render(button(false));
    await fireEvent(screen.getByTestId('press'), 'pressIn');
    const [scale] = log;
    expect(isFlight(scale.holder.value)).toBe(true);
    cancel.mockClear();
    await view.rerender(button(true));
    expect(cancelledHolders(cancel)).toContain(scale.holder);
    expect(scale.holder.value).toBe(1);
  });

  test('ProgressBar: a spring fill snaps to its target, but a linear drain keeps running untouched', async () => {
    const log = recordSharedValues();
    const cancel = holdAnimationsInFlight();
    const bar = (reduce: boolean, progress: number, drain = false) => withMotion(reduce,
      <ProgressBar progress={progress} transition={drain ? { durationMs: 60000, easing: 'linear' } : 'spring'} />);
    const view = await render(bar(false, 0.2));
    await view.rerender(bar(false, 0.8));
    expect(isFlight(log[0].holder.value)).toBe(true);
    cancel.mockClear();
    await view.rerender(bar(true, 0.8));
    expect(cancelledHolders(cancel)).toContain(log[0].holder);
    expect(log[0].holder.value).toBe(0.8);

    cancel.mockClear();
    const drain = await render(bar(false, 1, true));
    const value = log[log.length - 1];
    await drain.rerender(bar(false, 0, true));
    const writes = value.writes.length;
    expect(isFlight(value.holder.value)).toBe(true);
    await drain.rerender(bar(true, 0, true));
    expect(cancelledHolders(cancel)).not.toContain(value.holder);
    // The toggle neither cancels nor restarts the drain, so it still ends when its clock does.
    expect(value.writes.length).toBe(writes);
  });

  test('CompletionMoment: the pop and glow land at rest and the moment never replays', async () => {
    const haptic = jest.spyOn(motion, 'haptic').mockImplementation(() => undefined);
    const log = recordSharedValues();
    const cancel = holdAnimationsInFlight();
    const moment = (reduce: boolean) => withMotion(reduce, <CompletionMoment visible title="Workout complete" />);
    const view = await render(moment(false));
    const [glow, badgeOpacity, badgeScale, copy] = log;
    expect(isFlight(badgeScale.holder.value)).toBe(true);
    cancel.mockClear();
    await view.rerender(moment(true));
    expect(cancelledHolders(cancel)).toEqual(expect.arrayContaining([glow.holder, badgeOpacity.holder, badgeScale.holder, copy.holder]));
    expect(badgeScale.holder.value).toBe(1);
    expect(badgeOpacity.holder.value).toBe(1);
    expect(copy.holder.value).toBe(1);
    const writes = badgeScale.writes.length;
    await view.rerender(moment(false));
    expect(badgeScale.writes.length).toBe(writes);
    expect(haptic).toHaveBeenCalledTimes(1);
  });

  test('Shake: Reduce Motion mid-shake lands at rest', async () => {
    const log = recordSharedValues();
    const cancel = holdAnimationsInFlight();
    const shake = (reduce: boolean, trigger: number) => withMotion(reduce, <Shake trigger={trigger}><Text>Field</Text></Shake>);
    const view = await render(shake(false, 0));
    await view.rerender(shake(false, 1));
    expect(isFlight(log[0].holder.value)).toBe(true);
    cancel.mockClear();
    await view.rerender(shake(true, 1));
    expect(cancelledHolders(cancel)).toContain(log[0].holder);
    expect(log[0].holder.value).toBe(0);
  });
});

/* ---------------- continuity ---------------- */

type MeasureCallback = (x: number, y: number, width: number, height: number) => void;
const viewProto = View.prototype as unknown as { measureInWindow: unknown };

describe('ContinuityTarget mid-flight', () => {
  const rects: Record<string, [number, number, number, number]> = { card: [16, 120, 358, 140], 'header-probe': [0, 60, 390, 220] };

  function withMeasure<T>(run: () => Promise<T>) {
    const original = viewProto.measureInWindow;
    viewProto.measureInWindow = function measureInWindow(this: { props: { testID?: string } }, callback: MeasureCallback) {
      callback(...(rects[this.props.testID ?? ''] ?? [0, 0, 390, 844]));
    };
    return run().finally(() => { viewProto.measureInWindow = original; });
  }

  function Handle({ handle }: { handle: { current: ReturnType<typeof useContinuity> | null } }) {
    handle.current = useContinuity();
    return null;
  }

  test('a flip in flight is cancelled and the target lands at rest when Reduce Motion turns on', () => withMeasure(async () => {
    const log = recordSharedValues();
    const cancel = holdAnimationsInFlight();
    const handle: { current: ReturnType<typeof useContinuity> | null } = { current: null };
    const source = <><Handle handle={handle} /><ContinuitySource id="s" testID="card"><Text>Card</Text></ContinuitySource></>;
    const shell = (reduce: boolean, children: ReactElement) => withMotion(reduce, <ContinuityProvider>{children}</ContinuityProvider>);
    const target = <ContinuityTarget id="s" testID="header"><Text>Header</Text></ContinuityTarget>;
    const view = await render(shell(false, source));
    await act(async () => { await handle.current?.capture('s'); });
    const before = log.length;
    await view.rerender(shell(false, <>{source}{target}</>));
    await act(async () => {});
    const [opacity, content, progress] = log.slice(before);
    expect(isFlight(progress.holder.value)).toBe(true);
    cancel.mockClear();
    await view.rerender(shell(true, <>{source}{target}</>));
    expect(cancelledHolders(cancel)).toEqual(expect.arrayContaining([progress.holder, content.holder, opacity.holder]));
    expect(progress.holder.value).toBe(1);
    expect(content.holder.value).toBe(1);
    expect(opacity.holder.value).toBe(1);
  }));

  test('a measurement that resolves after Reduce Motion turned on fades instead of flipping', async () => {
    holdAnimationsInFlight();
    const original = viewProto.measureInWindow;
    const pending: (() => void)[] = [];
    viewProto.measureInWindow = function measureInWindow(this: { props: { testID?: string } }, callback: MeasureCallback) {
      const quad = rects[this.props.testID ?? ''] ?? [0, 0, 390, 844];
      // The destination answers late; the source answers at once.
      if (this.props.testID === 'header-probe') pending.push(() => callback(...quad));
      else callback(...quad);
    };
    try {
      const handle: { current: ReturnType<typeof useContinuity> | null } = { current: null };
      const modes: string[] = [];
      const source = <><Handle handle={handle} /><ContinuitySource id="s" testID="card"><Text>Card</Text></ContinuitySource></>;
      const shell = (reduce: boolean, children: ReactElement) => withMotion(reduce, <ContinuityProvider>{children}</ContinuityProvider>);
      const target = <ContinuityTarget id="s" testID="header" onTransition={(mode) => modes.push(mode)}><Text>Header</Text></ContinuityTarget>;
      const view = await render(shell(false, source));
      await act(async () => { await handle.current?.capture('s'); });
      await view.rerender(shell(false, <>{source}{target}</>));
      expect(pending).toHaveLength(1);
      await view.rerender(shell(true, <>{source}{target}</>));
      await act(async () => { pending.forEach((answer) => answer()); });
      expect(modes).toEqual(['fade']);
    } finally {
      viewProto.measureInWindow = original;
    }
  });
});
