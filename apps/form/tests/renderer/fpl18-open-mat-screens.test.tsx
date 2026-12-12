// FPL-18: Open Mat (variant A) flagship screens. Every root and declared fixture state renders under normal
// motion and Reduce Motion at standard and large text; state swaps reveal; Reduce Motion never translates and,
// switched on mid-flight, snaps running reveals and a travelling return-to-top to their end; haptics stay
// disciplined; each root keeps its own scroll offset.
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo, ScrollView, StyleSheet } from 'react-native';
import * as Haptics from 'expo-haptics';
import type { ReactElement } from 'react';
import type { ScreenId } from '../../src/types';
import VariantApp from '../../src/variants/a';
import { FIXTURE_STATES, hapticFor, initialState, launchState, reducer, scrollIntent, type Action, type State } from '../../src/variants/a/model';
import { revealPlan } from '../../src/variants/a/screens';
import { TextScaleOverride } from '../../src/variants/a/theme';
import { tokens } from '../../src/variants/a/tokens';

/*
 * Reanimated test double: the stock mock, with shared values that persist across renders and an optional "frozen"
 * mode in which a started animation stays at its first frame until `finishAll()`. That makes an in-flight reveal
 * observable (its style is recomputed on the next render) and lets a test switch Reduce Motion on mid-flight.
 */
jest.mock('react-native-reanimated', () => {
  const base = require('react-native-reanimated/mock') as Record<string, unknown>;
  const React = require('react') as typeof import('react');
  type MockAnimation = { __animation: true; toValue: number; callback?: (finished: boolean) => void };
  type MockCell = { value: unknown; animation: MockAnimation | null };
  const isAnimation = (value: unknown): value is MockAnimation => typeof value === 'object' && value !== null && (value as MockAnimation).__animation === true;
  const running = new Set<MockCell>();
  const control = { frozen: false };
  const start = (toValue: number, callback?: (finished: boolean) => void): unknown => {
    if (!control.frozen) {
      callback?.(true);
      return toValue;
    }
    return { __animation: true, toValue, callback };
  };
  function useSharedValue(init: unknown) {
    const ref = React.useRef<unknown>(null);
    if (ref.current === null) {
      const cell: MockCell = { value: init, animation: null };
      ref.current = new Proxy(cell, {
        get(target, prop) {
          if (prop === 'value') return target.value;
          if (prop === '__cell') return target;
          if (prop === 'get') return () => target.value;
          if (prop === 'set') return (next: unknown) => { target.value = next; };
          return undefined;
        },
        set(target, prop, next) {
          if (prop !== 'value') return false;
          if (isAnimation(next)) {
            target.animation = next;
            running.add(target);
          } else {
            target.animation = null;
            running.delete(target);
            target.value = next;
          }
          return true;
        },
      });
    }
    return ref.current;
  }
  const cancelAnimation = jest.fn((shared: { __cell?: MockCell }) => {
    const cell = shared.__cell;
    if (!cell) return;
    cell.animation = null;
    running.delete(cell);
  });
  const finishAll = () => {
    for (const cell of [...running]) {
      const animation = cell.animation;
      running.delete(cell);
      cell.animation = null;
      if (animation) {
        cell.value = animation.toValue;
        animation.callback?.(true);
      }
    }
  };
  return {
    ...base,
    useSharedValue,
    cancelAnimation,
    withTiming: (toValue: number, _config?: unknown, callback?: (finished: boolean) => void) => start(toValue, callback),
    withSpring: (toValue: number, _config?: unknown, callback?: (finished: boolean) => void) => start(toValue, callback),
    withDelay: (_delay: number, animation: unknown) => animation,
    __motion: { control, finishAll, running: () => running.size },
  };
});

type MotionDouble = { control: { frozen: boolean }; finishAll: () => void; running: () => number };
const reanimated = require('react-native-reanimated') as { cancelAnimation: jest.Mock; __motion: MotionDouble };
const motion = reanimated.__motion;
const scrollTo = (ScrollView.prototype as unknown as { scrollTo: jest.Mock }).scrollTo;

// Every live 'reduceMotionChanged' subscriber, as AccessibilityInfo keeps them on a device: the variant's preferences
// and each shared primitive that reads Reduce Motion without a MotionProvider above it all hear one system change.
const reduceMotionListeners = new Set<(enabled: boolean) => void>();
const reduceMotionChanged = (enabled: boolean) => { reduceMotionListeners.forEach((listener) => listener(enabled)); };

function systemReduceMotion(enabled: boolean) {
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(enabled);
  jest.spyOn(AccessibilityInfo, 'addEventListener').mockImplementation(((event: string, callback: (value: boolean) => void) => {
    if (event !== 'reduceMotionChanged') return { remove: () => undefined };
    reduceMotionListeners.add(callback);
    return { remove: () => { reduceMotionListeners.delete(callback); } };
  }) as typeof AccessibilityInfo.addEventListener);
}

/** Standard text is pinned to ×1: the Jest Dimensions mock otherwise reports a system text scale of 2. */
const STANDARD = 1;
const LARGE = tokens.accessibility.largeTextScale;

async function mount(props: { initialScreen?: ScreenId; initialState?: string; fontScale?: number } = {}) {
  const tree: ReactElement = (
    <TextScaleOverride fontScale={props.fontScale ?? STANDARD}>
      <VariantApp initialScreen={props.initialScreen} initialState={props.initialState} />
    </TextScaleOverride>
  );
  await render(tree);
  // Let the Reduce Motion query resolve into the variant's live preferences.
  await act(async () => { await Promise.resolve(); });
}

/** Behind a modal sheet the root is hidden from accessibility, so lookups include hidden elements. */
const hidden = { includeHiddenElements: true } as const;
const flat = (testID: string) => StyleSheet.flatten(screen.getByTestId(testID, hidden).props.style) as { opacity?: number; transform?: unknown[] };
const press = (testID: string) => fireEvent.press(screen.getByTestId(testID));

beforeEach(() => {
  reduceMotionListeners.clear();
  motion.control.frozen = false;
  reanimated.cancelAnimation.mockClear();
  scrollTo.mockClear();
  jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined);
  jest.spyOn(Haptics, 'impactAsync').mockResolvedValue(undefined);
  jest.spyOn(Haptics, 'selectionAsync').mockResolvedValue(undefined);
  jest.spyOn(Haptics, 'notificationAsync').mockResolvedValue(undefined);
  systemReduceMotion(false);
});

afterEach(async () => {
  motion.finishAll();
  motion.control.frozen = false;
  await cleanup();
});

/* ---------------- pure decisions ---------------- */

describe('Open Mat interaction model', () => {
  const run = (state: State, action: Action) => ({ prev: state, next: reducer(state, action), action });

  test('haptics: one light impact for confirm, apply and save; a selection tick for a new day or week; everything else silent', () => {
    const workout = launchState('workout');
    const confirmed = run(workout, { type: 'confirm-set', now: 0 });
    expect(hapticFor(confirmed.prev, confirmed.next, confirmed.action)).toBe('light');
    // A second tap on the same set is a no-op and stays silent.
    const again = run(confirmed.next, { type: 'confirm-set', now: 0 });
    expect(hapticFor(again.prev, again.next, again.action)).toBeNull();
    const stepped = run(workout, { type: 'step', field: 'reps', direction: 1 });
    expect(hapticFor(stepped.prev, stepped.next, stepped.action)).toBeNull();
    const rested = run(confirmed.next, { type: 'end-rest' });
    expect(hapticFor(rested.prev, rested.next, rested.action)).toBeNull();

    const today = initialState();
    const applied = run({ ...today, sheet: 'adjust', sheetFrom: 'today' }, { type: 'apply-short' });
    expect(hapticFor(applied.prev, applied.next, applied.action)).toBe('light');
    const undone = run(applied.next, { type: 'undo-short' });
    expect(hapticFor(undone.prev, undone.next, undone.action)).toBeNull();

    const day = run(today, { type: 'select-day', id: 'fri' });
    expect(hapticFor(day.prev, day.next, day.action)).toBe('selection');
    const sameDay = run(today, { type: 'select-day', id: today.selectedDay });
    expect(hapticFor(sameDay.prev, sameDay.next, sameDay.action)).toBeNull();
    const week = run(today, { type: 'select-week', week: 0 });
    expect(hapticFor(week.prev, week.next, week.action)).toBe('selection');
    const tab = run(today, { type: 'tab', to: 'progress' });
    expect(hapticFor(tab.prev, tab.next, tab.action)).toBeNull();

    const saved = run({ ...confirmed.next, sheet: 'finish' }, { type: 'save' });
    expect(hapticFor(saved.prev, saved.next, saved.action)).toBe('light');
  });

  test('scroll intent: switches restore, in-place changes keep, re-selecting or arriving at a fresh notice goes to the top', () => {
    const today = initialState();
    const toPlan = run(today, { type: 'tab', to: 'plan' });
    expect(scrollIntent(toPlan.prev, toPlan.next, toPlan.action)).toBe('restore');
    const reselect = run(today, { type: 'tab', to: 'today' });
    expect(scrollIntent(reselect.prev, reselect.next, reselect.action)).toBe('top');
    const inPlace = run(today, { type: 'toggle-history' });
    expect(scrollIntent(inPlace.prev, inPlace.next, inPlace.action)).toBe('keep');
    const workout = reducer(launchState('workout'), { type: 'confirm-set', now: 0 });
    const saved = run({ ...workout, sheet: 'finish' }, { type: 'save' });
    expect(saved.next.tab).toBe('progress');
    expect(scrollIntent(saved.prev, saved.next, saved.action)).toBe('top');
  });

  test('reveal plan: an 8 pt rise over motion.confirm, or a motion.reduced fade with no travel under Reduce Motion', () => {
    expect(revealPlan(false)).toEqual({ distance: 8, fadeMs: tokens.motion.confirm, spring: true });
    expect(revealPlan(true)).toEqual({ distance: 0, fadeMs: tokens.motion.reduced, spring: false });
  });
});

/* ---------------- every root and state ---------------- */

const ROOTS = Object.keys(FIXTURE_STATES) as ScreenId[];
const SHEET_FOR: Partial<Record<string, string>> = { 'workout:finish-review': 'a-finish-review', 'coach:review': 'a-adjust-review' };

describe.each([
  ['normal motion', false],
  ['Reduce Motion', true],
])('every Open Mat root and declared state (%s)', (_label, reduced) => {
  for (const root of ROOTS) {
    for (const fixture of FIXTURE_STATES[root]) {
      test.each([['standard text', STANDARD], ['AX large text', LARGE]])(`${root} · ${fixture} · %s`, async (_size, fontScale) => {
        systemReduceMotion(reduced);
        await mount({ initialScreen: root, initialState: fixture, fontScale });
        expect(screen.getByTestId(`a-screen-${root}`, hidden)).toBeTruthy();
        expect(screen.getByTestId('a-tabbar', hidden)).toBeTruthy();
        const sheet = SHEET_FOR[`${root}:${fixture}`];
        if (sheet) expect(screen.getByTestId(sheet)).toBeTruthy();
        // The launch root never reveals: it is the first thing on screen.
        expect(flat('a-tab-content').opacity).toBe(1);
        expect(flat('a-tab-content').transform === undefined).toBe(reduced);
      });
    }
  }
});

/* ---------------- motion ---------------- */

describe('reveals', () => {
  test('a tab switch reveals the incoming root with a rise; switching Reduce Motion on mid-flight snaps it to the end', async () => {
    await mount();
    motion.control.frozen = true;
    await press('a-tab-plan');
    expect(screen.getByTestId('a-screen-plan')).toBeTruthy();
    // A later render shows the reveal still at its first frame: transparent and 8 pt low.
    await press('a-day-fri');
    expect(flat('a-tab-content').opacity).toBe(0);
    expect(flat('a-tab-content').transform).toEqual([{ translateY: 8 }]);
    expect(motion.running()).toBeGreaterThan(0);

    await act(() => reduceMotionChanged(true));
    expect(reanimated.cancelAnimation).toHaveBeenCalled();
    expect(motion.running()).toBe(0);
    await press('a-day-mon');
    expect(flat('a-tab-content').opacity).toBe(1);
    expect(flat('a-tab-content').transform).toBeUndefined();
  });

  test('under Reduce Motion a tab switch only fades: no travel at any frame', async () => {
    systemReduceMotion(true);
    await mount();
    motion.control.frozen = true;
    await press('a-tab-progress');
    await press('a-week-0');
    expect(flat('a-tab-content').opacity).toBe(0);
    expect(flat('a-tab-content').transform).toBeUndefined();
    motion.finishAll();
    await press('a-week-1');
    expect(flat('a-tab-content').opacity).toBe(1);
  });

  test('Workout state swaps reveal in place: active → resting → ready, with the set chips untouched', async () => {
    await mount({ initialScreen: 'workout' });
    expect(flat('a-workout-state').opacity).toBe(1);
    motion.control.frozen = true;
    await press('a-confirm-set');
    expect(screen.getByTestId('a-rest-panel')).toBeTruthy();
    // Next render (re-selecting the tab): the resting block is mid-reveal, 8 pt low.
    await press('a-tab-workout');
    expect(flat('a-workout-state').opacity).toBe(0);
    expect(flat('a-workout-state').transform).toEqual([{ translateY: 8 }]);
    expect(screen.getByTestId('a-set-1')).toBeTruthy();
    motion.finishAll();
    await press('a-rest-skip');
    expect(screen.getByTestId('a-next-set')).toBeTruthy();
    motion.finishAll();
    await press('a-tab-workout');
    expect(flat('a-workout-state').opacity).toBe(1);
    expect(flat('a-workout-state').transform).toEqual([{ translateY: 0 }]);
  });

  test('blocks mounted with a page stay still; a coach reply added later reveals, and earlier replies do not replay', async () => {
    await mount({ initialScreen: 'coach' });
    motion.control.frozen = true;
    await press('a-coach-explain-prompt');
    expect(screen.getByTestId('a-coach-reply')).toBeTruthy();
    // The prompt and the user's own message.
    expect(screen.getAllByText('Why these movements?')).toHaveLength(2);
    await press('a-tab-coach');
    expect(flat('a-coach-entry-0').opacity).toBe(0);
    expect(flat('a-coach-entry-1').transform).toEqual([{ translateY: 8 }]);
    motion.finishAll();
    await press('a-coach-explain-prompt');
    await press('a-tab-coach');
    expect(flat('a-coach-entry-0').opacity).toBe(1);
    expect(flat('a-coach-entry-3').opacity).toBe(0);
    // Launched with a notice already on screen (the root arrives whole): nothing reveals on its own.
    motion.finishAll();
    await cleanup();
    motion.control.frozen = true;
    await mount({ initialScreen: 'coach', initialState: 'applied' });
    expect(motion.running()).toBe(0);
  });

  test('an out-of-range stepper reveals its inline error under Reduce Motion as a fade only', async () => {
    systemReduceMotion(true);
    await mount({ initialScreen: 'workout' });
    for (let i = 0; i < 10; i += 1) await press('a-reps-decrease');
    expect(screen.getByTestId('a-workout-error')).toBeTruthy();
    expect(screen.getByText('Enter 1–99 reps.')).toBeTruthy();
    expect(screen.getByTestId('a-confirm-set').props.accessibilityState).toMatchObject({ disabled: true });
    expect(Haptics.impactAsync).not.toHaveBeenCalled();
  });
});

/* ---------------- haptics, scroll continuity ---------------- */

describe('haptics and scroll continuity', () => {
  test('confirm and save each give one light impact; day and week choices tick; steppers and tabs stay silent', async () => {
    await mount({ initialScreen: 'workout' });
    await press('a-reps-increase');
    await press('a-tab-today');
    await press('a-tab-workout');
    expect(Haptics.impactAsync).not.toHaveBeenCalled();
    expect(Haptics.selectionAsync).not.toHaveBeenCalled();
    await press('a-confirm-set');
    expect(Haptics.impactAsync).toHaveBeenCalledTimes(1);
    expect(Haptics.impactAsync).toHaveBeenLastCalledWith(Haptics.ImpactFeedbackStyle.Light);
    await press('a-tab-progress');
    await press('a-week-1');
    expect(Haptics.selectionAsync).toHaveBeenCalledTimes(1);
    await press('a-week-1');
    expect(Haptics.selectionAsync).toHaveBeenCalledTimes(1);
  });

  test('each root keeps its own offset; re-selecting a tab returns to the top, animated only with full motion', async () => {
    await mount();
    await act(() => fireEvent.scroll(screen.getByTestId('a-root-scroll'), { nativeEvent: { contentOffset: { y: 320 } } }));
    await press('a-tab-plan');
    await act(() => fireEvent(screen.getByTestId('a-root-scroll'), 'contentSizeChange', 402, 1200));
    expect(scrollTo).not.toHaveBeenCalled();
    await press('a-tab-today');
    await act(() => fireEvent(screen.getByTestId('a-root-scroll'), 'contentSizeChange', 402, 1200));
    expect(scrollTo).toHaveBeenLastCalledWith({ y: 320, animated: false });

    await press('a-tab-today');
    expect(scrollTo).toHaveBeenLastCalledWith({ y: 0, animated: true });
    // Already at the top: re-selecting again does not scroll.
    scrollTo.mockClear();
    await press('a-tab-today');
    expect(scrollTo).not.toHaveBeenCalled();
  });

  test('Reduce Motion switched on during an animated return-to-top jumps straight to the top', async () => {
    await mount({ initialScreen: 'progress' });
    await act(() => fireEvent.scroll(screen.getByTestId('a-root-scroll'), { nativeEvent: { contentOffset: { y: 500 } } }));
    await press('a-tab-progress');
    expect(scrollTo).toHaveBeenLastCalledWith({ y: 0, animated: true });
    await act(() => reduceMotionChanged(true));
    expect(scrollTo).toHaveBeenLastCalledWith({ y: 0, animated: false });

    // With Reduce Motion on, the next return-to-top never animates.
    await act(() => fireEvent.scroll(screen.getByTestId('a-root-scroll'), { nativeEvent: { contentOffset: { y: 200 } } }));
    await press('a-tab-progress');
    expect(scrollTo).toHaveBeenLastCalledWith({ y: 0, animated: false });
  });

  test('saving a workout opens Progress at the top so “Workout saved.” is in view', async () => {
    await mount({ initialScreen: 'progress' });
    await act(() => fireEvent.scroll(screen.getByTestId('a-root-scroll'), { nativeEvent: { contentOffset: { y: 480 } } }));
    await press('a-tab-workout');
    await press('a-confirm-set');
    await press('a-workout-finish');
    await press('a-finish-save');
    expect(screen.getByTestId('a-screen-progress')).toBeTruthy();
    await act(() => fireEvent(screen.getByTestId('a-root-scroll'), 'contentSizeChange', 402, 1600));
    expect(scrollTo).not.toHaveBeenCalledWith({ y: 480, animated: false });
    expect(screen.getByText('Workout saved.')).toBeTruthy();
    expect(Haptics.impactAsync).toHaveBeenCalledTimes(2);
  });
});

/* ---------------- large text layout ---------------- */

describe('large text', () => {
  test('sheet rows stack value under label at AX sizes and stay side by side at standard size', async () => {
    await mount({ initialScreen: 'workout', initialState: 'finish-review', fontScale: LARGE });
    expect(screen.getAllByTestId('a-detail-stacked')).toHaveLength(2);
    expect(screen.getByText('2 sets recorded. 9 planned sets remain unrecorded.')).toBeTruthy();
    await cleanup();
    await mount({ initialScreen: 'workout', initialState: 'finish-review' });
    expect(screen.queryAllByTestId('a-detail-stacked')).toHaveLength(0);
  });

  test('a single recorded set reads in the singular', async () => {
    await mount({ initialScreen: 'workout' });
    await press('a-confirm-set');
    await press('a-workout-finish');
    expect(screen.getByText('1 set recorded. 10 planned sets remain unrecorded.')).toBeTruthy();
    expect(screen.getByText('Save 1 recorded set')).toBeTruthy();
  });
});
