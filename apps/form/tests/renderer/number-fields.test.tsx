import React from 'react';
import { afterEach, expect, test } from '@jest/globals';
import { Dimensions, StyleSheet } from 'react-native';
import { act, cleanup, render, screen } from '@testing-library/react-native';
import { fitText, useFitText } from '../../src/features/shared/fitText.web';
import { Fields, StepperField } from '../../src/features/shared/ui';

const original = { window: Dimensions.get('window'), screen: Dimensions.get('screen') };
const size = (width: number, fontScale = 1) => act(async () => {
  const next = { width, height: 640, scale: 2, fontScale };
  Dimensions.set({ window: next, screen: next });
});
afterEach(async () => { await cleanup(); Dimensions.set(original); });

const pair = <Fields>
  <StepperField testID="reps" label="Reps" value="10" onStep={() => {}} />
  <StepperField testID="weight" label="Weight, kg" value="102.5" onStep={() => {}} />
</Fields>;
const direction = () => StyleSheet.flatten(screen.getByTestId('reps').parent!.props.style).flexDirection;
const shares = () => StyleSheet.flatten(screen.getByTestId('reps').props.style).flex;

test.each([{ width: 320, layout: 'column' }, { width: 359, layout: 'column' }, { width: 360, layout: 'row' }, { width: 390, layout: 'row' }])(
  'at $width wide a pair of number fields is laid out as a $layout', async ({ width, layout }) => {
    await size(width);
    await render(pair);
    expect(direction()).toBe(layout);
    expect(shares()).toBe(layout === 'row' ? 1 : undefined);
  });

test('large text still stacks the pair on a wide phone', async () => {
  await size(430, 2);
  await render(pair);
  expect(direction()).toBe('column');
});

// Browsers have no adjustsFontSizeToFit. These stand in for the two page elements the web module reads; React Native for
// the web writes the full size onto the text element itself.
const line = (clientWidth: number, scrollWidth: number) => ({ clientWidth, scrollWidth, style: { fontSize: '32px' } });

test('in a browser a value wider than its box shrinks to fit instead of being cut off', () => {
  const text = line(40, 45);
  fitText(text, '32px');
  expect(text.style.fontSize).toBe('28px');
  text.clientWidth = 90;
  fitText(text, '32px');
  expect(text.style.fontSize).toBe('32px');
  const hidden = line(0, 45);
  fitText(hidden, '32px');
  expect(hidden.style.fontSize).toBe('32px');
});

test('the browser version refits when the value or the box changes, keeps the full size, and stops on unmount', async () => {
  const text = line(40, 22), box = { firstElementChild: text };
  let resized = () => {}, watching = 0;
  const page = globalThis as unknown as Record<string, unknown>;
  const before = page.ResizeObserver;
  page.ResizeObserver = class {
    constructor(onResize: () => void) { resized = onResize; }
    observe(target: unknown) { expect(target).toBe(box); watching++; }
    disconnect() { watching--; }
  };
  function Value(_: { value: string }) {
    const ref = useFitText();
    ref.current = box as unknown as typeof ref.current;
    return null;
  }
  try {
    const view = await render(<Value value="5" />);
    expect(text.style.fontSize).toBe('32px'); // It fits, so it is left alone.
    text.scrollWidth = 80;
    await view.rerender(<Value value="1000" />);
    expect(text.style.fontSize).toBe('16px');
    await view.rerender(<Value value="1000" />);
    expect(text.style.fontSize).toBe('16px');
    text.clientWidth = 80;
    resized();
    expect(text.style.fontSize).toBe('32px');
    text.style.fontSize = '40px'; // A render with a new full size.
    text.clientWidth = 40;
    resized();
    expect(text.style.fontSize).toBe('20px');
    expect(watching).toBe(1);
    await view.unmount();
    expect(watching).toBe(0);
  } finally { page.ResizeObserver = before; }
});
