// Settings opens only from the button beside the date on Today. At the largest text sizes the date used to push it off a narrow phone.
import React from 'react';
import { expect, jest, test } from '@jest/globals';
import { Dimensions, StyleSheet } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { TodayScreen } from '../../../src/features/training/screens';
import { L, t } from '../../../src/features/shared/tokens';

const none = () => {};
const styleOf = (node: { props: Record<string, unknown> }) => StyleSheet.flatten(node.props.style as object) as Record<string, unknown>;

test('the date gives way to the Settings button, which keeps its size and its letter', async () => {
  const onSettings = jest.fn();
  await render(<TodayScreen name="Sam" appMode="basic" activePlan={null} active={null} trends={{ status: 'loading' }} onRetryTrends={none}
    onSettings={onSettings} onStart={none} onResume={none} onCreatePlan={none} entries={[]} exercises={{}} short={null} onShorten={null} onRestore={null} />);
  const button = screen.getByTestId('a-account-entry');
  const date = screen.getByText(new Date().toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }));
  expect(styleOf(date).flexShrink).toBe(1);
  expect(styleOf(button.parent!).flexShrink).toBe(1);
  expect(styleOf(button)).toMatchObject({ width: L.account.avatar, height: L.account.avatar });
  expect(styleOf(button).flexShrink).toBeUndefined();
  const window = Dimensions.get('window');
  await act(async () => { Dimensions.set({ window: { ...window, fontScale: 3.1 } }); });
  // The letter stops growing when its line fills the circle.
  expect(screen.getByText('S').props.maxFontSizeMultiplier).toBe(L.account.avatar / t.type.bodyStrong.lineHeight);
  await act(async () => { Dimensions.set({ window }); });
  await fireEvent.press(button);
  expect(onSettings).toHaveBeenCalledTimes(1);
});
