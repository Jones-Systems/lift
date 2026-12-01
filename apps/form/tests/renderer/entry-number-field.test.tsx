import React, { useState } from 'react';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo, Dimensions, Platform, StyleSheet } from 'react-native';
import * as Haptics from 'expo-haptics';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { NumberField, numberFieldTarget, type NumberFieldProps } from '../../src/features/shared/entry';
import { checkTyped, holdRepeat, rangeMessage } from '../../src/features/shared/entry/model';
import { motionDuration } from '../../src/features/shared/motion';
import { MotionProvider } from '../../src/features/shared/motionProvider';
import { t } from '../../src/features/shared/tokens';
import * as ui from '../../src/features/shared/ui';
import { StepperField } from '../../src/features/shared/ui';

const hidden = { includeHiddenElements: true } as const;
const action = (name: string) => ({ nativeEvent: { actionName: name } });
const styleOf = (id: string) => StyleSheet.flatten(screen.getByTestId(id, hidden).props.style);

// RN's Jest setup reports a system text scale of 2 (the large-text threshold); pin it to 1 so Standard is Standard.
let fontScale = 1;
beforeEach(() => {
  fontScale = 1;
  jest.spyOn(Dimensions, 'get').mockImplementation(() => ({ width: 402, height: 874, scale: 3, fontScale }));
});
const os = Platform.OS;
const setOs = (value: string) => Object.defineProperty(Platform, 'OS', { value, configurable: true });
afterEach(() => { jest.useRealTimers(); setOs(os); });

const quietHaptics = () => jest.spyOn(Haptics, 'selectionAsync').mockResolvedValue(undefined);

type HarnessProps = Partial<Omit<NumberFieldProps, 'value' | 'onChange'>> & { initial?: number | null; onChange?: (value: number) => void };

function Field({ initial = 12, onChange, ...props }: HarnessProps) {
  const [value, setValue] = useState<number | null>(initial);
  return (
    <MotionProvider reduceMotion>
      <NumberField label="Weight, kg" unit="kg" testID="kg" size="standard" min={0} max={300} {...props} value={value}
        onChange={(next) => { setValue(next); onChange?.(next); }} />
    </MotionProvider>
  );
}

const valueText = () => screen.getByText(/^[\d.—]+$/, hidden).props.children as string;

describe('the stepper test-ID scheme is kept', () => {
  test('labels, container label and error ID match StepperField, so journeys keep working', async () => {
    const onStep = jest.fn();
    const onChange = jest.fn();
    const view = await render(<MotionProvider reduceMotion><StepperField testID="reps" label="Reps" value="8" onStep={onStep} errorMessage="Too low" /></MotionProvider>);
    const stepper = {
      container: screen.getByTestId('reps').props.accessibilityLabel,
      hint: screen.getByTestId('reps').props.accessibilityHint,
      error: screen.getByTestId('reps-error').props.accessibilityLabel,
      buttons: [screen.getByLabelText('Decrease Reps').props.accessibilityRole, screen.getByLabelText('Increase Reps').props.accessibilityRole],
    };
    await view.unmount();
    await render(<MotionProvider reduceMotion><NumberField testID="reps" label="Reps" value={8} onChange={onChange} min={1} max={100} size="standard" errorMessage="Too low" /></MotionProvider>);
    expect(screen.getByTestId('reps').props.accessibilityLabel).toBe(stepper.container);
    expect(screen.getByTestId('reps').props.accessibilityLabel).toBe('Reps, 8');
    expect(screen.getByTestId('reps').props.accessibilityHint).toBe(stepper.hint);
    expect(screen.getByTestId('reps-error').props.accessibilityLabel).toBe(stepper.error);
    expect([screen.getByLabelText('Decrease Reps').props.accessibilityRole, screen.getByLabelText('Increase Reps').props.accessibilityRole]).toEqual(stepper.buttons);
    // Maestro taps "Increase Reps" by its label, and the press steps by one.
    await fireEvent.press(screen.getByLabelText('Increase Reps'));
    expect(onChange).toHaveBeenCalledWith(9);
  });

  test('also exposes IDs for the buttons, the value and the typed input', async () => {
    await render(<Field />);
    expect(screen.getByTestId('kg')).toBeTruthy();
    expect(screen.getByTestId('kg-decrease')).toBeTruthy();
    expect(screen.getByTestId('kg-increase')).toBeTruthy();
    expect(screen.getByTestId('kg-value')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('kg-value'));
    expect(screen.getByTestId('kg-input')).toBeTruthy();
  });

  test('is re-exported from ui beside the stepper, which stays', () => {
    expect(ui.NumberField).toBe(NumberField);
    expect(typeof ui.StepperField).toBe('function');
  });
});

describe('buttons', () => {
  test('minus and plus step by the step and clamp at the ends', async () => {
    const onChange = jest.fn();
    await render(<Field initial={1} min={0} max={3} step={1} onChange={onChange} />);
    await fireEvent.press(screen.getByLabelText('Increase Weight, kg'));
    await fireEvent.press(screen.getByLabelText('Increase Weight, kg'));
    expect(onChange).toHaveBeenLastCalledWith(3);
    expect(screen.getByLabelText('Increase Weight, kg').props.accessibilityState).toMatchObject({ disabled: true });
    await fireEvent.press(screen.getByLabelText('Increase Weight, kg'));
    expect(onChange).toHaveBeenCalledTimes(2);
    for (let i = 0; i < 4; i += 1) await fireEvent.press(screen.getByLabelText('Decrease Weight, kg'));
    expect(onChange).toHaveBeenLastCalledWith(0);
    expect(onChange).toHaveBeenCalledTimes(5);
    expect(screen.getByLabelText('Decrease Weight, kg').props.accessibilityState).toMatchObject({ disabled: true });
  });

  test('a fractional step keeps its decimals and never drifts', async () => {
    const onChange = jest.fn();
    await render(<Field initial={12} step={0.1} min={0} max={50} onChange={onChange} />);
    for (let i = 0; i < 3; i += 1) await fireEvent.press(screen.getByLabelText('Increase Weight, kg'));
    expect(onChange).toHaveBeenLastCalledWith(12.3);
    expect(valueText()).toBe('12.3');
  });

  test.each([false, true])('each press uses the controlled value after refusal (pressIn: %s)', async (pressIn) => {
    const onChange = jest.fn();
    await render(<NumberField label="Weight" testID="kg" min={0} max={300} value={12} onChange={onChange} />);
    const plus = screen.getByTestId('kg-increase');
    for (let i = 0; i < 2; i += 1) {
      if (pressIn) {
        await fireEvent(plus, 'pressIn');
        await fireEvent(plus, 'pressOut');
      }
      await fireEvent.press(plus);
    }
    expect(onChange.mock.calls).toEqual([[13], [13]]);
    expect(screen.getByTestId('kg-value').props.accessibilityValue.now).toBe(12);
  });

  test('a whole step preserves a fractional bound', async () => {
    const onChange = jest.fn();
    await render(<Field initial={1.5} min={0.5} max={2.5} step={1} onChange={onChange} />);
    await fireEvent.press(screen.getByTestId('kg-increase'));
    expect(onChange.mock.calls).toEqual([[2.5]]);
    expect(valueText()).toBe('2.5');
  });

  test('the first press from an empty field lands on the start value', async () => {
    const onChange = jest.fn();
    const view = await render(<Field initial={null} startAt={60} onChange={onChange} />);
    expect(valueText()).toBe('—');
    expect(screen.getByTestId('kg').props.accessibilityLabel).toBe('Weight, kg, no value');
    await fireEvent.press(screen.getByLabelText('Increase Weight, kg'));
    expect(onChange).toHaveBeenLastCalledWith(60);
    await view.unmount();
    await render(<Field initial={null} onChange={onChange} />);
    await fireEvent.press(screen.getByLabelText('Decrease Weight, kg'));
    expect(onChange).toHaveBeenLastCalledWith(0);
  });

  test('targets are at least 44 pt at Standard and at least 56 pt at Large', async () => {
    const view = await render(<Field quickSteps={[5]} />);
    expect(numberFieldTarget('standard')).toBeGreaterThanOrEqual(44);
    for (const id of ['kg-decrease', 'kg-increase']) {
      expect(styleOf(id).width).toBeGreaterThanOrEqual(44);
      expect(styleOf(id).height).toBeGreaterThanOrEqual(44);
    }
    expect(styleOf('kg-chip-p5').minHeight).toBeGreaterThanOrEqual(44);
    expect(styleOf('kg-chip-p5').minWidth).toBeGreaterThanOrEqual(44);
    await view.unmount();
    await render(<Field size="large" quickSteps={[5]} />);
    expect(numberFieldTarget('large')).toBeGreaterThanOrEqual(56);
    for (const id of ['kg-decrease', 'kg-increase']) {
      expect(styleOf(id).width).toBeGreaterThanOrEqual(56);
      expect(styleOf(id).height).toBeGreaterThanOrEqual(56);
    }
    expect(styleOf('kg-chip-p5').minHeight).toBeGreaterThanOrEqual(56);
  });

  test('Large wraps the chips beneath the field; without a size it follows the system text scale', async () => {
    const view = await render(<Field size="large" quickSteps={[-10, -5, 5, 10]} />);
    expect(styleOf('kg-chips').flexWrap).toBe('wrap');
    await view.unmount();
    fontScale = 2;
    await render(<Field size={undefined} />);
    expect(styleOf('kg-decrease').width).toBeGreaterThanOrEqual(56);
  });
});

describe('hold to repeat', () => {
  async function advance(ms: number) { await act(async () => { jest.advanceTimersByTime(ms); }); }
  const held = async (label: string) => { await fireEvent(screen.getByLabelText(label), 'pressIn'); };
  const released = async (label: string) => { await fireEvent(screen.getByLabelText(label), 'pressOut'); };

  test('a held button also reconciles the parent value between repeat ticks', async () => {
    jest.useFakeTimers();
    const onChange = jest.fn();
    await render(<NumberField label="Weight" min={0} max={300} value={12} onChange={onChange} />);
    await held('Increase Weight');
    await advance(holdRepeat.delayMs);
    await advance(holdRepeat.intervalMs);
    await released('Increase Weight');
    expect(onChange.mock.calls).toEqual([[13], [13]]);
  });

  test('starts after 400 ms, then repeats every 80 ms, and stops on release', async () => {
    expect(holdRepeat).toEqual({ delayMs: 400, intervalMs: 80, hapticTicks: 3 });
    jest.useFakeTimers();
    quietHaptics();
    const onChange = jest.fn();
    await render(<Field initial={12} onChange={onChange} />);
    await held('Increase Weight, kg');
    await advance(399);
    expect(onChange).not.toHaveBeenCalled();
    await advance(1);
    expect(onChange).toHaveBeenLastCalledWith(13);
    await advance(79);
    expect(onChange).toHaveBeenCalledTimes(1);
    await advance(1);
    expect(onChange).toHaveBeenLastCalledWith(14);
    await advance(80 * 3);
    expect(onChange).toHaveBeenLastCalledWith(17);
    await released('Increase Weight, kg');
    // The release that follows a hold is not one more step.
    await fireEvent.press(screen.getByLabelText('Increase Weight, kg'));
    await advance(2000);
    expect(onChange).toHaveBeenLastCalledWith(17);
    expect(onChange).toHaveBeenCalledTimes(5);
    expect(valueText()).toBe('17');
  });

  test('holding minus counts down, and a quick tap is exactly one step', async () => {
    jest.useFakeTimers();
    quietHaptics();
    const onChange = jest.fn();
    await render(<Field initial={50} step={5} onChange={onChange} />);
    await held('Decrease Weight, kg');
    await advance(400 + 80 * 2);
    expect(onChange.mock.calls.map(([value]) => value)).toEqual([45, 40, 35]);
    await released('Decrease Weight, kg');
    onChange.mockClear();
    await held('Increase Weight, kg');
    await advance(120);
    await released('Increase Weight, kg');
    await fireEvent.press(screen.getByLabelText('Increase Weight, kg'));
    await advance(2000);
    expect(onChange.mock.calls.map(([value]) => value)).toEqual([40]);
  });

  test('stops at the end of the range and goes quiet', async () => {
    jest.useFakeTimers();
    quietHaptics();
    const onChange = jest.fn();
    await render(<Field initial={12} max={15} onChange={onChange} />);
    await held('Increase Weight, kg');
    await advance(400 + 80 * 10);
    expect(onChange.mock.calls.map(([value]) => value)).toEqual([13, 14, 15]);
    expect(screen.getByLabelText('Increase Weight, kg').props.accessibilityState).toMatchObject({ disabled: true });
    // The repeat has stopped itself even though the button is still held.
    await advance(5000);
    expect(onChange).toHaveBeenCalledTimes(3);
    await released('Increase Weight, kg');
  });

  test('gives a haptic for the first three repeats and then stays quiet', async () => {
    jest.useFakeTimers();
    const haptics = quietHaptics();
    await render(<Field initial={0} />);
    await held('Increase Weight, kg');
    await advance(400 + 80 * 9);
    await released('Increase Weight, kg');
    expect(haptics).toHaveBeenCalledTimes(holdRepeat.hapticTicks);
  });

  test('unmounting during a hold clears the timers', async () => {
    jest.useFakeTimers();
    quietHaptics();
    const onChange = jest.fn();
    const view = await render(<Field initial={0} onChange={onChange} />);
    await held('Increase Weight, kg');
    await advance(500);
    const before = onChange.mock.calls.length;
    expect(before).toBeGreaterThan(0);
    await view.unmount();
    await advance(2000);
    expect(onChange).toHaveBeenCalledTimes(before);
  });

  test('a large change never needs a hold: chips and typing reach it', async () => {
    jest.useFakeTimers();
    quietHaptics();
    const onChange = jest.fn();
    await render(<Field initial={12} quickSteps={[10]} onChange={onChange} />);
    await fireEvent.press(screen.getByTestId('kg-chip-p10'));
    expect(onChange).toHaveBeenLastCalledWith(22);
    // One press is one change: nothing keeps repeating afterwards.
    await advance(5000);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(valueText()).toBe('22');
  });
});

describe('tap to type', () => {
  test('12 kg to 20 kg takes three interactions: tap the number, type, done', async () => {
    const onChange = jest.fn();
    await render(<Field initial={12} onChange={onChange} />);
    let interactions = 0;
    await fireEvent.press(screen.getByTestId('kg-value')); interactions += 1;
    const input = screen.getByTestId('kg-input');
    expect(input.props.keyboardType).toBe('number-pad');
    expect(input.props.defaultValue).toBe('12');
    await fireEvent.changeText(input, '20'); interactions += 1;
    await fireEvent(input, 'submitEditing', { nativeEvent: { text: '20' } }); interactions += 1;
    expect(interactions).toBeLessThanOrEqual(3);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(20);
    expect(screen.queryByTestId('kg-input')).toBeNull();
    expect(valueText()).toBe('20');
  });

  test('leaving the field commits, once', async () => {
    const onChange = jest.fn();
    await render(<Field initial={12} onChange={onChange} />);
    await fireEvent.press(screen.getByTestId('kg-value'));
    const input = screen.getByTestId('kg-input');
    await fireEvent.changeText(input, '33');
    await fireEvent(input, 'blur');
    await fireEvent(input, 'blur');
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(33);
  });

  test('a decimal step opens a decimal pad and accepts a decimal entry, including a comma', async () => {
    const onChange = jest.fn();
    await render(<Field initial={72} step={0.5} onChange={onChange} />);
    await fireEvent.press(screen.getByTestId('kg-value'));
    expect(screen.getByTestId('kg-input').props.keyboardType).toBe('decimal-pad');
    expect(screen.getByTestId('kg-input').props.defaultValue).toBe('72.0');
    await fireEvent(screen.getByTestId('kg-input'), 'submitEditing', { nativeEvent: { text: '72,5' } });
    expect(onChange).toHaveBeenLastCalledWith(72.5);
  });

  test('empty text changes nothing and shows no error', async () => {
    const onChange = jest.fn();
    await render(<Field initial={12} onChange={onChange} />);
    await fireEvent.press(screen.getByTestId('kg-value'));
    await fireEvent(screen.getByTestId('kg-input'), 'submitEditing', { nativeEvent: { text: '' } });
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.queryByTestId('kg-error')).toBeNull();
    expect(valueText()).toBe('12');
  });

  test('a typed value is not snapped to the step grid', async () => {
    const onChange = jest.fn();
    await render(<Field initial={10} step={5} onChange={onChange} />);
    await fireEvent.press(screen.getByTestId('kg-value'));
    await fireEvent(screen.getByTestId('kg-input'), 'submitEditing', { nativeEvent: { text: '13' } });
    expect(onChange).toHaveBeenLastCalledWith(13);
  });
});

describe('out-of-range input', () => {
  test.each(['-20', '−20'])('pasting %s in a nonnegative field shows a range error', async (typed) => {
    const onChange = jest.fn();
    await render(<Field initial={12} onChange={onChange} />);
    await fireEvent.press(screen.getByTestId('kg-value'));
    const input = screen.getByTestId('kg-input');
    await fireEvent.changeText(input, typed);
    await fireEvent(input, 'blur');
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByText(typed)).toBeTruthy();
    expect(screen.getByText('Enter a number from 0 to 300 kg.')).toBeTruthy();
  });

  const enter = async (typed: string) => {
    await fireEvent.press(screen.getByTestId('kg-value'));
    await fireEvent(screen.getByTestId('kg-input'), 'submitEditing', { nativeEvent: { text: typed } });
  };

  test('shows an inline error under the field, keeps what was typed and leaves the value alone', async () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined);
    const onChange = jest.fn();
    await render(<Field initial={12} min={12} max={300} onChange={onChange} />);
    await enter('500');
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByTestId('kg-error')).toBeTruthy();
    expect(screen.getByText('Enter a number from 12 to 300 kg.')).toBeTruthy();
    expect(screen.getByTestId('kg-error').props.accessibilityRole).toBe('alert');
    expect(screen.getByTestId('kg').props.accessibilityHint).toBe('Enter a number from 12 to 300 kg.');
    expect(announce).toHaveBeenCalledWith('Enter a number from 12 to 300 kg.');
    expect(valueText()).toBe('500');
    expect(styleOf('kg').borderColor).toBe(t.color.error);
  });

  test('typing again resumes the rejected entry, and fixing it clears the error', async () => {
    const onChange = jest.fn();
    await render(<Field initial={12} onChange={onChange} />);
    await enter('500');
    await fireEvent.press(screen.getByTestId('kg-value'));
    expect(screen.getByTestId('kg-input').props.defaultValue).toBe('500');
    await fireEvent(screen.getByTestId('kg-input'), 'submitEditing', { nativeEvent: { text: '50' } });
    expect(onChange).toHaveBeenCalledWith(50);
    expect(screen.queryByTestId('kg-error')).toBeNull();
    expect(valueText()).toBe('50');
  });

  test('a number below the minimum and text with no number are errors too', async () => {
    const onChange = jest.fn();
    await render(<Field initial={20} min={12} max={30} onChange={onChange} />);
    await enter('5');
    expect(screen.getByText('Enter a number from 12 to 30 kg.')).toBeTruthy();
    await enter('abc');
    expect(screen.getByText('Enter a number from 12 to 30 kg.')).toBeTruthy();
    expect(onChange).not.toHaveBeenCalled();
  });

  test('a button or chip press replaces the rejected entry with a real value', async () => {
    await render(<Field initial={12} quickSteps={[5]} />);
    await enter('500');
    expect(screen.getByTestId('kg-error')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('kg-chip-p5'));
    expect(screen.queryByTestId('kg-error')).toBeNull();
    expect(valueText()).toBe('17');
  });

  test('a message from the screen wins over the field message and styles the box as an error', async () => {
    const view = await render(<Field initial={12} />);
    const plain = JSON.stringify(styleOf('kg'));
    await view.unmount();
    await render(<Field initial={12} errorMessage="Reps must be at least 1" />);
    expect(screen.getByTestId('kg-error')).toBeTruthy();
    expect(screen.getByText('Reps must be at least 1')).toBeTruthy();
    expect(JSON.stringify(styleOf('kg'))).not.toBe(plain);
    await enter('500');
    expect(screen.getByText('Reps must be at least 1')).toBeTruthy();
    expect(screen.queryByText('Enter a number from 0 to 300 kg.')).toBeNull();
  });

  test('the pure checks agree', () => {
    const range = { min: 12, max: 20, step: 1 };
    expect(checkTyped('20', range)).toEqual({ ok: true, value: 20 });
    expect(checkTyped('12', range)).toEqual({ ok: true, value: 12 });
    expect(checkTyped('21', range)).toEqual({ ok: false, reason: 'range' });
    expect(checkTyped('11', range)).toEqual({ ok: false, reason: 'range' });
    expect(checkTyped('', range)).toEqual({ ok: false, reason: 'empty' });
    expect(checkTyped('x', range)).toEqual({ ok: false, reason: 'invalid' });
    expect(checkTyped('12.9', range)).toEqual({ ok: true, value: 12 });
    expect(checkTyped('12.5', { ...range, step: 0.5 })).toEqual({ ok: true, value: 12.5 });
    expect(rangeMessage(range, 'kg')).toBe('Enter a number from 12 to 20 kg.');
    expect(rangeMessage({ min: 0, max: 1, step: 0.5 }, undefined, (n) => n.toFixed(1))).toBe('Enter a number from 0.0 to 1.0.');
  });
});

describe('typing commits as it goes', () => {
  const open = async () => { await fireEvent.press(screen.getByTestId('kg-value')); return screen.getByTestId('kg-input'); };

  test('an in-range reading reaches the parent before the field is left, so Continue never sees a stale value', async () => {
    quietHaptics();
    const onChange = jest.fn();
    await render(<Field initial={12} onChange={onChange} />);
    const input = await open();
    await fireEvent.changeText(input, '2');
    expect(onChange).toHaveBeenLastCalledWith(2);
    await fireEvent.changeText(input, '20');
    expect(onChange).toHaveBeenLastCalledWith(20);
    // Nothing more is committed when the field is left: the value is already 20.
    await fireEvent(input, 'blur');
    expect(onChange).toHaveBeenCalledTimes(2);
    expect(valueText()).toBe('20');
    expect(screen.queryByTestId('kg-error')).toBeNull();
  });

  test('an entry that ends out of range shows the error when the field is left and puts the value back', async () => {
    quietHaptics();
    const onChange = jest.fn();
    await render(<Field initial={12} onChange={onChange} />);
    const input = await open();
    for (const text of ['5', '50', '500']) await fireEvent.changeText(input, text);
    expect(onChange.mock.calls.map(([value]) => value)).toEqual([5, 50]);
    expect(screen.queryByTestId('kg-error')).toBeNull();
    await fireEvent(input, 'blur');
    expect(screen.getByText('Enter a number from 0 to 300 kg.')).toBeTruthy();
    expect(valueText()).toBe('500');
    // The value the screen holds is what it was before typing began, as the error says.
    expect(onChange).toHaveBeenLastCalledWith(12);
  });

  test('on an empty field nothing is reported until the entry closes, so a rejected entry leaves no value nobody chose', async () => {
    quietHaptics();
    const onChange = jest.fn();
    await render(<Field initial={null} max={300} onChange={onChange} />);
    const input = await open();
    for (const text of ['5', '50', '500']) await fireEvent.changeText(input, text);
    expect(onChange).not.toHaveBeenCalled();
    await fireEvent(input, 'blur');
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByText('Enter a number from 0 to 300 kg.')).toBeTruthy();
    // The screen still holds nothing, and the label says so rather than naming the "50" a keystroke passed through.
    expect(screen.getByTestId('kg').props.accessibilityLabel).toBe('Weight, kg, no value');
  });

  test('on an empty field an in-range entry is reported once, when it closes', async () => {
    const haptics = quietHaptics();
    const onChange = jest.fn();
    await render(<Field initial={null} max={300} onChange={onChange} />);
    const input = await open();
    await fireEvent.changeText(input, '4');
    await fireEvent.changeText(input, '45');
    expect(onChange).not.toHaveBeenCalled();
    await fireEvent(input, 'blur');
    expect(onChange.mock.calls.map(([value]) => value)).toEqual([45]);
    expect(screen.getByTestId('kg').props.accessibilityLabel).toBe('Weight, kg, 45 kg');
    expect(haptics).toHaveBeenCalledTimes(1);
  });

  test('clearing the field puts the value back to what it was before typing began', async () => {
    const haptics = quietHaptics();
    const onChange = jest.fn();
    await render(<Field initial={12} onChange={onChange} />);
    const input = await open();
    for (const text of ['4', '45', '4', '']) await fireEvent.changeText(input, text);
    await fireEvent(input, 'blur');
    expect(onChange).toHaveBeenLastCalledWith(12);
    expect(screen.getByTestId('kg').props.accessibilityLabel).toBe('Weight, kg, 12 kg');
    expect(valueText()).toBe('12');
    expect(screen.queryByTestId('kg-error')).toBeNull();
    // The entry closed on the value it began with: no change, so no haptic.
    expect(haptics).not.toHaveBeenCalled();
  });

  test('Done on a cleared field restores the value too, and an untouched empty entry changes nothing', async () => {
    quietHaptics();
    const onChange = jest.fn();
    await render(<Field initial={12} onChange={onChange} />);
    let input = await open();
    await fireEvent.changeText(input, '30');
    await fireEvent.changeText(input, '');
    await fireEvent.press(screen.getByTestId('kg-done', hidden));
    expect(onChange.mock.calls.map(([value]) => value)).toEqual([30, 12]);
    expect(valueText()).toBe('12');
    onChange.mockClear();
    input = await open();
    await fireEvent.changeText(input, '');
    await fireEvent(input, 'blur');
    expect(onChange).not.toHaveBeenCalled();
    expect(valueText()).toBe('12');
  });

  test('one selection haptic when an entry that changed the value closes, none when it did not', async () => {
    const haptics = quietHaptics();
    await render(<Field initial={12} />);
    let input = await open();
    await fireEvent.changeText(input, '20');
    expect(haptics).not.toHaveBeenCalled();
    await fireEvent(input, 'blur');
    expect(haptics).toHaveBeenCalledTimes(1);
    input = await open();
    await fireEvent.changeText(input, '25');
    await fireEvent.changeText(input, '20');
    await fireEvent(input, 'blur');
    expect(haptics).toHaveBeenCalledTimes(1);
  });

  test('on iOS the pad has a Done bar that finishes the entry', async () => {
    quietHaptics();
    const onChange = jest.fn();
    await render(<Field initial={12} onChange={onChange} />);
    const input = await open();
    expect(typeof input.props.inputAccessoryViewID).toBe('string');
    await fireEvent.changeText(input, '45');
    await fireEvent.press(screen.getByTestId('kg-done', hidden));
    expect(onChange).toHaveBeenLastCalledWith(45);
    expect(screen.queryByTestId('kg-input')).toBeNull();
    expect(valueText()).toBe('45');
  });

  test('the Done bar is at least 44 pt at Standard and at least 56 pt at Large', async () => {
    const barSizes = () => {
      const done = screen.getByTestId('kg-done', hidden);
      const inner = done.children[0] as { props: { style?: unknown } };
      return [StyleSheet.flatten(done.props.style).minHeight, (StyleSheet.flatten(inner.props.style as never) as { minHeight: number }).minHeight] as number[];
    };
    const view = await render(<Field size="standard" />);
    await open();
    expect(barSizes().every((size) => size >= 44)).toBe(true);
    expect(Math.max(...barSizes())).toBeLessThan(56);
    await view.unmount();
    await render(<Field size="large" />);
    await open();
    expect(barSizes().every((size) => size >= 56)).toBe(true);
  });

  test('Done on a rejected entry leaves the error showing', async () => {
    quietHaptics();
    await render(<Field initial={12} />);
    const input = await open();
    await fireEvent.changeText(input, '900');
    await fireEvent.press(screen.getByTestId('kg-done', hidden));
    expect(screen.getByTestId('kg-error')).toBeTruthy();
  });

  test('other platforms have no accessory bar', async () => {
    setOs('android');
    await render(<Field initial={12} />);
    const input = await open();
    expect(input.props.inputAccessoryViewID).toBeUndefined();
    expect(screen.queryByTestId('kg-done', hidden)).toBeNull();
  });
});

describe('a button or chip press while a number is being typed', () => {
  // Host screens keep taps from blurring the field (keyboardShouldPersistTaps="handled"), so a press does not close the
  // entry by itself. A real touch is pressIn, press, pressOut; assistive tech activates with press alone.
  const open = async () => { await fireEvent.press(screen.getByTestId('kg-value')); return screen.getByTestId('kg-input'); };
  const touch = async (testID: string) => {
    const control = screen.getByTestId(testID);
    await fireEvent(control, 'pressIn');
    await fireEvent.press(control);
    await fireEvent(control, 'pressOut');
  };
  const reported = (onChange: jest.Mock) => onChange.mock.calls.map(([value]) => value);

  test('plus takes the typed number and steps from it; the stale text is not committed over it when the field closes', async () => {
    const haptics = quietHaptics();
    const onChange = jest.fn();
    await render(<Field initial={12} onChange={onChange} />);
    const input = await open();
    await fireEvent.changeText(input, '50');
    await touch('kg-increase');
    expect(screen.queryByTestId('kg-input')).toBeNull();
    await fireEvent(input, 'blur');
    expect(reported(onChange)).toEqual([50, 51]);
    expect(valueText()).toBe('51');
    // One press, one haptic: the entry that the press closed stays quiet.
    expect(haptics).toHaveBeenCalledTimes(1);
  });

  test('minus likewise', async () => {
    quietHaptics();
    const onChange = jest.fn();
    await render(<Field initial={12} onChange={onChange} />);
    const input = await open();
    await fireEvent.changeText(input, '50');
    await touch('kg-decrease');
    await fireEvent(input, 'blur');
    expect(reported(onChange)).toEqual([50, 49]);
    expect(valueText()).toBe('49');
  });

  test('a chip adds to the typed number', async () => {
    const haptics = quietHaptics();
    const onChange = jest.fn();
    await render(<Field initial={12} quickSteps={[10]} onChange={onChange} />);
    const input = await open();
    await fireEvent.changeText(input, '20');
    await touch('kg-chip-p10');
    expect(screen.queryByTestId('kg-input')).toBeNull();
    await fireEvent(input, 'blur');
    expect(reported(onChange)).toEqual([20, 30]);
    expect(valueText()).toBe('30');
    expect(haptics).toHaveBeenCalledTimes(1);
  });

  test('a press that arrives without a pressIn (assistive tech) does the same', async () => {
    quietHaptics();
    const onChange = jest.fn();
    await render(<Field initial={12} quickSteps={[10]} onChange={onChange} />);
    let input = await open();
    await fireEvent.changeText(input, '50');
    await fireEvent.press(screen.getByTestId('kg-increase'));
    await fireEvent(input, 'blur');
    expect(reported(onChange)).toEqual([50, 51]);
    input = await open();
    await fireEvent.changeText(input, '20');
    await fireEvent.press(screen.getByTestId('kg-chip-p10'));
    await fireEvent(input, 'blur');
    expect(reported(onChange)).toEqual([50, 51, 20, 30]);
  });

  test('on an empty field the first press commits what was typed, then steps from it', async () => {
    quietHaptics();
    const onChange = jest.fn();
    await render(<Field initial={null} onChange={onChange} />);
    const input = await open();
    await fireEvent.changeText(input, '50');
    await touch('kg-increase');
    await fireEvent(input, 'blur');
    expect(reported(onChange)).toEqual([50, 51]);
  });

  test('a press after an out-of-range entry steps from the value the screen holds and clears the error', async () => {
    quietHaptics();
    const onChange = jest.fn();
    await render(<Field initial={12} onChange={onChange} />);
    const input = await open();
    await fireEvent.changeText(input, '500');
    await touch('kg-increase');
    await fireEvent(input, 'blur');
    expect(reported(onChange)).toEqual([13]);
    expect(screen.queryByTestId('kg-error')).toBeNull();
    expect(valueText()).toBe('13');
  });

  test('a held button starts from the typed number', async () => {
    jest.useFakeTimers();
    quietHaptics();
    const onChange = jest.fn();
    await render(<Field initial={12} onChange={onChange} />);
    const input = await open();
    await fireEvent.changeText(input, '50');
    const plus = screen.getByTestId('kg-increase');
    await fireEvent(plus, 'pressIn');
    await act(async () => { jest.advanceTimersByTime(holdRepeat.delayMs + holdRepeat.intervalMs); });
    await fireEvent(plus, 'pressOut');
    await fireEvent(input, 'blur');
    expect(reported(onChange)).toEqual([50, 51, 52]);
  });
});

describe('a rejected entry does not outlive the range it was rejected against', () => {
  const field = (props: Partial<NumberFieldProps>) => (
    <MotionProvider reduceMotion>
      <NumberField label="Weight, kg" unit="kg" testID="kg" size="standard" min={0} max={300} value={12} onChange={() => undefined} {...props} />
    </MotionProvider>
  );
  const reject = async (typed = '500') => {
    await fireEvent.press(screen.getByTestId('kg-value'));
    await fireEvent(screen.getByTestId('kg-input'), 'submitEditing', { nativeEvent: { text: typed } });
  };

  test.each([
    { description: 'draft digits', typed: '80', next: { value: 176.4, unit: 'lb', max: 660 } },
    { description: 'a cleared draft', typed: '', next: { value: 220.5, unit: 'lb', max: 660 } },
    { description: 'a draft in the same unit with a new range', typed: '80', next: { value: 90, max: 200 } },
  ])('an open edit drops $description after its context changes', async ({ typed, next }) => {
    const onChange = jest.fn();
    const view = await render(field({ value: 100, step: 0.1, onChange }));
    await fireEvent.press(screen.getByTestId('kg-value'));
    const input = screen.getByTestId('kg-input');
    await fireEvent.changeText(input, typed);
    const staleBlur = input.props.onBlur;
    onChange.mockClear();

    await view.rerender(field({ step: 0.1, onChange, ...next }));
    await act(async () => { staleBlur(); });
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.queryByTestId('kg-input')).toBeNull();
    expect(screen.getByTestId('kg-value').props.accessibilityValue.now).toBe(next.value);

    await fireEvent.press(screen.getByTestId('kg-value'));
    const current = screen.getByTestId('kg-input');
    await fireEvent.changeText(current, '91.5');
    await act(async () => { staleBlur(); });
    expect(screen.getByTestId('kg-input')).toBeTruthy();
    await fireEvent(current, 'blur');
    expect(onChange).toHaveBeenCalledWith(91.5);
  });

  test('a new maximum clears the old message and shows the value again', async () => {
    const view = await render(field({}));
    await reject();
    expect(screen.getByText('Enter a number from 0 to 300 kg.')).toBeTruthy();
    await view.rerender(field({ max: 600 }));
    expect(screen.queryByTestId('kg-error')).toBeNull();
    expect(valueText()).toBe('12');
  });

  test('a new unit or minimum clears it', async () => {
    const view = await render(field({}));
    await reject();
    await view.rerender(field({ unit: 'lb', max: 660 }));
    expect(screen.queryByTestId('kg-error')).toBeNull();
    await reject('900');
    expect(screen.getByText('Enter a number from 0 to 660 lb.')).toBeTruthy();
    await view.rerender(field({ unit: 'lb', max: 660, min: 5 }));
    expect(screen.queryByTestId('kg-error')).toBeNull();
  });

  test('a value set by the screen clears it, and typing starts from the new value', async () => {
    const view = await render(field({}));
    await reject();
    await view.rerender(field({ value: 40 }));
    expect(screen.queryByTestId('kg-error')).toBeNull();
    expect(valueText()).toBe('40');
    await fireEvent.press(screen.getByTestId('kg-value'));
    expect(screen.getByTestId('kg-input').props.defaultValue).toBe('40');
  });

  test('the same range and value keep the message on screen', async () => {
    const view = await render(field({}));
    await reject();
    await view.rerender(field({}));
    expect(screen.getByText('Enter a number from 0 to 300 kg.')).toBeTruthy();
  });
});

describe('keys on the web', () => {
  const key = async (name: string) => {
    const preventDefault = jest.fn();
    await fireEvent(screen.getByTestId('kg-value'), 'keyDown', { key: name, preventDefault });
    return preventDefault;
  };

  test('Up and Right step up, Down and Left step down, Home and End go to the ends', async () => {
    setOs('web');
    quietHaptics();
    const onChange = jest.fn();
    await render(<Field initial={12} min={0} max={20} step={2} onChange={onChange} />);
    expect((await key('ArrowUp')).mock.calls).toHaveLength(1);
    expect(onChange).toHaveBeenLastCalledWith(14);
    await key('ArrowRight');
    expect(onChange).toHaveBeenLastCalledWith(16);
    await key('ArrowDown');
    await key('ArrowLeft');
    expect(onChange).toHaveBeenLastCalledWith(12);
    await key('End');
    expect(onChange).toHaveBeenLastCalledWith(20);
    await key('Home');
    expect(onChange).toHaveBeenLastCalledWith(0);
    expect((await key('a')).mock.calls).toHaveLength(0);
  });

  test('native builds attach no key handling', async () => {
    await render(<Field />);
    expect(screen.getByTestId('kg-value').props.onKeyDown).toBeUndefined();
  });
});

describe('quick-step chips', () => {
  test('Basic has none; Advanced shows signed chips that add and subtract', async () => {
    const onChange = jest.fn();
    const view = await render(<Field initial={50} onChange={onChange} />);
    expect(screen.queryByTestId('kg-chips')).toBeNull();
    await view.unmount();
    await render(<Field initial={50} quickSteps={[-10, -5, 5, 10]} onChange={onChange} />);
    expect(screen.getByTestId('kg-chips')).toBeTruthy();
    expect(screen.getByText('−10')).toBeTruthy();
    expect(screen.getByText('+10')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('kg-chip-p10'));
    expect(onChange).toHaveBeenLastCalledWith(60);
    await fireEvent.press(screen.getByTestId('kg-chip-n5'));
    expect(onChange).toHaveBeenLastCalledWith(55);
    expect(screen.getByTestId('kg-chip-p10').props.accessibilityLabel).toBe('Add 10 kg to Weight, kg');
    expect(screen.getByTestId('kg-chip-n5').props.accessibilityLabel).toBe('Subtract 5 kg from Weight, kg');
  });

  test('a chip clamps at the end and is disabled once the value is there', async () => {
    const onChange = jest.fn();
    await render(<Field initial={295} max={300} quickSteps={[-10, 10]} onChange={onChange} />);
    await fireEvent.press(screen.getByTestId('kg-chip-p10'));
    expect(onChange).toHaveBeenLastCalledWith(300);
    expect(screen.getByTestId('kg-chip-p10').props.accessibilityState).toMatchObject({ disabled: true });
    expect(screen.getByTestId('kg-chip-n10').props.accessibilityState).toMatchObject({ disabled: false });
  });

  test('a whole chip amount is not padded with the field decimals', async () => {
    await render(<Field initial={10} step={2.5} quickSteps={[-10, 5]} onChange={() => undefined} />);
    expect(screen.getByText('−10')).toBeTruthy();
    expect(screen.getByText('+5')).toBeTruthy();
    expect(screen.getByTestId('kg-chip-p5').props.accessibilityLabel).toBe('Add 5 kg to Weight, kg');
  });

  test('a decimal chip keeps the field decimals', async () => {
    const onChange = jest.fn();
    await render(<Field initial={10} step={0.5} quickSteps={[2.5]} onChange={onChange} />);
    expect(screen.getByText('+2.5')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('kg-chip-p2_5'));
    expect(onChange).toHaveBeenLastCalledWith(12.5);
  });
});

describe('screen reader', () => {
  test('the value is an adjustable control; increment and decrement change it by one step', async () => {
    quietHaptics();
    const onChange = jest.fn();
    await render(<Field initial={12} step={2.5} onChange={onChange} />);
    const control = () => screen.getByTestId('kg-value');
    expect(control().props.accessibilityRole).toBe('adjustable');
    expect(control().props.accessibilityLabel).toBe('Weight, kg');
    expect(control().props.accessibilityValue).toEqual({ min: 0, max: 300, now: 12, text: '12.0 kg' });
    await fireEvent(control(), 'accessibilityAction', action('increment'));
    expect(onChange).toHaveBeenLastCalledWith(14.5);
    await fireEvent(control(), 'accessibilityAction', action('decrement'));
    await fireEvent(control(), 'accessibilityAction', action('decrement'));
    expect(onChange).toHaveBeenLastCalledWith(9.5);
    expect(control().props.accessibilityValue.text).toBe('9.5 kg');
  });

  test('the double-tap action opens typing', async () => {
    await render(<Field />);
    await fireEvent(screen.getByTestId('kg-value'), 'accessibilityAction', action('activate'));
    expect(screen.getByTestId('kg-input')).toBeTruthy();
    expect(screen.getByTestId('kg-input').props.accessibilityLabel).toBe('Weight, kg, type a value');
  });

  test('the field label speaks the value with its unit', async () => {
    await render(<Field initial={12} />);
    expect(screen.getByTestId('kg').props.accessibilityLabel).toBe('Weight, kg, 12 kg');
  });
});

describe('press feedback', () => {
  // The visible surface is the Animated.View inside each Pressable; the Pressable only sizes the target.
  const surface = (id: string) => {
    const inner = screen.getByTestId(id).children[0] as { props: { style?: unknown } };
    return StyleSheet.flatten(inner.props.style as never) as Record<string, unknown>;
  };

  test('buttons and chips change colour only: no scale, travel or shadow on the surface, pressed or not', async () => {
    quietHaptics();
    await render(<Field quickSteps={[5]} />);
    for (const id of ['kg-decrease', 'kg-increase', 'kg-chip-p5']) {
      const control = screen.getByTestId(id);
      const rest = surface(id);
      expect(Object.keys(rest)).toContain('backgroundColor');
      await fireEvent(control, 'pressIn');
      const pressed = surface(id);
      await fireEvent(control, 'pressOut');
      for (const style of [rest, pressed]) {
        expect(Object.keys(style).filter((key) => /transform|scale|translate|shadow|elevation/i.test(key))).toEqual([]);
        expect(JSON.stringify(style)).not.toMatch(/scale|translate/);
      }
    }
  });

  test('the entry sources use the 90 ms press timing and none of the scale, spring or glow tokens', () => {
    expect(motionDuration.press).toBe(90);
    const dir = join(__dirname, '../../src/features/shared/entry');
    expect(readFileSync(join(dir, 'press.ts'), 'utf8')).toMatch(/motionDuration\.press/);
    for (const file of readdirSync(dir).filter((name) => /\.tsx?$/.test(name) && name !== 'EntryGallery.tsx')) {
      expect(readFileSync(join(dir, file), 'utf8')).not.toMatch(/motionScale|PressFeedback|withSpring|springConfig|glow|LinearGradient|boxShadow|shadowRadius/);
    }
  });
});
