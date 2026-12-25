import React, { useRef } from 'react';
import { AccessibilityInfo, StyleSheet } from 'react-native';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import * as Reanimated from 'react-native-reanimated';
import { PrimaryAction, StepFooter } from '../../src/features/shared/ui';
import { t } from '../../src/features/shared/tokens';
import { PrefsContext } from '../../src/variants/a/theme';

beforeEach(() => {
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
  // The stock mock has no colors.
  jest.spyOn(Reanimated, 'interpolateColor').mockImplementation(((value: number, _input: number[], colors: string[]) => colors[Math.round(value)]) as never);
  // The stock mock forgets the last animated style. On a phone and on the web a value stays until another replaces it.
  jest.spyOn(Reanimated, 'useAnimatedStyle').mockImplementation(((update: () => object) => {
    const applied = useRef<object>({});
    applied.current = { ...applied.current, ...update() };
    return applied.current;
  }) as never);
});
afterEach(async () => { await cleanup(); });

/** The filled surface is the button's first child. */
const surface = () => {
  const child = screen.getByTestId('go').children[0];
  if (!child || typeof child === 'string') throw new Error('The button has no surface');
  return StyleSheet.flatten(child.props.style);
};
const AVAILABLE = { backgroundColor: t.color.action, borderColor: t.color.action };
const UNAVAILABLE = { backgroundColor: t.color.disabledSurface, borderColor: t.color.controlBorder };

describe.each([
  ['the main button', (props: object) => <PrimaryAction label="Go" captureId="go" onPress={() => {}} {...props} />],
  ['a step footer', (props: object) => <StepFooter label="Go" testID="go" onPress={() => {}} {...props} />],
])('%s', (_name, button) => {
  test.each([['unavailable', { disabled: true }, false], ['busy', { loading: true }, true]])('looks and reads as unavailable once it is %s, and recovers', async (_state, props, busy) => {
    await render(button({}));
    expect(surface()).toMatchObject(AVAILABLE);
    expect(screen.getByTestId('go')).toBeEnabled();

    await screen.rerender(button(props));
    expect(surface()).toMatchObject(UNAVAILABLE);
    expect(screen.getByRole('button', { name: 'Go', disabled: true, busy })).toBeTruthy();

    await screen.rerender(button({}));
    expect(surface()).toMatchObject(AVAILABLE);
    expect(screen.getByRole('button', { name: 'Go', disabled: false, busy: false })).toBeTruthy();
  });
});

test('an unavailable button cannot be pressed, and an available one stays green after a press', async () => {
  const onPress = jest.fn();
  await render(<PrimaryAction label="Go" captureId="go" onPress={onPress} />);
  await fireEvent.press(screen.getByTestId('go'));
  expect(onPress).toHaveBeenCalledTimes(1);
  expect(surface()).toMatchObject(AVAILABLE);
  await screen.rerender(<PrimaryAction label="Go" captureId="go" onPress={onPress} disabled />);
  await fireEvent.press(screen.getByTestId('go'));
  expect(onPress).toHaveBeenCalledTimes(1);
});

test('with increased contrast an unavailable button keeps its ink outline', async () => {
  const button = (disabled: boolean) => (
    <PrefsContext.Provider value={{ reduceMotion: false, reduceTransparency: false, increaseContrast: true }}>
      <PrimaryAction label="Go" captureId="go" disabled={disabled} />
    </PrefsContext.Provider>
  );
  await render(button(false));
  await screen.rerender(button(true));
  expect(surface()).toMatchObject({ backgroundColor: t.color.disabledSurface, borderColor: t.color.ink });
});
