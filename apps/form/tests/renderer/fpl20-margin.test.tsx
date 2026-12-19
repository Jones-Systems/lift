// FPL-20: Margin (variant C) scroll continuity, Coach entry reveal, the reset sheet's physics and focus, Reduce Motion,
// and large-text stacking. The Reanimated mock resolves every animation to its target at once, so motion is asserted
// through the animation requests (spring vs timing, configs, velocities) and the resting styles they produce. Nothing
// here proves how the motion looks or feels on a device.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo, Dimensions, PixelRatio, ScrollView, StyleSheet, View } from 'react-native';
import { getByGestureTestId } from 'react-native-gesture-handler/jest-utils';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import VariantC from '../../src/variants/c';
import { tokens as t } from '../../src/variants/c/generatedtokens';
import { craft } from '../../src/variants/c/crafttokens';
import { fixtures as F } from '../../src/variants/c/generatedfixtures';
import { clampOffset, revealOffset } from '../../src/variants/c/scroll';
import type { ScreenId } from '../../src/types';

// The test renderer has no native tags. Give each focusable node a stable handle derived from its testID so the
// element that receives accessibility focus can be named.
const mockHandleIds: string[] = [];
jest.mock('react-native/Libraries/ReactNative/RendererProxy', () => ({
  ...jest.requireActual<object>('react-native/Libraries/ReactNative/RendererProxy'),
  findNodeHandle: (ref: { props?: { testID?: string } } | null) => {
    const id = ref?.props?.testID;
    if (!id) return null;
    if (!mockHandleIds.includes(id)) mockHandleIds.push(id);
    return mockHandleIds.indexOf(id) + 1;
  },
}));
const focusedIds = (spy: { mock: { calls: unknown[][] } }) => spy.mock.calls.map(([handle]) => mockHandleIds[(handle as number) - 1]);

type ScrollArgs = { y: number; animated: boolean };
type MeasureSuccess = (x: number, y: number, width: number, height: number) => void;
const Reanimated = jest.requireMock('react-native-reanimated') as {
  useSharedValue: (initial: unknown) => { value: unknown };
  withDelay: (delay: number, animation: unknown) => unknown;
  withSpring: (toValue: unknown, config?: unknown, callback?: unknown) => unknown;
  withTiming: (toValue: unknown, config?: unknown, callback?: unknown) => unknown;
};
/** The stock mock makes a new shared value on every render; on a device a shared value persists, so it does here. */
function persistSharedValues() {
  jest.spyOn(Reanimated, 'useSharedValue').mockImplementation(((initial: unknown) => {
    const holder = React.useRef<{ value: unknown } | null>(null);
    if (!holder.current) holder.current = { value: initial };
    return holder.current;
  }) as never);
}
/** Jest's window reports fontScale 2; the margin stacks from 1.3, so each test picks its text size. */
const setFontScale = (fontScale: number) => {
  jest.spyOn(Dimensions, 'get').mockReturnValue({ width: t.render.phoneWidth, height: t.render.phoneHeight, scale: t.render.scale, fontScale } as never);
  jest.spyOn(PixelRatio, 'getFontScale').mockReturnValue(fontScale);
};
const scrollProto = ScrollView.prototype as unknown as { scrollTo: (args: ScrollArgs) => void };
const viewProto = View.prototype as unknown as { measureLayout: unknown; measureInWindow: unknown };
const originalMeasureLayout = viewProto.measureLayout;

/** Row offsets inside the scroll content, by testID, answered by View#measureLayout against `c-scroll-content`. */
let rows: Record<string, number> = {};
let scrollTo: jest.SpiedFunction<(args: ScrollArgs) => void>;

beforeEach(() => {
  rows = {};
  viewProto.measureLayout = function measureLayout(this: { props: { testID?: string } }, relative: { props?: { testID?: string } }, success: MeasureSuccess) {
    const y = rows[this.props.testID ?? ''];
    if (relative?.props?.testID === 'c-scroll-content' && y !== undefined) success(0, y, 362, 80);
  };
  // The preset's ScrollView#scrollTo, View#measureInWindow and AccessibilityInfo methods are shared jest.fn()s whose
  // calls outlive a test; spying returns the same function, so clear its history per test.
  scrollTo = jest.spyOn(scrollProto, 'scrollTo');
  for (const shared of [scrollTo, jest.spyOn(viewProto as { measureInWindow: () => void }, 'measureInWindow'), jest.spyOn(AccessibilityInfo, 'setAccessibilityFocus'), jest.spyOn(AccessibilityInfo, 'announceForAccessibility')]) shared.mockClear();
  persistSharedValues();
  setFontScale(1);
});
afterEach(async () => {
  // Let focus moves a test scheduled for the next frame land while its own tree is still mounted.
  await frames();
  viewProto.measureLayout = originalMeasureLayout;
  await cleanup();
});

async function renderMargin(props: { initialScreen?: ScreenId; initialState?: string; showcase?: boolean } = {}, reduceMotion = false) {
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(reduceMotion);
  const view = await render(<VariantC {...props} />);
  await act(async () => { await Promise.resolve(); });
  return view;
}
function frames() { return act(async () => { await new Promise((resolve) => setTimeout(resolve, 32)); }); }
const press = async (testID: string) => { await fireEvent.press(screen.getByTestId(testID)); };
const scroller = () => screen.getByTestId('c-scroll');
const viewport = async (height: number) => {
  await fireEvent(scroller(), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: t.render.phoneWidth, height } } });
};
const scrollToY = async (y: number) => {
  await fireEvent.scroll(scroller(), { nativeEvent: { contentOffset: { x: 0, y } } });
};
const contentLayout = async (height: number) => {
  await fireEvent(screen.getByTestId('c-scroll-content'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: t.render.phoneWidth, height } } });
};
const lastScroll = () => scrollTo.mock.calls[scrollTo.mock.calls.length - 1]?.[0];
const flat = (testID: string) => StyleSheet.flatten(screen.getByTestId(testID).props.style) ?? {};

describe('scroll geometry helpers', () => {
  test('clamp to the content and keep a lead above a revealed row', () => {
    expect(clampOffset(-20, 2000, 600)).toBe(0);
    expect(clampOffset(900, 2000, 600)).toBe(900);
    expect(clampOffset(1800, 2000, 600)).toBe(1400);
    expect(clampOffset(300, 400, 600)).toBe(0);
    expect(revealOffset(1240, 3000, 640)).toBe(1240 - craft.scroll.entryLead);
    expect(revealOffset(10, 3000, 640)).toBe(0);
  });
});

describe('per-page scroll memory', () => {
  test('each tab root keeps its own offset and restores it before paint', async () => {
    await renderMargin({ initialScreen: 'plan' });
    await viewport(600);
    await scrollToY(420);
    expect(screen.getByTestId('c-plan-topbar-rule')).toBeTruthy();

    scrollTo.mockClear();
    await press('c-tab-coach');
    expect(screen.getByTestId('c-coach-screen')).toBeTruthy();
    expect(lastScroll()).toEqual({ y: 0, animated: false });
    expect(screen.queryByTestId('c-coach-topbar-rule')).toBeNull();
    await scrollToY(180);

    await press('c-tab-plan');
    expect(lastScroll()).toEqual({ y: 420, animated: false });
    expect(screen.getByTestId('c-plan-topbar-rule')).toBeTruthy();
    // Plan's content is tall enough for the remembered offset: settling it changes nothing.
    const calls = scrollTo.mock.calls.length;
    await fireEvent(scroller(), 'contentSizeChange', t.render.phoneWidth, 2400);
    expect(scrollTo.mock.calls.length).toBe(calls);

    await press('c-tab-coach');
    expect(lastScroll()).toEqual({ y: 180, animated: false });
  });

  test('a remembered offset taller than the returning page settles at its end', async () => {
    await renderMargin({ initialScreen: 'progress' });
    await viewport(600);
    await scrollToY(900);
    await press('c-tab-today');
    await press('c-tab-progress');
    expect(lastScroll()).toEqual({ y: 900, animated: false });
    await fireEvent(scroller(), 'contentSizeChange', t.render.phoneWidth, 1100);
    expect(lastScroll()).toEqual({ y: 500, animated: false });
    // Settled once: later growth (a week expanding) never pulls the page back.
    await fireEvent(scroller(), 'contentSizeChange', t.render.phoneWidth, 3000);
    expect(lastScroll()).toEqual({ y: 500, animated: false });
  });

  test('tapping the current tab returns the page to the top; Reduce Motion jumps', async () => {
    await renderMargin({ initialScreen: 'today' });
    await scrollToY(300);
    await press('c-tab-today');
    expect(lastScroll()).toEqual({ y: 0, animated: true });
    await cleanup();

    await renderMargin({ initialScreen: 'today' }, true);
    await scrollToY(300);
    await press('c-tab-today');
    expect(lastScroll()).toEqual({ y: 0, animated: false });
    expect(screen.queryByTestId('c-today-topbar-rule')).toBeNull();
  });

  test('turning to the next movement returns Workout to its top', async () => {
    await renderMargin({ initialScreen: 'workout', initialState: 'confirmed' });
    await scrollToY(640);
    await press('c-workout-skip');
    expect(lastScroll()).toEqual({ y: 0, animated: true });
  });
});

describe('Coach entry reveal', () => {
  const entryId = `c-coach-entry-${F.coach.opening.length}`;
  const chip = F.coach.suggestions[0];

  test('measures the new entry against the scroll content and scrolls it under the top bar', async () => {
    const measureInWindow = jest.spyOn(viewProto as { measureInWindow: () => void }, 'measureInWindow');
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
    await renderMargin({ initialScreen: 'coach' });
    await viewport(640);
    rows[entryId] = 1240;
    scrollTo.mockClear();
    await press(`c-coach-chip-${chip.id}`);
    expect(screen.getByTestId(entryId)).toBeTruthy();
    expect(scrollTo).not.toHaveBeenCalled();

    await contentLayout(2400);
    expect(scrollTo.mock.calls).toEqual([[{ y: 1240 - craft.scroll.entryLead, animated: true }]]);
    expect(measureInWindow).not.toHaveBeenCalled();
    expect(announce).toHaveBeenCalledWith(`Coach: ${chip.coach}`);
    // Consumed: a later content change does not scroll again.
    await contentLayout(2600);
    expect(scrollTo).toHaveBeenCalledTimes(1);
  });

  test('a sent note is revealed too, clamped to the end of short content, and Reduce Motion jumps', async () => {
    await renderMargin({ initialScreen: 'coach' }, true);
    await viewport(640);
    rows[entryId] = 1240;
    await fireEvent.changeText(screen.getByTestId('c-coach-compose'), 'The knee felt fine on the stairs.');
    scrollTo.mockClear();
    await press('c-coach-send');
    await fireEvent(scroller(), 'contentSizeChange', t.render.phoneWidth, 1500);
    expect(scrollTo.mock.calls).toEqual([[{ y: 1500 - 640, animated: false }]]);
  });

  test('a finger on the page cancels a reveal still waiting for layout', async () => {
    await renderMargin({ initialScreen: 'coach' });
    await viewport(640);
    rows[entryId] = 1240;
    scrollTo.mockClear();
    await press(`c-coach-chip-${chip.id}`);
    await fireEvent(scroller(), 'scrollBeginDrag');
    await contentLayout(2400);
    expect(scrollTo).not.toHaveBeenCalled();
  });
});

// The Pan's callbacks are worklets, which the Reanimated mock never receives native events for, so the tests call the
// registered gesture's own handlers in the order the gesture system would.
type Touch = { x: number; y: number; absoluteX: number; absoluteY: number };
type Manager = { activate: jest.Mock; fail: jest.Mock };
type PanEvent = { translationY: number; velocityY?: number };
type PanHandlers = {
  onTouchesDown: (event: { numberOfTouches: number; allTouches: Touch[] }, manager: Manager) => void;
  onTouchesMove: (event: { numberOfTouches: number; allTouches: Touch[] }, manager: Manager) => void;
  onUpdate: (event: PanEvent) => void;
  onEnd: (event: PanEvent, success: boolean) => void;
  onFinalize: (event: PanEvent, success: boolean) => void;
};
const panHandlers = () => (getByGestureTestId('c-workout-reset-pan') as unknown as { handlers: PanHandlers }).handlers;
function drag(translationY: number, velocityY: number, success = true) {
  return act(() => {
    const pan = panHandlers();
    pan.onUpdate({ translationY: translationY / 2, velocityY });
    pan.onUpdate({ translationY, velocityY });
    pan.onEnd({ translationY, velocityY }, success);
    pan.onFinalize({ translationY, velocityY }, success);
  });
}

describe('reset sheet physics', () => {
  const spring = (velocity?: number) => ({ ...craft.spring.sheet, ...(velocity === undefined ? {} : { velocity }) });
  // Spy before rendering: a worklet captures withSpring / withTiming when its gesture is built.
  const openSheet = async (reduceMotion = false) => {
    const springs = jest.spyOn(Reanimated, 'withSpring');
    const timings = jest.spyOn(Reanimated, 'withTiming');
    await renderMargin({ initialScreen: 'workout', initialState: 'confirmed' }, reduceMotion);
    await press('c-workout-reset');
    await fireEvent(screen.getByTestId('c-workout-reset-surface'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: t.render.phoneWidth, height: 320 } } });
    return { springs, timings };
  };

  test('presents on a critically damped spring while sheet and scrim fade on timing curves', async () => {
    const { springs, timings } = await openSheet();
    expect(screen.getByTestId('c-workout-reset-sheet')).toBeTruthy();
    expect(craft.spring.sheet).toEqual({ duration: t.motion.duration.sheet, dampingRatio: 1, overshootClamping: true });
    expect(springs.mock.calls.map(([to, config]) => [to, config])).toEqual([[0, spring()]]);
    const fades = timings.mock.calls.filter(([to]) => to === 1).map(([, config]) => (config as { duration: number }).duration);
    expect(fades).toEqual(expect.arrayContaining([t.motion.duration.sheet, craft.sheet.backdropIn]));
    expect(flat('c-workout-reset-scrim').opacity).toBe(1);
  });

  test('a long drag dismisses with its release velocity and keeps every set', async () => {
    const { springs, timings } = await openSheet();
    springs.mockClear();
    timings.mockClear();
    await drag(t.gesture.sheetDismiss.dismissTravel + 20, 300);
    expect(springs.mock.calls.map(([to, config]) => [to, config])).toEqual([[t.motion.distance.sheetFrom, spring(300)]]);
    expect(timings.mock.calls.map(([to, config]) => [to, (config as { duration: number }).duration]))
      .toEqual(expect.arrayContaining([[0, craft.sheet.backdropOut], [0, t.motion.duration.sheet]]));
    expect(screen.queryByTestId('c-workout-reset-sheet')).toBeNull();
    expect(screen.getByTestId('c-workout-set-1').props.accessibilityLabel).toMatch(/Confirmed\.$/);
  });

  test('a short fast fling dismisses; a short slow drag settles back carrying its velocity', async () => {
    const { springs } = await openSheet();
    await drag(t.gesture.sheetDismiss.flingMinTravel + 8, t.gesture.sheetDismiss.dismissVelocity + 100);
    expect(screen.queryByTestId('c-workout-reset-sheet')).toBeNull();

    await press('c-workout-reset');
    springs.mockClear();
    await drag(t.gesture.sheetDismiss.flingMinTravel + 8, 200);
    expect(springs.mock.calls.map(([to, config]) => [to, config])).toEqual([[0, spring(200)]]);
    expect(screen.getByTestId('c-workout-reset-sheet')).toBeTruthy();
    expect(flat('c-workout-reset-surface').transform).toEqual([{ translateY: 0 }]);
  });

  test('an interrupted drag past the dismiss travel returns the sheet instead of closing it', async () => {
    const { springs } = await openSheet();
    springs.mockClear();
    await drag(t.gesture.sheetDismiss.dismissTravel + 60, 1400, false);
    expect(screen.getByTestId('c-workout-reset-sheet')).toBeTruthy();
    expect(springs).toHaveBeenCalled();
    expect(springs.mock.calls.every(([to, config]) => to === 0 && (config as { velocity: number }).velocity === 0)).toBe(true);
  });

  test('recognition keeps the C-24 thresholds: downward and vertical-dominant only', async () => {
    await openSheet();
    const touch = (x: number, y: number) => ({ numberOfTouches: 1, allTouches: [{ x, y, absoluteX: x, absoluteY: y }] });
    const attempt = (dx: number, dy: number) => {
      const manager = { activate: jest.fn(), fail: jest.fn() };
      const pan = panHandlers();
      pan.onTouchesDown(touch(200, 40), manager);
      pan.onTouchesMove(touch(200 + dx, 40 + dy), manager);
      return manager.activate.mock.calls.length ? 'active' : manager.fail.mock.calls.length ? 'failed' : 'waiting';
    };
    const { activationTravel, verticalDominance } = t.gesture.sheetDismiss;
    expect(attempt(0, activationTravel)).toBe('active');
    expect(attempt(0, -activationTravel)).toBe('failed');
    expect(attempt(activationTravel, activationTravel / verticalDominance / 2)).toBe('failed');
    expect(attempt(0, activationTravel / 2)).toBe('waiting');
  });
});

describe('Reduce Motion', () => {
  test('the sheet never moves: it dissolves in and out over reducedFade and settles instantly', async () => {
    const springs = jest.spyOn(Reanimated, 'withSpring');
    const timings = jest.spyOn(Reanimated, 'withTiming');
    await renderMargin({ initialScreen: 'workout', initialState: 'confirmed' }, true);
    await press('c-workout-reset');
    await fireEvent(screen.getByTestId('c-workout-reset-surface'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: t.render.phoneWidth, height: 320 } } });
    expect(flat('c-workout-reset-surface').transform).toEqual([{ translateY: 0 }]);
    const sheetCalls = () => timings.mock.calls.filter(([to]) => to === 0 || to === 1);
    expect(sheetCalls().map(([to, config]) => [to, (config as { duration: number }).duration]))
      .toEqual(expect.arrayContaining([[1, t.motion.duration.reducedFade]]));

    // Tracking a drag leaves sheet and scrim still; the release settles without any spring.
    await act(() => { panHandlers().onUpdate({ translationY: 40, velocityY: 200 }); });
    expect(flat('c-workout-reset-surface').transform).toEqual([{ translateY: 0 }]);
    expect(flat('c-workout-reset-scrim').opacity).toBe(1);
    await drag(40, 200);
    expect(screen.getByTestId('c-workout-reset-sheet')).toBeTruthy();
    timings.mockClear();
    await press('c-workout-reset-keep');
    expect(timings.mock.calls.map(([to, config]) => [to, (config as { duration: number }).duration]))
      .toEqual([[0, t.motion.duration.reducedFade], [0, t.motion.duration.reducedFade]]);
    expect(springs).not.toHaveBeenCalled();
    expect(screen.queryByTestId('c-workout-reset-sheet')).toBeNull();
  });

  test('a disclosure keeps its natural height and only fades', async () => {
    await renderMargin({ initialScreen: 'plan' }, true);
    await press('c-plan-day-fri');
    await scrollToY(10);
    expect(flat('c-disclosure').height).toBeUndefined();
  });
});

describe('row disclosure', () => {
  test('animates height with opacity once it has opened', async () => {
    const timings = jest.spyOn(Reanimated, 'withTiming');
    await renderMargin({ initialScreen: 'plan' });
    await press('c-plan-day-fri');
    expect(timings.mock.calls.map(([to, config]) => [to, (config as { duration: number }).duration])).toContainEqual([1, t.motion.duration.expand]);
    await scrollToY(10);
    expect(flat('c-disclosure')).toMatchObject({ opacity: 1, overflow: 'hidden' });
    expect(flat('c-disclosure').height).toBe(0);
  });
});

describe('reset sheet focus', () => {
  test('mounting a page never moves focus; closing returns it to the opener, or to the title after Start over', async () => {
    const focus = jest.spyOn(AccessibilityInfo, 'setAccessibilityFocus');
    await renderMargin({ initialScreen: 'workout', initialState: 'confirmed' });
    await frames();
    expect(focus).not.toHaveBeenCalled();

    await press('c-workout-reset');
    await frames();
    expect(focusedIds(focus)).toEqual(['c-workout-reset-title']);
    focus.mockClear();
    await press('c-workout-reset-keep');
    await frames();
    expect(focusedIds(focus)).toEqual(['c-workout-reset']);

    await press('c-workout-reset');
    await frames();
    focus.mockClear();
    await press('c-workout-reset-confirm');
    await frames();
    expect(screen.queryByTestId('c-workout-reset')).toBeNull();
    expect(focusedIds(focus)).toEqual(['c-workout-title']);
  });
});

describe('large text (stacked margin)', () => {
  test('the action rail grows with its labels instead of clipping at its resting height', async () => {
    await renderMargin({ initialScreen: 'workout', initialState: 'confirmed' });
    expect(flat('c-workout-rail')).toMatchObject({ height: t.layout.actionRailHeight, flexDirection: 'row' });
    await cleanup();

    setFontScale(2);
    await renderMargin({ initialScreen: 'workout', initialState: 'confirmed' });
    const rail = flat('c-workout-rail');
    expect(rail).toMatchObject({ minHeight: t.layout.actionRailHeight, flexDirection: 'column' });
    expect(rail.height).toBeUndefined();
  });

  test('Progress segments list vertically and tally values keep their full width', async () => {
    setFontScale(2);
    await renderMargin({ initialScreen: 'progress' });
    expect(flat('c-progress-metric-list').flexDirection).toBe('column');
    expect(flat('c-progress-metric-sets')).toMatchObject({ borderRightWidth: 0, borderBottomWidth: t.border.control });
    await press('c-progress-metric-minutes');
    const value = flat('c-progress-week-0-value');
    expect(value.minWidth).toBe(t.size.tallyValueWidth);
    expect(value.width).toBeUndefined();
  });

  test('the sheet puts Close above the title and the showcase swatches stay on screen', async () => {
    setFontScale(2);
    await renderMargin({ initialScreen: 'workout', initialState: 'confirmed' });
    await press('c-workout-reset');
    expect(flat('c-workout-reset-title-row').flexDirection).toBe('column-reverse');
    await cleanup();

    await renderMargin({ showcase: true });
    const swatch = flat('c-showcase-swatch-role-surface-page');
    expect(swatch.position).toBeUndefined();
    expect(swatch.left).toBeUndefined();
  });
});

describe('press feedback', () => {
  test('a button scales from the press itself; Reduce Motion keeps the pressed color without scale', async () => {
    const timings = jest.spyOn(Reanimated, 'withTiming');
    await renderMargin({ initialScreen: 'today' });
    timings.mockClear();
    await fireEvent(screen.getByTestId('c-today-start'), 'pressIn');
    expect(timings.mock.calls.map(([to, config]) => [to, (config as { duration: number }).duration])).toEqual([[t.motion.scale.press, t.motion.duration.press]]);
    await fireEvent(screen.getByTestId('c-today-start'), 'pressOut');
    expect(timings.mock.calls[1]?.[0]).toBe(1);
    await cleanup();

    await renderMargin({ initialScreen: 'today' }, true);
    timings.mockClear();
    await fireEvent(screen.getByTestId('c-today-start'), 'pressIn');
    expect(timings.mock.calls.map(([to]) => to)).toEqual([1]);
  });
});

describe('set confirmation', () => {
  // [value, duration] of each timed animation, and the animation each delay holds back.
  const timed = (spy: { mock: { calls: unknown[][] } }) => spy.mock.calls.map(([to, config]) => [to, (config as { duration: number }).duration]);

  test('the tick draws first and the highlighter sweep waits for it', async () => {
    await renderMargin({ initialScreen: 'workout' });
    const timings = jest.spyOn(Reanimated, 'withTiming');
    const delays = jest.spyOn(Reanimated, 'withDelay');
    timings.mockClear();
    delays.mockClear();
    await press('c-workout-confirm');
    // One delay in the whole confirmation: the sweep, held back by a tick's length. The tick itself starts at once.
    expect(delays.mock.calls.map(([delay]) => delay)).toEqual([craft.confirm.sweepAfterTick]);
    expect(craft.confirm.sweepAfterTick).toBe(t.motion.duration.tick);
    const sweep = timings.mock.results[timings.mock.calls.findIndex(([to, config]) => to === 1 && (config as { duration: number }).duration === t.motion.duration.swipe)]?.value;
    expect(delays.mock.calls[0]?.[1]).toBe(sweep);
    expect(timed(timings)).toContainEqual([1, t.motion.duration.tick]);
    expect(timed(timings)).toContainEqual([1, t.motion.duration.swipe]);
    // Tick and sweep together stay inside the 400 ms budget for a confirmation.
    expect(craft.confirm.sweepAfterTick + t.motion.duration.swipe).toBeLessThanOrEqual(400);
  });

  test('Reduce Motion keeps the order as two fades and never travels', async () => {
    await renderMargin({ initialScreen: 'workout' }, true);
    const timings = jest.spyOn(Reanimated, 'withTiming');
    const delays = jest.spyOn(Reanimated, 'withDelay');
    timings.mockClear();
    delays.mockClear();
    await press('c-workout-confirm');
    expect(delays.mock.calls.map(([delay]) => delay)).toEqual([craft.confirm.sweepAfterTickReduced]);
    expect(craft.confirm.sweepAfterTickReduced).toBe(t.motion.duration.reducedFade);
    // Every timed change in the confirmation is a reducedFade; none uses the swipe or tick travel durations.
    const durations = timed(timings).map(([, duration]) => duration);
    expect(durations.length).toBeGreaterThanOrEqual(2);
    expect(durations.every((duration) => duration === t.motion.duration.reducedFade)).toBe(true);
  });

  test('a set that was already confirmed is drawn at rest, with no delay', async () => {
    const delays = jest.spyOn(Reanimated, 'withDelay');
    delays.mockClear();
    await renderMargin({ initialScreen: 'workout', initialState: 'confirmed' });
    expect(delays).not.toHaveBeenCalled();
  });
});

describe('editorial chrome and type', () => {
  test('the top-bar ruling is an overlay, so scrolling never nudges the wordmark', async () => {
    await renderMargin({ initialScreen: 'today' });
    expect(flat('c-today-topbar').borderBottomWidth).toBeUndefined();
    expect(screen.queryByTestId('c-today-topbar-rule')).toBeNull();
    await scrollToY(1);
    expect(flat('c-today-topbar-rule')).toMatchObject({ position: 'absolute', bottom: 0, height: t.border.hairline });
  });

  test('the active tab indicator inks over the bar ruling at y 0 and moves without animating', async () => {
    await renderMargin({ initialScreen: 'today' });
    const hidden = { includeHiddenElements: true };
    expect(screen.getByTestId('c-tab-today-indicator', hidden)).toBeTruthy();
    expect(screen.queryByTestId('c-tab-plan-indicator', hidden)).toBeNull();
    expect(StyleSheet.flatten(screen.getByTestId('c-tab-rule', hidden).props.style)).toMatchObject({ top: 0, height: t.border.hairline });
    // Drawn after the five tab items, so the indicator covers the ruling (and a pressed wash never hides it).
    const bar = screen.getByTestId('c-tab-rule', hidden).parent;
    expect(bar?.children.map((child) => typeof child === 'string' ? child : child.props.testID).slice(0, 6))
      .toEqual(['c-tab-today', 'c-tab-plan', 'c-tab-workout', 'c-tab-coach', 'c-tab-progress', 'c-tab-rule']);
    await press('c-tab-plan');
    const indicator = StyleSheet.flatten(screen.getByTestId('c-tab-plan-indicator', hidden).props.style);
    expect(screen.queryByTestId('c-tab-today-indicator', hidden)).toBeNull();
    // C-23: switching tabs does not animate, so the indicator is a plain resting shape.
    expect(indicator).toEqual({ width: t.size.tabIndicatorWidth, height: t.size.tabIndicatorHeight, backgroundColor: t.role.line.selected });
  });

  test('numeric meta text uses tabular figures; reading text uses the editorial line-break strategy', async () => {
    await renderMargin({ initialScreen: 'workout' });
    expect(flat('c-workout-context').fontVariant).toEqual(['tabular-nums']);
    expect(flat('c-workout-lead').fontVariant).toBeUndefined();
    expect(screen.getByTestId('c-workout-title').props.lineBreakStrategyIOS).toBe('standard');
    expect(screen.getByText('Workout').props.lineBreakStrategyIOS).toBe('none');
  });

  // Schibsted Grotesk's tabular feature also widens the period and comma, so only the figures of a line are tabular.
  test('a meta line with no figure takes no numeric feature, so its punctuation sits tight', async () => {
    await renderMargin({ initialScreen: 'workout' });
    const guide = screen.getByText('The target is a guide.\nRecord what you did.');
    expect(StyleSheet.flatten(guide.props.style).fontVariant).toBeUndefined();
    expect(guide.props.children).toBe('The target is a guide.\nRecord what you did.');
  });

  test('a meta line that mixes figures and punctuation keeps its figures tabular and sets the rest proportional', async () => {
    await renderMargin({ initialScreen: 'workout' });
    const context = screen.getByTestId('c-workout-context');
    const runs = React.Children.toArray(context.props.children) as (string | React.ReactElement<{ children: string; style: object }>)[];
    const text = runs.map((run) => typeof run === 'string' ? run : run.props.children).join('');
    expect(text).toMatch(/\d/);
    expect(runs.length).toBeGreaterThan(1);
    for (const run of runs) {
      // A bare string inherits the line's tabular figures; a wrapped run is the text between them.
      if (typeof run === 'string') expect(run).toMatch(/^\d+$/);
      else {
        expect(run.props.children).not.toMatch(/\d/);
        expect(run.props.style).toEqual({ fontVariant: ['proportional-nums'] });
      }
    }
    // The line still reads as one string to assistive technology and to a text query.
    expect(screen.getByText(text)).toBe(context);
  });

  test('a label with figures and no punctuation is left as one tabular string', async () => {
    await renderMargin({ initialScreen: 'workout' });
    const label = screen.getByText('Confirm set 1');
    expect(label.props.children).toBe('Confirm set 1');
    expect(StyleSheet.flatten(label.props.style).fontVariant).toEqual(['tabular-nums']);
  });
});
