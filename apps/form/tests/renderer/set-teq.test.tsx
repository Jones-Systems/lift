import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, expect, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { LookProvider } from '../../src/features/sets/teq/look';
import { V8 } from '../../src/features/sets/teq/versions/V8';

afterEach(async () => { await cleanup(); });

test('undoing a new pair returns both the chart and trial control to the hotel inventory', async () => {
  await render(<LookProvider look="clinical" scale={1}><V8 state="hotel" onScreen={() => {}} /></LookProvider>);
  const more = () => fireEvent.press(screen.getByLabelText('More, Pair to try'));
  await more();
  await more();
  expect(screen.getByText('25 lb pair')).toBeTruthy();
  await fireEvent.press(screen.getByTestId('v8-add'));
  await fireEvent.press(screen.getByText('Undo'));
  expect(screen.queryByTestId('v8-add')).toBeNull();
  expect(screen.getByText('Try a pair')).toBeTruthy();
  expect(screen.queryByLabelText('25 pound pair, options')).toBeNull();
});
