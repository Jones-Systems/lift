// FPL-02 Segmented: a raised thumb that follows the selection, an explicit disabled state that stays readable, wrapping
// and stacking for large text, and a selection haptic only when the value actually changes.
import React from 'react';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet, type ViewStyle } from 'react-native';
import * as Haptics from 'expo-haptics';
import * as Reanimated from 'react-native-reanimated';
import { ReduceMotion } from 'react-native-reanimated';
import { motionScale } from '../../src/features/shared/motion';
import { MotionProvider } from '../../src/features/shared/motionProvider';
import { L, t } from '../../src/features/shared/tokens';
import { Segmented, type SegmentedItem } from '../../src/features/shared/ui';
import { TextScaleOverride } from '../../src/variants/a/theme';

type Unit = 'kg' | 'lb' | 'st';
const ITEMS: readonly SegmentedItem<Unit>[] = [{ value: 'kg', label: 'kg' }, { value: 'lb', label: 'lb' }, { value: 'st', label: 'Stone', accessibilityLabel: 'Stones' }];
const RECTS: Record<Unit, { x: number; y: number; width: number; height: number }> = {
  kg: { x: 4, y: 4, width: 80, height: 36 }, lb: { x: 84, y: 4, width: 80, height: 36 }, st: { x: 164, y: 4, width: 96, height: 36 },
};

type Props = Partial<React.ComponentProps<typeof Segmented<Unit>>> & { reduceMotion?: boolean; fontScale?: number };
function view({ reduceMotion = false, fontScale = 1, ...props }: Props = {}) {
  return (
    <MotionProvider reduceMotion={reduceMotion}>
      <TextScaleOverride fontScale={fontScale}>
        <Segmented items={ITEMS} selected="kg" onSelect={() => undefined} testID="unit" accessibilityLabel="Weight unit" {...props} />
      </TextScaleOverride>
    </MotionProvider>
  );
}

// The thumb is hidden from assistive technology, so queries have to look past that.
const node = (testID: string) => screen.getByTestId(testID, { includeHiddenElements: true });
const flat = (testID: string) => StyleSheet.flatten(node(testID).props.style) as ViewStyle & {
  transform?: Record<string, number>[];
};
const transformOf = (testID: string) => Object.assign({}, ...(flat(testID).transform ?? [])) as Record<string, number>;

async function layoutAll(rects: Partial<typeof RECTS> = RECTS) {
  for (const [value, layout] of Object.entries(rects)) await fireEvent(screen.getByTestId(`unit-${value}`), 'layout', { nativeEvent: { layout } });
}

let selection: ReturnType<typeof jest.spyOn>;
beforeEach(() => { selection = jest.spyOn(Haptics, 'selectionAsync').mockResolvedValue(undefined); });
afterEach(async () => { await cleanup(); });

describe('Segmented semantics', () => {
  test('is a labelled radio group whose radios report their checked state', async () => {
    await render(view());
    const group = screen.getByTestId('unit');
    expect(group.props.accessibilityRole).toBe('radiogroup');
    expect(group.props.accessibilityLabel).toBe('Weight unit');
    expect(screen.getByTestId('unit-kg').props.accessibilityState).toEqual({ checked: true, disabled: false });
    expect(screen.getByTestId('unit-lb').props.accessibilityState).toEqual({ checked: false, disabled: false });
    expect(screen.getByTestId('unit-st').props.accessibilityLabel).toBe('Stones');
    // The thumb is decoration: hidden from assistive technology and never in the way of a touch.
    const thumb = node('unit-thumb');
    expect(thumb.props.accessibilityElementsHidden).toBe(true);
    expect(thumb.props.pointerEvents).toBe('none');
  });

  test('a null selection leaves every radio unchecked and the thumb hidden', async () => {
    await render(view({ selected: null }));
    await layoutAll();
    for (const value of ['kg', 'lb', 'st']) expect(screen.getByTestId(`unit-${value}`).props.accessibilityState.checked).toBe(false);
    expect(flat('unit-thumb').opacity).toBe(0);
  });
});

describe('Segmented thumb', () => {
  test('stays hidden until the selected segment is measured, then sits exactly on it', async () => {
    await render(view());
    expect(flat('unit-thumb').opacity).toBe(0);
    await layoutAll();
    const style = flat('unit-thumb');
    expect(style).toMatchObject({ opacity: 1, width: RECTS.kg.width, height: RECTS.kg.height, position: 'absolute', left: 0, top: 0 });
    expect(transformOf('unit-thumb')).toMatchObject({ translateX: RECTS.kg.x, translateY: RECTS.kg.y, scale: 1 });
    expect(style.borderColor).toBe(t.color.ink);
  });

  test('slides to a new selection on the snappy spring', async () => {
    const spring = jest.spyOn(Reanimated, 'withSpring');
    const screenView = await render(view());
    await layoutAll();
    spring.mockClear();
    await screenView.rerender(view({ selected: 'st' }));
    expect(flat('unit-thumb')).toMatchObject({ width: RECTS.st.width, height: RECTS.st.height });
    expect(transformOf('unit-thumb')).toMatchObject({ translateX: RECTS.st.x, translateY: RECTS.st.y });
    expect(spring).toHaveBeenCalledWith(RECTS.st.x, expect.objectContaining({ reduceMotion: ReduceMotion.Never }));
  });

  test('moves at once under Reduce Motion', async () => {
    const spring = jest.spyOn(Reanimated, 'withSpring');
    const screenView = await render(view({ reduceMotion: true }));
    await layoutAll();
    spring.mockClear();
    await screenView.rerender(view({ reduceMotion: true, selected: 'lb' }));
    expect(transformOf('unit-thumb')).toMatchObject({ translateX: RECTS.lb.x });
    expect(spring).toHaveBeenCalledWith(RECTS.lb.x, expect.objectContaining({ reduceMotion: ReduceMotion.Always }));
  });

  // The Reanimated mock rebuilds shared values on every render, so the press is observed through the animation it starts.
  test('pressing the selected segment presses the thumb in and springs it back', async () => {
    const timing = jest.spyOn(Reanimated, 'withTiming');
    const spring = jest.spyOn(Reanimated, 'withSpring');
    await render(view());
    await layoutAll();
    timing.mockClear();
    spring.mockClear();
    await fireEvent(screen.getByTestId('unit-kg'), 'pressIn');
    expect(timing).toHaveBeenCalledWith(motionScale.button, expect.objectContaining({ reduceMotion: ReduceMotion.Never }));
    await fireEvent(screen.getByTestId('unit-kg'), 'pressOut');
    expect(spring).toHaveBeenCalledWith(1, expect.objectContaining({ reduceMotion: ReduceMotion.Never }));
  });

  test('under Reduce Motion the thumb does not press in', async () => {
    const timing = jest.spyOn(Reanimated, 'withTiming');
    await render(view({ reduceMotion: true }));
    await layoutAll();
    timing.mockClear();
    await fireEvent(screen.getByTestId('unit-kg'), 'pressIn');
    expect(timing).toHaveBeenCalledWith(1, expect.objectContaining({ reduceMotion: ReduceMotion.Always }));
    expect(timing).not.toHaveBeenCalledWith(motionScale.button, expect.anything());
  });
});

describe('Segmented selection', () => {
  test('reports every press but plays the selection haptic only when the value changes', async () => {
    const onSelect = jest.fn();
    await render(view({ onSelect }));
    await fireEvent.press(screen.getByTestId('unit-kg'));
    expect(onSelect).toHaveBeenLastCalledWith('kg');
    expect(selection).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('unit-lb'));
    expect(onSelect).toHaveBeenLastCalledWith('lb');
    expect(onSelect).toHaveBeenCalledTimes(2);
    expect(selection).toHaveBeenCalledTimes(1);
  });
});

describe('Segmented disabled', () => {
  test('a disabled control stays visible and readable, explains why, and ignores presses', async () => {
    const onSelect = jest.fn();
    // Laid out while available, then disabled (the test renderer drops every event on a disabled Pressable, layout too).
    const screenView = await render(view({ onSelect }));
    await layoutAll();
    await screenView.rerender(view({ onSelect, disabled: true, disabledReason: 'Finish the set first' }));
    expect(screen.getByTestId('unit').props.accessibilityState).toEqual({ disabled: true });
    for (const value of ['kg', 'lb', 'st'] as const) {
      const segment = screen.getByTestId(`unit-${value}`);
      expect(segment.props.accessibilityState).toEqual({ checked: value === 'kg', disabled: true });
      expect(segment.props.accessibilityHint).toBe('Finish the set first');
      await fireEvent.press(segment);
    }
    expect(onSelect).not.toHaveBeenCalled();
    expect(selection).not.toHaveBeenCalled();
    expect(screen.getByText('Stone')).toBeTruthy();
    expect(flat('unit').backgroundColor).toBe(t.color.disabledSurface);
    const thumb = flat('unit-thumb');
    expect(thumb.opacity).toBe(1);
    expect(thumb.borderColor).toBe(t.color.controlBorder);
    expect(thumb.boxShadow).toBeUndefined();
  });

  test('one unavailable segment is inert while the others still work', async () => {
    const onSelect = jest.fn();
    const items: SegmentedItem<Unit>[] = ITEMS.map((item) => (item.value === 'st' ? { ...item, disabled: true } : item));
    await render(view({ onSelect, items, disabledReason: 'Stones are for body weight only' }));
    const stone = screen.getByTestId('unit-st');
    expect(stone.props.accessibilityState).toEqual({ checked: false, disabled: true });
    expect(stone.props.accessibilityHint).toBe('Stones are for body weight only');
    expect(screen.getByTestId('unit-lb').props.accessibilityHint).toBeUndefined();
    expect(screen.getByTestId('unit').props.accessibilityState).toBeUndefined();
    await fireEvent.press(stone);
    expect(onSelect).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('unit-lb'));
    expect(onSelect).toHaveBeenCalledWith('lb');
  });
});

describe('Segmented sizing', () => {
  test('sits on one capsule row at standard text', async () => {
    await render(view());
    await layoutAll();
    expect(flat('unit')).toMatchObject({ flexDirection: 'row', flexWrap: 'wrap', borderRadius: t.radius.capsule, minHeight: L.segmented.height });
  });

  test('turns into a rounded block when its segments wrap onto a second row', async () => {
    await render(view());
    await layoutAll({ ...RECTS, st: { x: 4, y: 40, width: 256, height: 36 } });
    expect(flat('unit')).toMatchObject({ flexDirection: 'row', borderRadius: t.radius.field });
    expect(flat('unit-thumb').borderRadius).toBe(Math.max(0, t.radius.field - L.segmented.padding));
  });

  test('stacks one segment per row at accessibility text sizes', async () => {
    await render(view({ fontScale: 2 }));
    expect(flat('unit')).toMatchObject({ flexDirection: 'column', flexWrap: 'nowrap', alignSelf: 'stretch', borderRadius: t.radius.field });
    expect(StyleSheet.flatten(screen.getByTestId('unit-lb').props.style).borderRadius).toBe(Math.max(0, t.radius.field - L.segmented.padding));
  });
});
