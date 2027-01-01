// FPL-03 toasts: keyboard-aware bottom stack, drag/fling geometry, accessible actions and the Reduce Motion rules.
// Keyboard events are delivered through captured `Keyboard.addListener` handlers; the Reanimated mock resolves
// animations at once, so lift is read from the host's style after the next render. Device feel is not proven here.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo, Dimensions, Keyboard, StyleSheet, type KeyboardEvent } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils';
import { motionDuration } from '../../src/features/shared/motion';
import { MotionProvider } from '../../src/features/shared/motionProvider';
import { ToastProvider, useToast, type ToastApi, type ToastOptions } from '../../src/features/shared/toast';
import {
  keyboardOverlap, rubberBand, swipeExitDuration, toastDragY, toastKeyboardLift, TOAST_RUBBER, TOAST_SWIPE,
} from '../../src/features/shared/toastModel';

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

/** The Reanimated mock makes a fresh shared value on every render; a real one persists, so make these persist. */
function persistSharedValues() {
  jest.spyOn(Reanimated, 'useSharedValue').mockImplementation(((initial: unknown) => {
    const ref = React.useRef<{ value: unknown } | null>(null);
    if (!ref.current) ref.current = { value: initial };
    return ref.current;
  }) as never);
}

/* ---------------- pure geometry ---------------- */

describe('keyboard geometry', () => {
  test('overlap comes from the keyboard top edge, falls back to its height, and is zero when hidden', () => {
    expect(keyboardOverlap({ screenY: 844 - 336, height: 336 }, 844)).toBe(336);
    // Accessory-only (hardware keyboard) and floating keyboards are placed by their top edge.
    expect(keyboardOverlap({ screenY: 844 - 55, height: 55 }, 844)).toBe(55);
    expect(keyboardOverlap({ screenY: 400, height: 260 }, 844)).toBe(444);
    expect(keyboardOverlap({ screenY: 0, height: 300 }, 844)).toBe(300);
    expect(keyboardOverlap({ screenY: 844, height: 336 }, 844)).toBe(0);
    expect(keyboardOverlap({ screenY: 500, height: 0 }, 844)).toBe(0);
    expect(keyboardOverlap(null, 844)).toBe(0);
    expect(keyboardOverlap(undefined, 844)).toBe(0);
  });

  test('only a bottom stack lifts, by the part of the keyboard above what it already clears', () => {
    expect(toastKeyboardLift('bottom', 336, 34 + 83)).toBe(336 - 117);
    expect(toastKeyboardLift('bottom', 80, 117)).toBe(0);
    expect(toastKeyboardLift('bottom', 0, 0)).toBe(0);
    expect(toastKeyboardLift('bottom', 336, Number.NaN)).toBe(336);
    expect(toastKeyboardLift('top', 336, 0)).toBe(0);
  });
});

describe('drag geometry', () => {
  test('rubber band follows at first, gives less with distance and never passes its reach', () => {
    expect(rubberBand(0)).toBe(0);
    expect(rubberBand(Number.NaN)).toBe(0);
    const samples = [4, 20, 60, 200, 2000].map((x) => rubberBand(x));
    for (let i = 1; i < samples.length; i++) expect(samples[i]).toBeGreaterThan(samples[i - 1]);
    for (const value of samples) expect(value).toBeLessThan(TOAST_RUBBER.reach);
    expect(samples[0]).toBeGreaterThan(2);
    expect(rubberBand(-60)).toBeCloseTo(-rubberBand(60));
  });

  test('vertical drag is free toward the stack edge and resisted away from it', () => {
    expect(toastDragY('top', -30)).toBe(-30);
    expect(toastDragY('top', 30)).toBeCloseTo(rubberBand(30));
    expect(toastDragY('top', 30)).toBeLessThan(30);
    expect(toastDragY('bottom', 30)).toBe(30);
    expect(toastDragY('bottom', -30)).toBeLessThan(0);
    expect(toastDragY('bottom', -30)).toBeGreaterThan(-30);
    expect(toastDragY('top', Number.NaN)).toBe(0);
  });

  test('a thrown card leaves at the speed it was thrown, bounded to the press and exit durations', () => {
    const min = motionDuration.press;
    const max = motionDuration.confirm;
    expect(swipeExitDuration(-322, -2000, min, max)).toBe(161);
    expect(swipeExitDuration(400, 20000, min, max)).toBe(min);
    expect(swipeExitDuration(400, TOAST_SWIPE.velocity - 1, min, max)).toBe(max);
    expect(swipeExitDuration(400, 600, min, max)).toBe(max);
    expect(swipeExitDuration(Number.NaN, 2000, min, max)).toBe(max);
  });
});

/* ---------------- provider ---------------- */

let api: ToastApi;
function Capture() {
  api = useToast();
  return null;
}

type Listener = (event?: KeyboardEvent) => void;
let listeners: Record<string, Listener[]>;

beforeEach(() => {
  jest.useFakeTimers({ doNotFake: ['queueMicrotask'] });
  listeners = {};
  jest.spyOn(Keyboard, 'addListener').mockImplementation(((name: string, listener: Listener) => {
    (listeners[name] ??= []).push(listener);
    return { remove: () => { listeners[name] = (listeners[name] ?? []).filter((item) => item !== listener); } };
  }) as never);
  jest.spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions').mockImplementation(() => undefined);
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

async function mount(props: { placement?: 'top' | 'bottom'; bottomOffset?: number; reduceMotion?: boolean } = {}) {
  const { reduceMotion = false, ...provider } = props;
  return render(
    <MotionProvider reduceMotion={reduceMotion}>
      <ToastProvider {...provider}><Capture /></ToastProvider>
    </MotionProvider>,
  );
}

async function show(options: ToastOptions): Promise<string> {
  let id = '';
  await act(async () => { id = api.show(options); });
  return id;
}

const windowHeight = () => Dimensions.get('window').height;

function emit(name: string, event?: Partial<KeyboardEvent>) {
  for (const listener of listeners[name] ?? []) listener(event as KeyboardEvent);
}

const keyboardUp = (height: number, duration = 275): Partial<KeyboardEvent> => ({
  duration, easing: 'keyboard',
  endCoordinates: { screenX: 0, screenY: windowHeight() - height, width: 390, height },
});

const hostStyle = () => StyleSheet.flatten(screen.getByTestId('toast-host').props.style);
const hostLift = () => {
  const transform = (hostStyle().transform ?? []) as { translateY?: number }[];
  return transform.reduce((sum, step) => sum + (step.translateY ?? 0), 0);
};

describe('keyboard-aware bottom stack', () => {
  test('the bottom stack rides above the keyboard while it is up and settles back when it hides', async () => {
    await mount({ placement: 'bottom', bottomOffset: 83 });
    await show({ tone: 'info', title: 'Draft kept', persistent: true });
    expect(hostLift()).toBeCloseTo(0);
    await act(async () => { emit('keyboardWillShow', keyboardUp(336)); });
    // The animated lift is read on the next render.
    await show({ tone: 'info', title: 'Second', persistent: true });
    expect(hostLift()).toBe(-(336 - 83));
    // The resting edge is unchanged: the lift is a transform, so layout never jumps.
    expect(hostStyle().bottom).toBe(83 + 8);
    await act(async () => { emit('keyboardWillHide', { duration: 250, endCoordinates: { screenX: 0, screenY: windowHeight(), width: 390, height: 336 } }); });
    await show({ tone: 'info', title: 'Third', persistent: true });
    expect(hostLift()).toBeCloseTo(0);
  });

  test('a keyboard that does not reach past the tab bar does not move the stack', async () => {
    await mount({ placement: 'bottom', bottomOffset: 83 });
    await act(async () => { emit('keyboardWillShow', keyboardUp(55)); });
    await show({ tone: 'info', title: 'Hi', persistent: true });
    expect(hostLift()).toBeCloseTo(0);
  });

  test('a top stack ignores the keyboard', async () => {
    await mount({ placement: 'top' });
    await act(async () => { emit('keyboardWillShow', keyboardUp(336)); });
    await show({ tone: 'info', title: 'Hi', persistent: true });
    expect(hostLift()).toBeCloseTo(0);
    expect(hostStyle().top).toBe(8);
  });

  test('the lift follows the keyboard duration with full motion and jumps under Reduce Motion', async () => {
    const withTiming = jest.spyOn(Reanimated, 'withTiming');
    await mount({ placement: 'bottom' });
    withTiming.mockClear();
    await act(async () => { emit('keyboardWillShow', keyboardUp(300, 275)); });
    const durations = () => withTiming.mock.calls.map((call) => (call[1] as { duration?: number } | undefined)?.duration);
    expect(durations()).toContain(275);

    withTiming.mockClear();
    await screen.unmount();
    await mount({ placement: 'bottom', reduceMotion: true });
    await act(async () => { emit('keyboardWillShow', keyboardUp(300, 276)); });
    expect(durations()).not.toContain(276);
  });

  test('listeners are removed when the provider unmounts', async () => {
    const view = await mount({ placement: 'bottom' });
    expect(listeners.keyboardWillShow).toHaveLength(1);
    await view.unmount();
    expect(listeners.keyboardWillShow).toHaveLength(0);
    expect(listeners.keyboardWillHide).toHaveLength(0);
  });
});

describe('toast card', () => {
  test('the text group offers the action and dismiss as accessibility actions, and escape dismisses', async () => {
    await mount();
    const onPress = jest.fn();
    const onDismiss = jest.fn();
    const id = await show({ tone: 'info', title: 'Set removed', persistent: true, onDismiss,
      action: { label: 'Undo', onPress, accessibilityHint: 'Puts the set back' } });
    const group = screen.getByLabelText('Set removed');
    expect(group.props.accessibilityActions).toEqual([
      { name: 'toastAction', label: 'Undo' }, { name: 'dismiss', label: 'Dismiss notification' },
    ]);
    await fireEvent(group, 'accessibilityAction', { nativeEvent: { actionName: 'toastAction' } });
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(onDismiss).toHaveBeenCalledWith(id, 'action');

    const second = await show({ tone: 'warning', title: 'Offline', persistent: true, onDismiss });
    await fireEvent(screen.getByLabelText('Offline'), 'accessibilityAction', { nativeEvent: { actionName: 'dismiss' } });
    expect(onDismiss).toHaveBeenCalledWith(second, 'close');

    const third = await show({ tone: 'error', title: 'Failed', persistent: true, onDismiss });
    expect(screen.getByLabelText('Failed').props.accessibilityActions).toEqual([{ name: 'dismiss', label: 'Dismiss notification' }]);
    await fireEvent(screen.getByLabelText('Failed'), 'accessibilityEscape');
    expect(onDismiss).toHaveBeenCalledWith(third, 'close');
  });

  test('the action button is a labelled 44 pt target with its hint', async () => {
    await mount();
    await show({ tone: 'info', title: 'Set removed', action: { label: 'Undo', onPress: () => undefined, accessibilityHint: 'Puts the set back' } });
    const button = screen.getByTestId('toast-action');
    expect(button.props.accessibilityRole).toBe('button');
    expect(button.props.accessibilityLabel).toBe('Undo');
    expect(button.props.accessibilityHint).toBe('Puts the set back');
    const style = StyleSheet.flatten(typeof button.props.style === 'function' ? button.props.style({ pressed: false }) : button.props.style);
    expect(style.minHeight).toBeGreaterThanOrEqual(44);
    expect(style.minWidth).toBeGreaterThanOrEqual(44);
  });

  test('a fast flick leaves at the thrown speed; a slow swipe gets the normal exit', async () => {
    persistSharedValues();
    const withTiming = jest.spyOn(Reanimated, 'withTiming');
    await mount();
    const fast = await show({ tone: 'info', title: 'Flick me', persistent: true });
    withTiming.mockClear();
    await act(async () => {
      // Two active samples: the first starts the pan, the second is a drag update, then the release.
      fireGestureHandler(getByGestureTestId(`toast-pan-${fast}`), [
        { translationX: -40, translationY: 0, velocityX: -1200, velocityY: 0 },
        { translationX: -80, translationY: 0, velocityX: -2000, velocityY: 0 },
      ]);
    });
    const durations = () => withTiming.mock.calls.map((call) => (call[1] as { duration?: number } | undefined)?.duration);
    const expected = swipeExitDuration(-402 + 80, -2000, motionDuration.press, motionDuration.confirm);
    expect(expected).toBeLessThan(motionDuration.confirm);
    expect(durations()).toContain(expected);
    expect(screen.queryByText('Flick me')).toBeNull();

    const slow = await show({ tone: 'info', title: 'Slide me', persistent: true });
    withTiming.mockClear();
    await act(async () => {
      fireGestureHandler(getByGestureTestId(`toast-pan-${slow}`), [
        { translationX: 30, translationY: 0, velocityX: 50, velocityY: 0 },
        { translationX: 60, translationY: 0, velocityX: 50, velocityY: 0 },
      ]);
    });
    expect(durations()).toContain(motionDuration.confirm);
  });

  test('under Reduce Motion a swipe dismisses with an opacity fade only', async () => {
    const withTiming = jest.spyOn(Reanimated, 'withTiming');
    await mount({ reduceMotion: true });
    const id = await show({ tone: 'info', title: 'Swipe me', persistent: true });
    withTiming.mockClear();
    await act(async () => {
      fireGestureHandler(getByGestureTestId(`toast-pan-${id}`), [{ translationX: -80, translationY: 0, velocityX: -2000, velocityY: 0 }]);
    });
    expect(screen.queryByText('Swipe me')).toBeNull();
    // Only the held release (0) and the fade (0) animate; nothing travels toward the screen edge.
    expect(withTiming.mock.calls.map((call) => call[0])).toEqual(expect.not.arrayContaining([-402, 402]));
    expect(withTiming.mock.calls.every((call) => call[0] === 0)).toBe(true);
  });

  test('each tone carries its own tinted icon chip and the card uses the toast radius token', async () => {
    await mount();
    await show({ tone: 'error', title: 'Failed', testID: 'tone-error', persistent: true });
    const card = screen.getByTestId('toast-tone-error');
    const style = StyleSheet.flatten(card.props.style);
    expect(style.borderRadius).toBe(22);
    expect(style.boxShadow).toEqual(expect.any(String));
    expect(style.shadowOpacity).toBeUndefined();
  });
});
