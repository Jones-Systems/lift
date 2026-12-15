import React from 'react';
import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
import { MotionProvider } from '../../src/features/shared/motionProvider';
import { Quantity, type QuantityProps } from '../../src/journeys/wheel';

beforeEach(() => {
  jest.spyOn(Haptics, 'selectionAsync').mockResolvedValue(undefined).mockClear();
});

function field(onChange: QuantityProps['onChange'], props: Partial<QuantityProps> = {}) {
  return (
    <MotionProvider reduceMotion={false}>
      <Quantity kind="load" value={20} unit="lb" variant="harbor" onChange={onChange} {...props} />
    </MotionProvider>
  );
}

const button = (name: string) => screen.getByRole('button', { name });
const open = async (name = 'Load') => fireEvent.press(screen.getByLabelText(name));
const adjust = (actionName: string) => ({ nativeEvent: { actionName } });
const scroll = () => screen.getByTestId('quantity-scroll', { includeHiddenElements: true });
const row = (n: number) => screen.getByTestId(`quantity-row-${n}`, { includeHiddenElements: true });
const at = (n: number) => ({
  nativeEvent: {
    contentOffset: { x: 0, y: n * scroll().props.snapToInterval },
    contentSize: { width: 320, height: 68000 }, layoutMeasurement: { width: 320, height: 300 },
    velocity: { x: 0, y: 1 }, targetContentOffset: { x: 0, y: 84 * scroll().props.snapToInterval },
  },
});

describe('journey quantity', () => {
  test('steppers and accessible actions emit immediate display-unit drafts and enforce limits', async () => {
    const change = jest.fn();
    const view = await render(field(change, { compact: true, label: 'Dumbbell' }));
    await fireEvent.press(button('Increase Dumbbell'));
    expect(change).toHaveBeenLastCalledWith(21);
    expect(screen.queryByLabelText('Done')).toBeNull();

    await view.rerender(field(change, { variant: 'tempo', value: 12.5, unit: 'kg' }));
    const load = screen.getByRole('adjustable', { name: 'Load' });
    expect(load.props.accessibilityValue).toMatchObject({ now: 12.5, text: '12.5 kg', min: 0, max: 500 });
    await fireEvent(load, 'accessibilityAction', adjust('decrement'));
    expect(change).toHaveBeenLastCalledWith(12);
    await view.rerender(field(change, { value: 1102 }));
    expect(button('Increase Load').props.accessibilityState.disabled).toBe(true);
    await fireEvent(screen.getByLabelText('Load'), 'accessibilityAction', adjust('increment'));
    await view.rerender(field(change, { kind: 'reps', value: 1 }));
    expect(button('Decrease Reps').props.accessibilityState.disabled).toBe(true);
    await fireEvent(screen.getByLabelText('Reps'), 'accessibilityAction', adjust('decrement'));
    expect(change).toHaveBeenCalledTimes(2);
    expect(Haptics.selectionAsync).toHaveBeenCalledTimes(2);
  });

  test('a flick from 20 lb confirms only the latest observed value, even before momentum ends', async () => {
    const change = jest.fn();
    await render(field(change));
    await open();
    await fireEvent(scroll(), 'scrollBeginDrag', at(20));
    await fireEvent(scroll(), 'scrollEndDrag', at(27));
    await fireEvent.scroll(scroll(), at(49.8));
    expect(Haptics.selectionAsync).toHaveBeenCalledTimes(1);
    expect(change).not.toHaveBeenCalled();
    const done = button('Done');
    await act(async () => { await fireEvent.press(done); await fireEvent.press(done); });
    expect(change.mock.calls).toEqual([[50]]);
    expect(screen.queryByLabelText('Load wheel')).toBeNull();
  });

  test('changing units discards an open draft before it can be interpreted in the new unit', async () => {
    const change = jest.fn();
    const view = await render(field(change, { value: 600 }));
    await open();
    await fireEvent(screen.getByLabelText('Load wheel'), 'accessibilityAction', adjust('increment'));
    await view.rerender(field(change, { value: 272.155422, unit: 'kg' }));
    expect(screen.queryByLabelText('Load wheel')).toBeNull();
    await open();
    expect(screen.getByLabelText('Load wheel').props.accessibilityValue.now).toBe(272.155422);
    await fireEvent.press(button('Done'));
    expect(change).not.toHaveBeenCalled();
  });

  test('direct row selection interrupts the previous fling and does not publish until Done', async () => {
    const change = jest.fn();
    await render(field(change, { value: 0, variant: 'tempo' }));
    await open();
    await fireEvent(scroll(), 'scrollBeginDrag', at(0));
    await fireEvent(scroll(), 'scrollEndDrag', at(1));
    await fireEvent.press(row(2));
    await fireEvent(scroll(), 'momentumScrollEnd', at(7));
    const wheel = screen.getByRole('adjustable', { name: 'Load wheel' });
    expect(wheel.props.accessibilityValue).toMatchObject({ now: 2, text: '2 lb' });
    expect(change).not.toHaveBeenCalled();
    await fireEvent.press(button('Done'));
    expect(change.mock.calls).toEqual([[2]]);
  });

  test('quick controls spin 20 to 50 lb in plate jumps, keep the starting value in view and commit only on Done', async () => {
    const change = jest.fn();
    await render(field(change));
    await open();
    expect(screen.getByText('Was 20 lb')).toBeTruthy();
    for (let n = 0; n < 7; n++) await fireEvent.press(button('Increase by 5 lb'));
    await fireEvent.press(button('Decrease by 5 lb'));
    const wheel = screen.getByRole('adjustable', { name: 'Load wheel' });
    expect(wheel.props.accessibilityValue).toMatchObject({ now: 50, text: '50 lb' });
    expect(change).not.toHaveBeenCalled();
    await fireEvent.press(button('Done'));
    expect(change.mock.calls).toEqual([[50]]);
  });

  test('rep quick controls move one rep and stop at the wheel limits', async () => {
    const change = jest.fn();
    await render(field(change, { kind: 'reps', value: 2 }));
    await open('Reps');
    for (let n = 0; n < 3; n++) await fireEvent.press(button('Decrease by 1 rep'));
    expect(screen.getByRole('adjustable', { name: 'Reps wheel' }).props.accessibilityValue.now).toBe(1);
    await fireEvent.press(button('Done'));
    expect(change.mock.calls).toEqual([[1]]);
  });

  test('unchanged precision, cancellation, backdrop dismissal and a disabled transition never commit', async () => {
    const change = jest.fn();
    const original = 22.046226218;
    const view = await render(field(change, { value: original }));
    await open();
    expect(screen.getByLabelText('Load wheel').props.accessibilityValue.now).toBe(original);
    await fireEvent.press(button('Done'));
    expect(Haptics.selectionAsync).not.toHaveBeenCalled();
    await open();
    await fireEvent(screen.getByLabelText('Load wheel'), 'accessibilityAction', adjust('increment'));
    await fireEvent.press(button('Cancel'));
    await open();
    await fireEvent.press(button('Enter exact value'));
    const input = screen.getByDisplayValue(String(original));
    await fireEvent.changeText(input, '50');
    await fireEvent.press(screen.getByTestId('quantity-backdrop', { includeHiddenElements: true }));
    await open();
    await fireEvent.press(button('Enter exact value'));
    await fireEvent.changeText(screen.getByLabelText('Exact Load, lb'), '45');
    const staleDone = screen.getByDisplayValue('45').props.onSubmitEditing;
    await view.rerender(field(change, { disabled: true, disabledReason: 'Saving this set.' }));
    expect(screen.getByText('Saving this set.')).toBeTruthy();
    expect(button('Increase Load').props.accessibilityHint).toBe('Saving this set.');
    const load = screen.getByLabelText('Load');
    expect(load.props.accessibilityState.disabled).toBe(true);
    await act(async () => { staleDone(); });
    expect(screen.queryByLabelText('Load wheel')).toBeNull();
    expect(change).not.toHaveBeenCalled();
  });

  test('the keypad rejects malformed or excessive loads and retains an exact decimal through a round trip', async () => {
    const change = jest.fn();
    await render(field(change));
    await open();
    await fireEvent.press(button('Enter exact value'));
    const input = screen.getByLabelText('Exact Load, lb');
    for (const invalid of ['', '-1', '1e2', '22..5', '1102.32']) {
      await fireEvent.changeText(input, invalid);
      expect(button('Done').props.accessibilityState.disabled).toBe(true);
      await fireEvent(input, 'submitEditing');
      expect(change).not.toHaveBeenCalled();
    }
    await fireEvent.changeText(input, '50,25');
    await fireEvent.press(button('Use wheel'));
    expect(screen.getByLabelText('Load wheel').props.accessibilityValue.now).toBe(50.25);
    await fireEvent.press(button('Done'));
    expect(change.mock.calls).toEqual([[50.25]]);
  });

  test('reps use whole numbers through 100 and keypad submit commits once', async () => {
    const change = jest.fn();
    await render(field(change, { kind: 'reps', value: 8 }));
    await open('Reps');
    const wheel = screen.getByLabelText('Reps wheel');
    expect(wheel.props.accessibilityValue).toMatchObject({ min: 1, max: 100, now: 8 });
    await fireEvent(wheel, 'accessibilityAction', adjust('increment'));
    await fireEvent.press(button('Enter exact value'));
    const input = screen.getByDisplayValue('9');
    for (const invalid of ['0', '3.5', '101']) {
      await fireEvent.changeText(input, invalid);
      expect(button('Done').props.accessibilityState.disabled).toBe(true);
    }
    await fireEvent.changeText(input, '100');
    await fireEvent(input, 'submitEditing');
    expect(change.mock.calls).toEqual([[100]]);
  });
});
