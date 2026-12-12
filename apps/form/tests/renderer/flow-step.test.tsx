// FlowStep: the incoming-only step container shared by Body, Auth and in-sheet pages. The Reanimated mock resolves an
// animation to its target at once, so the shared values' writes are recorded instead: a step change writes its starting
// offset first and its target second. Nothing here proves how the motion looks or feels on a device.
import React, { useEffect, type ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo, Pressable, Text } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { FlowStep, STEP_DISTANCE, StepTitle, useFocusTitleOnChange, type FlowDirection } from '../../src/features/shared/flowStep';
import { MotionProvider } from '../../src/features/shared/motionProvider';

// The test renderer has no native tags, so findNodeHandle would return null and focus could never be observed.
jest.mock('react-native/Libraries/ReactNative/RendererProxy', () => ({
  ...jest.requireActual<object>('react-native/Libraries/ReactNative/RendererProxy'),
  findNodeHandle: (ref: unknown) => (ref ? 7 : null),
}));

const Reanimated = jest.requireMock('react-native-reanimated') as {
  useSharedValue: (initial: unknown) => { value: unknown };
  withSpring: (toValue: unknown) => unknown;
};

type Log = { initial: unknown; writes: unknown[] };
/** One entry per shared value in creation order: FlowStep creates the offset first, then the opacity. */
function recordSharedValues() {
  const log: Log[] = [];
  jest.spyOn(Reanimated, 'useSharedValue').mockImplementation(((initial: unknown) => {
    const holder = React.useRef<{ value: unknown } | null>(null);
    if (!holder.current) {
      const entry: Log = { initial, writes: [] };
      log.push(entry);
      let current = initial;
      holder.current = { get value() { return current; }, set value(next: unknown) { current = next; entry.writes.push(next); } };
    }
    return holder.current;
  }) as never);
  return log;
}

let mounts = 0;
function Probe() {
  useEffect(() => { mounts++; }, []);
  return <Text testID="probe">content</Text>;
}

const step = (props: { stepKey: string; direction: FlowDirection; resetKey?: number; reduce?: boolean; onPress?: () => void }): ReactElement => (
  <MotionProvider reduceMotion={props.reduce ?? false}>
    <FlowStep stepKey={props.stepKey} direction={props.direction} resetKey={props.resetKey} testID="step">
      <Probe />
      <Pressable testID="press" onPress={props.onPress}><Text>Press</Text></Pressable>
    </FlowStep>
  </MotionProvider>
);

beforeEach(() => { mounts = 0; });
afterEach(() => { jest.restoreAllMocks(); });

describe('FlowStep', () => {
  test('the first mount shows the step at rest and writes nothing', async () => {
    const log = recordSharedValues();
    await render(step({ stepKey: 'a', direction: 'forward' }));
    expect(log).toHaveLength(2);
    expect(log[0]).toEqual({ initial: 0, writes: [] });
    expect(log[1]).toEqual({ initial: 1, writes: [] });
    expect(screen.getByTestId('probe')).toBeTruthy();
  });

  test('a forward step enters from the right, a back step from the left, and a fade-only step from where it is', async () => {
    const log = recordSharedValues();
    const view = await render(step({ stepKey: 'a', direction: 'forward' }));
    await view.rerender(step({ stepKey: 'b', direction: 'forward' }));
    expect(log[0].writes).toEqual([STEP_DISTANCE, 0]);
    expect(log[1].writes).toEqual([0, 1]);
    await view.rerender(step({ stepKey: 'c', direction: 'back' }));
    expect(log[0].writes).toEqual([STEP_DISTANCE, 0, -STEP_DISTANCE, 0]);
    await view.rerender(step({ stepKey: 'd', direction: 'none' }));
    expect(log[0].writes).toEqual([STEP_DISTANCE, 0, -STEP_DISTANCE, 0, 0, 0]);
    expect(log[1].writes).toEqual([0, 1, 0, 1, 0, 1]);
    expect(STEP_DISTANCE).toBe(24);
  });

  test('rendering again with the same step does not animate', async () => {
    const log = recordSharedValues();
    const view = await render(step({ stepKey: 'a', direction: 'forward' }));
    await view.rerender(step({ stepKey: 'a', direction: 'forward' }));
    await view.rerender(step({ stepKey: 'a', direction: 'back' }));
    expect(log[0].writes).toEqual([]);
    expect(log[1].writes).toEqual([]);
  });

  test('the content is mounted once: a step change never remounts it', async () => {
    const view = await render(step({ stepKey: 'a', direction: 'forward' }));
    await view.rerender(step({ stepKey: 'b', direction: 'forward' }));
    await view.rerender(step({ stepKey: 'c', direction: 'back' }));
    expect(mounts).toBe(1);
  });

  test('a new step is interactive from its first frame', async () => {
    const onPress = jest.fn();
    const view = await render(step({ stepKey: 'a', direction: 'forward', onPress }));
    await view.rerender(step({ stepKey: 'b', direction: 'forward', onPress }));
    await fireEvent.press(screen.getByTestId('press'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test('a reset key shows the content at rest with no travel, even when the step changed in the same render', async () => {
    const log = recordSharedValues();
    const view = await render(step({ stepKey: 'a', direction: 'forward', resetKey: 1 }));
    await view.rerender(step({ stepKey: 'b', direction: 'forward', resetKey: 2 }));
    expect(log[0].writes).toEqual([0]);
    expect(log[1].writes).toEqual([1]);
    // The step the reset landed on is now the baseline: the next real step animates as usual.
    await view.rerender(step({ stepKey: 'c', direction: 'forward', resetKey: 2 }));
    expect(log[0].writes).toEqual([0, STEP_DISTANCE, 0]);
  });

  test('under Reduce Motion a step change is a short fade with no travel at all', async () => {
    const log = recordSharedValues();
    const view = await render(step({ stepKey: 'a', direction: 'forward', reduce: true }));
    // Mounting under Reduce Motion settles the values at rest once; only what follows is the step change.
    log.forEach((entry) => entry.writes.splice(0));
    await view.rerender(step({ stepKey: 'b', direction: 'forward', reduce: true }));
    await view.rerender(step({ stepKey: 'c', direction: 'back', reduce: true }));
    expect(log[0].writes.every((value) => value === 0)).toBe(true);
    expect(log[1].writes).toEqual([0, 1, 0, 1]);
  });

  test('turning Reduce Motion on mid-step lands the content at rest', async () => {
    const log = recordSharedValues();
    const view = await render(step({ stepKey: 'a', direction: 'forward', reduce: false }));
    await view.rerender(step({ stepKey: 'a', direction: 'forward', reduce: true }));
    expect(log[0].writes).toEqual([0]);
    expect(log[1].writes).toEqual([1]);
  });

  test('a step that arrives mid-flight continues from where the last one is instead of restarting', async () => {
    const log = recordSharedValues();
    // A spring that has not landed: the offset stays where it is, so the next step finds it in flight.
    jest.spyOn(Reanimated, 'withSpring').mockReturnValue(10);
    const view = await render(step({ stepKey: 'a', direction: 'forward' }));
    await view.rerender(step({ stepKey: 'b', direction: 'forward' }));
    expect(log[0].writes).toEqual([STEP_DISTANCE, 10]);
    await view.rerender(step({ stepKey: 'c', direction: 'back' }));
    // No jump to -24: the retarget only restarts the spring from the current offset.
    expect(log[0].writes).toEqual([STEP_DISTANCE, 10, 10]);
  });
});

describe('StepTitle and focus', () => {
  const frames: FrameRequestCallback[] = [];
  beforeEach(() => {
    frames.length = 0;
    jest.spyOn(globalThis, 'requestAnimationFrame').mockImplementation((callback: FrameRequestCallback) => { frames.push(callback); return frames.length; });
  });

  function Titled({ stepKey }: { stepKey: string }) {
    useFocusTitleOnChange(stepKey, 'title-id');
    return <StepTitle text={`Title ${stepKey}`} testID="title-id" />;
  }

  test('a step title is a header with the testID the screen asks for', async () => {
    await render(<Titled stepKey="a" />);
    const title = screen.getByTestId('title-id');
    expect(title.props.accessibilityRole).toBe('header');
    expect(String(title.props.children)).toBe('Title a');
  });

  test('focus moves to the title after the frame that changed the step, never on mount', async () => {
    // The React Native jest mock is one shared jest.fn, so clear calls left by earlier tests.
    const focus = jest.spyOn(AccessibilityInfo, 'setAccessibilityFocus').mockImplementation(() => undefined);
    focus.mockClear();
    const view = await render(<Titled stepKey="a" />);
    expect(frames).toHaveLength(0);
    await view.rerender(<Titled stepKey="a" />);
    expect(frames).toHaveLength(0);
    await view.rerender(<Titled stepKey="b" />);
    expect(frames).toHaveLength(1);
    await act(async () => { frames.splice(0).forEach((frame) => frame(0)); });
    expect(focus).toHaveBeenCalledTimes(1);
    expect(focus).toHaveBeenCalledWith(7);
  });

  test('a screen with no registered title stays silent when the step changes', async () => {
    // The React Native jest mock is one shared jest.fn, so clear calls left by earlier tests.
    const focus = jest.spyOn(AccessibilityInfo, 'setAccessibilityFocus').mockImplementation(() => undefined);
    focus.mockClear();
    function Untitled({ stepKey }: { stepKey: string }) {
      useFocusTitleOnChange(stepKey, 'not-registered');
      return <Text>plain</Text>;
    }
    const view = await render(<Untitled stepKey="a" />);
    await view.rerender(<Untitled stepKey="b" />);
    await act(async () => { frames.splice(0).forEach((frame) => frame(0)); });
    expect(focus).not.toHaveBeenCalled();
  });
});
