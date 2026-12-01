import 'react-native-gesture-handler/jestSetup';
import React, { useState } from 'react';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo, Dimensions, Platform, StyleSheet, Text } from 'react-native';
import * as Haptics from 'expo-haptics';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils';
import {
  WheelPicker, applyGesture, countOf, flingDistance, indexOfValue, maxRowsPerGesture, parseTyped, planGestures, settleIndex, spokenValue,
  valueAtIndex, wheelMotion, wheelRowHeight, wheelVisibleRows, type EntrySize, type WheelColumn,
} from '../../src/features/shared/entry';
import { dragOffset, indexAtOffset, rowFade, settleDuration } from '../../src/features/shared/entry/model';
import { MotionProvider } from '../../src/features/shared/motionProvider';
import { Sheet } from '../../src/features/shared/ui';

const AGE = { min: 13, max: 120 } as const;
const hidden = { includeHiddenElements: true } as const;
const os = Platform.OS;
const setOs = (value: string) => Object.defineProperty(Platform, 'OS', { value, configurable: true });
afterEach(() => { setOs(os); });

// RN's Jest setup reports a system text scale of 2 (the large-text threshold). Pin it to 1 so geometry is the
// designed one; tests that are about text scale change it.
let fontScale = 1;
beforeEach(() => {
  fontScale = 1;
  jest.spyOn(Dimensions, 'get').mockImplementation(() => ({ width: 402, height: 874, scale: 3, fontScale }));
});

const quietHaptics = () => jest.spyOn(Haptics, 'selectionAsync').mockResolvedValue(undefined);

function agePicker(age: number, onChange: (value: number) => void, size?: EntrySize) {
  const column: WheelColumn = { label: 'Age', value: age, onChange, ...AGE, unit: 'yr', spokenUnit: ['year', 'years'] };
  return <WheelPicker label="Age" testID="age" size={size} columns={[column]} />;
}

function AgeHarness({ initial = 34, onChange, size, reduceMotion = false }: {
  initial?: number; onChange?: (value: number) => void; size?: EntrySize; reduceMotion?: boolean;
}) {
  const [age, setAge] = useState(initial);
  return (
    <MotionProvider reduceMotion={reduceMotion}>
      {agePicker(age, (value) => { setAge(value); onChange?.(value); }, size)}
    </MotionProvider>
  );
}

const action = (name: string) => ({ nativeEvent: { actionName: name } });
const wheel = (id = 'age') => screen.getByTestId(id);
const text = (id = 'age') => wheel(id).props.accessibilityValue.text as string;

/* ---------------- model ---------------- */

describe('wheel model', () => {
  test('rows map to values and back, clamped, with no floating-point drift', () => {
    expect(countOf(AGE)).toBe(108);
    expect(valueAtIndex(AGE, 0)).toBe(13);
    expect(valueAtIndex(AGE, 107)).toBe(120);
    expect(valueAtIndex(AGE, -4)).toBe(13);
    expect(valueAtIndex(AGE, 500)).toBe(120);
    expect(indexOfValue(AGE, 34)).toBe(21);
    expect(indexOfValue(AGE, 5)).toBe(0);
    expect(indexOfValue(AGE, 900)).toBe(107);
    const weight = { min: 15, max: 500, step: 0.5 };
    expect(countOf(weight)).toBe(971);
    expect(valueAtIndex(weight, 1)).toBe(15.5);
    expect(valueAtIndex(weight, 135)).toBe(82.5);
    expect(indexOfValue(weight, 82.5)).toBe(135);
    const tenths = { min: 0, max: 1, step: 0.1 };
    expect(valueAtIndex(tenths, 3)).toBe(0.3);
  });

  test('a drag moves the offset against the finger and stops rigidly at both ends', () => {
    expect(dragOffset(100, -44, 44, 108)).toBe(144);
    expect(dragOffset(100, 44, 44, 108)).toBe(56);
    expect(dragOffset(10, 400, 44, 108)).toBe(0);
    expect(dragOffset(4600, -400, 44, 108)).toBe(107 * 44);
    expect(indexAtOffset(131, 44, 108)).toBe(3);
    expect(indexAtOffset(-50, 44, 108)).toBe(0);
    expect(indexAtOffset(99999, 44, 108)).toBe(107);
  });

  test('a release carries momentum, capped, and snaps to a row', () => {
    expect(flingDistance(0)).toBe(0);
    expect(flingDistance(-1000)).toBe(-flingDistance(1000));
    expect(flingDistance(1e9)).toBe(flingDistance(wheelMotion.maxFlingVelocity));
    expect(settleIndex({ offset: 21 * 44, velocity: 0, rowHeight: 44, count: 108 })).toBe(21);
    expect(settleIndex({ offset: 21 * 44 + 20, velocity: 0, rowHeight: 44, count: 108 })).toBe(21);
    expect(settleIndex({ offset: 21 * 44 + 23, velocity: 0, rowHeight: 44, count: 108 })).toBe(22);
    expect(settleIndex({ offset: 0, velocity: 2000, rowHeight: 44, count: 108 })).toBeGreaterThan(20);
    expect(settleIndex({ offset: 0, velocity: -2000, rowHeight: 44, count: 108 })).toBe(0);
    expect(settleIndex({ offset: 0, velocity: 1e6, rowHeight: 44, count: 108 })).toBe(Math.floor(flingDistance(1e6) / 44 + 0.5));
    expect(settleIndex({ offset: 0, velocity: 1e6, rowHeight: 44, count: 20 })).toBe(19);
  });

  test('the settle animation stays inside the transition bounds', () => {
    const bounds = { min: 160, max: 400 };
    expect(settleDuration(0, bounds)).toBe(160);
    expect(settleDuration(5, bounds)).toBe(200);
    expect(settleDuration(90, bounds)).toBe(400);
    expect(settleDuration(-90, bounds)).toBe(400);
  });

  test('gesture model: any age from 13 to 120 is reachable from any age in at most three gestures', () => {
    // The row heights the component uses: Standard 44 with five visible rows, Large 64 and the capped scaled sizes
    // with three. A gesture is a drag across the visible rows plus a release at no more than the capped velocity.
    const layouts: readonly (readonly [rowHeight: number, visibleRows: number])[] = [
      [wheelRowHeight('standard'), wheelVisibleRows('standard')],
      [wheelRowHeight('standard', 2), wheelVisibleRows('standard')],
      [wheelRowHeight('large'), wheelVisibleRows('large')],
      [wheelRowHeight('large', 1.5), wheelVisibleRows('large')],
    ];
    const count = countOf(AGE);
    for (const [rowHeight, visibleRows] of layouts) {
      expect(3 * maxRowsPerGesture(rowHeight, visibleRows)).toBeGreaterThanOrEqual(count - 1);
      // Every destination from every fourth start and from both ends keeps the sweep quick without leaving gaps.
      for (let from = 0; from < count; from += from % 4 === 0 && from + 4 < count ? 4 : count - 1 - from || 1) {
        for (let to = 0; to < count; to += 1) {
          const plan = planGestures(from, to, rowHeight, visibleRows, count);
          expect(plan.length).toBeLessThanOrEqual(3);
          // Replay the plan through the model instead of trusting the planner's own arithmetic.
          const reached = plan.reduce((at, gesture) => applyGesture(at, gesture, rowHeight, count), from);
          expect(reached).toBe(to);
          for (const gesture of plan) {
            expect(Math.abs(gesture.translationY)).toBeLessThanOrEqual(visibleRows * rowHeight);
            expect(Math.abs(gesture.velocityY)).toBeLessThanOrEqual(wheelMotion.maxFlingVelocity + 1e-6);
          }
        }
      }
    }
  });

  test('typed text is read inside the range, clamped to it with the end named, or refused', () => {
    expect(parseTyped('57', AGE)).toEqual({ kind: 'value', value: 57, clamped: null });
    expect(parseTyped(' 57 ', AGE)).toEqual({ kind: 'value', value: 57, clamped: null });
    expect(parseTyped('500', AGE)).toEqual({ kind: 'value', value: 120, clamped: 'max' });
    expect(parseTyped('3', AGE)).toEqual({ kind: 'value', value: 13, clamped: 'min' });
    expect(parseTyped('', AGE)).toEqual({ kind: 'empty' });
    expect(parseTyped('   ', AGE)).toEqual({ kind: 'empty' });
    expect(parseTyped('abc', AGE)).toEqual({ kind: 'invalid' });
    expect(parseTyped('12.9', AGE)).toEqual({ kind: 'value', value: 13, clamped: 'min' });
    expect(parseTyped('34.9', AGE)).toEqual({ kind: 'value', value: 34, clamped: null });
    expect(parseTyped('72,5', { min: 15, max: 500, step: 0.5 })).toEqual({ kind: 'value', value: 72.5, clamped: null });
    expect(parseTyped('72.3', { min: 15, max: 500, step: 0.5 })).toEqual({ kind: 'value', value: 72.5, clamped: null });
  });
});

/* ---------------- component ---------------- */

describe('WheelPicker accessibility', () => {
  test('is an adjustable control named for what it sets, announcing the value with its unit', async () => {
    await render(<AgeHarness />);
    const control = wheel();
    expect(control.props.accessibilityRole).toBe('adjustable');
    expect(control.props.accessible).toBe(true);
    expect(control.props.accessibilityLabel).toBe('Age');
    expect(control.props.accessibilityValue).toEqual({ min: 13, max: 120, now: 34, text: '34 years' });
    expect(control.props.accessibilityActions).toEqual([
      { name: 'increment' }, { name: 'decrement' }, { name: 'activate', label: 'Type a value' },
    ]);
  });

  test('speaks a singular unit for one and keeps decimals for fractional steps', () => {
    const column: WheelColumn = { label: 'Age', value: 13, onChange: () => undefined, ...AGE, spokenUnit: ['year', 'years'] };
    expect(spokenValue(column, 1)).toBe('1 year');
    expect(spokenValue(column, 34)).toBe('34 years');
    const kilograms: WheelColumn = { label: 'Weight', value: 72, onChange: () => undefined, min: 15, max: 500, step: 0.5, unit: 'kg', spokenUnit: 'kilograms' };
    expect(spokenValue(kilograms, 72)).toBe('72.0 kilograms');
    expect(spokenValue(kilograms, 72.5)).toBe('72.5 kilograms');
    expect(spokenValue({ ...kilograms, spokenUnit: undefined, unit: undefined }, 72.5)).toBe('72.5');
  });

  test('screen-reader increment and decrement change the value by one step', async () => {
    const onChange = jest.fn();
    await render(<AgeHarness onChange={onChange} />);
    await fireEvent(wheel(), 'accessibilityAction', action('increment'));
    expect(onChange).toHaveBeenLastCalledWith(35);
    expect(text()).toBe('35 years');
    await fireEvent(wheel(), 'accessibilityAction', action('increment'));
    expect(onChange).toHaveBeenLastCalledWith(36);
    await fireEvent(wheel(), 'accessibilityAction', action('decrement'));
    await fireEvent(wheel(), 'accessibilityAction', action('decrement'));
    await fireEvent(wheel(), 'accessibilityAction', action('decrement'));
    expect(onChange).toHaveBeenLastCalledWith(33);
    expect(text()).toBe('33 years');
    expect(onChange).toHaveBeenCalledTimes(5);
  });

  test('steps by the column step, not by one', async () => {
    const onChange = jest.fn();
    function Weight() {
      const [kg, setKg] = useState(72.5);
      return <WheelPicker label="Weight" testID="kg" columns={[{ label: 'Kilograms', value: kg, onChange: (v) => { setKg(v); onChange(v); }, min: 15, max: 500, step: 0.5, unit: 'kg', spokenUnit: 'kilograms' }]} />;
    }
    await render(<Weight />);
    await fireEvent(wheel('kg'), 'accessibilityAction', action('increment'));
    expect(onChange).toHaveBeenLastCalledWith(73);
    await fireEvent(wheel('kg'), 'accessibilityAction', action('decrement'));
    await fireEvent(wheel('kg'), 'accessibilityAction', action('decrement'));
    expect(onChange).toHaveBeenLastCalledWith(72);
    expect(text('kg')).toBe('72.0 kilograms');
  });

  test('clamps to its range: no step past either end', async () => {
    const onChange = jest.fn();
    const view = await render(<AgeHarness initial={120} onChange={onChange} />);
    await fireEvent(wheel(), 'accessibilityAction', action('increment'));
    expect(onChange).not.toHaveBeenCalled();
    expect(text()).toBe('120 years');
    await view.unmount();
    await render(<AgeHarness initial={13} onChange={onChange} />);
    await fireEvent(wheel(), 'accessibilityAction', action('decrement'));
    expect(onChange).not.toHaveBeenCalled();
    expect(text()).toBe('13 years');
  });

  test('the parent can move the wheel', async () => {
    const view = await render(<MotionProvider reduceMotion={false}>{agePicker(34, () => undefined)}</MotionProvider>);
    expect(text()).toBe('34 years');
    await view.rerender(<MotionProvider reduceMotion={false}>{agePicker(61, () => undefined)}</MotionProvider>);
    expect(text()).toBe('61 years');
    expect(screen.getByTestId('age-row-61', hidden)).toBeTruthy();
    // A value outside the range is shown at the nearest end.
    await view.rerender(<MotionProvider reduceMotion={false}>{agePicker(900, () => undefined)}</MotionProvider>);
    expect(screen.getByTestId('age-row-120', hidden)).toBeTruthy();
  });

  test('the visible rows are hidden from assistive tech; the control is the one stop', async () => {
    await render(<AgeHarness />);
    expect(screen.queryByTestId('age-row-34')).toBeNull();
    expect(screen.getByTestId('age-row-34', hidden)).toBeTruthy();
    expect(screen.getByText('34', hidden)).toBeTruthy();
  });
});

describe('WheelPicker tap to type', () => {
  const open = async () => { await fireEvent.press(screen.getByTestId('age-value', hidden)); return screen.getByTestId('age-input', hidden); };

  test('tapping the selected value opens a number pad entry that commits on submit', async () => {
    const onChange = jest.fn();
    await render(<AgeHarness onChange={onChange} />);
    expect(screen.queryByTestId('age-input', hidden)).toBeNull();
    const input = await open();
    expect(input.props.keyboardType).toBe('number-pad');
    expect(input.props.defaultValue).toBe('34');
    expect(input.props.accessibilityLabel).toBe('Age, type a value');
    await fireEvent.changeText(input, '57');
    await fireEvent(input, 'submitEditing', { nativeEvent: { text: '57' } });
    expect(onChange).toHaveBeenCalledWith(57);
    expect(text()).toBe('57 years');
    expect(screen.queryByTestId('age-input', hidden)).toBeNull();
  });

  test('leaving the field commits too, once', async () => {
    const onChange = jest.fn();
    await render(<AgeHarness onChange={onChange} />);
    const input = await open();
    await fireEvent.changeText(input, '41');
    await fireEvent(input, 'blur');
    await fireEvent(input, 'blur');
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(41);
  });

  test('a typed number outside the range clamps to the end and says so', async () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined);
    const onChange = jest.fn();
    await render(<AgeHarness onChange={onChange} />);
    let input = await open();
    await fireEvent.changeText(input, '500');
    await fireEvent(input, 'submitEditing', { nativeEvent: { text: '500' } });
    expect(onChange).toHaveBeenLastCalledWith(120);
    expect(announce).toHaveBeenLastCalledWith('120 years, the highest allowed');
    input = await open();
    await fireEvent.changeText(input, '4');
    await fireEvent(input, 'submitEditing', { nativeEvent: { text: '4' } });
    expect(onChange).toHaveBeenLastCalledWith(13);
    expect(announce).toHaveBeenLastCalledWith('13 years, the lowest allowed');
  });

  test('empty or unreadable text leaves the value alone', async () => {
    const onChange = jest.fn();
    await render(<AgeHarness onChange={onChange} />);
    let input = await open();
    await fireEvent(input, 'submitEditing', { nativeEvent: { text: '' } });
    input = await open();
    await fireEvent.changeText(input, 'abc');
    await fireEvent(input, 'submitEditing', { nativeEvent: { text: 'abc' } });
    expect(onChange).not.toHaveBeenCalled();
    expect(text()).toBe('34 years');
  });

  test('the double-tap action of the adjustable control opens the same entry', async () => {
    await render(<AgeHarness />);
    await fireEvent(wheel(), 'accessibilityAction', action('activate'));
    expect(screen.getByTestId('age-input', hidden)).toBeTruthy();
  });

  test('a fractional column opens a decimal pad', async () => {
    await render(<WheelPicker label="Weight" testID="kg" columns={[{ label: 'Kilograms', value: 72.5, onChange: () => undefined, min: 15, max: 500, step: 0.5 }]} />);
    await fireEvent.press(screen.getByTestId('kg-value', hidden));
    expect(screen.getByTestId('kg-input', hidden).props.keyboardType).toBe('decimal-pad');
  });
});

describe('WheelPicker gestures and haptics', () => {
  const pan = async (events: Record<string, number>[]) => {
    await act(async () => { fireGestureHandler(getByGestureTestId('age-pan'), events); });
  };

  test('dragging up by five rows selects the age five later, with one selection haptic', async () => {
    const haptics = quietHaptics();
    const onChange = jest.fn();
    await render(<AgeHarness onChange={onChange} />);
    const rowHeight = wheelRowHeight('standard');
    await pan([{ translationY: -5 * rowHeight, velocityY: 0 }]);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(39);
    expect(text()).toBe('39 years');
    expect(haptics).toHaveBeenCalledTimes(1);
  });

  test('dragging down selects an earlier age', async () => {
    quietHaptics();
    const onChange = jest.fn();
    await render(<AgeHarness onChange={onChange} />);
    await pan([{ translationY: 3 * wheelRowHeight('standard'), velocityY: 0 }]);
    expect(onChange).toHaveBeenCalledWith(31);
  });

  test('a release between rows snaps to the nearer one', async () => {
    quietHaptics();
    const onChange = jest.fn();
    await render(<AgeHarness onChange={onChange} />);
    const rowHeight = wheelRowHeight('standard');
    await pan([{ translationY: -(2 * rowHeight + rowHeight * 0.4), velocityY: 0 }]);
    expect(onChange).toHaveBeenCalledWith(36);
  });

  test('a flick carries on by the model: the same row the gesture model predicts', async () => {
    quietHaptics();
    const onChange = jest.fn();
    await render(<AgeHarness onChange={onChange} />);
    const rowHeight = wheelRowHeight('standard');
    const gesture = { translationY: -rowHeight * 2, velocityY: -3000 };
    const expected = valueAtIndex(AGE, applyGesture(indexOfValue(AGE, 34), gesture, rowHeight, countOf(AGE)));
    expect(expected).toBeGreaterThan(34 + 20);
    await pan([gesture]);
    expect(onChange).toHaveBeenLastCalledWith(expected);
  });

  test('a flick stops at the end of the range, from either side', async () => {
    quietHaptics();
    const onChange = jest.fn();
    await render(<AgeHarness initial={100} onChange={onChange} />);
    await pan([{ translationY: -100, velocityY: -50000 }]);
    expect(onChange).toHaveBeenLastCalledWith(120);
    await pan([{ translationY: 100, velocityY: 50000 }]);
    // The release velocity is capped, so one flick cannot throw the wheel the whole way back.
    expect(onChange.mock.calls.at(-1)?.[0]).toBeLessThan(120);
    expect(onChange.mock.calls.at(-1)?.[0]).toBeGreaterThanOrEqual(13);
  });

  test('a hard flick down from a young age lands on the minimum', async () => {
    quietHaptics();
    const onChange = jest.fn();
    await render(<AgeHarness initial={30} onChange={onChange} />);
    await pan([{ translationY: 100, velocityY: 50000 }]);
    expect(onChange).toHaveBeenLastCalledWith(13);
  });

  test('each screen-reader step gives one selection haptic, and a clamped step gives none', async () => {
    const haptics = quietHaptics();
    await render(<AgeHarness initial={119} />);
    await fireEvent(wheel(), 'accessibilityAction', action('increment'));
    await fireEvent(wheel(), 'accessibilityAction', action('increment'));
    expect(haptics).toHaveBeenCalledTimes(1);
  });

  test('a typed value gives one haptic; haptics are iOS only', async () => {
    const haptics = quietHaptics();
    await render(<AgeHarness />);
    await fireEvent.press(screen.getByTestId('age-value', hidden));
    const input = screen.getByTestId('age-input', hidden);
    await fireEvent(input, 'submitEditing', { nativeEvent: { text: '50' } });
    expect(haptics).toHaveBeenCalledTimes(1);
    setOs('android');
    await fireEvent(wheel(), 'accessibilityAction', action('increment'));
    expect(haptics).toHaveBeenCalledTimes(1);
  });

  test('the same drag works under Reduce Motion, landing on the row without travel', async () => {
    quietHaptics();
    const onChange = jest.fn();
    await render(<AgeHarness onChange={onChange} reduceMotion />);
    await pan([{ translationY: -3 * wheelRowHeight('standard'), velocityY: 0 }]);
    expect(onChange).toHaveBeenCalledWith(37);
  });
});

describe('WheelPicker keyboard on web', () => {
  const key = async (name: string) => {
    const preventDefault = jest.fn();
    await fireEvent(wheel(), 'keyDown', { key: name, preventDefault });
    return preventDefault;
  };

  test('arrow keys move one row, Page keys ten, Home and End the ends; Enter opens typing', async () => {
    setOs('web');
    const onChange = jest.fn();
    await render(<AgeHarness onChange={onChange} />);
    expect(wheel().props.focusable).toBe(true);
    expect((await key('ArrowDown')).mock.calls).toHaveLength(1);
    expect(onChange).toHaveBeenLastCalledWith(35);
    await key('ArrowUp');
    await key('ArrowUp');
    expect(onChange).toHaveBeenLastCalledWith(33);
    await key('PageDown');
    expect(onChange).toHaveBeenLastCalledWith(43);
    await key('PageUp');
    expect(onChange).toHaveBeenLastCalledWith(33);
    await key('End');
    expect(onChange).toHaveBeenLastCalledWith(120);
    await key('Home');
    expect(onChange).toHaveBeenLastCalledWith(13);
    await key('ArrowUp');
    expect(text()).toBe('13 years');
    expect((await key('a')).mock.calls).toHaveLength(0);
    await key('Enter');
    expect(screen.getByTestId('age-input', hidden)).toBeTruthy();
  });

  test('native builds do not attach key handling', async () => {
    await render(<AgeHarness />);
    expect(wheel().props.onKeyDown).toBeUndefined();
    expect(wheel().props.focusable).toBeUndefined();
  });
});

describe('WheelPicker layout', () => {
  test('Standard rows are 44 pt and Large rows are at least 56 pt, growing with the value line height', () => {
    expect(wheelRowHeight('standard')).toBe(44);
    expect(wheelRowHeight('large')).toBeGreaterThanOrEqual(56);
    expect(wheelRowHeight('large', 1.5)).toBeGreaterThanOrEqual(56);
    expect(wheelRowHeight('standard', 2)).toBeGreaterThan(wheelRowHeight('standard'));
    expect(wheelRowHeight('large', 1.5)).toBeGreaterThan(wheelRowHeight('large'));
    expect(wheelVisibleRows('standard')).toBe(5);
    expect(wheelVisibleRows('large')).toBe(3);
  });

  test('the size prop picks the row height; the rows render at it', async () => {
    const rowStyle = (id: string) => StyleSheet.flatten(screen.getByTestId(id, hidden).props.style);
    const view = await render(<AgeHarness size="standard" />);
    expect(rowStyle('age-row-34').height).toBe(wheelRowHeight('standard'));
    await view.rerender(<AgeHarness size="large" />);
    expect(rowStyle('age-row-34').height).toBeGreaterThanOrEqual(56);
  });

  test('without a size prop it follows the system text scale', async () => {
    const rowStyle = (id: string) => StyleSheet.flatten(screen.getByTestId(id, hidden).props.style);
    fontScale = 2;
    const view = await render(<AgeHarness />);
    expect(rowStyle('age-row-34').height).toBeGreaterThanOrEqual(56);
    await view.unmount();
    fontScale = 1;
    await render(<AgeHarness />);
    expect(rowStyle('age-row-34').height).toBe(wheelRowHeight('standard'));
  });

  test('rows fade by per-row opacity: full on the band, less each row out, none beyond three', async () => {
    await render(<AgeHarness />);
    const opacity = (value: number) => StyleSheet.flatten(screen.getByTestId(`age-row-${value}`, hidden).props.style).opacity as number;
    expect(opacity(34)).toBe(1);
    expect(opacity(35)).toBeLessThan(opacity(34));
    expect(opacity(36)).toBeLessThan(opacity(35));
    expect(opacity(37)).toBe(0);
    expect(opacity(33)).toBe(opacity(35));
    expect(opacity(31)).toBe(0);
  });

  test('the fade is linear between whole rows and symmetric about the band', () => {
    expect(rowFade(0)).toBe(1);
    expect(rowFade(1)).toBeCloseTo(0.62);
    expect(rowFade(2)).toBeCloseTo(0.32);
    expect(rowFade(3)).toBe(0);
    expect(rowFade(9)).toBe(0);
    expect(rowFade(0.5)).toBeCloseTo((1 + 0.62) / 2);
    expect(rowFade(-1.5)).toBeCloseTo(rowFade(1.5));
    for (let d = 0; d < 3; d += 0.1) expect(rowFade(d + 0.1)).toBeLessThanOrEqual(rowFade(d) + 1e-9);
  });

  test('only the rows near the band are mounted, so a long column stays cheap', async () => {
    await render(<AgeHarness />);
    expect(screen.getByTestId('age-row-34', hidden)).toBeTruthy();
    expect(screen.getByTestId('age-row-39', hidden)).toBeTruthy();
    expect(screen.queryByTestId('age-row-60', hidden)).toBeNull();
    expect(screen.queryByTestId('age-row-13', hidden)).toBeNull();
  });

  test('the unit shows beside the selected value', async () => {
    await render(<AgeHarness />);
    expect(screen.getByText('yr', hidden)).toBeTruthy();
  });

  test('uses no gradient or mask: the band is flat and the fade is per-row opacity', () => {
    const dir = join(__dirname, '../../src/features/shared/entry');
    for (const file of readdirSync(dir).filter((name) => /\.tsx?$/.test(name) && name !== 'EntryGallery.tsx')) {
      const source = readFileSync(join(dir, file), 'utf8');
      expect(source).not.toMatch(/LinearGradient|RadialGradient|MaskedView|react-native-svg|boxShadow|shadowRadius|elevation:/);
    }
  });
});

describe('WheelPicker with two columns and a unit selector', () => {
  const height = (size?: EntrySize) => (
    <MotionProvider reduceMotion={false}>
      <WheelPicker label="Height" testID="height" size={size} unitSelector={<Text testID="selector">ft in</Text>} columns={[
        { key: 'feet', label: 'Feet', value: 5, onChange: onFeet, min: 1, max: 8, unit: 'ft', spokenUnit: ['foot', 'feet'] },
        { key: 'inches', label: 'Inches', value: 7, onChange: onInches, min: 0, max: 11, unit: 'in', spokenUnit: ['inch', 'inches'] },
      ]} />
    </MotionProvider>
  );
  const onFeet = jest.fn();
  const onInches = jest.fn();

  test('each column is its own adjustable control named with the group', async () => {
    quietHaptics();
    onFeet.mockClear();
    onInches.mockClear();
    await render(height());
    expect(wheel('height-feet').props.accessibilityLabel).toBe('Height, Feet');
    expect(wheel('height-feet').props.accessibilityValue.text).toBe('5 feet');
    expect(wheel('height-inches').props.accessibilityLabel).toBe('Height, Inches');
    expect(wheel('height-inches').props.accessibilityValue.text).toBe('7 inches');
    expect(wheel('height-feet').props.accessibilityRole).toBe('adjustable');
    expect(screen.getByTestId('height-group')).toBeTruthy();
    await fireEvent(wheel('height-inches'), 'accessibilityAction', action('increment'));
    expect(onInches).toHaveBeenCalledWith(8);
    expect(onFeet).not.toHaveBeenCalled();
    await fireEvent(wheel('height-feet'), 'accessibilityAction', action('decrement'));
    expect(onFeet).toHaveBeenCalledWith(4);
    await act(async () => { fireGestureHandler(getByGestureTestId('height-inches-pan'), [{ translationY: -3 * wheelRowHeight('standard'), velocityY: 0 }]); });
    expect(onInches).toHaveBeenLastCalledWith(10);
  });

  test('the unit selector sits beside the label at Standard and beneath the columns at Large', async () => {
    const order = () => {
      const tree = JSON.stringify(screen.toJSON());
      return { selector: tree.indexOf('"selector"'), columns: tree.indexOf('"height-feet"') };
    };
    const view = await render(height('standard'));
    expect(order().selector).toBeGreaterThan(-1);
    expect(order().selector).toBeLessThan(order().columns);
    await view.rerender(height('large'));
    expect(order().selector).toBeGreaterThan(order().columns);
  });

  test('a column without a testID or group testID has none, and is still reachable by label', async () => {
    await render(<WheelPicker label="Age" columns={[{ label: 'Age', value: 34, onChange: () => undefined, ...AGE }]} />);
    expect(screen.getByLabelText('Age')).toBeTruthy();
  });
});

describe('WheelPicker inside the shared Sheet', () => {
  test('works as the sheet content', async () => {
    const onChange = jest.fn();
    function InSheet() {
      const [age, setAge] = useState(34);
      return (
        <MotionProvider reduceMotion={false}>
          <Sheet visible title="How old are you?" onClose={() => undefined}>
            {agePicker(age, (value) => { setAge(value); onChange(value); })}
          </Sheet>
        </MotionProvider>
      );
    }
    await render(<InSheet />);
    expect(screen.getByText('How old are you?')).toBeTruthy();
    await fireEvent(wheel(), 'accessibilityAction', action('increment'));
    expect(onChange).toHaveBeenCalledWith(35);
    expect(text()).toBe('35 years');
  });
});
