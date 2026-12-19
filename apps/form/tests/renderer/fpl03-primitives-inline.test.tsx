// FPL-03 primitives and inline states: the frame-coalesced number roll, haptic discipline, skeleton pulse, banners,
// empty states and the foundation gallery. Rendering only; device feel and font tabular support are not proven here.
import 'react-native-gesture-handler/jestSetup';
import React, { Profiler, type ReactElement } from 'react';
import { afterEach, describe, expect, jest, test } from '@jest/globals';
import { StyleSheet, Text } from 'react-native';
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react-native';
import * as motion from '../../src/features/shared/motion';
import { MotionProvider } from '../../src/features/shared/motionProvider';
import { AnimatedNumber, PressFeedback } from '../../src/features/shared/motionPrimitives';
import { useChoiceHaptic } from '../../src/features/shared/motionFeedback';
import { InlineBanner, InlineEmpty, InlineStatus, Skeleton, SkeletonGroup, SkeletonText } from '../../src/features/shared/inline';
import { FoundationGallery } from '../../src/features/shared/FoundationGallery';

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
const withMotion = (ui: ReactElement, reduceMotion = false) => <MotionProvider reduceMotion={reduceMotion}>{ui}</MotionProvider>;
const quietHaptic = () => jest.spyOn(motion, 'haptic').mockImplementation(() => undefined);

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

/* ---------------- number roll ---------------- */

describe('AnimatedNumber', () => {
  test('re-renders only when the visible text changes, not on every frame', async () => {
    jest.useFakeTimers();
    let commits = 0;
    const counted = (value: number) => (
      <Profiler id="roll" onRender={() => { commits += 1; }}>{withMotion(<AnimatedNumber value={value} testID="count" />)}</Profiler>
    );
    const view = await render(counted(2));
    await view.rerender(counted(3));
    commits = 0;
    // ~38 animation frames elapse over the 600 ms roll.
    for (let step = 0; step < 50; step++) await act(async () => { jest.advanceTimersByTime(16); });
    expect(screen.getByText('3')).toBeTruthy();
    // One commit for the new numeral (and at most one for the settle), instead of one per frame.
    expect(commits).toBeGreaterThanOrEqual(1);
    expect(commits).toBeLessThanOrEqual(2);
  });

  test('digits are tabular in every role so the numeral never shifts sideways', async () => {
    await render(withMotion(<AnimatedNumber value={1240} role="sectionTitle" testID="count" />));
    expect(StyleSheet.flatten(screen.getByTestId('count').props.style).fontVariant).toEqual(['tabular-nums']);
  });

  test('Reduce Motion turning on mid-roll snaps straight to the final value', async () => {
    jest.useFakeTimers();
    const view = await render(withMotion(<AnimatedNumber value={40} from={0} testID="count" />));
    await act(async () => { jest.advanceTimersByTime(120); });
    const midway = Number(screen.getByTestId('count').props.children);
    expect(midway).toBeGreaterThan(0);
    expect(midway).toBeLessThan(40);
    await view.rerender(withMotion(<AnimatedNumber value={40} from={0} testID="count" />, true));
    expect(screen.getByText('40')).toBeTruthy();
  });

  test('a non-finite starting value never rolls through NaN', async () => {
    jest.useFakeTimers();
    await render(withMotion(<AnimatedNumber value={12} from={Number.NaN} testID="count" />));
    await act(async () => { jest.advanceTimersByTime(16); });
    expect(screen.getByText('12')).toBeTruthy();
  });
});

/* ---------------- haptic discipline ---------------- */

describe('haptic discipline', () => {
  test('a selection haptic is skipped for the already-selected choice but still calls onPress', async () => {
    const haptic = quietHaptic();
    const onPress = jest.fn();
    const view = await render(withMotion(
      <PressFeedback testID="day" haptic="selection" accessibilityState={{ selected: true }} onPress={onPress}><Text>Mon</Text></PressFeedback>,
    ));
    await fireEvent.press(screen.getByTestId('day'));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(haptic).not.toHaveBeenCalled();
    await view.rerender(withMotion(
      <PressFeedback testID="day" haptic="selection" accessibilityState={{ selected: false }} onPress={onPress}><Text>Mon</Text></PressFeedback>,
    ));
    await fireEvent.press(screen.getByTestId('day'));
    expect(haptic).toHaveBeenCalledWith('selection');
    expect(haptic).toHaveBeenCalledTimes(1);
  });

  test('other intents still fire on a selected control (an action is not a re-choice)', async () => {
    const haptic = quietHaptic();
    await render(withMotion(
      <PressFeedback testID="go" haptic="light" accessibilityState={{ selected: true }}><Text>Go</Text></PressFeedback>,
    ));
    await fireEvent.press(screen.getByTestId('go'));
    expect(haptic).toHaveBeenCalledWith('light');
  });

  test('useChoiceHaptic fires only for a real change, once per pending choice, and never on mount', async () => {
    const haptic = quietHaptic();
    const { result, rerender } = await renderHook(({ current }: { current: string }) => useChoiceHaptic(current), { initialProps: { current: 'sets' } });
    expect(haptic).not.toHaveBeenCalled();
    expect(result.current('sets')).toBe(false);
    expect(result.current('reps')).toBe(true);
    // A second event for the same pending choice before the parent adopts it stays silent.
    expect(result.current('reps')).toBe(false);
    expect(haptic).toHaveBeenCalledTimes(1);
    await rerender({ current: 'reps' });
    expect(result.current('reps')).toBe(false);
    expect(result.current('sets')).toBe(true);
    expect(haptic).toHaveBeenCalledTimes(2);
    expect(haptic).toHaveBeenNthCalledWith(1, 'selection');
  });

  test('a choice hook can carry another intent', async () => {
    const haptic = quietHaptic();
    const { result } = await renderHook(() => useChoiceHaptic(0, 'light'));
    expect(result.current(1)).toBe(true);
    expect(haptic).toHaveBeenCalledWith('light');
  });
});

/* ---------------- skeletons ---------------- */

describe('skeletons', () => {
  test('a group is one labelled busy progressbar and its placeholders are hidden from assistive tech', async () => {
    await render(withMotion(
      <SkeletonGroup label="Loading recent sessions" testID="group">
        <Skeleton testID="block" />
        <SkeletonText lines={3} testID="lines" />
      </SkeletonGroup>,
    ));
    const group = screen.getByRole('progressbar', { name: 'Loading recent sessions' });
    expect(group).toBe(screen.getByTestId('group'));
    expect(group.props.accessibilityState).toEqual({ busy: true });
    expect(screen.getByTestId('block', { includeHiddenElements: true }).props.accessibilityElementsHidden).toBe(true);
    expect(screen.getByTestId('lines', { includeHiddenElements: true }).props.children).toHaveLength(3);
  });

  test('a group drives one shared pulse for all of its placeholders', async () => {
    const repeat = jest.spyOn(Reanimated, 'withRepeat');
    await render(withMotion(
      <SkeletonGroup><Skeleton /><Skeleton /><SkeletonText lines={4} /></SkeletonGroup>,
    ));
    expect(repeat).toHaveBeenCalledTimes(1);
  });

  test('a lone skeleton pulses on its own; under Reduce Motion nothing pulses', async () => {
    const repeat = jest.spyOn(Reanimated, 'withRepeat');
    await render(withMotion(<Skeleton />));
    expect(repeat).toHaveBeenCalledTimes(1);
    repeat.mockClear();
    await render(withMotion(<SkeletonGroup><Skeleton /><SkeletonText /></SkeletonGroup>, true));
    expect(repeat).not.toHaveBeenCalled();
  });

  test('Reduce Motion turning on stops the pulse at full opacity', async () => {
    const cancel = jest.spyOn(Reanimated, 'cancelAnimation');
    const view = await render(withMotion(<SkeletonGroup><Skeleton /></SkeletonGroup>));
    cancel.mockClear();
    await view.rerender(withMotion(<SkeletonGroup><Skeleton /></SkeletonGroup>, true));
    expect(cancel).toHaveBeenCalled();
  });

  test('the last text line is shorter and a single line is full width', async () => {
    await render(withMotion(<><SkeletonText lines={2} testID="two" /><SkeletonText lines={1} testID="one" /></>));
    const widths = (id: string) => (screen.getByTestId(id, { includeHiddenElements: true }).props.children as ReactElement<{ width: unknown }>[])
      .map((child) => child.props.width);
    expect(widths('two')).toEqual(['100%', '62%']);
    expect(widths('one')).toEqual(['100%']);
  });
});

/* ---------------- banners and empty states ---------------- */

describe('InlineBanner', () => {
  test('an error banner is one alert reading title and message, with a 44 pt retry', async () => {
    await render(withMotion(<InlineBanner tone="error" title="Couldn’t sync" message="Your sessions are safe." onRetry={() => undefined} testID="banner" />));
    const alert = screen.getByRole('alert');
    expect(alert.props.accessibilityLabel).toBe('Couldn’t sync. Your sessions are safe.');
    const retry = screen.getByTestId('banner-retry');
    expect(retry.props.accessibilityRole).toBe('button');
    const style = StyleSheet.flatten(typeof retry.props.style === 'function' ? retry.props.style({ pressed: false }) : retry.props.style);
    expect(style.minHeight).toBeGreaterThanOrEqual(44);
  });

  test('retry shows busy until it settles, a rejection keeps the banner and it can retry again', async () => {
    let fail: (reason: unknown) => void = () => undefined;
    const onRetry = jest.fn(() => new Promise<void>((_resolve, reject) => { fail = reject; }));
    await render(withMotion(<InlineBanner tone="error" title="Couldn’t sync" onRetry={onRetry} testID="banner" />));
    await fireEvent.press(screen.getByTestId('banner-retry'));
    expect(screen.getByTestId('banner-retry').props.accessibilityState).toMatchObject({ busy: true, disabled: true });
    await fireEvent.press(screen.getByTestId('banner-retry'));
    expect(onRetry).toHaveBeenCalledTimes(1);
    await act(async () => { fail(new Error('offline')); });
    expect(screen.getByText('Couldn’t sync')).toBeTruthy();
    expect(screen.getByTestId('banner-retry').props.accessibilityState).toMatchObject({ busy: false });
    await fireEvent.press(screen.getByTestId('banner-retry'));
    expect(onRetry).toHaveBeenCalledTimes(2);
  });

  test('info and success banners are plain text; a secondary action is a labelled button', async () => {
    const onPress = jest.fn();
    await render(withMotion(
      <InlineBanner tone="info" title="Plans adapt" action={{ label: 'Learn more', onPress, accessibilityHint: 'Opens the guide' }} testID="info" />,
    ));
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByLabelText('Plans adapt').props.accessibilityRole).toBe('text');
    const action = screen.getByTestId('info-action');
    expect(action.props.accessibilityHint).toBe('Opens the guide');
    await fireEvent.press(action);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test('InlineStatus keeps its retry contract after the shared retry refactor', async () => {
    const onRetry = jest.fn(() => { throw new Error('sync throw'); });
    await render(withMotion(<InlineStatus tone="error" message="Upload failed" onRetry={onRetry} testID="status" />));
    await fireEvent.press(screen.getByTestId('status-retry'));
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('status-retry').props.accessibilityState).toMatchObject({ busy: false });
  });
});

describe('InlineEmpty', () => {
  test('reads as one sentence and its action is a labelled button', async () => {
    const onPress = jest.fn();
    await render(withMotion(
      <InlineEmpty title="No sessions yet" message="Your first workout will show here." action={{ label: 'Start a workout', onPress }} testID="empty" />,
    ));
    expect(screen.getByLabelText('No sessions yet. Your first workout will show here.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Start a workout' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test('renders without a message or action', async () => {
    await render(withMotion(<InlineEmpty title="Nothing here" testID="bare" />));
    expect(screen.getByLabelText('Nothing here')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });
});

/* ---------------- gallery ---------------- */

describe('FoundationGallery', () => {
  test('showcases spring presets, keyboard-safe toasts, banners and loading/empty states', async () => {
    jest.useFakeTimers({ doNotFake: ['queueMicrotask'] });
    quietHaptic();
    await render(<FoundationGallery />);
    for (const id of ['demo-springs', 'demo-toasts', 'demo-inline', 'demo-loading', 'demo-motion']) {
      expect(screen.getByTestId(id)).toBeTruthy();
    }
    expect(screen.getByLabelText(/^celebrate: Milestones only\. \d+ percent overshoot$/)).toBeTruthy();
    expect(screen.getByLabelText('settle: Position after a gesture. No overshoot')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('demo-springs-play'));
    await fireEvent.press(screen.getByTestId('demo-toast-keyboard'));
    expect(screen.getByText('Draft kept')).toBeTruthy();
    expect(screen.getByRole('progressbar', { name: 'Loading recent sessions' })).toBeTruthy();
    await fireEvent.press(screen.getByTestId('demo-loading-done'));
    expect(screen.getByLabelText('No sessions yet. Your first logged workout will show up here.')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('demo-placement-top'));
    await fireEvent.press(screen.getByTestId('demo-motion-reduced'));
    expect(screen.getByText(/Reduce Motion is on/)).toBeTruthy();
  });

  test('the metric chips only buzz for a new choice', async () => {
    const haptic = quietHaptic();
    await render(<FoundationGallery />);
    await fireEvent.press(screen.getByTestId('demo-metric-Sets'));
    expect(haptic).not.toHaveBeenCalledWith('selection');
    await fireEvent.press(screen.getByTestId('demo-metric-Load'));
    expect(haptic).toHaveBeenCalledWith('selection');
  });
});
