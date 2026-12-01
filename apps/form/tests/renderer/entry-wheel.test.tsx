import 'react-native-gesture-handler/jestSetup';
import React, { useState } from 'react';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo, Dimensions, Platform, StyleSheet, Text } from 'react-native';
import * as Haptics from 'expo-haptics';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { State } from 'react-native-gesture-handler';
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils';
import {
  WheelPicker, applyGesture, countOf, flingDistance, indexOfValue, maxRowsPerGesture, parseTyped, planGestures, settleIndex, spokenValue,
  valueAtIndex, wheelMotion, wheelRowHeight, wheelVisibleRows, type EntrySize, type WheelColumn,
} from '../../src/features/shared/entry';
import { dragOffset, glideDuration, indexAtOffset, rowFade, settleDuration } from '../../src/features/shared/entry/model';
import { motionDuration } from '../../src/features/shared/motion';
import { MotionProvider } from '../../src/features/shared/motionProvider';
import { Sheet } from '../../src/features/shared/ui';
import {
  clampFeetInches, cmToFeetInches, feetInchesToCm, heightInchLimits, IN_PER_FT,
} from '../../src/features/shared/entry/units';
import { animationProgress, decayRest, flushAnimations, playFrames, resetAnimations, stableReanimated, type Trajectory } from './stable-reanimated';

// This suite reads where the band is, so it uses a Reanimated stand-in whose shared values are stable across renders
// and whose animation callbacks wait for `flushAnimations()`, as they do on the UI thread. Other suites keep the shared mock.
jest.mock('react-native-reanimated', () => require('./stable-reanimated').stableReanimated);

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
  resetAnimations();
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

const flush = async () => { await act(async () => { flushAnimations(); }); };
const rowTop = (id: string): number => {
  const style = StyleSheet.flatten(screen.getByTestId(id, hidden).props.style);
  return (style.transform as { translateY: number }[])[0].translateY;
};
const mountedRows = (id = 'age') => screen.queryAllByTestId(new RegExp(`^${id}-row-`), hidden).length;
const tap = async (id = 'age') => {
  await act(async () => { fireGestureHandler(getByGestureTestId(`${id}-pan`), [{ state: State.BEGAN }, { state: State.FAILED }]); });
};
const dragBy = async (id: string, translationY: number, velocityY = 0) => {
  await act(async () => { fireGestureHandler(getByGestureTestId(`${id}-pan`), [{ translationY, velocityY }]); });
};

/* ---------------- model ---------------- */

describe('wheel model', () => {
  test('whole steps preserve a fractional origin and stay within fractional bounds', () => {
    const range = { min: 0.5, max: 2.5, step: 1 };
    expect(Array.from({ length: countOf(range) }, (_, index) => valueAtIndex(range, index))).toEqual([0.5, 1.5, 2.5]);
    expect(parseTyped('2.5', range)).toEqual({ kind: 'value', value: 2.5, clamped: null });
    expect(parseTyped('3', { ...range, max: 2.4 })).toEqual({ kind: 'value', value: 1.5, clamped: 'max' });
  });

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

  test('a glide takes 3 * distance / speed, so an ease-out cubic leaves at the finger\'s speed, inside the glide bounds', () => {
    const open = { min: 0, max: 1e9 };
    expect(glideDuration(100, 1000, open)).toBeCloseTo(300);
    expect(glideDuration(-100, -1000, open)).toBeCloseTo(300);
    expect(glideDuration(-100, 1000, open)).toBeCloseTo(300);
    // A release's distance is proportional to its speed, so every glide that goes the whole way takes the same ~1.5 s.
    for (const speed of [120, 600, 3000, wheelMotion.maxFlingVelocity]) {
      expect(glideDuration(flingDistance(speed), speed, open)).toBeCloseTo(1497, 0);
    }
    const bounds = { min: 160, max: wheelMotion.maxGlideMs };
    expect(glideDuration(10, 6000, bounds)).toBe(160);
    expect(glideDuration(5000, 100, bounds)).toBe(wheelMotion.maxGlideMs);
    expect(glideDuration(500, 0, bounds)).toBe(160);
    expect(wheelMotion.maxGlideMs).toBeGreaterThan(1497);
    expect(wheelMotion.maxGlideMs).toBeLessThanOrEqual(2000);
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
      // Every start and every destination: all count * count pairs, at every layout.
      for (let from = 0; from < count; from += 1) {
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

  test('pasting a negative age clamps to the lower bound and announces it', async () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined);
    const onChange = jest.fn();
    await render(<AgeHarness onChange={onChange} />);
    const input = await open();
    await fireEvent.changeText(input, '-34');
    await fireEvent(input, 'submitEditing', { nativeEvent: { text: '-34' } });
    expect(onChange.mock.calls).toEqual([[13]]);
    expect(text()).toBe('13 years');
    expect(announce).toHaveBeenLastCalledWith('13 years, the lowest allowed');
  });

  test.each(['lb', 'kg'])('a keyed column drops its open edit after changing to %s with a new range', async (unit) => {
    const onChange = jest.fn();
    const picker = (value: number, max: number, currentUnit: string) => (
      <WheelPicker label="Weight" testID="weight" columns={[{
        key: 'weight', label: 'Weight', value, min: 0, max, step: 0.1, unit: currentUnit, onChange,
      }]} />
    );
    const view = await render(picker(100, 300, 'kg'));
    await fireEvent.press(screen.getByTestId('weight-value', hidden));
    const input = screen.getByTestId('weight-input', hidden);
    await fireEvent.changeText(input, '80');
    const staleBlur = input.props.onBlur;

    const next = unit === 'lb' ? 220.5 : 100;
    await view.rerender(picker(next, 660, unit));
    await act(async () => { staleBlur(); });
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.queryByTestId('weight-input', hidden)).toBeNull();
    expect(text('weight')).toBe(`${next.toFixed(1)} ${unit}`);

    await fireEvent.press(screen.getByTestId('weight-value', hidden));
    const current = screen.getByTestId('weight-input', hidden);
    await fireEvent.changeText(current, '95.5');
    await act(async () => { staleBlur(); });
    expect(screen.getByTestId('weight-input', hidden)).toBeTruthy();
    await fireEvent(current, 'blur');
    expect(onChange.mock.calls).toEqual([[95.5]]);
  });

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

  test.each([[1, 35], [0.25, 34]])('an active pan cancelled at %s rows settles on %s without flinging', async (rows, age) => {
    const onChange = jest.fn();
    await render(<AgeHarness onChange={onChange} />);
    const translationY = -rows * wheelRowHeight('standard');
    const velocityY = -2000;
    await pan([
      { state: State.BEGAN, translationY: 0, velocityY: 0 },
      { state: State.ACTIVE, translationY: 0, velocityY: 0 },
      { state: State.ACTIVE, translationY, velocityY },
      { state: State.CANCELLED, translationY, velocityY },
    ]);
    await flush();
    expect(onChange.mock.calls).toEqual(age === 34 ? [] : [[age]]);
    expect(rowTop(`age-row-${age}`)).toBe(0);
  });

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
    await fireEvent.changeText(input, '50');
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

/* ---------------- where the band is ---------------- */

describe('WheelPicker band position', () => {
  const rowHeight = wheelRowHeight('standard');

  test('after a drag the selected row sits on the band and its neighbours a row away', async () => {
    quietHaptics();
    await render(<AgeHarness />);
    expect(rowTop('age-row-34')).toBe(0);
    expect(rowTop('age-row-35')).toBe(rowHeight);
    await dragBy('age', -5 * rowHeight);
    await flush();
    expect(text()).toBe('39 years');
    expect(rowTop('age-row-39')).toBe(0);
    expect(rowTop('age-row-38')).toBe(-rowHeight);
  });

  // A parent may refuse or clamp a change (the gallery's height wheel clamps feet and inches to 1' 8" ... 8' 6").
  function HeightHarness({ startCm, onCm }: { startCm: number; onCm?: (cm: number) => void }) {
    const [cm, setCm] = useState(startCm);
    const { feet, inches } = cmToFeetInches(cm);
    const set = (next: { feet: number; inches: number }) => { const to = feetInchesToCm(clampFeetInches(next)); setCm(to); onCm?.(to); };
    return (
      <MotionProvider reduceMotion={false}>
        <WheelPicker label="Height" testID="height" columns={[
          { key: 'feet', label: 'Feet', value: feet, onChange: (value) => set({ feet: value, inches }), min: Math.floor(heightInchLimits.min / IN_PER_FT), max: Math.floor(heightInchLimits.max / IN_PER_FT), unit: 'ft', spokenUnit: ['foot', 'feet'] },
          { key: 'inches', label: 'Inches', value: inches, onChange: (value) => set({ feet, inches: value }), min: 0, max: IN_PER_FT - 1, unit: 'in', spokenUnit: ['inch', 'inches'] },
        ]} />
      </MotionProvider>
    );
  }

  test('a parent that clamps a change back to the old value brings the band back: 8 ft 6 in, inches dragged to 11', async () => {
    quietHaptics();
    const onCm = jest.fn();
    await render(<HeightHarness startCm={feetInchesToCm({ feet: 8, inches: 6 })} onCm={onCm} />);
    expect(text('height-inches')).toBe('6 inches');
    await dragBy('height-inches', -5 * rowHeight);
    await flush();
    expect(onCm).toHaveBeenCalledWith(feetInchesToCm({ feet: 8, inches: 6 }));
    expect(text('height-inches')).toBe('6 inches');
    expect(rowTop('height-inches-row-6')).toBe(0);
    expect(rowTop('height-inches-row-11')).toBe(5 * rowHeight);
  });

  test('and at the lowest height: 1 ft 8 in, inches dragged to 0', async () => {
    quietHaptics();
    await render(<HeightHarness startCm={feetInchesToCm({ feet: 1, inches: 8 })} />);
    expect(text('height-inches')).toBe('8 inches');
    await dragBy('height-inches', 8 * rowHeight);
    await flush();
    expect(text('height-inches')).toBe('8 inches');
    expect(rowTop('height-inches-row-8')).toBe(0);
  });

  test('a parent that refuses every change keeps the band on the value it holds', async () => {
    quietHaptics();
    const onChange = jest.fn();
    await render(<MotionProvider reduceMotion={false}>{agePicker(34, onChange)}</MotionProvider>);
    await dragBy('age', -4 * rowHeight);
    await flush();
    expect(onChange).toHaveBeenCalledWith(38);
    expect(rowTop('age-row-34')).toBe(0);
    await fireEvent(wheel(), 'accessibilityAction', action('increment'));
    await flush();
    expect(rowTop('age-row-34')).toBe(0);
  });

  test('a value off the step grid or outside the range is drawn on the nearest row, and that is what is announced', async () => {
    const kg = (value: number) => (
      <WheelPicker label="Weight" testID="kg" columns={[{ label: 'Kilograms', value, onChange: () => undefined, min: 15, max: 500, step: 0.5, unit: 'kg', spokenUnit: 'kilograms' }]} />
    );
    const view = await render(kg(69.9));
    expect(rowTop('kg-row-70')).toBe(0);
    expect(wheel('kg').props.accessibilityValue).toEqual({ min: 15, max: 500, now: 70, text: '70.0 kilograms' });
    await view.rerender(kg(900));
    expect(rowTop('kg-row-500')).toBe(0);
    expect(wheel('kg').props.accessibilityValue).toEqual({ min: 15, max: 500, now: 500, text: '500.0 kilograms' });
    await view.rerender(kg(2));
    expect(rowTop('kg-row-15')).toBe(0);
    expect(wheel('kg').props.accessibilityValue.text).toBe('15.0 kilograms');
  });

  test('a plain tap leaves an off-step value alone instead of rewriting it to the nearest row', async () => {
    const onChange = jest.fn();
    await render(<WheelPicker label="Weight" testID="kg" columns={[{ label: 'Kilograms', value: 69.9, onChange, min: 15, max: 500, step: 0.5, unit: 'kg' }]} />);
    await tap('kg');
    expect(onChange).not.toHaveBeenCalled();
  });

  test('a tap that catches a moving wheel settles on the row it stopped on', async () => {
    quietHaptics();
    const onChange = jest.fn();
    await render(<AgeHarness onChange={onChange} />);
    await dragBy('age', -2 * rowHeight, -3000);
    const flung = onChange.mock.calls.at(-1)?.[0] as number;
    expect(flung).toBeGreaterThan(34 + 20);
    await act(async () => { animationProgress(0.5); });
    await tap();
    const caught = onChange.mock.calls.at(-1)?.[0] as number;
    expect(caught).toBeGreaterThan(34);
    expect(caught).toBeLessThan(flung);
    await flush();
    expect(text()).toBe(`${caught} years`);
    expect(rowTop(`age-row-${caught}`)).toBe(0);
  });
});

/* ---------------- momentum ---------------- */

describe('WheelPicker momentum', () => {
  const rowHeight = wheelRowHeight('standard');
  const bounds = { min: motionDuration.quick, max: wheelMotion.maxGlideMs };
  type TimingConfig = { duration: number; easing: unknown };
  const timingCalls = () => (jest.spyOn(stableReanimated, 'withTiming') as unknown as jest.Mock<(to: number, config: TimingConfig) => unknown>);

  test('a flick is one timed move straight to the row it picked, over the time that starts it at the finger\'s speed', async () => {
    quietHaptics();
    const decay = jest.spyOn(stableReanimated, 'withDecay');
    const timing = timingCalls();
    const onChange = jest.fn();
    await render(<AgeHarness onChange={onChange} />);
    const gesture = { translationY: -2 * rowHeight, velocityY: -3000 };
    const expected = valueAtIndex(AGE, applyGesture(indexOfValue(AGE, 34), gesture, rowHeight, countOf(AGE)));
    await dragBy('age', gesture.translationY, gesture.velocityY);
    expect(decay).not.toHaveBeenCalled();
    expect(timing).toHaveBeenCalledTimes(1);
    const [to, config] = timing.mock.calls[0];
    expect(to).toBe(indexOfValue(AGE, expected) * rowHeight);
    const release = indexOfValue(AGE, 34) * rowHeight + 2 * rowHeight;
    expect(config.duration).toBe(glideDuration(to - release, 3000, bounds));
    expect(config.duration).toBeGreaterThan(motionDuration.ceiling);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(expected);
    await flush();
    expect(text()).toBe(`${expected} years`);
    expect(rowTop(`age-row-${expected}`)).toBe(0);
  });

  test('the release speed is capped before the glide, in both directions', async () => {
    quietHaptics();
    const timing = timingCalls();
    await render(<AgeHarness initial={60} />);
    const column = (countOf(AGE) - 1) * rowHeight;
    await dragBy('age', -100, -50000);
    await dragBy('age', 100, 50000);
    const [up, down] = timing.mock.calls.map(([, config]) => config.duration);
    // At the cap the glide takes about 3 * distance / 6000 pt/s. An uncapped 50000 pt/s would be clamped to 160 ms.
    expect(up).toBe(glideDuration(column - (indexOfValue(AGE, 60) * rowHeight + 100), wheelMotion.maxFlingVelocity, bounds));
    expect(down).toBe(glideDuration(timing.mock.calls[1][0] - (column - 100), -wheelMotion.maxFlingVelocity, bounds));
    expect(Math.min(up, down)).toBeGreaterThan(1000);
  });

  test('a slow release settles on the row with a short timed move, and Reduce Motion with none', async () => {
    quietHaptics();
    const timing = timingCalls();
    await render(<AgeHarness />);
    await dragBy('age', -(2 * rowHeight + rowHeight * 0.4), 0);
    await flush();
    expect(timing).toHaveBeenCalledTimes(1);
    expect(timing.mock.calls[0][1].duration).toBeLessThanOrEqual(motionDuration.ceiling);
    await screen.unmount();
    timing.mockClear();
    await render(<AgeHarness reduceMotion />);
    await dragBy('age', -2 * rowHeight, -4000);
    expect(timing).not.toHaveBeenCalled();
  });

  test('only the rows near the band are mounted while a long flick settles', async () => {
    quietHaptics();
    await render(<AgeHarness />);
    const counts: number[] = [mountedRows()];
    await dragBy('age', -100, -6000);
    counts.push(mountedRows());
    for (const fraction of [0.25, 0.5, 0.75]) {
      await act(async () => { animationProgress(fraction); });
      counts.push(mountedRows());
    }
    await flush();
    counts.push(mountedRows());
    expect(Math.max(...counts)).toBeLessThanOrEqual(24);
    expect(rowTop(`age-row-${text().split(' ')[0]}`)).toBe(0);
  });

  test('Home and End do not mount the whole column', async () => {
    quietHaptics();
    setOs('web');
    await render(<AgeHarness />);
    const counts: number[] = [];
    for (const key of ['End', 'Home', 'End']) {
      await fireEvent(wheel(), 'keyDown', { key, preventDefault: jest.fn() });
      counts.push(mountedRows());
      await flush();
      counts.push(mountedRows());
    }
    expect(Math.max(...counts)).toBeLessThanOrEqual(24);
    expect(text()).toBe('120 years');
    expect(rowTop('age-row-120')).toBe(0);
  });
});

/* ---------------- where a glide lands ---------------- */

describe('WheelPicker glide', () => {
  const rowHeight = wheelRowHeight('standard');
  const frameSpeeds = ({ values, frameMs }: Trajectory) => values.slice(1).map((value, i) => Math.abs(value - values[i]) / (frameMs / 1000));

  /** Flicks a wheel resting on 13 up at `velocity` and plays the whole motion frame by frame at `hz`. */
  async function flick(velocity: number, hz: number) {
    quietHaptics();
    const onChange = jest.fn();
    await render(<AgeHarness initial={13} onChange={onChange} />);
    await dragBy('age', -100, -velocity);
    const reported = onChange.mock.calls.at(-1)?.[0] as number;
    let flights: Trajectory[] = [];
    await act(async () => { flights = playFrames(hz); });
    const flight = flights.reduce((longest, one) => (one.values.length > longest.values.length ? one : longest));
    return { reported, flight, onChange };
  }

  const cases: [velocity: number, hz: number][] = [[6000, 60], [6000, 120], [2500, 60], [2500, 120], [600, 120]];

  test.each(cases)('a %i pt/s flick at %i Hz ends on the row onChange reported', async (velocity, hz) => {
    const { reported, flight } = await flick(velocity, hz);
    expect(reported).toBeGreaterThan(13 + 4);
    expect(flight.values.at(-1)).toBe(indexOfValue(AGE, reported) * rowHeight);
    expect(text()).toBe(`${reported} years`);
    expect(rowTop(`age-row-${reported}`)).toBe(0);
  });

  test.each(cases)('a %i pt/s flick at %i Hz leaves no more than a row to snap, and never speeds up after the release', async (velocity, hz) => {
    const { flight } = await flick(velocity, hz);
    const lastStretch = Math.ceil(motionDuration.quick / flight.frameMs);
    expect(Math.abs(flight.values.at(-1)! - flight.values.at(-1 - lastStretch)!)).toBeLessThanOrEqual(rowHeight);
    const speeds = frameSpeeds(flight);
    for (let i = 1; i < speeds.length; i += 1) expect(speeds[i]).toBeLessThanOrEqual(speeds[i - 1] + 1e-6);
  });

  test.each(cases)('a %i pt/s flick at %i Hz leaves at the finger\'s own speed, give or take rounding to a row', async (velocity, hz) => {
    const { flight } = await flick(velocity, hz);
    const reach = flingDistance(velocity);
    expect(Math.max(...frameSpeeds(flight))).toBeLessThanOrEqual((velocity * (reach + rowHeight / 2)) / reach);
  });

  test('the motion finishes within the glide bound', async () => {
    const { flight } = await flick(wheelMotion.maxFlingVelocity, 60);
    expect((flight.values.length - 1) * flight.frameMs).toBeLessThanOrEqual(wheelMotion.maxGlideMs + 2 * flight.frameMs);
  });

  test('the wheel never hands a flick to withDecay, whose own curve stops short of the model', async () => {
    const decay = jest.spyOn(stableReanimated, 'withDecay');
    await flick(wheelMotion.maxFlingVelocity, 120);
    expect(decay).not.toHaveBeenCalled();
    // Reanimated 4.5.1's decay multiplies the speed by exp(-(1 - d) * totalElapsed * 0.1) every frame, so how far it
    // goes depends on the refresh rate: about 69% of flingDistance at 60 Hz and 50% at 120 Hz.
    const config = { velocity: wheelMotion.maxFlingVelocity, deceleration: wheelMotion.deceleration };
    const model = flingDistance(wheelMotion.maxFlingVelocity);
    expect(decayRest(0, config, 60) / model).toBeGreaterThan(0.6);
    expect(decayRest(0, config, 60) / model).toBeLessThan(0.78);
    expect(decayRest(0, config, 120) / model).toBeGreaterThan(0.4);
    expect(decayRest(0, config, 120) / model).toBeLessThan(0.6);
  });

  test('one selection haptic per committed flick, given at the release', async () => {
    const haptics = quietHaptics();
    await render(<AgeHarness initial={13} />);
    await dragBy('age', -100, -wheelMotion.maxFlingVelocity);
    expect(haptics).toHaveBeenCalledTimes(1);
    await act(async () => { playFrames(120); });
    expect(haptics).toHaveBeenCalledTimes(1);
  });
});

/* ---------------- typing and touches ---------------- */

describe('WheelPicker typing and touches', () => {
  const open = async () => { await fireEvent.press(screen.getByTestId('age-value', hidden)); return screen.getByTestId('age-input', hidden); };

  test('a drag attempted while typing is not delivered to the wheel, and the draft is committed when the field is left', async () => {
    quietHaptics();
    const onChange = jest.fn();
    await render(<AgeHarness onChange={onChange} />);
    const input = await open();
    await fireEvent.changeText(input, '57');
    // The pan is disabled while typing, and RNGH's test driver delivers nothing to a disabled gesture, so onBegin
    // never runs: no animation is cancelled and no touch is treated as a pick of a row.
    expect(getByGestureTestId('age-pan').config.enabled).toBe(false);
    await tap();
    await dragBy('age', -3 * wheelRowHeight('standard'));
    expect(onChange).not.toHaveBeenCalled();
    expect(rowTop('age-row-34')).toBe(0);
    await fireEvent(screen.getByTestId('age-input', hidden), 'blur');
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(57);
    expect(text()).toBe('57 years');
  });

  test('while typing, the selected row\'s own number is not drawn under the input; the rows around it are', async () => {
    quietHaptics();
    await render(<AgeHarness />);
    const rowOpacity = (value: number) => StyleSheet.flatten(screen.getByText(String(value), hidden).props.style).opacity as number | undefined;
    expect(rowOpacity(34)).toBeUndefined();
    const input = await open();
    expect(rowOpacity(34)).toBe(0);
    expect(rowOpacity(35)).toBeUndefined();
    expect(rowOpacity(33)).toBeUndefined();
    await fireEvent.changeText(input, '57');
    await fireEvent(input, 'submitEditing', { nativeEvent: { text: '57' } });
    await flush();
    expect(screen.queryByTestId('age-input', hidden)).toBeNull();
    expect(rowOpacity(57)).toBeUndefined();
    expect(rowOpacity(58)).toBeUndefined();
  });

  test('return in an entry nobody typed into changes nothing, so a value off the step grid is not rewritten', async () => {
    const onChange = jest.fn();
    await render(<WheelPicker label="Weight" testID="kg" columns={[{ label: 'Kilograms', value: 69.9, onChange, min: 15, max: 500, step: 0.5, unit: 'kg' }]} />);
    await fireEvent.press(screen.getByTestId('kg-value', hidden));
    const input = screen.getByTestId('kg-input', hidden);
    expect(input.props.defaultValue).toBe('70.0');
    await fireEvent(input, 'submitEditing', { nativeEvent: { text: '70.0' } });
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.queryByTestId('kg-input', hidden)).toBeNull();
    // Done and leaving the field never re-read the displayed text either.
    await fireEvent.press(screen.getByTestId('kg-value', hidden));
    await fireEvent(screen.getByTestId('kg-input', hidden), 'blur');
    expect(onChange).not.toHaveBeenCalled();
    // Typing the same digits is a choice, and is committed.
    await fireEvent.press(screen.getByTestId('kg-value', hidden));
    await fireEvent.changeText(screen.getByTestId('kg-input', hidden), '70');
    await fireEvent(screen.getByTestId('kg-input', hidden), 'submitEditing', { nativeEvent: { text: '70' } });
    expect(onChange).toHaveBeenCalledWith(70);
  });

  test('the Done bar is at least 44 pt at Standard and at least 56 pt at Large', async () => {
    const barSizes = () => {
      const done = screen.getByTestId('age-done', hidden);
      const inner = done.children[0] as { props: { style?: unknown } };
      return [StyleSheet.flatten(done.props.style).minHeight, (StyleSheet.flatten(inner.props.style as never) as { minHeight: number }).minHeight] as number[];
    };
    const view = await render(<AgeHarness size="standard" />);
    await open();
    expect(barSizes().every((size) => size >= 44)).toBe(true);
    expect(Math.max(...barSizes())).toBeLessThan(56);
    await view.unmount();
    await render(<AgeHarness size="large" />);
    await open();
    expect(barSizes().every((size) => size >= 56)).toBe(true);
  });

  test('the wheel does not drag while a value is being typed', async () => {
    quietHaptics();
    const onChange = jest.fn();
    await render(<AgeHarness onChange={onChange} />);
    await open();
    expect(getByGestureTestId('age-pan').config.enabled).toBe(false);
    await dragBy('age', -3 * wheelRowHeight('standard'));
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByTestId('age-input', hidden)).toBeTruthy();
  });

  test('the typing input is reachable by assistive tech, not buried in the hidden rows', async () => {
    await render(<AgeHarness />);
    await open();
    // No includeHiddenElements here: a hidden input is what VoiceOver would not find.
    expect(screen.getByTestId('age-input')).toBeTruthy();
    expect(screen.getByLabelText('Age, type a value')).toBeTruthy();
  });

  test('on iOS the number pad has a Done bar that commits what was typed, once', async () => {
    quietHaptics();
    const onChange = jest.fn();
    await render(<AgeHarness onChange={onChange} />);
    const input = await open();
    expect(typeof input.props.inputAccessoryViewID).toBe('string');
    const done = screen.getByTestId('age-done', hidden);
    expect(done.props.accessibilityLabel).toBe('Done');
    await fireEvent.changeText(input, '57');
    expect(onChange).not.toHaveBeenCalled();
    await fireEvent.press(done);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(57);
    expect(text()).toBe('57 years');
    expect(screen.queryByTestId('age-input', hidden)).toBeNull();
  });

  test('other platforms have no accessory bar (their pad has its own way to finish)', async () => {
    setOs('android');
    await render(<AgeHarness />);
    const input = await open();
    expect(input.props.inputAccessoryViewID).toBeUndefined();
    expect(screen.queryByTestId('age-done', hidden)).toBeNull();
  });

  test('the pan is live again once the entry closes', async () => {
    quietHaptics();
    const onChange = jest.fn();
    await render(<AgeHarness onChange={onChange} />);
    const input = await open();
    await fireEvent.changeText(input, '40');
    await fireEvent(input, 'submitEditing', { nativeEvent: { text: '40' } });
    expect(getByGestureTestId('age-pan').config.enabled).not.toBe(false);
    await dragBy('age', -2 * wheelRowHeight('standard'));
    expect(onChange).toHaveBeenLastCalledWith(42);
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
