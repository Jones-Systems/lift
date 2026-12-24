import React, { useState } from 'react';
import { describe, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo, Text } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { BusyIndicator, FieldError, InlineStatus, StatusBadge, useInlineTask } from '../../src/features/shared/inline';
import { Highlight, Shake, useHighlight, useShake } from '../../src/features/shared/motionFeedback';
import { MotionProvider } from '../../src/features/shared/motionProvider';
import { Nav, StepperField, TextAnswer } from '../../src/features/shared/ui';

// RN's jest setup already mocks AccessibilityInfo, so spyOn returns the shared mock: clear earlier calls.
function spyOnAnnounce() {
  const spy = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined);
  spy.mockClear();
  return spy;
}

function deferred<T = void>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

const motion = (reduceMotion: boolean, children: React.ReactNode) => <MotionProvider reduceMotion={reduceMotion}>{children}</MotionProvider>;

describe('FieldError', () => {
  test('renders nothing for an empty message', async () => {
    const announce = spyOnAnnounce();
    await render(motion(false, <><FieldError message={null} testID="e1" /><FieldError message="" testID="e2" /><FieldError message={undefined} testID="e3" /></>));
    expect(screen.queryByTestId('e1')).toBeNull();
    expect(screen.queryByTestId('e2')).toBeNull();
    expect(screen.queryByTestId('e3')).toBeNull();
    expect(announce).not.toHaveBeenCalled();
  });

  test('is one polite alert that announces once when it appears and again when the text changes', async () => {
    const announce = spyOnAnnounce();
    const view = await render(motion(false, <FieldError message="Enter a name" testID="err" nativeID="name-error" />));
    const alert = screen.getByRole('alert');
    expect(alert.props.accessibilityLiveRegion).toBe('polite');
    expect(alert.props.accessibilityLabel).toBe('Enter a name');
    expect(screen.getByTestId('err').props.nativeID).toBe('name-error');
    expect(screen.getByText('Enter a name')).toBeTruthy();
    expect(announce).toHaveBeenCalledTimes(1);
    expect(announce).toHaveBeenLastCalledWith('Enter a name');

    await view.rerender(motion(false, <FieldError message="Enter a name" testID="err" nativeID="name-error" />));
    expect(announce).toHaveBeenCalledTimes(1);
    await view.rerender(motion(false, <FieldError message="Name is too long" testID="err" nativeID="name-error" />));
    expect(announce).toHaveBeenCalledTimes(2);
    expect(announce).toHaveBeenLastCalledWith('Name is too long');

    await view.rerender(motion(true, <FieldError message="Required" testID="err" nativeID="name-error" />));
    expect(screen.getByText('Required')).toBeTruthy();

    await view.rerender(motion(false, <FieldError message={null} testID="err" nativeID="name-error" />));
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('field integration', () => {
  function Harness({ errorMessage }: { errorMessage: string | null }) {
    const [value, setValue] = useState('');
    return <TextAnswer testID="name" label="Name" value={value} onChangeText={setValue} errorMessage={errorMessage} />;
  }

  test('TextAnswer shows the message and keeps what was typed', async () => {
    const view = await render(motion(false, <Harness errorMessage={null} />));
    expect(screen.queryByTestId('name-error')).toBeNull();
    await fireEvent.changeText(screen.getByTestId('name-input'), 'Sam');
    await view.rerender(motion(false, <Harness errorMessage="Use at least 4 characters" />));
    expect(screen.getByTestId('name-input').props.value).toBe('Sam');
    expect(screen.getByDisplayValue('Sam')).toBeTruthy();
    expect(screen.getByTestId('name-error')).toBeTruthy();
    expect(screen.getByText('Use at least 4 characters')).toBeTruthy();
    expect(screen.getByTestId('name-input').props.accessibilityHint).toBe('Use at least 4 characters');

    await view.rerender(motion(false, <Harness errorMessage={null} />));
    expect(screen.getByTestId('name-input').props.value).toBe('Sam');
    expect(screen.queryByTestId('name-error')).toBeNull();
    expect(screen.getByTestId('name-input').props.accessibilityHint).toBeUndefined();
  });

  test('TextAnswer styles the box as an error for errorMessage, like the error flag', async () => {
    const styleOf = () => JSON.stringify(screen.getByTestId('name').props.style);
    const view = await render(motion(false, <TextAnswer testID="name" value="" onChangeText={() => undefined} />));
    const plain = styleOf();
    await view.rerender(motion(false, <TextAnswer testID="name" value="" onChangeText={() => undefined} errorMessage="Required" />));
    const withMessage = styleOf();
    await view.rerender(motion(false, <TextAnswer testID="name" value="" onChangeText={() => undefined} error />));
    expect(withMessage).not.toBe(plain);
    expect(styleOf()).toBe(withMessage);
  });

  test('StepperField shows the message under the field and keeps its steps working', async () => {
    const onStep = jest.fn();
    const view = await render(motion(false, <StepperField testID="reps" label="Reps" value="8" onStep={onStep} />));
    expect(screen.queryByTestId('reps-error')).toBeNull();
    await view.rerender(motion(false, <StepperField testID="reps" label="Reps" value="8" onStep={onStep} errorMessage="Reps must be at least 1" />));
    expect(screen.getByTestId('reps-error')).toBeTruthy();
    expect(screen.getByText('Reps must be at least 1')).toBeTruthy();
    expect(screen.getByTestId('reps').props.accessibilityHint).toBe('Reps must be at least 1');
    expect(screen.getByText('8')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Increase Reps'));
    expect(onStep).toHaveBeenCalledWith(1);
  });
});

describe('StepperField entry', () => {
  // Real callers work out the next value from the one they last rendered.
  function Counter({ start = 0, max = 1000 }: { start?: number; max?: number }) {
    const [value, setValue] = useState(start);
    return <StepperField testID="weight" label="Weight" value={String(value)} onStep={d => setValue(Math.min(max, Math.max(0, value + d)))} />;
  }
  const shown = () => Number(screen.getByTestId('weight-value').props.accessibilityValue.text);
  const pass = async (ms: number) => {
    // Step in small slices so each repeat renders before the next, as it does on a device.
    for (let elapsed = 0; elapsed < ms; elapsed += 10) await act(async () => { jest.advanceTimersByTime(10); });
  };

  test('a tap is exactly one step', async () => {
    await render(motion(false, <Counter start={5} />));
    await fireEvent.press(screen.getByLabelText('Increase Weight'));
    expect(shown()).toBe(6);
    await fireEvent.press(screen.getByLabelText('Decrease Weight'));
    expect(shown()).toBe(5);
  });

  test('holding repeats single steps, speeds up, and stops on release', async () => {
    jest.useFakeTimers();
    try {
      await render(motion(false, <Counter />));
      const plus = screen.getByLabelText('Increase Weight');
      await fireEvent(plus, 'longPress');
      expect(shown()).toBe(1);
      await pass(1000);
      const early = shown();
      await pass(1000);
      const later = shown() - early;
      expect(early).toBeGreaterThan(5);
      expect(later).toBeGreaterThan(early);
      expect(later).toBeLessThanOrEqual(20);
      await fireEvent(plus, 'pressOut');
      const released = shown();
      await pass(1000);
      expect(shown()).toBe(released);
    } finally { jest.useRealTimers(); }
  });

  test('holding stays inside the caller’s limits and ends when the field goes away', async () => {
    jest.useFakeTimers();
    try {
      const view = await render(motion(false, <Counter start={3} />));
      await fireEvent(screen.getByLabelText('Decrease Weight'), 'longPress');
      await pass(2000);
      expect(shown()).toBe(0);
      const onStep = jest.fn();
      await view.rerender(motion(false, <StepperField label="Reps" value="8" onStep={onStep} />));
      await fireEvent(screen.getByLabelText('Increase Reps'), 'longPress');
      await view.unmount();
      onStep.mockClear();
      await pass(1000);
      expect(onStep).not.toHaveBeenCalled();
    } finally { jest.useRealTimers(); }
  });

  test('VoiceOver can adjust the value one step at a time, and both buttons stay available', async () => {
    await render(motion(false, <Counter start={5} />));
    const value = () => screen.getByTestId('weight-value');
    expect(value().props).toMatchObject({ accessible: true, accessibilityRole: 'adjustable', accessibilityLabel: 'Weight' });
    await fireEvent(value(), 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
    expect(shown()).toBe(6);
    await fireEvent(value(), 'accessibilityAction', { nativeEvent: { actionName: 'decrement' } });
    await fireEvent(value(), 'accessibilityAction', { nativeEvent: { actionName: 'decrement' } });
    expect(shown()).toBe(4);
    expect(screen.getByRole('button', { name: 'Increase Weight' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Decrease Weight' })).toBeTruthy();
  });
});

describe('InlineStatus', () => {
  test('retry shows busy on the button until the promise settles and ignores presses meanwhile', async () => {
    const gate = deferred();
    const onRetry = jest.fn(() => gate.promise);
    await render(motion(false, <InlineStatus tone="error" message="Upload failed" onRetry={onRetry} testID="status" />));
    const button = () => screen.getByTestId('status-retry');
    expect(button().props.accessibilityLabel).toBe('Retry');
    expect(button().props.accessibilityState).toMatchObject({ busy: false });
    await fireEvent.press(button());
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(button().props.accessibilityState).toMatchObject({ busy: true, disabled: true });
    expect(screen.getByText('Retry')).toBeTruthy();
    await fireEvent.press(button());
    expect(onRetry).toHaveBeenCalledTimes(1);
    await act(async () => { gate.resolve(); });
    expect(button().props.accessibilityState).toMatchObject({ busy: false });
    expect(screen.getByText('Upload failed')).toBeTruthy();
  });

  test('a rejected retry keeps the error, becomes retryable again and does not throw', async () => {
    const gate = deferred();
    const onRetry = jest.fn(() => gate.promise);
    await render(motion(false, <InlineStatus tone="error" message="Upload failed" onRetry={onRetry} retryLabel="Try again" testID="status" />));
    await fireEvent.press(screen.getByTestId('status-retry'));
    await act(async () => { gate.reject(new Error('still offline')); });
    expect(screen.getByText('Upload failed')).toBeTruthy();
    expect(screen.getByText('Try again')).toBeTruthy();
    expect(screen.getByTestId('status-retry').props.accessibilityState).toMatchObject({ busy: false });
    await fireEvent.press(screen.getByTestId('status-retry'));
    expect(onRetry).toHaveBeenCalledTimes(2);
  });

  test('a synchronous retry never shows busy', async () => {
    const onRetry = jest.fn<() => void>();
    await render(motion(true, <InlineStatus tone="warning" message="Offline" onRetry={onRetry} testID="status" />));
    await fireEvent.press(screen.getByTestId('status-retry'));
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('status-retry').props.accessibilityState).toMatchObject({ busy: false });
  });

  test('busy tone exposes busy state, error tone uses alert role without retry, and other tones render', async () => {
    const view = await render(motion(false, <InlineStatus tone="busy" message="Syncing" testID="status" />));
    expect(screen.getByLabelText('Syncing').props.accessibilityState).toMatchObject({ busy: true });
    for (const tone of ['success', 'info', 'warning', 'error'] as const) {
      await view.rerender(motion(false, <InlineStatus tone={tone} message={`Message ${tone}`} testID="status" />));
      expect(screen.getByText(`Message ${tone}`)).toBeTruthy();
      if (tone === 'error') {
        expect(screen.getByLabelText('Message error').props.accessibilityRole).toBe('alert');
        expect(screen.queryByTestId('status-retry')).toBeNull();
      }
    }
  });
});

describe('BusyIndicator', () => {
  test('is a labelled progressbar reporting busy, or decorative when opted in', async () => {
    const view = await render(motion(false, <BusyIndicator testID="spinner" />));
    expect(screen.getByRole('progressbar')).toBeTruthy();
    expect(screen.getByTestId('spinner').props.accessibilityLabel).toBe('Loading');
    expect(screen.getByTestId('spinner').props.accessibilityState).toEqual({ busy: true });
    await view.rerender(motion(true, <BusyIndicator testID="spinner" label="Saving workout" />));
    expect(screen.getByLabelText('Saving workout')).toBeTruthy();
    expect(screen.getByTestId('spinner').props.accessibilityState).toEqual({ busy: true });
    await view.rerender(motion(false, <BusyIndicator testID="spinner" decorative />));
    expect(screen.queryByRole('progressbar')).toBeNull();
    expect(screen.getByTestId('spinner', { includeHiddenElements: true }).props.accessibilityElementsHidden).toBe(true);
  });
});

describe('StatusBadge', () => {
  test('is decorative unless labelled', async () => {
    const view = await render(motion(false, <StatusBadge tone="error" testID="badge" />));
    expect(screen.getByTestId('badge', { includeHiddenElements: true }).props.accessibilityElementsHidden).toBe(true);
    await view.rerender(motion(false, <StatusBadge tone="success" testID="badge" accessibilityLabel="Saved" />));
    expect(screen.getByLabelText('Saved').props.accessibilityRole).toBe('image');
  });
});

describe('useInlineTask', () => {
  let task: ReturnType<typeof useInlineTask<string>>;
  function Probe() {
    task = useInlineTask<string>();
    return <Text>{task.state}</Text>;
  }

  test('moves idle → busy → success and returns the value', async () => {
    await render(<Probe />);
    expect(task.state).toBe('idle');
    const gate = deferred<string>();
    let result: Promise<string | undefined>;
    await act(async () => { result = task.run(() => gate.promise); });
    expect(task.state).toBe('busy');
    await act(async () => { gate.resolve('done'); });
    expect(await result!).toBe('done');
    expect(task.state).toBe('success');
    expect(task.error).toBeUndefined();
    await act(async () => { task.reset(); });
    expect(task.state).toBe('idle');
  });

  test('keeps the failure, resolves undefined and ignores re-entrant runs while busy', async () => {
    await render(<Probe />);
    const gate = deferred<string>();
    const work = jest.fn(() => gate.promise);
    let first: Promise<string | undefined>;
    await act(async () => { first = task.run(work); });
    let second: string | undefined = 'unset';
    await act(async () => { second = await task.run(work); });
    expect(second).toBeUndefined();
    expect(work).toHaveBeenCalledTimes(1);
    const failure = new Error('nope');
    await act(async () => { gate.reject(failure); });
    expect(await first!).toBeUndefined();
    expect(task.state).toBe('error');
    expect(task.error).toBe(failure);
    await act(async () => { await task.run(async () => 'again'); });
    expect(task.state).toBe('success');
  });

  test('reset during a run discards its outcome', async () => {
    await render(<Probe />);
    const gate = deferred<string>();
    await act(async () => { void task.run(() => gate.promise); });
    await act(async () => { task.reset(); });
    await act(async () => { gate.resolve('late'); });
    expect(task.state).toBe('idle');
  });
});

describe('motion feedback', () => {
  test('Shake, Highlight, and feedback hooks play and restart cleanly across Reduce Motion', async () => {
    for (const reduceMotion of [false, true]) {
      let shake: () => void = () => undefined;
      let highlight: (tone?: 'action' | 'success' | 'error' | 'warning') => void = () => undefined;
      function Hooks() {
        shake = useShake().shake;
        highlight = useHighlight().highlight;
        return <Text>hooks</Text>;
      }
      const view = await render(motion(reduceMotion, (
        <>
          <Shake trigger={0} testID="shake"><Text>content</Text></Shake>
          <Highlight trigger="a" tone="success" testID="hl"><Text>row</Text></Highlight>
          <Hooks />
        </>
      )));
      expect(screen.getByText('content')).toBeTruthy();
      await view.rerender(motion(reduceMotion, (
        <>
          <Shake trigger={1} testID="shake"><Text>content</Text></Shake>
          <Highlight trigger="b" tone="success" testID="hl"><Text>row</Text></Highlight>
          <Hooks />
        </>
      )));
      await view.rerender(motion(reduceMotion, (
        <>
          <Shake trigger={null} testID="shake"><Text>content</Text></Shake>
          <Highlight trigger="c" testID="hl"><Text>row</Text></Highlight>
          <Hooks />
        </>
      )));
      expect(screen.getByText('content')).toBeTruthy();
      expect(screen.getByText('row')).toBeTruthy();
      expect(() => {
        shake(); shake(); shake();
        highlight(); highlight('error'); highlight('warning');
      }).not.toThrow();
    }
  });
});

test('Back says where it goes, unless its text is already a command', async () => {
  const view = await render(<Nav back="Plans" onBack={() => {}} />);
  expect(screen.getByTestId('a-back').props.accessibilityLabel).toBe('Back to Plans');
  for (const word of ['Back', 'Cancel']) {
    await view.rerender(<Nav back={word} onBack={() => {}} />);
    expect(screen.getByTestId('a-back').props.accessibilityLabel).toBe(word);
  }
});
