import React from 'react';
import { afterEach, expect, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { H1 } from '../../src/journeys/h1';

afterEach(async () => { await cleanup(); });

test('H1 opens every exercise in the plan where it stands, and can start and log a workout', async () => {
  await render(<H1 />);
  await fireEvent.press(screen.getByTestId('choose-start'));
  await fireEvent.press(screen.getByTestId('tab-plan'));
  for (const id of ['back-squat', 'bent-over-row', 'push-up', 'calf-raise']) {
    await fireEvent.press(screen.getByTestId(`row-${id}`));
    expect(screen.getByTestId('swap')).toBeTruthy();
  }
  await fireEvent.press(screen.getByTestId('tab-confirm'));
  expect(screen.queryByTestId('log')).toBeNull();
  await fireEvent.press(screen.getByTestId('start'));
  await fireEvent.press(screen.getByTestId('log'));
  expect(screen.getByTestId('rest-time')).toBeTruthy();
});
