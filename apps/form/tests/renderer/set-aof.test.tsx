import React from 'react';
import { afterEach, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { SettingProvider, SKINS } from '../../src/features/sets/aof/ui';
import { V6 } from '../../src/features/sets/aof/v6';
import { V10 } from '../../src/features/sets/aof/v10';

const show = async (view: React.ReactElement) => {
  const setting = { k: SKINS.clinical, calm: true, low: false, text: 1, top: 0, bottom: 0, said: () => {} };
  await render(<SettingProvider value={setting}>{view}</SettingProvider>);
};
const press = async (...labels: string[]) => {
  for (const label of labels) await fireEvent.press(screen.getByRole('button', { name: label }));
};
afterEach(async () => { await cleanup(); jest.useRealTimers(); });

test('the return starts at the confirmed range and opens only its low end', async () => {
  jest.useFakeTimers();
  await show(<V10 state={null} />);
  await press('About right', 'Use these for today');
  expect(screen.getByText('Between 70 and 80')).toBeTruthy();
  expect(screen.getByText(/From 1 set on this phone\. It goes to your account/)).toBeTruthy();
  await press('Start with these', 'Open Form');
  expect(screen.getByLabelText('Between 70 and 80 pounds')).toBeTruthy();
  expect(screen.getByRole('tab', { name: 'Back squat, 70 to 80 pounds' })).toBeTruthy();
  expect(screen.getByText('75')).toBeTruthy();
  expect(screen.queryByText(/After 8 reps/)).toBeNull();
  await act(async () => { jest.advanceTimersByTime(1000); });
  expect(screen.getByLabelText('Between 45 and 80 pounds')).toBeTruthy();
  expect(screen.getByText('60')).toBeTruthy();
  expect(screen.getByText('After 8 reps at 60 lb, how was it?')).toBeTruthy();
});

test('the returning example waits to ask for feedback until it shows today’s weight', async () => {
  jest.useFakeTimers();
  await show(<V10 state="back" />);
  expect(screen.getByText('95')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Easy' })).toBeNull();
  await act(async () => { jest.advanceTimersByTime(1000); });
  expect(screen.getByText('75')).toBeTruthy();
  expect(screen.getByText('After 8 reps at 75 lb, how was it?')).toBeTruthy();
});

test('the first-day readback refers to just the one set', async () => {
  await show(<V6 state="day-one" />);
  await press('That’s right');
  expect(screen.getByText(/One set is on this phone.*Form takes it to your account/)).toBeTruthy();
});
